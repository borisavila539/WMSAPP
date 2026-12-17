// Flota · Resultado del checklist (mockup 15, 16 y 17). Entra con replace y sin flecha atras.
// El resultado lo calcula SQL (C22); el aviso del correo NO APTO depende de CorreoEstado (C20).
import { StackScreenProps } from '@react-navigation/stack'
import { useFocusEffect } from '@react-navigation/native'
import React, { FC, useCallback, useEffect } from 'react'
import { BackHandler, Pressable, ScrollView, Text, View } from 'react-native'
import Icon from 'react-native-vector-icons/FontAwesome5'
import { RootStackParams } from '../../navigation/navigation'
import { formatoKm, textoResultado } from './flotaLogica'
import { Aviso, AvisoFlota, C, EncabezadoSinAtras, FilaFalla, est, reproducir } from './componentes/FlotaComun'

type props = StackScreenProps<RootStackParams, 'FlotaChecklistResultadoScreen'>

const avisoCorreo = (correoEstado: string | null): AvisoFlota => {
    switch (correoEstado) {
        case 'PENDIENTE':
            return { tipo: 'alerta', texto: 'El aviso por correo a los administradores de flota sale en menos de 5 minutos. Avise también a su supervisor.' }
        case 'ERROR':
        case 'SIN_DEST':
            return { tipo: 'alerta', texto: 'El checklist se guardó, pero el correo no salió. Llame a los administradores de flota (Erazo o Miguel Reyes).' }
        case 'NO_APLICA':
            return { tipo: 'error', texto: 'La falla crítica ya estaba reportada a Flota. Avise también a su supervisor.' }
        default:
            return { tipo: 'error', texto: 'Se avisó por correo a los administradores de flota. Avise también a su supervisor.' }
    }
}

export const FlotaChecklistResultadoScreen: FC<props> = ({ navigation, route }) => {
    const p = route.params

    useEffect(() => {
        reproducir(p.resultado === 'APTO' ? 'success' : p.resultado === 'APTO_OBS' ? 'repeat' : 'error')
    }, [])

    const volver = () => {
        navigation.navigate({ name: 'FlotaCamionScreen', params: { camionId: p.camionId, aviso: `Checklist guardado: ${textoResultado(p.resultado)}.` }, merge: true })
    }

    useFocusEffect(
        useCallback(() => {
            const sub = BackHandler.addEventListener('hardwareBackPress', () => { volver(); return true })
            return () => sub.remove()
        }, [])
    )

    const color = p.resultado === 'APTO' ? C.ok : p.resultado === 'APTO_OBS' ? C.alerta : C.error
    const icono = p.resultado === 'APTO' ? 'check' : p.resultado === 'APTO_OBS' ? 'exclamation' : 'times'
    const criticas = p.fallas.filter(f => f.gravedad === 'NO_CIRCULAR')
    const lista = p.resultado === 'NO_APTO' ? criticas : p.fallas

    return (
        <View style={est.pantalla}>
            <EncabezadoSinAtras titulo='Checklist de salida' subtitulo={p.titulo} />
            <View style={est.contenido}>
                <ScrollView contentContainerStyle={est.scroll}>
                    <View style={est.exito}>
                        <View style={[est.circulo, { backgroundColor: color }]}>
                            <Icon name={icono} size={40} color='#FFFFFF' />
                        </View>
                        <Text style={[est.resultadoTexto, { color, fontSize: p.resultado === 'APTO_OBS' ? 21 : 26 }]}>{textoResultado(p.resultado)}</Text>
                        {p.resultado === 'NO_APTO' && <Text style={[est.titulo, { marginTop: 4 }]}>No salga con este camión.</Text>}
                        <Text style={[est.secundario, { marginTop: 4 }]}>Checklist guardado · {p.motorista}</Text>
                    </View>

                    <View style={est.resumen}>
                        <View style={est.resumenCelda}><Text style={[est.resumenNumero, { color: C.ok }]}>{p.conteo.ok}</Text><Text style={est.terciario}>OK</Text></View>
                        <View style={est.resumenCelda}><Text style={[est.resumenNumero, { color: p.conteo.falla > 0 ? C.error : C.texto2 }]}>{p.conteo.falla}</Text><Text style={est.terciario}>Falla</Text></View>
                        <View style={est.resumenCelda}><Text style={[est.resumenNumero, { color: C.gris }]}>{p.conteo.na}</Text><Text style={est.terciario}>N/A</Text></View>
                    </View>

                    {p.resultado === 'APTO' &&
                        <Aviso aviso={{ tipo: 'ok', texto: `Puede salir. El km ${formatoKm(p.km)} quedó registrado como lectura del camión.` }} />
                    }
                    {p.resultado === 'APTO_OBS' &&
                        <Aviso aviso={{ tipo: 'alerta', texto: 'Puede salir. Las fallas quedaron reportadas al administrador de flota.' }} />
                    }
                    {p.resultado === 'NO_APTO' && <Aviso aviso={avisoCorreo(p.correoEstado)} />}

                    {lista.length > 0 &&
                        <>
                            <Text style={est.seccion}>{p.resultado === 'NO_APTO' ? (lista.length === 1 ? 'Falla crítica' : 'Fallas críticas') : `Fallas · ${lista.length}`}</Text>
                            {lista.map((f, i) => (
                                <FilaFalla
                                    key={i}
                                    titulo={f.descripcion}
                                    detalle={[f.comentario, f.nueva ? (f.fotos > 0 ? `${f.fotos} ${f.fotos === 1 ? 'foto' : 'fotos'}` : 'nueva') : null].filter(Boolean).join(' · ')}
                                    gravedad={f.gravedad}
                                />
                            ))}
                        </>
                    }
                    {p.resultado === 'NO_APTO' &&
                        <Text style={[est.terciario, { marginTop: 10 }]}>
                            El camión vuelve a estar apto cuando la falla se marque resuelta (en el mantenimiento o desde la web). No hace falta repetir el checklist.
                        </Text>
                    }
                    {p.mensaje ? <Text style={[est.terciario, { marginTop: 6 }]}>{p.mensaje}</Text> : null}
                </ScrollView>
            </View>
            <View style={est.barraAcciones}>
                <Pressable style={[est.boton, est.botonPrimario]} onPress={volver}>
                    <Text style={est.botonPrimarioTexto}>Volver al camión</Text>
                </Pressable>
            </View>
        </View>
    )
}
