import { describe, expect, it } from 'vitest'
import { BICI, duracionBici, faseEn, siguienteBici, vatiosMediosObjetivo, vatiosObjetivo } from './bici'
import { kcalApuntadas, kcalBici, kcalPesas, kcalSesionBici } from './calorias'
import { avisosPeso, mediaMovil, pendientePorKcalSemana, proyectar, tendencia } from './peso'
import { basePrueba, sesionPrueba } from './perfilPrueba'
import { fraseSemana, kgMovidos, racha, resumenSemana } from './semana'
import { sumarDias } from './fechas'
import type { Pesada } from './tipos'

const pesadas = (desde: string, dias: number, kg0: number, porDia: number, cada = 1): Pesada[] =>
  Array.from({ length: Math.floor(dias / cada) + 1 }, (_, i) => ({ id: `p${i}`, fecha: sumarDias(desde, i * cada), kg: Math.round((kg0 + porDia * i * cada) * 10) / 10, cintura: null }))

describe('calorías', () => {
  it('bici: kilojulios en los pedales', () => {
    expect(kcalBici(100, 1800)).toBe(180)
    expect(kcalBici(0, 1800)).toBe(0)
    expect(kcalBici(120, 0)).toBe(0)
  })
  it('bici: cuentan las calorías apuntadas; sin ellas, las estimadas (v0.13.0)', () => {
    expect(kcalSesionBici(100, 1800, null)).toBe(180)
    expect(kcalSesionBici(100, 1800, 412.6)).toBe(413)
    expect(kcalSesionBici(100, 1800, 0)).toBe(0)
    const bici = (kcal: number, kcal_bici: number | null) => sesionPrueba('2026-12-08', 'bici', { kcal, bici: { minutos: 30, vatios_medios: 100, guiada: null, kcal_bici } })
    expect(kcalApuntadas(bici(413, 412.6))).toBe(true)
    // Antes de la v0.13.0, las de la bici eran solo referencia: la sesión contaba las estimadas
    expect(kcalApuntadas(bici(180, 250))).toBe(false)
    expect(kcalApuntadas(bici(180, null))).toBe(false)
    expect(kcalApuntadas(sesionPrueba('2026-12-08', 'pesas'))).toBe(false)
  })
  it('pesas: MET por el peso y el tiempo de cada bloque', () => {
    // 30 min de fuerza (5 MET) y 10 de movilidad (2,8 MET) con 80 kg
    expect(kcalPesas({ fuerza: 1800, circuito: 0, suave: 600 }, 80)).toBe(237)
    expect(kcalPesas({ fuerza: 600, circuito: 600, suave: 0 }, 0)).toBe(0)
  })
})

describe('bici guiada', () => {
  it('vatios por ritmo, redondeados a 5', () => {
    expect(vatiosObjetivo('suave', 80)).toBe(60)
    expect(vatiosObjetivo('moderado', 80)).toBe(80)
    expect(vatiosObjetivo('fuerte', 80)).toBe(110)
  })
  it('fase en cada momento y vatios medios', () => {
    const b = BICI.find((x) => x.id === 'bici-continua-20')!
    expect(duracionBici(b)).toBe(1200)
    expect(faseEn(b.fases, 0)).toEqual({ indice: 0, restante: 180 })
    expect(faseEn(b.fases, 200).indice).toBe(1)
    expect(vatiosMediosObjetivo(b.fases, 80, 180)).toBe(60)
    expect(vatiosMediosObjetivo(b.fases, 80)).toBe(Math.round((60 * 360 + 80 * 840) / 1200))
  })
  it('las sesiones del nivel se alternan', () => {
    const a = siguienteBici('principiante', [])
    const b = siguienteBici('principiante', [sesionPrueba('2026-12-07', 'bici')])
    expect(a.id).not.toBe(b.id)
    expect(siguienteBici('principiante', [sesionPrueba('2026-12-07', 'bici', { prueba: true })]).id).toBe(a.id)
  })
})

describe('peso', () => {
  const hoy = '2026-12-21'

  it('media de 7 días', () => {
    const m = mediaMovil(pesadas('2026-12-01', 6, 80, -0.1))
    expect(m[0].media).toBe(80)
    expect(m.at(-1)!.media).toBeCloseTo(79.7, 5)
  })

  it('tendencia y proyección al objetivo con horquilla', () => {
    // Bajando 0,1 kg al día con ruido
    const lista = pesadas('2026-11-27', 24, 85, -0.1).map((p, i) => ({ ...p, kg: p.kg + (i % 2 ? 0.3 : -0.3) }))
    const t = tendencia(lista, hoy)!
    expect(t.kgSemana).toBeCloseTo(-0.7, 1)
    const p = proyectar(t, 80, 0)!
    // De unos 82,6 kg a 80 a 0,7 kg por semana: unas 4 semanas
    expect(p.semanas).toBeGreaterThanOrEqual(3)
    expect(p.semanas).toBeLessThanOrEqual(5)
    expect(p.pronto <= p.fecha).toBe(true)
    expect(p.tarde && p.tarde >= p.fecha).toBe(true)
    // Gastando 700 kcal más a la semana se llega antes
    const extra = proyectar(t, 80, pendientePorKcalSemana(700))!
    expect(extra.fecha < p.fecha).toBe(true)
  })

  it('sin datos suficientes no hay tendencia; si no se va hacia el objetivo, no hay fecha', () => {
    expect(tendencia(pesadas('2026-12-18', 3, 80, -0.1), hoy)).toBeNull()
    const subiendo = tendencia(pesadas('2026-12-01', 20, 80, 0.05), hoy)!
    expect(proyectar(subiendo, 75)).toBeNull()
  })

  it('aviso si se baja más del 1 % por semana tres semanas seguidas', () => {
    const rapido = pesadas('2026-11-23', 27, 90, -0.2)
    expect(avisosPeso(rapido, 80, hoy).map((a) => a.tipo)).toContain('rapido')
    const estable = pesadas('2026-11-23', 27, 90, 0)
    expect(avisosPeso(estable, 80, hoy).map((a) => a.tipo)).toEqual(['estancado'])
    expect(avisosPeso(estable, null, hoy)).toEqual([])
  })
})

describe('semana', () => {
  it('resumen, kilos movidos y racha', () => {
    const lunes = '2026-12-07'
    const conSeries = sesionPrueba(lunes, 'pesas', {
      series: [
        { ejercicio: 'peso-muerto', variante: null, kg: 16, reps: 10, segundos: null, objetivo: 10 },
        { ejercicio: 'remo', variante: null, kg: 16, reps: 8, segundos: null, objetivo: 8 },
        { ejercicio: 'flexiones', variante: 2, kg: null, reps: 6, segundos: null, objetivo: 6 },
      ],
    })
    // El remo es por lados: cuenta dos veces
    expect(kgMovidos(conSeries)).toBe(16 * 10 + 16 * 8 * 2)
    const semana = [conSeries, sesionPrueba('2026-12-08', 'bici'), sesionPrueba('2026-12-09', 'pesas'), sesionPrueba('2026-12-11', 'pesas'), sesionPrueba('2026-12-12', 'bici')]
    const anterior = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-04', '2026-12-05'].map((f, i) => sesionPrueba(f, i % 2 ? 'bici' : 'pesas'))
    const db = basePrueba({
      sesiones: [...semana, ...anterior],
      pesadas: [
        { id: 'a', fecha: '2026-12-01', kg: 80, cintura: null },
        { id: 'b', fecha: '2026-12-08', kg: 79.6, cintura: null },
      ],
    })
    const r = resumenSemana(db, lunes)
    expect(r).toMatchObject({ pesas: 3, bici: 2, cumplida: true, minutos: 150, kcal: 1000 })
    expect(r.cambioPeso).toBeCloseTo(-0.4, 5)
    expect(fraseSemana(r)).toBe('Semana cumplida: 5 de 5 sesiones, 1.000 kcal y 0,4 kg menos')
    expect(racha(db, '2026-12-13')).toBe(2)
    // La semana en curso a medias no rompe la racha
    expect(racha(db, '2026-12-14')).toBe(2)
  })
})
