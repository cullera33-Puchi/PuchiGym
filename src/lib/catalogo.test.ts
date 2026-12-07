import { describe, expect, it } from 'vitest'
import { FIGURAS } from '../figuras/poses'
import { BICI } from './bici'
import { EJERCICIOS, ejercicio, existeEjercicio } from './ejercicios'
import { PROGRAMAS, PRUEBA, PRUEBA_CUERPO, SUELTAS, usaPesa } from './programas'

describe('catálogo', () => {
  const plantillas = [...PROGRAMAS.flatMap((p) => p.sesiones), ...SUELTAS, PRUEBA, PRUEBA_CUERPO]

  it('identificadores únicos', () => {
    const ids = plantillas.map((p) => p.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(new Set(EJERCICIOS.map((e) => e.id)).size).toBe(EJERCICIOS.length)
    expect(new Set(BICI.map((b) => b.id)).size).toBe(BICI.length)
  })

  it('cada ejercicio de las sesiones existe y tiene su figura', () => {
    for (const p of plantillas) for (const b of p.bloques) for (const it of b.items) expect(existeEjercicio(it.ejercicio), `${p.id}: ${it.ejercicio}`).toBe(true)
    for (const e of EJERCICIOS) expect(FIGURAS[e.id], `figura de ${e.id}`).toBeDefined()
  })

  it('ningún programa, prueba ni sesión suelta usa un ejercicio retirado', () => {
    for (const p of plantillas) for (const b of p.bloques) for (const it of b.items) expect(ejercicio(it.ejercicio).retirado, `${p.id}: ${it.ejercicio}`).toBeFalsy()
    expect(ejercicio('sentadilla-pared').retirado).toBe(true)
  })

  it('los programas tienen todas sus sesiones', () => {
    for (const p of PROGRAMAS) expect(p.sesiones).toHaveLength(p.semanas * p.sesionesSemana)
  })

  it('técnica completa y variantes coherentes', () => {
    for (const e of EJERCICIOS) {
      expect(e.tecnica.length, e.id).toBeGreaterThanOrEqual(2)
      if (e.variantes) expect(e.inicial ?? 0, e.id).toBeLessThan(e.variantes.length)
    }
  })

  it('los programas sin pesa y su prueba no usan la pesa', () => {
    for (const p of PROGRAMAS.filter((x) => x.material === 'cuerpo')) for (const s of p.sesiones) expect(usaPesa(s), s.id).toBe(false)
    expect(usaPesa(PRUEBA_CUERPO)).toBe(false)
    for (const p of PROGRAMAS.filter((x) => x.material === 'pesa')) expect(p.sesiones.some(usaPesa), p.id).toBe(true)
  })

  it('nada de saltos ni golpes', () => {
    const texto = EJERCICIOS.map((e) => `${e.id} ${e.nombre} ${e.variantes?.join(' ') ?? ''}`).join(' ').toLowerCase()
    for (const palabra of ['burpee', 'salto', 'saltar', 'comba', 'jumping']) expect(texto.includes(palabra), palabra).toBe(false)
  })
})
