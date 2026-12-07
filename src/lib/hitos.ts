/**
 * Hitos del peso (v0.6.0): cada 2 kg menos y cada 5 % menos desde el peso de partida, hasta el objetivo. Se miden
 * con la media de 7 días, no con una pesada suelta: un día de menos agua no cuenta como hito. Del siguiente se da
 * la fecha prevista con la tendencia de las últimas semanas.
 */
import { guardadoConClave } from './cache'
import { sumarDias } from './fechas'
import { formatearKg } from './formato'
import { mediaMovil, porDia, proyectar, tendencia } from './peso'
import type { Pesada } from './tipos'

export const HITO_KG = 2
export const HITO_PCT = 5

export interface Hito {
  /** Peso (media de 7 días) que hay que bajar para conseguirlo */
  kg: number
  /** «2 kg menos» o «5 % de tu peso» */
  texto: string
  tipo: 'kg' | 'pct'
  /** Día en que la media bajó de ese peso; null si aún no */
  fecha: string | null
}

export interface Hitos {
  /** Peso de partida: la media de la primera semana con pesadas */
  inicio: number
  conseguidos: Hito[]
  siguiente: Hito | null
  /** Fecha prevista del siguiente con la tendencia; null si no hay tendencia o no se va bajando */
  prevista: string | null
  /** Todos, del primero al último (v0.10.0, para la pantalla de hitos) */
  todos: Hito[]
}

const dias = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000)

/** Peso de partida: la media de las pesadas de los 7 primeros días */
export function pesoInicio(pesadas: Pesada[]): number | null {
  const lista = porDia(pesadas)
  if (!lista.length) return null
  const primera = lista.filter((p) => dias(lista[0].fecha, p.fecha) < 7)
  return primera.reduce((s, p) => s + p.kg, 0) / primera.length
}

/**
 * Hitos conseguidos y el siguiente. Sin objetivo o con un objetivo por debajo del inicio; con un objetivo por
 * encima (ganar peso), no hay hitos de bajada. Se para en el objetivo: no hay hitos por debajo de él
 */
const hitosGuardados = guardadoConClave<Pesada[], Hitos | null>()

export function hitosPeso(pesadas: Pesada[], objetivo: number | null, hoy: string): Hitos | null {
  // Guardados por pesadas, objetivo y día: Hoy, Peso y los logros piden los mismos (v0.7.1)
  return hitosGuardados(pesadas, `${objetivo}|${hoy}`, () => calcularHitos(pesadas, objetivo, hoy))
}

function calcularHitos(pesadas: Pesada[], objetivo: number | null, hoy: string): Hitos | null {
  const inicio = pesoInicio(pesadas)
  if (inicio === null || (objetivo !== null && objetivo >= inicio)) return null
  const suelo = objetivo ?? inicio * 0.7
  const lista: Hito[] = []
  for (let k = HITO_KG; inicio - k > suelo + 0.05; k += HITO_KG) lista.push({ kg: inicio - k, texto: `${formatearKg(k, 0)} menos`, tipo: 'kg', fecha: null })
  for (let p = HITO_PCT; inicio * (1 - p / 100) > suelo + 0.05; p += HITO_PCT) lista.push({ kg: inicio * (1 - p / 100), texto: `${p} % de tu peso`, tipo: 'pct', fecha: null })
  // Uno de cada tipo muy cerca del otro (por ejemplo, 4 kg y 5 % con 80 kg): se queda el de porcentaje
  const hitos = lista
    .filter((h) => h.tipo === 'pct' || !lista.some((o) => o.tipo === 'pct' && Math.abs(o.kg - h.kg) < 0.5))
    .sort((a, b) => b.kg - a.kg)
  const medias = mediaMovil(pesadas).filter((m) => m.fecha <= hoy)
  for (const h of hitos) h.fecha = medias.find((m) => m.media <= h.kg + 1e-9)?.fecha ?? null
  const conseguidos = hitos.filter((h) => h.fecha !== null)
  const siguiente = hitos.find((h) => h.fecha === null) ?? null
  const t = tendencia(pesadas, hoy)
  const proy = siguiente && t ? proyectar(t, siguiente.kg, 0, hoy) : null
  return { inicio, conseguidos, siguiente, prevista: proy && proy.fecha > hoy ? proy.fecha : null, todos: hitos }
}

/** Hito conseguido en los últimos días (para celebrarlo en Hoy) */
export function hitoReciente(h: Hitos | null, hoy: string, diasAtras = 7): Hito | null {
  const ultimo = h?.conseguidos.at(-1)
  return ultimo?.fecha && ultimo.fecha >= sumarDias(hoy, -diasAtras) ? ultimo : null
}
