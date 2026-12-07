/**
 * Bici estática: sesiones guiadas por fases e intensidad, y calorías por vatios.
 *
 * La bici del usuario marca vatios y tiempo. Los vatios objetivo de cada fase salen de su referencia
 * («vatios a ritmo cómodo», en el que se puede hablar): suave 75 %, moderado 100 % y fuerte 135 %.
 */
import { sumarDias } from './fechas'
import type { Nivel, Sesion } from './tipos'

export type Intensidad = 'suave' | 'moderado' | 'fuerte'

export interface Fase {
  segundos: number
  intensidad: Intensidad
}

export interface BiciGuiada {
  id: string
  nombre: string
  nivel: Nivel
  descripcion: string
  fases: Fase[]
  /** Prueba de ritmo: al terminar se apuntan los vatios del tramo a ritmo cómodo y pasan a ser la referencia */
  prueba?: boolean
}

export const FACTOR: Record<Intensidad, number> = { suave: 0.75, moderado: 1, fuerte: 1.35 }

export const TEXTO_INTENSIDAD: Record<Intensidad, { nombre: string; como: string }> = {
  suave: { nombre: 'Suave', como: 'Puedes hablar sin esfuerzo' },
  moderado: { nombre: 'Moderado', como: 'Hablas con frases cortas' },
  fuerte: { nombre: 'Fuerte', como: 'Solo te salen palabras sueltas' },
}

const min = (m: number) => m * 60
const intervalos = (veces: number, fuerte: number, suave: number): Fase[] =>
  Array.from({ length: veces }, () => [
    { segundos: fuerte, intensidad: 'fuerte' as const },
    { segundos: suave, intensidad: 'suave' as const },
  ]).flat()

export const BICI: BiciGuiada[] = [
  {
    id: 'bici-continua-20',
    nombre: 'Continua, 20 minutos',
    nivel: 'principiante',
    descripcion: 'Ritmo moderado y constante, con 3 minutos suaves al empezar y al terminar.',
    fases: [
      { segundos: min(3), intensidad: 'suave' },
      { segundos: min(14), intensidad: 'moderado' },
      { segundos: min(3), intensidad: 'suave' },
    ],
  },
  {
    id: 'bici-intervalos-24',
    nombre: 'Intervalos, 24 minutos',
    nivel: 'principiante',
    descripcion: '6 veces 1 minuto fuerte y 2 suaves, entre un calentamiento de 5 minutos y 1 de vuelta a la calma.',
    fases: [{ segundos: min(5), intensidad: 'suave' }, ...intervalos(6, min(1), min(2)), { segundos: min(1), intensidad: 'suave' }],
  },
  {
    id: 'bici-continua-30',
    nombre: 'Continua, 30 minutos',
    nivel: 'principiante',
    descripcion: '20 minutos a ritmo moderado, con 5 suaves al empezar y al terminar.',
    fases: [
      { segundos: min(5), intensidad: 'suave' },
      { segundos: min(20), intensidad: 'moderado' },
      { segundos: min(5), intensidad: 'suave' },
    ],
  },
  {
    id: 'bici-intervalos-30',
    nombre: 'Intervalos, 30 minutos',
    nivel: 'intermedio',
    descripcion: '8 veces 1 minuto fuerte y 1 minuto y medio suave.',
    fases: [{ segundos: min(5), intensidad: 'suave' }, ...intervalos(8, min(1), 90), { segundos: min(5), intensidad: 'suave' }],
  },
  {
    id: 'bici-larga-45',
    nombre: 'Larga, 45 minutos',
    nivel: 'intermedio',
    descripcion: '35 minutos a ritmo moderado. Para los días con más tiempo.',
    fases: [
      { segundos: min(5), intensidad: 'suave' },
      { segundos: min(35), intensidad: 'moderado' },
      { segundos: min(5), intensidad: 'suave' },
    ],
  },
]

/** Prueba de ritmo cada 4 semanas (v0.4.0): ajusta los vatios de referencia con un dato medido */
export const PRUEBA_BICI: BiciGuiada = {
  id: 'bici-prueba',
  nombre: 'Prueba de ritmo, 20 minutos',
  nivel: 'principiante',
  descripcion: '15 minutos al ritmo más alto al que aún puedes hablar, entre 3 suaves y 2 de vuelta a la calma. Sus vatios medios pasan a ser tu ritmo cómodo.',
  fases: [
    { segundos: min(3), intensidad: 'suave' },
    { segundos: min(15), intensidad: 'moderado' },
    { segundos: min(2), intensidad: 'suave' },
  ],
  prueba: true,
}

/** Días entre pruebas de ritmo y sesiones de bici que hacen falta antes de la siguiente */
export const DIAS_PRUEBA_BICI = 28
export const SESIONES_PRUEBA_BICI = 4

export function biciGuiada(id: string): BiciGuiada | undefined {
  if (id === PRUEBA_BICI.id) return PRUEBA_BICI
  return BICI.find((b) => b.id === id)
}

const ORDEN_NIVEL: Record<Nivel, number> = { principiante: 0, intermedio: 1, avanzado: 2 }

/** Sesiones de bici para un nivel: las de su nivel y las anteriores */
export function biciDeNivel(nivel: Nivel): BiciGuiada[] {
  return BICI.filter((b) => ORDEN_NIVEL[b.nivel] <= ORDEN_NIVEL[nivel])
}

/**
 * Toca la prueba de ritmo: al menos SESIONES_PRUEBA_BICI sesiones de bici desde la última prueba (o desde
 * el principio) y la última prueba, si la hay, de hace DIAS_PRUEBA_BICI días o más
 */
export function tocaPruebaBici(sesiones: Sesion[], hoy: string): boolean {
  const bici = sesiones.filter((s) => s.tipo === 'bici' && !s.prueba).sort((a, b) => a.inicio.localeCompare(b.inicio))
  // Una prueba dejada a medias no cuenta: no cambió el ritmo cómodo (v0.5.1)
  const pruebas = bici.filter((s) => s.plantilla === PRUEBA_BICI.id && !s.incompleta)
  const ultima = pruebas[pruebas.length - 1]
  const desde = ultima ? bici.filter((s) => s.inicio > ultima.inicio) : bici
  if (desde.length < SESIONES_PRUEBA_BICI) return false
  return !ultima || sumarDias(ultima.fecha, DIAS_PRUEBA_BICI) <= hoy
}

/** La siguiente sesión guiada: la prueba de ritmo si toca; si no, se van alternando las de su nivel, en orden */
export function siguienteBici(nivel: Nivel, sesiones: Sesion[], hoy?: string): BiciGuiada {
  if (hoy && tocaPruebaBici(sesiones, hoy)) return PRUEBA_BICI
  const propias = BICI.filter((b) => b.nivel === nivel)
  const lista = propias.length ? propias : biciDeNivel(nivel)
  const hechas = sesiones.filter((s) => s.tipo === 'bici' && !s.prueba && s.plantilla !== PRUEBA_BICI.id).length
  return lista[hechas % lista.length]
}

/** Vatios medios de toda la prueba, con los del tramo a ritmo cómodo y los suaves de la referencia anterior */
export function vatiosMediosPrueba(vatiosTramo: number, referenciaAnterior: number): number {
  const total = PRUEBA_BICI.fases.reduce((t, f) => t + (f.intensidad === 'moderado' ? vatiosTramo : vatiosObjetivo(f.intensidad, referenciaAnterior)) * f.segundos, 0)
  return Math.round(total / duracionBici(PRUEBA_BICI))
}

/** Vatios redondeados a 5 para la referencia */
export const redondearVatios = (v: number): number => Math.max(20, Math.min(600, Math.round(v / 5) * 5))

export function vatiosObjetivo(intensidad: Intensidad, referencia: number): number {
  return Math.max(5, Math.round((referencia * FACTOR[intensidad]) / 5) * 5)
}

export function duracionBici(b: BiciGuiada): number {
  return b.fases.reduce((s, f) => s + f.segundos, 0)
}

/** Vatios medios que se piden en toda la sesión (para proponer el dato al terminar) */
export function vatiosMediosObjetivo(fases: Fase[], referencia: number, hastaSegundos?: number): number {
  let total = 0
  let tiempo = 0
  for (const f of fases) {
    const s = hastaSegundos === undefined ? f.segundos : Math.max(0, Math.min(f.segundos, hastaSegundos - tiempo))
    total += vatiosObjetivo(f.intensidad, referencia) * s
    tiempo += s
    if (hastaSegundos !== undefined && tiempo >= hastaSegundos) break
  }
  return tiempo ? Math.round(total / tiempo) : 0
}

/** Fase en la que se está a los t segundos */
export function faseEn(fases: Fase[], t: number): { indice: number; restante: number } {
  let acumulado = 0
  for (let i = 0; i < fases.length; i++) {
    acumulado += fases[i].segundos
    if (t < acumulado) return { indice: i, restante: acumulado - t }
  }
  return { indice: fases.length - 1, restante: 0 }
}
