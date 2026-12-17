// Flota · Exito del mantenimiento (mockup 30). Sin flecha atras: no se vuelve al formulario.
// Vuelve a pedir EstadoCamion (C2) para mostrar los proximos vencimientos y si el camion sigue NO APTO.
import { StackScreenProps } from '@react-navigation/stack'
import { useFocusEffect } from '@react-navigation/native'
import React, { FC, useCallback, useEffect, useState } from 'react'
import { ActivityIndicator, BackHandler, Pressable, ScrollView, Text, View } from 'react-native'
import Icon from 'react-native-vector-icons/FontAwesome5'
import { RootStackParams } from '../../navigation/navigation'
import { flotaEstadoCamion } from '../../api/WMSApiFlota'
import { FlotaEstadoCamionDto } from '../../interfaces/Flota/FlotaInterface'
import { estadoServicio, formatoKm, formatoMoneda, textoProximo } from './flotaLogica'
import { Aviso, C, EncabezadoSinAtras, FilaSemaforo, est, reproducir } from './componentes/FlotaComun'

type props = StackScreenProps<RootStackParams, 'FlotaMantenimientoExitoScreen'>

export const FlotaMantenimientoExitoScreen: FC<props> = ({ navigation, route }) => {
    const p = route.params
    const [estado, setEstado] = useState<FlotaEstadoCamionDto | null>(null)
    const [cargando, setCargando] = useState<boolean>(true)

    useEffect(() => {
        reproducir('success')
        ;(async () => {
            try {
                const resp = await flotaEstadoCamion(p.camionId)
                setEstado(resp.data.datos)
            } catch {
                setEstado(null)   // el mantenimiento ya quedo guardado; solo no se muestran los proximos
            }
            setCargando(false)
        })()
    }, [])

    const volver = () => {
        const aviso = p.sinComprobante
            ? `Mantenimiento ${p.mantenimientoId} guardado. Falta la foto del comprobante.`
            : `Mantenimiento ${p.mantenimientoId} guardado.`
        navigation.navigate({ name: 'FlotaCamionScreen', params: { camionId: p.camionId, aviso }, merge: true })
    }

    // El boton fisico atras tambien vuelve al camion (nunca al formulario)
    useFocusEffect(
        useCallback(() => {
            const sub = BackHandler.addEventListener('hardwareBackPress', () => { volver(); return true })
            return () => sub.remove()
        }, [])
    )

    const proximos = (estado?.servicios ?? []).filter(s => p.serviciosIds.includes(s.tipoServicioId))
    const criticasPendientes = (estado?.fallasAbiertas ?? []).filter(f => f.gravedad === 'NO_CIRCULAR')
    const resolvioCritica = p.fallasResueltas.some(f => f.gravedad === 'NO_CIRCULAR')
    const abiertasRestantes = estado?.fallasAbiertas.length ?? 0
    const omitidas = p.fallasResueltasConfirmadas !== null && p.fallasResueltasConfirmadas < p.fallasResueltas.length
    const kmEsLectura = p.kmActual !== null && p.kmActual === p.km

    return (
        <View style={est.pantalla}>
            <EncabezadoSinAtras titulo='Mantenimiento' subtitulo={p.titulo} />
            <View style={est.contenido}>
                <ScrollView contentContainerStyle={est.scroll}>
                    <View style={est.exito}>
                        <View style={[est.circulo, { backgroundColor: C.ok }]}>
                            <Icon name='check' size={40} color='#FFFFFF' />
                        </View>
                        <Text style={[est.titulo, { fontSize: 20, marginTop: 12 }]}>Mantenimiento guardado</Text>
                        <Text style={est.secundario}>
                            {[`N.º ${p.mantenimientoId}`, p.costoTotal !== null ? formatoMoneda(p.costoTotal) : null,
                            p.sinComprobante ? 'sin foto de comprobante' : `${p.fotos} ${p.fotos === 1 ? 'foto' : 'fotos'} de comprobante`].filter(Boolean).join(' · ')}
                        </Text>
                    </View>

                    {p.sinComprobante &&
                        <Aviso aviso={{
                            tipo: 'alerta',
                            texto: 'Falta la foto del comprobante. Quedó pendiente: agréguela desde la ficha del camión con "Agregar foto" cuando tenga la factura.'
                        }} />
                    }

                    {p.fallasResueltas.length > 0 &&
                        <>
                            <Text style={est.seccion}>Fallas resueltas · {p.fallasResueltasConfirmadas ?? p.fallasResueltas.length}</Text>
                            {p.fallasResueltas.map(f => (
                                <FilaSemaforo key={f.id} estado='AL_DIA' titulo={f.titulo} detalle={`Resuelta con el mantenimiento ${p.mantenimientoId}`} />
                            ))}
                            {omitidas &&
                                <Aviso aviso={{ tipo: 'info', texto: 'Alguna falla ya la había cerrado el administrador de flota; no se cambió.' }} />
                            }
                            {!cargando && estado && resolvioCritica && criticasPendientes.length === 0 &&
                                <Aviso aviso={{
                                    tipo: 'ok',
                                    texto: `${p.placa} ya no está NO APTO.` + (abiertasRestantes > 0 ? ` Queda${abiertasRestantes === 1 ? '' : 'n'} ${abiertasRestantes} ${abiertasRestantes === 1 ? 'falla abierta que permite' : 'fallas abiertas que permiten'} circular.` : '')
                                }} />
                            }
                        </>
                    }
                    {!cargando && estado && criticasPendientes.length > 0 &&
                        <Aviso aviso={{
                            tipo: 'alerta',
                            texto: `${p.placa} sigue NO APTO: falta resolver ${criticasPendientes.length} ${criticasPendientes.length === 1 ? 'falla crítica' : 'fallas críticas'} (${criticasPendientes.map(f => `${f.grupo} · ${f.descripcion}`).join(', ')}).`
                        }} />
                    }

                    <Text style={est.seccion}>Próximos servicios</Text>
                    {cargando ? <ActivityIndicator color={C.acento} />
                        : proximos.length === 0 ?
                            <Text style={est.secundario}>{estado ? 'Los servicios registrados no tienen plan en este camión.' : 'No se pudo consultar el estado del camión.'}</Text>
                            : proximos.map(s => <FilaSemaforo key={s.planId} estado={estadoServicio(s)} titulo={s.tipoServicio} detalle={textoProximo(s)} />)
                    }

                    {kmEsLectura && <Text style={[est.terciario, { marginTop: 10 }]}>El km {formatoKm(p.km)} también quedó como lectura del camión.</Text>}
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
