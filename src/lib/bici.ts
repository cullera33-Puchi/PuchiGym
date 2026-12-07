/**
 * Bici estática: sesiones guiadas por fases e intensidad, y calorías por vatios.
 *
 * La bici del usuario marca vatios y tiempo. Los vatios objetivo de cada fase salen de su referencia
 * («vatios a ritmo cómodo», en el que se puede hablar): suave 75 %, moderado 100 % y fuerte 135 %.
 */
import { sumarDias } from './fechas'
import type { Nivel, Sesion } from './tipos'

/** «maximo» solo en la prueba FTP (v0.7.0): lo más alto que se aguanta 20 minutos */
export type Intensidad = 'suave' | 'moderado' | 'fuerte' | 'maximo'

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
  /** Prueba FTP (v0.7.0): al terminar se apuntan los vatios de los 20 minutos y el FTP es el 95 % */
  ftp?: boolean
  /** Para ver una serie (v0.11.0): fases de 5 a 10 minutos, sin voz y con la pantalla en grande */
  serie?: boolean
  /** Libre con cronómetro (v0.11.0): sin vatios objetivo; al terminar se apuntan los vatios medios de la bici */
  libre?: boolean
}

/** Sobre el ritmo cómodo. El máximo de 20 minutos, sin FTP, es una referencia para empezar (1,45 veces el ritmo cómodo) */
export const FACTOR: Record<Intensidad, number> = { suave: 0.75, moderado: 1, fuerte: 1.35, maximo: 1.45 }

export const TEXTO_INTENSIDAD: Record<Intensidad, { nombre: string; como: string }> = {
  suave: { nombre: 'Suave', como: 'Puedes hablar sin esfuerzo' },
  moderado: { nombre: 'Moderado', como: 'Hablas con frases cortas' },
  fuerte: { nombre: 'Fuerte', como: 'Solo te salen palabras sueltas' },
  maximo: { nombre: 'Al máximo', como: 'Lo más alto que aguantes los 20 minutos, sin bajar al final' },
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

/**
 * Para ver una serie (v0.11.0): la duración de un capítulo, con fases de 5 a 10 minutos para no tener que mirar
 * el iPhone a menudo. Sin voz, para no tapar la serie. No entran en la rotación de la siguiente sesión guiada.
 */
export const BICI_SERIES: BiciGuiada[] = [
  {
    id: 'bici-serie-25',
    nombre: 'Capítulo de 25 minutos',
    nivel: 'principiante',
    descripcion: '10 minutos a ritmo moderado y 5 fuertes, con 5 suaves al empezar y al terminar.',
    fases: [
      { segundos: min(5), intensidad: 'suave' },
      { segundos: min(10), intensidad: 'moderado' },
      { segundos: min(5), intensidad: 'fuerte' },
      { segundos: min(5), intensidad: 'suave' },
    ],
    serie: true,
  },
  {
    id: 'bici-serie-45',
    nombre: 'Capítulo de 45 minutos',
    nivel: 'principiante',
    descripcion: 'Dos veces 10 minutos a ritmo moderado y 5 fuertes, con 5 suaves al empezar y 10 al terminar.',
    fases: [
      { segundos: min(5), intensidad: 'suave' },
      { segundos: min(10), intensidad: 'moderado' },
      { segundos: min(5), intensidad: 'fuerte' },
      { segundos: min(10), intensidad: 'moderado' },
      { segundos: min(5), intensidad: 'fuerte' },
      { segundos: min(10), intensidad: 'suave' },
    ],
    serie: true,
  },
  {
    id: 'bici-serie-60',
    nombre: 'Capítulo de 60 minutos',
    nivel: 'principiante',
    descripcion: 'Tres tramos de 10 minutos a ritmo moderado y dos de 5 fuertes, con tramos suaves para recuperar.',
    fases: [
      { segundos: min(5), intensidad: 'suave' },
      { segundos: min(10), intensidad: 'moderado' },
      { segundos: min(5), intensidad: 'fuerte' },
      { segundos: min(10), intensidad: 'moderado' },
      { segundos: min(5), intensidad: 'suave' },
      { segundos: min(10), intensidad: 'moderado' },
      { segundos: min(5), intensidad: 'fuerte' },
      { segundos: min(10), intensidad: 'suave' },
    ],
    serie: true,
  },
]

/** Lo más que dura la bici libre: a las 3 horas se termina sola, por si se olvida pararla */
export const MAX_LIBRE_MIN = 180

/**
 * Libre con cronómetro (v0.11.0): se empieza, se pedalea al ritmo de cada uno y al terminar se apuntan los vatios
 * medios. Se guarda como «Bici a mi aire», igual que la que se apunta a mano después.
 */
export const BICI_LIBRE: BiciGuiada = {
  id: 'bici-libre',
  nombre: 'Libre con cronómetro',
  nivel: 'principiante',
  descripcion: 'Pedaleas a tu ritmo, por ejemplo mientras ves una serie. Al terminar apuntas los vatios medios que marca la bici.',
  fases: [{ segundos: min(MAX_LIBRE_MIN), intensidad: 'moderado' }],
  libre: true,
}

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

/**
 * Prueba FTP de 20 minutos (v0.7.0, opcional): calentamiento con dos arrancadas de 1 minuto, 20 minutos al máximo
 * que se aguante de forma constante y vuelta a la calma. El FTP (potencia umbral) es el 95 % de los vatios medios
 * de esos 20 minutos.
 */
export const PRUEBA_FTP: BiciGuiada = {
  id: 'bici-ftp',
  nombre: 'Prueba FTP, 35 minutos',
  nivel: 'intermedio',
  descripcion: '20 minutos al máximo que aguantes de forma constante, después de 10 de calentamiento. Con su media, la app calcula tu FTP y tus zonas de potencia.',
  fases: [
    { segundos: min(5), intensidad: 'suave' },
    { segundos: min(1), intensidad: 'fuerte' },
    { segundos: min(1), intensidad: 'suave' },
    { segundos: min(1), intensidad: 'fuerte' },
    { segundos: min(2), intensidad: 'suave' },
    { segundos: min(20), intensidad: 'maximo' },
    { segundos: min(5), intensidad: 'suave' },
  ],
  ftp: true,
}

/** El FTP es el 95 % de los vatios medios de los 20 minutos */
export const PARTE_FTP = 0.95
/** El ritmo cómodo que propone un FTP nuevo: el 65 %, en medio de la zona 2 (se puede hablar) */
export const COMODO_FTP = 0.65

export const ftpDe = (vatios20: number): number => Math.round(vatios20 * PARTE_FTP)

/** Zonas de potencia sobre el FTP (las de Coggan), de la 1 a la 6 */
export const ZONAS = [
  { n: 1, nombre: 'Recuperación', como: 'Muy suave, para soltar piernas', desde: 0, hasta: 0.55 },
  { n: 2, nombre: 'Resistencia', como: 'Puedes hablar. La base del fondo', desde: 0.56, hasta: 0.75 },
  { n: 3, nombre: 'Tempo', como: 'Frases cortas', desde: 0.76, hasta: 0.9 },
  { n: 4, nombre: 'Umbral', como: 'Lo que aguantas unos 20 a 60 minutos', desde: 0.91, hasta: 1.05 },
  { n: 5, nombre: 'VO2 máx', como: 'Intervalos de 3 a 8 minutos', desde: 1.06, hasta: 1.2 },
  { n: 6, nombre: 'Anaeróbica', como: 'Arrancadas de menos de 2 minutos', desde: 1.21, hasta: null },
] as const

/** Vatios de cada zona con un FTP */
export function zonasFtp(ftp: number): { n: number; nombre: string; como: string; min: number; max: number | null }[] {
  return ZONAS.map((z) => ({ n: z.n, nombre: z.nombre, como: z.como, min: Math.round(ftp * z.desde), max: z.hasta === null ? null : Math.round(ftp * z.hasta) }))
}

/** Zona de unos vatios con un FTP */
export function zonaDe(vatios: number, ftp: number): (typeof ZONAS)[number] {
  const r = vatios / ftp
  return ZONAS.find((z) => z.hasta === null || r < z.hasta + 0.005) ?? ZONAS[ZONAS.length - 1]
}

/** Vatios medios de toda la prueba FTP: los de los 20 minutos y los demás tramos según la referencia */
export function vatiosMediosFtp(vatios20: number, referencia: number): number {
  const total = PRUEBA_FTP.fases.reduce((t, f) => t + (f.intensidad === 'maximo' ? vatios20 : vatiosObjetivo(f.intensidad, referencia)) * f.segundos, 0)
  return Math.round(total / duracionBici(PRUEBA_FTP))
}

/** Días entre pruebas de ritmo y sesiones de bici que hacen falta antes de la siguiente */
export const DIAS_PRUEBA_BICI = 28
export const SESIONES_PRUEBA_BICI = 4

export function biciGuiada(id: string): BiciGuiada | undefined {
  if (id === PRUEBA_BICI.id) return PRUEBA_BICI
  if (id === PRUEBA_FTP.id) return PRUEBA_FTP
  if (id === BICI_LIBRE.id) return BICI_LIBRE
  return BICI.find((b) => b.id === id) ?? BICI_SERIES.find((b) => b.id === id)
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
  const hechas = sesiones.filter((s) => s.tipo === 'bici' && !s.prueba && s.plantilla !== PRUEBA_BICI.id && s.plantilla !== PRUEBA_FTP.id).length
  return lista[hechas % lista.length]
}

/** Vatios medios de toda la prueba, con los del tramo a ritmo cómodo y los suaves de la referencia anterior */
export function vatiosMediosPrueba(vatiosTramo: number, referenciaAnterior: number): number {
  const total = PRUEBA_BICI.fases.reduce((t, f) => t + (f.intensidad === 'moderado' ? vatiosTramo : vatiosObjetivo(f.intensidad, referenciaAnterior)) * f.segundos, 0)
  return Math.round(total / duracionBici(PRUEBA_BICI))
}

/** Vatios redondeados a 5 para la referencia */
export const redondearVatios = (v: number): number => Math.max(20, Math.min(600, Math.round(v / 5) * 5))

/** Vatios de una fase. Al máximo, con FTP, los de los 20 minutos de la última prueba (el FTP entre 0,95) */
export function vatiosObjetivo(intensidad: Intensidad, referencia: number, ftp: number | null = null): number {
  if (intensidad === 'maximo' && ftp) return Math.max(5, Math.round(ftp / PARTE_FTP / 5) * 5)
  return Math.max(5, Math.round((referencia * FACTOR[intensidad]) / 5) * 5)
}

export function duracionBici(b: BiciGuiada): number {
  return b.fases.reduce((s, f) => s + f.segundos, 0)
}

/**
 * En una prueba, el segundo en el que termina lo que se mide (el tramo a ritmo cómodo o los 20 minutos al
 * máximo). Parar después, en la vuelta a la calma, no la invalida (v0.7.1). Sin prueba, null
 */
export function finDeLoMedido(b: BiciGuiada): number | null {
  const medida = b.ftp ? 'maximo' : b.prueba ? 'moderado' : null
  if (!medida) return null
  let t = 0
  let fin: number | null = null
  for (const f of b.fases) {
    t += f.segundos
    if (f.intensidad === medida) fin = t
  }
  return fin
}

/** La prueba se ha hecho entera: hasta el final de lo que se mide o casi hasta el final de la sesión */
export function pruebaCompleta(b: BiciGuiada, segundos: number): boolean {
  const fin = finDeLoMedido(b)
  return fin !== null && segundos >= Math.min(fin, duracionBici(b) - 30)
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
