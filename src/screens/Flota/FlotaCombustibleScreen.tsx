// Flota · Cargar combustible (mockup 31-34; PLAN §9 A1-A3, C24, C27c, C28).
// 4 pasos: Km (fecha de la factura + km del tablero) → Carga (galones y total, precio en vivo) → Detalle (gasolinera,
// tanque lleno, forma de pago) → Factura (foto opcional 0..2: sin foto queda "pendiente de comprobante").
// Registro en bodega (PDA solo con WiFi): fecha y km sin valor por defecto, borrador local y mensaje de red (§8 R6),
// envio multipart (C25) y reintento con la misma claveCliente. Las anomalias no se muestran al motorista (C24).
import { StackScreenProps } from '@react-navigation/stack'
import React, { FC, useContext, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import Icon from 'react-native-vector-icons/FontAwesome5'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { RootStackParams } from '../../navigation/navigation'
import Header from '../../components/Header'
import { WMSContext } from '../../context/WMSContext'
import { flotaEstadoCamion, flotaGasolinerasSugeridas, flotaRegistrarCargaCombustible } from '../../api/WMSApiFlota'
import { FlotaCamionDto, FormaPago } from '../../interfaces/Flota/FlotaInterface'
import {
    ETIQUETAS_PASOS_COMBUSTIBLE, FORMAS_PAGO, FormularioCombustible, MAX_DIAS_ATRAS_COMBUSTIBLE, MAX_FOTOS_COMBUSTIBLE,
    MAX_GASOLINERA, MENSAJE_SIN_FACTURA, MENSAJE_SIN_WIFI, PASOS_COMBUSTIBLE,
    armarRequestCombustible, avisoGalonesTanque, banderaConfirmacion, claveBorradorCombustible, claveFormaPago, diferenciaDias,
    fechaISO, filtrarSugerencias, formatoDecimal, formatoDiaMes, formatoFecha, formatoKm, formatoMiles, formatoMoneda,
    formularioCombustibleInicial, generarClaveCliente, hayDatosCombustible, interpretarError, normalizarSugerencias, numeroDeTexto,
    pasoPorCodigoCombustible, precioPorGalon, primerPasoCombustibleInvalido, requiereConfirmar, soloDigitos, sumarDias,
    teclearDecimal, teclearKm, textoFormaPago, textoPrecioFueraDeRango, validarPasoCombustible, PRECIO_GALON_MAX, PRECIO_GALON_MIN
} from './flotaLogica'
import { Aviso, AvisoFlota, BarraPasos, C, Chip, ModalConfirmar, est, reproducir } from './componentes/FlotaComun'
import { CapturaFotos } from './componentes/CapturaFotos'
import { DisplayKm, TecladoNumerico } from './componentes/TecladoNumerico'

type props = StackScreenProps<RootStackParams, 'FlotaCombustibleScreen'>

interface Borrador {
    guardado: string
    claveCliente: string
    pasoIdx: number
    form: FormularioCombustible
    aceptoGalones: boolean
}

type CampoCarga = 'GALONES' | 'TOTAL'

const ESPERA_SUGERENCIAS_MS = 350

export const FlotaCombustibleScreen: FC<props> = ({ navigation, route }) => {
    const { WMSState } = useContext(WMSContext)
    const camionId = route.params.camionId

    const [camion, setCamion] = useState<FlotaCamionDto | null>(null)
    const [cargando, setCargando] = useState<boolean>(true)
    const [errorCarga, setErrorCarga] = useState<string | null>(null)

    const [form, setForm] = useState<FormularioCombustible | null>(null)
    const [pasoIdx, setPasoIdx] = useState<number>(0)
    const [aviso, setAviso] = useState<AvisoFlota | null>(null)
    const [borradorDe, setBorradorDe] = useState<string | null>(null)   // fecha del borrador recuperado
    const [guardando, setGuardando] = useState<boolean>(false)
    const [fallaRed, setFallaRed] = useState<boolean>(false)
    const [verOtraFecha, setVerOtraFecha] = useState<boolean>(false)
    const [campo, setCampo] = useState<CampoCarga>('GALONES')
    const [sugerencias, setSugerencias] = useState<string[]>([])

    const [confirmarGalones, setConfirmarGalones] = useState<{ texto: string, alGuardar: boolean } | null>(null)
    const [confirmarSinFoto, setConfirmarSinFoto] = useState<boolean>(false)
    const [salida, setSalida] = useState<any>(null)   // accion de navegacion pendiente (beforeRemove)

    const claveCliente = useRef<string>(generarClaveCliente())
    const aceptoGalones = useRef<boolean>(false)     // ya confirmo "galones > tanque" (no se vuelve a preguntar)
    const terminado = useRef<boolean>(false)
    const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null)

    const kmActual = camion?.kmActual ?? 0
    const paso = PASOS_COMBUSTIBLE[pasoIdx]
    const hoy = new Date()

    const buscarSugerencias = async (texto: string) => {
        try {
            const resp = await flotaGasolinerasSugeridas(WMSState.usuario, texto)
            const lista = normalizarSugerencias(resp.data.datos)
            // Sin texto se guarda la lista base; con texto se combina con la base ya traida
            setSugerencias(prev => texto ? normalizarSugerencias([...lista, ...prev]) : lista)
        } catch { /* sin sugerencias: se escribe a mano */ }
    }

    const cargar = async () => {
        setCargando(true)
        setErrorCarga(null)
        try {
            const rEstado = await flotaEstadoCamion(camionId)
            setCamion(rEstado.data.datos.camion)

            let formaPago: FormaPago | null = null
            try {
                const fp = await AsyncStorage.getItem(claveFormaPago(WMSState.usuario))
                if (fp === 'EFECTIVO' || fp === 'TARJETA_EMPRESA' || fp === 'VALE') formaPago = fp
            } catch { }

            let inicial = formularioCombustibleInicial(formaPago)
            let pasoInicial = 0
            try {
                const json = await AsyncStorage.getItem(claveBorradorCombustible(WMSState.usuario, camionId))
                if (json) {
                    const b: Borrador = JSON.parse(json)
                    inicial = { ...inicial, ...b.form }
                    claveCliente.current = b.claveCliente || claveCliente.current
                    aceptoGalones.current = !!b.aceptoGalones
                    pasoInicial = Math.min(Math.max(b.pasoIdx ?? 0, 0), PASOS_COMBUSTIBLE.length - 1)
                    setBorradorDe(b.guardado ?? new Date().toISOString())
                }
            } catch { /* borrador ilegible: se empieza de nuevo */ }
            setForm(inicial)
            setPasoIdx(pasoInicial)
            buscarSugerencias('')
        } catch (err) {
            const e = interpretarError(err)
            setErrorCarga(e.tipo === 'red' ? 'Sin conexión con el servidor. Acérquese a una zona con WiFi y toque Reintentar.' : e.mensaje)
        }
        setCargando(false)
    }

    useEffect(() => {
        cargar()
        return () => { if (temporizador.current) clearTimeout(temporizador.current) }
    }, [camionId])

    // Salir con datos: "Seguir llenando" / "Salir y guardar borrador"
    useEffect(() => {
        const quitar = navigation.addListener('beforeRemove', e => {
            if (terminado.current || !hayDatosCombustible(form)) return
            e.preventDefault()
            setSalida(e.data.action)
        })
        return quitar
    }, [navigation, form])

    const guardarBorrador = async () => {
        if (!form) return
        const b: Borrador = { guardado: new Date().toISOString(), claveCliente: claveCliente.current, pasoIdx, form, aceptoGalones: aceptoGalones.current }
        try { await AsyncStorage.setItem(claveBorradorCombustible(WMSState.usuario, camionId), JSON.stringify(b)) } catch { }
    }

    const borrarBorrador = async () => {
        try { await AsyncStorage.removeItem(claveBorradorCombustible(WMSState.usuario, camionId)) } catch { }
    }

    const empezarDeNuevo = async () => {
        await borrarBorrador()
        claveCliente.current = generarClaveCliente()
        aceptoGalones.current = false
        setForm(f => formularioCombustibleInicial(f?.formaPago ?? null))
        setPasoIdx(0)
        setBorradorDe(null)
        setVerOtraFecha(false)
        setFallaRed(false)
        setAviso(null)
    }

    const salir = async (conBorrador: boolean) => {
        const accion = salida
        setSalida(null)
        if (conBorrador) await guardarBorrador()
        else await borrarBorrador()
        terminado.current = true
        if (accion) navigation.dispatch(accion)
    }

    const cambiar = (cambios: Partial<FormularioCombustible>) => {
        setForm(f => f ? { ...f, ...cambios } : f)
        setAviso(null)
    }

    const cambiarGasolinera = (texto: string) => {
        cambiar({ gasolinera: texto })
        if (temporizador.current) clearTimeout(temporizador.current)
        temporizador.current = setTimeout(() => buscarSugerencias(texto.trim()), ESPERA_SUGERENCIAS_MS)
    }

    // Galones (3 decimales, como la factura) o total (2 decimales) con el mismo teclado
    const teclaCarga = (t: string) => {
        setForm(f => {
            if (!f) return f
            return campo === 'GALONES'
                ? { ...f, galonesTexto: teclearDecimal(f.galonesTexto, t, 3, 3) }
                : { ...f, totalTexto: teclearDecimal(f.totalTexto, t, 2, 5) }
        })
        setAviso(null)
        // Si cambian los galones se vuelve a preguntar por el tanque
        if (campo === 'GALONES') aceptoGalones.current = false
    }

    // ---------------------------------------------------------------- Navegacion entre pasos
    const avanzar = () => {
        setAviso(null)
        setPasoIdx(i => Math.min(i + 1, PASOS_COMBUSTIBLE.length - 1))
    }

    const siguiente = () => {
        if (!form) return
        // Al terminar galones el foco pasa al total
        if (paso === 'CARGA' && campo === 'GALONES' && form.totalTexto === '' && (numeroDeTexto(form.galonesTexto) ?? 0) > 0) {
            setCampo('TOTAL')
            return
        }
        const error = validarPasoCombustible(paso, form, kmActual)
        if (error) {
            reproducir('error')
            setAviso({ tipo: 'error', texto: error })
            if (paso === 'CARGA') setCampo(numeroDeTexto(form.galonesTexto) ? 'TOTAL' : 'GALONES')
            return
        }
        if (paso === 'CARGA' && !aceptoGalones.current) {
            const textoTanque = avisoGalonesTanque(numeroDeTexto(form.galonesTexto), camion?.capacidadTanqueGal, camion?.placa)
            if (textoTanque) {
                reproducir('repeat')
                setConfirmarGalones({ texto: textoTanque, alGuardar: false })
                return
            }
        }
        avanzar()
    }

    const atras = () => {
        setAviso(null)
        setFallaRed(false)
        if (pasoIdx === 0) navigation.goBack()
        else setPasoIdx(pasoIdx - 1)
    }

    // ---------------------------------------------------------------- Guardar
    // aceptaSinFoto: el motorista ya confirmo guardar sin la foto de la factura (A2)
    const guardar = async (aceptaSinFoto: boolean = false) => {
        if (!form || !camion) return
        const invalido = primerPasoCombustibleInvalido(form, kmActual)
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
        const req = armarRequestCombustible(camionId, form, WMSState.usuario, claveCliente.current, aceptoGalones.current)
        try {
            const resp = await flotaRegistrarCargaCombustible(req, form.fotos)
            const datos = resp.data.datos
            if (requiereConfirmar(datos)) {
                setGuardando(false)
                if (banderaConfirmacion(datos.codigo) === 'confirmarGalones' && !aceptoGalones.current) {
                    reproducir('repeat')
                    setConfirmarGalones({ texto: datos.mensaje ?? resp.data.mensaje ?? '¿Seguro de los galones?', alGuardar: true })
                } else {
                    reproducir('error')
                    setAviso({ tipo: 'error', texto: datos.mensaje ?? resp.data.mensaje })
                }
                return
            }
            terminado.current = true
            await borrarBorrador()
            try { if (form.formaPago) await AsyncStorage.setItem(claveFormaPago(WMSState.usuario), form.formaPago) } catch { }
            navigation.replace('FlotaCombustibleExitoScreen', {
                camionId,
                titulo: `${camion.placa} · ${camion.codigoInterno}`,
                cargaId: datos.id,
                km: req.km,
                kmActual: datos.kmActual ?? null,
                galones: req.galones,
                total: req.total,
                precioGalon: datos.precioGalon ?? precioPorGalon(req.galones, req.total) ?? 0,
                tanqueLleno: req.tanqueLleno,
                rendimiento: datos.rendimiento ?? null,
                unidadOdometro: camion.unidadOdometro === 'MI' ? 'MI' : 'KM',
                fotos: form.fotos.length,
                // Si la API no manda la bandera, se deduce de lo enviado
                sinComprobante: datos.sinComprobante ?? form.fotos.length === 0,
                mensaje: datos.mensaje ?? resp.data.mensaje ?? null
            })
        } catch (err) {
            const e = interpretarError(err)
            reproducir('error')
            if (e.tipo === 'validacion') {
                setAviso({ tipo: 'error', texto: e.mensaje })
                const destino = pasoPorCodigoCombustible(e.codigo)
                if (destino) setPasoIdx(PASOS_COMBUSTIBLE.indexOf(destino))
            } else {
                setFallaRed(true)
                // R6: el borrador (con fotos y la misma claveCliente) se guarda en el equipo antes de avisar
                await guardarBorrador()
                setAviso({
                    tipo: 'error',
                    texto: e.tipo === 'red' ? MENSAJE_SIN_WIFI : `No se pudo guardar: ${e.mensaje} Sus datos siguen aquí. Toque Reintentar.`
                })
            }
        }
        setGuardando(false)
    }

    // ---------------------------------------------------------------- Paso 1: fecha y km
    const renderKm = (f: FormularioCombustible) => {
        const sinFecha = !f.fecha
        const fecha = sinFecha ? hoy : new Date(`${f.fecha}T00:00:00`)
        const dias = diferenciaDias(fecha, hoy)
        const opcion = sinFecha ? null : dias === 0 ? 'HOY' : dias === 1 && !verOtraFecha ? 'AYER' : 'OTRA'
        const chip = (clave: string, titulo: string, sub: string, onPress: () => void) => (
            <Pressable
                key={clave}
                onPress={onPress}
                style={[est.tarjeta, { flex: 1, marginHorizontal: 3, alignItems: 'center', paddingVertical: 8, minHeight: 52 },
                opcion === clave && { borderColor: C.primario, borderWidth: 2, backgroundColor: C.infoFondo }]}
            >
                <Text style={est.titulo}>{titulo}</Text>
                <Text style={est.terciario}>{sub}</Text>
            </Pressable>
        )
        const km = f.kmTexto === '' ? null : parseInt(soloDigitos(f.kmTexto), 10)
        const menor = km !== null && km < kmActual
        const invalidoKm = menor && (sinFecha || dias === 0)
        const mensajeKm = km === null ? '' : menor
            ? (invalidoKm ? `Menor que la última lectura (${formatoKm(kmActual)}).` : `Menor que la última lectura: solo vale si la carga fue antes de ${formatoKm(kmActual)}.`)
            : km === kmActual ? 'Igual que la última lectura' : `+${formatoMiles(km - kmActual)} km desde la última lectura`
        return (
            <>
                <Text style={est.etiquetaCampo}>Fecha de la factura</Text>
                {sinFecha && <Text style={[est.terciario, { marginTop: -2, marginBottom: 6 }]}>Toque la fecha que dice la factura de la gasolinera.</Text>}
                <View style={{ flexDirection: 'row', marginHorizontal: -3 }}>
                    {chip('HOY', 'Hoy', formatoFecha(hoy).substring(0, 5), () => { setVerOtraFecha(false); cambiar({ fecha: fechaISO(hoy) }) })}
                    {chip('AYER', 'Ayer', formatoFecha(sumarDias(hoy, -1)).substring(0, 5), () => { setVerOtraFecha(false); cambiar({ fecha: fechaISO(sumarDias(hoy, -1)) }) })}
                    {chip('OTRA', 'Otra', opcion === 'OTRA' ? formatoFecha(fecha) : 'elegir', () => { setVerOtraFecha(true); if (sinFecha || dias < 2) cambiar({ fecha: fechaISO(sumarDias(hoy, -2)) }) })}
                </View>
                {opcion === 'OTRA' &&
                    <View style={[est.tarjeta, est.fila]}>
                        <Pressable hitSlop={8} disabled={dias >= MAX_DIAS_ATRAS_COMBUSTIBLE}
                            onPress={() => cambiar({ fecha: fechaISO(sumarDias(fecha, -1)) })}
                            style={[est.boton, est.botonSecundario, { flex: 0, width: 64 }, dias >= MAX_DIAS_ATRAS_COMBUSTIBLE && est.botonDeshabilitado]}>
                            <Icon name='minus' size={16} color={C.texto} />
                        </Pressable>
                        <View style={{ alignItems: 'center' }}>
                            <Text style={[est.titulo, { fontSize: 20 }]}>{formatoFecha(fecha)}</Text>
                            <Text style={est.terciario}>hace {dias} días · máx. {MAX_DIAS_ATRAS_COMBUSTIBLE}</Text>
                        </View>
                        <Pressable hitSlop={8} disabled={dias <= 0}
                            onPress={() => cambiar({ fecha: fechaISO(sumarDias(fecha, 1)) })}
                            style={[est.boton, est.botonSecundario, { flex: 0, width: 64 }, dias <= 0 && est.botonDeshabilitado]}>
                            <Icon name='plus' size={16} color={C.texto} />
                        </Pressable>
                    </View>
                }

                <View style={[est.fila, { marginTop: 14 }]}>
                    <Text style={[est.etiquetaCampo, { marginTop: 0, marginBottom: 0 }]}>Km del tablero al cargar</Text>
                    <Text style={est.terciario}>Última {formatoKm(kmActual)}</Text>
                </View>
                <DisplayKm texto={f.kmTexto} invalido={invalidoKm} mensaje={mensajeKm} />
                <TecladoNumerico chico onTecla={t => cambiar({ kmTexto: teclearKm(f.kmTexto, t) })} />
            </>
        )
    }

    // ---------------------------------------------------------------- Paso 2: galones y total
    const renderCarga = (f: FormularioCombustible) => {
        const galones = numeroDeTexto(f.galonesTexto)
        const total = numeroDeTexto(f.totalTexto)
        const precio = precioPorGalon(galones, total)
        const fueraRango = precio !== null && (precio < PRECIO_GALON_MIN || precio > PRECIO_GALON_MAX)
        const avisoTanque = avisoGalonesTanque(galones, camion?.capacidadTanqueGal, camion?.placa)
        const recuadro = (c: CampoCarga, etiqueta: string, sub: string | null, texto: string, prefijo: string, sufijo: string) => {
            const activo = campo === c
            return (
                <Pressable onPress={() => setCampo(c)}
                    style={[est.tarjeta, { paddingVertical: 8, borderWidth: 2, borderColor: activo ? C.acento : C.borde }]}>
                    <View style={est.fila}>
                        <Text style={[est.secundario, { marginTop: 0, fontWeight: '700' }]}>{etiqueta}</Text>
                        {sub ? <Text style={est.terciario}>{sub}</Text> : null}
                    </View>
                    <Text style={{ fontSize: 30, fontWeight: '800', color: texto === '' ? C.gris : C.texto, textAlign: 'right' }}>
                        {prefijo}{texto === '' ? '0' : texto}{activo ? '|' : ''}<Text style={{ fontSize: 15, color: C.texto2 }}>{sufijo}</Text>
                    </Text>
                </Pressable>
            )
        }
        return (
            <>
                {recuadro('GALONES', 'Galones cargados', camion?.capacidadTanqueGal ? `tanque de ${formatoDecimal(camion.capacidadTanqueGal)} gal` : null, f.galonesTexto, '', ' gal')}
                {avisoTanque && <Aviso aviso={{ tipo: 'alerta', texto: avisoTanque }} />}
                {recuadro('TOTAL', 'Total pagado', null, f.totalTexto, 'L ', '')}
                <View style={[est.fila, { marginTop: 8, paddingHorizontal: 4 }]}>
                    <Text style={est.secundario}>Precio por galón</Text>
                    <Text style={[est.titulo, fueraRango && { color: C.error }]}>{precio !== null ? `L ${formatoDecimal(precio)}` : '-'}</Text>
                </View>
                {fueraRango && precio !== null && <Aviso aviso={{ tipo: 'error', texto: textoPrecioFueraDeRango(precio) }} />}
                <TecladoNumerico chico decimal onTecla={teclaCarga} />
            </>
        )
    }

    // ---------------------------------------------------------------- Paso 3: gasolinera, tanque lleno y pago
    const renderDetalle = (f: FormularioCombustible) => {
        const lista = filtrarSugerencias(sugerencias, f.gasolinera)
        const opcion = (sel: boolean, titulo: string, sub: string, icono: string, onPress: () => void, key: string) => (
            <View key={key} style={{ flex: 1, paddingHorizontal: 4 }}>
                <Pressable onPress={onPress}
                    style={[est.tarjeta, { alignItems: 'center', minHeight: 72, justifyContent: 'center', paddingVertical: 8 },
                    sel && { borderColor: C.primario, borderWidth: 2, backgroundColor: C.infoFondo }]}>
                    <Icon name={icono} size={18} color={sel ? C.primario : C.texto2} />
                    <Text style={[est.titulo, { fontSize: 14, marginTop: 4, textAlign: 'center' }]}>{titulo}</Text>
                    {sub ? <Text style={[est.terciario, { textAlign: 'center' }]}>{sub}</Text> : null}
                </Pressable>
            </View>
        )
        return (
            <>
                <Text style={est.etiquetaCampo}>¿Dónde cargó? <Text style={{ fontWeight: '400' }}>(cualquier gasolinera)</Text></Text>
                <TextInput
                    style={[est.input, { minHeight: 52 }]}
                    maxLength={MAX_GASOLINERA}
                    autoCapitalize='words'
                    placeholder='Escriba o toque una sugerencia'
                    placeholderTextColor={C.texto2}
                    value={f.gasolinera}
                    onChangeText={cambiarGasolinera}
                />
                {lista.length > 0 &&
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 6, marginHorizontal: -3 }}>
                        {lista.map(s => (
                            <Pressable key={s} onPress={() => cambiar({ gasolinera: s })}
                                style={({ pressed }) => [est.tarjeta, { marginTop: 0, margin: 3, paddingVertical: 10, paddingHorizontal: 12, minHeight: 44 }, pressed && est.presionado]}>
                                <Text style={{ color: C.texto, fontWeight: '700' }}>{s}</Text>
                            </Pressable>
                        ))}
                    </View>
                }

                <Text style={est.etiquetaCampo}>¿Llenó el tanque?</Text>
                <View style={{ flexDirection: 'row', marginHorizontal: -4 }}>
                    {opcion(f.tanqueLleno === true, 'Sí, lleno', '', 'gas-pump', () => cambiar({ tanqueLleno: true }), 'lleno')}
                    {opcion(f.tanqueLleno === false, 'No, parcial', '', 'adjust', () => cambiar({ tanqueLleno: false }), 'parcial')}
                </View>

                <Text style={est.etiquetaCampo}>Forma de pago</Text>
                <View style={{ flexDirection: 'row', marginHorizontal: -4 }}>
                    {FORMAS_PAGO.map(fp => opcion(f.formaPago === fp.valor, fp.titulo, fp.sub,
                        fp.valor === 'EFECTIVO' ? 'money-bill-wave' : fp.valor === 'TARJETA_EMPRESA' ? 'credit-card' : 'file-alt',
                        () => cambiar({ formaPago: fp.valor }), fp.valor))}
                </View>

                <Text style={est.etiquetaCampo}>N.º de factura <Text style={{ fontWeight: '400' }}>(opcional)</Text></Text>
                <TextInput
                    style={est.input}
                    maxLength={50}
                    autoCapitalize='characters'
                    placeholder='000-001-01-00000000'
                    placeholderTextColor={C.texto2}
                    value={f.numeroFactura}
                    onChangeText={v => cambiar({ numeroFactura: v })}
                />
            </>
        )
    }

    // ---------------------------------------------------------------- Paso 4: foto de la factura y resumen
    const renderFactura = (f: FormularioCombustible) => {
        const galones = numeroDeTexto(f.galonesTexto)
        const total = numeroDeTexto(f.totalTexto)
        const precio = precioPorGalon(galones, total)
        return (
            <>
                <View style={[est.fila, { marginTop: 12 }]}>
                    <Text style={est.secundario}>Factura de la gasolinera</Text>
                    <Chip texto={`${f.fotos.length} de ${MAX_FOTOS_COMBUSTIBLE} fotos`} color={f.fotos.length > 0 ? C.ok : C.texto2} fondo={f.fotos.length > 0 ? C.okFondo : C.pista} />
                </View>
                {f.fotos.length === 0 &&
                    <Aviso aviso={{ tipo: 'info', texto: 'Tome foto de la factura. Si no la tiene a mano, puede guardar igual: quedará pendiente y podrá agregarla después desde la ficha del camión.' }} />
                }
                <CapturaFotos
                    fotos={f.fotos}
                    onChange={fotos => cambiar({ fotos })}
                    max={MAX_FOTOS_COMBUSTIBLE}
                    textoBoton='Tomar foto de la factura'
                    textoOtra='Otra página'
                    etiqueta={i => `Pág. ${i + 1}`}
                    onError={m => { reproducir('error'); setAviso({ tipo: 'error', texto: m }) }}
                    deshabilitado={guardando}
                />

                <View style={est.tarjeta}>
                    <Text style={est.terciario}>{fallaRed ? 'RESUMEN (sin guardar)' : 'RESUMEN'}</Text>
                    <Text style={[est.secundario, { color: C.texto }]}>
                        {formatoFecha(new Date(`${f.fecha}T00:00:00`))} · {formatoKm(parseInt(soloDigitos(f.kmTexto) || '0', 10))}
                    </Text>
                    <Text style={[est.secundario, { color: C.texto }]}>
                        {formatoDecimal(galones, 3)} gal · {formatoMoneda(total)}{precio !== null ? ` (L ${formatoDecimal(precio)}/gal)` : ''}
                    </Text>
                    <Text style={[est.secundario, { color: C.texto }]}>
                        {[f.gasolinera.trim(), f.tanqueLleno ? 'Tanque lleno' : 'Parcial', textoFormaPago(f.formaPago)].filter(Boolean).join(' · ')}
                    </Text>
                    {f.fotos.length > 0 ?
                        <Text style={[est.secundario, { color: C.ok, fontWeight: '700' }]}>
                            ✓ {f.fotos.length} {f.fotos.length === 1 ? 'foto' : 'fotos'} de la factura{fallaRed ? ' (siguen en el equipo)' : ''}
                        </Text>
                        :
                        <Text style={[est.secundario, { color: C.alerta, fontWeight: '700' }]}>Sin foto de la factura: quedará pendiente</Text>
                    }
                </View>
                {fallaRed &&
                    <Aviso aviso={{ tipo: 'info', texto: 'Si cierra la app, al volver a cargar combustible en este camión se recupera lo que llenó.' }} />
                }
            </>
        )
    }

    // ---------------------------------------------------------------- Render
    const titulo = camion ? `${camion.placa} · ${camion.codigoInterno}` : ''
    const ultimo = pasoIdx === PASOS_COMBUSTIBLE.length - 1

    if (cargando || !form) {
        return (
            <View style={est.pantalla}>
                <Header texto1='' texto2='Cargar combustible' texto3={titulo} />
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

    const deBaja = camion?.estado === 'BAJA'

    return (
        <View style={est.pantalla}>
            <Header texto1='' texto2='Cargar combustible' texto3={titulo} />
            <View style={est.contenido}>
                <BarraPasos etiquetas={ETIQUETAS_PASOS_COMBUSTIBLE} actual={pasoIdx} />
                <ScrollView contentContainerStyle={est.scroll} keyboardShouldPersistTaps='handled'>
                    {deBaja && <Aviso aviso={{ tipo: 'error', texto: 'Este camión está de baja: no se pueden registrar cargas.' }} />}
                    {borradorDe && !fallaRed &&
                        <Aviso aviso={{ tipo: 'info', texto: `Se recuperó la carga sin guardar del ${formatoDiaMes(borradorDe)}.` }}>
                            <Pressable onPress={empezarDeNuevo} style={{ marginTop: 6, minHeight: 36, justifyContent: 'center' }}>
                                <Text style={{ color: C.info, fontWeight: '800', textDecorationLine: 'underline' }}>Empezar de nuevo</Text>
                            </Pressable>
                        </Aviso>
                    }
                    <Aviso aviso={aviso} />
                    {paso === 'KM' && renderKm(form)}
                    {paso === 'CARGA' && renderCarga(form)}
                    {paso === 'DETALLE' && renderDetalle(form)}
                    {paso === 'FACTURA' && renderFactura(form)}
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
                        style={[est.boton, fallaRed ? est.botonPrimario : est.botonOk, (guardando || deBaja) && est.botonDeshabilitado]}
                        disabled={guardando || deBaja}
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

            {/* Galones mayores que el tanque: aviso de digitacion (C24) o CONFIRMAR_GALONES del SP */}
            <ModalConfirmar
                visible={confirmarGalones !== null}
                titulo='¿Seguro de los galones?'
                texto={confirmarGalones?.texto ?? ''}
                onCerrar={() => setConfirmarGalones(null)}
                botones={[
                    { texto: 'Corregir', tipo: 'primario', onPress: () => { setConfirmarGalones(null); setCampo('GALONES'); setPasoIdx(PASOS_COMBUSTIBLE.indexOf('CARGA')) } },
                    {
                        texto: 'Sí, es correcto', tipo: 'secundario', onPress: () => {
                            const alGuardar = confirmarGalones?.alGuardar
                            setConfirmarGalones(null)
                            aceptoGalones.current = true
                            if (alGuardar) guardar(true)
                            else avanzar()
                        }
                    },
                ]}
            />

            {/* A2: guardar sin foto de la factura */}
            <ModalConfirmar
                visible={confirmarSinFoto}
                titulo='Sin foto de la factura'
                texto={MENSAJE_SIN_FACTURA}
                onCerrar={() => setConfirmarSinFoto(false)}
                botones={[
                    { texto: 'Guardar sin foto', tipo: 'primario', onPress: () => { setConfirmarSinFoto(false); guardar(true) } },
                    { texto: 'Tomar foto ahora', tipo: 'secundario', onPress: () => { setConfirmarSinFoto(false); setAviso(null); setPasoIdx(PASOS_COMBUSTIBLE.indexOf('FACTURA')) } },
                ]}
            />

            <ModalConfirmar
                visible={salida !== null}
                titulo='¿Salir sin guardar?'
                texto='Tiene una carga de combustible a medias. Se guardará como borrador en este equipo.'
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
