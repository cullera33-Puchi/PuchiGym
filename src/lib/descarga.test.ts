import { describe, expect, it } from 'vitest'
import { empezarDescarga, guardarFtp, quitarDescarga } from '../datos/operaciones'
import { CHEQUEO_INICIAL, consejoChequeo } from './chequeo'
import { aligerar, enDescarga, estadoDescarga } from './descarga'
import { sumarDias } from './fechas'
import { crearPasos, type PasoTrabajo } from './pasos'
import { basePrueba, perfilPrueba, sesionPrueba } from './perfilPrueba'
import { calcularProgresion } from './progresion'
import { plantilla } from './programas'
import type { SerieHecha, Sesion } from './tipos'

const trabajos = (pasos: ReturnType<typeof crearPasos>) => pasos.filter((p): p is PasoTrabajo => p.tipo === 'trabajo' && p.registrar)
const serie = (ejercicio: string, reps: number, objetivo: number): SerieHecha => ({ ejercicio, variante: null, kg: null, reps, segundos: null, objetivo })

/** Una sesión de fuerza cada lunes durante n semanas antes de la de hoy (lunes 7 de diciembre de 2026) */
const HOY = '2026-12-07'
function semanas(n: number, cambios: Partial<Sesion> = {}): Sesion[] {
  return Array.from({ length: n }, (_, i) => sesionPrueba(sumarDias(HOY, -7 * (i + 1)), 'pesas', cambios))
}

describe('chequeo antes de empezar', () => {
  it('bien o con algo de sueño: normal; con poca energía o mal sueño: suave; las dos cosas: movilidad', () => {
    expect(consejoChequeo(CHEQUEO_INICIAL)).toEqual({ consejo: 'normal', texto: null })
    expect(consejoChequeo({ ...CHEQUEO_INICIAL, sueno: 'regular' }).consejo).toBe('normal')
    expect(consejoChequeo({ ...CHEQUEO_INICIAL, sueno: 'mal' }).consejo).toBe('suave')
    expect(consejoChequeo({ ...CHEQUEO_INICIAL, energia: 'baja' }).consejo).toBe('suave')
    expect(consejoChequeo({ sueno: 'regular', energia: 'baja', molestias: false }).consejo).toBe('suave')
    expect(consejoChequeo({ sueno: 'mal', energia: 'baja', molestias: false }).consejo).toBe('movilidad')
  })

  it('en suave: variante un paso más fácil, sin progresión y la mancuerna un peso por debajo', () => {
    const p = plantilla('cal-a')!
    const perfil = perfilPrueba({ material: 'cuerpo', programa_id: 'calistenia-inicio', variantes: { flexiones: 2 }, progresion: { flexiones: { nivel: 2, desde: '' } } })
    const normal = trabajos(crearPasos(p, perfil)).find((x) => x.ejercicio === 'flexiones')!
    const suave = trabajos(crearPasos(p, { ...perfil, suave: true })).find((x) => x.ejercicio === 'flexiones')!
    expect(normal).toMatchObject({ variante: 2, progresion: 2 })
    expect(suave).toMatchObject({ variante: 1, progresion: 0, masFacil: true })
    expect(suave.objetivo).toBe(normal.objetivo - 4)
    const m = plantilla('man-a')!
    const conMancuerna = perfilPrueba({ material: 'mancuerna', mancuerna: [10, 12.5, 15], programa_id: 'mancuerna-inicio' })
    const pesos = (pf: typeof conMancuerna & { suave?: boolean }) => trabajos(crearPasos(m, pf)).filter((x) => x.kg !== null).map((x) => x.kg!)
    const antes = pesos(conMancuerna)
    const despues = pesos({ ...conMancuerna, suave: true })
    expect(despues.every((k, i) => k === Math.max(10, antes[i] - 2.5))).toBe(true)
    expect(despues.some((k, i) => k < antes[i])).toBe(true)
  })

  it('las sesiones suaves y las de descarga no suben ni bajan la progresión', () => {
    const s = (dia: number, extra: Partial<Sesion> = {}) =>
      sesionPrueba(`2026-12-0${dia}`, 'pesas', { inicio: `2026-12-0${dia}T18:00:00.000Z`, plantilla: 'cal-a', esfuerzo: 'facil', series: [serie('flexiones', 8, 6)], ...extra })
    const a = s(1)
    const b = s(3)
    expect(calcularProgresion(perfilPrueba(), [a, b], b).cambios).toHaveLength(1)
    const suave = s(3, { suave: true })
    expect(calcularProgresion(perfilPrueba(), [a, suave], suave).cambios).toEqual([])
    const descarga = s(3, { descarga: true })
    expect(calcularProgresion(perfilPrueba(), [a, descarga], descarga).cambios).toEqual([])
    // Una suave entre dos normales no cuenta: siguen siendo dos seguidas
    const c = s(5)
    expect(calcularProgresion(perfilPrueba(), [a, suave, c], c).cambios).toHaveLength(1)
  })
})

describe('semana de descarga', () => {
  it('toca con 6 semanas seguidas de fuerza, o antes con sesiones duras', () => {
    expect(estadoDescarga(basePrueba({ sesiones: semanas(5) }), HOY)).toMatchObject({ toca: false, semanas: 5 })
    const seis = estadoDescarga(basePrueba({ sesiones: semanas(6) }), HOY)
    expect(seis).toMatchObject({ toca: true, semanas: 6 })
    expect(seis.motivo).toBe('Llevas 6 semanas seguidas entrenando la fuerza.')
    const duras = [sesionPrueba('2026-12-02', 'pesas', { esfuerzo: 'duro' }), sesionPrueba('2026-12-04', 'pesas', { esfuerzo: 'duro' })]
    expect(estadoDescarga(basePrueba({ sesiones: [...semanas(4), ...duras] }), HOY)).toMatchObject({ toca: true, duras: 2 })
    expect(estadoDescarga(basePrueba({ sesiones: [...semanas(3), ...duras] }), HOY).toca).toBe(false)
    const tres = [...duras, sesionPrueba('2026-11-27', 'pesas', { esfuerzo: 'duro' })]
    expect(estadoDescarga(basePrueba({ sesiones: [...semanas(3), ...tres] }), HOY).toca).toBe(true)
  })

  it('una semana sin fuerza, la bici, la movilidad, las pruebas y los datos de prueba no cuentan; tras una descarga se cuenta de nuevo', () => {
    const conHueco = semanas(8).filter((s) => s.fecha !== sumarDias(HOY, -21))
    expect(estadoDescarga(basePrueba({ sesiones: conHueco }), HOY).semanas).toBe(2)
    const otras = [...semanas(6, { tipo: 'bici' }), ...semanas(6, { plantilla: 'movilidad' }), ...semanas(6, { plantilla: 'prueba' }), ...semanas(6, { prueba: true })]
    expect(estadoDescarga(basePrueba({ sesiones: otras }), HOY).semanas).toBe(0)
    const perfil = perfilPrueba({ descargas: [sumarDias(HOY, -28)] })
    expect(estadoDescarga(basePrueba({ perfil, sesiones: semanas(8) }), HOY)).toMatchObject({ toca: false, semanas: 3 })
    // Ya en descarga, no se propone
    const ahora = perfilPrueba({ descargas: [HOY] })
    expect(estadoDescarga(basePrueba({ perfil: ahora, sesiones: semanas(8) }), HOY).toca).toBe(false)
    expect(enDescarga(ahora, '2026-12-13')).toBe(true)
    expect(enDescarga(ahora, '2026-12-14')).toBe(false)
  })

  it('aligerar: el 60 % de las series, vueltas y minutos, con el calentamiento igual', () => {
    const p = plantilla('cal-a')!
    const a = aligerar(p)
    p.bloques.forEach((b, i) => {
      const x = a.bloques[i]
      if (b.tipo === 'series' && x.tipo === 'series') b.items.forEach((it, k) => expect(x.items[k].series).toBe(Math.max(1, Math.round((it.series ?? 1) * 0.6))))
      if (b.tipo === 'circuito' && x.tipo === 'circuito') expect(x.vueltas).toBe(Math.max(1, Math.round(b.vueltas * 0.6)))
      if (b.tipo === 'tiempo') expect(x).toEqual(b)
    })
    const emom = aligerar(plantilla('int-3')!).bloques.find((b) => b.tipo === 'emom')!
    expect(emom).toMatchObject({ minutos: 7, titulo: 'Al empezar cada minuto, 7 minutos' })
  })

  it('empezar y quitar la descarga de una semana; FTP y ritmo cómodo', () => {
    const db = basePrueba()
    const con = empezarDescarga(db, '2026-12-10')
    expect(con.perfil!.descargas).toEqual(['2026-12-07'])
    expect(empezarDescarga(con, '2026-11-03').perfil!.descargas).toEqual(['2026-11-02', '2026-12-07'])
    expect(quitarDescarga(con, '2026-12-13').perfil!.descargas).toEqual([])
    expect(guardarFtp(db, 151.6, 98.4).perfil).toMatchObject({ ftp: 152, vatios_comodos: 100 })
    expect(() => guardarFtp(db, 5)).toThrow(/FTP/)
    expect(guardarFtp(guardarFtp(db, 150), null).perfil!.ftp).toBeNull()
  })
})
