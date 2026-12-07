import { describe, expect, it } from 'vitest'
import { sumarDias } from './fechas'
import { hitoReciente, hitosPeso, pesoInicio } from './hitos'
import { calcularLogros, logrosNuevos, novedadPeso } from './logros'
import { basePrueba, perfilPrueba, sesionPrueba } from './perfilPrueba'
import { PLANTILLA_MOVILIDAD } from './plan'
import { resumenSemana } from './semana'
import type { Pesada } from './tipos'

/** Pesadas diarias desde una fecha, bajando un tanto al día */
function pesadas(desde: string, dias: number, inicio: number, bajadaDia: number): Pesada[] {
  return Array.from({ length: dias }, (_, i) => ({ id: `p${i}`, fecha: sumarDias(desde, i), kg: inicio - bajadaDia * i, cintura: null }))
}

const logro = (db: Parameters<typeof calcularLogros>[0], id: string, hoy: string) => calcularLogros(db, hoy).find((l) => l.id === id)

describe('hitos del peso', () => {
  it('el peso de partida es la media de la primera semana', () => {
    expect(pesoInicio(pesadas('2026-10-01', 10, 90, 0.1))).toBeCloseTo(90 - 0.3, 5)
    expect(pesoInicio([])).toBeNull()
  })

  it('cada 2 kg y cada 5 % hasta el objetivo, sin pasarse de él', () => {
    const h = hitosPeso(pesadas('2026-10-01', 7, 100, 0), 88, '2026-10-07')!
    const todos = [...h.conseguidos, h.siguiente!]
    expect(h.conseguidos).toHaveLength(0)
    expect(h.siguiente!.texto).toBe('2 kg menos')
    // 2, 4 (y 5 %), 6, 8, 10 (y 10 %): los de kg pegados a uno de % se quitan
    expect(todos[0].kg).toBeCloseTo(98, 5)
    expect(h.siguiente!.kg).toBeGreaterThan(88)
  })

  it('se consiguen con la media de 7 días, no con una pesada suelta', () => {
    const base = pesadas('2026-10-01', 7, 90, 0)
    const suelta = [...base, { id: 'x', fecha: '2026-10-08', kg: 87, cintura: null }]
    expect(hitosPeso(suelta, 80, '2026-10-08')!.conseguidos).toHaveLength(0)
    const bajando = pesadas('2026-10-01', 40, 90, 0.1)
    const h = hitosPeso(bajando, 80, '2026-11-09')!
    expect(h.conseguidos.map((x) => x.texto)).toEqual(['2 kg menos'])
    expect(h.siguiente!.texto).toBe('5 % de tu peso')
    expect(h.prevista! > '2026-11-09').toBe(true)
    expect(hitoReciente(h, '2026-11-09', 30)?.texto).toBe('2 kg menos')
  })

  it('sin hitos si el objetivo es ganar peso o no hay pesadas', () => {
    expect(hitosPeso(pesadas('2026-10-01', 7, 70, 0), 75, '2026-10-07')).toBeNull()
    expect(hitosPeso([], 70, '2026-10-07')).toBeNull()
  })
})

describe('logros', () => {
  it('primera sesión y sesiones acumuladas', () => {
    const sesiones = Array.from({ length: 10 }, (_, i) => sesionPrueba(sumarDias('2026-11-02', i), 'pesas'))
    const db = basePrueba({ sesiones })
    expect(logro(db, 'primera', '2026-11-20')?.fecha).toBe('2026-11-02')
    expect(logro(db, 'sesiones-10', '2026-11-20')?.fecha).toBe('2026-11-11')
    expect(logro(db, 'sesiones-25', '2026-11-20')?.fecha).toBeNull()
  })

  it('semana cumplida con la sesión que la completa, y la movilidad no cuenta como fuerza', () => {
    const perfil = perfilPrueba({ sesiones_pesas: 2, sesiones_bici: 1 })
    const sesiones = [
      sesionPrueba('2026-11-02', 'pesas'),
      sesionPrueba('2026-11-03', 'pesas', { plantilla: PLANTILLA_MOVILIDAD, duracion_s: 600 }),
      sesionPrueba('2026-11-04', 'bici'),
    ]
    const sin = basePrueba({ perfil, sesiones })
    expect(logro(sin, 'semana', '2026-11-08')?.fecha).toBeNull()
    const con = basePrueba({ perfil, sesiones: [...sesiones, sesionPrueba('2026-11-06', 'pesas')] })
    expect(logro(con, 'semana', '2026-11-08')?.fecha).toBe('2026-11-06')
  })

  it('minutos de la semana: los cuenta todos, también la movilidad', () => {
    const perfil = perfilPrueba({ minutos_semana: 70 })
    const sesiones = [sesionPrueba('2026-11-02', 'pesas', { duracion_s: 1800 }), sesionPrueba('2026-11-03', 'pesas', { plantilla: PLANTILLA_MOVILIDAD, duracion_s: 600 }), sesionPrueba('2026-11-05', 'bici', { duracion_s: 1800 })]
    const db = basePrueba({ perfil, sesiones })
    expect(logro(db, 'minutos', '2026-11-08')).toMatchObject({ titulo: '70 minutos en una semana', fecha: '2026-11-05' })
    const r = resumenSemana(db, '2026-11-02')
    expect(r.minutos).toBe(70)
    expect(r.objetivoMinutos).toBe(70)
    expect(r.pesas).toBe(1)
  })

  it('logros nuevos con un cambio, y nada si ya estaba', () => {
    const antes = basePrueba()
    const despues = basePrueba({ sesiones: [sesionPrueba('2026-11-02', 'bici', { duracion_s: 1800 })] })
    expect(logrosNuevos(antes, despues, '2026-11-02').map((l) => l.id)).toEqual(['primera', 'bici-30'])
    expect(logrosNuevos(despues, despues, '2026-11-02')).toEqual([])
  })

  it('al apuntar el peso: hito nuevo o peso objetivo', () => {
    const perfil = perfilPrueba({ objetivo_kg: 87.5 })
    const lista = pesadas('2026-10-01', 40, 90, 0.1)
    const antes = basePrueba({ perfil, pesadas: lista.slice(0, 26) })
    const despues = basePrueba({ perfil, pesadas: lista.slice(0, 27) })
    // La media de 7 días baja de 88 kg (2 kg menos que 89,7) hacia el día 27
    const hoy = lista[26].fecha
    expect(novedadPeso(antes, despues, hoy)).toBe('Hito conseguido: 2 kg menos')
    // La media llega a 87,5 kg el día 29
    const casi = basePrueba({ perfil, pesadas: lista.slice(0, 28) })
    const llega = basePrueba({ perfil, pesadas: lista.slice(0, 29) })
    expect(novedadPeso(casi, llega, lista[28].fecha)).toBe('Has llegado a tu peso objetivo')
    expect(logro(llega, 'objetivo', lista[28].fecha)?.fecha).toBe(lista[28].fecha)
  })
})
