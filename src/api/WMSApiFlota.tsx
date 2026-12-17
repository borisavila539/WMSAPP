import axios from 'axios'
import { Image } from 'react-native'
import { URLFlota } from '../constants/api'
import {
    DestinoArchivo,
    FlotaCamionDto,
    FlotaChecklistDetalleDto,
    FlotaChecklistFormularioDto,
    FlotaEstadoCamionDto,
    FlotaFallaDto,
    FlotaGasolineraSugeridaDto,
    FlotaInicioDto,
    FlotaRegistroRespuestaDto,
    FlotaRespuesta,
    FlotaTallerDto,
    FlotaTipoServicioDto,
    FotoLocal,
    RegistrarCargaCombustibleRequest,
    RegistrarChecklistRequest,
    RegistrarKilometrajeRequest,
    RegistrarMantenimientoRequest,
    ReportarFallaRequest
} from '../interfaces/Flota/FlotaInterface'
import {
    ParteMultipart, TIMEOUT_MULTIPART_MS, aFormData, errorFotoNoDisponible, partesAgregarArchivo, partesChecklist, partesCombustible, partesMantenimiento, partesReportarFalla
} from '../screens/Flota/flotaLogica'

export const WMSApiFlota = axios.create({
    baseURL: URLFlota,
    headers: {
        'Content-Type': 'application/json'
    }
})

// La foto sigue en el equipo? Image.getSize falla si el archivo ya no existe (sin dependencias nativas extra).
const fotoExiste = (uri: string) =>
    new Promise<boolean>(resolve => Image.getSize(uri, () => resolve(true), () => resolve(false)))

// C25: con axios 1.6 + RN 0.71, si la instancia manda application/json el FormData se convierte a JSON.
// Las llamadas con fotos fuerzan multipart, no transforman el cuerpo y esperan hasta 60 s.
// Antes de enviar se comprueba que cada foto exista (las del borrador pueden haberse borrado de la cache).
const postMultipart = async (url: string, partes: ParteMultipart[]) => {
    for (const p of partes) {
        if (typeof p.valor !== 'string' && !(await fotoExiste(p.valor.uri))) throw errorFotoNoDisponible()
    }
    return WMSApiFlota.post<FlotaRespuesta<FlotaRegistroRespuestaDto>>(url, aFormData(partes), {
        headers: { 'Content-Type': 'multipart/form-data' },
        transformRequest: (d: any) => d,
        timeout: TIMEOUT_MULTIPART_MS
    })
}

// ---------------------------------------------------------------- Lecturas (GET)
export const flotaInicio = (usuario: string) =>
    WMSApiFlota.get<FlotaRespuesta<FlotaInicioDto>>('Inicio', { params: { usuario } })

// Contenido del QR = CodigoInterno, o placa con/sin guiones (C7)
export const flotaBuscarCamion = (codigo: string) =>
    WMSApiFlota.get<FlotaRespuesta<FlotaCamionDto>>('BuscarCamion', { params: { codigo } })

// Busqueda parcial por placa/codigo (endpoint de lectura compartido con la web)
export const flotaCamiones = (texto: string) =>
    WMSApiFlota.get<FlotaRespuesta<FlotaCamionDto[]>>('Camiones', { params: { texto } })

export const flotaEstadoCamion = (camionId: number) =>
    WMSApiFlota.get<FlotaRespuesta<FlotaEstadoCamionDto>>('EstadoCamion', { params: { camionId } })

export const flotaTalleres = () =>
    WMSApiFlota.get<FlotaRespuesta<FlotaTallerDto[]>>('Talleres', { params: { soloActivos: true } })

export const flotaTiposServicio = () =>
    WMSApiFlota.get<FlotaRespuesta<FlotaTipoServicioDto[]>>('TiposServicio', { params: { soloActivos: true } })

export const flotaFallasAbiertas = (camionId: number) =>
    WMSApiFlota.get<FlotaRespuesta<FlotaFallaDto[]>>('Fallas', { params: { camionId, soloAbiertas: true } })

export const flotaChecklistFormulario = (camionId: number) =>
    WMSApiFlota.get<FlotaRespuesta<FlotaChecklistFormularioDto>>('ChecklistFormulario', { params: { camionId } })

export const flotaChecklist = (id: number) =>
    WMSApiFlota.get<FlotaRespuesta<FlotaChecklistDetalleDto>>('Checklist', { params: { id } })

// C28: sugerencias de gasolinera (ultimas del motorista + mas usadas de la flota, top 10 por texto)
export const flotaGasolinerasSugeridas = (usuario: string, texto: string) =>
    WMSApiFlota.get<FlotaRespuesta<(FlotaGasolineraSugeridaDto | string)[]>>('GasolinerasSugeridas', { params: { usuario, texto } })

// ---------------------------------------------------------------- Escrituras (POST)
export const flotaRegistrarKilometraje = (req: RegistrarKilometrajeRequest) =>
    WMSApiFlota.post<FlotaRespuesta<FlotaRegistroRespuestaDto>>('RegistrarKilometraje', req)

// multipart: "datos" (JSON) + "comprobantes" (0-5 fotos; §8 la foto es opcional) — C16/C17
export const flotaRegistrarMantenimiento = (req: RegistrarMantenimientoRequest, fotos: FotoLocal[]) =>
    postMultipart('RegistrarMantenimiento', partesMantenimiento(req, fotos))

// §8 / §9 A2: agrega UNA foto a un mantenimiento o a una carga ya registrados (multipart destino, referenciaId, usuario, archivo)
export const flotaAgregarArchivo = (destino: DestinoArchivo, referenciaId: number, usuario: string, foto: FotoLocal) =>
    postMultipart('AgregarArchivo', partesAgregarArchivo(destino, referenciaId, usuario, foto))

// Cuantas fotos vigentes tiene ya el mantenimiento o la carga (GET Archivos). Sirve para no duplicar una foto
// cuya subida llego al servidor pero la respuesta se perdio (timeout / WiFi).
export const flotaContarArchivos = async (destino: DestinoArchivo, referenciaId: number): Promise<number> => {
    const params = destino === 'COMBUSTIBLE' ? { cargaCombustibleId: referenciaId }
        : destino === 'FALLA' ? { fallaId: referenciaId } : { mantenimientoId: referenciaId }
    const r = await WMSApiFlota.get<FlotaRespuesta<unknown[]>>('Archivos', { params })
    return r.data.datos?.length ?? 0
}

export const flotaAgregarComprobante = (mantenimientoId: number, usuario: string, foto: FotoLocal) =>
    flotaAgregarArchivo('MANTENIMIENTO', mantenimientoId, usuario, foto)

// multipart: "datos" (JSON) + "comprobantes" (0-2 fotos de la factura; §9 A2 la foto es opcional) — C24
export const flotaRegistrarCargaCombustible = (req: RegistrarCargaCombustibleRequest, fotos: FotoLocal[]) =>
    postMultipart('RegistrarCargaCombustible', partesCombustible(req, fotos))

// multipart: "datos" (JSON) + "fotos" (1-3, obligatorias) — C27b
export const flotaReportarFalla = (req: ReportarFallaRequest, fotos: FotoLocal[]) =>
    postMultipart('ReportarFalla', partesReportarFalla(req, fotos))

// multipart: "datos" (JSON) + "foto_<ItemId>" (1-3 por falla nueva) — C22
export const flotaRegistrarChecklist = (req: RegistrarChecklistRequest, fotosPorItem: Record<number, FotoLocal[]>) =>
    postMultipart('RegistrarChecklist', partesChecklist(req, fotosPorItem))
