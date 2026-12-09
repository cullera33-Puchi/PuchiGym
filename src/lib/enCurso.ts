/**
 * Entreno en curso (v0.5.1). Lo hecho en un entreno vive en la pantalla hasta que se guarda: si iOS cierra la app
 * en segundo plano (una llamada, otra app, poca memoria), se perdía sin aviso. Ahora se guarda un borrador en el
 * iPhone a cada paso; al volver, Hoy ofrece seguir donde se quedó, guardar lo hecho o descartarlo.
 *
 * Un solo borrador a la vez: empezar otro entreno lo sustituye. Caduca a las HORAS_BORRADOR horas.
 */
import type { Paso } from './pasos'
import type { SerieHecha, Sesion, TiemposSesion } from './tipos'

const CLAVE = 'puchigym-entreno-en-curso'
export const HORAS_BORRADOR = 12

export interface BorradorFuerza {
  tipo: 'pesas'
  /** Plantilla completa (la de la ruta del entreno) */
  plantilla: string
  corta: boolean
  /** Paso por el que va */
  indice: number
  /** Ya terminó (pantalla final) y falta guardar */
  fin: boolean
  pasos: Paso[]
  series: SerieHecha[]
  tiempos: TiemposSesion
  ajustes: Record<string, number>
  /** La sesión tal y como se guardaría ahora («Guardar lo hecho») */
  sesion: Sesion
  guardado: number
}

export interface BorradorBici {
  tipo: 'bici'
  bici: string
  nombre: string
  /** Hora de inicio en milisegundos, descontadas las pausas: la cuenta sigue con la hora real */
  inicioMs: number
  inicioIso: string
  pausaDesde: number | null
  /** Segundos apuntados si ya terminó y falta guardar */
  hecho: number | null
  /** Identificador con el que se guarda la sesión (v0.7.2): guardarla dos veces no la duplica */
  sesion_id?: string
  guardado: number
}

export type Borrador = BorradorFuerza | BorradorBici

/** Cómo se llama lo que está a medias, para los avisos */
export function nombreBorrador(b: Borrador): string {
  return b.tipo === 'pesas' ? b.sesion.titulo : `Bici: ${b.nombre.charAt(0).toLowerCase()}${b.nombre.slice(1)}`
}

/** Lo hecho en lo que está a medias, para los avisos (v0.14.0): «llevas 14 series de 30 y 22 min» */
export function resumenBorrador(b: Borrador, ahora = Date.now()): string {
  if (b.tipo === 'pesas') {
    if (b.fin) return 'la terminaste y falta guardarla'
    const min = Math.round((b.tiempos.fuerza + b.tiempos.circuito + b.tiempos.suave) / 60)
    return `llevas ${b.series.length === 1 ? '1 serie' : `${b.series.length} series`} de ${seriesDe(b.pasos)}${min ? ` y ${min} min` : ''}`
  }
  if (b.hecho !== null) return 'la terminaste y faltan los vatios'
  return `llevas ${Math.max(0, Math.round(((b.pausaDesde ?? ahora) - b.inicioMs) / 60000))} min`
}

/** Dónde se sigue lo que está a medias */
export function rutaSeguir(b: Borrador): string {
  return b.tipo === 'pesas' ? `/entreno/${b.plantilla}?seguir=1` : `/bici/${b.bici}?seguir=1`
}

/** Identificador de la sesión del borrador, si lo tiene */
export function idSesionDe(b: Borrador): string | null {
  return b.tipo === 'pesas' ? b.sesion.id : (b.sesion_id ?? null)
}

/** El borrador sirve: tiene la forma esperada y no ha caducado */
export function borradorVigente(b: unknown, ahora: number): b is Borrador {
  if (!b || typeof b !== 'object') return false
  const x = b as Partial<Borrador>
  if (typeof x.guardado !== 'number' || ahora - x.guardado > HORAS_BORRADOR * 3600000 || x.guardado > ahora + 60000) return false
  if (x.tipo === 'pesas') {
    const f = x as Partial<BorradorFuerza>
    return typeof f.plantilla === 'string' && Array.isArray(f.pasos) && f.pasos.length > 0 && Array.isArray(f.series) && typeof f.indice === 'number' && !!f.sesion && !!f.tiempos
  }
  if (x.tipo === 'bici') {
    const k = x as Partial<BorradorBici>
    return typeof k.bici === 'string' && typeof k.inicioMs === 'number' && typeof k.inicioIso === 'string' && (k.sesion_id === undefined || typeof k.sesion_id === 'string')
  }
  return false
}

/** Series que se apuntan en una sesión entera */
export const seriesDe = (pasos: Paso[]): number => pasos.filter((p) => p.tipo === 'trabajo' && p.registrar).length

/** La sesión que se guarda con «Guardar lo hecho»: a medias si no llegó al final y le faltan series */
export function sesionDeBorrador(b: BorradorFuerza): Sesion {
  return { ...b.sesion, incompleta: b.sesion.incompleta || (!b.fin && b.series.length < seriesDe(b.pasos)) }
}

export function guardarBorrador(b: Borrador): void {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(b))
  } catch {
    // sin almacenamiento: el entreno sigue, solo que sin borrador
  }
}

export function leerBorrador(ahora = Date.now()): Borrador | null {
  try {
    const b: unknown = JSON.parse(localStorage.getItem(CLAVE) ?? 'null')
    return borradorVigente(b, ahora) ? b : null
  } catch {
    return null
  }
}

/**
 * Borra el borrador solo si sigue siendo el de esa sesión (v0.7.2): cuando el guardado llega al disco más
 * tarde, puede haberse empezado ya otro entreno
 */
export function borrarBorradorSiEs(idSesion: string): void {
  const b = leerBorrador()
  if (b && idSesionDe(b) === idSesion) borrarBorrador()
}

export function borrarBorrador(): void {
  try {
    localStorage.removeItem(CLAVE)
  } catch {
    // sin almacenamiento
  }
}
