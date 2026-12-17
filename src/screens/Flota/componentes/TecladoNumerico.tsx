// Teclado numerico propio (3 x 4, teclas de 58 dp) y display grande del km.
// El teclado del sistema tapa media pantalla y cambia segun el equipo; con guantes se usan teclas grandes.
import React, { FC, memo, useEffect, useRef, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Icon from 'react-native-vector-icons/FontAwesome5'
import { C } from './FlotaComun'
import { formatoMiles } from '../flotaLogica'

const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'LIMPIAR', '0', 'BORRAR']
// Galones y total del combustible: el punto decimal ocupa la tecla de "Borrar todo" (mantener ⌫ borra seguido)
const TECLAS_DECIMAL = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'BORRAR']

interface PropsTeclado { onTecla: (tecla: string) => void, chico?: boolean, deshabilitado?: boolean, decimal?: boolean }

// Rendimiento en handheld:
// - Cada tecla responde en onTouchStart (al tocar). No se usa Pressable: su sistema de respuesta exige
//   ~130 ms entre un toque y el siguiente en la MISMA tecla, y eso retrasaba tocar ⌫ varias veces seguidas.
// - Mantener ⌫ presionado borra de forma continua (después de 400 ms, un dígito cada 90 ms).
// - memo + ref: las pantallas pasan una funcion nueva en cada render; el teclado no se vuelve a dibujar
//   por eso (solo cambia si cambian chico/deshabilitado) y siempre llama a la ultima onTecla.
const ESPERA_REPETIR_MS = 400
const INTERVALO_REPETIR_MS = 90

const Tecla: FC<{ t: string, alto: number, deshabilitado: boolean, pulsar: (t: string) => void }> = ({ t, alto, deshabilitado, pulsar }) => {
    const [activa, setActiva] = useState(false)
    const espera = useRef<ReturnType<typeof setTimeout> | null>(null)
    const repetir = useRef<ReturnType<typeof setInterval> | null>(null)

    const detener = () => {
        if (espera.current) clearTimeout(espera.current)
        if (repetir.current) clearInterval(repetir.current)
        espera.current = null
        repetir.current = null
        setActiva(false)
    }
    useEffect(() => detener, [])

    const inicio = () => {
        if (deshabilitado) return
        detener()
        setActiva(true)
        pulsar(t)
        if (t === 'BORRAR') {
            espera.current = setTimeout(() => {
                repetir.current = setInterval(() => pulsar(t), INTERVALO_REPETIR_MS)
            }, ESPERA_REPETIR_MS)
        }
    }

    const accion = t === 'LIMPIAR' || t === 'BORRAR'
    return (
        <View style={est.celda}>
            <View
                onTouchStart={inicio}
                onTouchEnd={detener}
                onTouchCancel={detener}
                style={[est.tecla, { height: alto }, accion && est.teclaAccion, activa && est.presionada, deshabilitado && est.deshabilitada]}
            >
                {t === 'BORRAR' ? <Icon name='backspace' size={18} color={C.texto} />
                    : <Text style={t === 'LIMPIAR' ? est.textoAccion : est.textoTecla}>{t === 'LIMPIAR' ? 'Borrar todo' : t}</Text>}
            </View>
        </View>
    )
}

const TecladoNumericoBase: FC<PropsTeclado> = ({ onTecla, chico = false, deshabilitado = false, decimal = false }) => {
    const onTeclaRef = useRef(onTecla)
    onTeclaRef.current = onTecla
    const pulsar = useRef((t: string) => onTeclaRef.current(t)).current
    const alto = chico ? 48 : 58
    return (
        <View style={est.pad}>
            {(decimal ? TECLAS_DECIMAL : TECLAS).map(t => <Tecla key={t} t={t} alto={alto} deshabilitado={deshabilitado} pulsar={pulsar} />)}
        </View>
    )
}

export const TecladoNumerico = memo(TecladoNumericoBase,
    (a, b) => a.chico === b.chico && a.deshabilitado === b.deshabilitado && a.decimal === b.decimal)

// Display del km: borde acento; rojo cuando el valor es invalido.
// `mensaje` (validacion del km) se muestra DENTRO del display en una linea de alto fijo que siempre ocupa
// su espacio: asi el teclado no se mueve hacia abajo al empezar a escribir (antes el aviso aparecia entre
// el display y el teclado y obligaba a hacer scroll).
export const DisplayKm: FC<{ texto: string, invalido?: boolean, unidad?: string, mensaje?: string }> =
    ({ texto, invalido = false, unidad = 'km', mensaje }) => (
        <View style={[est.display, invalido && { borderColor: C.error }]}>
            <Text style={[est.displayTexto, invalido && { color: C.error }, texto === '' && { color: C.gris }]}>
                {texto === '' ? '0' : formatoMiles(parseInt(texto, 10))}
                <Text style={est.displayUnidad}> {unidad}</Text>
            </Text>
            {mensaje !== undefined &&
                <Text
                    style={[est.displayMensaje, { color: invalido ? C.error : C.texto2 }]}
                    numberOfLines={2}
                >
                    {texto === '' ? ' ' : (mensaje || ' ')}
                </Text>
            }
        </View>
    )

const est = StyleSheet.create({
    pad: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 10, marginHorizontal: -3 },
    celda: { width: '33.33%', padding: 3 },
    tecla: {
        backgroundColor: C.superficie, borderWidth: 1, borderColor: C.borde, borderRadius: 10,
        alignItems: 'center', justifyContent: 'center'
    },
    teclaAccion: { backgroundColor: C.pista },
    presionada: { backgroundColor: '#DCE3EA' },
    deshabilitada: { opacity: 0.5 },
    textoTecla: { color: C.texto, fontSize: 24, fontWeight: '700' },
    textoAccion: { color: C.texto, fontSize: 13, fontWeight: '700' },
    display: {
        backgroundColor: C.superficie, borderWidth: 2, borderColor: C.acento, borderRadius: 12,
        paddingVertical: 8, paddingHorizontal: 14, alignItems: 'flex-end', marginTop: 6
    },
    displayTexto: { color: C.texto, fontSize: 38, fontWeight: '800' },
    displayUnidad: { color: C.texto2, fontSize: 16, fontWeight: '600' },
    // 2 lineas reservadas siempre (alto fijo) para que nada se mueva
    displayMensaje: { alignSelf: 'stretch', textAlign: 'right', fontSize: 13, fontWeight: '600', lineHeight: 17, height: 34 },
})
