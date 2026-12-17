// Flota · Carga de combustible guardada (mockup 35). Entra con replace y sin flecha atras.
// C24: el motorista solo ve el rendimiento del tramo (color neutro, sin promedio ni anomalias: eso es de la web).
// §9 A2: si se guardo sin foto de la factura, avisa que quedo pendiente de comprobante.
import { StackScreenProps } from '@react-navigation/stack'
import { useFocusEffect } from '@react-navigation/native'
import React, { FC, useCallback, useEffect } from 'react'
import { BackHandler, Pressable, ScrollView, Text, View } from 'react-native'
import Icon from 'react-native-vector-icons/FontAwesome5'
import { RootStackParams } from '../../navigation/navigation'
import { formatoDecimal, formatoKm, formatoMoneda, unidadRendimiento } from './flotaLogica'
import { Aviso, C, EncabezadoSinAtras, est, reproducir } from './componentes/FlotaComun'

type props = StackScreenProps<RootStackParams, 'FlotaCombustibleExitoScreen'>

export const FlotaCombustibleExitoScreen: FC<props> = ({ navigation, route }) => {
    const p = route.params

    useEffect(() => { reproducir('success') }, [])

    const volver = () => {
        const aviso = p.sinComprobante
            ? `Carga ${p.cargaId} guardada. Falta la foto de la factura.`
            : `Carga ${p.cargaId} guardada.`
        navigation.navigate({ name: 'FlotaCamionScreen', params: { camionId: p.camionId, aviso }, merge: true })
    }

    // El boton fisico atras tambien vuelve al camion (nunca al formulario)
    useFocusEffect(
        useCallback(() => {
            const sub = BackHandler.addEventListener('hardwareBackPress', () => { volver(); return true })
            return () => sub.remove()
        }, [])
    )

    const kmEsLectura = p.kmActual !== null && p.kmActual === p.km
    const sinRendimiento = p.tanqueLleno
        ? 'Primera carga con tanque lleno o tramo sin datos: el rendimiento se calcula desde la próxima carga llena.'
        : 'Tanque parcial: el rendimiento se calcula en la próxima carga con tanque lleno.'

    return (
        <View style={est.pantalla}>
            <EncabezadoSinAtras titulo='Cargar combustible' subtitulo={p.titulo} />
            <View style={est.contenido}>
                <ScrollView contentContainerStyle={est.scroll}>
                    <View style={est.exito}>
                        <View style={[est.circulo, { backgroundColor: C.ok }]}>
                            <Icon name='check' size={40} color='#FFFFFF' />
                        </View>
                        <Text style={[est.titulo, { fontSize: 20, marginTop: 12 }]}>Carga guardada</Text>
                        <Text style={[est.secundario, { textAlign: 'center' }]}>
                            {[`N.º ${p.cargaId}`, `${formatoDecimal(p.galones, 3)} gal`, formatoMoneda(p.total), `L ${formatoDecimal(p.precioGalon)}/gal`].join(' · ')}
                        </Text>
                    </View>

                    {p.sinComprobante &&
                        <Aviso aviso={{
                            tipo: 'alerta',
                            texto: 'Falta la foto de la factura. Quedó pendiente: agréguela desde la ficha del camión con "Agregar foto" cuando la tenga.'
                        }} />
                    }

                    <View style={[est.tarjeta, { alignItems: 'center' }]}>
                        <Text style={est.terciario}>RENDIMIENTO DEL TRAMO</Text>
                        {p.rendimiento !== null ?
                            <Text style={{ fontSize: 30, fontWeight: '800', color: C.texto, marginTop: 4 }}>
                                {formatoDecimal(p.rendimiento, 1)}<Text style={{ fontSize: 16, color: C.texto2 }}> {unidadRendimiento(p.unidadOdometro)}</Text>
                            </Text>
                            :
                            <Text style={[est.secundario, { textAlign: 'center', marginTop: 6 }]}>{sinRendimiento}</Text>
                        }
                    </View>

                    {kmEsLectura && <Text style={[est.terciario, { marginTop: 10 }]}>El km {formatoKm(p.km)} también quedó como lectura del camión.</Text>}
                    {/* p.mensaje del SP no se muestra: C24 no deja ver anomalias al motorista aunque vinieran en el texto */}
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
