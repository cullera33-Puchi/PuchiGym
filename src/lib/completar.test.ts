import { describe, expect, it } from 'vitest'
import { guardarSesion, marcarCompleta, ErrorDatos } from '../datos/operaciones'
import { kcalPesas, PESO_POR_DEFECTO } from './calorias'
import { completarSesion, pasosDeSesion, pesoDelDia, sePuedeCompletar } from './completar'
import { seriesDe } from './enCurso'
import { mejoresMarcas } from './evolucion'
import { estimarSegundos } from './pasos'
import { basePrueba, perfilPrueba, sesionPrueba } from './perfilPrueba'
import { calcularProgresion, veredictosSesion } from './progresion'
const PLANTILLA_PRUEBA = 'prueba'

const perfil = perfilPrueba()
const PLANTILLA = 'expres-10'

describe('marcar como completa (v0.14.0)', () => {
  it('apunta lo que faltaba con su objetivo, a mano, y el tiempo de la sesión entera', () => {
    // Terminada a los 3 minutos sin ninguna serie, como la del usuario
    const s = sesionPrueba('2026-12-09', 'pesas', { plantilla: PLANTILLA, series: [], duracion_s: 180, tiempos: { fuerza: 0, circuito: 0, suave: 180 }, kcal: 12, incompleta: true })
    const pasos = pasosDeSesion(s, perfil)!
    expect(pasos.length).toBeGreaterThan(0)
    const { sesion, anadidas } = completarSesion(s, pasos, 80)
    expect(anadidas).toBe(seriesDe(pasos))
    expect(sesion.series).toHaveLength(seriesDe(pasos))
    expect(sesion.series.every((x) => x.a_mano && (x.reps ?? x.segundos) === x.objetivo)).toBe(true)
    expect(sesion.incompleta).toBe(false)
    // Cada tipo de bloque, el de la sesión entera o lo hecho si fue más (aquí, los 3 minutos suaves)
    const t = sesion.tiempos!
    expect(sesion.duracion_s).toBe(Math.round(t.fuerza + t.circuito + t.suave))
    expect(sesion.duracion_s).toBeGreaterThanOrEqual(estimarSegundos(pasos))
    expect(t.suave).toBeGreaterThanOrEqual(180)
    expect(sesion.kcal).toBe(kcalPesas(sesion.tiempos!, 80))
    expect(sesion.kcal).toBeGreaterThan(s.kcal)
    // Lo que no cambia
    expect(sesion).toMatchObject({ id: s.id, fecha: s.fecha, inicio: s.inicio, plantilla: PLANTILLA, esfuerzo: s.esfuerzo })
  })

  it('las series hechas se quedan como están y solo se añade lo que faltaba', () => {
    const base = sesionPrueba('2026-12-09', 'pesas', { plantilla: PLANTILLA, series: [] })
    const pasos = pasosDeSesion(base, perfil)!
    const primera = pasos.find((p) => p.tipo === 'trabajo' && p.registrar)!
    if (primera.tipo !== 'trabajo') throw new Error('sin trabajo')
    const hecha = { ejercicio: primera.ejercicio, variante: primera.variante, kg: primera.kg, reps: 3, segundos: null, objetivo: primera.objetivo }
    const s = { ...base, series: [hecha], incompleta: true }
    const { sesion, anadidas } = completarSesion(s, pasos, 80)
    expect(anadidas).toBe(seriesDe(pasos) - 1)
    expect(sesion.series[0]).toEqual(hecha)
    expect(sesion.series.filter((x) => !x.a_mano)).toHaveLength(1)
    // Lo hecho no se pierde aunque ya no esté en la sesión
    const otra = { ejercicio: 'zzz', variante: null, kg: null, reps: 5, segundos: null, objetivo: 5 }
    expect(completarSesion({ ...s, series: [hecha, otra] }, pasos, 80).sesion.series.at(-1)).toEqual(otra)
  })

  it('una sesión entera no se ofrece; una terminada antes, sí', () => {
    const base = sesionPrueba('2026-12-09', 'pesas', { plantilla: PLANTILLA, series: [] })
    const pasos = pasosDeSesion(base, perfil)!
    const entera = completarSesion(base, pasos, 80).sesion
    expect(sePuedeCompletar(entera, pasos, 80)).toBeNull()
    expect(sePuedeCompletar(base, pasos, 80)).not.toBeNull()
    expect(sePuedeCompletar(base, null, 80)).toBeNull()
  })

  it('las pruebas de nivel y la bici no se completan a mano', () => {
    expect(pasosDeSesion(sesionPrueba('2026-12-09', 'pesas', { plantilla: PLANTILLA_PRUEBA }), perfil)).toBeNull()
    expect(pasosDeSesion(sesionPrueba('2026-12-09', 'bici'), perfil)).toBeNull()
    const bici = sesionPrueba('2026-12-09', 'bici')
    expect(() => marcarCompleta(guardarSesion(basePrueba(), bici), bici.id)).toThrow(ErrorDatos)
    const prueba = sesionPrueba('2026-12-09', 'pesas', { plantilla: PLANTILLA_PRUEBA })
    expect(() => marcarCompleta(guardarSesion(basePrueba(), prueba), prueba.id)).toThrow('no se puede completar')
  })

  it('con el peso de ese día', () => {
    const pesadas = [
      { id: 'a', fecha: '2026-12-01', kg: 90, cintura: null },
      { id: 'b', fecha: '2026-12-08', kg: 88, cintura: null },
      { id: 'c', fecha: '2026-12-15', kg: 86, cintura: null },
    ]
    expect(pesoDelDia(pesadas, '2026-12-09')).toBe(88)
    expect(pesoDelDia(pesadas, '2026-11-01')).toBe(90)
    expect(pesoDelDia([], '2026-12-09')).toBe(PESO_POR_DEFECTO)
    const s = sesionPrueba('2026-12-09', 'pesas', { plantilla: PLANTILLA, series: [], incompleta: true })
    const db = marcarCompleta(guardarSesion(basePrueba({ pesadas }), s), s.id)
    const c = db.sesiones[0]
    expect(c.kcal).toBe(kcalPesas(c.tiempos!, 88))
    expect(c.series.length).toBeGreaterThan(0)
    // El perfil (progresión) no cambia
    expect(db.perfil).toEqual(basePrueba().perfil)
  })

  it('lo apuntado a mano no cuenta para subir ni como marca', () => {
    const s = sesionPrueba('2026-12-09', 'pesas', { plantilla: PLANTILLA, series: [], esfuerzo: 'facil' })
    const c = completarSesion(s, pasosDeSesion(s, perfil)!, 80).sesion
    expect(veredictosSesion(c).size).toBe(0)
    const otra = { ...c, id: 'otra', inicio: '2026-12-10T18:00:00.000Z', fecha: '2026-12-10' }
    expect(calcularProgresion(perfil, [c, otra], otra).cambios).toEqual([])
    expect(mejoresMarcas([c], '2026-12-09')).toEqual([])
  })
})
