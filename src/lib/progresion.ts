/**
 * Ajustes del entreno que la app aprende sesión a sesión: progresión por ejercicio, descanso a medida y
 * ejercicios que molestan. Funciones puras, con sus pruebas.
 */
import { ejercicio, existeEjercicio, varianteDe, type Ejercicio, type Zona } from './ejercicios'
import { esPrueba } from './programas'
import type { Esfuerzo, Molestia, Perfil, Progresion, SerieHecha, Sesion } from './tipos'

// ---------------------------------------------------------------------------- Progresión

/** Pasos de progresión de un ejercicio antes de proponer la variante siguiente */
export const MAX_PROGRESION = 3

/** Lo que sube cada paso: 2 repeticiones (1 si es por lados) o 5 segundos */
export function incrementoDe(e: Ejercicio): number {
  if (e.medida === 'segundos') return 5
  return e.porLados ? 1 : 2
}

export type Veredicto = 'facil' | 'bien' | 'duro'

/**
 * Cómo ha ido un ejercicio en una sesión:
 *  - fácil: todas las series llegan al objetivo y la sesión se marcó fácil o alguna serie lo pasó con margen.
 *  - duro: alguna serie se quedó corta o la sesión se marcó dura.
 *  - bien: el resto.
 */
export function veredicto(series: SerieHecha[], esfuerzo: Esfuerzo | null): Veredicto | null {
  const validas = series.filter((s) => s.objetivo > 0)
  if (!validas.length) return null
  const valor = (s: SerieHecha) => s.reps ?? s.segundos ?? 0
  const margen = (s: SerieHecha) => (s.segundos !== null ? 5 : 2)
  if (esfuerzo === 'duro' || validas.some((s) => valor(s) < s.objetivo)) return 'duro'
  if (esfuerzo === 'facil' || validas.some((s) => valor(s) >= s.objetivo + margen(s))) return 'facil'
  return 'bien'
}

/** Veredicto de cada ejercicio de una sesión (las pruebas de nivel no cuentan). `cuenta` elige las series que valen */
export function veredictosSesion(s: Sesion, cuenta: (x: SerieHecha) => boolean = () => true): Map<string, Veredicto> {
  const r = new Map<string, Veredicto>()
  if (s.tipo !== 'pesas' || esPrueba(s.plantilla)) return r
  const porEjercicio = new Map<string, SerieHecha[]>()
  // Las series apuntadas a mano al completar la sesión no se midieron: no cuentan (v0.14.0)
  for (const x of s.series) if (!x.a_mano && cuenta(x)) porEjercicio.set(x.ejercicio, [...(porEjercicio.get(x.ejercicio) ?? []), x])
  for (const [ej, series] of porEjercicio) {
    const v = veredicto(series, s.esfuerzo)
    if (v) r.set(ej, v)
  }
  return r
}

export interface CambioProgresion {
  ejercicio: string
  de: number
  a: number
}

/**
 * La serie se hizo con la variante que el ejercicio tiene ahora. Las hechas con otra (la más fácil por una
 * molestia, o la anterior a un cambio) no cuentan para su progresión (v0.5.1)
 */
export function conVarianteActual(variantes: Record<string, number>): (x: SerieHecha) => boolean {
  return (x) => {
    if (!existeEjercicio(x.ejercicio)) return false
    const e = ejercicio(x.ejercicio)
    if (!e.variantes) return true
    const hecha = Math.min(Math.max(0, x.variante ?? e.inicial ?? 0), e.variantes.length - 1)
    return hecha === varianteDe(e, variantes)
  }
}

/**
 * Progresión tras guardar una sesión: dos sesiones fáciles seguidas de un ejercicio suben un paso (hasta
 * MAX_PROGRESION); dos duras seguidas bajan uno. Solo cuentan las sesiones desde el último cambio y las
 * series con la variante actual. `sesiones` ya incluye la sesión nueva.
 */
export function calcularProgresion(perfil: Pick<Perfil, 'progresion'> & Partial<Pick<Perfil, 'variantes'>>, sesiones: Sesion[], nueva: Sesion): { progresion: Record<string, Progresion>; cambios: CambioProgresion[] } {
  const progresion = { ...perfil.progresion }
  const cambios: CambioProgresion[] = []
  // Las sesiones suaves (por el chequeo) y las de descarga no suben ni bajan (v0.7.0)
  if (nueva.suave || nueva.descarga) return { progresion, cambios }
  const cuenta = conVarianteActual(perfil.variantes ?? {})
  const reales = sesiones.filter((s) => !s.prueba && !s.suave && !s.descarga && s.tipo === 'pesas' && !esPrueba(s.plantilla)).sort((a, b) => a.inicio.localeCompare(b.inicio))
  for (const [ej] of veredictosSesion(nueva, cuenta)) {
    const actual = progresion[ej] ?? { nivel: 0, desde: '' }
    const ultimos = reales
      .filter((s) => s.inicio > actual.desde && s.inicio <= nueva.inicio)
      .map((s) => veredictosSesion(s, cuenta).get(ej))
      .filter((v): v is Veredicto => !!v)
      .slice(-2)
    if (ultimos.length < 2) continue
    let nivel = actual.nivel
    if (ultimos.every((v) => v === 'facil') && nivel < MAX_PROGRESION) nivel++
    else if (ultimos.every((v) => v === 'duro') && nivel > 0) nivel--
    if (nivel === actual.nivel) continue
    progresion[ej] = { nivel, desde: nueva.inicio }
    cambios.push({ ejercicio: ej, de: actual.nivel, a: nivel })
  }
  return { progresion, cambios }
}

/** Variante siguiente que proponer: el ejercicio está en el último paso y hay una variante más difícil */
export function varianteSiguiente(perfil: Pick<Perfil, 'progresion' | 'variantes'>, ej: string): number | null {
  const e = ejercicio(ej)
  if (!e.variantes || (perfil.progresion[ej]?.nivel ?? 0) < MAX_PROGRESION) return null
  const actual = perfil.variantes[ej] ?? e.inicial ?? 0
  return actual < e.variantes.length - 1 ? actual + 1 : null
}

// ---------------------------------------------------------------------------- Descansos

export const DESCANSO_MIN = 10
export const AJUSTE_DESCANSO_MIN = -60
export const AJUSTE_DESCANSO_MAX = 120

export const limitarAjuste = (s: number): number => Math.max(AJUSTE_DESCANSO_MIN, Math.min(AJUSTE_DESCANSO_MAX, Math.round(s)))

/** Suma a los ajustes guardados lo cambiado en una sesión */
export function sumarDescansos(guardados: Record<string, number>, cambios: Record<string, number>): Record<string, number> {
  const r = { ...guardados }
  for (const [ej, s] of Object.entries(cambios)) {
    if (!s) continue
    const nuevo = limitarAjuste((r[ej] ?? 0) + s)
    if (nuevo === 0) delete r[ej]
    else r[ej] = nuevo
  }
  return r
}

// ---------------------------------------------------------------------------- Molestias

export const DIAS_MOLESTIA = 14

export const molestiaActiva = (molestias: Molestia[] | undefined, ej: string, hoy: string): boolean => !!molestias?.some((m) => m.ejercicio === ej && m.hasta >= hoy)

/** Ejercicio de recambio por zona: sin carga sobre la zona que molesta */
const RECAMBIO: Record<Zona, string[]> = {
  piernas: ['puente', 'dead-bug', 'bird-dog'],
  cadera: ['dead-bug', 'bird-dog', 'plancha'],
  empuje: ['bird-dog', 'dead-bug', 'superman'],
  tiron: ['bird-dog', 'dead-bug', 'puente'],
  abdomen: ['dead-bug', 'bird-dog', 'puente'],
  completo: ['bird-dog', 'dead-bug', 'puente'],
  movilidad: ['gato-camello', 'circulos-brazos'],
}

export type Arreglo = { tipo: 'variante'; variante: number } | { tipo: 'recambio'; ejercicio: string } | null

/**
 * Qué hacer con un ejercicio que molesta: la variante más fácil si la hay, o un ejercicio de otra zona
 * que tampoco moleste. null si no molesta o no hay nada mejor.
 */
export function arregloMolestia(ej: string, varianteActual: number | null, molestias: Molestia[] | undefined, hoy: string): Arreglo {
  if (!molestiaActiva(molestias, ej, hoy)) return null
  const e = ejercicio(ej)
  if (e.variantes && varianteActual !== null && varianteActual > 0) return { tipo: 'variante', variante: varianteActual - 1 }
  const otro = RECAMBIO[e.zona].find((x) => x !== ej && !ejercicio(x).retirado && !molestiaActiva(molestias, x, hoy))
  return otro ? { tipo: 'recambio', ejercicio: otro } : null
}
