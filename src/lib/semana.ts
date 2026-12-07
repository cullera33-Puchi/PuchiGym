/**
 * Seguimiento semanal (lunes a domingo): sesiones frente al objetivo, minutos, calorías, kilos movidos con la
 * pesa, peso medio y racha de semanas cumplidas.
 */
import { ejercicio, existeEjercicio } from './ejercicios'
import { lunesDe, sumarDias } from './fechas'
import { formatearKg, formatearNumero, plural } from './formato'
import { mediasSemanales } from './peso'
import { cuentaEnPlan } from './plan'
import type { BaseDatos, Sesion } from './tipos'

export interface ResumenSemana {
  lunes: string
  domingo: string
  pesas: number
  bici: number
  objetivoPesas: number
  objetivoBici: number
  cumplida: boolean
  minutos: number
  /** Minutos de actividad a la semana que se quieren hacer (v0.6.0) */
  objetivoMinutos: number
  minutosBici: number
  kcal: number
  /** Kilos movidos con la pesa (kilos por repeticiones, por los dos lados si es por lados) */
  kgMovidos: number
  pesoMedio: number | null
  /** Diferencia con la media de la semana anterior */
  cambioPeso: number | null
  sesiones: Sesion[]
}

export function kgMovidos(s: Sesion): number {
  return s.series.reduce((t, x) => {
    if (x.kg === null || x.reps === null) return t
    const lados = existeEjercicio(x.ejercicio) && ejercicio(x.ejercicio).porLados ? 2 : 1
    return t + x.kg * x.reps * lados
  }, 0)
}

export function resumenSemana(db: BaseDatos, lunes: string): ResumenSemana {
  const domingo = sumarDias(lunes, 6)
  const sesiones = db.sesiones.filter((s) => s.fecha >= lunes && s.fecha <= domingo).sort((a, b) => a.inicio.localeCompare(b.inicio))
  // La movilidad suma minutos, pero no es una sesión de fuerza del plan (v0.6.0)
  const pesas = sesiones.filter((s) => s.tipo === 'pesas' && cuentaEnPlan(s)).length
  const bici = sesiones.filter((s) => s.tipo === 'bici').length
  const objetivoPesas = db.perfil?.sesiones_pesas ?? 0
  const objetivoBici = db.perfil?.sesiones_bici ?? 0
  const medias = mediasSemanales(db.pesadas)
  const i = medias.findIndex((m) => m.lunes === lunes)
  const esta = i >= 0 ? medias[i] : null
  const anterior = i > 0 && medias[i - 1].lunes === sumarDias(lunes, -7) ? medias[i - 1] : null
  return {
    lunes,
    domingo,
    pesas,
    bici,
    objetivoPesas,
    objetivoBici,
    cumplida: pesas + bici > 0 && pesas >= objetivoPesas && bici >= objetivoBici,
    minutos: Math.round(sesiones.reduce((t, s) => t + s.duracion_s, 0) / 60),
    objetivoMinutos: db.perfil?.minutos_semana ?? 150,
    minutosBici: Math.round(sesiones.filter((s) => s.tipo === 'bici').reduce((t, s) => t + s.duracion_s, 0) / 60),
    kcal: sesiones.reduce((t, s) => t + s.kcal, 0),
    kgMovidos: Math.round(sesiones.reduce((t, s) => t + kgMovidos(s), 0)),
    pesoMedio: esta?.media ?? null,
    cambioPeso: esta && anterior ? esta.media - anterior.media : null,
    sesiones,
  }
}

/** Semanas desde la primera con datos hasta la actual, de la más reciente a la más antigua */
export function semanas(db: BaseDatos, hoy: string, maximo = 26): ResumenSemana[] {
  const fechas = [...db.sesiones.map((s) => s.fecha), ...db.pesadas.map((p) => p.fecha)]
  const actual = lunesDe(hoy)
  const primera = fechas.length ? lunesDe(fechas.reduce((a, b) => (a < b ? a : b))) : actual
  const lista: ResumenSemana[] = []
  for (let l = actual; l >= primera && lista.length < maximo; l = sumarDias(l, -7)) lista.push(resumenSemana(db, l))
  return lista
}

/** Semanas seguidas cumplidas, contando la actual solo si ya está cumplida */
export function racha(db: BaseDatos, hoy: string): number {
  let n = 0
  const actual = lunesDe(hoy)
  if (resumenSemana(db, actual).cumplida) n++
  for (let l = sumarDias(actual, -7); ; l = sumarDias(l, -7)) {
    if (!resumenSemana(db, l).cumplida) break
    n++
    if (n > 520) break
  }
  return n
}

/** «Semana cumplida: 5 de 5 sesiones, 1.650 kcal y 0,4 kg menos» */
export function fraseSemana(r: ResumenSemana): string {
  const hechas = r.pesas + r.bici
  const objetivo = r.objetivoPesas + r.objetivoBici
  const partes = [`${hechas} de ${plural(objetivo, 'sesión', 'sesiones')}`, `${formatearNumero(r.kcal)} kcal`]
  if (r.cambioPeso !== null) {
    const c = Math.round(r.cambioPeso * 10) / 10
    partes.push(c === 0 ? 'el peso igual' : `${formatearKg(Math.abs(c))} ${c < 0 ? 'menos' : 'más'}`)
  }
  const texto = partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}` : partes[0]
  return `${r.cumplida ? 'Semana cumplida' : hechas ? 'Semana a medias' : 'Semana sin entrenar'}: ${texto}`
}
