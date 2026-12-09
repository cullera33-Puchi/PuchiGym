import { afterEach, describe, expect, it } from 'vitest'
import { borradorVigente, borrarBorradorSiEs, guardarBorrador, HORAS_BORRADOR, idSesionDe, leerBorrador, resumenBorrador, sesionDeBorrador, seriesDe, type BorradorBici, type BorradorFuerza } from './enCurso'
import { crearPasos } from './pasos'
import { perfilPrueba, sesionPrueba } from './perfilPrueba'
import { plantilla } from './programas'

const ahora = Date.parse('2026-12-07T10:00:00.000Z')
const pasos = crearPasos(plantilla('cal-a')!, perfilPrueba(), '2026-12-07')
const serie = { ejercicio: 'flexiones', variante: null, kg: null, reps: 6, segundos: null, objetivo: 6 }
const fuerza = (cambios: Partial<BorradorFuerza> = {}): BorradorFuerza => ({
  tipo: 'pesas',
  plantilla: 'cal-a',
  corta: false,
  indice: 5,
  fin: false,
  pasos,
  series: [serie, serie],
  tiempos: { fuerza: 120, circuito: 0, suave: 300 },
  ajustes: {},
  sesion: sesionPrueba('2026-12-07', 'pesas', { plantilla: 'cal-a', series: [serie, serie] }),
  guardado: ahora - 60000,
  ...cambios,
})

describe('entreno en curso', () => {
  it('dice lo que se perdería al empezar de nuevo (v0.14.0)', () => {
    expect(resumenBorrador(fuerza())).toBe(`llevas 2 series de ${seriesDe(pasos)} y 7 min`)
    expect(resumenBorrador(fuerza({ series: [serie] }))).toMatch(/^llevas 1 serie de /)
    expect(resumenBorrador(fuerza({ tiempos: { fuerza: 20, circuito: 0, suave: 0 } }))).toBe(`llevas 2 series de ${seriesDe(pasos)}`)
    expect(resumenBorrador(fuerza({ fin: true }))).toBe('la terminaste y falta guardarla')
    const bici: BorradorBici = { tipo: 'bici', bici: 'bici-continua-20', nombre: 'Continua, 20 minutos', inicioMs: ahora - 22 * 60000, inicioIso: '', pausaDesde: null, hecho: null, guardado: ahora }
    expect(resumenBorrador(bici, ahora)).toBe('llevas 22 min')
    expect(resumenBorrador({ ...bici, pausaDesde: ahora - 10 * 60000 }, ahora)).toBe('llevas 12 min')
    expect(resumenBorrador({ ...bici, hecho: 1200 }, ahora)).toBe('la terminaste y faltan los vatios')
  })

  it('vale si tiene la forma esperada y no ha caducado', () => {
    expect(borradorVigente(fuerza(), ahora)).toBe(true)
    expect(borradorVigente(fuerza({ guardado: ahora - (HORAS_BORRADOR + 1) * 3600000 }), ahora)).toBe(false)
    expect(borradorVigente(fuerza({ pasos: [] }), ahora)).toBe(false)
    expect(borradorVigente({ tipo: 'pesas', guardado: ahora }, ahora)).toBe(false)
    expect(borradorVigente(null, ahora)).toBe(false)
    expect(borradorVigente('texto', ahora)).toBe(false)
    const bici: BorradorBici = { tipo: 'bici', bici: 'bici-continua-20', nombre: 'Continua', inicioMs: ahora - 600000, inicioIso: '2026-12-07T09:50:00.000Z', pausaDesde: null, hecho: null, guardado: ahora }
    expect(borradorVigente(bici, ahora)).toBe(true)
    expect(borradorVigente({ ...bici, inicioMs: 'ayer' }, ahora)).toBe(false)
    // v0.7.2: con el id de la sesión, que tiene que ser texto
    expect(borradorVigente({ ...bici, sesion_id: 's1' }, ahora)).toBe(true)
    expect(borradorVigente({ ...bici, sesion_id: 3 }, ahora)).toBe(false)
  })

  it('guardar lo hecho: a medias si no llegó al final y faltan series', () => {
    expect(seriesDe(pasos)).toBeGreaterThan(2)
    expect(sesionDeBorrador(fuerza()).incompleta).toBe(true)
    expect(sesionDeBorrador(fuerza({ fin: true })).incompleta).toBe(false)
    const b = fuerza()
    expect(sesionDeBorrador(b).id).toBe(b.sesion.id)
  })
})

describe('borrador de una sesión guardada en la app y pendiente del disco (v0.7.2)', () => {
  // localStorage mínimo para node
  const almacen = new Map<string, string>()
  globalThis.localStorage ??= {
    getItem: (k: string) => almacen.get(k) ?? null,
    setItem: (k: string, v: string) => void almacen.set(k, v),
    removeItem: (k: string) => void almacen.delete(k),
  } as Storage
  afterEach(() => almacen.clear())

  const bici: BorradorBici = { tipo: 'bici', bici: 'bici-continua-20', nombre: 'Continua', inicioMs: Date.now() - 600000, inicioIso: new Date().toISOString(), pausaDesde: null, hecho: 1200, sesion_id: 'b1', guardado: Date.now() }

  it('identifica la sesión de cada tipo de borrador', () => {
    const f = fuerza()
    expect(idSesionDe(f)).toBe(f.sesion.id)
    expect(idSesionDe(bici)).toBe('b1')
    expect(idSesionDe({ ...bici, sesion_id: undefined })).toBeNull()
  })

  it('solo borra el borrador si sigue siendo el de esa sesión', () => {
    guardarBorrador(bici)
    borrarBorradorSiEs('otra')
    expect(leerBorrador()).not.toBeNull()
    borrarBorradorSiEs('b1')
    expect(leerBorrador()).toBeNull()
  })
})
