import { describe, expect, it } from 'vitest'
import { crearPasos, type PasoDescanso, type PasoTrabajo } from './pasos'
import { perfilPrueba, sesionPrueba } from './perfilPrueba'
import { arregloMolestia, calcularProgresion, MAX_PROGRESION, sumarDescansos, varianteSiguiente, veredicto } from './progresion'
import { sugerirPesa } from './pesas'
import { plantilla, recortar } from './programas'
import { estimarMinutos } from './pasos'
import type { SerieHecha, Sesion } from './tipos'

const serie = (ejercicio: string, reps: number, objetivo: number): SerieHecha => ({ ejercicio, variante: null, kg: null, reps, segundos: null, objetivo })
const trabajos = (pasos: ReturnType<typeof crearPasos>) => pasos.filter((p): p is PasoTrabajo => p.tipo === 'trabajo')

describe('progresión por ejercicio', () => {
  it('veredicto: fácil, bien o duro', () => {
    expect(veredicto([serie('flexiones', 6, 6), serie('flexiones', 6, 6)], 'bien')).toBe('bien')
    expect(veredicto([serie('flexiones', 6, 6), serie('flexiones', 6, 6)], 'facil')).toBe('facil')
    expect(veredicto([serie('flexiones', 8, 6), serie('flexiones', 6, 6)], null)).toBe('facil')
    expect(veredicto([serie('flexiones', 8, 6), serie('flexiones', 5, 6)], null)).toBe('duro')
    expect(veredicto([serie('flexiones', 6, 6)], 'duro')).toBe('duro')
    expect(veredicto([serie('flexiones', 9, 0)], null)).toBeNull()
  })

  const sesion = (dia: number, reps: number, esfuerzo: Sesion['esfuerzo'] = 'bien') =>
    sesionPrueba(`2026-12-0${dia}`, 'pesas', { inicio: `2026-12-0${dia}T18:00:00.000Z`, plantilla: 'cal-a', esfuerzo, series: [serie('flexiones', reps, 6), serie('flexiones', reps, 6)] })

  it('dos sesiones fáciles seguidas suben un paso; dos duras lo bajan', () => {
    const perfil = perfilPrueba()
    const a = sesion(1, 8)
    const b = sesion(3, 8)
    expect(calcularProgresion(perfil, [a], a).cambios).toEqual([])
    const r = calcularProgresion(perfil, [a, b], b)
    expect(r.cambios).toEqual([{ ejercicio: 'flexiones', de: 0, a: 1 }])
    expect(r.progresion.flexiones).toEqual({ nivel: 1, desde: b.inicio })
    // Después del cambio, las sesiones anteriores ya no cuentan
    const c = sesion(5, 8)
    expect(calcularProgresion({ progresion: r.progresion }, [a, b, c], c).cambios).toEqual([])
    const d = sesion(6, 5)
    const e = sesion(7, 5)
    expect(calcularProgresion({ progresion: { flexiones: { nivel: 2, desde: '' } } }, [d, e], e).cambios).toEqual([{ ejercicio: 'flexiones', de: 2, a: 1 }])
  })

  it('no pasa del tope, no baja de cero y las pruebas de nivel no cuentan', () => {
    const a = sesion(1, 8)
    const b = sesion(3, 8)
    expect(calcularProgresion({ progresion: { flexiones: { nivel: MAX_PROGRESION, desde: '' } } }, [a, b], b).cambios).toEqual([])
    expect(calcularProgresion({ progresion: {} }, [sesion(1, 2), sesion(3, 2)], sesion(3, 2)).cambios).toEqual([])
    const p = { ...b, plantilla: 'prueba-cuerpo' }
    expect(calcularProgresion({ progresion: {} }, [a, p], p).cambios).toEqual([])
  })

  it('el objetivo sube con el paso: 2 repeticiones, 1 si es por lados, 5 segundos', () => {
    const p = plantilla('cal-a')!
    const base = trabajos(crearPasos(p, perfilPrueba()))
    const subido = trabajos(crearPasos(p, perfilPrueba({ progresion: { flexiones: { nivel: 2, desde: '' }, plancha: { nivel: 1, desde: '' } } })))
    const obj = (l: PasoTrabajo[], ej: string) => l.find((x) => x.ejercicio === ej && x.registrar)!.objetivo
    expect(obj(subido, 'flexiones')).toBe(obj(base, 'flexiones') + 4)
    expect(obj(subido, 'plancha')).toBe(obj(base, 'plancha') + 5)
    expect(obj(subido, 'sentadilla')).toBe(obj(base, 'sentadilla'))
    // El calentamiento no cambia
    expect(subido.filter((x) => !x.registrar).map((x) => x.objetivo)).toEqual(base.filter((x) => !x.registrar).map((x) => x.objetivo))
  })

  it('en el tope propone la variante siguiente, si la hay', () => {
    const tope = { flexiones: { nivel: MAX_PROGRESION, desde: '' } }
    expect(varianteSiguiente({ progresion: tope, variantes: { flexiones: 2 } }, 'flexiones')).toBe(3)
    expect(varianteSiguiente({ progresion: tope, variantes: { flexiones: 4 } }, 'flexiones')).toBeNull()
    expect(varianteSiguiente({ progresion: {}, variantes: { flexiones: 2 } }, 'flexiones')).toBeNull()
  })

  it('pesa siguiente cuando piernas y cadera están al tope con la última variante', () => {
    const perfil = perfilPrueba({ pesas: [16] })
    expect(sugerirPesa(perfil)).toBeNull()
    const tope = perfilPrueba({ pesas: [16], variantes: { 'sentadilla-goblet': 3 }, progresion: { 'sentadilla-goblet': { nivel: MAX_PROGRESION, desde: '' } } })
    expect(sugerirPesa(tope)).toBe(20)
    // Solo pesas que se venden: de 22 kg, la de 28 (no hay de 26)
    expect(sugerirPesa({ ...tope, pesas: [22] })).toBe(28)
    expect(sugerirPesa({ ...tope, pesas: [32] })).toBeNull()
    expect(sugerirPesa({ ...tope, material: 'cuerpo' })).toBeNull()
  })
})

describe('descansos a medida', () => {
  it('se suman y se limitan', () => {
    expect(sumarDescansos({ flexiones: 15 }, { flexiones: 15, sentadilla: -15 })).toEqual({ flexiones: 30, sentadilla: -15 })
    expect(sumarDescansos({ flexiones: 15 }, { flexiones: -15 })).toEqual({})
    expect(sumarDescansos({}, { flexiones: 500 })).toEqual({ flexiones: 120 })
  })

  it('el descanso después de un ejercicio lleva su ajuste, con un mínimo', () => {
    const p = plantilla('cal-a')!
    const descansos = (perfil = perfilPrueba()) => crearPasos(p, perfil).filter((x): x is PasoDescanso => x.tipo === 'descanso')
    const base = descansos()
    const ajustados = descansos(perfilPrueba({ descansos: { sentadilla: 30, flexiones: -60 } }))
    base.forEach((d, i) => {
      const a = ajustados[i]
      expect(a.tras).toBe(d.tras)
      if (d.cambio) expect(a.segundos).toBe(d.segundos)
      else if (d.tras === 'sentadilla') expect(a.segundos).toBe(d.segundos + 30)
      else if (d.tras === 'flexiones') expect(a.segundos).toBe(10)
      else expect(a.segundos).toBe(d.segundos)
    })
  })
})

describe('ejercicios que molestan', () => {
  const hoy = '2026-12-07'
  const molestias = [{ ejercicio: 'flexiones', hasta: '2026-12-20' }]

  it('variante más fácil si la hay; si no, otro ejercicio de otra zona', () => {
    expect(arregloMolestia('flexiones', 2, molestias, hoy)).toEqual({ tipo: 'variante', variante: 1 })
    expect(arregloMolestia('flexiones', 0, molestias, hoy)).toEqual({ tipo: 'recambio', ejercicio: 'bird-dog' })
    expect(arregloMolestia('flexiones', 2, molestias, '2026-12-21')).toBeNull()
    expect(arregloMolestia('sentadilla', 1, molestias, hoy)).toBeNull()
  })

  it('en los pasos: cambia el ejercicio y avisa de por qué', () => {
    const p = plantilla('cal-a')!
    const pasos = trabajos(crearPasos(p, perfilPrueba({ variantes: { flexiones: 0 }, molestias }), hoy)).filter((x) => x.registrar)
    expect(pasos.some((x) => x.ejercicio === 'flexiones')).toBe(false)
    const cambiado = pasos.find((x) => x.enLugarDe === 'flexiones')!
    expect(cambiado.ejercicio).toBe('bird-dog')
    expect(cambiado.objetivo).toBeGreaterThan(0)
    // La plancha (por tiempo) que molesta pasa a un ejercicio de repeticiones con su objetivo
    const plancha = trabajos(crearPasos(p, perfilPrueba({ molestias: [{ ejercicio: 'plancha', hasta: '2026-12-20' }] }), hoy)).find((x) => x.enLugarDe === 'plancha')!
    expect(plancha.modo).toBe('reps')
    expect(plancha.objetivo).toBe(8)
  })
})

describe('sesión corta', () => {
  it('unos 15 minutos y la misma sesión del programa', () => {
    for (const id of ['cal-a', 'cal-c', 'cal-c3', 'ini-a', 'int-3', 'cal-1']) {
      const p = plantilla(id)!
      const corta = recortar(p)
      expect(corta.id).toBe(p.id)
      const min = estimarMinutos(crearPasos(corta, perfilPrueba()))
      expect(min, id).toBeLessThan(estimarMinutos(crearPasos(p, perfilPrueba())))
      expect(min, id).toBeLessThanOrEqual(19)
    }
  })
})
