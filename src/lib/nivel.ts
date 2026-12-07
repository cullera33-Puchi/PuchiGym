/**
 * Cuándo toca subir de nivel. Se mide en la prueba de nivel (al empezar y al terminar cada programa): si la
 * última llega a todas las marcas del nivel siguiente, la app propone subir. Funciones puras, salvo el
 * «Ahora no», que se recuerda en el propio iPhone.
 */
import { ejercicio, VARIANTE_NORMAL } from './ejercicios'
import { formatearNumero, formatearPesa } from './formato'
import { pruebaValida } from './plan'
import { PRUEBAS } from './programas'
import type { Material, Nivel, SerieHecha, Sesion } from './tipos'

export const NIVEL_SIGUIENTE: Record<Nivel, Nivel | null> = { principiante: 'intermedio', intermedio: 'avanzado', avanzado: null }

export interface Marca {
  ejercicio: string
  /** Repeticiones o segundos seguidos */
  valor: number
  /** Variante mínima (índice de la escalera del ejercicio) */
  variante: number
  /** Kilos mínimos de la pesa */
  kg?: number
  texto: string
}

const FLEXIONES_COMPLETAS = 3
const SENTADILLA_LIBRE = 1
const PLANCHA_COMPLETA = 1
const NORMAL = 1

/** Marcas de la prueba de nivel para entrar en cada nivel, con pesa y sin ella */
export const MARCAS: Record<Material, Record<'intermedio' | 'avanzado', Marca[]>> = {
  cuerpo: {
    intermedio: [
      { ejercicio: 'flexiones', valor: 10, variante: FLEXIONES_COMPLETAS, texto: '10 flexiones completas' },
      { ejercicio: 'sentadilla', valor: 25, variante: SENTADILLA_LIBRE, texto: '25 sentadillas libres' },
      { ejercicio: 'plancha', valor: 45, variante: PLANCHA_COMPLETA, texto: 'Plancha completa de 45 segundos' },
    ],
    avanzado: [
      { ejercicio: 'flexiones', valor: 20, variante: FLEXIONES_COMPLETAS, texto: '20 flexiones completas' },
      { ejercicio: 'sentadilla', valor: 40, variante: SENTADILLA_LIBRE, texto: '40 sentadillas libres' },
      { ejercicio: 'plancha', valor: 90, variante: PLANCHA_COMPLETA, texto: 'Plancha completa de 90 segundos' },
    ],
  },
  // Mancuerna (v0.6.0): con el peso máximo de una de 10 a 15 kg
  mancuerna: {
    intermedio: [
      { ejercicio: 'flexiones', valor: 10, variante: FLEXIONES_COMPLETAS, texto: '10 flexiones completas' },
      { ejercicio: 'mancuerna-goblet', valor: 15, variante: NORMAL, kg: 12.5, texto: '15 sentadillas goblet con 12,5 kg o más' },
      { ejercicio: 'mancuerna-rumano', valor: 15, variante: NORMAL, kg: 15, texto: '15 pesos muertos rumanos con 15 kg o más' },
      { ejercicio: 'plancha', valor: 45, variante: PLANCHA_COMPLETA, texto: 'Plancha completa de 45 segundos' },
    ],
    avanzado: [
      { ejercicio: 'flexiones', valor: 20, variante: FLEXIONES_COMPLETAS, texto: '20 flexiones completas' },
      { ejercicio: 'mancuerna-goblet', valor: 25, variante: NORMAL, kg: 15, texto: '25 sentadillas goblet con 15 kg o más' },
      { ejercicio: 'mancuerna-rumano', valor: 30, variante: NORMAL, kg: 15, texto: '30 pesos muertos rumanos con 15 kg o más' },
      { ejercicio: 'plancha', valor: 90, variante: PLANCHA_COMPLETA, texto: 'Plancha completa de 90 segundos' },
    ],
  },
  pesa: {
    intermedio: [
      { ejercicio: 'flexiones', valor: 10, variante: FLEXIONES_COMPLETAS, texto: '10 flexiones completas' },
      { ejercicio: 'sentadilla-goblet', valor: 15, variante: NORMAL, kg: 12, texto: '15 sentadillas goblet con 12 kg o más' },
      { ejercicio: 'peso-muerto', valor: 15, variante: NORMAL, kg: 16, texto: '15 pesos muertos con 16 kg o más' },
      { ejercicio: 'plancha', valor: 45, variante: PLANCHA_COMPLETA, texto: 'Plancha completa de 45 segundos' },
    ],
    avanzado: [
      { ejercicio: 'flexiones', valor: 20, variante: FLEXIONES_COMPLETAS, texto: '20 flexiones completas' },
      { ejercicio: 'sentadilla-goblet', valor: 25, variante: NORMAL, kg: 16, texto: '25 sentadillas goblet con 16 kg o más' },
      { ejercicio: 'peso-muerto', valor: 30, variante: NORMAL, kg: 16, texto: '30 pesos muertos con 16 kg o más' },
      { ejercicio: 'plancha', valor: 90, variante: PLANCHA_COMPLETA, texto: 'Plancha completa de 90 segundos' },
    ],
  },
}

export interface EstadoMarca {
  marca: Marca
  conseguida: boolean
  /** Lo mejor de la prueba en ese ejercicio, o null si no se hizo */
  hecho: SerieHecha | null
}

export interface Subida {
  de: Nivel
  a: Nivel
  marcas: EstadoMarca[]
  /** Llega a todas las marcas */
  lista: boolean
}

const valorDe = (s: SerieHecha) => s.reps ?? s.segundos ?? 0
const varianteDe = (s: SerieHecha) => s.variante ?? ejercicio(s.ejercicio).inicial ?? 0

function cumple(s: SerieHecha, m: Marca): boolean {
  return s.ejercicio === m.ejercicio && varianteDe(s) >= m.variante && valorDe(s) >= m.valor && (s.kg ?? 0) >= (m.kg ?? 0)
}

/** Las marcas del nivel siguiente frente a lo hecho en una prueba. null si ya está en el nivel más alto */
export function evaluarMarcas(series: SerieHecha[], material: Material, nivel: Nivel): Subida | null {
  const a = NIVEL_SIGUIENTE[nivel]
  if (!a) return null
  const marcas = MARCAS[material][a as 'intermedio' | 'avanzado'].map((marca): EstadoMarca => {
    const delEjercicio = series.filter((s) => s.ejercicio === marca.ejercicio)
    const buena = delEjercicio.find((s) => cumple(s, marca))
    // Para enseñar: la que cumple o, si ninguna, la de variante más difícil y más repeticiones
    const mejor = buena ?? [...delEjercicio].sort((x, y) => varianteDe(y) - varianteDe(x) || valorDe(y) - valorDe(x))[0] ?? null
    return { marca, conseguida: !!buena, hecho: mejor }
  })
  return { de: nivel, a, marcas, lista: marcas.every((m) => m.conseguida) }
}

/** La última prueba de nivel que vale (real y con algo medido) con ese material */
export function ultimaPrueba(sesiones: Sesion[], material: Material): Sesion | null {
  const id = PRUEBAS[material].id
  return sesiones.filter((s) => s.plantilla === id && pruebaValida(s)).reduce<Sesion | null>((u, s) => (!u || s.inicio > u.inicio ? s : u), null)
}

/** Lo hecho en la prueba para una marca, en texto: «8, de rodillas», «30 s», «12 con 16 kg» */
export function textoHecho(e: EstadoMarca): string {
  const s = e.hecho
  if (!s) return 'Sin hacer'
  const ej = ejercicio(s.ejercicio)
  const valor = s.reps === null ? `${formatearNumero(s.segundos ?? 0)} s` : formatearNumero(s.reps)
  if (s.kg) return `${valor} con ${formatearPesa(s.kg)} kg`
  const v = s.variante !== null ? ej.variantes?.[s.variante] : undefined
  return v && v !== VARIANTE_NORMAL ? `${valor}, ${v.charAt(0).toLowerCase()}${v.slice(1)}` : valor
}

// ---------------------------------------------------------------------------- «Ahora no»

const CLAVE_DESCARTADA = 'puchigym-subida-descartada'

/** Prueba cuyo aviso de subir se ha dejado para más adelante */
export function subidaDescartada(): string | null {
  try {
    return localStorage.getItem(CLAVE_DESCARTADA)
  } catch {
    return null
  }
}

export function descartarSubida(pruebaId: string): void {
  try {
    localStorage.setItem(CLAVE_DESCARTADA, pruebaId)
  } catch {
    // Sin almacenamiento, el aviso vuelve a salir: no pasa nada
  }
}
