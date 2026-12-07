/**
 * Peso: media de 7 días, tendencia, proyección hasta el objetivo, aporte del ejercicio, simulador y avisos.
 *
 * El peso de un día varía 1 o 2 kg por el agua y la comida, así que todo se calcula con la tendencia y no
 * con la última pesada. Referencia de energía: unas 7.700 kcal por kilo de grasa (aproximación: a la larga
 * la pérdida real es algo más lenta que la que da la cuenta).
 */
import { guardado } from './cache'
import { lunesDe, sumarDias } from './fechas'
import type { Pesada } from './tipos'

export const KCAL_POR_KG = 7700
/** Días que hay que mirar hacia atrás para la tendencia */
export const VENTANA_TENDENCIA = 28
/** Mínimo de pesadas y de días entre la primera y la última para dar tendencia */
export const MIN_PESADAS = 4
export const MIN_DIAS = 10

const dias = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000)

/** Pesadas ordenadas, con una por día (si hay varias el mismo día, la media). Guardado por lista de pesadas */
export const porDia: (pesadas: Pesada[]) => { fecha: string; kg: number }[] = guardado((pesadas: Pesada[]) => {
  const mapa = new Map<string, number[]>()
  for (const p of pesadas) {
    const v = mapa.get(p.fecha)
    if (v) v.push(p.kg)
    else mapa.set(p.fecha, [p.kg])
  }
  return [...mapa.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([fecha, v]) => ({ fecha, kg: v.reduce((s, x) => s + x, 0) / v.length }))
})

/**
 * Cada pesada con la media de las pesadas de sus últimos 7 días. Con una ventana que avanza (v0.7.1: antes
 * recorría todas las pesadas por cada una) y guardada por lista de pesadas
 */
export const mediaMovil: (pesadas: Pesada[]) => { fecha: string; kg: number; media: number }[] = guardado((pesadas: Pesada[]) => {
  const lista = porDia(pesadas)
  let desde = 0
  return lista.map((p, j) => {
    while (dias(lista[desde].fecha, p.fecha) >= 7) desde++
    // Una pesada por día: la ventana tiene como mucho 7 y se suma en el mismo orden que antes
    let suma = 0
    for (let k = desde; k <= j; k++) suma += lista[k].kg
    return { ...p, media: suma / (j - desde + 1) }
  })
})

export interface Tendencia {
  /** kg por día (negativo: bajando) */
  pendiente: number
  /** Error típico de la pendiente */
  error: number
  /** Peso de la tendencia en la última fecha */
  actual: number
  fecha: string
  kgSemana: number
  /** Ritmo semanal en porcentaje del peso */
  pctSemana: number
  n: number
}

/** Recta de regresión con las pesadas de las últimas 4 semanas */
export function tendencia(pesadas: Pesada[], hoy: string): Tendencia | null {
  const desde = sumarDias(hoy, -VENTANA_TENDENCIA)
  const lista = porDia(pesadas).filter((p) => p.fecha >= desde && p.fecha <= hoy)
  if (lista.length < MIN_PESADAS || dias(lista[0].fecha, lista[lista.length - 1].fecha) < MIN_DIAS) return null
  const x = lista.map((p) => dias(lista[0].fecha, p.fecha))
  const y = lista.map((p) => p.kg)
  const n = lista.length
  const mx = x.reduce((s, v) => s + v, 0) / n
  const my = y.reduce((s, v) => s + v, 0) / n
  const sxx = x.reduce((s, v) => s + (v - mx) ** 2, 0)
  const sxy = x.reduce((s, v, i) => s + (v - mx) * (y[i] - my), 0)
  const pendiente = sxy / sxx
  const base = my - pendiente * mx
  const residuos = y.reduce((s, v, i) => s + (v - (base + pendiente * x[i])) ** 2, 0)
  const error = n > 2 ? Math.sqrt(residuos / (n - 2) / sxx) : 0
  const ultimo = x[n - 1]
  const actual = base + pendiente * ultimo
  return {
    pendiente,
    error,
    actual,
    fecha: lista[n - 1].fecha,
    kgSemana: pendiente * 7,
    pctSemana: (pendiente * 7 * 100) / actual,
    n,
  }
}

export interface Proyeccion {
  /** Fecha estimada para llegar al objetivo con la tendencia */
  fecha: string
  /** Horquilla: con el ritmo un poco mejor y un poco peor (más o menos una vez el error típico) */
  pronto: string
  tarde: string | null
  semanas: number
}

/**
 * Cuándo se llega al objetivo con el ritmo de la tendencia (null si no se va en esa dirección). Se cuenta desde
 * hoy, con el peso de la tendencia llevado a hoy: si la última pesada es de hace días, la fecha no sale en el
 * pasado (v0.5.1). La pendiente extra (simulador) empieza a contar hoy.
 */
export function proyectar(t: Tendencia, objetivo: number, pendienteExtra = 0, hoy = t.fecha): Proyeccion | null {
  const desde = hoy > t.fecha ? hoy : t.fecha
  const actual = t.actual + t.pendiente * dias(t.fecha, desde)
  const llegado = { fecha: desde, pronto: desde, tarde: desde, semanas: 0 }
  // Con la tendencia, ya se habría pasado el objetivo antes de hoy
  if (Math.sign(objetivo - actual) !== Math.sign(objetivo - t.actual)) return llegado
  const falta = objetivo - actual
  if (Math.abs(falta) < 0.05) return llegado
  const signo = Math.sign(falta)
  const ritmo = t.pendiente + pendienteExtra
  if (Math.sign(ritmo) !== signo || Math.abs(ritmo) < 1e-4) return null
  const diasHasta = (r: number) => Math.ceil(falta / r)
  const n = diasHasta(ritmo)
  if (n > 3 * 365) return null
  const rapido = ritmo + signo * t.error
  const lento = ritmo - signo * t.error
  const nLento = Math.sign(lento) === signo && Math.abs(lento) > 1e-4 ? diasHasta(lento) : null
  return {
    fecha: sumarDias(desde, n),
    pronto: sumarDias(desde, diasHasta(rapido)),
    tarde: nLento !== null && nLento <= 3 * 365 ? sumarDias(desde, nLento) : null,
    semanas: Math.round(n / 7),
  }
}

/** Kilos de grasa a los que equivalen unas kcal */
export function kgDeKcal(kcal: number): number {
  return kcal / KCAL_POR_KG
}

/** Pendiente extra (kg por día) por gastar unas kcal más a la semana */
export function pendientePorKcalSemana(kcalSemana: number): number {
  return -kcalSemana / KCAL_POR_KG / 7
}

export interface MediaSemana {
  lunes: string
  media: number
  n: number
}

/** Media de las pesadas de cada semana (lunes a domingo). Guardada por lista de pesadas */
export const mediasSemanales: (pesadas: Pesada[]) => MediaSemana[] = guardado((pesadas: Pesada[]) => {
  const mapa = new Map<string, number[]>()
  for (const p of porDia(pesadas)) {
    const l = lunesDe(p.fecha)
    const v = mapa.get(l)
    if (v) v.push(p.kg)
    else mapa.set(l, [p.kg])
  }
  return [...mapa.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([lunes, v]) => ({ lunes, media: v.reduce((s, x) => s + x, 0) / v.length, n: v.length }))
})

/** La media de cada semana por su lunes, para buscarla sin recorrer la lista */
export const mediasPorLunes: (pesadas: Pesada[]) => Map<string, MediaSemana> = guardado((pesadas: Pesada[]) => new Map(mediasSemanales(pesadas).map((m) => [m.lunes, m])))

export type AvisoPeso = { tipo: 'rapido'; pct: number } | { tipo: 'estancado'; semanas: number }

/**
 * Avisos con las tres últimas semanas completas: bajar más del 1 % del peso por semana durante tres semanas
 * (se suele recomendar entre el 0,5 y el 1 %) o tres semanas sin bajar cuando el objetivo es bajar.
 */
export function avisosPeso(pesadas: Pesada[], objetivo: number | null, hoy: string): AvisoPeso[] {
  const esta = lunesDe(hoy)
  const medias = mediasSemanales(pesadas).filter((m) => m.lunes < esta)
  const ultimas = medias.slice(-4)
  if (ultimas.length < 4 || ultimas.some((m, i) => i > 0 && dias(ultimas[i - 1].lunes, m.lunes) !== 7)) return []
  const cambios = ultimas.slice(1).map((m, i) => ((m.media - ultimas[i].media) * 100) / ultimas[i].media)
  const avisos: AvisoPeso[] = []
  if (cambios.every((c) => c < -1)) avisos.push({ tipo: 'rapido', pct: Math.abs(cambios.reduce((s, c) => s + c, 0) / cambios.length) })
  const bajar = objetivo !== null && objetivo < ultimas[ultimas.length - 1].media
  if (bajar && ultimas[ultimas.length - 1].media >= ultimas[0].media - 0.1) avisos.push({ tipo: 'estancado', semanas: 3 })
  return avisos
}

export type EstadoObjetivo = 'llegado' | 'en camino' | 'lento' | 'parado'

/** Ritmo por debajo del cual se considera lento sin fecha objetivo (kg por semana) */
export const RITMO_LENTO = 0.2

/**
 * Cómo va el objetivo de bajar peso: llegado (a menos de 0,3 kg), parado (la tendencia no baja), lento (llega
 * después de la fecha objetivo o, sin fecha, a menos de RITMO_LENTO por semana) o en camino.
 */
export function estadoObjetivo(t: Tendencia, objetivo: number, fechaObjetivo: string | null, hoy = t.fecha): EstadoObjetivo {
  if (Math.abs(objetivo - t.actual) < 0.3) return 'llegado'
  const p = proyectar(t, objetivo, 0, hoy)
  // Sin fecha porque tardaría más de 3 años, pero en la buena dirección: lento, no parado (v0.5.1)
  if (!p) return Math.sign(t.pendiente) === Math.sign(objetivo - t.actual) && Math.abs(t.pendiente) >= 1e-4 ? 'lento' : 'parado'
  if (fechaObjetivo ? p.fecha > fechaObjetivo : Math.abs(t.kgSemana) < RITMO_LENTO) return 'lento'
  return 'en camino'
}

/** Último peso apuntado */
export function ultimoPeso(pesadas: Pesada[]): Pesada | null {
  let ultima: Pesada | null = null
  for (const p of pesadas) if (!ultima || p.fecha > ultima.fecha || (p.fecha === ultima.fecha && p.id > ultima.id)) ultima = p
  return ultima
}

export type NombreMedida = 'cintura' | 'cadera' | 'pecho'
export const NOMBRES_MEDIDA: [NombreMedida, string][] = [
  ['cintura', 'Cintura'],
  ['cadera', 'Cadera'],
  ['pecho', 'Pecho'],
]

export interface EvolucionMedida {
  medida: NombreMedida
  nombre: string
  primera: { fecha: string; cm: number }
  ultima: { fecha: string; cm: number }
  veces: number
}

/** Cada medida con su primera y su última toma (v0.7.0); solo las que se han apuntado alguna vez */
export function evolucionMedidas(pesadas: Pesada[]): EvolucionMedida[] {
  const orden = [...pesadas].sort((a, b) => a.fecha.localeCompare(b.fecha))
  const lista: EvolucionMedida[] = []
  for (const [medida, nombre] of NOMBRES_MEDIDA) {
    const tomas = orden.filter((p) => typeof p[medida] === 'number').map((p) => ({ fecha: p.fecha, cm: p[medida] as number }))
    if (tomas.length) lista.push({ medida, nombre, primera: tomas[0], ultima: tomas[tomas.length - 1], veces: tomas.length })
  }
  return lista
}
