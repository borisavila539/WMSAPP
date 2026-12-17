import {
    CODIGO_FOTO_NO_DISPONIBLE, MENSAJE_FOTO_NO_DISPONIBLE, MENSAJE_RED, errorFotoNoDisponible, interpretarError
} from '../src/screens/Flota/flotaLogica'

describe('interpretarError (Flota)', () => {
    it('foto del borrador que ya no existe: validacion, no falta de red', () => {
        const e = interpretarError(errorFotoNoDisponible())
        expect(e.tipo).toBe('validacion')
        expect(e.codigo).toBe(CODIGO_FOTO_NO_DISPONIBLE)
        expect(e.mensaje).toBe(MENSAJE_FOTO_NO_DISPONIBLE)
    })

    it('sin respuesta del servidor: red', () => {
        const e = interpretarError(new Error('Network Error'))
        expect(e.tipo).toBe('red')
        expect(e.mensaje).toBe(MENSAJE_RED)
    })

    it('400 con mensaje de la API: validacion con codigo e id', () => {
        const e = interpretarError({ response: { status: 400, data: { mensaje: 'Km no válido', datos: { codigo: 'KM_MENOR', id: 7 } } } })
        expect(e).toEqual({ tipo: 'validacion', mensaje: 'Km no válido', codigo: 'KM_MENOR', id: 7 })
    })

    it('500: servidor', () => {
        expect(interpretarError({ response: { status: 500, data: {} } }).tipo).toBe('servidor')
    })
})
