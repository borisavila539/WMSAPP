// Flota · Reportar falla fuera del checklist (mockup 19-21; C27b, PLAN §9 A5).
// 1) Elegir el punto: items de la plantilla del camion por grupo, u "Otra falla".
// 2) Foto (0-3, opcional desde 2026-12-17: sin foto queda pendiente y se agrega desde la ficha), que tiene y gravedad (Critico preselecciona, SiempreNoCircular obliga — C27a).
// 3) Resultado sin flecha atras; si quedo NO DEBE CIRCULAR, aviso del correo inmediato (C20).
// Envio multipart (C25) con claveCliente; sin red los datos y fotos siguen en pantalla y se reintenta con la misma clave.
import { StackScreenProps } from '@react-navigation/stack'
import { useFocusEffect } from '@react-navigation/native'
import React, { FC, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, BackHandler, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import Icon from 'react-native-vector-icons/FontAwesome5'
import { RootStackParams } from '../../navigation/navigation'
import Header from '../../components/Header'
import { WMSContext } from '../../context/WMSContext'
import { flotaChecklistFormulario, flotaEstadoCamion, flotaReportarFalla } from '../../api/WMSApiFlota'
import { FlotaCamionDto, FlotaChecklistItemFormDto, FlotaRegistroRespuestaDto, GravedadFalla } from '../../interfaces/Flota/FlotaInterface'
import {
    CHIPS_FALLA, FormularioReportarFalla, MAX_DETALLE_FALLA, MAX_FOTOS_FALLA, agruparItems, armarRequestReportarFalla,
    MENSAJE_FALLA_SIN_FOTO, formatoDiaMes, generarClaveCliente, gravedadInicial, interpretarError, validarReportarFalla
} from './flotaLogica'
import { Aviso, AvisoFlota, C, EncabezadoSinAtras, Etiqueta, FilaFalla, ModalConfirmar, est, reproducir } from './componentes/FlotaComun'
import { CapturaFotos } from './componentes/CapturaFotos'

type props = StackScreenProps<RootStackParams, 'FlotaReportarFallaScreen'>

type Etapa = 'ELEGIR' | 'DATOS' | 'RESULTADO'

const MENSAJE_SIN_WIFI_FALLA = 'Sin conexión. Las fotos y los datos siguen aquí; vuelva a intentar donde haya WiFi.'

const formularioVacio = (item: FlotaChecklistItemFormDto | null): FormularioReportarFalla => ({
    itemId: item?.itemId ?? null,
    otra: item === null,
    descripcion: '',
    chip: undefined,
    detalle: '',
    // C27a: critico preselecciona y siempreNoCircular obliga; "Otra falla" sin preseleccion
    gravedad: item ? gravedadInicial(item) : null,
    fotos: []
})

const avisoCorreo = (correoEstado: string | null | undefined): AvisoFlota => {
    switch (correoEstado) {
        case 'PENDIENTE':
            return { tipo: 'alerta', texto: 'El aviso por correo a los administradores de flota sale en menos de 5 minutos. Avise también a su supervisor.' }
        case 'ERROR':
        case 'SIN_DEST':
            return { tipo: 'alerta', texto: 'La falla se guardó, pero el correo no salió. Llame a los administradores de flota (Erazo o Miguel Reyes).' }
        case 'NO_APLICA':
            return { tipo: 'error', texto: 'La falla crítica ya estaba reportada a Flota. Avise también a su supervisor.' }
        default:
            return { tipo: 'error', texto: 'Se avisó por correo a los administradores de flota. Avise también a su supervisor.' }
    }
}

export const FlotaReportarFallaScreen: FC<props> = ({ navigation, route }) => {
    const { WMSState } = useContext(WMSContext)
    const camionId = route.params.camionId

    const [camion, setCamion] = useState<FlotaCamionDto | null>(null)
    const [items, setItems] = useState<FlotaChecklistItemFormDto[]>([])
    const [sinPlantilla, setSinPlantilla] = useState<string | null>(null)
    const [cargando, setCargando] = useState<boolean>(true)
    const [errorCarga, setErrorCarga] = useState<string | null>(null)

    const [etapa, setEtapa] = useState<Etapa>('ELEGIR')
    const [grupoIdx, setGrupoIdx] = useState<number>(0)
    const [item, setItem] = useState<FlotaChecklistItemFormDto | null>(null)
    const [form, setForm] = useState<FormularioReportarFalla>(formularioVacio(null))
    const [aviso, setAviso] = useState<AvisoFlota | null>(null)
    const [enviando, setEnviando] = useState<boolean>(false)
    const [fallaRed, setFallaRed] = useState<boolean>(false)
    const [sinFotoOk, setSinFotoOk] = useState<boolean>(false)   // 2026-12-17: segundo toque = enviar la falla sin foto
    const [respuesta, setRespuesta] = useState<FlotaRegistroRespuestaDto | null>(null)
    const [salida, setSalida] = useState<any>(null)   // accion de navegacion pendiente (beforeRemove)

    const claveCliente = useRef<string>(generarClaveCliente())
    const terminado = useRef<boolean>(false)

    const grupos = agruparItems(items)

    const cargar = async () => {
        setCargando(true)
        setErrorCarga(null)
        try {
            const rEstado = await flotaEstadoCamion(camionId)
            setCamion(rEstado.data.datos.camion)
            try {
                const rForm = await flotaChecklistFormulario(camionId)
                setItems(rForm.data.datos?.items ?? [])
                setSinPlantilla(null)
            } catch (err) {
                // Sin plantilla para el tipo de vehiculo (u otro error): solo queda "Otra falla"
                const e = interpretarError(err)
                if (e.tipo === 'red') throw err
                setItems([])
                setSinPlantilla(e.mensaje)
            }
        } catch (err) {
            const e = interpretarError(err)
            setErrorCarga(e.tipo === 'red' ? 'Sin conexión con el servidor. Acérquese a una zona con WiFi y toque Reintentar.' : e.mensaje)
        }
        setCargando(false)
    }

    useEffect(() => { cargar() }, [camionId])

    // Salir con fotos tomadas y sin enviar: pedir confirmacion
    useEffect(() => {
        const quitar = navigation.addListener('beforeRemove', e => {
            if (terminado.current || etapa !== 'DATOS' || form.fotos.length === 0) return
            e.preventDefault()
            setSalida(e.data.action)
        })
        return quitar
    }, [navigation, etapa, form])

    const volverAlCamion = () => {
        terminado.current = true
        navigation.navigate({ name: 'FlotaCamionScreen', params: { camionId, aviso: 'Falla reportada.' }, merge: true })
    }

    // En el resultado el boton fisico atras vuelve al camion (nunca al formulario)
    useFocusEffect(
        useCallback(() => {
            if (etapa !== 'RESULTADO') return undefined
            const sub = BackHandler.addEventListener('hardwareBackPress', () => { volverAlCamion(); return true })
            return () => sub.remove()
        }, [etapa])
    )

    const elegir = (it: FlotaChecklistItemFormDto | null) => {
        setItem(it)
        setForm(formularioVacio(it))
        claveCliente.current = generarClaveCliente()   // reporte nuevo
        setAviso(null)
        setFallaRed(false)
        setEtapa('DATOS')
    }

    const cambiar = (cambios: Partial<FormularioReportarFalla>) => {
        setForm(f => ({ ...f, ...cambios }))
        if (cambios.fotos) setSinFotoOk(false)
        setAviso(null)
    }

    const enviar = async () => {
        if (enviando) return
        const error = validarReportarFalla(form, item)
        if (error) {
            reproducir('error')
            setAviso({ tipo: 'error', texto: error })
            return
        }
        // reintento tras falta de red: no se vuelve a preguntar
        if (form.fotos.length === 0 && !sinFotoOk && !fallaRed) {
            setSinFotoOk(true)
            setAviso({ tipo: 'alerta', texto: MENSAJE_FALLA_SIN_FOTO })
            return
        }
        setEnviando(true)
        setAviso(null)
        setFallaRed(false)
        const req = armarRequestReportarFalla(camionId, form, item, WMSState.usuario, claveCliente.current)
        try {
            const resp = await flotaReportarFalla(req, form.fotos)
            setRespuesta({ ...resp.data.datos, mensaje: resp.data.datos?.mensaje ?? resp.data.mensaje ?? null })
            terminado.current = true
            setEtapa('RESULTADO')
            reproducir(req.gravedad === 'NO_CIRCULAR' ? 'error' : 'success')
        } catch (err) {
            const e = interpretarError(err)
            reproducir('error')
            if (e.tipo === 'validacion') {
                setAviso({ tipo: 'error', texto: e.mensaje })
            } else {
                setFallaRed(true)
                setAviso({ tipo: 'error', texto: e.tipo === 'red' ? MENSAJE_SIN_WIFI_FALLA : `No se pudo enviar: ${e.mensaje} Sus datos siguen aquí. Toque Reintentar.` })
            }
        }
        setEnviando(false)
    }

    const salir = () => {
        const accion = salida
        setSalida(null)
        terminado.current = true
        if (accion) navigation.dispatch(accion)
    }

    const titulo = camion ? `${camion.placa} · ${camion.codigoInterno}` : ''
    const tituloFalla = form.otra ? 'Otra falla' : item ? `${item.grupo} · ${item.descripcion}` : ''

    // ---------------------------------------------------------------- Cargando / error
    if (cargando || errorCarga) {
        return (
            <View style={est.pantalla}>
                <Header texto1='' texto2='Reportar falla' texto3={titulo} />
                <View style={est.contenido}>
                    {cargando ? <ActivityIndicator style={{ marginTop: 40 }} size='large' color={C.acento} />
                        : <Aviso aviso={{ tipo: 'error', texto: errorCarga ?? 'No se pudo cargar.' }} />}
                </View>
                {!cargando &&
                    <View style={est.barraAcciones}>
                        <Pressable style={[est.boton, est.botonSecundario]} onPress={() => navigation.goBack()}>
                            <Text style={est.botonSecundarioTexto}>Volver</Text>
                        </Pressable>
                        <Pressable style={[est.boton, est.botonPrimario]} onPress={cargar}>
                            <Text style={est.botonPrimarioTexto}>Reintentar</Text>
                        </Pressable>
                    </View>
                }
            </View>
        )
    }

    // ---------------------------------------------------------------- Resultado (mockup 21)
    if (etapa === 'RESULTADO') {
        const noCircular = (item?.siempreNoCircular ? 'NO_CIRCULAR' : form.gravedad) === 'NO_CIRCULAR'
        const color = noCircular ? C.error : C.ok
        const reReporte = !!item?.fallaAbiertaId
        return (
            <View style={est.pantalla}>
                <EncabezadoSinAtras titulo='Reportar falla' subtitulo={titulo} />
                <View style={est.contenido}>
                    <ScrollView contentContainerStyle={est.scroll}>
                        <View style={est.exito}>
                            <View style={[est.circulo, { backgroundColor: color }]}>
                                <Icon name={noCircular ? 'times' : 'check'} size={40} color='#FFFFFF' />
                            </View>
                            <Text style={[est.resultadoTexto, { color }]}>{noCircular ? 'NO APTO' : 'Falla reportada'}</Text>
                            {noCircular
                                ? <Text style={[est.titulo, { marginTop: 4, textAlign: 'center' }]}>Falla reportada. No siga con este camión.</Text>
                                : <Text style={[est.secundario, { marginTop: 4, textAlign: 'center' }]}>Puede seguir circulando; quedó para los administradores de flota.</Text>
                            }
                        </View>

                        {noCircular && <Aviso aviso={avisoCorreo(respuesta?.correoEstado)} />}
                        {reReporte &&
                            <Aviso aviso={{ tipo: 'info', texto: `Esta falla ya estaba abierta${item?.fallaAbiertaDesde ? ` desde ${formatoDiaMes(item.fallaAbiertaDesde)}` : ''}: se sumó su reporte.` }} />
                        }

                        <Text style={est.seccion}>Falla reportada</Text>
                        <FilaFalla
                            titulo={tituloFalla}
                            detalle={[form.otra ? form.descripcion.trim() : null, [form.chip && form.chip !== 'Otro' ? form.chip : null, form.detalle.trim() || null].filter(Boolean).join(' · ') || null,
                            `${form.fotos.length} ${form.fotos.length === 1 ? 'foto' : 'fotos'}`].filter(Boolean).join(' · ')}
                            gravedad={noCircular ? 'NO_CIRCULAR' : 'PUEDE_CIRCULAR'}
                        />
                        {noCircular &&
                            <Text style={[est.terciario, { marginTop: 10 }]}>
                                El camión vuelve a estar apto cuando la falla se marque resuelta (en el mantenimiento o desde la web).
                            </Text>
                        }
                        {respuesta?.mensaje ? <Text style={[est.terciario, { marginTop: 6 }]}>{respuesta.mensaje}</Text> : null}
                    </ScrollView>
                </View>
                <View style={est.barraAcciones}>
                    <Pressable style={[est.boton, est.botonPrimario]} onPress={volverAlCamion}>
                        <Text style={est.botonPrimarioTexto}>Volver al camión</Text>
                    </Pressable>
                </View>
            </View>
        )
    }

    // ---------------------------------------------------------------- Datos de la falla (mockup 20)
    if (etapa === 'DATOS') {
        const bloqueada = !!item?.siempreNoCircular
        return (
            <View style={est.pantalla}>
                <View style={est.encabezado}>
                    <Text style={est.encabezadoTitulo}>Reportar falla</Text>
                    <Text style={est.encabezadoSub}>{tituloFalla}</Text>
                </View>
                <View style={est.contenido}>
                    <ScrollView contentContainerStyle={est.scroll} keyboardShouldPersistTaps='handled'>
                        <Aviso aviso={aviso} />
                        {item?.fallaAbiertaId &&
                            <Aviso aviso={{ tipo: 'info', texto: `Falla abierta desde ${formatoDiaMes(item.fallaAbiertaDesde)}: su reporte se suma a esa falla (puede subir de gravedad, nunca bajar).` }} />
                        }

                        {form.otra &&
                            <>
                                <Text style={est.etiquetaCampo}>1. Describa la falla <Text style={{ fontWeight: '400' }}>(obligatorio)</Text></Text>
                                <TextInput
                                    style={est.input}
                                    maxLength={MAX_DETALLE_FALLA}
                                    placeholder='Ej. Puerta trasera no cierra'
                                    placeholderTextColor={C.texto2}
                                    value={form.descripcion}
                                    onChangeText={v => cambiar({ descripcion: v })}
                                />
                            </>
                        }

                        <Text style={est.etiquetaCampo}>{form.otra ? '2' : '1'}. Foto de la falla <Text style={{ fontWeight: '400' }}>(opcional, hasta {MAX_FOTOS_FALLA})</Text></Text>
                        <CapturaFotos
                            fotos={form.fotos}
                            onChange={fotos => cambiar({ fotos })}
                            max={MAX_FOTOS_FALLA}
                            textoBoton='Tomar foto de la falla'
                            onError={m => { reproducir('error'); setAviso({ tipo: 'error', texto: m }) }}
                            deshabilitado={enviando}
                        />

                        <Text style={est.etiquetaCampo}>{form.otra ? '3' : '2'}. ¿Qué tiene?{form.otra ? <Text style={{ fontWeight: '400' }}> (opcional)</Text> : null}</Text>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3 }}>
                            {CHIPS_FALLA.map(chip => {
                                const sel = form.chip === chip
                                return (
                                    <Pressable key={chip}
                                        onPress={() => cambiar({ chip: sel ? undefined : chip })}
                                        style={[estF.chipFalla, sel && { backgroundColor: C.primario, borderColor: C.primario }]}>
                                        <Text style={[{ fontWeight: '700', color: C.texto }, sel && { color: '#FFFFFF' }]}>{chip}</Text>
                                    </Pressable>
                                )
                            })}
                        </View>
                        <TextInput
                            style={[est.input, { marginTop: 6 }]}
                            maxLength={MAX_DETALLE_FALLA}
                            placeholder={form.chip === 'Otro' ? 'Escriba qué tiene' : 'Detalle (opcional)'}
                            placeholderTextColor={C.texto2}
                            value={form.detalle}
                            onChangeText={v => cambiar({ detalle: v })}
                        />

                        <Text style={est.etiquetaCampo}>{form.otra ? '4' : '3'}. ¿Se puede circular así?</Text>
                        <View style={{ flexDirection: 'row', marginHorizontal: -4 }}>
                            {(['PUEDE_CIRCULAR', 'NO_CIRCULAR'] as GravedadFalla[]).map(g => {
                                const sel = (bloqueada ? 'NO_CIRCULAR' : form.gravedad) === g
                                const deshabilitado = bloqueada && g === 'PUEDE_CIRCULAR'
                                const color = g === 'NO_CIRCULAR' ? C.error : C.alerta
                                const fondo = g === 'NO_CIRCULAR' ? C.errorFondo : C.alertaFondo
                                return (
                                    <View key={g} style={{ flex: 1, paddingHorizontal: 4 }}>
                                        <Pressable
                                            disabled={bloqueada}
                                            onPress={() => cambiar({ gravedad: g })}
                                            style={[estF.grav, { borderColor: sel ? color : C.borde, backgroundColor: sel ? fondo : C.superficie }, deshabilitado && { opacity: 0.4 }]}
                                        >
                                            <Icon name={bloqueada && g === 'NO_CIRCULAR' ? 'lock' : g === 'NO_CIRCULAR' ? 'times-circle' : 'exclamation-triangle'} size={22} color={color} solid />
                                            <Text style={{ color, fontWeight: '800', marginTop: 6, textAlign: 'center' }}>{g === 'NO_CIRCULAR' ? 'No debe circular' : 'Puede circular'}</Text>
                                            <Text style={[est.terciario, { textAlign: 'center' }]}>
                                                {deshabilitado ? 'no disponible' : g === 'NO_CIRCULAR' ? 'el camión queda NO APTO' : 'reparar pronto'}
                                            </Text>
                                        </Pressable>
                                    </View>
                                )
                            })}
                        </View>
                        {bloqueada ?
                            <View style={[est.fila, { justifyContent: 'flex-start', marginTop: 8 }]}>
                                <Icon name='lock' size={14} color={C.error} />
                                <Text style={[est.secundario, { marginLeft: 6, marginTop: 0, color: C.error, fontWeight: '700' }]}>Este punto siempre impide circular.</Text>
                            </View>
                            : item?.critico ?
                                <Aviso aviso={{ tipo: 'info', texto: 'Punto crítico: viene marcado "No debe circular". Cámbielo solo si es seguro.' }} />
                                : null
                        }
                        {(bloqueada || form.gravedad === 'NO_CIRCULAR') &&
                            <Aviso aviso={{ tipo: 'alerta', texto: 'Al enviar, el camión queda NO APTO y se avisa por correo a los administradores de flota.' }} />
                        }
                        {fallaRed &&
                            <Aviso aviso={{ tipo: 'alerta', texto: 'Si la falla es grave, no espere la red: llame a Erazo o Miguel Reyes.' }} />
                        }
                    </ScrollView>
                </View>
                <View style={est.barraAcciones}>
                    <Pressable style={[est.boton, est.botonSecundario, est.botonAngosto]} disabled={enviando}
                        onPress={() => { setAviso(null); setFallaRed(false); setEtapa('ELEGIR') }}>
                        <Text style={est.botonSecundarioTexto}>Atrás</Text>
                    </Pressable>
                    <Pressable style={[est.boton, est.botonPeligro, enviando && est.botonDeshabilitado]} disabled={enviando} onPress={enviar}>
                        {enviando && <ActivityIndicator color='#FFFFFF' style={{ marginRight: 8 }} />}
                        <Text style={est.botonPrimarioTexto}>
                            {enviando ? `Enviando... (subiendo ${form.fotos.length} ${form.fotos.length === 1 ? 'foto' : 'fotos'})` : fallaRed ? 'Reintentar' : sinFotoOk && form.fotos.length === 0 ? 'Enviar sin foto' : 'Enviar falla'}
                        </Text>
                    </Pressable>
                </View>

                <ModalConfirmar
                    visible={salida !== null}
                    titulo='¿Salir sin enviar la falla?'
                    texto={`Tiene ${form.fotos.length} ${form.fotos.length === 1 ? 'foto tomada' : 'fotos tomadas'}. Si sale, la falla no se reporta.`}
                    onCerrar={() => setSalida(null)}
                    botones={[
                        { texto: 'Seguir aquí', tipo: 'primario', onPress: () => setSalida(null) },
                        { texto: 'Salir sin enviar', tipo: 'texto', onPress: salir },
                    ]}
                />
            </View>
        )
    }

    // ---------------------------------------------------------------- Elegir el punto (mockup 19)
    const grupo = grupos[Math.min(grupoIdx, Math.max(grupos.length - 1, 0))]
    const deBaja = camion?.estado === 'BAJA'
    return (
        <View style={est.pantalla}>
            <Header texto1='' texto2='Reportar falla' texto3={titulo} />
            <View style={est.contenido}>
                <ScrollView contentContainerStyle={est.scroll}>
                    {deBaja && <Aviso aviso={{ tipo: 'error', texto: 'Este camión está de baja: no se pueden reportar fallas.' }} />}
                    <Text style={[est.secundario, { marginTop: 10 }]}>Para fallas que aparecen en ruta o después del checklist.</Text>
                    {sinPlantilla && <Aviso aviso={{ tipo: 'info', texto: `${sinPlantilla} Puede reportar con "Otra falla".` }} />}

                    {grupos.length > 0 &&
                        <>
                            <Text style={est.etiquetaCampo}>¿Qué parte falla?</Text>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingVertical: 2 }}>
                                {grupos.map((g, i) => {
                                    const sel = g === grupo
                                    return (
                                        <Pressable key={g.grupo} onPress={() => setGrupoIdx(i)}
                                            style={[estF.chipFalla, { minHeight: 44, justifyContent: 'center' }, sel && { backgroundColor: C.primario, borderColor: C.primario }]}>
                                            <Text style={[{ fontWeight: '700', color: C.texto }, sel && { color: '#FFFFFF' }]}>{g.grupo}</Text>
                                        </Pressable>
                                    )
                                })}
                            </ScrollView>
                            {grupo?.items.map(it => (
                                <Pressable key={it.itemId} disabled={deBaja} onPress={() => elegir(it)}
                                    style={({ pressed }) => [est.tarjeta, est.fila, { minHeight: 60, paddingVertical: 10 }, pressed && est.presionado]}>
                                    <View style={{ flex: 1, marginRight: 8 }}>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' }}>
                                            <Text style={[est.titulo, { marginRight: 6 }]}>{it.descripcion}</Text>
                                            {(it.critico || it.siempreNoCircular) && <Etiqueta texto='CRÍTICO' color={C.error} fondo={C.errorFondo} />}
                                        </View>
                                        {it.fallaAbiertaId ?
                                            <Text style={[est.terciario, { color: C.alerta, fontWeight: '700' }]}>Falla abierta desde {formatoDiaMes(it.fallaAbiertaDesde)} · se suma su reporte</Text>
                                            : it.ayuda ? <Text style={est.terciario}>{it.ayuda}</Text> : null}
                                    </View>
                                    <Icon name='chevron-right' size={16} color={C.texto2} />
                                </Pressable>
                            ))}
                        </>
                    }

                    <Pressable disabled={deBaja} onPress={() => elegir(null)}
                        style={({ pressed }) => [est.tarjeta, est.fila, { minHeight: 60, borderStyle: 'dashed', borderColor: C.acento }, pressed && est.presionado]}>
                        <View style={{ flex: 1 }}>
                            <Text style={[est.titulo, { color: C.acento }]}>+ Otra falla</Text>
                            <Text style={est.terciario}>No está en la lista: la describe usted</Text>
                        </View>
                        <Icon name='chevron-right' size={16} color={C.acento} />
                    </Pressable>
                </ScrollView>
            </View>
            <View style={est.barraAcciones}>
                <Pressable style={[est.boton, est.botonSecundario]} onPress={() => navigation.goBack()}>
                    <Text style={est.botonSecundarioTexto}>Cancelar</Text>
                </Pressable>
            </View>
        </View>
    )
}

const estF = StyleSheet.create({
    chipFalla: {
        borderWidth: 1, borderColor: C.borde, backgroundColor: C.superficie, borderRadius: 20,
        paddingHorizontal: 14, paddingVertical: 10, margin: 3
    },
    grav: { borderWidth: 2, borderRadius: 12, alignItems: 'center', paddingVertical: 12, paddingHorizontal: 6, minHeight: 100 },
})
