import { describe, expect, it } from 'vitest'
import { configurarComida } from '../datos/operaciones'
import { gastoReal } from './alimentacion'
import { sumarDias } from './fechas'
import { proyectar, tendencia } from './peso'
import { basePrueba, perfilPrueba, sesionPrueba } from './perfilPrueba'
import {
  balanceComida,
  diasHasta,
  entrenoPrevisto,
  fechaParaPeso,
  kcalPorSesion,
  pesoTras,
  prevision,
  semanasCalorias,
  seriePrevision,
  simular,
  SIN_CAMBIO,
  textoBascula,
  textoCambio,
  textoDesglose,
  textoTodo,
} from './prevision'
import type { AjustesComida, Apunte, BaseDatos, Pesada, Sesion } from './tipos'

const HOY = '2026-12-07'
const AHORA = '2026-12-07T10:00:00.000Z'
const comida = (c: Partial<AjustesComida> = {}) => ({
  sexo: 'mujer' as const,
  nacimiento: 1996,
  altura_cm: 165,
  actividad: 'moderada' as const,
  ritmo_kg: 0.5,
  proteina_g_kg: 1.6,
  kcal_manual: null,
  supermercados: [],
  ...c,
})

const apunte = (fecha: string, kcal: number): Apunte => ({
  id: `a-${fecha}`,
  fecha,
  hora: '14:00',
  momento: 'comida',
  producto_id: null,
  nombre: 'Comida de casa',
  cantidad: 1,
  unidad: 'g',
  kcal,
  proteinas: 100,
  hidratos: 200,
  grasas: 70,
  rompe_ayuno: true,
})

/**
 * 4 semanas bajando `kgSemana` y comiendo `kcal` al día (o `reciente` en las 2 últimas), con objetivo de 75 kg
 * y, si se pide, una sesión de 200 kcal cada dos días
 */
interface Opciones { kcal?: number; reciente?: number; kgSemana?: number; sesiones?: boolean; objetivo?: number | null }
function conDatos({ kcal = 2000, reciente, kgSemana = -0.5, sesiones = false, objetivo = 75 }: Opciones = {}): BaseDatos {
  reciente ??= kcal
  const pesadas: Pesada[] = []
  for (let d = 28; d >= 1; d -= 2) pesadas.push({ id: `p${d}`, fecha: sumarDias(HOY, -d), kg: 80 - (kgSemana / 7) * d, cintura: null })
  const apuntes = Array.from({ length: 28 }, (_, i) => apunte(sumarDias(HOY, -1 - i), i < 14 ? reciente : kcal))
  const lista: Sesion[] = sesiones ? Array.from({ length: 14 }, (_, i) => sesionPrueba(sumarDias(HOY, -2 - 2 * i), i % 2 ? 'bici' : 'pesas', { kcal: 200 })) : []
  const base = basePrueba({ perfil: { ...perfilPrueba(), objetivo_kg: objetivo }, pesadas, apuntes, sesiones: lista })
  return configurarComida(base, comida(), AHORA)
}

describe('balance de energía: comida y entrenos', () => {
  it('sin entrenos hechos, lo comido da lo que dice la báscula y los entrenos salen del plan', () => {
    const p = prevision(conDatos(), HOY)!
    expect(p.modo).toBe('comida')
    expect(p.balance!.comido).toBe(2000)
    expect(p.balance!.medido).toBe(true)
    expect(p.comidaKg).toBeCloseTo(-0.5, 1)
    expect(p.entrenoDePlan).toBe(true)
    expect(p.entrenoKg).toBeLessThan(0)
    expect(p.kgSemana).toBeCloseTo(p.comidaKg! + p.entrenoKg!, 9)
    expect(p.cuadra).toBe(true)
    expect(textoBascula(p)).toBe('Tu báscula marca 0,5 kg menos por semana: cuadra con lo que apuntas.')
  })

  it('con entrenos, el gasto medido se reparte entre el gasto sin entrenar y los entrenos', () => {
    const db = conDatos({ sesiones: true })
    const real = gastoReal(db, HOY)!
    const p = prevision(db, HOY)!
    // 14 sesiones de 200 kcal en 28 días: 100 kcal al día
    expect(entrenoPrevisto(db, HOY)).toEqual({ kcalDia: 100, dePlan: false })
    expect(p.balance!.entreno).toBe(100)
    expect(p.balance!.base).toBe(real.gasto - 100)
    expect(p.entrenoKg).toBeCloseTo(-0.09, 2)
    expect(p.comidaKg).toBeCloseTo(-0.41, 2)
    expect(p.kgSemana).toBeCloseTo(-0.5, 1)
    expect(textoDesglose(p.comidaKg!, p.entrenoKg!)).toBe('0,41 kg por lo que comes y 0,09 kg por lo que entrenas')
  })

  it('con poco historial de entrenos se usa el plan de la semana', () => {
    const db = { ...conDatos(), sesiones: [sesionPrueba(sumarDias(HOY, -3), 'bici', { kcal: 300 })] }
    const e = entrenoPrevisto(db, HOY)
    expect(e.dePlan).toBe(true)
    const k = kcalPorSesion(db, HOY)
    expect(k.bici).toBe(300)
    const pf = db.perfil!
    expect(e.kcalDia).toBeCloseTo((pf.sesiones_pesas * k.fuerza + pf.sesiones_bici * k.bici) / 7, 5)
  })

  it('sin 5 días apuntados enteros no hay balance', () => {
    const db = conDatos()
    expect(balanceComida({ ...db, apuntes: db.apuntes.filter((a) => a.fecha < sumarDias(HOY, -10)) }, HOY)).toBeNull()
  })
})

describe('fecha prevista', () => {
  it('se llega más tarde que con una recta, porque al bajar se gasta menos, y con su horquilla', () => {
    const p = prevision(conDatos(), HOY)!
    expect(p.estado).toBe('llega')
    const l = p.llegada!
    const recta = Math.ceil((p.peso - 75) / (p.balance!.deficit / 7700))
    const dias = (f: string) => Math.round((Date.parse(f) - Date.parse(HOY)) / 86400000)
    expect(dias(l.fecha)).toBeGreaterThan(recta)
    expect(dias(l.fecha)).toBeLessThan(recta * 1.15)
    expect(l.pronto < l.fecha).toBe(true)
    expect(l.tarde! > l.fecha).toBe(true)
    // Un peso intermedio, antes
    expect(fechaParaPeso(p, 78, HOY)! < l.fecha).toBe(true)
  })

  it('comiendo por encima del gasto no se llega, y en el objetivo o sin objetivo no hay fecha', () => {
    expect(diasHasta(80, 75, 2000, 0, 2100)).toBeNull()
    expect(prevision(conDatos({ kcal: 3200, kgSemana: 0 }), HOY)!.estado).toBe('no llega')
    expect(prevision(conDatos({ objetivo: null }), HOY)!.estado).toBe('sin objetivo')
    const p = prevision(conDatos({ objetivo: 80.2 }), HOY)!
    expect(p.estado).toBe('en objetivo')
    expect(p.llegada).toBeNull()
  })

  it('el peso dibujado no pasa del objetivo y la horquilla rodea la previsión', () => {
    const p = prevision(conDatos(), HOY)!
    const serie = seriePrevision(p, HOY, p.llegada!.tarde!)
    expect(serie[0]).toMatchObject({ fecha: HOY, kg: p.peso })
    expect(serie.at(-1)!.kg).toBe(75)
    for (const x of serie) {
      expect(x.rapido).toBeLessThanOrEqual(x.kg + 1e-9)
      expect(x.lento).toBeGreaterThanOrEqual(x.kg - 1e-9)
      expect(x.kg).toBeGreaterThanOrEqual(75)
    }
    expect(pesoTras(80, 400, 2500, 0, 1900, 75)).toBe(75)
  })

  it('sin comida apuntada, la previsión es la de la báscula', () => {
    const db = { ...conDatos(), comida: null, apuntes: [] }
    const p = prevision(db, HOY)!
    const t = tendencia(db.pesadas, HOY)!
    expect(p.modo).toBe('bascula')
    expect(p.comidaKg).toBeNull()
    expect(p.kgSemana).toBeCloseTo(t.kgSemana, 5)
    expect(p.llegada!.fecha).toBe(proyectar(t, 75, 0, HOY)!.fecha)
    expect(textoBascula(p)).toBeNull()
    expect(prevision(basePrueba(), HOY)).toBeNull()
  })
})

describe('contraste con la báscula', () => {
  it('si lo comido en las 2 últimas semanas no cuadra con la báscula, se dice', () => {
    // Comía 1.500 y ahora 2.500: la media de 4 semanas da el gasto, y lo reciente baja menos que la báscula
    const p = prevision(conDatos({ kcal: 1500, reciente: 2500 }), HOY)!
    expect(p.cuadra).toBe(false)
    expect(p.kgSemana).toBeGreaterThan(p.bascula!)
    expect(textoBascula(p)).toMatch(/^Tu báscula marca 0,5 kg menos por semana, más de lo que sale con lo que apuntas/)
    const q = prevision(conDatos({ kcal: 2500, reciente: 1500 }), HOY)!
    expect(textoBascula(q)).toMatch(/menos de lo que sale con lo que apuntas\. Puede que falte algo por apuntar/)
  })
})

describe('¿Y si…?', () => {
  it('comer menos o entrenar más adelanta la fecha; sin cambios, igual', () => {
    const db = conDatos({ sesiones: true })
    const p = prevision(db, HOY)!
    const k = kcalPorSesion(db, HOY)
    expect(simular(p, SIN_CAMBIO, k, HOY)).toMatchObject({ llegada: p.llegada!.fecha, diferencia: 0 })
    const menos = simular(p, { kcalDia: -200, bici: 0, fuerza: 0 }, k, HOY)
    expect(menos.diferencia!).toBeGreaterThan(14)
    expect(menos.comidaKg!).toBeCloseTo(p.comidaKg! - (200 * 7) / 7700, 5)
    const bici = simular(p, { kcalDia: 0, bici: 1, fuerza: 0 }, k, HOY)
    expect(bici.entrenoKg!).toBeCloseTo(p.entrenoKg! - (k.bici * 1) / 7700, 5)
    expect(bici.diferencia!).toBeGreaterThan(0)
    const mas = simular(p, { kcalDia: 600, bici: 0, fuerza: 0 }, k, HOY)
    expect(mas.llegada).toBeNull()
    expect(mas.diferencia).toBeNull()
  })

  it('sin comida apuntada, el cambio se suma a la tendencia', () => {
    const p = prevision({ ...conDatos(), comida: null, apuntes: [] }, HOY)!
    const s = simular(p, { kcalDia: -300, bici: 0, fuerza: 0 }, { fuerza: 150, bici: 250 }, HOY)
    expect(s.kgSemana).toBeCloseTo(p.kgSemana - (300 * 7) / 7700, 5)
    expect(s.diferencia!).toBeGreaterThan(0)
  })
})

describe('semanas de calorías y textos', () => {
  it('lo comido y lo gastado por semanas, de la más antigua a la más reciente', () => {
    const db = conDatos({ sesiones: true })
    const s = semanasCalorias(db, HOY, 6)
    // 4 semanas completas con comida (la en curso aún no lleva 3 días)
    expect(s.map((x) => x.lunes)).toEqual(['2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30'])
    expect(s.every((x) => x.comido === 2000 && !x.enCurso)).toBe(true)
    // Pesaba más hace semanas: su gasto sin entrenar era algo mayor
    expect(s[0].base).toBeGreaterThan(s[3].base)
    expect(s[3].entreno).toBeGreaterThan(0)
  })

  it('textos del cambio y del desglose', () => {
    expect(textoCambio(-0.452)).toBe('0,45 kg menos')
    expect(textoCambio(0.1)).toBe('0,1 kg más')
    expect(textoCambio(0.001)).toBe('igual')
    expect(textoDesglose(-0.27, -0.18)).toBe('0,27 kg por lo que comes y 0,18 kg por lo que entrenas')
    expect(textoDesglose(-0.3, 0)).toBe('0,3 kg por lo que comes')
    expect(textoDesglose(0.1, -0.2)).toBe('lo que comes suma 0,1 kg y lo que entrenas resta 0,2 kg')
  })
})

describe('texto para Claude, todo junto', () => {
  it('entreno, alimentación y previsión con una sola pregunta; sin peso, sin previsión', () => {
    const db = conDatos({ sesiones: true })
    const t = textoTodo(db, HOY, true, Date.parse(AHORA))
    expect(t).toMatch(/^Analiza mi entreno, mi alimentación y mi peso\./)
    expect(t).toContain('ENTRENO\nEntreno en casa sin saltos')
    expect(t).toContain('ALIMENTACIÓN, LAS 4 ÚLTIMAS SEMANAS\nMi objetivo:')
    expect(t).toContain('PREVISIÓN DEL PESO\n- Media al día de las 2 últimas semanas: 2.000 kcal comidas')
    expect(t).toMatch(/Llegaría a 75,0 kg hacia el/)
    expect(t.match(/dime en pocas líneas/g)).toHaveLength(1)
    expect(t).not.toContain('Analiza mi alimentación')
    const sinPeso = textoTodo(db, HOY, false, Date.parse(AHORA))
    expect(sinPeso).not.toContain('PREVISIÓN')
    expect(sinPeso).not.toContain('Peso (media de 7 días)')
    expect(sinPeso).not.toContain('Llegaría')
  })
})
