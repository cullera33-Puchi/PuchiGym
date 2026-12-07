/**
 * Pesas rusas y mancuerna regulable. Con una sola pesa rusa se progresa con variantes y repeticiones; cuando los
 * ejercicios de piernas y cadera llegan al tope de los dos, la app propone la siguiente pesa (4 kg más).
 *
 * Mancuerna regulable (v0.6.0): cada ejercicio usa su peso, que sube un escalón cuando la progresión llega al
 * tope; con el peso máximo, la variante siguiente. Cuando la mancuerna se queda corta, la app propone la pesa rusa.
 */
import { ejercicio, EJERCICIOS, type Ejercicio } from './ejercicios'
import { formatearPesa } from './formato'
import { MAX_PROGRESION } from './progresion'
import type { Carga } from './programas'
import type { Perfil } from './tipos'

/** Pesas que se pueden apuntar: las que se suelen vender */
export const PESAS_POSIBLES = [4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 28, 32]

/** Pesa más pesada que se propone */
export const PESA_MAXIMA = 32

/** Kilos para una carga: con una sola pesa, siempre esa; con varias, la ligera, la del medio o la pesada */
export function kgPara(carga: Carga | undefined, pesas: number[]): number | null {
  if (!carga || !pesas.length) return null
  const orden = [...pesas].sort((a, b) => a - b)
  if (carga === 'ligera') return orden[0]
  if (carga === 'pesada') return orden[orden.length - 1]
  return orden[Math.floor((orden.length - 1) / 2)]
}

const enEscalon = (e: Ejercicio, perfil: Pick<Perfil, 'variantes' | 'progresion'>) => {
  const variante = perfil.variantes[e.id] ?? e.inicial ?? 0
  return (!e.variantes || variante >= e.variantes.length - 1) && (perfil.progresion[e.id]?.nivel ?? 0) >= MAX_PROGRESION
}

/** Kilos de la pesa rusa que conviene comprar, o null si aún no toca */
export function sugerirPesa(perfil: Pick<Perfil, 'material' | 'pesas' | 'mancuerna' | 'kg_mancuerna' | 'variantes' | 'progresion'>): number | null {
  if (perfil.material === 'mancuerna') {
    // La mancuerna se queda corta: piernas o cadera con su peso máximo (sin peso propio, el de la carga pesada),
    // la última variante y el tope de progresión
    if (!perfil.mancuerna.length) return null
    const max = perfil.mancuerna[perfil.mancuerna.length - 1]
    const alTope = EJERCICIOS.some((e) => e.grupo === 'mancuerna' && !e.retirado && (e.zona === 'piernas' || e.zona === 'cadera') && kgMancuerna(e.id, 'pesada', perfil) === max && enEscalon(e, perfil))
    return alTope ? (PESAS_POSIBLES.find((k) => k > max) ?? null) : null
  }
  if (perfil.material !== 'pesa' || !perfil.pesas.length) return null
  const mayor = Math.max(...perfil.pesas)
  if (mayor >= PESA_MAXIMA) return null
  const alTope = EJERCICIOS.some((e) => e.grupo === 'pesa' && (e.zona === 'piernas' || e.zona === 'cadera') && !!e.variantes && enEscalon(e, perfil))
  // La primera que se vende con 4 kg más o algo más (v0.5.1: de 22 kg proponía 26, que no se vende)
  return alTope ? (PESAS_POSIBLES.find((k) => k >= mayor + 4) ?? null) : null
}

// ---------------------------------------------------------------------------- Mancuerna regulable

/** Mancuerna por defecto: de 10 a 15 kg, de 2,5 en 2,5 (la del usuario, v0.6.0) */
export const MANCUERNA_POR_DEFECTO = { min: 10, max: 15, paso: 2.5 }
export const PASOS_MANCUERNA = [0.5, 1, 1.25, 2, 2.5, 5]
export const MANCUERNA_MAX = 50
const MAX_PESOS = 30

/** Pesos posibles de una mancuerna regulable: de min a max, de paso en paso (el máximo siempre entra) */
export function pesosMancuerna(min: number, max: number, paso: number): number[] {
  if (!(min > 0) || !(max >= min) || !(paso > 0) || max > MANCUERNA_MAX) return []
  const r: number[] = []
  for (let k = min; k < max - 1e-9 && r.length < MAX_PESOS - 1; k += paso) r.push(Math.round(k * 100) / 100)
  r.push(Math.round(max * 100) / 100)
  return r
}

/** Mínimo, máximo y paso de una lista de pesos (para editarla) */
export function rangoMancuerna(pesos: number[]): { min: number; max: number; paso: number } {
  if (!pesos.length) return MANCUERNA_POR_DEFECTO
  const paso = pesos.length > 1 ? Math.round((pesos[1] - pesos[0]) * 100) / 100 : MANCUERNA_POR_DEFECTO.paso
  return { min: pesos[0], max: pesos[pesos.length - 1], paso }
}

/** El peso posible más cercano (para pesos guardados que ya no encajan con la mancuerna) */
export function pesoCercano(kg: number, pesos: number[]): number {
  return pesos.reduce((m, k) => (Math.abs(k - kg) < Math.abs(m - kg) ? k : m), pesos[0])
}

/** Kilos de un ejercicio con mancuerna: los subidos para ese ejercicio o, si no, los de la carga del programa */
export function kgMancuerna(ej: string, carga: Carga | undefined, perfil: Pick<Perfil, 'mancuerna'> & Partial<Pick<Perfil, 'kg_mancuerna'>>): number | null {
  if (!perfil.mancuerna.length) return null
  const propio = perfil.kg_mancuerna?.[ej]
  return propio !== undefined ? pesoCercano(propio, perfil.mancuerna) : kgPara(carga ?? 'media', perfil.mancuerna)
}

/**
 * Peso siguiente que proponer en un ejercicio con mancuerna: está en el tope de la progresión y la mancuerna
 * admite más. Con el peso máximo, toca la variante siguiente (varianteSiguiente).
 */
export function pesoSiguiente(perfil: Pick<Perfil, 'mancuerna' | 'kg_mancuerna' | 'progresion'>, ej: string, kgActual: number | null): number | null {
  if (ejercicio(ej).grupo !== 'mancuerna' || kgActual === null || (perfil.progresion[ej]?.nivel ?? 0) < MAX_PROGRESION) return null
  return perfil.mancuerna.find((k) => k > kgActual + 1e-9) ?? null
}

/** «de 10 a 15 kg, de 2,5 en 2,5» (con un solo peso, «12,5 kg») */
export function textoMancuerna(pesos: number[]): string {
  if (!pesos.length) return 'sin indicar'
  if (pesos.length === 1) return textoKg(pesos[0])
  const r = rangoMancuerna(pesos)
  return `de ${formatearPesa(r.min)} a ${formatearPesa(r.max)} kg, de ${formatearPesa(r.paso)} en ${formatearPesa(r.paso)}`
}

/** «12,5 kg» */
export const textoKg = (kg: number): string => `${formatearPesa(kg)} kg`
