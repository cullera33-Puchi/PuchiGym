/** Formato español de números, pesos, tiempos y fechas */

const entero = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0, useGrouping: 'always' })
const unDecimal = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: 'always' })
const hastaUno = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1, useGrouping: 'always' })
const hastaDos = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2, useGrouping: 'always' })

/** Kilos de una pesa o mancuerna, sin unidad y con los decimales que tengan: 16 → «16», 12.5 → «12,5» (v0.6.0) */
export function formatearPesa(n: number): string {
  return hastaDos.format(n)
}

/** 1650 → «1.650» */
export function formatearNumero(n: number): string {
  return entero.format(Math.round(n))
}

/** 0.74 → «0,7» */
export function formatearDecimal(n: number): string {
  return unDecimal.format(n)
}

/** Centímetros de una medida, con un decimal solo si lo tiene: 84 → «84 cm», 84.5 → «84,5 cm» (v0.7.0) */
export function formatearCm(cm: number): string {
  return `${hastaUno.format(cm)} cm`
}

/** 82.35 → «82,4 kg» */
export function formatearKg(kg: number, decimales = 1): string {
  return `${decimales ? unDecimal.format(kg) : entero.format(kg)} kg`
}

/** Variación con signo y en palabras: «0,4 kg menos», «igual» */
export function formatearCambioKg(kg: number): string {
  const c = Math.round(kg * 10) / 10
  if (c === 0) return 'igual'
  return `${formatearKg(Math.abs(c))} ${c < 0 ? 'menos' : 'más'}`
}

/** 95 → «1:35» */
export function formatearReloj(segundos: number): string {
  const s = Math.max(0, Math.round(segundos))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = s % 60
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`
}

/** 1500 s → «25 min»; 4000 s → «1 h 7 min» */
export function formatearDuracion(segundos: number): string {
  const min = Math.round(segundos / 60)
  if (min < 60) return `${min} min`
  return `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`
}

/** «1 sesión», «3 sesiones» */
export function plural(n: number, uno: string, varios: string): string {
  return `${n.toLocaleString('es-ES')} ${n === 1 ? uno : varios}`
}

/** Número escrito por el usuario («82,5», «82.5»); null si no es válido */
export function leerNumero(texto: string): number | null {
  const t = texto.trim().replace(',', '.')
  if (!/^\d+(\.\d+)?$/.test(t)) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}
