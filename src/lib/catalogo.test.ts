import { describe, expect, it } from 'vitest'
import { FIGURAS } from '../figuras/poses'
import { BICI } from './bici'
import { EJERCICIOS, ejercicio, existeEjercicio } from './ejercicios'
import { materialDePlantilla, MEZCLAS_MANCUERNA, PROGRAMAS, PRUEBA, PRUEBA_CUERPO, PRUEBA_MANCUERNA, SUELTAS, usaPesa } from './programas'

describe('catálogo', () => {
  const plantillas = [...PROGRAMAS.flatMap((p) => p.sesiones), ...SUELTAS, PRUEBA, PRUEBA_CUERPO, PRUEBA_MANCUERNA, { id: 'mezclas', titulo: '', subtitulo: '', bloques: MEZCLAS_MANCUERNA }]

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

  it('los programas con mancuerna la usan, sin pesa rusa, y su prueba también', () => {
    const mancuerna = PROGRAMAS.filter((x) => x.material === 'mancuerna')
    expect(mancuerna.map((p) => p.nivel)).toEqual(['principiante', 'intermedio', 'avanzado'])
    for (const p of mancuerna) for (const s of p.sesiones) expect(materialDePlantilla(s), s.id).toBe('mancuerna')
    expect(materialDePlantilla(PRUEBA_MANCUERNA)).toBe('mancuerna')
  })

  it('con una sola mancuerna, cada bloque que alterna ejercicios lleva como mucho uno con ella', () => {
    // En un circuito, un EMOM o unas series alternas, dos ejercicios con mancuerna obligarían a cambiar los discos a cada serie
    for (const p of plantillas)
      for (const b of p.bloques) {
        const alterna = b.tipo === 'circuito' || b.tipo === 'emom' || (b.tipo === 'series' && b.alternar)
        const conMancuerna = new Set(b.items.filter((it) => ejercicio(it.ejercicio).grupo === 'mancuerna').map((it) => it.ejercicio))
        if (alterna) expect(conMancuerna.size, `${p.id}: ${b.titulo}`).toBeLessThanOrEqual(1)
      }
  })

  it('con mancuerna, nada balístico ni por encima de la cabeza girando', () => {
    // Los discos de una mancuerna regulable pueden aflojarse: sin swing, halo ni levantada turca
    const ids = EJERCICIOS.filter((e) => e.grupo === 'mancuerna').map((e) => e.id).join(' ')
    for (const palabra of ['swing', 'halo', 'turca', 'snatch', 'arrancada']) expect(ids.includes(palabra), palabra).toBe(false)
  })

  it('nada de saltos ni golpes', () => {
    const texto = EJERCICIOS.map((e) => `${e.id} ${e.nombre} ${e.variantes?.join(' ') ?? ''}`).join(' ').toLowerCase()
    for (const palabra of ['burpee', 'salto', 'saltar', 'comba', 'jumping']) expect(texto.includes(palabra), palabra).toBe(false)
  })
})
