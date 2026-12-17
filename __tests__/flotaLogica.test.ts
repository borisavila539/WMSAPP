import {
    CODIGO_FOTO_NO_DISPONIBLE, FormularioReportarFalla, MAX_FOTOS_FALLA, MENSAJE_FOTO_NO_DISPONIBLE, MENSAJE_RED,
    errorFotoNoDisponible, interpretarError, validarFallaChecklist, validarReportarFalla
} from '../src/screens/Flota/flotaLogica'
import { FlotaChecklistItemFormDto } from '../src/interfaces/Flota/FlotaInterface'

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

// 2026-12-17: la foto de la falla es opcional (se agrega después desde la ficha del camión)
describe('falla sin foto (opcional)', () => {
    const item: FlotaChecklistItemFormDto = {
        itemId: 9, grupo: 'Luces', ordenGrupo: 1, descripcion: 'Stop', ayuda: null, orden: 1, permiteNA: false,
        critico: false, siempreNoCircular: false, fallaAbiertaId: null, fallaAbiertaGravedad: null, fallaAbiertaDesde: null
    }
    const foto = { uri: 'file:///f.jpg', type: 'image/jpeg', fileName: 'f.jpg' }

    it('checklist: falla nueva sin foto pero con comentario y gravedad es válida', () => {
        expect(validarFallaChecklist(item, { respuesta: 'FALLA', chip: 'No enciende', gravedad: 'PUEDE_CIRCULAR', fotos: [] })).toBeNull()
    })

    it('checklist: sigue exigiendo comentario y el máximo de fotos', () => {
        expect(validarFallaChecklist(item, { respuesta: 'FALLA', gravedad: 'PUEDE_CIRCULAR', fotos: [] })).not.toBeNull()
        expect(validarFallaChecklist(item, { respuesta: 'FALLA', chip: 'No enciende', gravedad: 'PUEDE_CIRCULAR', fotos: [foto, foto, foto, foto] }))
            .toBe(`Máximo ${MAX_FOTOS_FALLA} fotos por falla.`)
    })

    it('reportar falla: sin foto es válida', () => {
        const f: FormularioReportarFalla = { itemId: 9, otra: false, descripcion: '', chip: 'No enciende', detalle: '', gravedad: 'PUEDE_CIRCULAR', fotos: [] }
        expect(validarReportarFalla(f, item)).toBeNull()
    })
})
