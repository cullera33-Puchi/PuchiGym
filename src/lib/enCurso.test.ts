import { describe, expect, it } from 'vitest'
import { borradorVigente, HORAS_BORRADOR, sesionDeBorrador, seriesDe, type BorradorBici, type BorradorFuerza } from './enCurso'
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
  })

  it('guardar lo hecho: a medias si no llegó al final y faltan series', () => {
    expect(seriesDe(pasos)).toBeGreaterThan(2)
    expect(sesionDeBorrador(fuerza()).incompleta).toBe(true)
    expect(sesionDeBorrador(fuerza({ fin: true })).incompleta).toBe(false)
    const b = fuerza()
    expect(sesionDeBorrador(b).id).toBe(b.sesion.id)
  })
})
