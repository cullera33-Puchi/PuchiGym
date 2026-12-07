import { describe, expect, it } from 'vitest'
import { corregirAyuno, guardarAyuno, marcarAyuno } from '../datos/operaciones'
import { AYUNO_INICIAL, calcularAyunos, estadoAyuno, HORA_MS, horasObjetivo, icsFinAyuno, msDe, rachaAyuno, semanaAyuno, textoDuracion, ventanaDe } from './ayuno'
import { basePrueba } from './perfilPrueba'
import type { AjustesAyuno, Apunte, BaseDatos } from './tipos'

const comida = (fecha: string, hora: string, rompe = true, id = `${fecha}-${hora}`): Apunte => ({
  id,
  fecha,
  hora,
  momento: 'otros',
  producto_id: null,
  nombre: rompe ? 'Comida' : 'Café solo',
  cantidad: 100,
  unidad: 'g',
  kcal: rompe ? 500 : 2,
  proteinas: 0,
  hidratos: 0,
  grasas: 0,
  rompe_ayuno: rompe,
})

const activo = (a: Partial<AjustesAyuno> = {}): AjustesAyuno => ({ ...AYUNO_INICIAL, activo: true, ...a })

function base(apuntes: Apunte[], a: Partial<AjustesAyuno> = {}, cambios: Partial<BaseDatos> = {}): BaseDatos {
  return basePrueba({ apuntes, ayuno: activo(a), ...cambios })
}

const iso = (fecha: string, hora: string) => new Date(msDe(fecha, hora)).toISOString()

describe('ayunos a partir de lo apuntado', () => {
  it('la última comida empieza el ayuno y la primera del día siguiente lo termina', () => {
    const db = base([comida('2026-12-01', '14:00'), comida('2026-12-01', '20:30'), comida('2026-12-01', '21:00', false), comida('2026-12-02', '07:00', false), comida('2026-12-02', '11:00'), comida('2026-12-02', '15:00')])
    const { hechos, abierto } = calcularAyunos(db, msDe('2026-12-02', '16:00'))
    expect(hechos).toHaveLength(1)
    expect(hechos[0]).toMatchObject({ fecha: '2026-12-01', horas: 14.5, objetivo: 14, cumplido: true, programado: true, inicioMano: false, finMano: false })
    expect(abierto).toMatchObject({ inicio: msDe('2026-12-02', '15:00'), mano: false })
  })

  it('entre comidas de un mismo día no hay ayuno; tampoco con un hueco de menos de 8 horas', () => {
    const db = base([comida('2026-12-01', '09:00'), comida('2026-12-01', '16:30'), comida('2026-12-01', '23:30'), comida('2026-12-02', '07:00')])
    expect(calcularAyunos(db, msDe('2026-12-02', '12:00')).hechos).toEqual([])
    // Nueve horas sin apuntar nada a mediodía no son un ayuno: la ventana aún no se había cerrado
    expect(calcularAyunos(base([comida('2026-12-01', '10:00'), comida('2026-12-01', '19:30')]), msDe('2026-12-01', '19:45')).hechos).toEqual([])
  })

  it('lo comido de madrugada es de la noche anterior', () => {
    const db = base([comida('2026-12-01', '20:00'), comida('2026-12-02', '01:00'), comida('2026-12-02', '15:30')])
    expect(calcularAyunos(db, msDe('2026-12-02', '16:00')).hechos[0]).toMatchObject({ fecha: '2026-12-01', horas: 14.5, cumplido: true })
  })

  it('a mano: empezar y terminar cuando la comida no se ha apuntado', () => {
    let db = base([comida('2026-12-01', '14:00')])
    db = marcarAyuno(db, 'inicio', iso('2026-12-01', '21:00'), msDe('2026-12-03', '00:00'), 'i')
    db = marcarAyuno(db, 'fin', iso('2026-12-02', '13:00'), msDe('2026-12-03', '00:00'), 'f')
    const { hechos, abierto } = calcularAyunos(db, msDe('2026-12-02', '14:00'))
    expect(hechos).toHaveLength(1)
    expect(hechos[0]).toMatchObject({ horas: 16, inicioMano: true, finMano: true, marcas: ['i', 'f'] })
    expect(abierto).toBeNull()
  })

  it('empezado a mano, una comida poco después vuelve a empezarlo desde ella', () => {
    let db = base([comida('2026-12-01', '21:30'), comida('2026-12-02', '11:30')])
    db = marcarAyuno(db, 'inicio', iso('2026-12-01', '20:00'), msDe('2026-12-03', '00:00'), 'i')
    const { hechos } = calcularAyunos(db, msDe('2026-12-02', '12:00'))
    expect(hechos).toHaveLength(1)
    expect(hechos[0]).toMatchObject({ inicio: msDe('2026-12-01', '21:30'), horas: 14, inicioMano: false })
  })

  it('14:10 dos semanas y después 16:8', () => {
    const a = activo({ horas: 14, cambio: { desde: '2026-12-15', horas: 16 } })
    expect(horasObjetivo(a, '2026-12-14')).toBe(14)
    expect(horasObjetivo(a, '2026-12-15')).toBe(16)
    // Ventana: se cierra a las 20:00 y se abre 10 horas antes con 14:10 y 8 con 16:8
    expect(ventanaDe(a, '2026-12-14').desde).toBe(msDe('2026-12-14', '10:00'))
    expect(ventanaDe(a, '2026-12-15').desde).toBe(msDe('2026-12-15', '12:00'))
    const db = base([comida('2026-12-15', '20:00'), comida('2026-12-16', '11:00')], { horas: 14, cambio: { desde: '2026-12-15', horas: 16 } })
    expect(calcularAyunos(db, msDe('2026-12-16', '12:00')).hechos[0]).toMatchObject({ horas: 15, objetivo: 16, cumplido: false })
  })
})

describe('estado del ayuno', () => {
  it('ventana abierta hasta la hora de la cena y ayunando después', () => {
    const db = base([comida('2026-12-01', '14:00')])
    expect(estadoAyuno(db, msDe('2026-12-01', '18:00'))).toEqual({ tipo: 'ventana', hasta: msDe('2026-12-01', '20:00'), ultimaComida: msDe('2026-12-01', '14:00') })
    const e = estadoAyuno(db, msDe('2026-12-01', '21:00'))
    expect(e).toMatchObject({ tipo: 'ayunando', inicio: msDe('2026-12-01', '14:00'), objetivo: 14, finPrevisto: msDe('2026-12-02', '04:00') })
  })

  it('una cena tarde empieza el ayuno al momento', () => {
    const db = base([comida('2026-12-01', '21:30')])
    expect(estadoAyuno(db, msDe('2026-12-01', '21:45'))).toMatchObject({ tipo: 'ayunando', finPrevisto: msDe('2026-12-02', '11:30') })
  })

  it('sin saber cuándo fue la última comida, se espera a que se empiece; apagado, nada', () => {
    expect(estadoAyuno(base([]), msDe('2026-12-01', '23:00'))).toEqual({ tipo: 'esperando' })
    expect(estadoAyuno(base([]), msDe('2026-12-01', '15:00'))).toMatchObject({ tipo: 'ventana', ultimaComida: null })
    expect(estadoAyuno(basePrueba({ apuntes: [comida('2026-12-01', '21:00')] }), msDe('2026-12-01', '23:00'))).toEqual({ tipo: 'apagado' })
  })

  it('empezado a mano cuenta aunque el ayuno esté apagado', () => {
    const db = marcarAyuno(basePrueba(), 'inicio', iso('2026-12-01', '20:00'), msDe('2026-12-01', '20:00'), 'i')
    expect(estadoAyuno(db, msDe('2026-12-01', '22:00'))).toMatchObject({ tipo: 'ayunando', mano: true, marca: 'i' })
  })
})

describe('semana, racha y correcciones', () => {
  // Del lunes 30 de noviembre al domingo 6 de diciembre de 2026, cena a las 20:00 y primera comida a las 10:30 (14,5 h)
  const dias = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07']
  const apuntes = dias.flatMap((f, i) => [...(i ? [comida(f, '10:30')] : []), comida(f, '20:00')])

  it('racha de días seguidos cumplidos, sin contar los días que no tocan', () => {
    const db = base(apuntes, { dias: [0, 1, 2, 3, 4] })
    const { hechos } = calcularAyunos(db, msDe('2026-12-07', '21:00'))
    expect(hechos).toHaveLength(7)
    // Del sábado 5 y el domingo 6 no se pide; el lunes 7 aún no ha terminado
    expect(rachaAyuno(db, hechos, '2026-12-07')).toBe(5)
    const semana = semanaAyuno(db, hechos, '2026-11-30')
    expect(semana.map((d) => d.programado)).toEqual([true, true, true, true, true, false, false])
    expect(semana.every((d) => d.cumplido)).toBe(true)
    // Un día que toca sin cumplir corta la racha
    const corta = base(apuntes.filter((a) => a.id !== '2026-12-03-10:30').concat(comida('2026-12-03', '07:00')), { dias: [0, 1, 2, 3, 4] })
    expect(rachaAyuno(corta, calcularAyunos(corta, msDe('2026-12-07', '21:00')).hechos, '2026-12-07')).toBe(2)
  })

  it('corregir las horas sustituye las marcas, sin comidas en medio', () => {
    const db = base([comida('2026-12-01', '19:00'), comida('2026-12-02', '12:00')])
    const ahora = msDe('2026-12-02', '13:00')
    const corregido = corregirAyuno(db, [], iso('2026-12-01', '19:30'), iso('2026-12-02', '11:30'), ahora)
    const { hechos } = calcularAyunos(corregido, ahora)
    expect(hechos.at(-1)).toMatchObject({ horas: 16, inicioMano: true, finMano: true })
    expect(() => corregirAyuno(db, [], iso('2026-12-01', '18:00'), iso('2026-12-02', '11:00'), ahora)).toThrow('19:00')
    expect(() => corregirAyuno(db, [], iso('2026-12-02', '11:00'), iso('2026-12-02', '10:00'), ahora)).toThrow('después')
    expect(() => marcarAyuno(db, 'fin', iso('2026-12-03', '10:00'), ahora)).toThrow('todavía')
  })

  it('protocolo: horas, días y hora de la cena válidos', () => {
    expect(() => guardarAyuno(basePrueba(), activo({ horas: 30 }))).toThrow('horas')
    expect(() => guardarAyuno(basePrueba(), activo({ dias: [] }))).toThrow('día')
    expect(() => guardarAyuno(basePrueba(), activo({ ventana_hasta: '8:00' }))).toThrow('hora')
    expect(guardarAyuno(basePrueba(), activo({ dias: [3, 1, 1] })).ayuno.dias).toEqual([1, 3])
  })

  it('textos y aviso de calendario', () => {
    expect(textoDuracion(14 * HORA_MS + 5 * 60000)).toBe('14 h 05 min')
    expect(textoDuracion(45 * 60000)).toBe('45 min')
    const ics = icsFinAyuno(Date.UTC(2026, 11, 2, 9, 0), Date.UTC(2026, 11, 1, 20, 0), 14)
    expect(ics).toContain('DTSTART:20261202T090000Z')
    expect(ics).toContain('BEGIN:VALARM')
    expect(ics.split('\r\n')[0]).toBe('BEGIN:VCALENDAR')
  })
})
