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
import type { Sesion, TiemposSesion } from './tipos'

export const MET: Record<keyof TiemposSesion, number> = { fuerza: 5, circuito: 6, suave: 2.8 }

/** kcal de una sesión de bici: kilojulios de trabajo (vatios × segundos / 1000) */
export function kcalBici(vatiosMedios: number, segundos: number): number {
  if (!(vatiosMedios > 0) || !(segundos > 0)) return 0
  return Math.round((vatiosMedios * segundos) / 1000)
}

/** Límites de lo que se apunta a mano en la bici (v0.13.0) */
export const BICI_MINUTOS = { min: 1, max: 600 }
export const BICI_VATIOS = { min: 1, max: 2000 }
export const BICI_KCAL_MAX = 5000

/**
 * kcal que cuentan en una sesión de bici (v0.13.0): las que apunta la persona (de la bici o del reloj) si las
 * escribe; si no, las estimadas con los vatios
 */
export function kcalSesionBici(vatiosMedios: number, segundos: number, apuntadas: number | null): number {
  return apuntadas !== null ? Math.round(apuntadas) : kcalBici(vatiosMedios, segundos)
}

/** Si las kcal de una sesión de bici son las que apuntó la persona. Antes de la v0.13.0 las de la bici eran solo referencia */
export function kcalApuntadas(s: Sesion): boolean {
  return !!s.bici && s.bici.kcal_bici !== null && s.kcal === Math.round(s.bici.kcal_bici)
}

/** kcal de una sesión de pesas con el peso de la persona */
export function kcalPesas(tiempos: TiemposSesion, pesoKg: number): number {
  if (!(pesoKg > 0)) return 0
  const horas = (s: number) => Math.max(0, s) / 3600
  return Math.round((Object.keys(MET) as (keyof TiemposSesion)[]).reduce((s, k) => s + MET[k] * pesoKg * horas(tiempos[k]), 0))
}

/** Peso para calcular: el último apuntado, o 75 kg si aún no hay ninguno */
export const PESO_POR_DEFECTO = 75
