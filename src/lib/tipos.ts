/**
 * Modelo de datos de PuchiGym. Todo vive en el iPhone (IndexedDB) en un único documento.
 * Si cambia, se sube VERSION_ESQUEMA y se añade la adaptación en migrar() de src/datos/archivo.ts.
 */

import type { Musica } from './musica'

export const VERSION_ESQUEMA = 8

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
  /**
   * Apuntada después con su objetivo al marcar la sesión como completa (esquema 8, v0.14.0): no se midió, así que
   * no cuenta para subir de variante, ni como marca, ni para las habilidades
   */
  a_mano?: true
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
  /** Sesión guiada que se hizo, o null si fue libre (apuntada a mano o, desde la v0.11.0, con el cronómetro) */
  guiada: string | null
  /**
   * Calorías que apuntó la persona (de la bici o del reloj). Hasta la v0.12.0 eran solo referencia; desde la
   * v0.13.0, si las hay, son las kcal de la sesión. Las sesiones anteriores no cambian (`kcalApuntadas`)
   */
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

/* ---------- Comida y ayuno (esquema 5, v0.8.0) ---------- */

/** Sexo para la fórmula del gasto en reposo (Mifflin-St Jeor). Se pide en la app; no hay valor por defecto */
export type Sexo = 'hombre' | 'mujer'

/** Actividad del día a día, con los entrenos de la semana (factor del gasto total) */
export type Actividad = 'sedentaria' | 'ligera' | 'moderada' | 'alta'

/** Datos para el objetivo de calorías y preferencias de la comida. Solo en el iPhone */
export interface AjustesComida {
  sexo: Sexo
  /** Año de nacimiento: la edad se calcula sola */
  nacimiento: number
  altura_cm: number
  actividad: Actividad
  /** Kilos a bajar por semana mientras no se llegue al peso objetivo (0: mantener) */
  ritmo_kg: number
  /** Gramos de proteína por kilo (de 1,6 a 2) */
  proteina_g_kg: number
  /** Objetivo de calorías escrito a mano; null, el calculado */
  kcal_manual: number | null
  /** Supermercados donde compra (nombres del catálogo de la app) */
  supermercados: string[]
  /**
   * Ajuste con los datos reales (esquema 6, v0.9.0): el gasto medido con lo comido y la tendencia del peso,
   * como factor sobre el de la fórmula. `factor` null: se descartó la propuesta y se sigue con la fórmula.
   * `fecha`: el día de la última decisión. null: nunca se ha propuesto
   */
  ajuste: AjusteGasto | null
  creado: string
}

export interface AjusteGasto {
  factor: number | null
  fecha: string
}

/** Valores por 100 g o 100 ml */
export interface Nutrientes {
  kcal: number
  proteinas: number
  hidratos: number
  azucares: number | null
  grasas: number
  fibra: number | null
  sal: number | null
}

export type Unidad = 'g' | 'ml'

/** De dónde salen los valores de un producto */
export type OrigenProducto = 'frescos' | 'openfoodfacts' | 'etiqueta' | 'claude' | 'mano'

export interface Producto {
  id: string
  nombre: string
  marca: string | null
  supermercado: string | null
  /** Código de barras (EAN) */
  codigo: string | null
  unidad: Unidad
  por100: Nutrientes
  /** Ración habitual: «1 yogur» = 125 g */
  racion: { nombre: string; cantidad: number } | null
  /** Agua, café solo, té e infusiones: no rompen el ayuno */
  no_rompe_ayuno: boolean
  origen: OrigenProducto
  /** Valores comprobados con la etiqueta */
  revisado: boolean
  favorito: boolean
  /** Fuera de las listas, pero se conserva para lo ya apuntado */
  archivado: boolean
  actualizado: string
  prueba?: boolean
}

/** El tentempié, entre el desayuno y la comida, desde la v0.12.0 (esquema 7) */
export type Momento = 'desayuno' | 'tentempie' | 'comida' | 'merienda' | 'cena' | 'otros'

/**
 * Lo comido. Guarda los valores calculados al apuntarlo, para que el historial no cambie solo: si se corrige
 * un producto, la app pregunta si se recalcula también lo ya apuntado
 */
export interface Apunte {
  id: string
  /** Día local (AAAA-MM-DD) */
  fecha: string
  /** Hora local (HH:MM) */
  hora: string
  momento: Momento
  /** null en un apunte rápido (solo calorías) */
  producto_id: string | null
  nombre: string
  cantidad: number
  unidad: Unidad
  kcal: number
  proteinas: number
  hidratos: number
  grasas: number
  /** Rompe el ayuno (lo que no lo rompe no cuenta para él) */
  rompe_ayuno: boolean
  prueba?: boolean
}

/** Comida habitual: varios productos con su cantidad que se apuntan de una vez */
export interface Habitual {
  id: string
  nombre: string
  momento: Momento | null
  items: { producto_id: string; cantidad: number }[]
  prueba?: boolean
}

/** Protocolo de ayuno */
export interface AjustesAyuno {
  activo: boolean
  /** Horas de ayuno (14 en 14:10, 16 en 16:8) */
  horas: number
  /** Desde esta fecha, otras horas (14:10 dos semanas y después 16:8) */
  cambio: { desde: string; horas: number } | null
  /** Hora a la que se cierra la ventana de comidas (HH:MM): la de la cena. Se abre `24 - horas` antes */
  ventana_hasta: string
  /** Días con ayuno (0 lunes … 6 domingo; el día en que empieza) */
  dias: DiaSemana[]
  /** Ofrecer un aviso en el calendario del iPhone para el final del ayuno */
  alarma: boolean
}

/**
 * Empezar o terminar el ayuno a mano. El ayuno sale de lo apuntado (la última comida lo empieza y la primera
 * del día siguiente lo termina); estas marcas lo empiezan o lo terminan cuando no se ha apuntado la comida
 */
export interface MarcaAyuno {
  id: string
  tipo: 'inicio' | 'fin'
  /** Fecha y hora (ISO) */
  momento: string
  prueba?: boolean
}

export interface BaseDatos {
  esquema: number
  /** null hasta completar el primer uso */
  perfil: Perfil | null
  sesiones: Sesion[]
  pesadas: Pesada[]
  cambios_plan: CambioPlan[]
  /** Comida (esquema 5): null hasta configurar el objetivo */
  comida: AjustesComida | null
  productos: Producto[]
  apuntes: Apunte[]
  habituales: Habitual[]
  ayuno: AjustesAyuno
  marcas_ayuno: MarcaAyuno[]
}
