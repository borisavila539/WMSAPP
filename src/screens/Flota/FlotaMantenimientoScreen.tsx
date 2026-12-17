// Flota · Registrar mantenimiento (mockup 22-29, 36 y 39).
// 5 pasos (Datos, Servicios, Piezas, Foto, Costo) o 6 con "Fallas" si el camion tiene fallas abiertas (C16/C23).
// Envio multipart (C25); reintento con la misma claveCliente sin perder datos ni fotos.
// §8 (2026-12-10): la foto es opcional (sin foto queda "pendiente de comprobante", se confirma al guardar),
// la fecha de la factura no tiene valor por defecto y sin red el borrador queda en el equipo (R6).
import { StackScreenProps } from '@react-navigation/stack'
import React, { FC, useContext, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import Icon from 'react-native-vector-icons/FontAwesome5'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { RootStackParams } from '../../navigation/navigation'
import Header from '../../components/Header'
import { WMSContext } from '../../context/WMSContext'
import { flotaEstadoCamion, flotaRegistrarMantenimiento, flotaTalleres, flotaTiposServicio } from '../../api/WMSApiFlota'
import {
    FlotaCamionDto, FlotaEstadoServicioDto, FlotaFallaDto, FlotaTallerDto, FlotaTipoServicioDto
} from '../../interfaces/Flota/FlotaInterface'
import {
    FormularioMantenimiento, MAX_DIAS_ATRAS_MANTENIMIENTO, MAX_FOTOS_MANTENIMIENTO, MENSAJE_SIN_COMPROBANTE, MENSAJE_SIN_WIFI,
    PasoMantenimiento, PiezaFormulario,
    armarRequestMantenimiento, banderaConfirmacion, claveBorradorMantenimiento, diferenciaDias, estadoServicio, etiquetasPasos,
    fechaISO, formatoFecha, formatoKm, formatoMoneda, generarClaveCliente, interpretarError, leerDecimal, mensajeSalto,
    ordenarFallas, ordenarServicios, pasosMantenimiento, primerPasoInvalido, requiereConfirmar, soloDigitos, sumaPiezas, sumarDias,
    teclearKm, validarPasoMantenimiento, validarPieza
} from './flotaLogica'
import {
    Aviso, AvisoFlota, BarraPasos, C, Chip, Etiqueta, ModalConfirmar, SEMAFORO, colorGravedad, est, filaFallaDto, reproducir
} from './componentes/FlotaComun'
import { CapturaFotos } from './componentes/CapturaFotos'
import { DisplayKm, TecladoNumerico } from './componentes/TecladoNumerico'

type props = StackScreenProps<RootStackParams, 'FlotaMantenimientoScreen'>

interface Borrador {
    guardado: string
    claveCliente: string
    pasoIdx: number
    form: FormularioMantenimiento
}

interface TileServicio {
    id: number
    nombre: string
    plan: FlotaEstadoServicioDto | null
}

const PIEZA_VACIA: PiezaFormulario = { descripcion: '', numeroParte: '', cantidad: 1, costoUnitario: null }

const formularioInicial = (talleres: FlotaTallerDto[]): FormularioMantenimiento => ({
    fecha: '',                                                 // R5 (§8): sin valor por defecto, la elige el motorista
    km: null,                                                  // R5 (§8): el km del taller (factura), no el actual

    tallerId: talleres.length === 1 ? talleres[0].id : null,   // C10: un solo taller activo => preseleccionado
    servicios: [],
    observacionServicio: {},
    fallasResueltasIds: [],
    piezas: [],
    fotos: [],
    costoTotalTexto: '',
    numeroFactura: '',
    observaciones: ''
})

export const FlotaMantenimientoScreen: FC<props> = ({ navigation, route }) => {
    const { WMSState } = useContext(WMSContext)
    const camionId = route.params.camionId

    const [camion, setCamion] = useState<FlotaCamionDto | null>(null)
    const [planes, setPlanes] = useState<FlotaEstadoServicioDto[]>([])
    const [fallas, setFallas] = useState<FlotaFallaDto[]>([])
    const [talleres, setTalleres] = useState<FlotaTallerDto[]>([])
    const [tipos, setTipos] = useState<FlotaTipoServicioDto[]>([])
    const [pasos, setPasos] = useState<PasoMantenimiento[]>(pasosMantenimiento(false))
    const [cargando, setCargando] = useState<boolean>(true)
    const [errorCarga, setErrorCarga] = useState<string | null>(null)

    const [form, setForm] = useState<FormularioMantenimiento | null>(null)
    const [pasoIdx, setPasoIdx] = useState<number>(0)
    const [aviso, setAviso] = useState<AvisoFlota | null>(null)
    const [guardando, setGuardando] = useState<boolean>(false)
    const [fallaRed, setFallaRed] = useState<boolean>(false)
    const [verOtraFecha, setVerOtraFecha] = useState<boolean>(false)

    const [modalKm, setModalKm] = useState<string | null>(null)
    const [modalPieza, setModalPieza] = useState<{ indice: number | null, pieza: PiezaFormulario, costoTexto: string } | null>(null)
    const [quitarPieza, setQuitarPieza] = useState<boolean>(false)
    const [confirmarSalto, setConfirmarSalto] = useState<string | null>(null)
    const [confirmarSinFoto, setConfirmarSinFoto] = useState<boolean>(false)
    const [salida, setSalida] = useState<any>(null)   // accion de navegacion pendiente (beforeRemove)

    const claveCliente = useRef<string>(generarClaveCliente())
    const terminado = useRef<boolean>(false)

    const kmActual = camion?.kmActual ?? 0
    const paso = pasos[pasoIdx]
    const hoy = new Date()

    const cargar = async () => {
        setCargando(true)
        setErrorCarga(null)
        try {
            const [rEstado, rTalleres, rTipos] = await Promise.all([flotaEstadoCamion(camionId), flotaTalleres(), flotaTiposServicio()])
            const estado = rEstado.data.datos
            const listaTalleres = (rTalleres.data.datos ?? []).filter(t => t.activo !== false)
            const abiertas = ordenarFallas(estado.fallasAbiertas ?? [])
            setCamion(estado.camion)
            setPlanes(ordenarServicios((estado.servicios ?? []).filter(s => s.activo !== false)))
            setFallas(abiertas)
            setTalleres(listaTalleres)
            setTipos((rTipos.data.datos ?? []).filter(t => t.activo !== false))
            // La cantidad de pasos se decide al abrir y no cambia a mitad del registro
            const p = pasosMantenimiento(abiertas.length > 0)
            setPasos(p)

            let inicial = formularioInicial(listaTalleres)
            let pasoInicial = 0
            if (route.params.usarBorrador) {
                try {
                    const json = await AsyncStorage.getItem(claveBorradorMantenimiento(WMSState.usuario, camionId))
                    if (json) {
                        const b: Borrador = JSON.parse(json)
                        const idsAbiertas = abiertas.map(f => f.id)
                        inicial = {
                            ...inicial, ...b.form,
                            fallasResueltasIds: (b.form.fallasResueltasIds ?? []).filter(id => idsAbiertas.includes(id))
                        }
                        claveCliente.current = b.claveCliente || claveCliente.current
                        pasoInicial = Math.min(b.pasoIdx ?? 0, p.length - 1)
                        setAviso({ tipo: 'info', texto: 'Se recuperó el mantenimiento sin guardar.' })
                    }
                } catch { /* borrador ilegible: se empieza de nuevo */ }
            }
            setForm(inicial)
            setPasoIdx(pasoInicial)
        } catch (err) {
            const e = interpretarError(err)
            setErrorCarga(e.tipo === 'red' ? 'Sin conexión con el servidor. Acérquese a una zona con WiFi y toque Reintentar.' : e.mensaje)
        }
        setCargando(false)
    }

    useEffect(() => { cargar() }, [camionId])

    const hayDatos = (f: FormularioMantenimiento | null) =>
        !!f && (f.servicios.length > 0 || f.piezas.length > 0 || f.fotos.length > 0 || f.fallasResueltasIds.length > 0 || f.observaciones.trim() !== '')

    // Salir con datos: "Seguir llenando" / "Salir y guardar borrador" (mockup 39)
    useEffect(() => {
        const quitar = navigation.addListener('beforeRemove', e => {
            if (terminado.current || !hayDatos(form)) return
            e.preventDefault()
            setSalida(e.data.action)
        })
        return quitar
    }, [navigation, form])

    const guardarBorrador = async () => {
        if (!form) return
        const b: Borrador = { guardado: new Date().toISOString(), claveCliente: claveCliente.current, pasoIdx, form }
        try { await AsyncStorage.setItem(claveBorradorMantenimiento(WMSState.usuario, camionId), JSON.stringify(b)) } catch { }
    }

    const borrarBorrador = async () => {
        try { await AsyncStorage.removeItem(claveBorradorMantenimiento(WMSState.usuario, camionId)) } catch { }
    }

    const salir = async (conBorrador: boolean) => {
        const accion = salida
        setSalida(null)
        if (conBorrador) await guardarBorrador()
        else await borrarBorrador()
        terminado.current = true
        if (accion) navigation.dispatch(accion)
    }

    const cambiar = (cambios: Partial<FormularioMantenimiento>) => {
        setForm(f => f ? { ...f, ...cambios } : f)
        setAviso(null)
    }

    // ---------------------------------------------------------------- Navegacion entre pasos
    const siguiente = () => {
        if (!form) return
        const error = validarPasoMantenimiento(paso, form, kmActual)
        if (error) {
            reproducir('error')
            setAviso({ tipo: 'error', texto: error })
            return
        }
        setAviso(null)
        const nuevo = pasoIdx + 1
        // Al llegar a Costo se precarga el total con la suma de piezas (C14)
        if (pasos[nuevo] === 'COSTO' && form.costoTotalTexto.trim() === '' && sumaPiezas(form.piezas) > 0) {
            cambiar({ costoTotalTexto: sumaPiezas(form.piezas).toFixed(2) })
        }
        setPasoIdx(nuevo)
    }

    const atras = () => {
        setAviso(null)
        setFallaRed(false)
        if (pasoIdx === 0) navigation.goBack()
        else setPasoIdx(pasoIdx - 1)
    }

    // ---------------------------------------------------------------- Guardar
    // aceptaSinFoto: el motorista ya confirmo guardar sin comprobante (§8)
    const guardar = async (conSalto: boolean, aceptaSinFoto: boolean = false) => {
        if (!form || !camion) return
        const invalido = primerPasoInvalido(pasos, form, kmActual)
        if (invalido) {
            reproducir('error')
            setPasoIdx(invalido.indice)
            setAviso({ tipo: 'error', texto: invalido.mensaje })
            return
        }
        if (form.fotos.length === 0 && !aceptaSinFoto) {
            reproducir('repeat')
            setConfirmarSinFoto(true)
            return
        }
        setGuardando(true)
        setAviso(null)
        setFallaRed(false)
        const req = armarRequestMantenimiento(camionId, form, WMSState.usuario, claveCliente.current, conSalto)
        try {
            const resp = await flotaRegistrarMantenimiento(req, form.fotos)
            const datos = resp.data.datos
            if (requiereConfirmar(datos) && !conSalto) {
                setGuardando(false)
                if (banderaConfirmacion(datos.codigo) === 'confirmarSalto') {
                    reproducir('repeat')
                    setConfirmarSalto(mensajeSalto(req.km, datos.kmAnterior ?? kmActual))
                } else {
                    reproducir('error')
                    setAviso({ tipo: 'error', texto: datos.mensaje ?? resp.data.mensaje })
                }
                return
            }
            terminado.current = true
            await borrarBorrador()
            const resueltas = fallas.filter(f => form.fallasResueltasIds.includes(f.id))
            navigation.replace('FlotaMantenimientoExitoScreen', {
                camionId,
                titulo: `${camion.placa} · ${camion.codigoInterno}`,
                placa: camion.placa,
                mantenimientoId: datos.id,
                km: req.km,
                kmActual: datos.kmActual ?? null,
                costoTotal: req.costoTotal,
                fotos: form.fotos.length,
                serviciosIds: [...form.servicios],
                fallasResueltas: resueltas.map(f => ({ id: f.id, titulo: `${f.grupo} · ${f.descripcion}`, gravedad: f.gravedad })),
                fallasResueltasConfirmadas: datos.fallasResueltas ?? null,
                mensaje: datos.mensaje ?? resp.data.mensaje ?? null,
                // Si la API aun no manda la bandera, se deduce de lo enviado
                sinComprobante: datos.sinComprobante ?? form.fotos.length === 0
            })
        } catch (err) {
            const e = interpretarError(err)
            reproducir('error')
            if (e.tipo === 'validacion') {
                setAviso({ tipo: 'error', texto: e.mensaje })
                // Lleva al paso a corregir cuando el codigo lo indica
                const destino: PasoMantenimiento | null =
                    e.codigo && /^KM|TALLER|FECHA/.test(e.codigo) ? 'DATOS'
                        : e.codigo && /COMPROBANTE|ARCHIVO|FOTO/.test(e.codigo) ? 'FOTO'
                            : e.codigo && /FALLA/.test(e.codigo) && pasos.includes('FALLAS') ? 'FALLAS' : null
                if (destino) setPasoIdx(pasos.indexOf(destino))
            } else {
                setFallaRed(true)
                // R6: el borrador (con fotos y la misma claveCliente) se guarda en el equipo antes de avisar
                await guardarBorrador()
                setAviso({
                    tipo: 'error',
                    texto: e.tipo === 'red'
                        ? MENSAJE_SIN_WIFI
                        : `No se pudo guardar: ${e.mensaje} Sus datos siguen aquí. Toque Reintentar.`
                })
            }
        }
        setGuardando(false)
    }

    // ---------------------------------------------------------------- Render de cada paso
    const renderDatos = (f: FormularioMantenimiento) => {
        // R5: sin fecha elegida no se marca ninguna opcion
        const sinFecha = !f.fecha
        const fecha = sinFecha ? hoy : new Date(`${f.fecha}T00:00:00`)
        const dias = diferenciaDias(fecha, hoy)
        const opcion = sinFecha ? null : dias === 0 ? 'HOY' : dias === 1 && !verOtraFecha ? 'AYER' : 'OTRA'
        const chip = (clave: string, titulo: string, sub: string, onPress: () => void) => (
            <Pressable
                key={clave}
                onPress={onPress}
                style={[est.tarjeta, { flex: 1, marginHorizontal: 3, alignItems: 'center', paddingVertical: 10, minHeight: 56 },
                opcion === clave && { borderColor: C.primario, borderWidth: 2, backgroundColor: C.infoFondo }]}
            >
                <Text style={est.titulo}>{titulo}</Text>
                <Text style={est.terciario}>{sub}</Text>
            </Pressable>
        )
        return (
            <>
                <Text style={est.etiquetaCampo}>Fecha de la factura</Text>
                {sinFecha && <Text style={[est.terciario, { marginTop: -2, marginBottom: 6 }]}>Toque la fecha que dice la factura del taller.</Text>}
                <View style={{ flexDirection: 'row', marginHorizontal: -3 }}>
                    {chip('HOY', 'Hoy', formatoFecha(hoy).substring(0, 5), () => { setVerOtraFecha(false); cambiar({ fecha: fechaISO(hoy) }) })}
                    {chip('AYER', 'Ayer', formatoFecha(sumarDias(hoy, -1)).substring(0, 5), () => { setVerOtraFecha(false); cambiar({ fecha: fechaISO(sumarDias(hoy, -1)) }) })}
                    {chip('OTRA', 'Otra', opcion === 'OTRA' ? formatoFecha(fecha) : 'elegir', () => { setVerOtraFecha(true); if (sinFecha || dias < 2) cambiar({ fecha: fechaISO(sumarDias(hoy, -2)) }) })}
                </View>
                {opcion === 'OTRA' &&
                    <View style={[est.tarjeta, est.fila]}>
                        <Pressable hitSlop={8} disabled={dias >= MAX_DIAS_ATRAS_MANTENIMIENTO}
                            onPress={() => cambiar({ fecha: fechaISO(sumarDias(fecha, -1)) })}
                            style={[est.boton, est.botonSecundario, { flex: 0, width: 64 }, dias >= MAX_DIAS_ATRAS_MANTENIMIENTO && est.botonDeshabilitado]}>
                            <Icon name='minus' size={16} color={C.texto} />
                        </Pressable>
                        <View style={{ alignItems: 'center' }}>
                            <Text style={[est.titulo, { fontSize: 20 }]}>{formatoFecha(fecha)}</Text>
                            <Text style={est.terciario}>hace {dias} días · máx. {MAX_DIAS_ATRAS_MANTENIMIENTO}</Text>
                        </View>
                        <Pressable hitSlop={8} disabled={dias <= 0}
                            onPress={() => cambiar({ fecha: fechaISO(sumarDias(fecha, 1)) })}
                            style={[est.boton, est.botonSecundario, { flex: 0, width: 64 }, dias <= 0 && est.botonDeshabilitado]}>
                            <Icon name='plus' size={16} color={C.texto} />
                        </Pressable>
                    </View>
                }

                <Text style={est.etiquetaCampo}>Km del camión en el taller</Text>
                <Text style={[est.terciario, { marginTop: -2, marginBottom: 6 }]}>Km que marcaba el camión en el taller (factura)</Text>
                <Pressable style={[est.input, est.fila, { minHeight: 56 }]} onPress={() => setModalKm(f.km ? String(f.km) : '')}>
                    <Text style={[est.titulo, { fontSize: 20 }]}>{f.km ? formatoKm(f.km) : 'Escribir km'}</Text>
                    <Text style={est.terciario}>tocar para cambiar</Text>
                </Pressable>
                {f.km !== null && f.km < kmActual &&
                    <Text style={[est.terciario, { marginTop: 4, color: C.alerta }]}>Menor que la última lectura ({formatoKm(kmActual)}): solo vale para un servicio de días anteriores.</Text>
                }

                <Text style={est.etiquetaCampo}>Taller</Text>
                {talleres.length === 0 ?
                    <Aviso aviso={{ tipo: 'error', texto: 'No hay talleres activos. Pida al administrador de flota que lo configure en wms-web.' }} />
                    : talleres.length === 1 ?
                        <View style={[est.tarjeta, est.fila, { marginTop: 0 }]}>
                            <View style={{ flex: 1 }}>
                                <Text style={est.titulo}>{talleres[0].nombre}</Text>
                                <Text style={est.terciario}>Único taller activo</Text>
                            </View>
                            <Icon name='check-circle' size={20} color={C.ok} solid />
                        </View>
                        : talleres.map(t => (
                            <Pressable key={t.id} onPress={() => cambiar({ tallerId: t.id })}
                                style={[est.tarjeta, est.fila, { minHeight: 56, paddingVertical: 10 }, f.tallerId === t.id && { borderColor: C.primario, borderWidth: 2 }]}>
                                <View style={{ flex: 1 }}>
                                    <Text style={est.titulo}>{t.nombre}</Text>
                                    {t.direccion ? <Text style={est.terciario}>{t.direccion}</Text> : null}
                                </View>
                                <Icon name={f.tallerId === t.id ? 'dot-circle' : 'circle'} size={20} color={f.tallerId === t.id ? C.primario : C.gris} />
                            </Pressable>
                        ))
                }
            </>
        )
    }

    const tilesServicio = (): TileServicio[] => {
        const enPlan = planes.map(p => ({ id: p.tipoServicioId, nombre: p.tipoServicio, plan: p }))
        const resto = [...tipos]
            .filter(t => !enPlan.some(p => p.id === t.id))
            .sort((a, b) => (a.orden ?? 999) - (b.orden ?? 999) || a.nombre.localeCompare(b.nombre))
            .map(t => ({ id: t.id, nombre: t.nombre, plan: null }))
        return [...enPlan, ...resto]
    }

    const renderServicios = (f: FormularioMantenimiento) => {
        const tiles = tilesServicio()
        const otros = tiles.filter(t => f.servicios.includes(t.id) && /^otro/i.test(t.nombre))
        return (
            <>
                <View style={[est.fila, { marginTop: 12 }]}>
                    <Text style={est.secundario}>Toque todos los que se hicieron</Text>
                    <Chip texto={`${f.servicios.length} ${f.servicios.length === 1 ? 'elegido' : 'elegidos'}`} color={C.info} fondo={C.infoFondo} />
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4, marginTop: 6 }}>
                    {tiles.map(t => {
                        const sel = f.servicios.includes(t.id)
                        const s = t.plan ? SEMAFORO[estadoServicio(t.plan)] : null
                        return (
                            <View key={t.id} style={{ width: '50%', padding: 4 }}>
                                <Pressable
                                    onPress={() => cambiar({ servicios: sel ? f.servicios.filter(x => x !== t.id) : [...f.servicios, t.id] })}
                                    style={[est.tarjeta, { marginTop: 0, minHeight: 76, padding: 10 }, sel && { borderColor: C.primario, borderWidth: 2, backgroundColor: C.infoFondo }]}
                                >
                                    <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
                                        <Icon name={sel ? 'check-square' : 'square'} size={20} color={sel ? C.primario : C.gris} solid={sel} />
                                        <Text style={[est.titulo, { flex: 1, marginLeft: 8, fontSize: 14 }]}>{t.nombre}</Text>
                                    </View>
                                    {s && <View style={{ marginTop: 6, alignSelf: 'flex-start' }}><Etiqueta texto={s.texto} color={s.color} fondo={s.fondo} /></View>}
                                </Pressable>
                            </View>
                        )
                    })}
                </View>
                {otros.map(t => (
                    <View key={t.id}>
                        <Text style={est.etiquetaCampo}>{t.nombre}: ¿qué se hizo?</Text>
                        <TextInput
                            style={est.input}
                            maxLength={200}
                            placeholder='Describa el servicio'
                            placeholderTextColor={C.texto2}
                            value={f.observacionServicio[t.id] ?? ''}
                            onChangeText={v => cambiar({ observacionServicio: { ...f.observacionServicio, [t.id]: v } })}
                        />
                    </View>
                ))}
                <Text style={[est.terciario, { marginTop: 10 }]}>Los servicios del plan reinician su contador al guardar.</Text>
            </>
        )
    }

    const renderFallas = (f: FormularioMantenimiento) => (
        <>
            <View style={[est.fila, { marginTop: 12 }]}>
                <Text style={est.secundario}>¿Cuáles quedaron resueltas?</Text>
                <Chip texto={`${f.fallasResueltasIds.length} de ${fallas.length}`} color={C.info} fondo={C.infoFondo} />
            </View>
            {fallas.map(fa => {
                const sel = f.fallasResueltasIds.includes(fa.id)
                const t = filaFallaDto(fa)
                const g = colorGravedad(fa.gravedad)
                return (
                    <Pressable
                        key={fa.id}
                        onPress={() => cambiar({ fallasResueltasIds: sel ? f.fallasResueltasIds.filter(x => x !== fa.id) : [...f.fallasResueltasIds, fa.id] })}
                        style={[est.tarjeta, { flexDirection: 'row', alignItems: 'center', minHeight: 76, borderLeftWidth: 4, borderLeftColor: g.color }, sel && { borderColor: C.primario, borderWidth: 2, borderLeftWidth: 4 }]}
                    >
                        <View style={{ flex: 1 }}>
                            <Text style={est.titulo}>{t.titulo}</Text>
                            <Text style={est.terciario}>{t.detalle}</Text>
                            <View style={{ marginTop: 4, alignSelf: 'flex-start' }}>
                                <Etiqueta texto={fa.gravedad === 'NO_CIRCULAR' ? 'NO DEBE CIRCULAR' : 'PUEDE CIRCULAR'} color={g.color} fondo={g.fondo} />
                            </View>
                        </View>
                        <Icon name={sel ? 'check-square' : 'square'} size={26} color={sel ? C.primario : C.gris} solid={sel} />
                    </Pressable>
                )
            })}
            <Aviso aviso={{ tipo: 'info', texto: 'Las que no marque siguen abiertas. Al resolver la falla crítica, el camión deja de estar NO APTO.' }} />
        </>
    )

    const renderPiezas = (f: FormularioMantenimiento) => (
        <>
            {f.piezas.length === 0 &&
                <Text style={[est.secundario, { marginTop: 14 }]}>No agregó piezas. Si solo fue mano de obra, toque Siguiente.</Text>
            }
            {f.piezas.map((p, i) => (
                <Pressable key={i} style={[est.tarjeta, est.fila, { paddingVertical: 10 }]}
                    onPress={() => setModalPieza({ indice: i, pieza: { ...p }, costoTexto: p.costoUnitario === null ? '' : String(p.costoUnitario) })}>
                    <View style={{ flex: 1 }}>
                        <Text style={est.titulo}>{p.descripcion}</Text>
                        <Text style={est.terciario}>N.º {p.numeroParte || '—'} · {p.cantidad} x {formatoMoneda(p.costoUnitario ?? 0)}</Text>
                    </View>
                    <Text style={[est.titulo, { marginHorizontal: 8 }]}>{formatoMoneda((p.costoUnitario ?? 0) * p.cantidad)}</Text>
                    <Text style={{ color: C.acento, fontWeight: '700' }}>Editar</Text>
                </Pressable>
            ))}
            <Pressable
                style={({ pressed }) => [est.tarjeta, { alignItems: 'center', borderStyle: 'dashed', borderColor: C.acento, minHeight: 56, justifyContent: 'center' }, pressed && est.presionado]}
                onPress={() => setModalPieza({ indice: null, pieza: { ...PIEZA_VACIA }, costoTexto: '' })}
            >
                <Text style={{ color: C.acento, fontWeight: '800', fontSize: 15 }}>+ Agregar pieza</Text>
            </Pressable>
            {f.piezas.length > 0 &&
                <View style={[est.fila, { marginTop: 10 }]}>
                    <Text style={est.secundario}>{f.piezas.length} {f.piezas.length === 1 ? 'pieza' : 'piezas'}</Text>
                    <Text style={est.titulo}>{formatoMoneda(sumaPiezas(f.piezas))}</Text>
                </View>
            }
        </>
    )

    const renderFoto = (f: FormularioMantenimiento) => (
        <>
            <View style={[est.fila, { marginTop: 12 }]}>
                <Text style={est.secundario}>Comprobante del taller</Text>
                <Chip texto={`${f.fotos.length} de ${MAX_FOTOS_MANTENIMIENTO} fotos`} color={f.fotos.length > 0 ? C.ok : C.texto2} fondo={f.fotos.length > 0 ? C.okFondo : C.pista} />
            </View>
            {f.fotos.length === 0 &&
                <Aviso aviso={{ tipo: 'info', texto: 'Tome foto de la factura u orden del taller. Si no la tiene a mano, toque Siguiente: quedará pendiente y podrá agregarla después desde la ficha del camión.' }} />
            }
            <CapturaFotos
                fotos={f.fotos}
                onChange={fotos => cambiar({ fotos })}
                max={MAX_FOTOS_MANTENIMIENTO}
                textoBoton='Tomar foto del comprobante'
                textoOtra='Otra página'
                etiqueta={i => `Pág. ${i + 1}`}
                onError={m => { reproducir('error'); setAviso({ tipo: 'error', texto: m }) }}
                deshabilitado={guardando}
            />
            {f.fotos.length === 0 ?
                <>
                    <Text style={est.seccion}>Para que se lea bien</Text>
                    <Text style={est.secundario}>• Ponga la factura sobre una superficie plana.</Text>
                    <Text style={est.secundario}>• Que se vea completa: taller, fecha, n.º y total.</Text>
                    <Text style={est.secundario}>• Si tiene varias páginas, una foto por página (máx. {MAX_FOTOS_MANTENIMIENTO}).</Text>
                </>
                :
                <Text style={[est.terciario, { marginTop: 6 }]}>Toque una foto para verla en grande o repetirla. Cada foto se reduce en el equipo (máx. 1600 px).</Text>
            }
        </>
    )

    const renderCosto = (f: FormularioMantenimiento) => {
        const piezas = sumaPiezas(f.piezas)
        const total = leerDecimal(f.costoTotalTexto)
        const taller = talleres.find(t => t.id === f.tallerId)
        const nombresServicios = tilesServicio().filter(t => f.servicios.includes(t.id)).map(t => t.nombre)
        return (
            <>
                <Text style={est.etiquetaCampo}>Costo total de la factura (L) <Text style={{ fontWeight: '400' }}>(opcional)</Text></Text>
                <TextInput
                    style={[est.input, { fontSize: 20, fontWeight: '700', minHeight: 56 }]}
                    keyboardType='decimal-pad'
                    placeholder='0.00'
                    placeholderTextColor={C.texto2}
                    value={f.costoTotalTexto}
                    onChangeText={v => cambiar({ costoTotalTexto: v })}
                />
                {piezas > 0 && total !== null && total > piezas &&
                    <Text style={[est.terciario, { marginTop: 4 }]}>piezas {formatoMoneda(piezas)} + {formatoMoneda(total - piezas)}</Text>
                }
                {piezas > 0 && total !== null && total < piezas &&
                    <Aviso aviso={{ tipo: 'alerta', texto: `El total es menor que la suma de piezas (${formatoMoneda(piezas)}). Revíselo; puede guardar igual.` }} />
                }

                <Text style={est.etiquetaCampo}>N.º de factura <Text style={{ fontWeight: '400' }}>(escanee o escriba)</Text></Text>
                <TextInput
                    style={est.input}
                    maxLength={50}
                    autoCapitalize='characters'
                    placeholder='000-001-01-00000000'
                    placeholderTextColor={C.texto2}
                    value={f.numeroFactura}
                    onChangeText={v => cambiar({ numeroFactura: v })}
                />

                <Text style={est.etiquetaCampo}>Observaciones <Text style={{ fontWeight: '400' }}>(opcional)</Text></Text>
                <TextInput
                    style={[est.input, est.inputMultilinea]}
                    multiline
                    maxLength={500}
                    placeholder='Ej. recomendaron cambiar pastillas'
                    placeholderTextColor={C.texto2}
                    value={f.observaciones}
                    onChangeText={v => cambiar({ observaciones: v })}
                />

                <View style={est.tarjeta}>
                    <Text style={est.terciario}>{fallaRed ? 'RESUMEN (sin guardar)' : 'RESUMEN'}</Text>
                    <Text style={[est.secundario, { color: C.texto }]}>{formatoFecha(new Date(`${f.fecha}T00:00:00`))} · {formatoKm(f.km)} · {taller?.nombre ?? '-'}</Text>
                    <Text style={[est.secundario, { color: C.texto }]}>
                        {[nombresServicios.join(', '),
                        `${f.piezas.length} ${f.piezas.length === 1 ? 'pieza' : 'piezas'}`,
                        total !== null ? formatoMoneda(total) : null,
                        f.fallasResueltasIds.length > 0 ? `${f.fallasResueltasIds.length} ${f.fallasResueltasIds.length === 1 ? 'falla resuelta' : 'fallas resueltas'}` : null
                        ].filter(Boolean).join(' · ')}
                    </Text>
                    {f.fotos.length > 0 ?
                        <Text style={[est.secundario, { color: C.ok, fontWeight: '700' }]}>
                            ✓ {f.fotos.length} {f.fotos.length === 1 ? 'foto' : 'fotos'} de comprobante{fallaRed ? ' (siguen en el equipo)' : ''}
                        </Text>
                        :
                        <Text style={[est.secundario, { color: C.alerta, fontWeight: '700' }]}>
                            Sin foto de comprobante: quedará pendiente
                        </Text>
                    }
                </View>
                {fallaRed &&
                    <Aviso aviso={{ tipo: 'info', texto: 'Si cierra la app, al volver a este camión se le ofrecerá continuar el borrador.' }} />
                }
            </>
        )
    }

    // ---------------------------------------------------------------- Hoja de pieza
    const guardarPieza = () => {
        if (!modalPieza || !form) return
        const costo = modalPieza.costoTexto.trim() === '' ? null : leerDecimal(modalPieza.costoTexto)
        if (modalPieza.costoTexto.trim() !== '' && costo === null) {
            setAviso({ tipo: 'error', texto: 'El costo unitario no es un número válido.' })
            return
        }
        const pieza: PiezaFormulario = { ...modalPieza.pieza, descripcion: modalPieza.pieza.descripcion.trim(), costoUnitario: costo }
        const error = validarPieza(pieza)
        if (error) {
            reproducir('error')
            setAviso({ tipo: 'error', texto: error })
            return
        }
        const piezas = modalPieza.indice === null ? [...form.piezas, pieza] : form.piezas.map((p, i) => i === modalPieza.indice ? pieza : p)
        cambiar({ piezas })
        setModalPieza(null)
    }

    // ---------------------------------------------------------------- Render
    const titulo = camion ? `${camion.placa} · ${camion.codigoInterno}` : ''
    const ultimo = pasoIdx === pasos.length - 1

    if (cargando || !form) {
        return (
            <View style={est.pantalla}>
                <Header texto1='' texto2='Mantenimiento' texto3={titulo} />
                <View style={est.contenido}>
                    {cargando ? <ActivityIndicator style={{ marginTop: 40 }} size='large' color={C.acento} />
                        : <Aviso aviso={{ tipo: 'error', texto: errorCarga ?? 'No se pudo cargar el formulario.' }} />}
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

    const avisoModal = aviso && aviso.tipo === 'error' && (modalPieza !== null || modalKm !== null) ? aviso : null
    const kmModal = modalKm !== null ? parseInt(modalKm || '0', 10) : 0

    return (
        <View style={est.pantalla}>
            <Header texto1='' texto2='Mantenimiento' texto3={titulo} />
            <View style={est.contenido}>
                <BarraPasos etiquetas={etiquetasPasos(pasos)} actual={pasoIdx} />
                <ScrollView contentContainerStyle={est.scroll} keyboardShouldPersistTaps='handled'>
                    {!avisoModal && <Aviso aviso={aviso} />}
                    {paso === 'DATOS' && renderDatos(form)}
                    {paso === 'SERVICIOS' && renderServicios(form)}
                    {paso === 'FALLAS' && renderFallas(form)}
                    {paso === 'PIEZAS' && renderPiezas(form)}
                    {paso === 'FOTO' && renderFoto(form)}
                    {paso === 'COSTO' && renderCosto(form)}
                </ScrollView>
            </View>

            <View style={est.barraAcciones}>
                <Pressable style={[est.boton, est.botonSecundario, est.botonAngosto]} onPress={atras} disabled={guardando}>
                    <Text style={est.botonSecundarioTexto}>{pasoIdx === 0 ? 'Cancelar' : 'Atrás'}</Text>
                </Pressable>
                {!ultimo ?
                    <Pressable style={[est.boton, est.botonPrimario]} onPress={siguiente}>
                        <Text style={est.botonPrimarioTexto}>Siguiente</Text>
                    </Pressable>
                    :
                    <Pressable
                        style={[est.boton, fallaRed ? est.botonPrimario : est.botonOk, guardando && est.botonDeshabilitado]}
                        disabled={guardando}
                        onPress={() => guardar(false)}
                    >
                        {guardando && <ActivityIndicator color='#FFFFFF' style={{ marginRight: 8 }} />}
                        <Text style={est.botonPrimarioTexto}>
                            {guardando
                                ? (form.fotos.length > 0 ? `Guardando... (subiendo ${form.fotos.length} ${form.fotos.length === 1 ? 'foto' : 'fotos'})` : 'Guardando...')
                                : fallaRed ? 'Reintentar' : 'Guardar'}
                        </Text>
                    </Pressable>
                }
            </View>

            {/* Km con el teclado propio */}
            <Modal visible={modalKm !== null} transparent animationType='slide' onRequestClose={() => setModalKm(null)}>
                <View style={[est.modalFondo, { justifyContent: 'flex-end', padding: 0 }]}>
                    <View style={[est.modal, { maxWidth: 520, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }]}>
                        <Text style={est.modalTitulo}>Km del camión en el taller</Text>
                        <Text style={est.terciario}>Última lectura {formatoKm(kmActual)}</Text>
                        <DisplayKm texto={modalKm ?? ''} />
                        <TecladoNumerico chico onTecla={t => setModalKm(k => teclearKm(k ?? '', t))} />
                        <View style={{ flexDirection: 'row', marginTop: 10 }}>
                            <Pressable style={[est.boton, est.botonSecundario, est.botonAngosto, { marginLeft: 0 }]} onPress={() => setModalKm(null)}>
                                <Text style={est.botonSecundarioTexto}>Cancelar</Text>
                            </Pressable>
                            <Pressable
                                style={[est.boton, est.botonPrimario, { marginRight: 0 }, !(kmModal > 0) && est.botonDeshabilitado]}
                                disabled={!(kmModal > 0)}
                                onPress={() => { cambiar({ km: parseInt(soloDigitos(modalKm ?? ''), 10) }); setModalKm(null) }}
                            >
                                <Text style={est.botonPrimarioTexto}>Aceptar</Text>
                            </Pressable>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Hoja inferior: agregar / editar pieza */}
            <Modal visible={modalPieza !== null} transparent animationType='slide' onRequestClose={() => setModalPieza(null)}>
                <View style={[est.modalFondo, { justifyContent: 'flex-end', padding: 0 }]}>
                    <ScrollView style={{ width: '100%', maxHeight: '90%' }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end' }} keyboardShouldPersistTaps='handled'>
                        {modalPieza &&
                            <View style={[est.modal, { maxWidth: 520, alignSelf: 'center', borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }]}>
                                <Text style={est.modalTitulo}>{modalPieza.indice === null ? 'Agregar pieza' : 'Editar pieza'}</Text>
                                <Aviso aviso={avisoModal} />
                                <Text style={est.etiquetaCampo}>Descripción</Text>
                                <TextInput
                                    style={est.input}
                                    maxLength={200}
                                    placeholder='Ej. Filtro de aceite'
                                    placeholderTextColor={C.texto2}
                                    value={modalPieza.pieza.descripcion}
                                    onChangeText={v => setModalPieza(m => m ? { ...m, pieza: { ...m.pieza, descripcion: v } } : m)}
                                />
                                <Text style={est.etiquetaCampo}>N.º de parte <Text style={{ fontWeight: '400' }}>(opcional · escanee o escriba)</Text></Text>
                                <TextInput
                                    style={est.input}
                                    maxLength={50}
                                    autoCapitalize='characters'
                                    placeholder='Ej. LF3000'
                                    placeholderTextColor={C.texto2}
                                    value={modalPieza.pieza.numeroParte}
                                    onChangeText={v => setModalPieza(m => m ? { ...m, pieza: { ...m.pieza, numeroParte: v } } : m)}
                                />
                                <View style={{ flexDirection: 'row', marginHorizontal: -4 }}>
                                    <View style={{ flex: 1, paddingHorizontal: 4 }}>
                                        <Text style={est.etiquetaCampo}>Cantidad</Text>
                                        <View style={[est.fila, est.input, { paddingHorizontal: 0, minHeight: 52 }]}>
                                            <Pressable hitSlop={6} style={{ width: 52, height: 52, alignItems: 'center', justifyContent: 'center' }}
                                                onPress={() => setModalPieza(m => m ? { ...m, pieza: { ...m.pieza, cantidad: Math.max(1, m.pieza.cantidad - 1) } } : m)}>
                                                <Icon name='minus' size={16} color={C.texto} />
                                            </Pressable>
                                            <Text style={[est.titulo, { fontSize: 20 }]}>{modalPieza.pieza.cantidad}</Text>
                                            <Pressable hitSlop={6} style={{ width: 52, height: 52, alignItems: 'center', justifyContent: 'center' }}
                                                onPress={() => setModalPieza(m => m ? { ...m, pieza: { ...m.pieza, cantidad: m.pieza.cantidad + 1 } } : m)}>
                                                <Icon name='plus' size={16} color={C.texto} />
                                            </Pressable>
                                        </View>
                                    </View>
                                    <View style={{ flex: 1, paddingHorizontal: 4 }}>
                                        <Text style={est.etiquetaCampo}>Costo unitario (L)</Text>
                                        <TextInput
                                            style={[est.input, { minHeight: 52 }]}
                                            keyboardType='decimal-pad'
                                            placeholder='0.00'
                                            placeholderTextColor={C.texto2}
                                            value={modalPieza.costoTexto}
                                            onChangeText={v => setModalPieza(m => m ? { ...m, costoTexto: v } : m)}
                                        />
                                    </View>
                                </View>
                                <View style={{ flexDirection: 'row', marginTop: 14 }}>
                                    <Pressable style={[est.boton, est.botonSecundario, est.botonAngosto, { marginLeft: 0 }]} onPress={() => { setModalPieza(null); setAviso(null) }}>
                                        <Text style={est.botonSecundarioTexto}>Cancelar</Text>
                                    </Pressable>
                                    <Pressable style={[est.boton, est.botonPrimario, { marginRight: 0 }]} onPress={guardarPieza}>
                                        <Text style={est.botonPrimarioTexto}>{modalPieza.indice === null ? 'Agregar' : 'Guardar'}</Text>
                                    </Pressable>
                                </View>
                                {modalPieza.indice !== null &&
                                    <Pressable style={[est.botonModal, { marginTop: 6 }]} onPress={() => setQuitarPieza(true)}>
                                        <Text style={[est.botonSecundarioTexto, { color: C.error }]}>Quitar pieza</Text>
                                    </Pressable>
                                }
                            </View>
                        }
                    </ScrollView>
                </View>
                <ModalConfirmar
                    visible={quitarPieza}
                    titulo='¿Quitar la pieza?'
                    texto={modalPieza?.pieza.descripcion ?? ''}
                    onCerrar={() => setQuitarPieza(false)}
                    botones={[
                        {
                            texto: 'Quitar pieza', tipo: 'peligro', onPress: () => {
                                const indice = modalPieza?.indice
                                setQuitarPieza(false)
                                setModalPieza(null)
                                if (indice !== null && indice !== undefined) cambiar({ piezas: form.piezas.filter((_, i) => i !== indice) })
                            }
                        },
                        { texto: 'Cancelar', tipo: 'secundario', onPress: () => setQuitarPieza(false) },
                    ]}
                />
            </Modal>

            <ModalConfirmar
                visible={confirmarSalto !== null}
                titulo='Revise el km'
                texto={confirmarSalto ?? ''}
                onCerrar={() => setConfirmarSalto(null)}
                botones={[
                    { texto: 'Corregir', tipo: 'primario', onPress: () => { setConfirmarSalto(null); setPasoIdx(0) } },
                    { texto: 'Sí, es correcto', tipo: 'secundario', onPress: () => { setConfirmarSalto(null); guardar(true, true) } },
                ]}
            />

            {/* §8: guardar sin foto del comprobante */}
            <ModalConfirmar
                visible={confirmarSinFoto}
                titulo='Sin foto del comprobante'
                texto={MENSAJE_SIN_COMPROBANTE}
                onCerrar={() => setConfirmarSinFoto(false)}
                botones={[
                    { texto: 'Guardar sin foto', tipo: 'primario', onPress: () => { setConfirmarSinFoto(false); guardar(false, true) } },
                    { texto: 'Tomar foto ahora', tipo: 'secundario', onPress: () => { setConfirmarSinFoto(false); setAviso(null); setPasoIdx(pasos.indexOf('FOTO')) } },
                ]}
            />

            <ModalConfirmar
                visible={salida !== null}
                titulo='¿Salir sin guardar?'
                texto={`Tiene un mantenimiento a medias (${[
                    `${form.servicios.length} ${form.servicios.length === 1 ? 'servicio' : 'servicios'}`,
                    form.fallasResueltasIds.length > 0 ? `${form.fallasResueltasIds.length} ${form.fallasResueltasIds.length === 1 ? 'falla resuelta' : 'fallas resueltas'}` : null,
                    `${form.piezas.length} ${form.piezas.length === 1 ? 'pieza' : 'piezas'}`,
                    form.fotos.length > 0 ? `${form.fotos.length} ${form.fotos.length === 1 ? 'foto' : 'fotos'}` : null
                ].filter(Boolean).join(', ')}). Se guardará como borrador en este equipo.`}
                onCerrar={() => setSalida(null)}
                botones={[
                    { texto: 'Seguir llenando', tipo: 'primario', onPress: () => setSalida(null) },
                    { texto: 'Salir y guardar borrador', tipo: 'secundario', onPress: () => salir(true) },
                    { texto: 'Descartar y salir', tipo: 'texto', onPress: () => salir(false) },
                ]}
            />
        </View>
    )
}
