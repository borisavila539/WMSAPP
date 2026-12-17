// Logica de las pantallas de Flota sin dependencias de React Native (se prueba con Jest).
// Validaciones, armado del request y del multipart, pasos del mantenimiento, checklist y formatos.
import {
    ChecklistRespuestaItem,
    DestinoArchivo,
    EstadoSemaforo,
    FlotaCargaPendienteDto,
    FormaPago,
    RegistrarCargaCombustibleRequest,
    ReportarFallaRequest,
    FlotaChecklistItemFormDto,
    FlotaEstadoServicioDto,
    FlotaFallaDto,
    FlotaMantenimientoPendienteDto,
    FlotaRegistroRespuestaDto,
    FotoLocal,
    GravedadFalla,
    MantenimientoPiezaItem,
    RegistrarChecklistRequest,
    RegistrarMantenimientoRequest,
    ResultadoChecklist,
    RespuestaChecklist
} from '../../interfaces/Flota/FlotaInterface'

// ---------------------------------------------------------------- Constantes (topes de C17)
export const MAX_DIGITOS_KM = 7
export const MAX_FOTOS_MANTENIMIENTO = 5
export const MAX_FOTOS_FALLA = 3
export const MAX_PIEZAS = 50
export const MAX_DIAS_ATRAS_MANTENIMIENTO = 60   // C9 (lo valida tambien el SP)
export const DIAS_KM_VIEJO = 7
export const MAX_COMENTARIO_FALLA = 300
export const MAX_DETALLE_FALLA = 200
export const MAX_OBSERVACIONES = 500
export const TIMEOUT_MULTIPART_MS = 60000          // C25

export const CHIPS_FALLA = ['No funciona', 'Quebrado', 'Desgaste', 'Ruido', 'Fuga', 'Otro']

// ---------------------------------------------------------------- Formatos
const dos = (n: number) => String(n).padStart(2, '0')

// 128430 -> "128,430" (sin Intl: Hermes no siempre lo trae completo)
export const formatoMiles = (n: number | null | undefined): string => {
    if (n === null || n === undefined || isNaN(n)) return '-'
    const negativo = n < 0
    const entero = Math.round(Math.abs(n)).toString()
    return (negativo ? '-' : '') + entero.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

export const formatoKm = (n: number | null | undefined): string => n === null || n === undefined ? '-' : `${formatoMiles(n)} km`

// 2960 -> "L 2,960.00"
export const formatoMoneda = (n: number | null | undefined): string => {
    if (n === null || n === undefined || isNaN(n)) return '-'
    const fijo = Math.abs(n).toFixed(2)
    const [ent, dec] = fijo.split('.')
    return `${n < 0 ? '-' : ''}L ${ent.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${dec}`
}

const aFecha = (valor: string | Date | null | undefined): Date | null => {
    if (!valor) return null
    const d = valor instanceof Date ? valor : new Date(valor)
    return isNaN(d.getTime()) ? null : d
}

// dd/mm/aaaa
export const formatoFecha = (valor: string | Date | null | undefined): string => {
    const d = aFecha(valor)
    return d ? `${dos(d.getDate())}/${dos(d.getMonth() + 1)}/${d.getFullYear()}` : '-'
}

// dd/mm
export const formatoDiaMes = (valor: string | Date | null | undefined): string => {
    const d = aFecha(valor)
    return d ? `${dos(d.getDate())}/${dos(d.getMonth() + 1)}` : '-'
}

// HH:mm
export const formatoHora = (valor: string | Date | null | undefined): string => {
    const d = aFecha(valor)
    return d ? `${dos(d.getHours())}:${dos(d.getMinutes())}` : '-'
}

// yyyy-MM-dd con la fecha local del equipo (no UTC)
export const fechaISO = (d: Date): string => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`

export const sumarDias = (d: Date, dias: number): Date => {
    const r = new Date(d.getFullYear(), d.getMonth(), d.getDate())
    r.setDate(r.getDate() + dias)
    return r
}

export const diferenciaDias = (desde: Date, hasta: Date): number => {
    const a = new Date(desde.getFullYear(), desde.getMonth(), desde.getDate()).getTime()
    const b = new Date(hasta.getFullYear(), hasta.getMonth(), hasta.getDate()).getTime()
    return Math.round((b - a) / 86400000)
}

// "hoy 16:05" / "ayer 11:30" / "05/12/2026"
export const formatoCuando = (valor: string | null | undefined, hoy: Date = new Date()): string => {
    const d = aFecha(valor)
    if (!d) return '-'
    const dias = diferenciaDias(d, hoy)
    if (dias === 0) return `hoy ${formatoHora(d)}`
    if (dias === 1) return `ayer ${formatoHora(d)}`
    return formatoFecha(d)
}

// ---------------------------------------------------------------- Identificador de idempotencia
// GUID v4 generado en el equipo al abrir el formulario; se conserva en los reintentos
export const generarClaveCliente = (aleatorio: () => number = Math.random): string =>
    'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
        const r = Math.floor(aleatorio() * 16)
        const v = c === 'x' ? r : (r & 0x3) | 0x8
        return v.toString(16)
    })

// ---------------------------------------------------------------- Numeros escritos a mano
export const soloDigitos = (texto: string): string => texto.replace(/[^0-9]/g, '')

// Agrega una tecla al km del teclado propio (maximo 7 digitos, sin ceros a la izquierda)
export const teclearKm = (actual: string, tecla: string): string => {
    if (tecla === 'BORRAR') return actual.slice(0, -1)
    if (tecla === 'LIMPIAR') return ''
    if (!/^[0-9]$/.test(tecla)) return actual
    if (actual.length >= MAX_DIGITOS_KM) return actual
    if (actual === '0') return tecla
    return actual + tecla
}

// "1,450.50" / "1450,5" -> 1450.5 ; vacio o invalido -> null
export const leerDecimal = (texto: string | null | undefined): number | null => {
    if (texto === null || texto === undefined) return null
    let t = texto.trim().replace(/\s/g, '').replace(/^L/i, '')
    if (t === '') return null
    // Coma como decimal solo si no hay punto y la coma no separa miles
    if (t.indexOf('.') < 0 && /,\d{1,2}$/.test(t)) t = t.replace(',', '.')
    t = t.replace(/,/g, '')
    if (!/^\d+(\.\d+)?$/.test(t)) return null
    const n = parseFloat(t)
    return isNaN(n) ? null : Math.round(n * 100) / 100
}

// ---------------------------------------------------------------- Kilometraje
export interface ValidacionKm {
    valido: boolean
    km: number | null
    diferencia: number | null
    mensaje: string
}

// La regla oficial esta en SQL; aqui solo se adelanta el "no menor que la ultima lectura" (C9 aparte)
export const validarKm = (kmTexto: string, kmActual: number): ValidacionKm => {
    const digitos = soloDigitos(kmTexto)
    if (digitos === '') return { valido: false, km: null, diferencia: null, mensaje: '' }
    const km = parseInt(digitos, 10)
    if (km <= 0) return { valido: false, km, diferencia: null, mensaje: 'El km debe ser mayor que cero.' }
    const diferencia = km - kmActual
    if (diferencia < 0) {
        return {
            valido: false, km, diferencia,
            mensaje: `No puede ser menor que la última lectura (${formatoKm(kmActual)}). Revise el odómetro.`
        }
    }
    return {
        valido: true, km, diferencia,
        mensaje: diferencia === 0 ? 'Igual que la última lectura' : `+${formatoMiles(diferencia)} km desde la última lectura`
    }
}

// ---------------------------------------------------------------- Respuesta de la API (C1/C18)
export interface ErrorFlota {
    tipo: 'red' | 'validacion' | 'servidor'
    mensaje: string
    codigo: string | null
    id: number | null
}

export const MENSAJE_RED = 'No hay conexión con el servidor.'

// R6 (§8): al guardar sin red el borrador queda en el equipo (AsyncStorage) y se reintenta en la bodega
export const MENSAJE_SIN_WIFI = 'Sin conexión. Quedó guardado en este equipo; vuelva a intentar donde haya WiFi.'

// §8: confirmacion al guardar un mantenimiento sin foto del comprobante
export const MENSAJE_SIN_COMPROBANTE = 'Se guardará como pendiente de comprobante. Podrá agregar la foto después desde la ficha del camión.'

// 2026-12-17: la foto de la falla es opcional. Primer toque sin foto avisa; el segundo guarda (confirmacion en dos toques,
// sin un modal encima del editor de falla).
export const MENSAJE_FALLA_SIN_FOTO = 'Sin foto: la falla quedará pendiente de foto y podrá agregarla después desde la ficha del camión. Toque de nuevo para guardar sin foto.'

// Una foto del borrador ya no existe en el equipo (Android limpio la cache de la camara antes del reintento).
// Se lanza ANTES de enviar y se interpreta como validacion: no es falta de WiFi, hay que volver a tomarla.
export const CODIGO_FOTO_NO_DISPONIBLE = 'FOTO_NO_DISPONIBLE'
export const MENSAJE_FOTO_NO_DISPONIBLE = 'Una foto ya no está en el equipo. Quítela y vuelva a tomarla antes de guardar.'
export const errorFotoNoDisponible = () => Object.assign(new Error(MENSAJE_FOTO_NO_DISPONIBLE), { codigoFlota: CODIGO_FOTO_NO_DISPONIBLE })

// Interpreta un error de axios: sin respuesta = red (se puede reintentar con la misma claveCliente);
// 400 = validacion con el mensaje de la API; 5xx = servidor (tambien se reintenta)
export const interpretarError = (err: any): ErrorFlota => {
    if (err?.codigoFlota === CODIGO_FOTO_NO_DISPONIBLE) {
        return { tipo: 'validacion', mensaje: MENSAJE_FOTO_NO_DISPONIBLE, codigo: CODIGO_FOTO_NO_DISPONIBLE, id: null }
    }
    const resp = err?.response
    if (!resp) {
        return { tipo: 'red', mensaje: MENSAJE_RED, codigo: null, id: null }
    }
    const cuerpo = resp.data ?? {}
    const datos = cuerpo?.datos ?? null
    const mensaje: string = cuerpo?.mensaje ?? cuerpo?.message ?? datos?.mensaje ?? ''
    if (resp.status >= 500) {
        return { tipo: 'servidor', mensaje: mensaje || 'Error del servidor, intente de nuevo.', codigo: datos?.codigo ?? null, id: null }
    }
    return {
        tipo: 'validacion',
        mensaje: mensaje || 'La solicitud no es válida.',
        codigo: datos?.codigo ?? null,
        id: typeof datos?.id === 'number' && datos.id > 0 ? datos.id : null
    }
}

// C18: todo Codigo CONFIRMAR_* vuelve con requiereConfirmacion; la app reenvia la bandera segun el codigo.
// confirmarSalto (Entrega 1) y confirmarGalones (combustible, galones > capacidad del tanque).
export const banderaConfirmacion = (codigo: string | null | undefined): 'confirmarSalto' | 'confirmarGalones' | null => {
    if (!codigo) return 'confirmarSalto'   // sin codigo: C1 original (salto de km)
    if (codigo === 'CONFIRMAR_SALTO') return 'confirmarSalto'
    if (codigo === 'CONFIRMAR_GALONES') return 'confirmarGalones'
    return null
}

export const requiereConfirmar = (r: FlotaRegistroRespuestaDto | null | undefined): boolean =>
    !!r && (r.requiereConfirmacion === true || (r.codigo ?? '').startsWith('CONFIRMAR_'))

export const mensajeSalto = (km: number, kmAnterior: number | null | undefined): string => {
    if (kmAnterior === null || kmAnterior === undefined) return `¿Seguro? El km ${formatoMiles(km)} es mucho mayor que la última lectura.`
    return `¿Seguro? Son ${formatoMiles(km - kmAnterior)} km más que la última lectura (${formatoKm(kmAnterior)}).`
}

// ---------------------------------------------------------------- Multipart (C25)
export interface ParteMultipart {
    campo: string
    valor: string | { uri: string, type: string, name: string }
}

const parteArchivo = (campo: string, f: FotoLocal, indice: number): ParteMultipart => {
    const tipo = f.type && f.type.startsWith('image/') ? f.type : 'image/jpeg'
    const ext = tipo === 'image/png' ? 'png' : 'jpg'
    return { campo, valor: { uri: f.uri, type: tipo, name: `${campo}_${indice + 1}.${ext}` } }
}

// Campo "datos" = JSON del request + campos "comprobantes" (0-5 archivos; §8: la foto es opcional)
export const partesMantenimiento = (req: RegistrarMantenimientoRequest, fotos: FotoLocal[]): ParteMultipart[] => [
    { campo: 'datos', valor: JSON.stringify(req) },
    ...fotos.map((f, i) => parteArchivo('comprobantes', f, i))
]

// Campo "datos" = JSON del request + archivos "foto_<ItemId>" (1-3 por item en falla nueva) — C22
export const partesChecklist = (req: RegistrarChecklistRequest, fotosPorItem: Record<number, FotoLocal[]>): ParteMultipart[] => {
    const partes: ParteMultipart[] = [{ campo: 'datos', valor: JSON.stringify(req) }]
    Object.keys(fotosPorItem).forEach(clave => {
        const itemId = Number(clave)
        ;(fotosPorItem[itemId] ?? []).forEach((f, i) => partes.push(parteArchivo(`foto_${itemId}`, f, i)))
    })
    return partes
}

// Campo "datos" = JSON del request + campos "comprobantes" (0-2 fotos de la factura; §9 A2 la foto es opcional)
export const partesCombustible = (req: RegistrarCargaCombustibleRequest, fotos: FotoLocal[]): ParteMultipart[] => [
    { campo: 'datos', valor: JSON.stringify(req) },
    ...fotos.map((f, i) => parteArchivo('comprobantes', f, i))
]

// Campo "datos" = JSON del request + campos "fotos" (1-3, obligatorias: evidencia de la falla) — C27b
export const partesReportarFalla = (req: ReportarFallaRequest, fotos: FotoLocal[]): ParteMultipart[] => [
    { campo: 'datos', valor: JSON.stringify(req) },
    ...fotos.map((f, i) => parteArchivo('fotos', f, i))
]

// POST AgregarArchivo (C17/§8/§9 A2): una foto por peticion; referenciaId = MantenimientoId o CargaCombustibleId
export const partesAgregarArchivo = (destino: DestinoArchivo, referenciaId: number, usuario: string, foto: FotoLocal): ParteMultipart[] => [
    { campo: 'destino', valor: destino },
    { campo: 'referenciaId', valor: String(referenciaId) },
    { campo: 'usuario', valor: usuario },
    parteArchivo('archivo', foto, 0)
]

export const cantidadArchivos =(partes: ParteMultipart[]): number => partes.filter(p => typeof p.valor !== 'string').length

// Se separa del armado de partes para poder probar sin FormData de React Native
export const aFormData = (partes: ParteMultipart[], crear: () => any = () => new FormData()): any => {
    const form = crear()
    partes.forEach(p => form.append(p.campo, p.valor as any))
    return form
}

// ---------------------------------------------------------------- Pantalla del camion
const ORDEN_SEMAFORO: Record<string, number> = { VENCIDO: 0, PROXIMO: 1, SIN_REGISTRO: 2, AL_DIA: 3 }

export const ordenarServicios = (lista: FlotaEstadoServicioDto[]): FlotaEstadoServicioDto[] =>
    [...lista].sort((a, b) =>
        (ORDEN_SEMAFORO[a.estado] ?? 9) - (ORDEN_SEMAFORO[b.estado] ?? 9) || a.tipoServicio.localeCompare(b.tipoServicio))

// Plan sin servicio anterior: sin proximo km ni fecha
export const estadoServicio = (s: FlotaEstadoServicioDto): EstadoSemaforo => {
    if (s.estado === 'VENCIDO' || s.estado === 'PROXIMO' || s.estado === 'AL_DIA' || s.estado === 'SIN_REGISTRO') return s.estado
    return 'AL_DIA'
}

export const textoServicio = (s: FlotaEstadoServicioDto): string => {
    if (s.estado === 'SIN_REGISTRO' || (s.proximoKm === null && s.proximaFecha === null)) {
        return 'Sin servicio registrado; se calcula al primer registro'
    }
    if (s.estado === 'VENCIDO') {
        const partes: string[] = []
        if (s.kmRestante !== null && s.kmRestante <= 0) partes.push(`tocaba a ${formatoKm(s.proximoKm)} · pasado ${formatoMiles(-s.kmRestante)} km`)
        if (s.diasRestantes !== null && s.diasRestantes <= 0) partes.push(`tocaba el ${formatoFecha(s.proximaFecha)}`)
        return partes.length > 0 ? partes.join(' · ').replace(/^t/, 'T') : 'Vencido'
    }
    const partes: string[] = []
    if (s.kmRestante !== null) partes.push(`${formatoMiles(s.kmRestante)} km`)
    if (s.diasRestantes !== null) partes.push(`${s.diasRestantes} ${s.diasRestantes === 1 ? 'día' : 'días'}`)
    const fecha = s.proximaFecha ? ` (${formatoFecha(s.proximaFecha)})` : ''
    return partes.length > 0 ? `Faltan ${partes.join(' o ')}${s.kmRestante === null ? fecha : ''}` : ''
}

// Proximo vencimiento de un plan tras registrar el servicio (pantalla de exito)
export const textoProximo = (s: FlotaEstadoServicioDto): string => {
    const partes: string[] = []
    if (s.proximoKm !== null) partes.push(`a los ${formatoKm(s.proximoKm)}`)
    if (s.proximaFecha) partes.push(`el ${formatoFecha(s.proximaFecha)}`)
    return partes.length > 0 ? partes.join(' o ').replace(/^a/, 'A').replace(/^el/, 'El') : 'Sin intervalo configurado'
}

// §8: "05/12/2026 · Taller X · 128,430 km · Fact. 001-..." de un mantenimiento sin comprobante
export const resumenMantenimientoPendiente = (m: FlotaMantenimientoPendienteDto): string =>
    [formatoFecha(m.fecha), m.taller, m.km !== null && m.km !== undefined ? formatoKm(m.km) : null,
    m.numeroFactura ? `Fact. ${m.numeroFactura}` : null].filter(Boolean).join(' · ')

// Fallas: primero las que no dejan circular, luego las mas antiguas
export const ordenarFallas = (lista: FlotaFallaDto[]): FlotaFallaDto[] =>
    [...lista].sort((a, b) =>
        (a.gravedad === 'NO_CIRCULAR' ? 0 : 1) - (b.gravedad === 'NO_CIRCULAR' ? 0 : 1) || (b.diasAbierta ?? 0) - (a.diasAbierta ?? 0))

export const textoEstadoFalla = (estado: string): string =>
    ({ ABIERTA: 'Abierta', EN_TALLER: 'En taller', RESUELTA: 'Resuelta', DESCARTADA: 'Descartada' } as Record<string, string>)[estado] ?? estado

export const textoGravedad = (g: GravedadFalla | string | null | undefined): string =>
    g === 'NO_CIRCULAR' ? 'NO DEBE CIRCULAR' : g === 'PUEDE_CIRCULAR' ? 'PUEDE CIRCULAR' : '-'

export const textoResultado = (r: ResultadoChecklist | string | null | undefined): string =>
    r === 'APTO' ? 'APTO' : r === 'APTO_OBS' ? 'APTO CON OBSERVACIONES' : r === 'NO_APTO' ? 'NO APTO' : '-'

export const textoEstadoCamion = (estado: string): string =>
    ({ ACTIVO: 'Activo', TALLER: 'En taller', BAJA: 'De baja' } as Record<string, string>)[estado] ?? estado

// ---------------------------------------------------------------- Mantenimiento: pasos (C16/C23)
export type PasoMantenimiento = 'DATOS' | 'SERVICIOS' | 'FALLAS' | 'PIEZAS' | 'FOTO' | 'COSTO'

const ETIQUETA_PASO: Record<PasoMantenimiento, string> = {
    DATOS: 'Datos', SERVICIOS: 'Servicios', FALLAS: 'Fallas', PIEZAS: 'Piezas', FOTO: 'Foto', COSTO: 'Costo'
}

// 5 pasos sin fallas abiertas; 6 con el paso "Fallas" despues de Servicios. Se decide al abrir el formulario.
export const pasosMantenimiento = (tieneFallasAbiertas: boolean): PasoMantenimiento[] =>
    tieneFallasAbiertas
        ? ['DATOS', 'SERVICIOS', 'FALLAS', 'PIEZAS', 'FOTO', 'COSTO']
        : ['DATOS', 'SERVICIOS', 'PIEZAS', 'FOTO', 'COSTO']

export const etiquetasPasos = (pasos: PasoMantenimiento[]): string[] => pasos.map((p, i) => `${i + 1} ${ETIQUETA_PASO[p]}`)

export interface PiezaFormulario {
    descripcion: string
    numeroParte: string
    cantidad: number
    costoUnitario: number | null
}

export interface FormularioMantenimiento {
    fecha: string                    // yyyy-MM-dd
    km: number | null
    tallerId: number | null
    servicios: number[]              // TipoServicioId elegidos
    observacionServicio: Record<number, string>
    fallasResueltasIds: number[]
    piezas: PiezaFormulario[]
    fotos: FotoLocal[]
    costoTotalTexto: string
    numeroFactura: string
    observaciones: string
}

export const sumaPiezas = (piezas: PiezaFormulario[]): number =>
    Math.round(piezas.reduce((t, p) => t + (p.costoUnitario ?? 0) * p.cantidad, 0) * 100) / 100

export const validarPieza = (p: PiezaFormulario): string | null => {
    if (p.descripcion.trim().length === 0) return 'Escriba la descripción de la pieza.'
    if (p.descripcion.trim().length > 200) return 'La descripción admite hasta 200 caracteres.'
    if (p.numeroParte.trim().length > 50) return 'El n.º de parte admite hasta 50 caracteres.'
    if (!(p.cantidad > 0)) return 'La cantidad debe ser mayor que cero.'
    if (p.costoUnitario !== null && p.costoUnitario < 0) return 'El costo no puede ser negativo.'
    return null
}

// Valida solo el paso actual ("Siguiente"); null = puede avanzar
export const validarPasoMantenimiento = (
    paso: PasoMantenimiento, f: FormularioMantenimiento, kmActual: number, hoy: Date = new Date()
): string | null => {
    switch (paso) {
        case 'DATOS': {
            // R5 (§8): sin valor por defecto; es la fecha que dice la factura del taller
            const fecha = f.fecha ? aFecha(`${f.fecha}T00:00:00`) : null
            if (!fecha) return 'Elija la fecha de la factura.'
            const dias = diferenciaDias(fecha, hoy)
            if (dias < 0) return 'La fecha no puede ser futura.'
            if (dias > MAX_DIAS_ATRAS_MANTENIMIENTO) return `La fecha no puede tener más de ${MAX_DIAS_ATRAS_MANTENIMIENTO} días de atraso.`
            if (f.km === null || f.km <= 0) return 'Escriba el km del camión en el taller.'
            // C9: un km menor al actual solo cuadra si el servicio fue antes de hoy (el SP valida contra las lecturas)
            if (dias === 0 && f.km < kmActual) return `Con fecha de hoy el km no puede ser menor que la última lectura (${formatoKm(kmActual)}).`
            if (f.tallerId === null) return 'Elija el taller.'
            return null
        }
        case 'SERVICIOS':
            return f.servicios.length === 0 ? 'Toque al menos un servicio realizado.' : null
        case 'FALLAS':
            return null   // no marcar ninguna es valido
        case 'PIEZAS': {
            if (f.piezas.length > MAX_PIEZAS) return `Máximo ${MAX_PIEZAS} piezas.`
            const error = f.piezas.map(validarPieza).find(e => e !== null)
            return error ?? null
        }
        case 'FOTO':
            // R1 (§8): la foto es opcional; sin fotos queda "pendiente de comprobante" (se confirma al guardar)
            if (f.fotos.length > MAX_FOTOS_MANTENIMIENTO) return `Máximo ${MAX_FOTOS_MANTENIMIENTO} fotos.`
            return null
        case 'COSTO': {
            if (f.costoTotalTexto.trim() !== '' && leerDecimal(f.costoTotalTexto) === null) return 'El costo total no es un número válido.'
            if (f.numeroFactura.trim().length > 50) return 'El n.º de factura admite hasta 50 caracteres.'
            if (f.observaciones.length > MAX_OBSERVACIONES) return `Las observaciones admiten hasta ${MAX_OBSERVACIONES} caracteres.`
            return null
        }
    }
    return null
}

// Primer paso con error (para volver ahi antes de guardar); null = todo valido
export const primerPasoInvalido = (
    pasos: PasoMantenimiento[], f: FormularioMantenimiento, kmActual: number, hoy: Date = new Date()
): { indice: number, mensaje: string } | null => {
    for (let i = 0; i < pasos.length; i++) {
        const m = validarPasoMantenimiento(pasos[i], f, kmActual, hoy)
        if (m) return { indice: i, mensaje: m }
    }
    return null
}

const textoONull = (t: string, max: number): string | null => {
    const v = t.trim()
    return v.length === 0 ? null : v.substring(0, max)
}

export const armarRequestMantenimiento = (
    camionId: number, f: FormularioMantenimiento, usuario: string, claveCliente: string, confirmarSalto: boolean
): RegistrarMantenimientoRequest => ({
    camionId,
    fecha: f.fecha,
    km: f.km ?? 0,
    tallerId: f.tallerId ?? 0,
    numeroFactura: textoONull(f.numeroFactura, 50),
    costoTotal: leerDecimal(f.costoTotalTexto),   // C14: opcional en la app
    observaciones: textoONull(f.observaciones, MAX_OBSERVACIONES),
    servicios: f.servicios.map(id => ({
        tipoServicioId: id,
        costo: null,
        observacion: textoONull(f.observacionServicio[id] ?? '', 200)
    })),
    piezas: f.piezas.map((p): MantenimientoPiezaItem => ({
        descripcion: p.descripcion.trim(),
        numeroParte: textoONull(p.numeroParte, 50),
        cantidad: p.cantidad,
        costoUnitario: p.costoUnitario,
        tipoServicioId: null
    })),
    fallasResueltasIds: [...f.fallasResueltasIds],
    usuario,
    claveCliente,
    confirmarSalto
})

// ---------------------------------------------------------------- Checklist (C22/C27a)
export interface RespuestaLocal {
    respuesta: RespuestaChecklist
    // Falla ya abierta de un dia anterior: se confirma ("Sigue") sin foto ni falla nueva
    sigue?: boolean
    chip?: string
    detalle?: string
    gravedad?: GravedadFalla | null
    fotos?: FotoLocal[]
}

export type RespuestasLocales = Record<number, RespuestaLocal>

export interface GrupoChecklist {
    grupo: string
    ordenGrupo: number
    items: FlotaChecklistItemFormDto[]
}

export const agruparItems = (items: FlotaChecklistItemFormDto[]): GrupoChecklist[] => {
    const grupos: GrupoChecklist[] = []
    items.forEach(it => {
        let g = grupos.find(x => x.grupo === it.grupo)
        if (!g) {
            g = { grupo: it.grupo, ordenGrupo: it.ordenGrupo, items: [] }
            grupos.push(g)
        }
        g.items.push(it)
    })
    grupos.sort((a, b) => a.ordenGrupo - b.ordenGrupo || a.grupo.localeCompare(b.grupo))
    grupos.forEach(g => g.items.sort((a, b) => a.orden - b.orden || a.itemId - b.itemId))
    return grupos
}

// Respuestas iniciales: los items con falla abierta llegan marcados "Sigue" con su gravedad
export const respuestasIniciales = (items: FlotaChecklistItemFormDto[]): RespuestasLocales => {
    const r: RespuestasLocales = {}
    items.forEach(it => {
        if (it.fallaAbiertaId) {
            r[it.itemId] = { respuesta: 'FALLA', sigue: true, gravedad: it.fallaAbiertaGravedad ?? 'PUEDE_CIRCULAR', fotos: [] }
        }
    })
    return r
}

// Gravedad con la que se abre el editor de falla (C27a)
export const gravedadInicial = (item: FlotaChecklistItemFormDto): GravedadFalla | null =>
    item.siempreNoCircular || item.critico ? 'NO_CIRCULAR' : null

// "Todo OK en este grupo": marca OK los pendientes sin tocar lo ya marcado
export const marcarGrupoOk = (respuestas: RespuestasLocales, grupo: GrupoChecklist): RespuestasLocales => {
    const r = { ...respuestas }
    grupo.items.forEach(it => {
        if (!r[it.itemId]) r[it.itemId] = { respuesta: 'OK' }
    })
    return r
}

export const pendientesGrupo = (respuestas: RespuestasLocales, grupo: GrupoChecklist): number =>
    grupo.items.filter(it => !respuestas[it.itemId]).length

export const fallasGrupo = (respuestas: RespuestasLocales, grupo: GrupoChecklist): number =>
    grupo.items.filter(it => respuestas[it.itemId]?.respuesta === 'FALLA').length

export const primerGrupoPendiente = (respuestas: RespuestasLocales, grupos: GrupoChecklist[]): number =>
    grupos.findIndex(g => pendientesGrupo(respuestas, g) > 0)

export const conteoRespuestas = (respuestas: RespuestasLocales): { ok: number, falla: number, na: number } => {
    const c = { ok: 0, falla: 0, na: 0 }
    Object.values(respuestas).forEach(r => {
        if (r.respuesta === 'OK') c.ok++
        else if (r.respuesta === 'FALLA') c.falla++
        else if (r.respuesta === 'NA') c.na++
    })
    return c
}

export const comentarioFalla = (r: RespuestaLocal): string => {
    const chip = r.chip && r.chip !== 'Otro' ? r.chip : ''
    const detalle = (r.detalle ?? '').trim()
    return [chip, detalle].filter(x => x.length > 0).join(' · ').substring(0, MAX_COMENTARIO_FALLA)
}

// Falla nueva: foto 0-3 (opcional desde 2026-12-17: se agrega después desde la ficha) + comentario (chip o texto) + gravedad;
// SiempreNoCircular obliga NO_CIRCULAR (C22/C27a)
export const validarFallaChecklist = (item: FlotaChecklistItemFormDto, r: RespuestaLocal): string | null => {
    if (r.sigue) return null
    const fotos = r.fotos ?? []
    if (fotos.length > MAX_FOTOS_FALLA) return `Máximo ${MAX_FOTOS_FALLA} fotos por falla.`
    if (comentarioFalla(r).length === 0) return r.chip === 'Otro' ? 'Escriba qué tiene.' : 'Elija qué tiene o escríbalo.'
    if ((r.detalle ?? '').length > MAX_DETALLE_FALLA) return `El detalle admite hasta ${MAX_DETALLE_FALLA} caracteres.`
    if (!r.gravedad) return 'Indique si se puede circular así.'
    if (item.siempreNoCircular && r.gravedad !== 'NO_CIRCULAR') return 'Este punto siempre impide circular.'
    return null
}

// Resultado previsto (C22): sobre todas las fallas abiertas del camion tras guardar (OK no cierra una falla abierta)
export const resultadoPrevisto = (items: FlotaChecklistItemFormDto[], respuestas: RespuestasLocales): ResultadoChecklist => {
    let noCircular = false
    let otras = false
    items.forEach(it => {
        const r = respuestas[it.itemId]
        let gravedad: GravedadFalla | null = null
        if (r?.respuesta === 'FALLA') gravedad = r.gravedad ?? it.fallaAbiertaGravedad ?? 'PUEDE_CIRCULAR'
        // La gravedad nunca baja sola: si sigue abierta cuenta la mayor
        if (it.fallaAbiertaId && it.fallaAbiertaGravedad === 'NO_CIRCULAR') gravedad = 'NO_CIRCULAR'
        else if (it.fallaAbiertaId && !gravedad) gravedad = it.fallaAbiertaGravedad ?? 'PUEDE_CIRCULAR'
        if (gravedad === 'NO_CIRCULAR') noCircular = true
        else if (gravedad === 'PUEDE_CIRCULAR') otras = true
    })
    return noCircular ? 'NO_APTO' : otras ? 'APTO_OBS' : 'APTO'
}

export interface ValidacionChecklist {
    pendientes: number
    grupoPendiente: string | null
    itemsInvalidos: number[]
}

export const validarChecklist = (items: FlotaChecklistItemFormDto[], respuestas: RespuestasLocales): ValidacionChecklist => {
    const sinMarcar = items.filter(it => !respuestas[it.itemId])
    const invalidos = items.filter(it => {
        const r = respuestas[it.itemId]
        if (!r) return false
        if (r.respuesta === 'NA' && !it.permiteNA) return true
        return r.respuesta === 'FALLA' && validarFallaChecklist(it, r) !== null
    }).map(it => it.itemId)
    return {
        pendientes: sinMarcar.length,
        grupoPendiente: sinMarcar.length > 0 ? sinMarcar[0].grupo : null,
        itemsInvalidos: invalidos
    }
}

// Comentario de una falla que sigue abierta (el SP exige comentario en toda FALLA)
export const comentarioSigue = (item: FlotaChecklistItemFormDto): string =>
    item.fallaAbiertaDesde ? `Sigue (abierta desde ${formatoDiaMes(item.fallaAbiertaDesde)})` : 'Sigue'

export const armarRespuestasChecklist = (items: FlotaChecklistItemFormDto[], respuestas: RespuestasLocales): ChecklistRespuestaItem[] =>
    items.filter(it => respuestas[it.itemId]).map(it => {
        const r = respuestas[it.itemId]
        if (r.respuesta !== 'FALLA') return { itemId: it.itemId, respuesta: r.respuesta, comentario: null, gravedad: null }
        if (r.sigue) {
            return { itemId: it.itemId, respuesta: 'FALLA', comentario: comentarioSigue(it), gravedad: r.gravedad ?? it.fallaAbiertaGravedad ?? 'PUEDE_CIRCULAR' }
        }
        const gravedad: GravedadFalla = it.siempreNoCircular ? 'NO_CIRCULAR' : (r.gravedad ?? 'PUEDE_CIRCULAR')
        return { itemId: it.itemId, respuesta: 'FALLA', comentario: comentarioFalla(r), gravedad }
    })

// Fotos por item: solo fallas nuevas (las que "siguen" no llevan foto nueva)
export const fotosChecklist = (respuestas: RespuestasLocales): Record<number, FotoLocal[]> => {
    const r: Record<number, FotoLocal[]> = {}
    Object.keys(respuestas).forEach(k => {
        const id = Number(k)
        const resp = respuestas[id]
        if (resp.respuesta === 'FALLA' && !resp.sigue && (resp.fotos ?? []).length > 0) r[id] = resp.fotos ?? []
    })
    return r
}

export const armarRequestChecklist = (
    camionId: number, km: number, plantillaId: number, plantillaVersion: number,
    items: FlotaChecklistItemFormDto[], respuestas: RespuestasLocales,
    usuario: string, claveCliente: string, confirmarSalto: boolean, observaciones: string = ''
): RegistrarChecklistRequest => ({
    camionId,
    km,
    plantillaId,
    plantillaVersion,
    observaciones: textoONull(observaciones, MAX_OBSERVACIONES),
    respuestas: armarRespuestasChecklist(items, respuestas),
    usuario,
    claveCliente,
    confirmarSalto
})

// PLANTILLA_CAMBIO: se conservan las respuestas de los items que siguen en la plantilla nueva;
// los nuevos quedan pendientes y los que ahora tienen falla abierta llegan como "Sigue"
export const conservarRespuestas = (previas: RespuestasLocales, nuevosItems: FlotaChecklistItemFormDto[]): RespuestasLocales => {
    const r = respuestasIniciales(nuevosItems)
    nuevosItems.forEach(it => {
        const p = previas[it.itemId]
        if (!p) return
        if (p.respuesta === 'NA' && !it.permiteNA) return
        if (p.sigue && !it.fallaAbiertaId) return
        r[it.itemId] = p
    })
    return r
}

// Fallas para la pantalla de resultado y la de confirmar
export interface FallaResumen {
    itemId: number
    descripcion: string
    gravedad: GravedadFalla
    nueva: boolean
    comentario: string
    fotos: number
}

export const fallasDelChecklist = (items: FlotaChecklistItemFormDto[], respuestas: RespuestasLocales): FallaResumen[] =>
    items.filter(it => respuestas[it.itemId]?.respuesta === 'FALLA').map(it => {
        const r = respuestas[it.itemId]
        return {
            itemId: it.itemId,
            descripcion: `${it.grupo} · ${it.descripcion}`,
            gravedad: (it.siempreNoCircular ? 'NO_CIRCULAR' : r.gravedad ?? it.fallaAbiertaGravedad ?? 'PUEDE_CIRCULAR') as GravedadFalla,
            nueva: !r.sigue,
            comentario: r.sigue ? comentarioSigue(it) : comentarioFalla(r),
            fotos: (r.fotos ?? []).length
        }
    }).sort((a, b) => (a.gravedad === 'NO_CIRCULAR' ? 0 : 1) - (b.gravedad === 'NO_CIRCULAR' ? 0 : 1))

// ---------------------------------------------------------------- Borradores en AsyncStorage
export const claveBorradorMantenimiento = (usuario: string, camionId: number): string => `flota_mant_${usuario}_${camionId}`
export const prefijoBorradorChecklist = (usuario: string, camionId: number): string => `flota_chk_${usuario}_${camionId}_`
export const claveBorradorChecklist = (usuario: string, camionId: number, hoy: Date = new Date()): string =>
    `${prefijoBorradorChecklist(usuario, camionId)}${fechaISO(hoy)}`
export const claveRecientes = (usuario: string): string => `flota_recientes_${usuario}`

// Claves de borradores de checklist de otros dias (se descartan solos)
export const borradoresChecklistViejos = (claves: readonly string[], usuario: string, camionId: number, hoy: Date = new Date()): string[] => {
    const prefijo = prefijoBorradorChecklist(usuario, camionId)
    const deHoy = claveBorradorChecklist(usuario, camionId, hoy)
    return claves.filter(c => c.startsWith(prefijo) && c !== deHoy)
}

export interface CamionReciente {
    id: number
    placa: string
    codigoInterno: string
    descripcion: string
}

// Usados recientemente (en el equipo): el ultimo primero, sin repetir, maximo 3
export const agregarReciente = (lista: CamionReciente[], c: CamionReciente, max: number = 3): CamionReciente[] =>
    [c, ...lista.filter(x => x.id !== c.id)].slice(0, max)

// ================================================================ Entrega 2 (PLAN §9): combustible
// Topes de la app (la regla oficial esta en el SP): C17, C24 y arquitectura-fase2 §4
export const MAX_FOTOS_COMBUSTIBLE = 2
export const MAX_DIAS_ATRAS_COMBUSTIBLE = 7          // C24 / A3
export const MAX_GALONES = 300
export const MAX_TOTAL_COMBUSTIBLE = 50000
export const PRECIO_GALON_MIN = 40                   // C24: fuera de L 40-250 se rechaza (galones/total invertidos)
export const PRECIO_GALON_MAX = 250
export const MAX_GASOLINERA = 100

export const FORMAS_PAGO: { valor: FormaPago, titulo: string, sub: string }[] = [
    { valor: 'EFECTIVO', titulo: 'Efectivo', sub: 'viáticos' },
    { valor: 'TARJETA_EMPRESA', titulo: 'Tarjeta de la empresa', sub: '' },
    { valor: 'VALE', titulo: 'Vale', sub: 'orden de compra' },
]

export const textoFormaPago = (f: FormaPago | string | null | undefined): string =>
    FORMAS_PAGO.find(x => x.valor === f)?.titulo ?? '-'

export const MENSAJE_SIN_FACTURA = 'Se guardará como pendiente de comprobante. Podrá agregar la foto de la factura después desde la ficha del camión.'

// 18.5 -> "18.5" / 7.8333 -> "7.83" (sin ceros de sobra)
export const formatoDecimal = (n: number | null | undefined, decimales: number = 2): string => {
    if (n === null || n === undefined || isNaN(n)) return '-'
    const [ent, dec] = Math.abs(n).toFixed(decimales).split('.')
    const d = (dec ?? '').replace(/0+$/, '')
    return `${n < 0 ? '-' : ''}${ent.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${d ? '.' + d : ''}`
}

// Teclado con punto decimal (galones y total): maximo `maxDecimales` y 6 enteros, sin ceros de sobra a la izquierda
export const teclearDecimal = (actual: string, tecla: string, maxDecimales: number = 2, maxEnteros: number = 6): string => {
    if (tecla === 'BORRAR') return actual.slice(0, -1)
    if (tecla === 'LIMPIAR') return ''
    if (tecla === '.') {
        if (actual.includes('.') || maxDecimales <= 0) return actual
        return (actual === '' ? '0' : actual) + '.'
    }
    if (!/^[0-9]$/.test(tecla)) return actual
    const [ent, dec] = actual.split('.')
    if (dec !== undefined) return dec.length >= maxDecimales ? actual : actual + tecla
    if (ent.length >= maxEnteros) return actual
    if (ent === '0') return tecla
    return actual + tecla
}

export const numeroDeTexto = (texto: string): number | null => {
    if (!texto || texto === '.') return null
    const n = parseFloat(texto)
    return isNaN(n) ? null : n
}

export const precioPorGalon = (galones: number | null, total: number | null): number | null =>
    galones && galones > 0 && total !== null && total > 0 ? Math.round((total / galones) * 100) / 100 : null

export type PasoCombustible = 'KM' | 'CARGA' | 'DETALLE' | 'FACTURA'
export const PASOS_COMBUSTIBLE: PasoCombustible[] = ['KM', 'CARGA', 'DETALLE', 'FACTURA']
export const ETIQUETAS_PASOS_COMBUSTIBLE = ['1 Km', '2 Carga', '3 Detalle', '4 Factura']

export interface FormularioCombustible {
    fecha: string                    // yyyy-MM-dd; '' = sin elegir (A3: sin valor por defecto)
    kmTexto: string                  // A3: arranca vacio
    galonesTexto: string
    totalTexto: string
    gasolinera: string
    tanqueLleno: boolean | null      // se pregunta siempre (decide el rendimiento)
    formaPago: FormaPago | null
    numeroFactura: string
    fotos: FotoLocal[]
}

export const formularioCombustibleInicial = (formaPago: FormaPago | null = null): FormularioCombustible => ({
    fecha: '', kmTexto: '', galonesTexto: '', totalTexto: '', gasolinera: '',
    tanqueLleno: null, formaPago, numeroFactura: '', fotos: []
})

export const hayDatosCombustible = (f: FormularioCombustible | null): boolean =>
    !!f && (f.kmTexto !== '' || f.galonesTexto !== '' || f.totalTexto !== '' || f.gasolinera.trim() !== '' || f.fotos.length > 0)

// Aviso de digitacion (no bloquea): galones mayores que el tanque. Sin capacidad cargada no se avisa.
export const avisoGalonesTanque = (galones: number | null, capacidad: number | null | undefined, placa: string = 'el camión'): string | null => {
    if (!galones || !capacidad || capacidad <= 0 || galones <= capacidad) return null
    // Si dividido entre 10 cabe en el tanque, probablemente falto el punto decimal
    const sugerido = galones / 10 <= capacidad ?` ¿Quiso decir ${formatoDecimal(galones / 10, 3)}?` : ''
    return `${formatoDecimal(galones, 3)} gal es más que el tanque de ${placa} (${formatoDecimal(capacidad)} gal).${sugerido}`
}

export const textoPrecioFueraDeRango = (precio: number): string =>
    `L ${formatoDecimal(precio)} por galón está fuera del rango L ${PRECIO_GALON_MIN}–${PRECIO_GALON_MAX}. Revise el punto decimal.`

// Valida solo el paso actual; null = puede avanzar. La regla oficial del km (KmRango/KmMaximo) esta en el SP (A1).
export const validarPasoCombustible = (
    paso: PasoCombustible, f: FormularioCombustible, kmActual: number, hoy: Date = new Date()
): string | null => {
    switch (paso) {
        case 'KM': {
            const fecha = f.fecha ? aFecha(`${f.fecha}T00:00:00`) : null
            if (!fecha) return 'Elija la fecha de la factura.'
            const dias = diferenciaDias(fecha, hoy)
            if (dias < 0) return 'La fecha no puede ser futura.'
            if (dias > MAX_DIAS_ATRAS_COMBUSTIBLE) return `La fecha no puede tener más de ${MAX_DIAS_ATRAS_COMBUSTIBLE} días de atraso.`
            const km = parseInt(soloDigitos(f.kmTexto) || '0', 10)
            if (!(km > 0)) return 'Escriba el km del tablero al cargar.'
            if (dias === 0 && km < kmActual) return `Con fecha de hoy el km no puede ser menor que la última lectura (${formatoKm(kmActual)}).`
            return null
        }
        case 'CARGA': {
            const galones = numeroDeTexto(f.galonesTexto)
            const total = numeroDeTexto(f.totalTexto)
            if (!galones || galones <= 0) return 'Escriba los galones cargados.'
            if (galones > MAX_GALONES) return `Los galones no pueden pasar de ${MAX_GALONES}.`
            if (!total || total <= 0) return 'Escriba el total pagado en Lempiras.'
            if (total > MAX_TOTAL_COMBUSTIBLE) return `El total no puede pasar de ${formatoMoneda(MAX_TOTAL_COMBUSTIBLE)}.`
            const precio = precioPorGalon(galones, total) ?? 0
            if (precio < PRECIO_GALON_MIN || precio > PRECIO_GALON_MAX) return textoPrecioFueraDeRango(precio)
            return null
        }
        case 'DETALLE': {
            const g = f.gasolinera.trim()
            if (g.length === 0) return 'Escriba la gasolinera donde cargó.'
            if (g.length > MAX_GASOLINERA) return `La gasolinera admite hasta ${MAX_GASOLINERA} caracteres.`
            if (f.tanqueLleno === null) return 'Indique si llenó el tanque.'
            if (!f.formaPago) return 'Elija la forma de pago.'
            if (f.numeroFactura.trim().length > 50) return 'El n.º de factura admite hasta 50 caracteres.'
            return null
        }
        case 'FACTURA':
            // A2: la foto es opcional; sin foto queda "pendiente de comprobante" (se confirma al guardar)
            return f.fotos.length > MAX_FOTOS_COMBUSTIBLE ? `Máximo ${MAX_FOTOS_COMBUSTIBLE} fotos.` : null
    }
    return null
}

export const primerPasoCombustibleInvalido = (
    f: FormularioCombustible, kmActual: number, hoy: Date = new Date()
): { indice: number, mensaje: string } | null => {
    for (let i = 0; i < PASOS_COMBUSTIBLE.length; i++) {
        const m = validarPasoCombustible(PASOS_COMBUSTIBLE[i], f, kmActual, hoy)
        if (m) return { indice: i, mensaje: m }
    }
    return null
}

// Paso al que vuelve la app segun el codigo del SP (KM_* vuelve al km — §9 A1)
export const pasoPorCodigoCombustible = (codigo: string | null | undefined): PasoCombustible | null => {
    if (!codigo) return null
    if (/^KM_|^KM$|FECHA/.test(codigo)) return 'KM'
    if (/GALON|PRECIO|TOTAL|DUPLICADA/.test(codigo)) return 'CARGA'
    if (/GASOLINERA|FORMA_PAGO|FACTURA_NUMERO/.test(codigo)) return 'DETALLE'
    if (/COMPROBANTE|ARCHIVO|FOTO/.test(codigo)) return 'FACTURA'
    return null
}

// Normaliza espacios (el SP tambien lo hace, C28)
export const normalizarGasolinera = (texto: string): string => texto.replace(/\s+/g, ' ').trim()

export const armarRequestCombustible = (
    camionId: number, f: FormularioCombustible, usuario: string, claveCliente: string, confirmarGalones: boolean
): RegistrarCargaCombustibleRequest => ({
    camionId,
    fechaCarga: f.fecha,
    km: parseInt(soloDigitos(f.kmTexto) || '0', 10),
    galones: numeroDeTexto(f.galonesTexto) ?? 0,
    total: numeroDeTexto(f.totalTexto) ?? 0,
    gasolinera: normalizarGasolinera(f.gasolinera).substring(0, MAX_GASOLINERA),
    tanqueLleno: f.tanqueLleno === true,
    formaPago: f.formaPago ?? 'EFECTIVO',
    numeroFactura: textoONull(f.numeroFactura, 50),
    observaciones: null,
    usuario,
    claveCliente,
    confirmarSalto: false,
    confirmarGalones
})

// GasolinerasSugeridas: acepta string[] u objetos { gasolinera | nombre }; sin repetir (sin mayusculas/espacios)
export const normalizarSugerencias = (datos: any): string[] => {
    if (!Array.isArray(datos)) return []
    const vistos = new Set<string>()
    const r: string[] = []
    datos.forEach(d => {
        const nombre = typeof d === 'string' ? d : (d?.gasolinera ?? d?.nombre ?? '')
        const limpio = normalizarGasolinera(String(nombre ?? ''))
        const clave = limpio.toLowerCase()
        if (limpio && !vistos.has(clave)) {
            vistos.add(clave)
            r.push(limpio)
        }
    })
    return r
}

// Filtra en el equipo las sugerencias ya traidas mientras se escribe
export const filtrarSugerencias = (lista: string[], texto: string, max: number = 6): string[] => {
    const t = normalizarGasolinera(texto).toLowerCase()
    const r = t ? lista.filter(s => s.toLowerCase().includes(t) && s.toLowerCase() !== t) : lista
    return r.slice(0, max)
}

export const unidadRendimiento = (unidad: string | null | undefined): string => unidad === 'MI' ? 'mi/gal' : 'km/gal'

// "05/12/2026 · Puma Bulevar · 128,742 km · 18.5 gal" de una carga sin comprobante (§9 A4)
export const resumenCargaPendiente = (c: FlotaCargaPendienteDto): string =>
    [formatoFecha(c.fecha), c.gasolinera, c.km !== null && c.km !== undefined ? formatoKm(c.km) : null,
    c.galones !== null && c.galones !== undefined ? `${formatoDecimal(c.galones, 3)} gal` : null,
    c.total !== null && c.total !== undefined ? formatoMoneda(c.total) : null].filter(Boolean).join(' · ')

export const claveBorradorCombustible = (usuario: string, camionId: number): string => `flota_comb_${usuario}_${camionId}`
export const claveFormaPago = (usuario: string): string => `flota_formapago_${usuario}`

// ================================================================ Entrega 2 (PLAN §9): reportar falla (C27b)
export interface FormularioReportarFalla {
    itemId: number | null            // null = "Otra falla"
    otra: boolean
    descripcion: string              // solo "Otra falla": que falla (obligatoria)
    chip?: string
    detalle: string
    gravedad: GravedadFalla | null
    fotos: FotoLocal[]
}

export const validarReportarFalla = (f: FormularioReportarFalla, item: FlotaChecklistItemFormDto | null): string | null => {
    if (!f.otra && !item) return 'Elija qué parte falla.'
    if (f.fotos.length > MAX_FOTOS_FALLA) return `Máximo ${MAX_FOTOS_FALLA} fotos por falla.`
    if (f.otra) {
        if (f.descripcion.trim().length === 0) return 'Describa la falla.'
        if (f.descripcion.trim().length > MAX_DETALLE_FALLA) return `La descripción admite hasta ${MAX_DETALLE_FALLA} caracteres.`
    } else if (comentarioFalla({ respuesta: 'FALLA', chip: f.chip, detalle: f.detalle }).length === 0) {
        return f.chip === 'Otro' ? 'Escriba qué tiene.' : 'Elija qué tiene o escríbalo.'
    }
    if (f.detalle.length > MAX_DETALLE_FALLA) return `El detalle admite hasta ${MAX_DETALLE_FALLA} caracteres.`
    if (!f.gravedad) return 'Indique si se puede circular así.'
    if (item?.siempreNoCircular && f.gravedad !== 'NO_CIRCULAR') return 'Este punto siempre impide circular.'
    return null
}

export const armarRequestReportarFalla = (
    camionId: number, f: FormularioReportarFalla, item: FlotaChecklistItemFormDto | null, usuario: string, claveCliente: string
): ReportarFallaRequest => {
    const comentario = comentarioFalla({ respuesta: 'FALLA', chip: f.chip, detalle: f.detalle })
    const descripcion = f.otra ? f.descripcion.trim().substring(0, MAX_DETALLE_FALLA) : null
    return {
        camionId,
        itemId: f.otra ? null : (item?.itemId ?? null),
        descripcion,
        // El SP exige comentario: con "Otra falla" sin chip ni detalle se usa la descripcion
        comentario: comentario || descripcion || '',
        gravedad: item?.siempreNoCircular ? 'NO_CIRCULAR' : (f.gravedad ?? 'PUEDE_CIRCULAR'),
        usuario,
        claveCliente
    }
}
