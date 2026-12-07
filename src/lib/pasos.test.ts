import { describe, expect, it } from 'vitest'
import { existeEjercicio } from './ejercicios'
import { crearPasos, estimarMinutos, kgPara, textoObjetivo, type PasoTrabajo } from './pasos'
import { perfilPrueba } from './perfilPrueba'
import { plantilla, PROGRAMAS, PRUEBA, PRUEBA_CUERPO, SUELTAS } from './programas'

const trabajos = (pasos: ReturnType<typeof crearPasos>) => pasos.filter((p): p is PasoTrabajo => p.tipo === 'trabajo')
const todas = [...PROGRAMAS.flatMap((p) => p.sesiones), ...SUELTAS, PRUEBA, PRUEBA_CUERPO]

describe('pasos del entreno', () => {
  const perfil = perfilPrueba()

  it('kilos por carga: con una pesa, siempre esa', () => {
    expect(kgPara('ligera', [16])).toBe(16)
    expect(kgPara('pesada', [16])).toBe(16)
    expect(kgPara('ligera', [24, 8, 16])).toBe(8)
    expect(kgPara('media', [24, 8, 16])).toBe(16)
    expect(kgPara('pesada', [24, 8, 16])).toBe(24)
    expect(kgPara(undefined, [16])).toBeNull()
  })

  it.each(todas.map((p) => [p.id, p] as const))('%s: pasos bien formados', (_id, p) => {
    const pasos = crearPasos(p, perfil)
    expect(pasos.length).toBeGreaterThan(0)
    expect(pasos[0].tipo).toBe('trabajo')
    expect(pasos.at(-1)?.tipo).toBe('trabajo')
    // Nunca dos descansos seguidos
    pasos.forEach((x, i) => i > 0 && expect(x.tipo === 'descanso' && pasos[i - 1].tipo === 'descanso').toBe(false))
    for (const t of trabajos(pasos)) {
      expect(existeEjercicio(t.ejercicio)).toBe(true)
      if (t.modo === 'reps' || t.modo === 'segundos' || t.modo === 'emom') expect(t.objetivo).toBeGreaterThan(0)
      expect(textoObjetivo(t)).not.toBe('')
    }
    const min = estimarMinutos(pasos)
    expect(min).toBeGreaterThanOrEqual(5)
    expect(min).toBeLessThanOrEqual(60)
  })

  it('las series alternas intercalan pesa y sin pesa', () => {
    const p = plantilla('ini-a')!
    const t = trabajos(crearPasos(p, perfil)).filter((x) => x.bloqueTipo === 'series')
    expect(t.length).toBeGreaterThan(2)
    // Dos seguidas del mismo ejercicio solo si el bloque tiene uno
    const seguidas = t.filter((x, i) => i > 0 && x.bloque === t[i - 1].bloque && x.ejercicio === t[i - 1].ejercicio)
    expect(seguidas).toHaveLength(0)
  })

  it('la pesa del usuario en los ejercicios con pesa y ninguna en los de cuerpo', () => {
    const t = trabajos(crearPasos(plantilla('ini-a')!, perfil))
    expect(t.find((x) => x.ejercicio === 'peso-muerto')?.kg).toBe(16)
    expect(t.find((x) => x.ejercicio === 'flexiones')?.kg).toBeNull()
  })

  it('la variante elegida de las flexiones se usa en la sesión', () => {
    const t = trabajos(crearPasos(plantilla('ini-a')!, perfilPrueba({ variantes: { flexiones: 3 } })))
    expect(t.filter((x) => x.ejercicio === 'flexiones').every((x) => x.variante === 3)).toBe(true)
  })

  it('la prueba de nivel pide el máximo y la plancha con cronómetro', () => {
    const t = trabajos(crearPasos(PRUEBA, perfil)).filter((x) => x.bloqueTipo === 'prueba')
    expect(t.map((x) => x.modo)).toEqual(['maximo', 'maximo', 'maximo', 'cronometro'])
    expect(t.every((x) => x.registrar)).toBe(true)
    // Con dos pesas, la sentadilla goblet y el peso muerto van con la pesada: las marcas piden 12 y 16 kg
    const dos = trabajos(crearPasos(PRUEBA, perfilPrueba({ pesas: [8, 16] })))
    expect(dos.find((x) => x.ejercicio === 'sentadilla-goblet')?.kg).toBe(16)
    expect(dos.find((x) => x.ejercicio === 'peso-muerto')?.kg).toBe(16)
  })

  it('el calentamiento no se guarda como series', () => {
    const t = trabajos(crearPasos(plantilla('ini-a')!, perfil))
    expect(t.filter((x) => x.bloqueTipo === 'tiempo').every((x) => !x.registrar)).toBe(true)
  })

  it('cada minuto: una cuenta atrás de 60 s por minuto', () => {
    const t = trabajos(crearPasos(plantilla('expres-10')!, perfil)).filter((x) => x.modo === 'emom')
    expect(t).toHaveLength(10)
    expect(t.every((x) => x.duracion === 60)).toBe(true)
  })
})
