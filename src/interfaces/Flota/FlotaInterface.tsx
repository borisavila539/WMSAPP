// Tipos espejo de los DTOs de api/IM_WMS_Flota/ (camelCase de System.Text.Json).
// Contrato: trabajo\flota-camiones\PLAN.md (C1-C27), arquitectura.md §2 y arquitectura-fase2.md §2.
// Entrega 1: Fase 1 + checklist. Entrega 2 (PLAN §9): combustible y "Reportar falla" fuera del checklist.

// ---------------------------------------------------------------- Envoltura comun
export interface FlotaRespuesta<T> {
    exito: boolean
    mensaje: string
    datos: T
}

// ---------------------------------------------------------------- Literales
export type EstadoCamion = 'ACTIVO' | 'TALLER' | 'BAJA'
export type EstadoSemaforo = 'VENCIDO' | 'PROXIMO' | 'AL_DIA' | 'SIN_REGISTRO'
export type RespuestaChecklist = 'OK' | 'FALLA' | 'NA'
export type GravedadFalla = 'PUEDE_CIRCULAR' | 'NO_CIRCULAR'
export type ResultadoChecklist = 'APTO' | 'APTO_OBS' | 'NO_APTO'
// Valores reales de SQL (Checklist_Hoy, C22), no los de arquitectura-fase2
export type EstadoOperativo = 'APTO' | 'APTO_OBS' | 'NO_APTO'
export type EstadoFalla = 'ABIERTA' | 'EN_TALLER' | 'RESUELTA' | 'DESCARTADA'
export type CorreoEstado = 'NO_APLICA' | 'PENDIENTE' | 'ENCOLADO' | 'ENVIADO' | 'ERROR' | 'SIN_DEST'
// C27c: formas de pago fijas (CHECK en la tabla)
export type FormaPago = 'EFECTIVO' | 'TARJETA_EMPRESA' | 'VALE'
// Destino de AgregarArchivo (C17 + A2): MANTENIMIENTO o COMBUSTIBLE (carga)
export type DestinoArchivo = 'MANTENIMIENTO' | 'COMBUSTIBLE' | 'FALLA'   // FALLA: referenciaId = FallaId (2026-12-17)

// ---------------------------------------------------------------- Camion y motorista
export interface FlotaCamionDto {
    id: number
    codigoInterno: string
    placa: string
    marca: string | null
    modelo: string | null
    anio: number | null
    vin?: string | null
    tipoVehiculoId?: number | null
    tipoVehiculo?: string | null
    capacidadTon?: number | null
    unidadOdometro?: 'KM' | 'MI' | null
    estado: EstadoCamion
    motoristaId: number | null
    motoristaNombre: string | null
    motoristaNumeroColaborador?: string | null
    kmActual: number
    fechaKmActual: string | null
    diasSinLectura: number | null
    observaciones?: string | null
    serviciosVencidos: number
    serviciosProximos: number
    documentosVencidos: number
    documentosProximos: number
    // Fase 2 (C21)
    estadoOperativo?: EstadoOperativo | string | null
    checklistHoyResultado?: ResultadoChecklist | null
    fallasAbiertas?: number
    fallasNoCircular?: number
    // Entrega 2 (C21): capacidad del tanque para el aviso de galones; null = no se valida
    capacidadTanqueGal?: number | null
}

export interface FlotaMotoristaDto {
    id: number
    numeroColaborador: string
    nombre: string
    licenciaNumero?: string | null
    licenciaCategoria?: string | null
    licenciaVencimiento?: string | null
    licenciaDiasRestantes?: number | null
    licenciaEstado?: string | null
    activo: boolean
    camionId: number | null
    camionCodigo: string | null
    camionPlaca: string | null
}

export interface FlotaInicioDto {
    motorista: FlotaMotoristaDto
    camionAsignado: FlotaCamionDto | null
}

export interface FlotaEstadoServicioDto {
    planId: number
    camionId: number
    tipoServicioId: number
    tipoServicio: string
    intervaloKm: number | null
    intervaloDias: number | null
    avisoKm: number | null
    avisoDias: number | null
    ultimoMantenimientoId: number | null
    fechaBase: string | null
    kmBase: number | null
    proximoKm: number | null
    proximaFecha: string | null
    kmRestante: number | null
    diasRestantes: number | null
    estado: EstadoSemaforo | string
    motivo: string | null
    activo: boolean
}

export interface FlotaEstadoDocumentoDto {
    origen: 'CAMION' | 'MOTORISTA' | string
    documentoId: number | null
    camionId: number | null
    motoristaId: number | null
    motoristaNombre: string | null
    tipoDocumentoId: number | null
    tipoDocumento: string
    numero: string | null
    fechaVencimiento: string
    avisoDias: number
    diasRestantes: number
    estado: EstadoSemaforo | string
}

export interface FlotaEstadoOperativoDto {
    camionId: number
    estadoOperativo: EstadoOperativo | string
    checklistHoyId: number | null
    checklistHoyResultado: ResultadoChecklist | null
    checklistHoyHora: string | null
    checklistHoyMotorista: string | null
    requiereChecklist: boolean
    motivoNoPuede?: string | null
    fallasAbiertas: number
    fallasNoCircular: number
    fallasPuedeCircular?: number
}

export interface FlotaFallaDto {
    id: number
    camionId: number
    camionCodigo: string
    placa: string
    itemId: number | null
    grupo: string
    descripcion: string
    ultimoComentario: string | null
    gravedad: GravedadFalla
    estado: EstadoFalla
    fechaReporte: string
    reportadoPor: string | null
    vecesReportada: number
    ultimoReporte: string | null
    ultimoReporteOk: string | null
    diasAbierta: number
    mantenimientoId: number | null
    fechaCierre: string | null
    usuarioCierre: string | null
    comentarioCierre: string | null
    cantidadFotos: number
}

export interface FlotaEstadoCamionDto {
    camion: FlotaCamionDto
    servicios: FlotaEstadoServicioDto[]
    documentos: FlotaEstadoDocumentoDto[]
    operativo: FlotaEstadoOperativoDto | null
    fallasAbiertas: FlotaFallaDto[]
    // §8 (2026-12-10): mantenimientos sin foto de comprobante (mas reciente primero); puede venir vacio o ausente
    mantenimientosSinComprobante?: FlotaMantenimientoPendienteDto[] | null
    // §9 A4: cargas de combustible sin foto de la factura (despues del result set de mantenimientos)
    cargasSinComprobante?: FlotaCargaPendienteDto[] | null
}

// §8.2: mantenimiento no anulado sin ningun archivo activo (estado derivado SinComprobante)
export interface FlotaMantenimientoPendienteDto {
    mantenimientoId: number
    fecha: string
    km: number | null
    taller: string | null
    costoTotal: number | null
    numeroFactura: string | null
    fechaRegistro: string | null
}

// §9 A4: carga de combustible no anulada sin ningun archivo activo
export interface FlotaCargaPendienteDto {
    cargaCombustibleId: number
    fecha: string
    km: number | null
    gasolinera: string | null
    galones: number | null
    total: number | null
    fechaRegistro: string | null
}

// ---------------------------------------------------------------- Catalogos
export interface FlotaTallerDto {
    id: number
    nombre: string
    contacto: string | null
    telefono: string | null
    direccion: string | null
    codigoProveedorAX?: string | null
    activo: boolean
}

export interface FlotaTipoServicioDto {
    id: number
    nombre: string
    intervaloKmDefecto: number | null
    intervaloDiasDefecto: number | null
    avisoKmDefecto: number | null
    avisoDiasDefecto: number | null
    aplicaPorDefecto: boolean
    activo: boolean
    orden?: number | null
}

// ---------------------------------------------------------------- Respuesta de escrituras (C2 + C19)
export interface FlotaRegistroRespuestaDto {
    id: number
    codigo: string | null
    requiereConfirmacion: boolean
    kmAnterior: number | null
    kmActual: number | null
    planesReiniciados: number | null
    mensaje: string | null
    resultado?: ResultadoChecklist | null
    fallasNuevas?: number | null
    fallasResueltas?: number | null
    correoEstado?: CorreoEstado | string | null
    sinComprobante?: boolean | null   // §8 / §9 A2: mantenimiento o carga guardados sin foto
    // C19, combustible (las anomalias NO se muestran al motorista, C24)
    precioGalon?: number | null
    rendimiento?: number | null
    rendimientoPromedio?: number | null
    anomalias?: { codigo: string, mensaje: string }[] | null
}

// ---------------------------------------------------------------- Kilometraje
export interface RegistrarKilometrajeRequest {
    camionId: number
    km: number
    usuario: string
    claveCliente: string
    confirmarSalto: boolean
}

// ---------------------------------------------------------------- Mantenimiento
export interface MantenimientoServicioItem {
    tipoServicioId: number
    costo: number | null
    observacion: string | null
}

export interface MantenimientoPiezaItem {
    descripcion: string
    numeroParte: string | null
    cantidad: number
    costoUnitario: number | null
    tipoServicioId: number | null
}

// Viaja como campo "datos" (JSON) del multipart; los archivos van en "comprobantes" (C16/C25)
export interface RegistrarMantenimientoRequest {
    camionId: number
    fecha: string            // yyyy-MM-dd
    km: number
    tallerId: number
    numeroFactura: string | null
    costoTotal: number | null
    observaciones: string | null
    servicios: MantenimientoServicioItem[]
    piezas: MantenimientoPiezaItem[]
    fallasResueltasIds: number[]   // C23
    usuario: string
    claveCliente: string
    confirmarSalto: boolean
}

// ---------------------------------------------------------------- Combustible (C24, C27c, C28, §9 A1-A3)
// Viaja como campo "datos" (JSON) del multipart; las fotos de la factura van en "comprobantes" (0-2, A2)
export interface RegistrarCargaCombustibleRequest {
    camionId: number
    fechaCarga: string          // yyyy-MM-dd, obligatoria (fecha de la factura, hasta 7 dias atras)
    km: number                  // A1: es lectura del camion (reglas KM_*)
    galones: number
    total: number               // Lempiras
    gasolinera: string          // C28: texto libre obligatorio
    tanqueLleno: boolean
    formaPago: FormaPago
    numeroFactura: string | null
    observaciones: string | null
    usuario: string
    claveCliente: string
    confirmarSalto: boolean     // no se usa desde la regla del km (§6); se envia en false
    confirmarGalones: boolean   // CONFIRMAR_GALONES (galones > capacidad del tanque)
}

// GET GasolinerasSugeridas?usuario=&texto= (C28): ultimas del motorista + mas usadas de la flota (top 10)
export interface FlotaGasolineraSugeridaDto {
    gasolinera?: string | null
    nombre?: string | null
    usos?: number | null
    propia?: boolean | null
}

// ---------------------------------------------------------------- Reportar falla fuera del checklist (C27b)
// Viaja como campo "datos" (JSON) del multipart; las fotos (1-3) van en "fotos"
export interface ReportarFallaRequest {
    camionId: number
    itemId: number | null       // null = "Otra falla"
    descripcion: string | null  // obligatoria con "Otra falla" (lo que escribe el motorista)
    comentario: string
    gravedad: GravedadFalla
    usuario: string
    claveCliente: string
}

// ---------------------------------------------------------------- Checklist
export interface FlotaChecklistItemFormDto {
    itemId: number
    grupo: string
    ordenGrupo: number
    descripcion: string
    ayuda?: string | null
    orden: number
    permiteNA: boolean
    critico: boolean               // C27a: preselecciona "No debe circular"
    siempreNoCircular: boolean     // C27a: obliga "No debe circular"
    fallaAbiertaId: number | null
    fallaAbiertaGravedad: GravedadFalla | null
    fallaAbiertaDesde: string | null
}

export interface FlotaChecklistFormularioDto {
    camionId: number
    plantillaId: number
    plantillaNombre: string
    plantillaVersion: number
    tipoVehiculo: string | null
    kmActual: number
    unidadOdometro: 'KM' | 'MI' | null
    checklistHoyId: number | null
    checklistHoyResultado: ResultadoChecklist | null
    checklistHoyHora: string | null
    checklistHoyMotorista: string | null
    camionCodigo?: string | null
    placa?: string | null
    puedeRegistrar?: boolean
    motivoNoPuede?: string | null
    estadoOperativo?: EstadoOperativo | string | null
    items: FlotaChecklistItemFormDto[]
}

export interface ChecklistRespuestaItem {
    itemId: number
    respuesta: RespuestaChecklist
    comentario: string | null
    gravedad: GravedadFalla | null
}

// Viaja como campo "datos" (JSON) del multipart; las fotos van en "foto_<ItemId>" (C22/C25)
export interface RegistrarChecklistRequest {
    camionId: number
    km: number
    plantillaId: number
    plantillaVersion: number
    observaciones: string | null
    respuestas: ChecklistRespuestaItem[]
    usuario: string
    claveCliente: string
    confirmarSalto: boolean
}

export interface FlotaChecklistDto {
    id: number
    camionId: number
    camionCodigo: string
    placa: string
    fecha: string
    fechaHora: string
    km: number
    motorista: string | null
    usuario: string | null
    plantillaNombre: string | null
    resultado: ResultadoChecklist
    itemsFalla: number
    itemsNA: number
    cantidadFotos: number
    observaciones: string | null
    anulado: boolean
    motivoAnulacion: string | null
}

export interface FlotaChecklistRespuestaDto {
    id: number
    itemId: number
    grupo: string
    descripcion: string
    respuesta: RespuestaChecklist
    comentario: string | null
    gravedad: GravedadFalla | null
    fallaId: number | null
    fallaEstado: EstadoFalla | null
    cantidadFotos: number
}

export interface FlotaChecklistDetalleDto {
    checklist: FlotaChecklistDto
    respuestas: FlotaChecklistRespuestaDto[]
}

// ---------------------------------------------------------------- Parametros de navegacion de las pantallas de resultado
export interface FlotaChecklistResultadoParams {
    camionId: number
    titulo: string                 // "PBC 4521 · CAM-07"
    resultado: ResultadoChecklist
    mensaje: string
    km: number
    motorista: string
    correoEstado: string | null
    conteo: { ok: number, falla: number, na: number }
    fallas: { descripcion: string, gravedad: GravedadFalla, nueva: boolean, comentario: string, fotos: number }[]
}

export interface FlotaMantenimientoExitoParams {
    camionId: number
    titulo: string                 // "PBC 4521 · CAM-07"
    placa: string
    mantenimientoId: number
    km: number
    kmActual: number | null        // km actual del camion despues de guardar
    costoTotal: number | null
    fotos: number
    serviciosIds: number[]
    fallasResueltas: { id: number, titulo: string, gravedad: GravedadFalla }[]
    fallasResueltasConfirmadas: number | null   // cuantas resolvio de verdad el SP (C23)
    mensaje: string | null
    sinComprobante: boolean        // §8: quedo pendiente de la foto del comprobante
}

// §8 / §9 A4: agregar la foto del comprobante a un mantenimiento o a una carga ya registrados
export interface FlotaComprobanteParams {
    camionId: number
    destino?: DestinoArchivo       // default MANTENIMIENTO
    referenciaId?: number          // MantenimientoId o CargaCombustibleId
    mantenimientoId?: number       // forma original (§8); equivale a referenciaId con destino MANTENIMIENTO
    resumen: string                // "05/12/2026 · Taller X · 128,430 km"
}

export interface FlotaCombustibleExitoParams {
    camionId: number
    titulo: string                 // "PBC 4521 · CAM-07"
    cargaId: number
    km: number
    kmActual: number | null
    galones: number
    total: number
    precioGalon: number
    tanqueLleno: boolean
    rendimiento: number | null
    unidadOdometro: 'KM' | 'MI'
    fotos: number
    sinComprobante: boolean
    mensaje: string | null
}

// ---------------------------------------------------------------- Fotos tomadas en el equipo
export interface FotoLocal {
    uri: string
    type: string
    fileName: string
    fileSize?: number
}
