import { describe, expect, it } from 'vitest'
import { ejercicio, existeEjercicio } from './ejercicios'
import { estadoRamas, RAMAS, textoPaso } from './habilidades'
import { sesionPrueba } from './perfilPrueba'
import type { SerieHecha } from './tipos'

const serie = (ejercicio: string, variante: number, reps: number | null, segundos: number | null = null): SerieHecha => ({ ejercicio, variante, kg: null, reps, segundos, objetivo: 0 })

describe('árbol de habilidades sin barra', () => {
  it('cada paso usa un ejercicio del catálogo sin pesa, no retirado, con una variante que existe', () => {
    for (const r of RAMAS)
      for (const x of r.pasos) {
        expect(existeEjercicio(x.ejercicio), x.id).toBe(true)
        const e = ejercicio(x.ejercicio)
        expect(e.retirado, x.id).toBeFalsy()
        expect(e.grupo, x.id).toBe('cuerpo')
        expect(x.variante, x.id).toBeLessThan(e.variantes?.length ?? 0)
        expect(x.meta, x.id).toBeGreaterThan(0)
      }
  })

  it('dentro de una rama, el mismo ejercicio solo se hace más difícil', () => {
    for (const r of RAMAS) {
      const visto = new Map<string, [number, number]>()
      for (const x of r.pasos) {
        const antes = visto.get(x.ejercicio)
        if (antes) expect(x.variante > antes[0] || (x.variante === antes[0] && x.meta > antes[1]), x.id).toBe(true)
        visto.set(x.ejercicio, [x.variante, x.meta])
      }
      expect(new Set(r.pasos.map((x) => x.id)).size).toBe(r.pasos.length)
    }
  })

  it('texto de cada paso: seguidas, por lado o segundos', () => {
    expect(textoPaso({ id: 'a', ejercicio: 'flexiones', variante: 3, meta: 10 })).toBe('Flexiones: completas, 10 seguidas')
    expect(textoPaso({ id: 'b', ejercicio: 'zancada', variante: 1, meta: 10 })).toMatch(/, 10 por lado$/)
    expect(textoPaso({ id: 'c', ejercicio: 'plancha', variante: 1, meta: 60 })).toMatch(/, 60 segundos$/)
    expect(textoPaso({ id: 'd', ejercicio: 'plancha-lateral', variante: 1, meta: 30 })).toMatch(/, 30 segundos por lado$/)
  })

  it('sin sesiones: el primer paso de cada rama es el siguiente y el resto, bloqueado', () => {
    for (const { pasos, hechos } of estadoRamas([])) {
      expect(hechos).toBe(0)
      expect(pasos.map((x) => x.estado)).toEqual(['siguiente', ...pasos.slice(1).map(() => 'bloqueado')])
    }
  })

  it('una serie que llega a la marca consigue el paso y da por hechos los anteriores, con su fecha', () => {
    const sesiones = [
      sesionPrueba('2026-11-02', 'pesas', { series: [serie('flexiones', 1, 12)] }),
      sesionPrueba('2026-11-20', 'pesas', { series: [serie('flexiones', 3, 10), serie('plancha', 1, null, 45)], suave: true }),
      sesionPrueba('2026-11-21', 'bici'),
    ]
    const ramas = estadoRamas(sesiones)
    const empuje = ramas.find((r) => r.rama.id === 'empuje')!
    expect(empuje.hechos).toBe(5)
    expect(empuje.pasos.map((x) => x.estado)).toEqual(['hecho', 'hecho', 'hecho', 'hecho', 'hecho', 'siguiente', 'bloqueado'])
    // El primero se da por hecho con el segundo (el 2); el tercero y el cuarto, con el quinto (el 20)
    expect(empuje.pasos.map((x) => x.fecha)).toEqual(['2026-11-02', '2026-11-02', '2026-11-20', '2026-11-20', '2026-11-20', null, null])
    // 45 segundos de plancha completa: los dos primeros pasos, no el de 60
    const abdomen = ramas.find((r) => r.rama.id === 'abdomen')!
    expect(abdomen.pasos.slice(0, 3).map((x) => x.estado)).toEqual(['hecho', 'hecho', 'siguiente'])
  })

  it('una variante más fácil no consigue el paso aunque haga más repeticiones', () => {
    const ramas = estadoRamas([sesionPrueba('2026-11-02', 'pesas', { series: [serie('flexiones', 2, 40)] })])
    const empuje = ramas.find((r) => r.rama.id === 'empuje')!
    expect(empuje.hechos).toBe(3)
    expect(empuje.pasos[3].estado).toBe('siguiente')
  })
})
