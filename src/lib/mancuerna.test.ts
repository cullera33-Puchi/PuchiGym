import { describe, expect, it } from 'vitest'
import { cambiarMaterial, guardarMancuerna, subirKgMancuerna } from '../datos/operaciones'
import { ejercicio } from './ejercicios'
import { crearPasos, DESCANSO_CAMBIO_PESO, type PasoDescanso, type PasoTrabajo } from './pasos'
import { basePrueba, perfilPrueba, sesionPrueba } from './perfilPrueba'
import { cuentaEnPlan, PLANTILLA_MOVILIDAD } from './plan'
import { kgMancuerna, pesoCercano, pesoSiguiente, pesosMancuerna, rangoMancuerna, sugerirPesa, textoMancuerna } from './pesas'
import { MAX_PROGRESION } from './progresion'
import { llevaMezcla, MEZCLAS_MANCUERNA, plantilla, programa, PRUEBA_MANCUERNA, sesionPara, SUELTAS } from './programas'

const MANCUERNA = [10, 12.5, 15]
const conMancuerna = (cambios = {}) => perfilPrueba({ material: 'mancuerna', pesas: [], mancuerna: MANCUERNA, programa_id: 'mancuerna-inicio', ...cambios })

describe('mancuerna regulable', () => {
  it('pesos de la mancuerna: de min a max, de paso en paso, con el máximo siempre', () => {
    expect(pesosMancuerna(10, 15, 2.5)).toEqual([10, 12.5, 15])
    expect(pesosMancuerna(10, 15, 2)).toEqual([10, 12, 14, 15])
    expect(pesosMancuerna(10, 10, 2.5)).toEqual([10])
    expect(pesosMancuerna(15, 10, 2.5)).toEqual([])
    expect(pesosMancuerna(10, 60, 2.5)).toEqual([])
    expect(pesosMancuerna(1, 50, 0.5)).toHaveLength(30)
    expect(rangoMancuerna([10, 12.5, 15])).toEqual({ min: 10, max: 15, paso: 2.5 })
    expect(textoMancuerna([10, 12.5, 15])).toBe('de 10 a 15 kg, de 2,5 en 2,5')
    expect(pesoCercano(13, MANCUERNA)).toBe(12.5)
  })

  it('kilos de cada ejercicio: los suyos o los de la carga del programa', () => {
    const p = conMancuerna()
    expect(kgMancuerna('mancuerna-goblet', 'media', p)).toBe(12.5)
    expect(kgMancuerna('mancuerna-rumano', 'pesada', p)).toBe(15)
    expect(kgMancuerna('mancuerna-press-suelo', 'ligera', p)).toBe(10)
    expect(kgMancuerna('mancuerna-goblet', 'media', { ...p, kg_mancuerna: { 'mancuerna-goblet': 15 } })).toBe(15)
    // Un peso guardado que ya no encaja va al más cercano
    expect(kgMancuerna('mancuerna-goblet', 'media', { ...p, kg_mancuerna: { 'mancuerna-goblet': 14 } })).toBe(15)
    expect(kgMancuerna('mancuerna-goblet', 'media', { ...p, mancuerna: [] })).toBeNull()
  })

  it('el entreno dice el peso antes del primer ejercicio con mancuerna y en cada cambio', () => {
    const p = conMancuerna()
    const ses = programa('mancuerna-inicio')!.sesiones[0]
    const pasos = crearPasos(ses, p, '2026-12-07')
    const trabajos = pasos.filter((x): x is PasoTrabajo => x.tipo === 'trabajo' && ejercicio(x.ejercicio).grupo === 'mancuerna')
    expect(trabajos.length).toBeGreaterThan(0)
    for (const t of trabajos) expect(t.kg, t.ejercicio).not.toBeNull()
    // Antes de cada cambio de peso, un descanso que dice a cuánto ponerla
    let actual: number | null = null
    for (let i = 0; i < pasos.length; i++) {
      const x = pasos[i]
      if (x.tipo !== 'trabajo' || ejercicio(x.ejercicio).grupo !== 'mancuerna' || x.kg === actual) continue
      const antes = pasos[i - 1] as PasoDescanso
      expect(antes.tipo, `paso ${i}`).toBe('descanso')
      expect(antes.kg).toBe(x.kg)
      if (actual !== null) expect(antes.segundos).toBeGreaterThanOrEqual(DESCANSO_CAMBIO_PESO)
      actual = x.kg
    }
    // Los descansos sin cambio de peso no dicen nada
    const avisos = pasos.filter((x) => x.tipo === 'descanso' && x.kg !== undefined).length
    expect(avisos).toBeLessThan(pasos.filter((x) => x.tipo === 'descanso').length)
  })

  it('la prueba de nivel con mancuerna usa la carga del programa, no los kilos subidos', () => {
    const p = conMancuerna({ kg_mancuerna: { 'mancuerna-goblet': 10 } })
    const goblet = crearPasos(PRUEBA_MANCUERNA, p).find((x): x is PasoTrabajo => x.tipo === 'trabajo' && x.ejercicio === 'mancuerna-goblet')!
    expect(goblet.kg).toBe(15)
  })

  it('subir de peso: primero el peso, con el máximo la variante, y al final la pesa rusa', () => {
    const tope = { nivel: MAX_PROGRESION, desde: '2026-12-01T00:00:00.000Z' }
    const p = conMancuerna({ progresion: { 'mancuerna-goblet': tope } })
    expect(pesoSiguiente(p, 'mancuerna-goblet', 12.5)).toBe(15)
    expect(pesoSiguiente(p, 'mancuerna-goblet', 15)).toBeNull()
    expect(pesoSiguiente(conMancuerna(), 'mancuerna-goblet', 12.5)).toBeNull()
    expect(pesoSiguiente(p, 'flexiones', 12.5)).toBeNull()
    // Piernas al máximo de peso, de variante y de progresión: la pesa rusa que sigue a 15 kg
    const ultima = (ejercicio('mancuerna-goblet').variantes?.length ?? 1) - 1
    expect(sugerirPesa({ ...p, variantes: { 'mancuerna-goblet': ultima }, kg_mancuerna: { 'mancuerna-goblet': 15 } })).toBe(16)
    expect(sugerirPesa({ ...p, variantes: { 'mancuerna-goblet': ultima }, kg_mancuerna: { 'mancuerna-goblet': 12.5 } })).toBeNull()
    expect(sugerirPesa(conMancuerna())).toBeNull()
  })

  it('subir el peso de un ejercicio: lo guarda y su progresión empieza de cero', () => {
    const db = basePrueba({ perfil: conMancuerna({ progresion: { 'mancuerna-goblet': { nivel: 3, desde: '2026-12-01T00:00:00.000Z' } } }) })
    const r = subirKgMancuerna(db, 'mancuerna-goblet', 15, '2026-12-07T10:00:00.000Z')
    expect(r.perfil!.kg_mancuerna['mancuerna-goblet']).toBe(15)
    expect(r.perfil!.progresion['mancuerna-goblet']).toEqual({ nivel: 0, desde: '2026-12-07T10:00:00.000Z' })
    expect(() => subirKgMancuerna(db, 'mancuerna-goblet', 14)).toThrow('no admite')
    expect(() => subirKgMancuerna(db, 'sentadilla-goblet', 15)).toThrow('no es con mancuerna')
  })

  it('cambiar la mancuerna recoloca los kilos guardados en el peso más cercano', () => {
    const db = basePrueba({ perfil: conMancuerna({ kg_mancuerna: { 'mancuerna-goblet': 12.5 } }) })
    expect(guardarMancuerna(db, [10, 12, 14, 16]).perfil!.kg_mancuerna['mancuerna-goblet']).toBe(12)
    expect(() => guardarMancuerna(db, [])).toThrow('mancuerna')
  })

  it('pasar a la mancuerna pide sus pesos y cambia al programa de su nivel', () => {
    const db = basePrueba()
    expect(() => cambiarMaterial(db, 'mancuerna')).toThrow('pesos de tu mancuerna')
    const r = cambiarMaterial(db, 'mancuerna', '2026-12-07T10:00:00.000Z', { mancuerna: MANCUERNA })
    expect(r.perfil).toMatchObject({ material: 'mancuerna', mancuerna: MANCUERNA, programa_id: 'mancuerna-inicio', programa_desde: '2026-12-07T10:00:00.000Z' })
    // Las pesas rusas se conservan para cuando se vuelva a ellas
    expect(r.perfil!.pesas).toEqual([16])
    const intermedio = cambiarMaterial(basePrueba({ perfil: perfilPrueba({ nivel: 'intermedio', programa_id: 'fuerza-y-fondo' }) }), 'mancuerna', undefined, { mancuerna: MANCUERNA })
    expect(intermedio.perfil!.programa_id).toBe('mancuerna-fuerza')
  })
})

describe('mancuerna en la calistenia', () => {
  const cuerpo = (cambios = {}) => perfilPrueba({ material: 'cuerpo', pesas: [], mancuerna: MANCUERNA, mezclar_mancuerna: true, programa_id: 'calistenia-inicio', ...cambios })

  it('las sesiones del programa llevan un bloque de mancuerna antes de los estiramientos, por turnos', () => {
    const prog = programa('calistenia-inicio')!
    const a = sesionPara(prog.sesiones[0], cuerpo())
    const b = sesionPara(prog.sesiones[1], cuerpo())
    expect(a.bloques).toHaveLength(prog.sesiones[0].bloques.length + 1)
    expect(a.bloques.at(-2)).toBe(MEZCLAS_MANCUERNA[0])
    expect(b.bloques.at(-2)).toBe(MEZCLAS_MANCUERNA[1])
    expect(a.bloques.at(-1)!.tipo).toBe('tiempo')
    expect(a.id).toBe(prog.sesiones[0].id)
  })

  it('sin la mezcla, sin mancuerna, con otro material o fuera del programa, la sesión no cambia', () => {
    const s = programa('calistenia-inicio')!.sesiones[0]
    expect(llevaMezcla(s, cuerpo())).toBe(true)
    expect(sesionPara(s, cuerpo({ mezclar_mancuerna: false }))).toBe(s)
    expect(sesionPara(s, cuerpo({ mancuerna: [] }))).toBe(s)
    expect(sesionPara(s, cuerpo({ material: 'mancuerna' }))).toBe(s)
    expect(sesionPara(s, null)).toBe(s)
    for (const suelta of SUELTAS) expect(sesionPara(suelta, cuerpo())).toBe(suelta)
    expect(sesionPara(plantilla('prueba-cuerpo')!, cuerpo())).toBe(plantilla('prueba-cuerpo'))
  })

  it('el bloque añadido usa los kilos de la mancuerna', () => {
    const s = sesionPara(programa('calistenia-inicio')!.sesiones[0], cuerpo())
    const remo = crearPasos(s, cuerpo()).find((x): x is PasoTrabajo => x.tipo === 'trabajo' && x.ejercicio === 'mancuerna-remo')!
    expect(remo.kg).toBe(12.5)
  })

  it('la mezcla pide los pesos de la mancuerna', () => {
    expect(() => guardarMancuerna(basePrueba({ perfil: cuerpo() }), [])).toThrow('mancuerna')
  })
})

describe('movilidad en el plan', () => {
  it('la sesión de movilidad no cuenta como sesión de fuerza', () => {
    expect(cuentaEnPlan(sesionPrueba('2026-12-07', 'pesas', { plantilla: PLANTILLA_MOVILIDAD }))).toBe(false)
    expect(cuentaEnPlan(sesionPrueba('2026-12-07', 'pesas'))).toBe(true)
    expect(cuentaEnPlan(sesionPrueba('2026-12-07', 'bici'))).toBe(true)
  })
})
