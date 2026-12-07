/**
 * Modelo de datos de PuchiGym. Todo vive en el iPhone (IndexedDB) en un único documento.
 * Si cambia, se sube VERSION_ESQUEMA y se añade la adaptación en migrar() de src/datos/archivo.ts.
 */

import type { Musica } from './musica'

export const VERSION_ESQUEMA = 4

export type Nivel = 'principiante' | 'intermedio' | 'avanzado'

/** Con qué se entrena la fuerza: pesa rusa, mancuerna regulable (v0.6.0) o solo el cuerpo (calistenia) */
export type Material = 'pesa' | 'mancuerna' | 'cuerpo'

/** Tipo de entreno de un día: «doble» es pesa y bici el mismo día */
export type TipoDia = 'pesas' | 'bici' | 'doble' | 'descanso'

/** Días de la semana: 0 lunes … 6 domingo */
export type DiaSemana = 0 | 1 | 2 | 3 | 4 | 5 | 6

/** Ejercicio que molesta: hasta esa fecha se cambia por una variante más fácil o por otro que no cargue la zona */
export interface Molestia {
  ejercicio: string
  hasta: string
}

/** Paso de progresión de un ejercicio: cada paso suma repeticiones o segundos al objetivo del programa */
export interface Progresion {
  nivel: number
  /** Desde cuándo (inicio de sesión) cuenta este paso: las sesiones anteriores no deciden el siguiente */
  desde: string
}

export interface Perfil {
  nivel: Nivel
  /** Con qué entrena la fuerza (esquema 3; antes, `con_pesa`). Cada material tiene sus programas */
  material: Material
  /** Pesas rusas que tiene, en kg (se conservan aunque se entrene con otro material) */
  pesas: number[]
  /** Pesos que admite la mancuerna regulable, de menor a mayor (esquema 3). Vacío si no tiene */
  mancuerna: number[]
  /** Kilos de la mancuerna en cada ejercicio, cuando se han subido (esquema 3). Sin valor, los del programa */
  kg_mancuerna: Record<string, number>
  /** Sin pesa, añadir ejercicios con mancuerna a las sesiones de calistenia (esquema 3) */
  mezclar_mancuerna: boolean
  /** Minutos de actividad a la semana que se quieren hacer (esquema 3; 150 por defecto, lo que recomienda la OMS) */
  minutos_semana: number
  /** Lista de Spotify de cada tipo de sesión, como enlace (esquema 3). Sin la suya, se usa la primera que haya */
  musica: Musica
  /** Semanas de descarga (esquema 4): el lunes de cada una, de la más antigua a la más reciente */
  descargas: string[]
  /** Potencia umbral en la bici (FTP, esquema 4), de la prueba de 20 minutos; null si no se ha hecho */
  ftp: number | null
  /** Sesiones por semana */
  sesiones_pesas: number
  sesiones_bici: number
  /** Días preferidos de cada tipo (0 lunes … 6 domingo). Un día en las dos listas es de pesa y bici */
  dias_pesas: DiaSemana[]
  dias_bici: DiaSemana[]
  /** Programa de pesas en curso */
  programa_id: string
  /** Cuándo empezó el programa en curso: lo hecho antes no cuenta para él */
  programa_desde: string
  /** Vatios a ritmo cómodo en la bici (se puede hablar): referencia de las sesiones guiadas */
  vatios_comodos: number
  /** Peso objetivo y, si se quiere, fecha */
  objetivo_kg: number | null
  objetivo_fecha: string | null
  /** Variante elegida de cada ejercicio con variantes (índice), por ejemplo flexiones de rodillas */
  variantes: Record<string, number>
  /** Segundos de descanso de más (o de menos) después de cada ejercicio, aprendidos en el entreno (esquema 2) */
  descansos: Record<string, number>
  /** Ejercicios que molestan (esquema 2) */
  molestias: Molestia[]
  /** Paso de progresión de cada ejercicio (esquema 2) */
  progresion: Record<string, Progresion>
  sonido: boolean
  voz: boolean
  creado: string
}

export interface SerieHecha {
  ejercicio: string
  /** Variante usada (ejercicios sin pesa con escalera de variantes) */
  variante: number | null
  /** Kilos de la pesa, o null sin pesa */
  kg: number | null
  /** Repeticiones hechas (por lado si el ejercicio es por lados) */
  reps: number | null
  /** Segundos aguantados (ejercicios por tiempo) */
  segundos: number | null
  /** Lo que se pedía */
  objetivo: number
}

/** Segundos de cada tipo de bloque, para estimar las calorías */
export interface TiemposSesion {
  fuerza: number
  circuito: number
  suave: number
}

export interface DatosBici {
  minutos: number
  vatios_medios: number
  /** Sesión guiada que se hizo, o null si se apuntó a mano */
  guiada: string | null
  /** Calorías que marcaba la bici, si se apuntaron (solo referencia) */
  kcal_bici: number | null
}

export type Esfuerzo = 'facil' | 'bien' | 'duro'

/** Cómo se llega a una sesión de fuerza (esquema 4): se pregunta antes de empezar */
export interface Chequeo {
  sueno: 'bien' | 'regular' | 'mal'
  energia: 'alta' | 'normal' | 'baja'
  molestias: boolean
}

export interface Sesion {
  id: string
  /** Día local (AAAA-MM-DD) */
  fecha: string
  inicio: string
  duracion_s: number
  tipo: 'pesas' | 'bici'
  /** Programa y posición en él (las sesiones sueltas no cuentan para el programa) */
  programa_id: string | null
  plantilla: string
  titulo: string
  series: SerieHecha[]
  tiempos: TiemposSesion | null
  bici: DatosBici | null
  kcal: number
  esfuerzo: Esfuerzo | null
  /** Terminada antes de tiempo */
  incompleta: boolean
  /** Versión corta de la sesión (unos 15 minutos) */
  corta?: boolean
  /** Cómo se llegaba (esquema 4) */
  chequeo?: Chequeo
  /** Hecha más suave por el chequeo: variantes un paso más fáciles y sin la progresión (esquema 4). No cuenta para subir */
  suave?: boolean
  /** Hecha en una semana de descarga: menos series (esquema 4). No cuenta para subir */
  descarga?: boolean
  /** Datos de prueba (se borran de una vez) */
  prueba?: boolean
}

export interface Pesada {
  id: string
  fecha: string
  kg: number
  cintura: number | null
  /** Cadera y pecho en cm (esquema 4), opcionales como la cintura */
  cadera?: number | null
  pecho?: number | null
  prueba?: boolean
}

/** Cambio a mano del plan de un día: «hoy no puedo» o mover un entreno */
export interface CambioPlan {
  fecha: string
  tipo: TipoDia
}

export interface BaseDatos {
  esquema: number
  /** null hasta completar el primer uso */
  perfil: Perfil | null
  sesiones: Sesion[]
  pesadas: Pesada[]
  cambios_plan: CambioPlan[]
}
