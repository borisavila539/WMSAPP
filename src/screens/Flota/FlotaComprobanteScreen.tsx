// Flota · Agregar la foto del comprobante a un mantenimiento o a una carga de combustible ya registrados (PLAN §8 R4, §9 A2/A4).
// Se abre desde la ficha del camion (tarjeta de comprobantes pendientes > "Agregar foto").
// destino MANTENIMIENTO (default, 1..5 fotos) o COMBUSTIBLE (factura de la gasolinera, 1..2 fotos).
// Sube cada foto con POST AgregarArchivo (destino + referenciaId).
// Las fotos que ya subieron no se reenvian al reintentar; al terminar vuelve a la ficha con aviso.
import { StackScreenProps } from '@react-navigation/stack'
import React, { FC, useContext, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native'
import Icon from 'react-native-vector-icons/FontAwesome5'
import { RootStackParams } from '../../navigation/navigation'
import Header from '../../components/Header'
import { WMSContext } from '../../context/WMSContext'
import { flotaAgregarArchivo, flotaContarArchivos } from '../../api/WMSApiFlota'
import { FotoLocal } from '../../interfaces/Flota/FlotaInterface'
import { MAX_FOTOS_COMBUSTIBLE, MAX_FOTOS_MANTENIMIENTO, interpretarError } from './flotaLogica'
import { Aviso, AvisoFlota, C, Chip, ModalConfirmar, est, reproducir } from './componentes/FlotaComun'
import { CapturaFotos } from './componentes/CapturaFotos'

type props = StackScreenProps<RootStackParams, 'FlotaComprobanteScreen'>

const MENSAJE_SIN_WIFI_FOTOS = 'Sin conexión. Las fotos siguen en este equipo; vuelva a intentar donde haya WiFi.'

export const FlotaComprobanteScreen: FC<props> = ({ navigation, route }) => {
    const { WMSState } = useContext(WMSContext)
    const { camionId, resumen } = route.params
    const destino = route.params.destino ?? 'MANTENIMIENTO'
    const referenciaId = route.params.referenciaId ?? route.params.mantenimientoId ?? 0
    const esCarga = destino === 'COMBUSTIBLE'
    const maxFotos = esCarga ? MAX_FOTOS_COMBUSTIBLE : MAX_FOTOS_MANTENIMIENTO
    const nombre = esCarga ? 'Carga de combustible' : 'Mantenimiento'

    const [fotos, setFotos] = useState<FotoLocal[]>([])        // por subir
    const [subidas, setSubidas] = useState<number>(0)          // ya guardadas en el servidor
    const [enviando, setEnviando] = useState<boolean>(false)
    const [progreso, setProgreso] = useState<number>(0)
    const [aviso, setAviso] = useState<AvisoFlota | null>(null)
    const [salida, setSalida] = useState<any>(null)            // accion de navegacion pendiente (beforeRemove)
    const terminado = useRef<boolean>(false)
    // Subida sin respuesta (timeout / WiFi): no se sabe si llego. Se guarda cuantas habia en el servidor antes
    // y la foto; al reintentar, si el servidor ya tiene una mas, esa foto no se reenvia (evita duplicarla).
    const incierta = useRef<{ uri: string, conteoAntes: number } | null>(null)

    const maxPendientes = Math.max(maxFotos - subidas, 0)

    // Salir con fotos tomadas y sin subir: pedir confirmacion
    useEffect(() => {
        const quitar = navigation.addListener('beforeRemove', e => {
            if (terminado.current || fotos.length === 0) return
            e.preventDefault()
            setSalida(e.data.action)
        })
        return quitar
    }, [navigation, fotos])

    const volverALaFicha = (total: number) => {
        terminado.current = true
        navigation.navigate({
            name: 'FlotaCamionScreen',
            params: {
                camionId,
                aviso: `Comprobante agregado ${esCarga ? 'a la carga' : 'al mantenimiento'} ${referenciaId} (${total} ${total === 1 ? 'foto' : 'fotos'}).`
            },
            merge: true
        })
    }

    const subir = async () => {
        if (enviando || fotos.length === 0) return
        setEnviando(true)
        setAviso(null)
        let pendientes = [...fotos]
        let total = subidas
        const marcarSubida = () => {
            // Ya quedo en el servidor: se saca de la lista para no reenviarla en un reintento
            pendientes = pendientes.slice(1)
            total++
            setFotos(pendientes)
            setSubidas(total)
        }
        let enServidor = 0
        try {
            enServidor = await flotaContarArchivos(destino, referenciaId)
            const previa = incierta.current
            incierta.current = null
            if (previa && pendientes[0]?.uri === previa.uri && enServidor > previa.conteoAntes) marcarSubida()
            while (pendientes.length > 0) {
                setProgreso(total + 1)
                incierta.current = { uri: pendientes[0].uri, conteoAntes: enServidor }
                await flotaAgregarArchivo(destino, referenciaId, WMSState.usuario, pendientes[0])
                incierta.current = null
                enServidor++
                marcarSubida()
            }
        } catch (err) {
            const e = interpretarError(err)
            // Con respuesta de validacion la foto no se guardo: no queda incierta
            if (e.tipo === 'validacion') incierta.current = null
            reproducir('error')
            const parcial = total > 0 ? ` Ya se subieron ${total} ${total === 1 ? 'foto' : 'fotos'}.` : ''
            setAviso({
                tipo: 'error',
                texto: e.tipo === 'red' ? `${MENSAJE_SIN_WIFI_FOTOS}${parcial}`
                    : e.tipo === 'servidor' ? `No se pudo subir: ${e.mensaje} Toque Reintentar.${parcial}`
                        : `${e.mensaje}${parcial}`
            })
            setEnviando(false)
            return
        }
        setEnviando(false)
        reproducir('success')
        volverALaFicha(total)
    }

    const salir = () => {
        const accion = salida
        setSalida(null)
        terminado.current = true
        if (accion) navigation.dispatch(accion)
    }

    return (
        <View style={est.pantalla}>
            <Header texto1='' texto2='Comprobante' texto3={`${nombre} N.º ${referenciaId}`} />
            <View style={est.contenido}>
                <ScrollView contentContainerStyle={est.scroll} keyboardShouldPersistTaps='handled'>
                    <Aviso aviso={aviso} />

                    <View style={est.tarjeta}>
                        <Text style={est.terciario}>{esCarga ? 'CARGA SIN FOTO DE LA FACTURA' : 'MANTENIMIENTO SIN COMPROBANTE'}</Text>
                        <Text style={[est.titulo, { marginTop: 2 }]}>{resumen}</Text>
                    </View>

                    <View style={[est.fila, { marginTop: 12 }]}>
                        <Text style={est.secundario}>{esCarga ? 'Foto de la factura de la gasolinera' : 'Foto de la factura u orden del taller'}</Text>
                        <Chip
                            texto={`${fotos.length + subidas} de ${maxFotos} fotos`}
                            color={fotos.length + subidas > 0 ? C.ok : C.texto2}
                            fondo={fotos.length + subidas > 0 ? C.okFondo : C.pista}
                        />
                    </View>

                    {subidas > 0 &&
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}>
                            <Icon name='check-circle' size={14} color={C.ok} solid />
                            <Text style={[est.secundario, { marginLeft: 6, marginTop: 0, color: C.ok, fontWeight: '700' }]}>
                                {subidas} {subidas === 1 ? 'foto ya guardada' : 'fotos ya guardadas'} en el servidor
                            </Text>
                        </View>
                    }

                    {maxPendientes > 0 || fotos.length > 0 ?
                        <CapturaFotos
                            fotos={fotos}
                            onChange={f => { setFotos(f); setAviso(null) }}
                            max={maxPendientes}
                            textoBoton={esCarga ? 'Tomar foto de la factura' : 'Tomar foto del comprobante'}
                            textoOtra='Otra página'
                            etiqueta={i => `Pág. ${subidas + i + 1}`}
                            onError={m => { reproducir('error'); setAviso({ tipo: 'error', texto: m }) }}
                            deshabilitado={enviando}
                        />
                        :
                        <Aviso aviso={{ tipo: 'info', texto: `Ya tiene el máximo de ${maxFotos} fotos.` }} />
                    }

                    {fotos.length === 0 && subidas === 0 &&
                        <>
                            <Text style={est.seccion}>Para que se lea bien</Text>
                            <Text style={est.secundario}>• Ponga la factura sobre una superficie plana.</Text>
                            <Text style={est.secundario}>• Que se vea completa: {esCarga ? 'gasolinera, fecha, galones' : 'taller, fecha, n.º'} y total.</Text>
                            <Text style={est.secundario}>• Si tiene varias páginas, una foto por página (máx. {maxFotos}).</Text>
                        </>
                    }
                </ScrollView>
            </View>

            <View style={est.barraAcciones}>
                <Pressable style={[est.boton, est.botonSecundario, est.botonAngosto]} onPress={() => navigation.goBack()} disabled={enviando}>
                    <Text style={est.botonSecundarioTexto}>Cancelar</Text>
                </Pressable>
                <Pressable
                    style={[est.boton, est.botonOk, (enviando || fotos.length === 0) && est.botonDeshabilitado]}
                    disabled={enviando || fotos.length === 0}
                    onPress={subir}
                >
                    {enviando && <ActivityIndicator color='#FFFFFF' style={{ marginRight: 8 }} />}
                    <Text style={est.botonPrimarioTexto}>
                        {enviando ? `Subiendo foto ${progreso} de ${subidas + fotos.length}...`
                            : aviso?.tipo === 'error' ? 'Reintentar'
                                : `Guardar ${fotos.length} ${fotos.length === 1 ? 'foto' : 'fotos'}`}
                    </Text>
                </Pressable>
            </View>

            <ModalConfirmar
                visible={salida !== null}
                titulo='¿Salir sin subir las fotos?'
                texto={`Tiene ${fotos.length} ${fotos.length === 1 ? 'foto tomada' : 'fotos tomadas'} sin guardar. Si sale se pierden${subidas > 0 ? ' (las ya guardadas se conservan).' : ` y ${esCarga ? 'la carga' : 'el mantenimiento'} sigue sin comprobante.`}`}
                onCerrar={() => setSalida(null)}
                botones={[
                    { texto: 'Seguir aquí', tipo: 'primario', onPress: () => setSalida(null) },
                    { texto: 'Salir sin guardar', tipo: 'texto', onPress: salir },
                ]}
            />
        </View>
    )
}
