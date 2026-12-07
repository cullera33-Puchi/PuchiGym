import { describe, expect, it } from 'vitest'
import { migrar } from '../datos/archivo'
import { actualizarComida, configurarComida } from '../datos/operaciones'
import { gastoReal, proyeccionComida, propuestaAjuste, semanasComida, textoAlimentacion, umbralDiaEntero } from './alimentacion'
import { crearDatosPrueba } from './datosPrueba'
import { sumarDias } from './fechas'
import { objetivoComida } from './nutricion'
import { basePrueba, perfilPrueba } from './perfilPrueba'
import type { AjustesComida, Apunte, BaseDatos, Pesada } from './tipos'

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

const apunte = (fecha: string, kcal: number, i = 0): Apunte => ({
  id: `a-${fecha}-${i}`,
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
 * 4 semanas comiendo `kcal` al día y bajando `kgSemana` a la semana: el gasto real es lo comido más lo que se
 * pierde (0,5 kg a la semana son 550 kcal al día)
 */
function conDatos({ kcal = 2000, kgSemana = -0.5, dias = 28, c = {} as Partial<AjustesComida> } = {}): BaseDatos {
  const pesadas: Pesada[] = []
  for (let d = 28; d >= 1; d -= 2) pesadas.push({ id: `p${d}`, fecha: sumarDias(HOY, -d), kg: 80 - (kgSemana / 7) * d, cintura: null })
  const apuntes = Array.from({ length: dias }, (_, i) => apunte(sumarDias(HOY, -1 - i), kcal))
  const base = basePrueba({ perfil: { ...perfilPrueba(), objetivo_kg: 75 }, pesadas, apuntes })
  return configurarComida(base, comida(c), AHORA)
}

describe('gasto real (objetivo adaptativo)', () => {
  it('se mide con lo comido y la tendencia del peso desde 14 días enteros', () => {
    const r = gastoReal(conDatos(), HOY)
    expect(r).not.toBeNull()
    expect(r!.ingesta).toBe(2000)
    expect(r!.dias).toBe(28)
    expect(r!.kgSemana).toBeCloseTo(-0.5, 5)
    expect(r!.gasto).toBeGreaterThanOrEqual(2545)
    expect(r!.gasto).toBeLessThanOrEqual(2555)
    expect(r!.limitado).toBe(false)
    expect(gastoReal(conDatos({ dias: 13 }), HOY)).toBeNull()
  })

  it('los días a medias no cuentan y un gasto fuera de lo razonable se queda en el límite', () => {
    expect(umbralDiaEntero(1800)).toBe(800)
    expect(umbralDiaEntero(2500)).toBe(1000)
    const medias = conDatos()
    const conMedias = { ...medias, apuntes: [...medias.apuntes, apunte(sumarDias(HOY, -40), 300)].map((a, i) => (i < 20 ? { ...a, kcal: 500 } : a)) }
    expect(gastoReal(conMedias, HOY)).toBeNull()
    const r = gastoReal(conDatos({ kcal: 4000 }), HOY)
    expect(r!.limitado).toBe(true)
    expect(r!.factor).toBe(1.3)
  })

  it('propone el ajuste, no lo aplica solo y no vuelve a proponer hasta pasada una semana', () => {
    const db = conDatos()
    const antes = objetivoComida(db, HOY)!
    const p = propuestaAjuste(db, HOY)!
    expect(p.kcalActual).toBe(antes.kcal)
    expect(p.kcalNuevo).toBeGreaterThan(antes.kcal)
    expect(objetivoComida(db, HOY)!.factor).toBeNull()
    // Aceptado: el gasto pasa a ser el medido
    const ajustado = actualizarComida(db, { ajuste: { factor: p.real.factor, fecha: HOY } })
    const o = objetivoComida(ajustado, HOY)!
    expect(o.factor).toBe(p.real.factor)
    expect(Math.abs(o.total - p.real.gasto)).toBeLessThanOrEqual(1)
    expect(o.kcal).toBe(p.kcalNuevo)
    expect(propuestaAjuste(ajustado, HOY)).toBeNull()
    // Descartado: sigue con la fórmula y se vuelve a mirar a la semana
    const descartado = actualizarComida(db, { ajuste: { factor: null, fecha: HOY } })
    expect(objetivoComida(descartado, HOY)!.factor).toBeNull()
    expect(propuestaAjuste(descartado, HOY)).toBeNull()
    expect(propuestaAjuste({ ...descartado, comida: { ...descartado.comida!, ajuste: { factor: null, fecha: sumarDias(HOY, -7) } } }, HOY)).not.toBeNull()
  })

  it('sin propuesta con el objetivo a mano o si la diferencia es pequeña', () => {
    expect(propuestaAjuste(conDatos({ c: { kcal_manual: 1800 } }), HOY)).toBeNull()
    const formula = objetivoComida(conDatos(), HOY)!.formula
    // Comiendo lo que dice la fórmula y con el peso estable, no hay nada que ajustar
    expect(propuestaAjuste(conDatos({ kcal: formula, kgSemana: 0 }), HOY)).toBeNull()
  })

  it('cambiar la actividad, la edad, la altura o el sexo quita el ajuste; el ritmo o la proteína, no', () => {
    const db = actualizarComida(conDatos(), { ajuste: { factor: 1.1, fecha: HOY } })
    expect(configurarComida(db, comida({ ritmo_kg: 0.25, proteina_g_kg: 2 }), AHORA).comida!.ajuste).toEqual({ factor: 1.1, fecha: HOY })
    expect(configurarComida(db, comida({ actividad: 'alta' }), AHORA).comida!.ajuste).toBeNull()
    expect(() => actualizarComida(db, { ajuste: { factor: 2, fecha: HOY } })).toThrow()
  })

  it('los archivos del esquema 5 llegan sin ajuste', () => {
    const viejo = { ...conDatos(), esquema: 5, comida: { ...conDatos().comida!, ajuste: undefined } }
    expect(migrar(JSON.parse(JSON.stringify(viejo))).comida!.ajuste).toBeNull()
  })
})

describe('proyección con lo que se come', () => {
  it('kilos por semana y fecha de llegada con lo comido y con el objetivo', () => {
    const p = proyeccionComida(conDatos(), HOY)!
    expect(p.medido).toBe(true)
    expect(p.ingesta).toBe(2000)
    expect(p.kgSemana).toBeCloseTo(-0.5, 1)
    // Del peso actual (algo más de 80 kg) a 75 kg a medio kilo por semana: unas 10 semanas
    const semanas = (Date.parse(p.llegada!) - Date.parse(HOY)) / 86400000 / 7
    expect(semanas).toBeGreaterThan(9)
    expect(semanas).toBeLessThan(12)
    expect(p.kgSemanaObjetivo).toBeLessThan(0)
  })
  it('con pocos días apuntados no hay proyección; si no se baja, no hay fecha', () => {
    expect(proyeccionComida(conDatos({ dias: 4 }), HOY)).toBeNull()
    const sube = proyeccionComida(conDatos({ kcal: 3000, kgSemana: 0 }), HOY)!
    expect(sube.kgSemana).toBeGreaterThan(0)
    expect(sube.llegada).toBeNull()
  })
})

describe('semanas y análisis de la alimentación', () => {
  it('los datos de prueba llenan las semanas, la proyección y el gasto real', () => {
    const db = crearDatosPrueba(configurarComida(basePrueba({ perfil: { ...perfilPrueba(), objetivo_kg: 75 } }), comida(), AHORA), HOY)
    expect(semanasComida(db, HOY, 4, Date.parse(AHORA)).length).toBeGreaterThanOrEqual(3)
    expect(proyeccionComida(db, HOY)).not.toBeNull()
    expect(gastoReal(db, HOY)).not.toBeNull()
  })
  it('medias por semana de los días enteros', () => {
    const s = semanasComida(conDatos(), HOY, 4, Date.parse(AHORA))
    expect(s.length).toBe(4)
    // El 7 de diciembre de 2026 es lunes: la semana en curso aún no tiene días
    expect(s[0].lunes).toBe('2026-11-30')
    expect(s[0]).toMatchObject({ dias: 7, kcal: 2000, proteinas: 100 })
  })
  it('el texto lleva medias, lo repetido, cada día, entrenos y el peso solo si se pide; nada personal', () => {
    const t = textoAlimentacion(conDatos(), 2, HOY, true, Date.parse(AHORA))
    expect(t).toContain('últimas 2 semanas (del 23 nov al 6 dic)')
    expect(t).toContain('Comida de casa: 14 veces, 2.000 kcal de media')
    expect(t).toContain('Días apuntados enteros: 14 de 14')
    expect(t).toContain('Media al día: 2.000 kcal, 100 g de proteína')
    expect(t).toContain('Comida de casa: 14 veces')
    expect(t).toContain('Peso (media de 7 días)')
    expect(t).toContain('Peso objetivo: 75 kg')
    expect(t).not.toMatch(/años|altura|mujer|hombre|1996|165/)
    const sinPeso = textoAlimentacion(conDatos(), 4, HOY, false, Date.parse(AHORA))
    expect(sinPeso).not.toContain('Peso')
    expect(sinPeso).toContain('Días apuntados enteros: 28 de 28')
  })
})
