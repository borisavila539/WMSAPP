// Piezas visuales compartidas por las pantallas de Flota (estilo de AuditoriaInternaScreen:
// paleta C, aviso con borde izquierdo, tarjetas, barra de acciones fija, botones de 56 dp).
import React, { FC, ReactNode } from 'react'
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native'
import Icon from 'react-native-vector-icons/FontAwesome5'
import SoundPlayer from 'react-native-sound-player'
import { navy } from '../../../constants/Colors'
import { FlotaFallaDto, GravedadFalla } from '../../../interfaces/Flota/FlotaInterface'
import { formatoDiaMes } from '../flotaLogica'

export const C = {
    fondo: '#F4F6F8',
    superficie: '#FFFFFF',
    borde: '#E5E7EB',
    texto: '#1F2933',
    texto2: '#6B7280',
    pista: '#EEF0F3',
    gris: '#9CA3AF',
    primario: navy,
    acento: '#176B87',
    ok: '#2E7D32', okFondo: '#E8F5E9',
    alerta: '#B26A00', alertaFondo: '#FFF4E5',
    error: '#C62828', errorFondo: '#FDECEA',
    info: '#1E5A8A', infoFondo: '#E8F1F8',
}

export type TipoAviso = 'ok' | 'alerta' | 'error' | 'info'

export interface AvisoFlota {
    tipo: TipoAviso
    texto: string
}

export const ESTILO_AVISO: Record<TipoAviso, { color: string, fondo: string, icono: string }> = {
    ok: { color: C.ok, fondo: C.okFondo, icono: 'check-circle' },
    alerta: { color: C.alerta, fondo: C.alertaFondo, icono: 'exclamation-triangle' },
    error: { color: C.error, fondo: C.errorFondo, icono: 'times-circle' },
    info: { color: C.info, fondo: C.infoFondo, icono: 'info-circle' },
}

// Colores del semaforo: siempre se acompanan de icono y palabra
export const SEMAFORO: Record<string, { color: string, fondo: string, icono: string, texto: string }> = {
    VENCIDO: { color: C.error, fondo: C.errorFondo, icono: 'times-circle', texto: 'VENCIDO' },
    PROXIMO: { color: C.alerta, fondo: C.alertaFondo, icono: 'exclamation-triangle', texto: 'PRÓXIMO' },
    AL_DIA: { color: C.ok, fondo: C.okFondo, icono: 'check-circle', texto: 'AL DÍA' },
    SIN_REGISTRO: { color: C.texto2, fondo: C.pista, icono: 'minus-circle', texto: 'SIN REGISTRO' },
}

export const reproducir = (sonido: 'success' | 'repeat' | 'error') => {
    try {
        SoundPlayer.playSoundFile(sonido, 'mp3')
    } catch {
        // sin sonido no se interrumpe el flujo
    }
}

export const Aviso: FC<{ aviso: AvisoFlota | null, children?: ReactNode }> = ({ aviso, children }) => {
    if (!aviso) return null
    const e = ESTILO_AVISO[aviso.tipo]
    return (
        <View style={[est.aviso, { backgroundColor: e.fondo, borderLeftColor: e.color }]}>
            <Icon name={e.icono} size={16} color={e.color} solid />
            <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={[est.avisoTexto, { color: e.color }]}>{aviso.texto}</Text>
                {children}
            </View>
        </View>
    )
}

export const Chip: FC<{ texto: string, color?: string, fondo?: string }> = ({ texto, color = C.texto2, fondo = C.pista }) => (
    <View style={[est.chip, { backgroundColor: fondo }]}>
        <Text style={[est.chipTexto, { color }]}>{texto}</Text>
    </View>
)

// Etiqueta de estado a la derecha de una fila (palabra en mayusculas con color)
export const Etiqueta: FC<{ texto: string, color: string, fondo: string }> = ({ texto, color, fondo }) => (
    <View style={[est.etiqueta, { backgroundColor: fondo }]}>
        <Text style={[est.etiquetaTexto, { color }]}>{texto}</Text>
    </View>
)

// Barra de pasos: hecho (verde), actual (navy), pendiente (gris)
export const BarraPasos: FC<{ etiquetas: string[], actual: number }> = ({ etiquetas, actual }) => (
    <View style={est.pasos}>
        {etiquetas.map((e, i) => (
            <View key={e} style={[est.paso, i < actual && est.pasoHecho, i === actual && est.pasoActual]}>
                <Text numberOfLines={1} style={[est.pasoTexto, (i <= actual) && { color: '#FFFFFF' }]}>{e}</Text>
            </View>
        ))}
    </View>
)

// Encabezado navy sin flecha atras (pantallas de resultado: no se vuelve al formulario)
export const EncabezadoSinAtras: FC<{ titulo: string, subtitulo: string }> = ({ titulo, subtitulo }) => (
    <View style={est.encabezado}>
        <Text style={est.encabezadoTitulo}>{titulo}</Text>
        <Text style={est.encabezadoSub}>{subtitulo}</Text>
    </View>
)

export const colorGravedad = (g: GravedadFalla | string | null | undefined) =>
    g === 'NO_CIRCULAR' ? { color: C.error, fondo: C.errorFondo } : { color: C.alerta, fondo: C.alertaFondo }

// Fila de falla: icono + "Grupo · Item" + detalle + gravedad en palabra
export const FilaFalla: FC<{ titulo: string, detalle: string, gravedad: GravedadFalla | string | null }> = ({ titulo, detalle, gravedad }) => {
    const g = colorGravedad(gravedad)
    return (
        <View style={[est.fila2, { borderLeftColor: g.color }]}>
            <Icon name={gravedad === 'NO_CIRCULAR' ? 'times-circle' : 'exclamation-triangle'} size={18} color={g.color} solid />
            <View style={{ flex: 1, marginHorizontal: 10 }}>
                <Text style={est.fila2Titulo}>{titulo}</Text>
                {detalle ? <Text style={est.terciario}>{detalle}</Text> : null}
            </View>
            <Etiqueta texto={gravedad === 'NO_CIRCULAR' ? 'NO DEBE\nCIRCULAR' : 'PUEDE\nCIRCULAR'} color={g.color} fondo={g.fondo} />
        </View>
    )
}

export const filaFallaDto = (f: FlotaFallaDto): { titulo: string, detalle: string } => {
    const estado = f.estado === 'EN_TALLER' ? 'En taller' : 'Abierta'
    const partes = [f.ultimoComentario, estado, `desde ${formatoDiaMes(f.fechaReporte)}`]
    if (f.diasAbierta > 0) partes.push(`hace ${f.diasAbierta} ${f.diasAbierta === 1 ? 'día' : 'días'}`)
    return { titulo: `${f.grupo} · ${f.descripcion}`, detalle: partes.filter(Boolean).join(' · ') }
}

// Fila de semaforo (servicios y documentos)
export const FilaSemaforo: FC<{ estado: string, titulo: string, detalle: string }> = ({ estado, titulo, detalle }) => {
    const s = SEMAFORO[estado] ?? SEMAFORO.AL_DIA
    return (
        <View style={[est.fila2, { borderLeftColor: s.color }]}>
            <Icon name={s.icono} size={18} color={s.color} solid />
            <View style={{ flex: 1, marginHorizontal: 10 }}>
                <Text style={est.fila2Titulo}>{titulo}</Text>
                {detalle ? <Text style={est.terciario}>{detalle}</Text> : null}
            </View>
            <Etiqueta texto={s.texto} color={s.color} fondo={s.fondo} />
        </View>
    )
}

export interface BotonModal {
    texto: string
    onPress: () => void
    tipo?: 'primario' | 'secundario' | 'texto' | 'peligro'
}

// Modal centrado con botones apilados (confirmaciones y "salir sin guardar")
export const ModalConfirmar: FC<{ visible: boolean, titulo: string, texto: string, botones: BotonModal[], onCerrar: () => void }> =
    ({ visible, titulo, texto, botones, onCerrar }) => (
        <Modal visible={visible} transparent animationType='fade' onRequestClose={onCerrar}>
            <View style={est.modalFondo}>
                <View style={est.modal}>
                    <Text style={est.modalTitulo}>{titulo}</Text>
                    <Text style={[est.secundario, { marginTop: 6 }]}>{texto}</Text>
                    <View style={{ marginTop: 14 }}>
                        {botones.map((b, i) => (
                            <Pressable
                                key={b.texto}
                                onPress={b.onPress}
                                style={({ pressed }) => [
                                    est.botonModal,
                                    b.tipo === 'secundario' && est.botonSecundario,
                                    (!b.tipo || b.tipo === 'primario') && est.botonPrimario,
                                    b.tipo === 'peligro' && { backgroundColor: C.error },
                                    i > 0 && { marginTop: 8 },
                                    pressed && { opacity: 0.8 }
                                ]}
                            >
                                <Text style={b.tipo === 'secundario' ? est.botonSecundarioTexto
                                    : b.tipo === 'texto' ? [est.botonSecundarioTexto, { color: C.texto2 }]
                                        : est.botonPrimarioTexto}>{b.texto}</Text>
                            </Pressable>
                        ))}
                    </View>
                </View>
            </View>
        </Modal>
    )

export const est = StyleSheet.create({
    pantalla: { flex: 1, width: '100%', backgroundColor: C.fondo },
    contenido: { flex: 1, width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: 12 },
    scroll: { paddingBottom: 16 },
    aviso: {
        flexDirection: 'row', alignItems: 'center', borderLeftWidth: 4, borderRadius: 10,
        paddingVertical: 10, paddingHorizontal: 12, marginTop: 8
    },
    avisoTexto: { fontWeight: '600' },
    seccion: {
        color: C.texto2, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5,
        marginTop: 14, marginBottom: 6
    },
    tarjeta: { backgroundColor: C.superficie, borderRadius: 12, borderWidth: 1, borderColor: C.borde, padding: 14, marginTop: 8 },
    presionado: { backgroundColor: '#F9FAFB' },
    fila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    titulo: { color: C.texto, fontSize: 15, fontWeight: '700' },
    placa: { color: C.texto, fontSize: 24, fontWeight: '800', letterSpacing: 0.5 },
    kmGrande: { color: C.texto, fontSize: 30, fontWeight: '800' },
    secundario: { color: C.texto2, fontSize: 13, marginTop: 2 },
    terciario: { color: C.texto2, fontSize: 12 },
    etiquetaCampo: { color: C.texto2, fontSize: 13, fontWeight: '700', marginTop: 14, marginBottom: 6 },
    chip: { borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3, marginRight: 6, marginBottom: 4 },
    chipTexto: { fontSize: 11, fontWeight: '700' },
    etiqueta: { borderRadius: 8, paddingHorizontal: 6, paddingVertical: 3, minWidth: 64, alignItems: 'center' },
    etiquetaTexto: { fontSize: 10, fontWeight: '800', textAlign: 'center' },
    fila2: {
        flexDirection: 'row', alignItems: 'center', backgroundColor: C.superficie, borderRadius: 10,
        borderWidth: 1, borderColor: C.borde, borderLeftWidth: 4, paddingVertical: 10, paddingHorizontal: 12, marginTop: 6
    },
    fila2Titulo: { color: C.texto, fontWeight: '700', fontSize: 14 },
    pasos: { flexDirection: 'row', marginTop: 10 },
    paso: { flex: 1, backgroundColor: C.pista, borderRadius: 6, paddingVertical: 6, marginHorizontal: 2, alignItems: 'center' },
    pasoHecho: { backgroundColor: C.ok },
    pasoActual: { backgroundColor: C.primario },
    pasoTexto: { color: C.texto2, fontSize: 11, fontWeight: '700' },
    encabezado: { width: '100%', backgroundColor: navy, paddingVertical: 8, alignItems: 'center', minHeight: 50 },
    encabezadoTitulo: { color: '#FFFFFF', fontWeight: 'bold' },
    encabezadoSub: { color: '#FFFFFF', fontWeight: 'bold' },
    barraAcciones: {
        flexDirection: 'row', backgroundColor: C.superficie, borderTopWidth: 1, borderTopColor: C.borde,
        paddingHorizontal: 8, paddingVertical: 8
    },
    boton: {
        flex: 1, minHeight: 56, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 8,
        alignItems: 'center', justifyContent: 'center', marginHorizontal: 4, flexDirection: 'row'
    },
    botonAngosto: { flex: 0, minWidth: 110 },
    botonModal: { width: '100%', minHeight: 52, borderRadius: 10, paddingVertical: 12, alignItems: 'center', justifyContent: 'center' },
    botonPrimario: { backgroundColor: C.primario },
    botonOk: { backgroundColor: C.ok },
    botonPeligro: { backgroundColor: C.error },
    botonDeshabilitado: { opacity: 0.45 },
    botonPrimarioTexto: { color: '#FFFFFF', fontWeight: '700', fontSize: 15, textAlign: 'center' },
    botonSecundario: { backgroundColor: C.superficie, borderWidth: 1, borderColor: C.borde },
    botonSecundarioTexto: { color: C.texto, fontWeight: '700', fontSize: 15, textAlign: 'center' },
    input: {
        backgroundColor: C.superficie, borderWidth: 1, borderColor: C.borde, borderRadius: 10,
        paddingHorizontal: 12, minHeight: 48, color: C.texto, fontSize: 15
    },
    inputMultilinea: { minHeight: 80, textAlignVertical: 'top', paddingTop: 10 },
    vacio: { alignItems: 'center', paddingVertical: 30 },
    modalFondo: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#00000066', padding: 16 },
    modal: { width: '100%', maxWidth: 420, backgroundColor: C.superficie, borderRadius: 16, padding: 18 },
    modalTitulo: { color: C.texto, fontSize: 18, fontWeight: '700' },
    exito: { alignItems: 'center', paddingTop: 24, paddingBottom: 8 },
    circulo: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center' },
    resultadoTexto: { fontSize: 24, fontWeight: '800', marginTop: 12, textAlign: 'center' },
    resumen: { flexDirection: 'row', marginTop: 12 },
    resumenCelda: { flex: 1, alignItems: 'center', backgroundColor: C.superficie, borderRadius: 10, borderWidth: 1, borderColor: C.borde, paddingVertical: 8, marginHorizontal: 3 },
    resumenNumero: { fontSize: 22, fontWeight: '800' },
    franja: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14, marginTop: 8 },
    franjaTitulo: { fontWeight: '800', fontSize: 14 },
    franjaTexto: { fontSize: 12, marginTop: 2 },
})
