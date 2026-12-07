/**
 * Modelo de datos de PuchiGym. Todo vive en el iPhone (IndexedDB) en un único documento.
 * Si cambia, se sube VERSION_ESQUEMA y se añade la adaptación en migrar() de src/datos/archivo.ts.
 */

export const VERSION_ESQUEMA = 1

export type Nivel = 'principiante' | 'intermedio' | 'avanzado'

/** Tipo de entreno de un día: «doble» es pesa y bici el mismo día */
export type TipoDia = 'pesas' | 'bici' | 'doble' | 'descanso'

/** Días de la semana: 0 lunes … 6 domingo */
export type DiaSemana = 0 | 1 | 2 | 3 | 4 | 5 | 6

export interface Perfil {
  nivel: Nivel
  /** Pesas rusas que tiene, en kg */
  pesas: number[]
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
  /** Datos de prueba (se borran de una vez) */
  prueba?: boolean
}

export interface Pesada {
  id: string
  fecha: string
  kg: number
  cintura: number | null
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
