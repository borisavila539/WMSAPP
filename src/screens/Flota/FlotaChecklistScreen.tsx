// Flota · Checklist de salida (mockup 9-14, 18 y 37). 3 pasos: Km -> Revision por grupos -> Confirmar.
// Falla nueva = foto 1-3 + comentario + gravedad (C22); Critico preselecciona y SiempreNoCircular obliga "No debe circular" (C27a);
// falla ya abierta llega como "Sigue" sin foto nueva. Envio multipart con fotos "foto_<ItemId>" (C25) y la misma claveCliente
// en los reintentos. CHECKLIST_YA_REGISTRADO / CAMION_NO_APTO muestran el checklist existente (C18); PLANTILLA_CAMBIO recarga.
import { StackScreenProps } from '@react-navigation/stack'
import React, { FC, useContext, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import Icon from 'react-native-vector-icons/FontAwesome5'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { RootStackParams } from '../../navigation/navigation'
import Header from '../../components/Header'
import { WMSContext } from '../../context/WMSContext'
import { flotaChecklist, flotaChecklistFormulario, flotaEstadoCamion, flotaRegistrarChecklist } from '../../api/WMSApiFlota'
import {
    FlotaChecklistDetalleDto, FlotaChecklistFormularioDto, FlotaChecklistItemFormDto, GravedadFalla, ResultadoChecklist
} from '../../interfaces/Flota/FlotaInterface'
import {
    CHIPS_FALLA, MAX_DETALLE_FALLA, MAX_FOTOS_FALLA, MENSAJE_FALLA_SIN_FOTO, MENSAJE_SIN_WIFI, RespuestaLocal, RespuestasLocales,
    agruparItems, armarRequestChecklist, banderaConfirmacion, borradoresChecklistViejos, claveBorradorChecklist,
    conservarRespuestas, conteoRespuestas, fallasDelChecklist, fallasGrupo, formatoDiaMes, formatoHora, formatoKm, formatoMiles,
    fotosChecklist, generarClaveCliente, gravedadInicial, interpretarError, marcarGrupoOk, mensajeSalto, pendientesGrupo,
    primerGrupoPendiente, requiereConfirmar, respuestasIniciales, resultadoPrevisto, teclearKm, textoResultado,
    validarChecklist, validarFallaChecklist, validarKm
} from './flotaLogica'
import { Aviso, AvisoFlota, BarraPasos, C, Chip, FilaFalla, ModalConfirmar, est, reproducir } from './componentes/FlotaComun'
import { CapturaFotos } from './componentes/CapturaFotos'
import { DisplayKm, TecladoNumerico } from './componentes/TecladoNumerico'

type props = StackScreenProps<RootStackParams, 'FlotaChecklistScreen'>

type Modo = 'cargando' | 'error' | 'formulario' | 'lectura'

interface BorradorChecklist {
    guardado: string
    claveCliente: string
    plantillaId: number
    plantillaVersion: number
    kmTexto: string
    paso: number
    grupoIdx: number
    respuestas: RespuestasLocales
}

interface EditorFalla {
    item: FlotaChecklistItemFormDto
    r: RespuestaLocal
    anterior: RespuestaLocal | undefined
}

const ETIQUETAS_PASOS = ['1 Km', '2 Revisión', '3 Confirmar']

const colorResultado = (r: ResultadoChecklist | string | null | undefined) =>
    r === 'APTO' ? { color: C.ok, fondo: C.okFondo, icono: 'check-circle' }
        : r === 'APTO_OBS' ? { color: C.alerta, fondo: C.alertaFondo, icono: 'exclamation-triangle' }
            : { color: C.error, fondo: C.errorFondo, icono: 'times-circle' }

export const FlotaChecklistScreen: FC<props> = ({ navigation, route }) => {
    const { WMSState } = useContext(WMSContext)
    const camionId = route.params.camionId

    const [modo, setModo] = useState<Modo>('cargando')
    const [mensajeError, setMensajeError] = useState<string>('')
    const [titulo, setTitulo] = useState<string>('')
    const [formulario, setFormulario] = useState<FlotaChecklistFormularioDto | null>(null)
    const [lectura, setLectura] = useState<FlotaChecklistDetalleDto | null>(null)
    const [choque, setChoque] = useState<{ mensaje: string, fallasNuevas: number } | null>(null)

    const [paso, setPaso] = useState<number>(0)
    const [grupoIdx, setGrupoIdx] = useState<number>(0)
    const [kmTexto, setKmTexto] = useState<string>('')
    const [respuestas, setRespuestas] = useState<RespuestasLocales>({})
    const [aviso, setAviso] = useState<AvisoFlota | null>(null)
    const [enviando, setEnviando] = useState<boolean>(false)
    const [fallaRed, setFallaRed] = useState<boolean>(false)
    const [confirmarSalto, setConfirmarSalto] = useState<string | null>(null)
    const [salida, setSalida] = useState<any>(null)
    const [editor, setEditor] = useState<EditorFalla | null>(null)
    const [avisoEditor, setAvisoEditor] = useState<AvisoFlota | null>(null)
    const [sinFotoOk, setSinFotoOk] = useState<boolean>(false)   // 2026-12-17: segundo toque = guardar la falla sin foto

    const claveCliente = useRef<string>(generarClaveCliente())
    const terminado = useRef<boolean>(false)
    const scrollRef = useRef<ScrollView>(null)
    // Pestañas de grupos: se desplazan solas para que el grupo actual quede centrado y visible
    const tabsRef = useRef<ScrollView>(null)
    const tabsAncho = useRef<number>(0)
    const tabsPos = useRef<Record<number, { x: number, w: number }>>({})

    const centrarTab = (idx: number, animado = true) => {
        const p = tabsPos.current[idx]
        if (!p || !tabsRef.current) return
        const x = Math.max(0, p.x - (tabsAncho.current - p.w) / 2)
        tabsRef.current.scrollTo({ x, animated: animado })
    }

    const items = formulario?.items ?? []
    const grupos = agruparItems(items)
    const grupo = grupos[grupoIdx]
    const kmActual = formulario?.kmActual ?? 0
    const validacionKm = validarKm(kmTexto, kmActual)
    const unidad = formulario?.unidadOdometro === 'MI' ? 'mi' : 'km'

    // ---------------------------------------------------------------- Carga
    const leerBorrador = async (): Promise<BorradorChecklist | null> => {
        try {
            const claves = await AsyncStorage.getAllKeys()
            const viejos = borradoresChecklistViejos(claves, WMSState.usuario, camionId)
            if (viejos.length > 0) await AsyncStorage.multiRemove(viejos)   // el de ayer se descarta solo
            const json = await AsyncStorage.getItem(claveBorradorChecklist(WMSState.usuario, camionId))
            return json ? JSON.parse(json) : null
        } catch {
            return null
        }
    }

    const iniciarFormulario = async (f: FlotaChecklistFormularioDto, usarBorrador: boolean) => {
        let r = respuestasIniciales(f.items)
        let km = ''
        let p = 0
        let g = 0
        claveCliente.current = generarClaveCliente()
        if (usarBorrador) {
            const b = await leerBorrador()
            if (b) {
                r = conservarRespuestas(b.respuestas ?? {}, f.items)
                km = b.kmTexto ?? ''
                p = Math.min(Math.max(b.paso ?? 0, 0), 2)
                g = Math.min(Math.max(b.grupoIdx ?? 0, 0), Math.max(agruparItems(f.items).length - 1, 0))
                claveCliente.current = b.claveCliente || claveCliente.current
                setAviso({ tipo: 'info', texto: 'Se recuperó su checklist sin guardar.' })
            }
        }
        setFormulario(f)
        setRespuestas(r)
        setKmTexto(km)
        setPaso(p)
        setGrupoIdx(g)
        setLectura(null)
        setChoque(null)
        setModo('formulario')
    }

    const mostrarExistente = async (id: number, conChoque: { mensaje: string, fallasNuevas: number } | null) => {
        try {
            const resp = await flotaChecklist(id)
            setLectura(resp.data.datos)
            setChoque(conChoque)
            setModo('lectura')
        } catch (err) {
            const e = interpretarError(err)
            setMensajeError(conChoque ? `${conChoque.mensaje}` : (e.tipo === 'red' ? 'Sin conexión con el servidor.' : e.mensaje))
            setModo('error')
        }
    }

    const cargar = async () => {
        setModo('cargando')
        setAviso(null)
        try {
            const [rF, rE] = await Promise.all([
                flotaChecklistFormulario(camionId),
                flotaEstadoCamion(camionId).catch(() => null)
            ])
            const f = rF.data.datos
            if (rE?.data?.datos?.camion) setTitulo(`${rE.data.datos.camion.placa} · ${rE.data.datos.camion.codigoInterno}`)
            else if (f.placa) setTitulo(`${f.placa} · ${f.camionCodigo ?? ''}`)
            setFormulario(f)
            if (f.checklistHoyId) await mostrarExistente(f.checklistHoyId, null)
            else if (f.puedeRegistrar === false && f.motivoNoPuede) {
                setMensajeError(f.motivoNoPuede)
                setModo('error')
            }
            else await iniciarFormulario(f, true)
        } catch (err) {
            const e = interpretarError(err)
            setMensajeError(e.tipo === 'red' ? 'Sin conexión con el servidor. Acérquese a una zona con WiFi y toque Reintentar.' : e.mensaje)
            setModo('error')
        }
    }

    useEffect(() => { cargar() }, [camionId])

    // ---------------------------------------------------------------- Borrador y salida
    const hayDatos = () => modo === 'formulario' && (kmTexto !== '' || Object.values(respuestas).some(r => !r.sigue))

    const guardarBorrador = async () => {
        if (!formulario) return
        const b: BorradorChecklist = {
            guardado: new Date().toISOString(), claveCliente: claveCliente.current,
            plantillaId: formulario.plantillaId, plantillaVersion: formulario.plantillaVersion,
            kmTexto, paso, grupoIdx, respuestas
        }
        try { await AsyncStorage.setItem(claveBorradorChecklist(WMSState.usuario, camionId), JSON.stringify(b)) } catch { }
    }

    const borrarBorrador = async () => {
        try { await AsyncStorage.removeItem(claveBorradorChecklist(WMSState.usuario, camionId)) } catch { }
    }

    useEffect(() => {
        const quitar = navigation.addListener('beforeRemove', e => {
            if (terminado.current || !hayDatos()) return
            e.preventDefault()
            setSalida(e.data.action)
        })
        return quitar
    }, [navigation, modo, kmTexto, respuestas])

    // Al cambiar de grupo (Siguiente grupo, tocar una pestaña, Todo OK) la pestaña actual se centra
    useEffect(() => { if (paso === 1) centrarTab(grupoIdx) }, [grupoIdx, paso])

    const salir = async (conBorrador: boolean) => {
        const accion = salida
        setSalida(null)
        if (conBorrador) await guardarBorrador()
        else await borrarBorrador()
        terminado.current = true
        if (accion) navigation.dispatch(accion)
    }

    // ---------------------------------------------------------------- Respuestas
    const marcar = (item: FlotaChecklistItemFormDto, respuesta: 'OK' | 'NA') => {
        setRespuestas(r => ({ ...r, [item.itemId]: { respuesta } }))
        setAviso(null)
    }

    const tocarFalla = (item: FlotaChecklistItemFormDto) => {
        const actual = respuestas[item.itemId]
        if (item.fallaAbiertaId) {
            // Falla ya reportada: "Sigue", sin foto ni falla nueva
            setRespuestas(r => ({ ...r, [item.itemId]: { respuesta: 'FALLA', sigue: true, gravedad: item.fallaAbiertaGravedad ?? 'PUEDE_CIRCULAR', fotos: [] } }))
            return
        }
        const base: RespuestaLocal = actual?.respuesta === 'FALLA'
            ? { ...actual, fotos: [...(actual.fotos ?? [])] }
            : { respuesta: 'FALLA', gravedad: gravedadInicial(item), fotos: [] }
        if (item.siempreNoCircular) base.gravedad = 'NO_CIRCULAR'
        setAvisoEditor(null)
        setSinFotoOk(false)
        setEditor({ item, r: base, anterior: actual })
    }

    const guardarFalla = () => {
        if (!editor) return
        const error = validarFallaChecklist(editor.item, editor.r)
        if (error) {
            reproducir('error')
            setAvisoEditor({ tipo: 'error', texto: error })
            return
        }
        if (!editor.r.sigue && (editor.r.fotos ?? []).length === 0 && !sinFotoOk) {
            setSinFotoOk(true)
            setAvisoEditor({ tipo: 'alerta', texto: MENSAJE_FALLA_SIN_FOTO })
            return
        }
        setSinFotoOk(false)
        setRespuestas(r => ({ ...r, [editor.item.itemId]: editor.r }))
        setEditor(null)
    }

    // Cancelar una falla nueva deja el item sin marcar
    const cancelarFalla = () => {
        if (!editor) return
        const { item, anterior } = editor
        setRespuestas(r => {
            const n = { ...r }
            if (anterior && anterior.respuesta === 'FALLA') n[item.itemId] = anterior
            else if (anterior) n[item.itemId] = anterior
            else delete n[item.itemId]
            return n
        })
        setEditor(null)
    }

    const irAGrupo = (i: number) => {
        setGrupoIdx(i)
        setPaso(1)
        setAviso(null)
        scrollRef.current?.scrollTo({ y: 0, animated: false })
    }

    const todoOk = () => {
        if (!grupo) return
        const nuevas = marcarGrupoOk(respuestas, grupo)
        setRespuestas(nuevas)
        const siguientePendiente = primerGrupoPendiente(nuevas, grupos)
        if (grupoIdx < grupos.length - 1) irAGrupo(grupoIdx + 1)
        else if (siguientePendiente >= 0) irAGrupo(siguientePendiente)
        else { setPaso(2); scrollRef.current?.scrollTo({ y: 0, animated: false }) }
    }

    // ---------------------------------------------------------------- Navegacion de pasos
    const siguiente = () => {
        setAviso(null)
        if (paso === 0) {
            if (!validacionKm.valido) {
                reproducir('error')
                setAviso({ tipo: 'error', texto: validacionKm.mensaje || 'Escriba el km que marca el odómetro.' })
                return
            }
            setPaso(1)
            return
        }
        if (paso === 1) {
            if (grupoIdx < grupos.length - 1) irAGrupo(grupoIdx + 1)
            else { setPaso(2); scrollRef.current?.scrollTo({ y: 0, animated: false }) }
        }
    }

    const atras = () => {
        setAviso(null)
        setFallaRed(false)
        if (paso === 0) navigation.goBack()
        else if (paso === 1 && grupoIdx > 0) irAGrupo(grupoIdx - 1)
        else if (paso === 1) setPaso(0)
        else irAGrupo(grupos.length - 1)
    }

    // ---------------------------------------------------------------- Enviar
    const enviar = async (conSalto: boolean) => {
        if (!formulario || validacionKm.km === null) return
        const v = validarChecklist(items, respuestas)
        if (v.pendientes > 0 || v.itemsInvalidos.length > 0) return
        setEnviando(true)
        setAviso(null)
        setFallaRed(false)
        const km = validacionKm.km
        const req = armarRequestChecklist(
            camionId, km, formulario.plantillaId, formulario.plantillaVersion, items, respuestas,
            WMSState.usuario, claveCliente.current, conSalto)
        const fallasResumen = fallasDelChecklist(items, respuestas)
        try {
            const resp = await flotaRegistrarChecklist(req, fotosChecklist(respuestas))
            const datos = resp.data.datos
            if (requiereConfirmar(datos) && !conSalto) {
                setEnviando(false)
                if (banderaConfirmacion(datos.codigo) === 'confirmarSalto') {
                    reproducir('repeat')
                    setConfirmarSalto(mensajeSalto(km, datos.kmAnterior ?? kmActual))
                } else {
                    reproducir('error')
                    setAviso({ tipo: 'error', texto: datos.mensaje ?? resp.data.mensaje })
                }
                return
            }
            terminado.current = true
            await borrarBorrador()
            navigation.replace('FlotaChecklistResultadoScreen', {
                camionId,
                titulo,
                resultado: (datos.resultado ?? resultadoPrevisto(items, respuestas)) as ResultadoChecklist,
                mensaje: datos.codigo === 'YA_REGISTRADO' ? (datos.mensaje ?? resp.data.mensaje ?? '') : '',
                km,
                motorista: `${formatoHora(new Date())} · ${WMSState.usuario}`,
                correoEstado: datos.correoEstado ?? null,
                conteo: conteoRespuestas(respuestas),
                fallas: fallasResumen.map(f => ({ descripcion: f.descripcion, gravedad: f.gravedad, nueva: f.nueva, comentario: f.comentario, fotos: f.fotos }))
            })
            return
        } catch (err) {
            const e = interpretarError(err)
            reproducir('error')
            if (e.tipo === 'validacion') {
                if (e.codigo === 'CHECKLIST_YA_REGISTRADO' || e.codigo === 'CAMION_NO_APTO') {
                    // Otro motorista lo guardo primero o el camion sigue NO APTO: se muestra el existente
                    await borrarBorrador()
                    terminado.current = true
                    const nuevas = fallasResumen.filter(f => f.nueva).length
                    if (e.id) await mostrarExistente(e.id, { mensaje: e.mensaje, fallasNuevas: nuevas })
                    else setAviso({ tipo: 'error', texto: e.mensaje })
                } else if (e.codigo === 'PLANTILLA_CAMBIO') {
                    try {
                        const rF = await flotaChecklistFormulario(camionId)
                        const f = rF.data.datos
                        const conservadas = conservarRespuestas(respuestas, f.items)
                        setFormulario(f)
                        setRespuestas(conservadas)
                        const pendiente = primerGrupoPendiente(conservadas, agruparItems(f.items))
                        if (pendiente >= 0) irAGrupo(pendiente)
                        setAviso({ tipo: 'info', texto: 'La lista de revisión cambió. Se cargó la nueva; sus respuestas de los ítems que siguen iguales se conservan.' })
                    } catch {
                        setAviso({ tipo: 'error', texto: e.mensaje })
                    }
                } else if (e.codigo && /^KM/.test(e.codigo)) {
                    setPaso(0)
                    setAviso({ tipo: 'error', texto: e.mensaje })
                } else {
                    setAviso({ tipo: 'error', texto: e.mensaje })
                }
            } else {
                setFallaRed(true)
                // R6 (§8): el borrador (respuestas, fotos y la misma claveCliente) queda en el equipo antes de avisar
                await guardarBorrador()
                setAviso({
                    tipo: 'error',
                    texto: e.tipo === 'red'
                        ? MENSAJE_SIN_WIFI
                        : `No se pudo guardar: ${e.mensaje} Sus respuestas y fotos siguen aquí. Toque Reintentar.`
                })
            }
        }
        setEnviando(false)
    }

    // ---------------------------------------------------------------- Render: modos sin formulario
    if (modo === 'cargando') {
        return (
            <View style={est.pantalla}>
                <Header texto1='' texto2='Checklist de salida' texto3={titulo} />
                <ActivityIndicator style={{ marginTop: 40 }} size='large' color={C.acento} />
            </View>
        )
    }

    if (modo === 'error') {
        return (
            <View style={est.pantalla}>
                <Header texto1='' texto2='Checklist de salida' texto3={titulo} />
                <View style={est.contenido}>
                    <View style={[est.franja, { backgroundColor: C.pista, marginTop: 12 }]}>
                        <Icon name='clipboard-list' size={22} color={C.texto2} />
                        <Text style={[est.secundario, { flex: 1, marginLeft: 12, color: C.texto, marginTop: 0 }]}>{mensajeError}</Text>
                    </View>
                </View>
                <View style={est.barraAcciones}>
                    <Pressable style={[est.boton, est.botonSecundario]} onPress={() => navigation.goBack()}>
                        <Text style={est.botonSecundarioTexto}>Volver al camión</Text>
                    </Pressable>
                    <Pressable style={[est.boton, est.botonPrimario]} onPress={cargar}>
                        <Text style={est.botonPrimarioTexto}>Reintentar</Text>
                    </Pressable>
                </View>
            </View>
        )
    }

    if (modo === 'lectura' && lectura) {
        const ch = lectura.checklist
        const col = colorResultado(ch.resultado)
        const conteo = { ok: 0, falla: 0, na: 0 }
        lectura.respuestas.forEach(r => { if (r.respuesta === 'OK') conteo.ok++; else if (r.respuesta === 'FALLA') conteo.falla++; else conteo.na++ })
        const fallasHoy = lectura.respuestas.filter(r => r.respuesta === 'FALLA')
        const nombresGrupos: string[] = []
        lectura.respuestas.forEach(r => { if (!nombresGrupos.includes(r.grupo)) nombresGrupos.push(r.grupo) })
        const resumenGrupos = nombresGrupos.map(g => {
            const n = fallasHoy.filter(r => r.grupo === g).length
            return n > 0 ? `${g} ${n} ${n === 1 ? 'falla' : 'fallas'}` : `${g} ✓`
        }).join(' · ')
        const puedeReinspeccion = !choque && ch.resultado === 'NO_APTO' && formulario !== null
        return (
            <View style={est.pantalla}>
                <Header texto1='' texto2='Checklist de hoy' texto3={titulo} />
                <View style={est.contenido}>
                    <ScrollView contentContainerStyle={est.scroll}>
                        <View style={[est.franja, { backgroundColor: ch.resultado === 'NO_APTO' ? C.error : col.fondo, borderWidth: 1, borderColor: col.color }]}>
                            <Icon name={col.icono} size={22} color={ch.resultado === 'NO_APTO' ? '#FFFFFF' : col.color} solid />
                            <View style={{ flex: 1, marginLeft: 12 }}>
                                <Text style={[est.franjaTitulo, { color: ch.resultado === 'NO_APTO' ? '#FFFFFF' : col.color }]}>{textoResultado(ch.resultado)}</Text>
                                <Text style={[est.franjaTexto, { color: ch.resultado === 'NO_APTO' ? '#FFFFFF' : col.color }]}>
                                    Lo hizo {ch.motorista ?? ch.usuario ?? '-'} a las {formatoHora(ch.fechaHora)} · {formatoKm(ch.km)}
                                </Text>
                            </View>
                        </View>
                        {choque &&
                            <Aviso aviso={{
                                tipo: 'alerta',
                                texto: `${choque.mensaje} El suyo no se guardó.` + (choque.fallasNuevas > 0
                                    ? ` Tenía ${choque.fallasNuevas} ${choque.fallasNuevas === 1 ? 'falla nueva' : 'fallas nuevas'}: avísela${choque.fallasNuevas === 1 ? '' : 's'} a Erazo o Miguel Reyes.` : '')
                            }} />
                        }
                        <View style={est.resumen}>
                            <View style={est.resumenCelda}><Text style={[est.resumenNumero, { color: C.ok }]}>{conteo.ok}</Text><Text style={est.terciario}>OK</Text></View>
                            <View style={est.resumenCelda}><Text style={[est.resumenNumero, { color: conteo.falla > 0 ? C.error : C.texto2 }]}>{conteo.falla}</Text><Text style={est.terciario}>Falla</Text></View>
                            <View style={est.resumenCelda}><Text style={[est.resumenNumero, { color: C.gris }]}>{conteo.na}</Text><Text style={est.terciario}>N/A</Text></View>
                        </View>
                        {fallasHoy.length > 0 &&
                            <>
                                <Text style={est.seccion}>Fallas de hoy</Text>
                                {fallasHoy.map(r => (
                                    <FilaFalla key={r.id} titulo={`${r.grupo} · ${r.descripcion}`}
                                        detalle={[r.comentario, r.fallaEstado === 'EN_TALLER' ? 'En taller' : r.fallaEstado === 'RESUELTA' ? 'Resuelta' : r.fallaEstado === 'DESCARTADA' ? 'Descartada' : 'Abierta'].filter(Boolean).join(' · ')}
                                        gravedad={r.gravedad} />
                                ))}
                            </>
                        }
                        {resumenGrupos ? <Text style={[est.secundario, { marginTop: 10 }]}>{resumenGrupos}</Text> : null}
                        {puedeReinspeccion &&
                            <>
                                <Text style={[est.terciario, { marginTop: 14 }]}>
                                    Si las fallas críticas ya se resolvieron hoy, puede hacer una re-inspección. Si alguna sigue abierta, el sistema no la acepta.
                                </Text>
                                <Pressable style={[est.boton, est.botonSecundario, { flex: 0, marginHorizontal: 0, marginTop: 8 }]} onPress={() => formulario && iniciarFormulario(formulario, false)}>
                                    <Icon name='redo' size={14} color={C.texto} />
                                    <Text style={[est.botonSecundarioTexto, { marginLeft: 8 }]}>Hacer re-inspección</Text>
                                </Pressable>
                            </>
                        }
                    </ScrollView>
                </View>
                <View style={est.barraAcciones}>
                    <Pressable style={[est.boton, est.botonPrimario]} onPress={() => navigation.goBack()}>
                        <Text style={est.botonPrimarioTexto}>Volver al camión</Text>
                    </Pressable>
                </View>
            </View>
        )
    }

    // ---------------------------------------------------------------- Render: formulario
    const conteo = conteoRespuestas(respuestas)
    const validacion = validarChecklist(items, respuestas)
    const previsto = resultadoPrevisto(items, respuestas)
    const colPrevisto = colorResultado(previsto)
    const fallasResumen = fallasDelChecklist(items, respuestas)
    const listo = validacion.pendientes === 0 && validacion.itemsInvalidos.length === 0
    const fotosAEnviar = Object.values(fotosChecklist(respuestas)).reduce((t, l) => t + l.length, 0)

    const renderKm = () => (
        <>
            <Text style={est.etiquetaCampo}>Km que marca el odómetro ahora</Text>
            <DisplayKm texto={kmTexto} invalido={kmTexto !== '' && !validacionKm.valido} unidad={unidad} mensaje={validacionKm.mensaje} />
            <Pressable
                style={({ pressed }) => [est.boton, est.botonSecundario, { flex: 0, marginHorizontal: 0, marginTop: 8, flexDirection: 'column' }, pressed && est.presionado]}
                onPress={() => { setKmTexto(String(kmActual)); setAviso(null) }}
            >
                <Text style={est.botonSecundarioTexto}>Marca lo mismo que la última</Text>
                <Text style={est.terciario}>{formatoMiles(kmActual)} {unidad}</Text>
            </Pressable>
            <TecladoNumerico chico onTecla={t => { setKmTexto(k => teclearKm(k, t)); setAviso(null) }} />
        </>
    )

    const renderItem = (it: FlotaChecklistItemFormDto) => {
        const r = respuestas[it.itemId]
        const sigue = r?.respuesta === 'FALLA' && r.sigue
        const boton = (tipo: 'OK' | 'FALLA' | 'NA', icono: string, texto: string, color: string, fondo: string) => {
            const activo = r?.respuesta === tipo
            return (
                <Pressable
                    key={tipo}
                    onPress={() => tipo === 'FALLA' ? tocarFalla(it) : marcar(it, tipo)}
                    style={[estItem.tri, activo && { backgroundColor: color, borderColor: color }, !activo && { backgroundColor: fondo }]}
                >
                    <Icon name={icono} size={16} color={activo ? '#FFFFFF' : color} solid />
                    <Text style={[estItem.triTexto, { color: activo ? '#FFFFFF' : color }]}>{texto}</Text>
                </Pressable>
            )
        }
        const invalido = validacion.itemsInvalidos.includes(it.itemId)
        return (
            <View key={it.itemId}>
                <View style={[estItem.item, it.fallaAbiertaId ? { borderColor: C.alerta } : null, r?.respuesta === 'FALLA' && !sigue ? estItem.itemConFalla : null, invalido && { borderColor: C.error }]}>
                    <View style={{ flex: 1, paddingRight: 6 }}>
                        <Text style={est.titulo}>{it.descripcion}</Text>
                        {it.siempreNoCircular ?
                            <View style={estItem.siempre}><Text style={estItem.siempreTexto}>SIEMPRE NO CIRCULA</Text></View>
                            : it.critico ? <Text style={estItem.critico}>CRÍTICO</Text> : null}
                        {it.ayuda ? <Text style={est.terciario}>{it.ayuda}</Text> : null}
                        {it.fallaAbiertaId &&
                            <Text style={[est.terciario, { color: C.alerta, fontWeight: '700', marginTop: 2 }]}>
                                ⚠ Falla abierta desde {formatoDiaMes(it.fallaAbiertaDesde)}
                            </Text>
                        }
                    </View>
                    <View style={{ flexDirection: 'row' }}>
                        {boton('OK', 'check', 'OK', C.ok, C.superficie)}
                        {boton('FALLA', 'times', it.fallaAbiertaId ? 'Sigue' : 'Falla', C.error, C.superficie)}
                        {it.permiteNA && boton('NA', 'minus', 'N/A', C.texto2, C.superficie)}
                    </View>
                </View>
                {r?.respuesta === 'FALLA' && !sigue &&
                    <Pressable onPress={() => tocarFalla(it)} style={estItem.franjaFalla}>
                        <Icon name='camera' size={16} color={C.error} />
                        <View style={{ flex: 1, marginHorizontal: 10 }}>
                            <Text style={{ color: C.error, fontWeight: '800', fontSize: 12 }}>{r.gravedad === 'NO_CIRCULAR' ? 'NO DEBE CIRCULAR' : 'PUEDE CIRCULAR'}</Text>
                            <Text style={{ color: C.texto, fontWeight: '600', fontSize: 12 }}>
                                {[r.chip && r.chip !== 'Otro' ? r.chip : null, r.detalle].filter(Boolean).join(' · ')} · {(r.fotos ?? []).length} {(r.fotos ?? []).length === 1 ? 'foto' : 'fotos'}
                            </Text>
                        </View>
                        <Text style={{ color: C.acento, fontWeight: '700' }}>Editar</Text>
                    </Pressable>
                }
            </View>
        )
    }

    const renderRevision = () => {
        if (!grupo) return <Aviso aviso={{ tipo: 'error', texto: 'La plantilla no tiene ítems activos.' }} />
        const pendientes = pendientesGrupo(respuestas, grupo)
        const marcados = grupo.items.length - pendientes
        return (
            <>
                <ScrollView
                    ref={tabsRef}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={{ marginTop: 10 }}
                    onLayout={e => { tabsAncho.current = e.nativeEvent.layout.width; centrarTab(grupoIdx, false) }}
                >
                    {grupos.map((g, i) => {
                        const conFalla = fallasGrupo(respuestas, g) > 0
                        const hecho = pendientesGrupo(respuestas, g) === 0
                        const actual = i === grupoIdx
                        return (
                            <Pressable key={g.grupo} onPress={() => irAGrupo(i)}
                                onLayout={e => {
                                    const { x, width } = e.nativeEvent.layout
                                    tabsPos.current[i] = { x, w: width }
                                    if (i === grupoIdx) centrarTab(i, false)   // al entrar al paso o recuperar borrador
                                }}
                                style={[estItem.grp, actual ? { backgroundColor: C.primario } : conFalla ? { backgroundColor: C.errorFondo } : hecho ? { backgroundColor: C.okFondo } : null]}>
                                <Text style={[estItem.grpTexto, actual ? { color: '#FFFFFF' } : conFalla ? { color: C.error } : hecho ? { color: C.ok } : null]}>
                                    {!actual && conFalla ? '! ' : !actual && hecho ? '✓ ' : ''}{i + 1} {g.grupo}
                                </Text>
                            </Pressable>
                        )
                    })}
                </ScrollView>
                <View style={[est.fila, { marginTop: 8 }]}>
                    <Text style={est.titulo}>Grupo {grupoIdx + 1} de {grupos.length} · {grupo.grupo}</Text>
                    <Chip texto={`${marcados} de ${grupo.items.length}`} color={pendientes === 0 ? C.ok : C.info} fondo={pendientes === 0 ? C.okFondo : C.infoFondo} />
                </View>
                {pendientes > 0 &&
                    <Pressable style={({ pressed }) => [est.boton, est.botonOk, { flex: 0, marginHorizontal: 0, marginTop: 6 }, pressed && { opacity: 0.85 }]} onPress={todoOk}>
                        <Icon name='check-circle' size={20} color='#FFFFFF' solid />
                        <Text style={[est.botonPrimarioTexto, { marginLeft: 10 }]}>{marcados > 0 ? 'Todo OK en el resto' : 'Todo OK en este grupo'}</Text>
                    </Pressable>
                }
                {grupo.items.map(renderItem)}
            </>
        )
    }

    const renderConfirmar = () => (
        <>
            <View style={est.resumen}>
                <View style={est.resumenCelda}><Text style={[est.resumenNumero, { color: C.ok }]}>{conteo.ok}</Text><Text style={est.terciario}>OK</Text></View>
                <View style={est.resumenCelda}><Text style={[est.resumenNumero, { color: conteo.falla > 0 ? C.error : C.texto2 }]}>{conteo.falla}</Text><Text style={est.terciario}>Falla</Text></View>
                <View style={est.resumenCelda}><Text style={[est.resumenNumero, { color: C.gris }]}>{conteo.na}</Text><Text style={est.terciario}>N/A</Text></View>
            </View>
            <Text style={[est.secundario, { marginTop: 6 }]}>
                Km de salida <Text style={{ color: C.texto, fontWeight: '700' }}>{validacionKm.km !== null ? formatoMiles(validacionKm.km) : '-'}</Text> · {grupos.length} grupos
            </Text>

            {validacion.pendientes > 0 &&
                <Aviso aviso={{ tipo: 'alerta', texto: `Faltan ${validacion.pendientes} ${validacion.pendientes === 1 ? 'ítem' : 'ítems'} en ${validacion.grupoPendiente}.` }}>
                    <Pressable style={{ marginTop: 6 }} onPress={() => irAGrupo(Math.max(0, grupos.findIndex(g => g.grupo === validacion.grupoPendiente)))}>
                        <Text style={{ color: C.acento, fontWeight: '800' }}>Ir al grupo</Text>
                    </Pressable>
                </Aviso>
            }
            {validacion.itemsInvalidos.length > 0 &&
                <Aviso aviso={{ tipo: 'alerta', texto: 'Hay fallas sin comentario o sin gravedad. Edítelas antes de guardar.' }} />
            }

            <View style={[est.franja, { backgroundColor: previsto === 'NO_APTO' ? C.error : colPrevisto.fondo, borderWidth: 1, borderColor: colPrevisto.color }]}>
                <Icon name={colPrevisto.icono} size={22} color={previsto === 'NO_APTO' ? '#FFFFFF' : colPrevisto.color} solid />
                <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={[est.franjaTitulo, { color: previsto === 'NO_APTO' ? '#FFFFFF' : colPrevisto.color }]}>RESULTADO: {textoResultado(previsto)}</Text>
                    <Text style={[est.franjaTexto, { color: previsto === 'NO_APTO' ? '#FFFFFF' : colPrevisto.color }]}>
                        {previsto === 'NO_APTO' ? `${fallasResumen.filter(f => f.gravedad === 'NO_CIRCULAR').length} falla "No debe circular".`
                            : previsto === 'APTO_OBS' ? 'Fallas que permiten circular.' : 'Sin fallas.'}
                    </Text>
                </View>
            </View>

            {fallasResumen.length > 0 &&
                <>
                    <Text style={est.seccion}>Fallas</Text>
                    {fallasResumen.map(f => (
                        <FilaFalla key={f.itemId} titulo={f.descripcion} detalle={`${f.comentario} · ${f.nueva ? 'nueva' : 'ya reportada'}`} gravedad={f.gravedad} />
                    ))}
                </>
            }
            {previsto === 'NO_APTO' && !fallaRed &&
                <Aviso aviso={{ tipo: 'info', texto: 'Al guardar se avisa por correo a Erazo y Miguel Reyes.' }} />
            }
            {fallaRed && previsto === 'NO_APTO' &&
                <Aviso aviso={{ tipo: 'alerta', texto: 'Si la falla es grave, no espere la red: llame a Erazo o Miguel Reyes.' }} />
            }
        </>
    )

    const ultimoGrupo = grupoIdx >= grupos.length - 1

    return (
        <View style={est.pantalla}>
            <Header texto1='' texto2='Checklist de salida' texto3={titulo} />
            <View style={est.contenido}>
                <BarraPasos etiquetas={ETIQUETAS_PASOS} actual={paso} />
                <ScrollView ref={scrollRef} contentContainerStyle={est.scroll} keyboardShouldPersistTaps='handled'>
                    <Aviso aviso={aviso} />
                    {paso === 0 && renderKm()}
                    {paso === 1 && renderRevision()}
                    {paso === 2 && renderConfirmar()}
                </ScrollView>
            </View>

            <View style={est.barraAcciones}>
                <Pressable style={[est.boton, est.botonSecundario, est.botonAngosto]} onPress={atras} disabled={enviando}>
                    <Text style={est.botonSecundarioTexto}>{paso === 0 ? 'Cancelar' : 'Atrás'}</Text>
                </Pressable>
                {paso < 2 ?
                    <Pressable style={[est.boton, est.botonPrimario, paso === 0 && !validacionKm.valido && est.botonDeshabilitado]} onPress={siguiente}>
                        <Text style={est.botonPrimarioTexto}>{paso === 0 ? 'Siguiente' : ultimoGrupo ? 'Revisar y confirmar' : 'Siguiente grupo'}</Text>
                    </Pressable>
                    :
                    <Pressable
                        style={[est.boton, est.botonPrimario, (!listo || enviando) && est.botonDeshabilitado]}
                        disabled={!listo || enviando}
                        onPress={() => enviar(false)}
                    >
                        {enviando && <ActivityIndicator color='#FFFFFF' style={{ marginRight: 8 }} />}
                        <Text style={est.botonPrimarioTexto}>
                            {enviando ? (fotosAEnviar > 0 ? `Guardando... (subiendo ${fotosAEnviar} ${fotosAEnviar === 1 ? 'foto' : 'fotos'})` : 'Guardando...')
                                : fallaRed ? 'Reintentar' : 'Guardar checklist'}
                        </Text>
                    </Pressable>
                }
            </View>

            {/* Reportar falla dentro del checklist (mockup 12 y 13) */}
            <Modal visible={editor !== null} animationType='slide' onRequestClose={cancelarFalla}>
                {editor &&
                    <View style={est.pantalla}>
                        <View style={est.encabezado}>
                            <Text style={est.encabezadoTitulo}>Reportar falla</Text>
                            <Text style={est.encabezadoSub}>{editor.item.grupo} · {editor.item.descripcion}</Text>
                        </View>
                        <View style={est.contenido}>
                            <ScrollView contentContainerStyle={est.scroll} keyboardShouldPersistTaps='handled'>
                                <Aviso aviso={avisoEditor} />
                                <Text style={est.etiquetaCampo}>1. Foto de la falla <Text style={{ fontWeight: '400' }}>(opcional, hasta {MAX_FOTOS_FALLA})</Text></Text>
                                <CapturaFotos
                                    fotos={editor.r.fotos ?? []}
                                    onChange={fotos => { setEditor(e => e ? { ...e, r: { ...e.r, fotos } } : e); setAvisoEditor(null); setSinFotoOk(false) }}
                                    max={MAX_FOTOS_FALLA}
                                    textoBoton='Tomar foto de la falla'
                                    onError={m => { reproducir('error'); setAvisoEditor({ tipo: 'error', texto: m }) }}
                                />

                                <Text style={est.etiquetaCampo}>2. ¿Qué tiene?</Text>
                                <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3 }}>
                                    {CHIPS_FALLA.map(chip => {
                                        const sel = editor.r.chip === chip
                                        return (
                                            <Pressable key={chip}
                                                onPress={() => { setEditor(e => e ? { ...e, r: { ...e.r, chip: sel ? undefined : chip } } : e); setAvisoEditor(null) }}
                                                style={[estItem.chipFalla, sel && { backgroundColor: C.primario, borderColor: C.primario }]}>
                                                <Text style={[{ fontWeight: '700', color: C.texto }, sel && { color: '#FFFFFF' }]}>{chip}</Text>
                                            </Pressable>
                                        )
                                    })}
                                </View>
                                <TextInput
                                    style={[est.input, { marginTop: 6 }]}
                                    maxLength={MAX_DETALLE_FALLA}
                                    placeholder={editor.r.chip === 'Otro' ? 'Escriba qué tiene' : 'Detalle (opcional)'}
                                    placeholderTextColor={C.texto2}
                                    value={editor.r.detalle ?? ''}
                                    onChangeText={v => { setEditor(e => e ? { ...e, r: { ...e.r, detalle: v } } : e); setAvisoEditor(null) }}
                                />

                                <Text style={est.etiquetaCampo}>3. ¿Se puede circular así?</Text>
                                <View style={{ flexDirection: 'row', marginHorizontal: -4 }}>
                                    {(['PUEDE_CIRCULAR', 'NO_CIRCULAR'] as GravedadFalla[]).map(g => {
                                        const sel = editor.r.gravedad === g
                                        const bloqueado = editor.item.siempreNoCircular && g === 'PUEDE_CIRCULAR'
                                        const color = g === 'NO_CIRCULAR' ? C.error : C.alerta
                                        const fondo = g === 'NO_CIRCULAR' ? C.errorFondo : C.alertaFondo
                                        return (
                                            <View key={g} style={{ flex: 1, paddingHorizontal: 4 }}>
                                                <Pressable
                                                    disabled={bloqueado || editor.item.siempreNoCircular}
                                                    onPress={() => { setEditor(e => e ? { ...e, r: { ...e.r, gravedad: g } } : e); setAvisoEditor(null) }}
                                                    style={[estItem.grav, { borderColor: sel ? color : C.borde, backgroundColor: sel ? fondo : C.superficie }, bloqueado && { opacity: 0.4 }]}
                                                >
                                                    <Icon name={editor.item.siempreNoCircular && g === 'NO_CIRCULAR' ? 'lock' : g === 'NO_CIRCULAR' ? 'times-circle' : 'exclamation-triangle'} size={22} color={color} solid />
                                                    <Text style={{ color, fontWeight: '800', marginTop: 6, textAlign: 'center' }}>{g === 'NO_CIRCULAR' ? 'No debe circular' : 'Puede circular'}</Text>
                                                    <Text style={[est.terciario, { textAlign: 'center' }]}>
                                                        {bloqueado ? 'no disponible' : g === 'NO_CIRCULAR' ? 'el camión queda NO APTO' : 'reparar pronto'}
                                                    </Text>
                                                </Pressable>
                                            </View>
                                        )
                                    })}
                                </View>
                                {editor.item.siempreNoCircular ?
                                    <View style={[est.fila, { justifyContent: 'flex-start', marginTop: 8 }]}>
                                        <Icon name='lock' size={14} color={C.error} />
                                        <Text style={[est.secundario, { marginLeft: 6, marginTop: 0, color: C.error, fontWeight: '700' }]}>Este punto siempre impide circular.</Text>
                                    </View>
                                    : editor.item.critico ?
                                        <Aviso aviso={{ tipo: 'info', texto: 'Punto crítico: viene marcado "No debe circular". Cámbielo solo si es seguro.' }} />
                                        : null
                                }
                            </ScrollView>
                        </View>
                        <View style={est.barraAcciones}>
                            <Pressable style={[est.boton, est.botonSecundario, est.botonAngosto]} onPress={cancelarFalla}>
                                <Text style={est.botonSecundarioTexto}>Cancelar</Text>
                            </Pressable>
                            <Pressable style={[est.boton, est.botonPeligro]} onPress={guardarFalla}>
                                <Text style={est.botonPrimarioTexto}>{sinFotoOk && (editor.r.fotos ?? []).length === 0 ? 'Guardar sin foto' : 'Guardar falla'}</Text>
                            </Pressable>
                        </View>
                    </View>
                }
            </Modal>

            <ModalConfirmar
                visible={confirmarSalto !== null}
                titulo='Revise el km'
                texto={confirmarSalto ?? ''}
                onCerrar={() => setConfirmarSalto(null)}
                botones={[
                    { texto: 'Corregir', tipo: 'primario', onPress: () => { setConfirmarSalto(null); setPaso(0) } },
                    { texto: 'Sí, es correcto', tipo: 'secundario', onPress: () => { setConfirmarSalto(null); enviar(true) } },
                ]}
            />

            <ModalConfirmar
                visible={salida !== null}
                titulo='¿Salir del checklist?'
                texto={`Lleva ${grupos.filter(g => pendientesGrupo(respuestas, g) === 0).length} de ${grupos.length} grupos. Puede guardarlo como borrador en este equipo (vale solo por hoy).`}
                onCerrar={() => setSalida(null)}
                botones={[
                    { texto: 'Seguir', tipo: 'primario', onPress: () => setSalida(null) },
                    { texto: 'Salir y guardar borrador', tipo: 'secundario', onPress: () => salir(true) },
                    { texto: 'Descartar y salir', tipo: 'texto', onPress: () => salir(false) },
                ]}
            />
        </View>
    )
}

const estItem = {
    item: {
        flexDirection: 'row' as const, alignItems: 'center' as const, backgroundColor: C.superficie, borderRadius: 12,
        borderWidth: 1, borderColor: C.borde, padding: 10, marginTop: 8
    },
    itemConFalla: { borderColor: '#F3C4C0', borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
    tri: {
        width: 56, height: 56, borderRadius: 10, borderWidth: 1, borderColor: C.borde, marginLeft: 4,
        alignItems: 'center' as const, justifyContent: 'center' as const
    },
    triTexto: { fontSize: 11, fontWeight: '800' as const, marginTop: 2 },
    critico: { color: C.error, fontWeight: '800' as const, fontSize: 11, marginTop: 2 },
    siempre: { alignSelf: 'flex-start' as const, backgroundColor: C.error, borderRadius: 4, paddingHorizontal: 4, marginTop: 2 },
    siempreTexto: { color: '#FFFFFF', fontWeight: '800' as const, fontSize: 10 },
    franjaFalla: {
        flexDirection: 'row' as const, alignItems: 'center' as const, backgroundColor: C.errorFondo, borderWidth: 1, borderTopWidth: 0,
        borderColor: '#F3C4C0', borderBottomLeftRadius: 12, borderBottomRightRadius: 12, paddingVertical: 8, paddingHorizontal: 12, minHeight: 48
    },
    grp: { borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8, marginRight: 6, backgroundColor: C.pista, minHeight: 36, justifyContent: 'center' as const },
    grpTexto: { fontWeight: '700' as const, color: C.texto2, fontSize: 13 },
    chipFalla: {
        borderWidth: 1, borderColor: C.borde, backgroundColor: C.superficie, borderRadius: 20, paddingHorizontal: 14,
        minHeight: 44, justifyContent: 'center' as const, margin: 3
    },
    grav: { borderWidth: 2, borderRadius: 12, padding: 12, alignItems: 'center' as const, minHeight: 110, justifyContent: 'center' as const },
}
