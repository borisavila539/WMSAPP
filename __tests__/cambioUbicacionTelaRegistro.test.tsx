/**
 * Pruebas del registro en Cambio de Ubicación de Tela (caso diarios de rollos duplicados, 2026-12-07).
 * La API se simula: ninguna prueba llama al servidor ni a AX.
 */
import React from 'react'
import { Alert } from 'react-native'
import renderer, { act, ReactTestInstance, ReactTestRenderer } from 'react-test-renderer'

jest.mock('react-native-sound-player', () => ({
    __esModule: true,
    default: { playSoundFile: jest.fn(), playAsset: jest.fn(), addEventListener: jest.fn(() => ({ remove: jest.fn() })) },
}))
jest.mock('react-native-element-dropdown', () => {
    const React = require('react')
    return { Dropdown: (props: any) => React.createElement('MockDropdown', props) }
})
jest.mock('../src/components/Header', () => () => null)
jest.mock('../src/navigation/navigation', () => ({}))
jest.mock('../src/screens/ModuloTela/CambioUbicacionTela/RolloCard', () => {
    const React = require('react')
    return { __esModule: true, default: (props: any) => React.createElement('MockRollo', { ro: props.rollo.ro }) }
})
jest.mock('../src/api/WMSApiUbicacionRollos', () => ({
    WMSApiUbicacionRollos: { get: jest.fn(), post: jest.fn() },
}))

import { WMSApiUbicacionRollos } from '../src/api/WMSApiUbicacionRollos'
import { CambioUbicacionTelaScreen } from '../src/screens/ModuloTela/CambioUbicacionTela/CambioUbicacionTelaScreen'

jest.setTimeout(30000) // la primera prueba carga y transforma todos los módulos de la pantalla

const api = WMSApiUbicacionRollos as unknown as { get: jest.Mock; post: jest.Mock }
const alertSpy = jest.spyOn(Alert, 'alert')

/** Rollos que la API simulada dice que ya están en un diario abierto */
let rollosEnDiario: string[] = []
/** Respuesta simulada de RegistrarCambioUbicacionRollos */
let respuestaRegistro: () => Promise<any>

const flush = () => act(async () => { await new Promise((r) => setImmediate(r)) })

beforeEach(() => {
    jest.clearAllMocks()
    rollosEnDiario = []
    respuestaRegistro = async () => ({ data: 'S Diario DI00000001 creado con éxito con 2 rollos registrados.' })

    api.get.mockImplementation(async (url: string) => {
        if (url.startsWith('ExistenciaUbicacion/')) return { data: { wmslocationid: 'RACK 1' } }
        if (url.startsWith('ConsultarRolloCambioUbicacion/')) {
            const ro = url.split('/')[1]
            return { data: { numeroRollo: ro, numeroRolloProveedor: '1', itemId: 'TELA', sitio: '1', almacen: '21', ubicacion: 'ORIGEN', cantidad: '10' } }
        }
        throw new Error('GET no esperado: ' + url)
    })
    api.post.mockImplementation(async (url: string, body: any) => {
        if (url === 'validar-rollo-repetido') {
            const dup = rollosEnDiario.includes(body.numeroSerie)
            return { data: { esDuplicado: dup, mensaje: dup ? 'repetido' : 'ok', diarios: dup ? [{ numeroDiario: 'DI00000099', descripcion: 'x' }] : [] } }
        }
        if (url === 'RegistrarCambioUbicacionRollos') return respuestaRegistro()
        throw new Error('POST no esperado: ' + url)
    })
})

// ---------- helpers ----------
const porPlaceholder = (root: ReactTestInstance, texto: string) =>
    root.findAll((n) => n.props?.placeholder === texto && typeof n.props.onSubmitEditing === 'function')[0]

const presionarTexto = async (root: ReactTestInstance, texto: string) => {
    const nodo = root.findAll((n) => n.props?.children === texto)[0]
    let actual: ReactTestInstance | null = nodo
    while (actual && typeof actual.props?.onPress !== 'function') actual = actual.parent
    if (!actual) throw new Error('No se encontró un botón con el texto ' + texto)
    await act(async () => { actual!.props.onPress() })
}

const rollosEnLista = (root: ReactTestInstance) =>
    root.findAll((n) => (n.type as any) === 'MockRollo').map((n) => n.props.ro)

const llamadas = (url: string) => api.post.mock.calls.filter((c) => c[0] === url)

const alertas = (titulo: string) => alertSpy.mock.calls.filter((c) => c[0] === titulo)

/** Prepara la pantalla: almacén 21, ubicación existente, sin validación de proveedor y los rollos escaneados */
async function prepararConRollos(rollos: string[]): Promise<{ tree: ReactTestRenderer; root: ReactTestInstance }> {
    let tree!: ReactTestRenderer
    await act(async () => { tree = renderer.create(<CambioUbicacionTelaScreen {...({} as any)} />) })
    const root = tree.root

    const dropdown = root.findAll((n) => (n.type as any) === 'MockDropdown')[0]
    await act(async () => { dropdown.props.onChange({ label: '21', value: '21' }) })

    await act(async () => { porPlaceholder(root, 'Escanear ubicación').props.onChangeText('RACK 1') })
    await act(async () => { porPlaceholder(root, 'Escanear ubicación').props.onSubmitEditing() })
    await flush()

    await presionarTexto(root, 'No aplicar')

    for (const ro of rollos) {
        await act(async () => { porPlaceholder(root, 'Escanear código de rollo...').props.onChangeText(ro) })
        await act(async () => { porPlaceholder(root, 'Escanear código de rollo...').props.onSubmitEditing() })
        await flush()
    }
    expect(rollosEnLista(root).sort()).toEqual([...rollos].sort())
    api.post.mockClear()
    alertSpy.mockClear()
    return { tree, root }
}

const confirmar = async () => {
    const llamada = alertas('Confirmar Registro').slice(-1)[0]
    const boton = (llamada[2] as any[]).find((b) => b.text === 'Confirmar')
    await act(async () => { await boton.onPress() })
    await flush()
}

// ---------- pruebas ----------
describe('Cambio de Ubicación de Tela - registrar', () => {
    test('valida cada rollo por separado (no la lista unida por comas)', async () => {
        const { root } = await prepararConRollos(['RO00000001', 'RO00000002'])
        await presionarTexto(root, 'Registrar cambio de ubicación')
        await flush()

        const series = llamadas('validar-rollo-repetido').map((c) => c[1].numeroSerie).sort()
        expect(series).toEqual(['RO00000001', 'RO00000002'])
        expect(alertas('Confirmar Registro')).toHaveLength(1)
    })

    test('si un rollo ya está en un diario abierto, avisa y NO registra', async () => {
        const { root } = await prepararConRollos(['RO00000001', 'RO00000002'])
        rollosEnDiario = ['RO00000002']
        await presionarTexto(root, 'Registrar cambio de ubicación')
        await flush()

        const aviso = alertas('Rollos ya en un diario abierto')
        expect(aviso).toHaveLength(1)
        expect(aviso[0][1]).toContain('RO00000002')
        expect(aviso[0][1]).not.toContain('RO00000001')
        expect(alertas('Confirmar Registro')).toHaveLength(0)
        expect(llamadas('RegistrarCambioUbicacionRollos')).toHaveLength(0)
    })

    test('doble toque en Registrar abre una sola confirmación', async () => {
        const { root } = await prepararConRollos(['RO00000001'])
        const nodo = root.findAll((n) => n.props?.children === 'Registrar cambio de ubicación')[0]
        let boton: ReactTestInstance | null = nodo
        while (boton && typeof boton.props?.onPress !== 'function') boton = boton.parent
        await act(async () => { boton!.props.onPress(); boton!.props.onPress() })
        await flush()

        expect(alertas('Confirmar Registro')).toHaveLength(1)
        expect(llamadas('validar-rollo-repetido')).toHaveLength(1)
    })

    test('respuesta "S": limpia la lista', async () => {
        const { root } = await prepararConRollos(['RO00000001', 'RO00000002'])
        await presionarTexto(root, 'Registrar cambio de ubicación')
        await flush()
        await confirmar()

        expect(llamadas('RegistrarCambioUbicacionRollos')).toHaveLength(1)
        const exito = alertas('Éxito')[0]
        await act(async () => { (exito[2] as any[])[0].onPress() })
        expect(rollosEnLista(root)).toEqual([])
    })

    test('respuesta "W": deja en la lista solo los rollos que fallaron', async () => {
        const { root } = await prepararConRollos(['RO00000001', 'RO00000002', 'RO00000003'])
        respuestaRegistro = async () => ({
            data: 'W Proceso terminado con observaciones en Diario DI00000001 (2 exitosos). No se procedió con el registro por errores en líneas:\nRollo RO00000002: E Error, No hay disponible de este rollo en esa ubicación.\n',
        })
        await presionarTexto(root, 'Registrar cambio de ubicación')
        await flush()
        await confirmar()

        expect(alertas('Diario creado con observaciones')).toHaveLength(1)
        expect(rollosEnLista(root)).toEqual(['RO00000002'])
    })

    test('sin respuesta del servidor: avisa que el diario pudo crearse y el reintento vuelve a validar', async () => {
        const { root } = await prepararConRollos(['RO00000001', 'RO00000002'])
        respuestaRegistro = async () => { throw new Error('Network Error') }
        await presionarTexto(root, 'Registrar cambio de ubicación')
        await flush()
        await confirmar()

        expect(alertas('Sin respuesta del servidor')).toHaveLength(1)
        expect(rollosEnLista(root).sort()).toEqual(['RO00000001', 'RO00000002'])

        // El servidor sí creó el diario: al reintentar, la validación encuentra los rollos y no registra otra vez
        rollosEnDiario = ['RO00000001', 'RO00000002']
        api.post.mockClear()
        alertSpy.mockClear()
        await presionarTexto(root, 'Registrar cambio de ubicación')
        await flush()

        expect(llamadas('validar-rollo-repetido')).toHaveLength(2)
        expect(alertas('Rollos ya en un diario abierto')).toHaveLength(1)
        expect(llamadas('RegistrarCambioUbicacionRollos')).toHaveLength(0)
    })
})
