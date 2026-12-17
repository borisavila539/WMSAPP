// Flota · Identificar camion (mockup 1, 2 y 38).
// Si el motorista tiene camion asignado abre directo su pantalla; si no, escanear QR (= CodigoInterno, C7) o buscar por placa.
import { StackScreenProps } from '@react-navigation/stack'
import React, { FC, useContext, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Keyboard, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native'
import Icon from 'react-native-vector-icons/FontAwesome5'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { RootStackParams } from '../../navigation/navigation'
import Header from '../../components/Header'
import { WMSContext } from '../../context/WMSContext'
import { flotaBuscarCamion, flotaCamiones, flotaInicio } from '../../api/WMSApiFlota'
import { FlotaCamionDto } from '../../interfaces/Flota/FlotaInterface'
import { CamionReciente, agregarReciente, claveRecientes, formatoKm, interpretarError, textoEstadoCamion } from './flotaLogica'
import { Aviso, AvisoFlota, C, Chip, est, reproducir } from './componentes/FlotaComun'

type props = StackScreenProps<RootStackParams, 'FlotaInicioScreen'>

const MENSAJE_RED = 'Sin conexión con el servidor. Revise la red WiFi y vuelva a intentar.'

const colorEstado = (estado: string) =>
    estado === 'ACTIVO' ? { color: C.ok, fondo: C.okFondo } : estado === 'TALLER' ? { color: C.alerta, fondo: C.alertaFondo } : { color: C.error, fondo: C.errorFondo }

export const FlotaInicioScreen: FC<props> = ({ navigation, route }) => {
    const { WMSState } = useContext(WMSContext)
    const forzarBusqueda = route.params?.forzarBusqueda === true

    const [verificando, setVerificando] = useState<boolean>(true)
    const [sinPermiso, setSinPermiso] = useState<string | null>(null)
    const [aviso, setAviso] = useState<AvisoFlota | null>(null)
    const [cargando, setCargando] = useState<boolean>(false)
    const [textoLector, setTextoLector] = useState<string>('')
    const [tecladoManual, setTecladoManual] = useState<boolean>(false)
    const [placa, setPlaca] = useState<string>('')
    const [resultados, setResultados] = useState<FlotaCamionDto[] | null>(null)
    const [recientes, setRecientes] = useState<CamionReciente[]>([])

    const lectorRef = useRef<TextInput>(null)
    const placaRef = useRef<TextInput>(null)

    const cargarRecientes = async () => {
        try {
            const json = await AsyncStorage.getItem(claveRecientes(WMSState.usuario))
            setRecientes(json ? JSON.parse(json) : [])
        } catch {
            setRecientes([])
        }
    }

    const verificarMotorista = async () => {
        setVerificando(true)
        try {
            const resp = await flotaInicio(WMSState.usuario)
            const datos = resp.data.datos
            setSinPermiso(null)
            if (datos?.camionAsignado && !forzarBusqueda) {
                abrirCamion(datos.camionAsignado)
                return
            }
        } catch (err) {
            const e = interpretarError(err)
            if (e.tipo === 'validacion') {
                setSinPermiso(e.mensaje)
            } else {
                setAviso({ tipo: 'error', texto: MENSAJE_RED })
            }
        }
        setVerificando(false)
    }

    useEffect(() => {
        cargarRecientes()
        verificarMotorista()
    }, [])

    const abrirCamion = async (c: FlotaCamionDto | CamionReciente) => {
        if ('estado' in c && c.estado === 'BAJA') {
            reproducir('error')
            setAviso({ tipo: 'error', texto: `El camión ${c.placa} está de baja. No se puede registrar.` })
            return
        }
        const reciente: CamionReciente = 'estado' in c
            ? { id: c.id, placa: c.placa, codigoInterno: c.codigoInterno, descripcion: [c.marca, c.modelo, c.anio].filter(Boolean).join(' ') }
            : c
        try {
            const json = await AsyncStorage.getItem(claveRecientes(WMSState.usuario))
            const lista = agregarReciente(json ? JSON.parse(json) : [], reciente)
            await AsyncStorage.setItem(claveRecientes(WMSState.usuario), JSON.stringify(lista))
        } catch { /* los recientes son solo una ayuda */ }
        navigation.replace('FlotaCamionScreen', { camionId: c.id })
    }

    const buscarPorCodigo = async (valor: string) => {
        const codigo = valor.trim()
        if (codigo.length === 0) return
        setCargando(true)
        setAviso(null)
        try {
            const resp = await flotaBuscarCamion(codigo)
            setCargando(false)
            if (resp.data.datos) {
                reproducir('success')
                abrirCamion(resp.data.datos)
            }
        } catch (err) {
            setCargando(false)
            reproducir('error')
            const e = interpretarError(err)
            setAviso({
                tipo: 'error',
                texto: e.tipo === 'validacion'
                    ? (/baja/i.test(e.mensaje) ? e.mensaje : `El código "${codigo}" no es de un camión. Escanee el QR pegado en la puerta.`)
                    : MENSAJE_RED
            })
        }
    }

    const buscarPorPlaca = async () => {
        const texto = placa.trim()
        if (texto.length === 0) return
        Keyboard.dismiss()
        setCargando(true)
        setAviso(null)
        try {
            const resp = await flotaCamiones(texto)
            setResultados(resp.data.datos ?? [])
        } catch (err) {
            const e = interpretarError(err)
            if (e.tipo === 'red') {
                setAviso({ tipo: 'error', texto: MENSAJE_RED })
            } else {
                // Respaldo: busqueda exacta por placa normalizada
                try {
                    const r = await flotaBuscarCamion(texto)
                    setResultados(r.data.datos ? [r.data.datos] : [])
                } catch {
                    setResultados([])
                }
            }
        }
        setCargando(false)
    }

    // Lector (patron de AuditoriaInterna): el escaner inyecta el codigo completo en un solo evento
    const alCambiarTexto = (valor: string) => {
        setTextoLector(valor)
        if (!tecladoManual) buscarPorCodigo(valor)
    }

    const alEnviarManual = () => {
        buscarPorCodigo(textoLector)
        setTextoLector('')
        setTecladoManual(false)
        Keyboard.dismiss()
    }

    const abrirTecladoManual = () => {
        setTecladoManual(true)
        setTextoLector('')
        lectorRef.current?.blur()
        setTimeout(() => lectorRef.current?.focus(), 100)
    }

    useEffect(() => {
        if (!tecladoManual && textoLector.length > 0) setTextoLector('')
    }, [textoLector])

    // Vuelve el foco al lector salvo que se este escribiendo la placa
    const alPerderFoco = () => {
        setTimeout(() => {
            if (!placaRef.current?.isFocused()) lectorRef.current?.focus()
        }, 200)
    }

    if (sinPermiso) {
        return (
            <View style={est.pantalla}>
                <Header texto1='' texto2='Flota' texto3='Identificar camión' />
                <View style={est.contenido}>
                    <View style={est.exito}>
                        <View style={[est.circulo, { backgroundColor: C.gris }]}>
                            <Text style={{ color: '#FFFFFF', fontSize: 40, fontWeight: '800' }}>!</Text>
                        </View>
                        <Text style={[est.titulo, { fontSize: 18, marginTop: 14, textAlign: 'center' }]}>Su usuario no está registrado como motorista</Text>
                        <Text style={[est.secundario, { textAlign: 'center', marginTop: 8 }]}>
                            Usuario: <Text style={{ fontWeight: '700', color: C.texto }}>{WMSState.usuario}</Text>. Pida al administrador de flota que lo agregue en wms-web &gt; Flota &gt; Ajustes de flota &gt; Motoristas.
                        </Text>
                        <Text style={[est.terciario, { textAlign: 'center', marginTop: 8 }]}>{sinPermiso}</Text>
                    </View>
                </View>
                <View style={est.barraAcciones}>
                    <Pressable style={[est.boton, est.botonSecundario]} onPress={() => navigation.goBack()}>
                        <Text style={est.botonSecundarioTexto}>Volver al menú</Text>
                    </Pressable>
                </View>
            </View>
        )
    }

    const renderCamion = (c: FlotaCamionDto) => {
        const baja = c.estado === 'BAJA'
        const col = colorEstado(c.estado)
        return (
            <Pressable
                key={c.id}
                style={({ pressed }) => [est.tarjeta, pressed && est.presionado, baja && { opacity: 0.55 }]}
                onPress={() => abrirCamion(c)}
                disabled={cargando}
            >
                <View style={est.fila}>
                    <Text style={[est.placa, { fontSize: 20 }]}>{c.placa}</Text>
                    <Chip texto={textoEstadoCamion(c.estado)} color={col.color} fondo={col.fondo} />
                </View>
                <Text style={est.secundario}>
                    {baja ? `${c.codigoInterno} · No se puede registrar` : `${c.codigoInterno} · ${[c.marca, c.modelo, c.anio].filter(Boolean).join(' ')} · ${formatoKm(c.kmActual)}`}
                </Text>
            </Pressable>
        )
    }

    return (
        <View style={est.pantalla}>
            <Header texto1='' texto2='Flota' texto3='Identificar camión' />
            <View style={est.contenido}>
                <View style={[est.input, { flexDirection: 'row', alignItems: 'center', marginTop: 10, borderWidth: 1.5 }]}>
                    <Icon name='qrcode' size={16} color={C.texto2} />
                    <TextInput
                        ref={lectorRef}
                        placeholder='Escanear QR del camión'
                        placeholderTextColor={C.texto2}
                        style={{ flex: 1, marginHorizontal: 10, color: C.texto, fontSize: 15 }}
                        onChangeText={alCambiarTexto}
                        value={textoLector}
                        autoFocus
                        showSoftInputOnFocus={tecladoManual}
                        returnKeyType='send'
                        blurOnSubmit={false}
                        onSubmitEditing={() => tecladoManual ? alEnviarManual() : null}
                        onBlur={alPerderFoco}
                    />
                    {(cargando || verificando) && <ActivityIndicator size={18} color={C.acento} />}
                    <Pressable
                        onPress={() => tecladoManual ? (setTecladoManual(false), setTextoLector(''), Keyboard.dismiss()) : abrirTecladoManual()}
                        hitSlop={10}
                        style={{ marginLeft: 8, width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: tecladoManual ? C.infoFondo : undefined }}
                    >
                        <Icon name='keyboard' size={16} color={tecladoManual ? C.info : C.texto2} />
                    </Pressable>
                </View>
                {tecladoManual && <Text style={[est.terciario, { marginTop: 4, marginLeft: 4 }]}>Escriba el código y presione Enviar.</Text>}

                <ScrollView
                    keyboardShouldPersistTaps='handled'
                    contentContainerStyle={est.scroll}
                    refreshControl={<RefreshControl refreshing={false} onRefresh={verificarMotorista} colors={[C.acento]} />}
                >
                    {aviso ? <Aviso aviso={aviso} /> :
                        <Aviso aviso={{ tipo: 'info', texto: 'El QR está pegado en el marco de la puerta del conductor.' }} />}

                    <Text style={est.seccion}>O buscar por placa</Text>
                    <View style={{ flexDirection: 'row' }}>
                        <TextInput
                            ref={placaRef}
                            placeholder='Ej. PBC 4521'
                            placeholderTextColor={C.texto2}
                            style={[est.input, { flex: 1, minHeight: 56 }]}
                            value={placa}
                            onChangeText={setPlaca}
                            autoCapitalize='characters'
                            returnKeyType='search'
                            onSubmitEditing={buscarPorPlaca}
                        />
                        <Pressable
                            style={({ pressed }) => [est.boton, est.botonPrimario, { flex: 0, width: 100, marginRight: 0, marginLeft: 8 }, pressed && { opacity: 0.8 }]}
                            onPress={buscarPorPlaca}
                            disabled={cargando}
                        >
                            <Text style={est.botonPrimarioTexto}>Buscar</Text>
                        </Pressable>
                    </View>

                    {resultados !== null &&
                        <>
                            <Text style={est.seccion}>
                                {resultados.length === 0 ? `No hay camiones con la placa "${placa.trim()}"` : `${resultados.length} ${resultados.length === 1 ? 'camión' : 'camiones'} con "${placa.trim()}"`}
                            </Text>
                            {resultados.map(renderCamion)}
                        </>
                    }

                    {resultados === null && recientes.length > 0 &&
                        <>
                            <Text style={est.seccion}>Usados recientemente</Text>
                            {recientes.map(r => (
                                <Pressable key={r.id} style={({ pressed }) => [est.tarjeta, pressed && est.presionado]} onPress={() => abrirCamion(r)}>
                                    <View style={est.fila}>
                                        <Text style={[est.placa, { fontSize: 20 }]}>{r.placa}</Text>
                                        <Chip texto={r.codigoInterno} />
                                    </View>
                                    {r.descripcion ? <Text style={est.secundario}>{r.descripcion}</Text> : null}
                                </Pressable>
                            ))}
                        </>
                    }
                </ScrollView>
            </View>
        </View>
    )
}
