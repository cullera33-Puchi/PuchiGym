/**
 * Cuándo toca una pesa más pesada. Con una sola pesa se progresa con variantes y repeticiones; cuando los
 * ejercicios de piernas y cadera llegan al tope de los dos, la app propone la siguiente pesa (4 kg más).
 */
import { EJERCICIOS } from './ejercicios'
import { MAX_PROGRESION } from './progresion'
import type { Perfil } from './tipos'

/** Pesas que se pueden apuntar: las que se suelen vender */
export const PESAS_POSIBLES = [4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 28, 32]

/** Pesa más pesada que se propone */
export const PESA_MAXIMA = 32

/** Kilos de la pesa que conviene comprar, o null si aún no toca */
export function sugerirPesa(perfil: Pick<Perfil, 'con_pesa' | 'pesas' | 'variantes' | 'progresion'>): number | null {
  if (!perfil.con_pesa || !perfil.pesas.length) return null
  const mayor = Math.max(...perfil.pesas)
  if (mayor >= PESA_MAXIMA) return null
  const alTope = EJERCICIOS.some((e) => {
    if (e.grupo !== 'pesa' || (e.zona !== 'piernas' && e.zona !== 'cadera') || !e.variantes) return false
    const variante = perfil.variantes[e.id] ?? e.inicial ?? 0
    return variante >= e.variantes.length - 1 && (perfil.progresion[e.id]?.nivel ?? 0) >= MAX_PROGRESION
  })
  // La primera que se vende con 4 kg más o algo más (v0.5.1: de 22 kg proponía 26, que no se vende)
  return alTope ? (PESAS_POSIBLES.find((k) => k >= mayor + 4) ?? null) : null
}
