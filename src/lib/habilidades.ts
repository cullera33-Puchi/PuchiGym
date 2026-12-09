/**
 * Árbol de habilidades sin barra (v0.7.0): cinco ramas de calistenia con los ejercicios y variantes del catálogo,
 * de más fácil a más difícil, siempre sin saltos. Cada paso es una marca en una serie (repeticiones o segundos con
 * esa variante o una más difícil). Se calcula con lo guardado: lo ya hecho cuenta, y conseguir un paso da por
 * hechos los anteriores de su rama.
 */
import { ejercicio, nombreConVariante } from './ejercicios'
import type { Sesion } from './tipos'

export interface Paso {
  id: string
  ejercicio: string
  variante: number
  /** Repeticiones seguidas (por lado si el ejercicio es por lados) o segundos */
  meta: number
}

export interface Rama {
  id: string
  nombre: string
  descripcion: string
  pasos: Paso[]
}

const p = (ejercicio: string, variante: number, meta: number): Paso => ({ id: `${ejercicio}-${variante}-${meta}`, ejercicio, variante, meta })

export const RAMAS: Rama[] = [
  {
    id: 'empuje',
    nombre: 'Flexiones',
    descripcion: 'De la pared a las flexiones completas con pausa.',
    pasos: [p('flexiones', 0, 15), p('flexiones', 1, 12), p('flexiones', 2, 12), p('flexiones', 3, 5), p('flexiones', 3, 10), p('flexiones', 3, 20), p('flexiones', 4, 10)],
  },
  {
    id: 'hombros',
    nombre: 'Hombros y brazos',
    descripcion: 'Fondos en una silla y flexiones en pica, camino de empujar por encima de la cabeza.',
    pasos: [p('fondos-silla', 0, 10), p('fondos-silla', 1, 10), p('pica', 0, 8), p('pica', 1, 8), p('pica', 1, 12), p('pica', 2, 8)],
  },
  {
    id: 'piernas',
    nombre: 'Piernas',
    descripcion: 'De sentarse en una silla a la sentadilla búlgara sin apoyo.',
    pasos: [p('sentadilla', 0, 15), p('sentadilla', 1, 15), p('sentadilla', 1, 30), p('sentadilla', 2, 15), p('zancada', 1, 10), p('sentadilla-bulgara', 0, 8), p('sentadilla-bulgara', 1, 8), p('sentadilla-bulgara', 2, 8)],
  },
  {
    id: 'cadera',
    nombre: 'Cadera',
    descripcion: 'Del puente con dos piernas al peso muerto a una pierna sin apoyo.',
    pasos: [p('puente', 0, 15), p('puente', 1, 12), p('puente', 2, 10), p('bisagra-una-pierna', 0, 10), p('bisagra-una-pierna', 1, 10), p('bisagra-una-pierna', 2, 8)],
  },
  {
    id: 'abdomen',
    nombre: 'Abdomen',
    descripcion: 'Planchas cada vez más largas, tocándote el hombro y la barca con las piernas estiradas.',
    pasos: [p('plancha', 0, 30), p('plancha', 1, 30), p('plancha', 1, 60), p('plancha-lateral', 1, 30), p('barca', 1, 20), p('plancha', 1, 90), p('plancha', 2, 30), p('barca', 2, 30)],
  },
  {
    id: 'espalda',
    nombre: 'Espalda sin barra',
    descripcion: 'Sin barra de dominadas: superman y Y, T y W boca abajo para la espalda alta y los hombros.',
    pasos: [p('superman', 0, 12), p('superman', 1, 12), p('ytw', 0, 6), p('ytw', 1, 6), p('ytw', 1, 10)],
  },
]

/** «Flexiones completas, 10 seguidas» o «Plancha completa, 60 segundos» */
export function textoPaso(x: Paso): string {
  const e = ejercicio(x.ejercicio)
  const meta = e.medida === 'segundos' ? `${x.meta} segundos${e.porLados ? ' por lado' : ''}` : e.porLados ? `${x.meta} por lado` : `${x.meta} seguidas`
  return `${nombreConVariante(e, x.variante)}, ${meta}`
}

export type EstadoPaso = 'hecho' | 'siguiente' | 'bloqueado'

export interface PasoRama {
  paso: Paso
  estado: EstadoPaso
  /** Día en que se consiguió (o en que se consiguió uno posterior de la rama) */
  fecha: string | null
}

/** Primer día con una serie que llega a la marca: esa variante o una más difícil */
function conseguido(sesiones: Sesion[], x: Paso): string | null {
  const medida = ejercicio(x.ejercicio).medida
  for (const s of sesiones) {
    const ok = s.series.some((r) => !r.a_mano && r.ejercicio === x.ejercicio && (r.variante ?? 0) >= x.variante && ((medida === 'segundos' ? r.segundos : r.reps) ?? 0) >= x.meta)
    if (ok) return s.fecha
  }
  return null
}

export function estadoRamas(todas: Sesion[]): { rama: Rama; pasos: PasoRama[]; hechos: number }[] {
  const sesiones = todas.filter((s) => s.tipo === 'pesas').sort((a, b) => a.inicio.localeCompare(b.inicio))
  return RAMAS.map((rama) => {
    const propias = rama.pasos.map((x) => conseguido(sesiones, x))
    // Un paso conseguido da por hechos los anteriores de la rama, con su fecha si no tenían
    const fechas = propias.map((f, i) => f ?? propias.slice(i + 1).find((g) => g !== null) ?? null)
    const siguiente = fechas.findIndex((f) => f === null)
    const pasos = rama.pasos.map((paso, i): PasoRama => ({ paso, fecha: fechas[i], estado: fechas[i] ? 'hecho' : i === siguiente ? 'siguiente' : 'bloqueado' }))
    return { rama, pasos, hechos: fechas.filter(Boolean).length }
  })
}
