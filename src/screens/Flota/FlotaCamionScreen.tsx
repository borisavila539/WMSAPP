// Flota · Pantalla del camion (mockup 3-6): estado del dia (checklist / NO APTO), fallas abiertas, servicios y documentos.
// Acciones: Checklist de salida, Combustible, Mantenimiento y Reportar falla (Entrega 2, PLAN §9).
// §8 / §9 A4: tarjeta de pendientes de foto (mantenimientos, cargas y, desde 2026-12-17, fallas) con "Agregar foto" (FlotaComprobanteScreen).
import { StackScreenProps } from '@react-navigation/stack'
import { useFocusEffect } from '@react-navigation/native'
import React, { FC, useCallback, useContext, useEffect, useState } from 'react'
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native'
import Icon from 'react-native-vector-icons/FontAwesome5'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { RootStackParams } from '../../navigation/navigation'
import Header from '../../components/Header'
import { WMSContext } from '../../context/WMSContext'
import { flotaEstadoCamion } from '../../api/WMSApiFlota'
import { FlotaEstadoCamionDto } from '../../interfaces/Flota/FlotaInterface'
import {
    DIAS_KM_VIEJO, claveBorradorCombustible, claveBorradorMantenimiento, formatoDecimal, formatoMoneda, resumenCargaPendiente, estadoServicio, formatoCuando, formatoDiaMes, formatoFecha, formatoHora, formatoKm,
    interpretarError, ordenarFallas, ordenarServicios, resumenMantenimientoPendiente, textoEstadoCamion, textoResultado, textoServicio
} from './flotaLogica'
import { Aviso, AvisoFlota, C, Chip, FilaFalla, FilaSemaforo, est, filaFallaDto } from './componentes/FlotaComun'

type props = StackScreenProps<RootStackParams, 'FlotaCamionScreen'>

interface Franja {
    color: string
    fondo: string
    textoColor: string
    icono: string
    titulo: string
    texto: string
    tocable: boolean
}

export const FlotaCamionScreen: FC<props> = ({ navigation, route }) => {
    const { WMSState } = useContext(WMSContext)
    const camionId = route.params.camionId

    const [estado, setEstado] = useState<FlotaEstadoCamionDto | null>(null)
    const [cargando, setCargando] = useState<boolean>(true)
    const [aviso, setAviso] = useState<AvisoFlota | null>(null)
    const [borrador, setBorrador] = useState<string | null>(null)
    const [borradorCarga, setBorradorCarga] = useState<string | null>(null)

    const cargar = async () => {
        setCargando(true)
        try {
            const resp = await flotaEstadoCamion(camionId)
            setEstado(resp.data.datos)
            setAviso(a => a?.tipo === 'error' ? null : a)
        } catch (err) {
            const e = interpretarError(err)
            setAviso({ tipo: 'error', texto: e.tipo === 'red' ? 'Sin conexión con el servidor. Deslice hacia abajo para reintentar.' : e.mensaje })
        }
        try {
            const json = await AsyncStorage.getItem(claveBorradorMantenimiento(WMSState.usuario, camionId))
            setBorrador(json ? (JSON.parse(json)?.guardado ?? new Date().toISOString()) : null)
        } catch {
            setBorrador(null)
        }
        try {
            const json = await AsyncStorage.getItem(claveBorradorCombustible(WMSState.usuario, camionId))
            setBorradorCarga(json ? (JSON.parse(json)?.guardado ?? new Date().toISOString()) : null)
        } catch {
            setBorradorCarga(null)
        }
        setCargando(false)
    }

    useFocusEffect(
        useCallback(() => {
            cargar()
        }, [camionId])
    )

    // Aviso de guardado que traen las pantallas de km, checklist o mantenimiento al volver
    useEffect(() => {
        if (route.params.aviso) {
            setAviso({ tipo: 'ok', texto: route.params.aviso })
            navigation.setParams({ aviso: undefined })
        }
    }, [route.params.aviso])

    const descartarBorrador = async () => {
        try { await AsyncStorage.removeItem(claveBorradorMantenimiento(WMSState.usuario, camionId)) } catch { }
        setBorrador(null)
    }

    const camion = estado?.camion
    const op = estado?.operativo ?? null
    const fallas = ordenarFallas(estado?.fallasAbiertas ?? [])
    const pendientes = estado?.mantenimientosSinComprobante ?? []
    const cargasPendientes = estado?.cargasSinComprobante ?? []
    // 2026-12-17: fallas abiertas reportadas sin foto (la foto de la falla es opcional; se agrega aquí)
    const fallasSinFoto = (estado?.fallasAbiertas ?? []).filter(f => (f.cantidadFotos ?? 0) === 0)
    const totalPendientes = pendientes.length + cargasPendientes.length + fallasSinFoto.length
    const fallasCriticas = op?.fallasNoCircular ?? fallas.filter(f => f.gravedad === 'NO_CIRCULAR').length
    const noApto = op?.estadoOperativo === 'NO_APTO' || fallasCriticas > 0
    const checklistHecho = op ? op.checklistHoyId !== null : !!camion?.checklistHoyResultado
    const deBaja = camion?.estado === 'BAJA'
    const faltaChecklist = !!camion && !deBaja && !checklistHecho

    const franja = (): Franja | null => {
        if (!camion) return null
        if (deBaja) {
            return { color: C.gris, fondo: C.pista, textoColor: C.texto, icono: 'ban', titulo: 'DE BAJA', texto: 'No se puede registrar en este camión.', tocable: false }
        }
        if (noApto) {
            return {
                color: C.error, fondo: C.error, textoColor: '#FFFFFF', icono: 'times-circle',
                titulo: `NO APTO · ${fallasCriticas} ${fallasCriticas === 1 ? 'FALLA CRÍTICA' : 'FALLAS CRÍTICAS'}`,
                texto: 'No salga con este camión. Se avisó a los administradores de flota.' + (checklistHecho && op?.checklistHoyHora ? ` Checklist ${formatoHora(op.checklistHoyHora)}.` : ''),
                tocable: checklistHecho
            }
        }
        if (checklistHecho) {
            const resultado = op?.checklistHoyResultado ?? camion.checklistHoyResultado ?? null
            const quien = [op?.checklistHoyHora ? formatoHora(op.checklistHoyHora) : null, op?.checklistHoyMotorista].filter(Boolean).join(' · ')
            if (resultado === 'APTO') {
                return { color: C.ok, fondo: C.okFondo, textoColor: C.ok, icono: 'check-circle', titulo: 'CHECKLIST HOY: APTO', texto: quien, tocable: true }
            }
            const nFallas = op?.fallasAbiertas ?? fallas.length
            return {
                color: C.alerta, fondo: C.alertaFondo, textoColor: C.alerta, icono: 'exclamation-triangle',
                titulo: `CHECKLIST HOY: ${textoResultado(resultado)}`,
                texto: [quien, nFallas > 0 ? `${nFallas} ${nFallas === 1 ? 'falla' : 'fallas'}` : null].filter(Boolean).join(' · '),
                tocable: true
            }
        }
        if (camion.estado === 'TALLER') {
            return { color: C.gris, fondo: C.pista, textoColor: C.texto, icono: 'tools', titulo: 'EN TALLER', texto: 'Haga el checklist cuando el camión vuelva a salir.', tocable: false }
        }
        return { color: C.alerta, fondo: C.alertaFondo, textoColor: C.alerta, icono: 'clipboard-check', titulo: 'FALTA CHECKLIST DE HOY', texto: 'Hágalo antes de la primera salida.', tocable: false }
    }

    const f = franja()
    const servicios = ordenarServicios(estado?.servicios ?? [])
    const resumenServicios = () => {
        const v = servicios.filter(s => s.estado === 'VENCIDO').length
        const p = servicios.filter(s => s.estado === 'PROXIMO').length
        return [v > 0 ? `${v} vencido${v > 1 ? 's' : ''}` : null, p > 0 ? `${p} próximo${p > 1 ? 's' : ''}` : null].filter(Boolean).join(' · ')
    }
    const documentos = (estado?.documentos ?? []).filter(d => d.estado === 'VENCIDO' || d.estado === 'PROXIMO')
    const colorCamion = camion?.estado === 'ACTIVO' ? { color: C.ok, fondo: C.okFondo }
        : camion?.estado === 'TALLER' ? { color: C.alerta, fondo: C.alertaFondo } : { color: C.error, fondo: C.errorFondo }

    const irA = (pantalla: 'FlotaMantenimientoScreen' | 'FlotaChecklistScreen' | 'FlotaCombustibleScreen' | 'FlotaReportarFallaScreen') => {
        setAviso(null)
        navigation.navigate(pantalla, { camionId })
    }

    return (
        <View style={est.pantalla}>
            <Header texto1='' texto2='Flota' texto3={camion ? `${camion.placa} · ${camion.codigoInterno}` : ''} />
            <View style={est.contenido}>
                <ScrollView
                    contentContainerStyle={est.scroll}
                    refreshControl={<RefreshControl refreshing={false} onRefresh={cargar} colors={[C.acento]} />}
                >
                    <Aviso aviso={aviso} />

                    {!camion ?
                        (cargando ? <View style={[est.tarjeta, { height: 96, backgroundColor: C.pista, borderColor: C.pista }]} /> : null)
                        :
                        <>
                            <View style={est.tarjeta}>
                                <View style={est.fila}>
                                    <Text style={[est.placa, { flexShrink: 1, marginRight: 8 }]}>{camion.placa}</Text>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                                        {noApto && !deBaja && <Chip texto='No apto' color='#FFFFFF' fondo={C.error} />}
                                        <Chip texto={textoEstadoCamion(camion.estado)} color={colorCamion.color} fondo={colorCamion.fondo} />
                                    </View>
                                </View>
                                <View style={[est.fila, { alignItems: 'flex-end', marginTop: 4 }]}>
                                    <Text style={est.kmGrande}>{formatoKm(camion.kmActual)}</Text>
                                    <Text style={[est.terciario, { textAlign: 'right' }]}>
                                        {[camion.marca, camion.modelo, camion.anio].filter(Boolean).join(' ')}{'\n'}
                                        Última lectura {formatoCuando(camion.fechaKmActual)}
                                    </Text>
                                </View>
                            </View>

                            {f &&
                                <Pressable
                                    disabled={!f.tocable}
                                    onPress={() => irA('FlotaChecklistScreen')}
                                    style={[est.franja, { backgroundColor: f.fondo, borderWidth: 1, borderColor: f.color }]}
                                >
                                    <Icon name={f.icono} size={22} color={f.textoColor} solid />
                                    <View style={{ flex: 1, marginLeft: 12 }}>
                                        <Text style={[est.franjaTitulo, { color: f.textoColor }]}>{f.titulo}</Text>
                                        {f.texto ? <Text style={[est.franjaTexto, { color: f.textoColor }]}>{f.texto}</Text> : null}
                                    </View>
                                    {f.tocable && <Icon name='chevron-right' size={16} color={f.textoColor} />}
                                </Pressable>
                            }

                            {camion.diasSinLectura !== null && camion.diasSinLectura > DIAS_KM_VIEJO &&
                                <Aviso aviso={{ tipo: 'alerta', texto: `Sin lectura de km hace ${camion.diasSinLectura} días. El km se actualiza con el checklist o un mantenimiento.` }} />
                            }

                            {borrador &&
                                <Aviso aviso={{ tipo: 'info', texto: `Tiene un mantenimiento sin guardar del ${formatoDiaMes(borrador)}.` }}>
                                    <View style={{ flexDirection: 'row', marginTop: 8 }}>
                                        <Pressable style={[est.botonSecundario, { borderRadius: 8, paddingHorizontal: 14, minHeight: 44, justifyContent: 'center', marginRight: 8 }]}
                                            onPress={() => navigation.navigate('FlotaMantenimientoScreen', { camionId, usarBorrador: true })}>
                                            <Text style={est.botonSecundarioTexto}>Continuar</Text>
                                        </Pressable>
                                        <Pressable style={[{ borderRadius: 8, paddingHorizontal: 14, minHeight: 44, justifyContent: 'center' }]} onPress={descartarBorrador}>
                                            <Text style={[est.botonSecundarioTexto, { color: C.texto2 }]}>Descartar</Text>
                                        </Pressable>
                                    </View>
                                </Aviso>
                            }

                            {borradorCarga &&
                                <Aviso aviso={{ tipo: 'info', texto: `Tiene una carga de combustible sin guardar del ${formatoDiaMes(borradorCarga)}.` }}>
                                    <View style={{ flexDirection: 'row', marginTop: 8 }}>
                                        <Pressable style={[est.botonSecundario, { borderRadius: 8, paddingHorizontal: 14, minHeight: 44, justifyContent: 'center' }]}
                                            disabled={deBaja}
                                            onPress={() => irA('FlotaCombustibleScreen')}>
                                            <Text style={est.botonSecundarioTexto}>Continuar</Text>
                                        </Pressable>
                                    </View>
                                </Aviso>
                            }

                            {/* §8 / §9 A4: mantenimientos y cargas sin foto del comprobante; fallas sin foto (2026-12-17) */}
                            {totalPendientes > 0 &&
                                <View style={[est.tarjeta, { borderLeftWidth: 4, borderLeftColor: C.alerta, backgroundColor: C.alertaFondo, borderColor: C.alerta }]}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                        <Icon name='file-invoice' size={18} color={C.alerta} />
                                        <Text style={[est.titulo, { color: C.alerta, marginLeft: 8, flex: 1 }]}>
                                            {[
                                                pendientes.length > 0 ? `${pendientes.length} ${pendientes.length === 1 ? 'mantenimiento' : 'mantenimientos'}` : null,
                                                cargasPendientes.length > 0 ? `${cargasPendientes.length} ${cargasPendientes.length === 1 ? 'carga' : 'cargas'} de combustible` : null,
                                                fallasSinFoto.length > 0 ? `${fallasSinFoto.length} ${fallasSinFoto.length === 1 ? 'falla' : 'fallas'}` : null
                                            ].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' y $1')} sin foto
                                        </Text>
                                    </View>
                                    <Text style={[est.terciario, { marginTop: 4 }]}>Toque cada uno para tomar la foto y completarlo.</Text>
                                    {pendientes.map(m => (
                                        <FilaPendiente
                                            key={`m_${m.mantenimientoId}`}
                                            icono='tools'
                                            titulo={`${formatoFecha(m.fecha)} · ${m.taller ?? 'Taller'}`}
                                            detalle={[`Mant. N.º ${m.mantenimientoId}`, m.km !== null ? formatoKm(m.km) : null, m.numeroFactura ? `Fact. ${m.numeroFactura}` : null].filter(Boolean).join(' · ')}
                                            deshabilitado={deBaja}
                                            onPress={() => {
                                                setAviso(null)
                                                navigation.navigate('FlotaComprobanteScreen', {
                                                    camionId, destino: 'MANTENIMIENTO', referenciaId: m.mantenimientoId, mantenimientoId: m.mantenimientoId,
                                                    resumen: resumenMantenimientoPendiente(m)
                                                })
                                            }}
                                        />
                                    ))}
                                    {cargasPendientes.map(c => (
                                        <FilaPendiente
                                            key={`c_${c.cargaCombustibleId}`}
                                            icono='gas-pump'
                                            titulo={`${formatoFecha(c.fecha)} · ${c.gasolinera ?? 'Combustible'}`}
                                            detalle={[`Carga N.º ${c.cargaCombustibleId}`, c.km !== null ? formatoKm(c.km) : null,
                                            c.galones !== null ? `${formatoDecimal(c.galones, 3)} gal` : null, c.total !== null ? formatoMoneda(c.total) : null].filter(Boolean).join(' · ')}
                                            deshabilitado={deBaja}
                                            onPress={() => {
                                                setAviso(null)
                                                navigation.navigate('FlotaComprobanteScreen', {
                                                    camionId, destino: 'COMBUSTIBLE', referenciaId: c.cargaCombustibleId, resumen: resumenCargaPendiente(c)
                                                })
                                            }}
                                        />
                                    ))}
                                    {fallasSinFoto.map(fa => {
                                        const t = filaFallaDto(fa)
                                        return (
                                            <FilaPendiente
                                                key={`f_${fa.id}`}
                                                icono='exclamation-triangle'
                                                titulo={t.titulo}
                                                detalle={`Falla N.º ${fa.id} · desde ${formatoFecha(fa.fechaReporte)}`}
                                                deshabilitado={deBaja}
                                                onPress={() => {
                                                    setAviso(null)
                                                    navigation.navigate('FlotaComprobanteScreen', {
                                                        camionId, destino: 'FALLA', referenciaId: fa.id, resumen: t.titulo
                                                    })
                                                }}
                                            />
                                        )
                                    })}
                                </View>
                            }

                            <Text style={est.seccion}>Fallas abiertas{fallas.length > 0 ? ` · ${fallas.length}` : ''}</Text>
                            {fallas.length === 0 ?
                                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                    <Icon name='check-circle' size={14} color={C.ok} solid />
                                    <Text style={[est.secundario, { marginLeft: 6, marginTop: 0 }]}>Sin fallas abiertas</Text>
                                </View>
                                : fallas.map(fa => {
                                    const t = filaFallaDto(fa)
                                    return <FilaFalla key={fa.id} titulo={t.titulo} detalle={t.detalle} gravedad={fa.gravedad} />
                                })
                            }

                            <Text style={est.seccion}>Servicios{resumenServicios() ? ` · ${resumenServicios()}` : ''}</Text>
                            {servicios.length === 0 ?
                                <View style={[est.tarjeta, { alignItems: 'center' }]}>
                                    <Text style={[est.titulo, { textAlign: 'center' }]}>Este camión no tiene planes de mantenimiento.</Text>
                                    <Text style={[est.terciario, { textAlign: 'center', marginTop: 4 }]}>Puede registrar el mantenimiento igual. Los planes se configuran en wms-web &gt; Flota &gt; Camiones.</Text>
                                </View>
                                : servicios.map(s => <FilaSemaforo key={s.planId} estado={estadoServicio(s)} titulo={s.tipoServicio} detalle={textoServicio(s)} />)
                            }

                            <Text style={est.seccion}>Documentos</Text>
                            {documentos.length === 0 ?
                                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                    <Icon name='check-circle' size={14} color={C.ok} solid />
                                    <Text style={[est.secundario, { marginLeft: 6, marginTop: 0 }]}>Documentos al día</Text>
                                </View>
                                : documentos.map((d, i) => (
                                    <FilaSemaforo
                                        key={`${d.origen}_${d.documentoId ?? i}`}
                                        estado={d.estado}
                                        titulo={d.origen === 'MOTORISTA' ? `${d.tipoDocumento} · ${d.motoristaNombre ?? ''}` : d.tipoDocumento}
                                        detalle={d.diasRestantes < 0 ? `Venció el ${formatoFecha(d.fechaVencimiento)}` : `Vence el ${formatoFecha(d.fechaVencimiento)} · faltan ${d.diasRestantes} días`}
                                    />
                                ))
                            }
                        </>
                    }
                </ScrollView>
            </View>

            {camion &&
                <View style={[est.barraAcciones, { flexDirection: 'column' }]}>
                    {faltaChecklist &&
                        <Pressable style={({ pressed }) => [est.boton, est.botonPrimario, { flex: 0, marginBottom: 8 }, pressed && { opacity: 0.85 }]} onPress={() => irA('FlotaChecklistScreen')}>
                            <Icon name='clipboard-check' size={20} color='#FFFFFF' />
                            <Text style={[est.botonPrimarioTexto, { marginLeft: 10, fontSize: 16 }]}>Checklist de salida</Text>
                        </Pressable>
                    }
                    <View style={{ flexDirection: 'row' }}>
                        <BotonAccion icono='gas-pump' texto='Combustible' deshabilitado={deBaja} onPress={() => irA('FlotaCombustibleScreen')} />
                        {/* NO APTO: se resalta Mantenimiento, que es la salida de ese estado */}
                        <BotonAccion icono='tools' texto='Mantenimiento' primario={noApto} deshabilitado={deBaja} onPress={() => irA('FlotaMantenimientoScreen')} />
                        <BotonAccion icono='exclamation-triangle' texto='Reportar falla' deshabilitado={deBaja} onPress={() => irA('FlotaReportarFallaScreen')} />
                    </View>
                </View>
            }
        </View>
    )
}

// Boton de 64 dp con icono arriba y texto abajo (barra inferior de la ficha)
const BotonAccion: FC<{ icono: string, texto: string, onPress: () => void, primario?: boolean, deshabilitado?: boolean }> =
    ({ icono, texto, onPress, primario = false, deshabilitado = false }) => (
        <Pressable
            disabled={deshabilitado}
            style={({ pressed }) => [est.boton, primario ? est.botonPrimario : est.botonSecundario, { flexDirection: 'column', minHeight: 64, paddingHorizontal: 4 }, deshabilitado && est.botonDeshabilitado, pressed && { opacity: 0.85 }]}
            onPress={onPress}
        >
            <Icon name={icono} size={20} color={primario ? '#FFFFFF' : C.texto} />
            <Text numberOfLines={1} adjustsFontSizeToFit style={[primario ? est.botonPrimarioTexto : est.botonSecundarioTexto, { marginTop: 4, fontSize: 13 }]}>{texto}</Text>
        </Pressable>
    )

// Fila de la tarjeta de comprobantes pendientes con su boton "Agregar foto"
const FilaPendiente: FC<{ icono: string, titulo: string, detalle: string, deshabilitado: boolean, onPress: () => void }> =
    ({ icono, titulo, detalle, deshabilitado, onPress }) => (
        <View style={[est.fila, { marginTop: 10, borderTopWidth: 1, borderTopColor: C.borde, paddingTop: 10 }]}>
            <Icon name={icono} size={14} color={C.texto2} style={{ marginRight: 8 }} />
            <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={est.fila2Titulo}>{titulo}</Text>
                <Text style={est.terciario}>{detalle}</Text>
            </View>
            <Pressable
                disabled={deshabilitado}
                onPress={onPress}
                style={({ pressed }) => [est.botonPrimario, { borderRadius: 10, paddingHorizontal: 14, minHeight: 48, flexDirection: 'row', alignItems: 'center' }, deshabilitado && est.botonDeshabilitado, pressed && { opacity: 0.85 }]}
            >
                <Icon name='camera' size={16} color='#FFFFFF' />
                <Text style={[est.botonPrimarioTexto, { marginLeft: 8, fontSize: 14 }]}>Agregar foto</Text>
            </Pressable>
        </View>
    )
