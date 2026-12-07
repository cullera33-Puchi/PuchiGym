import { describe, expect, it } from 'vitest'
import { DIAS_PRUEBA_BICI, PRUEBA_BICI, siguienteBici, tocaPruebaBici, vatiosMediosPrueba } from './bici'
import { tocaAvisoExportar } from './copias'
import { comparativaPruebas, evolucionEjercicio, mejoresMarcas, resumenMes, textoAnalisis } from './evolucion'
import { sumarDias } from './fechas'
import { estadoObjetivo, proyectar, type Tendencia } from './peso'
import { basePrueba, perfilPrueba, sesionPrueba } from './perfilPrueba'
import { siguientePesas } from './plan'
import { PROGRAMAS, programaDeNivel, sueltasDe, usaPesa } from './programas'
import type { SerieHecha } from './tipos'

const serie = (ejercicio: string, reps: number | null, kg: number | null = null, segundos: number | null = null): SerieHecha => ({ ejercicio, variante: 1, kg, reps, segundos, objetivo: 8 })

describe('evolución por ejercicio', () => {
  it('la mejor serie de cada sesión, en orden y sin las pruebas de nivel', () => {
    const sesiones = [
      sesionPrueba('2026-12-09', 'pesas', { plantilla: 'cal-b', series: [serie('sentadilla', 12), serie('sentadilla', 14)] }),
      sesionPrueba('2026-12-07', 'pesas', { plantilla: 'cal-a', series: [serie('sentadilla', 10), serie('flexiones', 5)] }),
      sesionPrueba('2026-12-08', 'pesas', { plantilla: 'prueba-cuerpo', series: [serie('sentadilla', 30)] }),
    ]
    expect(evolucionEjercicio(sesiones, 'sentadilla').map((p) => [p.fecha, p.valor])).toEqual([
      ['2026-12-07', 10],
      ['2026-12-09', 14],
    ])
  })

  it('con pesa manda el peso', () => {
    const s = sesionPrueba('2026-12-07', 'pesas', { plantilla: 'ini-a', series: [serie('sentadilla-goblet', 12, 12), serie('sentadilla-goblet', 8, 16)] })
    expect(evolucionEjercicio([s], 'sentadilla-goblet')[0]).toMatchObject({ valor: 8, kg: 16 })
  })

  it('de la primera prueba de nivel a la última', () => {
    const a = sesionPrueba('2026-11-01', 'pesas', { plantilla: 'prueba-cuerpo', series: [serie('flexiones', 4), serie('plancha', null, null, 20)] })
    const b = sesionPrueba('2026-12-01', 'pesas', { plantilla: 'prueba-cuerpo', series: [serie('flexiones', 9), serie('plancha', null, null, 45)] })
    expect(comparativaPruebas([b, a])).toEqual([
      { ejercicio: 'flexiones', primera: 4, ultima: 9, fechaPrimera: '2026-11-01', fechaUltima: '2026-12-01', segundos: false },
      { ejercicio: 'plancha', primera: 20, ultima: 45, fechaPrimera: '2026-11-01', fechaUltima: '2026-12-01', segundos: true },
    ])
    expect(comparativaPruebas([a])).toEqual([])
  })

  it('mejores marcas: nuevas si mejoran una anterior en las últimas 4 semanas (v0.10.0)', () => {
    const sesiones = [
      sesionPrueba('2026-10-20', 'pesas', { plantilla: 'cal-a', series: [serie('sentadilla', 10), serie('flexiones', 6)] }),
      sesionPrueba('2026-11-20', 'pesas', { plantilla: 'cal-a', series: [serie('sentadilla', 12), serie('flexiones', 5)] }),
      sesionPrueba('2026-12-01', 'pesas', { plantilla: 'cal-b', series: [serie('plancha', null, null, 40)] }),
    ]
    const m = mejoresMarcas(sesiones, '2026-12-07')
    expect(m.map((x) => [x.ejercicio, x.valor, x.fecha, x.nueva])).toEqual([
      ['sentadilla', 12, '2026-11-20', true],
      // La primera vez no es marca nueva; empeorar no cambia la marca
      ['plancha', 40, '2026-12-01', false],
      ['flexiones', 6, '2026-10-20', false],
    ])
    expect(m[1].segundos).toBe(true)
  })
})

describe('resumen del mes', () => {
  const db = basePrueba({
    sesiones: [
      sesionPrueba('2026-10-20', 'pesas', { plantilla: 'cal-a', series: [serie('flexiones', 5)] }),
      sesionPrueba('2026-11-03', 'pesas', { plantilla: 'cal-a', duracion_s: 1500, kcal: 120, series: [serie('flexiones', 6), serie('flexiones', 7)] }),
      sesionPrueba('2026-11-05', 'bici', { duracion_s: 1800, kcal: 250, bici: { vatios_medios: 90, guiada: null } as never }),
      sesionPrueba('2026-11-09', 'bici', { duracion_s: 1200, kcal: 150, bici: { vatios_medios: 100, guiada: null } as never }),
      sesionPrueba('2026-12-01', 'pesas', { plantilla: 'cal-b', series: [serie('flexiones', 12)] }),
    ],
    pesadas: [
      { id: 'a', fecha: '2026-11-02', kg: 90, cintura: null },
      { id: 'b', fecha: '2026-11-28', kg: 88, cintura: null },
    ],
  })

  it('cifras, mejoras frente a lo de antes y peso', () => {
    const r = resumenMes(db, '2026-11', '2026-12-07')
    expect(r).toMatchObject({ nombre: 'noviembre de 2026', desde: '2026-11-01', hasta: '2026-11-30', sesiones: 3, fuerza: 1, bici: 2, minutos: 75, kcal: 520, kgMovidos: 0, series: 2, vatiosMedios: 95 })
    expect(r.mejoras).toEqual([{ ejercicio: 'flexiones', antes: 5, ahora: 7, segundos: false }])
    expect(r.pesoInicio).toBe(90)
    // Media de 7 días: la última pesada va sola
    expect(r.pesoFin).toBe(88)
    // Semanas que empiezan en noviembre: lunes 2, 9, 16, 23 y 30
    expect(r.semanas).toBe(5)
  })

  it('el mes en curso llega hasta hoy', () => {
    expect(resumenMes(db, '2026-12', '2026-12-07')).toMatchObject({ hasta: '2026-12-07', sesiones: 1 })
  })

  it('el texto para Claude lleva el plan y los ejercicios; el peso, solo si se quiere', () => {
    const conPeso = basePrueba({ ...db, perfil: perfilPrueba({ material: 'cuerpo', programa_id: 'calistenia-inicio', objetivo_kg: 80 }) })
    const t = textoAnalisis(conPeso, '2026-12-07', true)
    expect(t).toContain('calistenia sin barra, sin pesa')
    expect(t).toContain('Peso objetivo: 80')
    expect(t).toContain('Flexiones')
    expect(textoAnalisis(conPeso, '2026-12-07', false)).not.toMatch(/[Pp]eso/)
  })
})

describe('sin pesa', () => {
  it('programas, sesiones sueltas y prueba de nivel sin pesa', () => {
    expect(programaDeNivel('principiante', 'cuerpo').id).toBe('calistenia-inicio')
    expect(programaDeNivel('intermedio', 'cuerpo').id).toBe('calistenia-fuerza')
    expect(programaDeNivel('avanzado', 'cuerpo').id).toBe('calistenia-alto')
    expect(programaDeNivel('principiante').material).toBe('pesa')
    expect(sueltasDe('cuerpo').some(usaPesa)).toBe(false)
    expect(sueltasDe('cuerpo').length).toBeGreaterThan(0)
    expect(PROGRAMAS.filter((p) => p.material === 'cuerpo')).toHaveLength(3)
    const perfil = perfilPrueba({ material: 'cuerpo', pesas: [], programa_id: 'calistenia-inicio' })
    const s = siguientePesas(perfil, [])
    expect(s.tipo === 'prueba' && s.plantilla.id).toBe('prueba-cuerpo')
    const hecha = sesionPrueba('2026-12-07', 'pesas', { plantilla: 'prueba-cuerpo' })
    const s2 = siguientePesas(perfil, [hecha])
    expect(s2.tipo === 'programa' && s2.plantilla.id).toBe('cal-a')
  })
})

describe('prueba de ritmo en la bici', () => {
  const bici = (fecha: string, plantilla = 'bici-continua-20') => sesionPrueba(fecha, 'bici', { plantilla })

  it('toca tras 4 sesiones y 4 semanas desde la anterior', () => {
    const cuatro = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'].map((f) => bici(f))
    expect(tocaPruebaBici(cuatro.slice(0, 3), '2026-12-07')).toBe(false)
    expect(tocaPruebaBici(cuatro, '2026-12-07')).toBe(true)
    expect(siguienteBici('principiante', cuatro, '2026-12-07').id).toBe(PRUEBA_BICI.id)
    // Hecha la prueba, hasta dentro de 4 semanas no vuelve a tocar
    const prueba = bici('2026-12-05', PRUEBA_BICI.id)
    const despues = [...cuatro, prueba, ...['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'].map((f) => bici(f))]
    expect(tocaPruebaBici(despues, '2026-12-12')).toBe(false)
    expect(tocaPruebaBici(despues, sumarDias('2026-12-05', DIAS_PRUEBA_BICI))).toBe(true)
    // La prueba no rompe la rotación de las sesiones guiadas
    expect(siguienteBici('principiante', [...cuatro, prueba]).id).toBe(siguienteBici('principiante', cuatro).id)
    // Una prueba dejada a medias no cuenta: sigue tocando
    const aMedias = { ...bici('2026-12-05', PRUEBA_BICI.id), incompleta: true }
    expect(tocaPruebaBici([...cuatro, aMedias], '2026-12-07')).toBe(true)
  })

  it('vatios medios de toda la prueba', () => {
    // 3 min suave y 2 min suave a 0,75 de 80 (60 W) y 15 min a 100 W
    expect(vatiosMediosPrueba(100, 80)).toBe(Math.round((60 * 300 + 100 * 900) / 1200))
  })
})

describe('aviso de copia', () => {
  it('a los 14 días sin exportar, salvo que se haya aplazado', () => {
    expect(tocaAvisoExportar(null, null, null, '2026-12-07')).toBe(false)
    expect(tocaAvisoExportar('2026-11-30', null, null, '2026-12-07')).toBe(false)
    expect(tocaAvisoExportar('2026-11-23', null, null, '2026-12-07')).toBe(true)
    expect(tocaAvisoExportar('2026-10-01', '2026-11-30T10:00:00.000Z', null, '2026-12-07')).toBe(false)
    expect(tocaAvisoExportar('2026-10-01', '2026-11-20T10:00:00.000Z', null, '2026-12-07')).toBe(true)
    expect(tocaAvisoExportar('2026-10-01', '2026-11-20T10:00:00.000Z', '2026-12-08', '2026-12-07')).toBe(false)
    // Cuenta el día del iPhone: exportado a las 00:30 del 24/11 en hora local (en España, aún el 23/11 en UTC)
    expect(tocaAvisoExportar('2026-10-01', new Date(2026, 10, 24, 0, 30).toISOString(), null, '2026-12-07')).toBe(false)
  })
})

describe('camino al peso objetivo', () => {
  const t = (kgSemana: number, actual = 90): Tendencia => ({ pendiente: kgSemana / 7, error: 0.005, actual, fecha: '2026-12-07', kgSemana, pctSemana: (kgSemana * 100) / actual, n: 10 })

  it('llegado, en camino, lento o parado', () => {
    expect(estadoObjetivo(t(-0.5, 80.1), 80, null)).toBe('llegado')
    expect(estadoObjetivo(t(-0.5), 80, null)).toBe('en camino')
    expect(estadoObjetivo(t(-0.1), 80, null)).toBe('lento')
    expect(estadoObjetivo(t(0.2), 80, null)).toBe('parado')
    // Con fecha: lento si llega después
    expect(estadoObjetivo(t(-0.5), 80, '2027-01-15')).toBe('lento')
    expect(estadoObjetivo(t(-0.5), 80, '2027-06-30')).toBe('en camino')
    // Bajando muy despacio (más de 3 años hasta el objetivo): lento, no parado
    expect(estadoObjetivo(t(-0.044), 80, null)).toBe('lento')
  })

  it('la fecha estimada se cuenta desde hoy, no desde la última pesada', () => {
    // Última pesada hace 15 días: lo que se ha bajado desde entonces ya cuenta y la fecha no sale en el pasado
    const vieja = { ...t(-0.5), fecha: '2026-11-22' }
    const p = proyectar(vieja, 89, 0, '2026-12-07')!
    expect(p.fecha >= '2026-12-07').toBe(true)
    expect(p.fecha).toBe(sumarDias('2026-12-07', Math.ceil((89 - (90 - (0.5 / 7) * 15)) / (-0.5 / 7))))
    // Si con la tendencia ya se habría llegado, la fecha es hoy
    expect(proyectar({ ...t(-0.5), fecha: '2026-11-01' }, 89, 0, '2026-12-07')?.fecha).toBe('2026-12-07')
  })
})
