/**
 * Calorías gastadas con el ejercicio. Son estimaciones: la app redondea y lo dice.
 *
 * - Bici, con los vatios medios: el cuerpo aprovecha en torno a una cuarta parte de la energía que gasta,
 *   así que cada kilojulio de trabajo en los pedales equivale aproximadamente a una kilocaloría gastada.
 * - Pesas y ejercicios sin pesa: valores MET del Compendio de Actividades Físicas, por el peso de la persona y
 *   el tiempo de cada tipo de bloque (calorías = MET × kg × horas).
 *     Fuerza con descansos (series): 5,0 (entre 3,5, esfuerzo moderado, y 6,0, intenso).
 *     Circuitos y cada minuto, con poco descanso: 6,0 (entre 4,3, moderado, y 8,0, intenso con pesa rusa).
 *     Calentamiento, movilidad y estiramientos: 2,8.
 */
import type { TiemposSesion } from './tipos'

export const MET: Record<keyof TiemposSesion, number> = { fuerza: 5, circuito: 6, suave: 2.8 }

/** kcal de una sesión de bici: kilojulios de trabajo (vatios × segundos / 1000) */
export function kcalBici(vatiosMedios: number, segundos: number): number {
  if (!(vatiosMedios > 0) || !(segundos > 0)) return 0
  return Math.round((vatiosMedios * segundos) / 1000)
}

/** kcal de una sesión de pesas con el peso de la persona */
export function kcalPesas(tiempos: TiemposSesion, pesoKg: number): number {
  if (!(pesoKg > 0)) return 0
  const horas = (s: number) => Math.max(0, s) / 3600
  return Math.round((Object.keys(MET) as (keyof TiemposSesion)[]).reduce((s, k) => s + MET[k] * pesoKg * horas(tiempos[k]), 0))
}

/** Peso para calcular: el último apuntado, o 75 kg si aún no hay ninguno */
export const PESO_POR_DEFECTO = 75
