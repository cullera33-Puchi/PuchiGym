import { describe, expect, it } from 'vitest'
import { subirNivel } from '../datos/operaciones'
import { MARCAS, evaluarMarcas, NIVEL_SIGUIENTE, textoHecho, ultimaPrueba } from './nivel'
import { basePrueba, perfilPrueba, sesionPrueba } from './perfilPrueba'
import { hayPrueba, siguientePesas } from './plan'
import { PRUEBA_MANCUERNA } from './programas'
import type { SerieHecha } from './tipos'

const serie = (ejercicio: string, variante: number, reps: number | null, segundos: number | null = null, kg: number | null = null): SerieHecha => ({ ejercicio, variante, kg, reps, segundos, objetivo: 0 })

describe('subir de nivel', () => {
  it('sin pesa: hacen falta todas las marcas, con la variante que piden', () => {
    const casi = [serie('flexiones', 3, 12), serie('sentadilla', 1, 30), serie('plancha', 1, null, 40)]
    const r = evaluarMarcas(casi, 'cuerpo', 'principiante')!
    expect(r.a).toBe('intermedio')
    expect(r.marcas.map((m) => m.conseguida)).toEqual([true, true, false])
    expect(r.lista).toBe(false)
    expect(evaluarMarcas([...casi, serie('plancha', 1, null, 50)], 'cuerpo', 'principiante')!.lista).toBe(true)
    // 15 flexiones de rodillas no valen para la marca de flexiones completas
    expect(evaluarMarcas([serie('flexiones', 2, 15)], 'cuerpo', 'principiante')!.marcas[0].conseguida).toBe(false)
  })

  it('de intermedio a avanzado y, en avanzado, nada', () => {
    const fuerte = [serie('flexiones', 4, 22), serie('sentadilla', 2, 45), serie('plancha', 1, null, 95)]
    expect(evaluarMarcas(fuerte, 'cuerpo', 'intermedio')).toMatchObject({ a: 'avanzado', lista: true })
    expect(evaluarMarcas(fuerte, 'cuerpo', 'avanzado')).toBeNull()
    expect(NIVEL_SIGUIENTE.avanzado).toBeNull()
  })

  it('con pesa cuenta también el peso', () => {
    const conPesa = [serie('flexiones', 3, 10), serie('sentadilla-goblet', 1, 15, null, 8), serie('peso-muerto', 1, 20, null, 16), serie('plancha', 1, null, 60)]
    const r = evaluarMarcas(conPesa, 'pesa', 'principiante')!
    expect(r.marcas.find((m) => m.marca.ejercicio === 'sentadilla-goblet')?.conseguida).toBe(false)
    expect(r.lista).toBe(false)
    conPesa[1] = serie('sentadilla-goblet', 1, 15, null, 16)
    expect(evaluarMarcas(conPesa, 'pesa', 'principiante')!.lista).toBe(true)
  })

  it('las marcas son de los ejercicios de su prueba de nivel', () => {
    expect(MARCAS.cuerpo.intermedio.map((m) => m.ejercicio)).toEqual(['flexiones', 'sentadilla', 'plancha'])
    expect(MARCAS.pesa.avanzado.map((m) => m.ejercicio)).toEqual(['flexiones', 'sentadilla-goblet', 'peso-muerto', 'plancha'])
    // Con mancuerna: los de su prueba y con kilos que una mancuerna de 10 a 15 kg permite
    const prueba = new Set(PRUEBA_MANCUERNA.bloques.flatMap((b) => b.items.map((it) => it.ejercicio)))
    for (const m of [...MARCAS.mancuerna.intermedio, ...MARCAS.mancuerna.avanzado]) {
      expect(prueba.has(m.ejercicio), m.ejercicio).toBe(true)
      expect(m.kg ?? 0, m.texto).toBeLessThanOrEqual(15)
    }
  })

  it('lo hecho en texto', () => {
    const r = evaluarMarcas([serie('flexiones', 2, 8), serie('plancha', 1, null, 30)], 'cuerpo', 'principiante')!
    expect(r.marcas.map(textoHecho)).toEqual(['8, de rodillas', 'Sin hacer', '30 s, completa'])
    expect(textoHecho(evaluarMarcas([serie('sentadilla', 1, 30)], 'cuerpo', 'principiante')!.marcas[1])).toBe('30, sentadilla libre')
  })

  it('la última prueba real del material', () => {
    const a = sesionPrueba('2026-11-02', 'pesas', { plantilla: 'prueba-cuerpo' })
    const b = sesionPrueba('2026-12-01', 'pesas', { plantilla: 'prueba-cuerpo' })
    const falsa = sesionPrueba('2026-12-05', 'pesas', { plantilla: 'prueba-cuerpo', prueba: true })
    const conPesa = sesionPrueba('2026-12-06', 'pesas', { plantilla: 'prueba' })
    expect(ultimaPrueba([b, a, falsa, conPesa], 'cuerpo')?.id).toBe(b.id)
    expect(ultimaPrueba([a], 'pesa')).toBeNull()
    // Una prueba dejada en el calentamiento, sin nada medido, no cuenta ni tapa la anterior
    const vacia = sesionPrueba('2026-12-07', 'pesas', { plantilla: 'prueba-cuerpo', series: [], incompleta: true })
    expect(ultimaPrueba([a, b, vacia], 'cuerpo')?.id).toBe(b.id)
    expect(hayPrueba([vacia], 'cuerpo')).toBe(false)
    // Terminada antes con algo medido, sí
    const aMedias = sesionPrueba('2026-12-06', 'pesas', { plantilla: 'prueba-cuerpo', incompleta: true })
    expect(hayPrueba([aMedias], 'cuerpo')).toBe(true)
  })

  it('subir cambia el nivel y el programa, sin otra prueba inicial', () => {
    const ahora = '2026-12-07T10:00:00.000Z'
    const db = basePrueba({ perfil: perfilPrueba({ material: 'cuerpo', pesas: [], programa_id: 'calistenia-inicio' }), sesiones: [sesionPrueba('2026-12-01', 'pesas', { plantilla: 'prueba-cuerpo' })] })
    const intermedio = subirNivel(db, ahora)
    expect(intermedio.perfil).toMatchObject({ nivel: 'intermedio', programa_id: 'calistenia-fuerza', programa_desde: ahora })
    const s = siguientePesas(intermedio.perfil!, intermedio.sesiones)
    expect(s.tipo === 'programa' && s.plantilla.id).toBe('cal-1')
    const avanzado = subirNivel(intermedio, ahora)
    expect(avanzado.perfil).toMatchObject({ nivel: 'avanzado', programa_id: 'calistenia-alto' })
    expect(() => subirNivel(avanzado, ahora)).toThrow('Ya estás en el nivel más alto')
    // Con pesa, al programa con pesa de ese nivel
    expect(subirNivel(basePrueba(), ahora).perfil?.programa_id).toBe('fuerza-y-fondo')
  })
})
