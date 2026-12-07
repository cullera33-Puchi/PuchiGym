/**
 * Sesiones y programas de pesas y ejercicios sin pesa, por nivel.
 *
 * Una sesión se compone de bloques:
 *  - tiempo: cada ejercicio un tiempo seguido, sin descanso (calentamiento y estiramientos).
 *  - series: series y repeticiones con descanso. Con «alternar», una serie de cada ejercicio por turnos
 *    (pesa y sin pesa intercalados: mientras descansan los brazos, trabaja otra zona).
 *  - circuito: varias vueltas a una lista, con poco descanso entre ejercicios.
 *  - emom: al empezar cada minuto, unas repeticiones; lo que sobra del minuto es descanso.
 *  - prueba: lo máximo que sale con buena técnica (prueba inicial y de cada programa).
 *
 * Los programas avanzan por sesiones hechas, no por fechas: si un día no se entrena, la siguiente sesión
 * espera. El plan de la semana (plan.ts) recoloca los días.
 */
import { ejercicio } from './ejercicios'
import type { Material, Nivel, Perfil } from './tipos'

/**
 * Qué pesa usar cuando hay varias: con una sola, siempre la misma. Con la mancuerna regulable, el peso ligero,
 * el del medio o el máximo que admite, hasta que el ejercicio sube el suyo
 */
export type Carga = 'ligera' | 'media' | 'pesada'

export interface Item {
  ejercicio: string
  reps?: number
  segundos?: number
  /** Series (bloques de series) */
  series?: number
  carga?: Carga
}

export type Bloque =
  | { tipo: 'tiempo'; titulo: string; items: Item[] }
  | { tipo: 'series'; titulo: string; items: Item[]; descanso: number; alternar?: boolean }
  | { tipo: 'circuito'; titulo: string; items: Item[]; vueltas: number; descanso: number; descanso_vuelta: number }
  | { tipo: 'emom'; titulo: string; items: Item[]; minutos: number }
  | { tipo: 'prueba'; titulo: string; items: Item[]; descanso: number }

export interface Plantilla {
  id: string
  titulo: string
  subtitulo: string
  bloques: Bloque[]
}

export interface Programa {
  id: string
  nombre: string
  nivel: Nivel
  /** Con pesa rusa, con mancuerna o solo con el cuerpo */
  material: Material
  descripcion: string
  semanas: number
  sesionesSemana: number
  /** Secuencia completa: se hacen en orden */
  sesiones: Plantilla[]
}

// ---------------------------------------------------------------------------- Bloques comunes

export const CALENTAMIENTO: Bloque = {
  tipo: 'tiempo',
  titulo: 'Calentamiento',
  items: [
    { ejercicio: 'circulos-brazos', segundos: 40 },
    { ejercicio: 'gato-camello', segundos: 40 },
    { ejercicio: 'bisagra', segundos: 40 },
    { ejercicio: 'sentadilla', segundos: 40 },
    { ejercicio: 'puente', segundos: 40 },
    { ejercicio: 'bird-dog', segundos: 40 },
    { ejercicio: 'escalador', segundos: 40 },
  ],
}

export const CALENTAMIENTO_CORTO: Bloque = {
  tipo: 'tiempo',
  titulo: 'Calentamiento',
  items: [
    { ejercicio: 'circulos-brazos', segundos: 30 },
    { ejercicio: 'bisagra', segundos: 40 },
    { ejercicio: 'sentadilla', segundos: 40 },
  ],
}

export const ESTIRAMIENTOS: Bloque = {
  tipo: 'tiempo',
  titulo: 'Estiramientos',
  items: [
    { ejercicio: 'estiramiento-isquios', segundos: 45 },
    { ejercicio: 'estiramiento-cuadriceps', segundos: 60 },
    { ejercicio: 'postura-nino', segundos: 45 },
  ],
}

const sesion = (id: string, titulo: string, subtitulo: string, bloques: Bloque[]): Plantilla => ({
  id,
  titulo,
  subtitulo,
  bloques: [CALENTAMIENTO, ...bloques, ESTIRAMIENTOS],
})

/** La misma sesión con algo más de trabajo: repeticiones y segundos extra (semana 2 de cada tramo) */
function masDuro(p: Plantilla, id: string, reps: number, segundos: number): Plantilla {
  const ajustar = (it: Item): Item => ({
    ...it,
    reps: it.reps !== undefined ? it.reps + reps : undefined,
    segundos: it.segundos !== undefined ? it.segundos + segundos : undefined,
  })
  return {
    ...p,
    id,
    bloques: p.bloques.map((b) => (b.tipo === 'tiempo' || b.tipo === 'prueba' ? b : { ...b, items: b.items.map(ajustar) })),
  }
}

// ---------------------------------------------------------------------------- Principiante

const A1 = sesion('ini-a', 'Día A', 'Cadera y empuje', [
  {
    tipo: 'series',
    titulo: 'Peso muerto y flexiones, alternando',
    alternar: true,
    descanso: 45,
    items: [
      { ejercicio: 'peso-muerto', series: 3, reps: 8, carga: 'pesada' },
      { ejercicio: 'flexiones', series: 3, reps: 6 },
    ],
  },
  {
    tipo: 'series',
    titulo: 'Puente y plancha, alternando',
    alternar: true,
    descanso: 30,
    items: [
      { ejercicio: 'puente', series: 3, reps: 12 },
      { ejercicio: 'plancha', series: 3, segundos: 20 },
    ],
  },
])

const B1 = sesion('ini-b', 'Día B', 'Piernas y espalda', [
  {
    tipo: 'series',
    titulo: 'Sentadilla goblet y remo, alternando',
    alternar: true,
    descanso: 45,
    items: [
      { ejercicio: 'sentadilla-goblet', series: 3, reps: 6, carga: 'media' },
      { ejercicio: 'remo', series: 3, reps: 8, carga: 'media' },
    ],
  },
  {
    tipo: 'series',
    titulo: 'Zancada y dead bug, alternando',
    alternar: true,
    descanso: 30,
    items: [
      { ejercicio: 'zancada', series: 3, reps: 6 },
      { ejercicio: 'dead-bug', series: 3, reps: 6 },
    ],
  },
])

const C1 = sesion('ini-c', 'Día C', 'Circuito', [
  {
    tipo: 'circuito',
    titulo: 'Circuito',
    vueltas: 4,
    descanso: 15,
    descanso_vuelta: 60,
    items: [
      { ejercicio: 'peso-muerto', reps: 8, carga: 'pesada' },
      { ejercicio: 'flexiones', reps: 5 },
      { ejercicio: 'sentadilla', reps: 10 },
      { ejercicio: 'bird-dog', reps: 6 },
    ],
  },
])

const A3 = sesion('ini-a3', 'Día A', 'Cadera y empuje, con swing', [
  {
    tipo: 'series',
    titulo: 'Swing y flexiones, alternando',
    alternar: true,
    descanso: 45,
    items: [
      { ejercicio: 'swing', series: 4, reps: 10, carga: 'media' },
      { ejercicio: 'flexiones', series: 4, reps: 6 },
    ],
  },
  {
    tipo: 'series',
    titulo: 'Puente con pesa y plancha, alternando',
    alternar: true,
    descanso: 30,
    items: [
      { ejercicio: 'puente-pesa', series: 3, reps: 12, carga: 'pesada' },
      { ejercicio: 'plancha', series: 3, segundos: 25 },
    ],
  },
])

const B3 = sesion('ini-b3', 'Día B', 'Piernas, espalda y press', [
  {
    tipo: 'series',
    titulo: 'Sentadilla goblet y remo, alternando',
    alternar: true,
    descanso: 45,
    items: [
      { ejercicio: 'sentadilla-goblet', series: 3, reps: 8, carga: 'media' },
      { ejercicio: 'remo', series: 3, reps: 10, carga: 'media' },
    ],
  },
  {
    tipo: 'series',
    titulo: 'Press en suelo y zancada, alternando',
    alternar: true,
    descanso: 45,
    items: [
      { ejercicio: 'press-suelo', series: 3, reps: 6, carga: 'ligera' },
      { ejercicio: 'zancada', series: 3, reps: 8 },
    ],
  },
])

const C3 = sesion('ini-c3', 'Día C', 'Circuito con swing', [
  {
    tipo: 'circuito',
    titulo: 'Circuito',
    vueltas: 4,
    descanso: 15,
    descanso_vuelta: 60,
    items: [
      { ejercicio: 'swing', reps: 10, carga: 'media' },
      { ejercicio: 'flexiones', reps: 6 },
      { ejercicio: 'sentadilla-goblet', reps: 6, carga: 'media' },
      { ejercicio: 'escalador', reps: 8 },
    ],
  },
])

const INICIACION: Programa = {
  id: 'primeras-4-semanas',
  nombre: 'Primeras 4 semanas',
  nivel: 'principiante',
  material: 'pesa',
  descripcion: 'Técnica de los ejercicios básicos con una pesa, alternando con ejercicios sin pesa. En la semana 3 entran el swing y el press en suelo.',
  semanas: 4,
  sesionesSemana: 3,
  sesiones: [A1, B1, C1, masDuro(A1, 'ini-a2', 2, 5), masDuro(B1, 'ini-b2', 2, 0), masDuro(C1, 'ini-c2', 1, 0), A3, B3, C3, masDuro(A3, 'ini-a4', 2, 5), masDuro(B3, 'ini-b4', 2, 0), masDuro(C3, 'ini-c4', 2, 0)],
}

// ---------------------------------------------------------------------------- Intermedio

const I1 = sesion('int-1', 'Día 1', 'Swing y empuje', [
  {
    tipo: 'series',
    titulo: 'Swing y flexiones, alternando',
    alternar: true,
    descanso: 45,
    items: [
      { ejercicio: 'swing', series: 5, reps: 12, carga: 'pesada' },
      { ejercicio: 'flexiones', series: 5, reps: 8 },
    ],
  },
  {
    tipo: 'series',
    titulo: 'Sentadilla goblet y plancha, alternando',
    alternar: true,
    descanso: 45,
    items: [
      { ejercicio: 'sentadilla-goblet', series: 3, reps: 10, carga: 'pesada' },
      { ejercicio: 'plancha', series: 3, segundos: 30 },
    ],
  },
])

const I2 = sesion('int-2', 'Día 2', 'Press y tirón', [
  {
    tipo: 'series',
    titulo: 'Press de pie y remo, alternando',
    alternar: true,
    descanso: 60,
    items: [
      { ejercicio: 'press-pie', series: 4, reps: 5, carga: 'ligera' },
      { ejercicio: 'remo', series: 4, reps: 10, carga: 'pesada' },
    ],
  },
  {
    tipo: 'series',
    titulo: 'Zancada con pesa y dead bug, alternando',
    alternar: true,
    descanso: 45,
    items: [
      { ejercicio: 'zancada-goblet', series: 3, reps: 8, carga: 'media' },
      { ejercicio: 'dead-bug', series: 3, reps: 8 },
    ],
  },
])

const I3 = sesion('int-3', 'Día 3', 'Cada minuto', [
  {
    tipo: 'emom',
    titulo: 'Al empezar cada minuto, 12 minutos',
    minutos: 12,
    items: [
      { ejercicio: 'swing', reps: 12, carga: 'pesada' },
      { ejercicio: 'sentadilla-goblet', reps: 6, carga: 'media' },
      { ejercicio: 'flexiones', reps: 6 },
    ],
  },
  {
    tipo: 'series',
    titulo: 'Peso muerto a una pierna y plancha lateral, alternando',
    alternar: true,
    descanso: 30,
    items: [
      { ejercicio: 'peso-muerto-una-pierna', series: 3, reps: 6, carga: 'media' },
      { ejercicio: 'plancha-lateral', series: 3, segundos: 20 },
    ],
  },
])

const FUERZA_FONDO: Programa = {
  id: 'fuerza-y-fondo',
  nombre: 'Fuerza y fondo',
  nivel: 'intermedio',
  material: 'pesa',
  descripcion: 'Más volumen de swing, press de pie y una sesión de cada minuto. Para cuando la técnica de los básicos está asentada.',
  semanas: 4,
  sesionesSemana: 3,
  sesiones: [I1, I2, I3, masDuro(I1, 'int-1b', 1, 5), masDuro(I2, 'int-2b', 1, 0), masDuro(I3, 'int-3b', 1, 5), masDuro(I1, 'int-1c', 2, 10), masDuro(I2, 'int-2c', 2, 0), masDuro(I3, 'int-3c', 2, 10), masDuro(I1, 'int-1d', 3, 15), masDuro(I2, 'int-2d', 3, 0), masDuro(I3, 'int-3d', 3, 15)],
}

// ---------------------------------------------------------------------------- Avanzado

const V1 = sesion('ava-1', 'Día 1', 'Una mano', [
  {
    tipo: 'series',
    titulo: 'Swing a una mano y flexiones, alternando',
    alternar: true,
    descanso: 45,
    items: [
      { ejercicio: 'swing-una-mano', series: 5, reps: 10, carga: 'pesada' },
      { ejercicio: 'flexiones', series: 5, reps: 10 },
    ],
  },
  {
    tipo: 'series',
    titulo: 'Press de pie y peso muerto a una pierna, alternando',
    alternar: true,
    descanso: 60,
    items: [
      { ejercicio: 'press-pie', series: 4, reps: 6, carga: 'media' },
      { ejercicio: 'peso-muerto-una-pierna', series: 4, reps: 8, carga: 'pesada' },
    ],
  },
])

const V2 = sesion('ava-2', 'Día 2', 'Levantamiento turco', [
  {
    tipo: 'series',
    titulo: 'Levantamiento turco y oso, alternando',
    alternar: true,
    descanso: 60,
    items: [
      { ejercicio: 'levantamiento-turco', series: 3, reps: 2, carga: 'ligera' },
      { ejercicio: 'oso', series: 3, segundos: 30 },
    ],
  },
  {
    tipo: 'series',
    titulo: 'Zancada con pesa y remo, alternando',
    alternar: true,
    descanso: 45,
    items: [
      { ejercicio: 'zancada-goblet', series: 3, reps: 10, carga: 'pesada' },
      { ejercicio: 'remo', series: 3, reps: 12, carga: 'pesada' },
    ],
  },
])

const V3 = sesion('ava-3', 'Día 3', 'Circuito largo', [
  {
    tipo: 'circuito',
    titulo: 'Circuito',
    vueltas: 5,
    descanso: 10,
    descanso_vuelta: 60,
    items: [
      { ejercicio: 'swing', reps: 15, carga: 'pesada' },
      { ejercicio: 'sentadilla-goblet', reps: 8, carga: 'pesada' },
      { ejercicio: 'remo', reps: 8, carga: 'pesada' },
      { ejercicio: 'press-pie', reps: 5, carga: 'media' },
      { ejercicio: 'escalador', reps: 10 },
    ],
  },
])

const UNA_PESA: Programa = {
  id: 'una-pesa-avanzado',
  nombre: 'Una pesa, nivel alto',
  nivel: 'avanzado',
  material: 'pesa',
  descripcion: 'Ejercicios a una mano, levantamiento turco y circuitos largos. Saca partido a una sola pesa cuando ya se te queda corta a dos manos.',
  semanas: 4,
  sesionesSemana: 3,
  sesiones: [V1, V2, V3, masDuro(V1, 'ava-1b', 1, 0), masDuro(V2, 'ava-2b', 1, 5), masDuro(V3, 'ava-3b', 1, 0), masDuro(V1, 'ava-1c', 2, 0), masDuro(V2, 'ava-2c', 2, 10), masDuro(V3, 'ava-3c', 2, 0), masDuro(V1, 'ava-1d', 3, 0), masDuro(V2, 'ava-2d', 3, 15), masDuro(V3, 'ava-3d', 3, 0)],
}

// ---------------------------------------------------------------------------- Calistenia, sin pesa (v0.4.0)

const K_A = sesion('cal-a', 'Día A', 'Piernas y empuje', [
  {
    tipo: 'series',
    titulo: 'Sentadilla y flexiones, alternando',
    alternar: true,
    descanso: 45,
    items: [
      { ejercicio: 'sentadilla', series: 3, reps: 12 },
      { ejercicio: 'flexiones', series: 3, reps: 6 },
    ],
  },
  {
    tipo: 'series',
    titulo: 'Puente y plancha, alternando',
    alternar: true,
    descanso: 30,
    items: [
      { ejercicio: 'puente', series: 3, reps: 12 },
      { ejercicio: 'plancha', series: 3, segundos: 20 },
    ],
  },
])

const K_B = sesion('cal-b', 'Día B', 'Cadera y espalda', [
  {
    tipo: 'series',
    titulo: 'Peso muerto a una pierna e Y, T y W, alternando',
    alternar: true,
    descanso: 45,
    items: [
      { ejercicio: 'bisagra-una-pierna', series: 3, reps: 6 },
      { ejercicio: 'ytw', series: 3, reps: 5 },
    ],
  },
  {
    tipo: 'series',
    titulo: 'Zancada y dead bug, alternando',
    alternar: true,
    descanso: 30,
    items: [
      { ejercicio: 'zancada', series: 3, reps: 6 },
      { ejercicio: 'dead-bug', series: 3, reps: 6 },
    ],
  },
])

const K_C = sesion('cal-c', 'Día C', 'Circuito', [
  {
    tipo: 'circuito',
    titulo: 'Circuito',
    vueltas: 3,
    descanso: 15,
    descanso_vuelta: 60,
    items: [
      { ejercicio: 'sentadilla', reps: 12 },
      { ejercicio: 'flexiones', reps: 5 },
      { ejercicio: 'bird-dog', reps: 6 },
      { ejercicio: 'puente', reps: 12 },
      { ejercicio: 'plancha', segundos: 20 },
    ],
  },
])

const K_A3 = sesion('cal-a3', 'Día A', 'Piernas, empuje y costados', [
  {
    tipo: 'series',
    titulo: 'Zancada y flexiones, alternando',
    alternar: true,
    descanso: 45,
    items: [
      { ejercicio: 'zancada', series: 4, reps: 8 },
      { ejercicio: 'flexiones', series: 4, reps: 6 },
    ],
  },
  {
    tipo: 'series',
    titulo: 'Sentadilla y plancha lateral, alternando',
    alternar: true,
    descanso: 30,
    items: [
      { ejercicio: 'sentadilla', series: 3, reps: 15 },
      { ejercicio: 'plancha-lateral', series: 3, segundos: 15 },
    ],
  },
])

const K_B3 = sesion('cal-b3', 'Día B', 'Cadera, espalda y brazos', [
  {
    tipo: 'series',
    titulo: 'Peso muerto a una pierna e Y, T y W, alternando',
    alternar: true,
    descanso: 45,
    items: [
      { ejercicio: 'bisagra-una-pierna', series: 3, reps: 8 },
      { ejercicio: 'ytw', series: 3, reps: 6 },
    ],
  },
  {
    tipo: 'series',
    titulo: 'Fondos en silla y puente, alternando',
    alternar: true,
    descanso: 30,
    items: [
      { ejercicio: 'fondos-silla', series: 3, reps: 6 },
      { ejercicio: 'puente', series: 3, reps: 15 },
    ],
  },
])

const K_C3 = sesion('cal-c3', 'Día C', 'Cada minuto', [
  {
    tipo: 'emom',
    titulo: 'Al empezar cada minuto, 10 minutos',
    minutos: 10,
    items: [
      { ejercicio: 'sentadilla', reps: 12 },
      { ejercicio: 'flexiones', reps: 5 },
    ],
  },
  {
    tipo: 'series',
    titulo: 'Superman y dead bug, alternando',
    alternar: true,
    descanso: 30,
    items: [
      { ejercicio: 'superman', series: 3, reps: 8 },
      { ejercicio: 'dead-bug', series: 3, reps: 8 },
    ],
  },
])

const CALISTENIA_INICIO: Programa = {
  id: 'calistenia-inicio',
  nombre: 'Calistenia: primeras 4 semanas',
  nivel: 'principiante',
  material: 'cuerpo',
  descripcion: 'Solo con el cuerpo, sin pesa ni saltos: sentadilla, flexiones, peso muerto a una pierna y espalda. En la semana 3 entran la plancha lateral, los fondos y una sesión de cada minuto.',
  semanas: 4,
  sesionesSemana: 3,
  sesiones: [K_A, K_B, K_C, masDuro(K_A, 'cal-a2', 2, 5), masDuro(K_B, 'cal-b2', 2, 0), masDuro(K_C, 'cal-c2', 2, 5), K_A3, K_B3, K_C3, masDuro(K_A3, 'cal-a4', 2, 5), masDuro(K_B3, 'cal-b4', 2, 0), masDuro(K_C3, 'cal-c4', 1, 0)],
}

const K1 = sesion('cal-1', 'Día 1', 'Piernas y empuje', [
  {
    tipo: 'series',
    titulo: 'Sentadilla búlgara y flexiones, alternando',
    alternar: true,
    descanso: 60,
    items: [
      { ejercicio: 'sentadilla-bulgara', series: 4, reps: 8 },
      { ejercicio: 'flexiones', series: 4, reps: 10 },
    ],
  },
  {
    tipo: 'series',
    titulo: 'Flexiones en pica y barca, alternando',
    alternar: true,
    descanso: 45,
    items: [
      { ejercicio: 'pica', series: 3, reps: 6 },
      { ejercicio: 'barca', series: 3, segundos: 20 },
    ],
  },
])

const K2 = sesion('cal-2', 'Día 2', 'Cadera y espalda', [
  {
    tipo: 'series',
    titulo: 'Peso muerto a una pierna e Y, T y W, alternando',
    alternar: true,
    descanso: 45,
    items: [
      { ejercicio: 'bisagra-una-pierna', series: 4, reps: 10 },
      { ejercicio: 'ytw', series: 4, reps: 8 },
    ],
  },
  {
    tipo: 'series',
    titulo: 'Zancada y plancha lateral, alternando',
    alternar: true,
    descanso: 45,
    items: [
      { ejercicio: 'zancada', series: 3, reps: 10 },
      { ejercicio: 'plancha-lateral', series: 3, segundos: 25 },
    ],
  },
])

const K3 = sesion('cal-3', 'Día 3', 'Cada minuto', [
  {
    tipo: 'emom',
    titulo: 'Al empezar cada minuto, 12 minutos',
    minutos: 12,
    items: [
      { ejercicio: 'sentadilla', reps: 15 },
      { ejercicio: 'flexiones', reps: 8 },
      { ejercicio: 'puente', reps: 15 },
    ],
  },
  {
    tipo: 'series',
    titulo: 'Fondos en silla y superman, alternando',
    alternar: true,
    descanso: 30,
    items: [
      { ejercicio: 'fondos-silla', series: 3, reps: 8 },
      { ejercicio: 'superman', series: 3, reps: 10 },
    ],
  },
])

const CALISTENIA_FUERZA: Programa = {
  id: 'calistenia-fuerza',
  nombre: 'Calistenia: fuerza y fondo',
  nivel: 'intermedio',
  material: 'cuerpo',
  descripcion: 'Sentadilla búlgara, flexiones en pica y barca, con más volumen y una sesión de cada minuto. Para cuando las primeras 4 semanas se quedan cortas.',
  semanas: 4,
  sesionesSemana: 3,
  sesiones: [K1, K2, K3, masDuro(K1, 'cal-1b', 1, 5), masDuro(K2, 'cal-2b', 1, 5), masDuro(K3, 'cal-3b', 1, 0), masDuro(K1, 'cal-1c', 2, 10), masDuro(K2, 'cal-2c', 2, 10), masDuro(K3, 'cal-3c', 2, 0), masDuro(K1, 'cal-1d', 3, 15), masDuro(K2, 'cal-2d', 3, 15), masDuro(K3, 'cal-3d', 3, 0)],
}

const KV1 = sesion('cal-v1', 'Día 1', 'Piernas y empuje', [
  {
    tipo: 'series',
    titulo: 'Sentadilla búlgara y flexiones, alternando',
    alternar: true,
    descanso: 60,
    items: [
      { ejercicio: 'sentadilla-bulgara', series: 4, reps: 10 },
      { ejercicio: 'flexiones', series: 4, reps: 14 },
    ],
  },
  {
    tipo: 'series',
    titulo: 'Flexiones en pica y barca, alternando',
    alternar: true,
    descanso: 45,
    items: [
      { ejercicio: 'pica', series: 4, reps: 8 },
      { ejercicio: 'barca', series: 4, segundos: 30 },
    ],
  },
])

const KV2 = sesion('cal-v2', 'Día 2', 'Cadera y espalda', [
  {
    tipo: 'series',
    titulo: 'Peso muerto a una pierna e Y, T y W, alternando',
    alternar: true,
    descanso: 45,
    items: [
      { ejercicio: 'bisagra-una-pierna', series: 4, reps: 12 },
      { ejercicio: 'ytw', series: 4, reps: 10 },
    ],
  },
  {
    tipo: 'series',
    titulo: 'Zancada y plancha lateral, alternando',
    alternar: true,
    descanso: 45,
    items: [
      { ejercicio: 'zancada', series: 4, reps: 12 },
      { ejercicio: 'plancha-lateral', series: 4, segundos: 30 },
    ],
  },
])

const KV3 = sesion('cal-v3', 'Día 3', 'Cada minuto', [
  {
    tipo: 'emom',
    titulo: 'Al empezar cada minuto, 15 minutos',
    minutos: 15,
    items: [
      { ejercicio: 'sentadilla', reps: 18 },
      { ejercicio: 'flexiones', reps: 10 },
      { ejercicio: 'pica', reps: 6 },
    ],
  },
  {
    tipo: 'series',
    titulo: 'Fondos en silla y superman, alternando',
    alternar: true,
    descanso: 30,
    items: [
      { ejercicio: 'fondos-silla', series: 4, reps: 12 },
      { ejercicio: 'superman', series: 4, reps: 12 },
    ],
  },
])

const CALISTENIA_ALTO: Programa = {
  id: 'calistenia-alto',
  nombre: 'Calistenia: nivel alto',
  nivel: 'avanzado',
  material: 'cuerpo',
  descripcion: 'Más series y repeticiones de los ejercicios de fuerza y fondo, y 15 minutos de cada minuto. Para cuando llegas a las marcas del nivel avanzado sin pesa.',
  semanas: 4,
  sesionesSemana: 3,
  sesiones: [KV1, KV2, KV3, masDuro(KV1, 'cal-v1b', 1, 5), masDuro(KV2, 'cal-v2b', 1, 5), masDuro(KV3, 'cal-v3b', 1, 0), masDuro(KV1, 'cal-v1c', 2, 10), masDuro(KV2, 'cal-v2c', 2, 10), masDuro(KV3, 'cal-v3c', 2, 0), masDuro(KV1, 'cal-v1d', 3, 15), masDuro(KV2, 'cal-v2d', 3, 15), masDuro(KV3, 'cal-v3d', 3, 0)],
}

// ---------------------------------------------------------------------------- Mancuerna regulable (v0.6.0)
// Una sola mancuerna: cada bloque tiene como mucho un ejercicio con ella, para no cambiar el peso entre series.
// El peso solo cambia entre bloques, en el descanso de en medio (DESCANSO_CAMBIO_PESO en pasos.ts)

const M_A1 = sesion('man-a', 'Día A', 'Cadera y empuje', [
  {
    tipo: 'series',
    titulo: 'Peso muerto rumano y flexiones, alternando',
    alternar: true,
    descanso: 45,
    items: [
      { ejercicio: 'mancuerna-rumano', series: 3, reps: 8, carga: 'pesada' },
      { ejercicio: 'flexiones', series: 3, reps: 6 },
    ],
  },
  {
    tipo: 'series',
    titulo: 'Puente con mancuerna y plancha, alternando',
    alternar: true,
    descanso: 30,
    items: [
      { ejercicio: 'mancuerna-puente', series: 3, reps: 12, carga: 'pesada' },
      { ejercicio: 'plancha', series: 3, segundos: 20 },
    ],
  },
])

const M_B1 = sesion('man-b', 'Día B', 'Piernas y espalda', [
  {
    tipo: 'series',
    titulo: 'Sentadilla goblet y dead bug, alternando',
    alternar: true,
    descanso: 45,
    items: [
      { ejercicio: 'mancuerna-goblet', series: 3, reps: 8, carga: 'media' },
      { ejercicio: 'dead-bug', series: 3, reps: 6 },
    ],
  },
  {
    tipo: 'series',
    titulo: 'Remo y zancada, alternando',
    alternar: true,
    descanso: 45,
    items: [
      { ejercicio: 'mancuerna-remo', series: 3, reps: 8, carga: 'media' },
      { ejercicio: 'zancada', series: 3, reps: 6 },
    ],
  },
])

const M_C1 = sesion('man-c', 'Día C', 'Circuito', [
  {
    tipo: 'circuito',
    titulo: 'Circuito',
    vueltas: 4,
    descanso: 15,
    descanso_vuelta: 60,
    items: [
      { ejercicio: 'mancuerna-rumano', reps: 10, carga: 'pesada' },
      { ejercicio: 'flexiones', reps: 5 },
      { ejercicio: 'sentadilla', reps: 10 },
      { ejercicio: 'bird-dog', reps: 6 },
    ],
  },
])

const M_A3 = sesion('man-a3', 'Día A', 'Cadera y empuje, con press', [
  {
    tipo: 'series',
    titulo: 'Peso muerto rumano y flexiones, alternando',
    alternar: true,
    descanso: 45,
    items: [
      { ejercicio: 'mancuerna-rumano', series: 4, reps: 10, carga: 'pesada' },
      { ejercicio: 'flexiones', series: 4, reps: 6 },
    ],
  },
  {
    tipo: 'series',
    titulo: 'Press en suelo y plancha, alternando',
    alternar: true,
    descanso: 45,
    items: [
      { ejercicio: 'mancuerna-press-suelo', series: 3, reps: 8, carga: 'ligera' },
      { ejercicio: 'plancha', series: 3, segundos: 25 },
    ],
  },
])

const M_B3 = sesion('man-b3', 'Día B', 'Piernas, espalda y pullover', [
  {
    tipo: 'series',
    titulo: 'Sentadilla goblet y bird dog, alternando',
    alternar: true,
    descanso: 45,
    items: [
      { ejercicio: 'mancuerna-goblet', series: 3, reps: 10, carga: 'media' },
      { ejercicio: 'bird-dog', series: 3, reps: 6 },
    ],
  },
  {
    tipo: 'series',
    titulo: 'Remo y zancada, alternando',
    alternar: true,
    descanso: 45,
    items: [
      { ejercicio: 'mancuerna-remo', series: 3, reps: 10, carga: 'media' },
      { ejercicio: 'zancada', series: 3, reps: 8 },
    ],
  },
  {
    tipo: 'series',
    titulo: 'Pullover y dead bug, alternando',
    alternar: true,
    descanso: 30,
    items: [
      { ejercicio: 'mancuerna-pullover', series: 2, reps: 10, carga: 'ligera' },
      { ejercicio: 'dead-bug', series: 2, reps: 6 },
    ],
  },
])

const M_C3 = sesion('man-c3', 'Día C', 'Circuito y paseo', [
  {
    tipo: 'circuito',
    titulo: 'Circuito',
    vueltas: 4,
    descanso: 15,
    descanso_vuelta: 60,
    items: [
      { ejercicio: 'mancuerna-goblet', reps: 8, carga: 'media' },
      { ejercicio: 'flexiones', reps: 6 },
      { ejercicio: 'puente', reps: 12 },
      { ejercicio: 'escalador', reps: 8 },
    ],
  },
  {
    tipo: 'series',
    titulo: 'Paseo con la mancuerna',
    descanso: 30,
    items: [{ ejercicio: 'mancuerna-paseo', series: 2, segundos: 40, carga: 'pesada' }],
  },
])

const MANCUERNA_INICIO: Programa = {
  id: 'mancuerna-inicio',
  nombre: 'Mancuerna: primeras 4 semanas',
  nivel: 'principiante',
  material: 'mancuerna',
  descripcion: 'Técnica de los básicos con una mancuerna regulable, alternando con ejercicios sin pesa. En la semana 3 entran el press en suelo, el pullover y el paseo.',
  semanas: 4,
  sesionesSemana: 3,
  sesiones: [M_A1, M_B1, M_C1, masDuro(M_A1, 'man-a2', 2, 5), masDuro(M_B1, 'man-b2', 2, 0), masDuro(M_C1, 'man-c2', 1, 0), M_A3, M_B3, M_C3, masDuro(M_A3, 'man-a4', 2, 5), masDuro(M_B3, 'man-b4', 2, 0), masDuro(M_C3, 'man-c4', 2, 5)],
}

const M_I1 = sesion('mi-1', 'Día 1', 'Piernas y empuje', [
  {
    tipo: 'series',
    titulo: 'Sentadilla goblet y flexiones, alternando',
    alternar: true,
    descanso: 60,
    items: [
      { ejercicio: 'mancuerna-goblet', series: 4, reps: 10, carga: 'pesada' },
      { ejercicio: 'flexiones', series: 4, reps: 8 },
    ],
  },
  {
    tipo: 'series',
    titulo: 'Peso muerto a una pierna y plancha, alternando',
    alternar: true,
    descanso: 45,
    items: [
      { ejercicio: 'mancuerna-una-pierna', series: 3, reps: 8, carga: 'media' },
      { ejercicio: 'plancha', series: 3, segundos: 30 },
    ],
  },
])

const M_I2 = sesion('mi-2', 'Día 2', 'Press y tirón', [
  {
    tipo: 'series',
    titulo: 'Press de pie y sentadilla, alternando',
    alternar: true,
    descanso: 60,
    items: [
      { ejercicio: 'mancuerna-press-pie', series: 4, reps: 6, carga: 'ligera' },
      { ejercicio: 'sentadilla', series: 4, reps: 12 },
    ],
  },
  {
    tipo: 'series',
    titulo: 'Remo y dead bug, alternando',
    alternar: true,
    descanso: 45,
    items: [
      { ejercicio: 'mancuerna-remo', series: 4, reps: 10, carga: 'pesada' },
      { ejercicio: 'dead-bug', series: 4, reps: 8 },
    ],
  },
])

const M_I3 = sesion('mi-3', 'Día 3', 'Cada minuto', [
  {
    tipo: 'emom',
    titulo: 'Al empezar cada minuto, 12 minutos',
    minutos: 12,
    items: [
      { ejercicio: 'mancuerna-rumano', reps: 10, carga: 'pesada' },
      { ejercicio: 'flexiones', reps: 6 },
      { ejercicio: 'sentadilla', reps: 12 },
    ],
  },
  {
    tipo: 'series',
    titulo: 'Sentadilla búlgara y plancha lateral, alternando',
    alternar: true,
    descanso: 45,
    items: [
      { ejercicio: 'mancuerna-bulgara', series: 3, reps: 8, carga: 'ligera' },
      { ejercicio: 'plancha-lateral', series: 3, segundos: 20 },
    ],
  },
])

const MANCUERNA_FUERZA: Programa = {
  id: 'mancuerna-fuerza',
  nombre: 'Mancuerna: fuerza y fondo',
  nivel: 'intermedio',
  material: 'mancuerna',
  descripcion: 'Más series, press de pie, sentadilla búlgara y una sesión de cada minuto. Para cuando los básicos con mancuerna ya salen con buena técnica.',
  semanas: 4,
  sesionesSemana: 3,
  sesiones: [M_I1, M_I2, M_I3, masDuro(M_I1, 'mi-1b', 1, 5), masDuro(M_I2, 'mi-2b', 1, 0), masDuro(M_I3, 'mi-3b', 1, 5), masDuro(M_I1, 'mi-1c', 2, 10), masDuro(M_I2, 'mi-2c', 2, 0), masDuro(M_I3, 'mi-3c', 2, 10), masDuro(M_I1, 'mi-1d', 3, 15), masDuro(M_I2, 'mi-2d', 3, 0), masDuro(M_I3, 'mi-3d', 3, 15)],
}

const M_V1 = sesion('mv-1', 'Día 1', 'Una pierna y empuje', [
  {
    tipo: 'series',
    titulo: 'Sentadilla búlgara y flexiones, alternando',
    alternar: true,
    descanso: 60,
    items: [
      { ejercicio: 'mancuerna-bulgara', series: 4, reps: 10, carga: 'media' },
      { ejercicio: 'flexiones', series: 4, reps: 12 },
    ],
  },
  {
    tipo: 'series',
    titulo: 'Press de pie y barca, alternando',
    alternar: true,
    descanso: 60,
    items: [
      { ejercicio: 'mancuerna-press-pie', series: 4, reps: 8, carga: 'media' },
      { ejercicio: 'barca', series: 4, segundos: 20 },
    ],
  },
])

const M_V2 = sesion('mv-2', 'Día 2', 'Cadera y tirón', [
  {
    tipo: 'series',
    titulo: 'Peso muerto a una pierna y flexiones en pica, alternando',
    alternar: true,
    descanso: 60,
    items: [
      { ejercicio: 'mancuerna-una-pierna', series: 4, reps: 10, carga: 'pesada' },
      { ejercicio: 'pica', series: 4, reps: 6 },
    ],
  },
  {
    tipo: 'series',
    titulo: 'Remo y superman, alternando',
    alternar: true,
    descanso: 45,
    items: [
      { ejercicio: 'mancuerna-remo', series: 4, reps: 12, carga: 'pesada' },
      { ejercicio: 'superman', series: 4, reps: 10 },
    ],
  },
  {
    tipo: 'series',
    titulo: 'Pullover',
    descanso: 45,
    items: [{ ejercicio: 'mancuerna-pullover', series: 3, reps: 12, carga: 'media' }],
  },
])

const M_V3 = sesion('mv-3', 'Día 3', 'Circuito largo', [
  {
    tipo: 'circuito',
    titulo: 'Circuito',
    vueltas: 5,
    descanso: 10,
    descanso_vuelta: 60,
    items: [
      { ejercicio: 'mancuerna-goblet', reps: 12, carga: 'pesada' },
      { ejercicio: 'flexiones', reps: 10 },
      { ejercicio: 'zancada', reps: 10 },
      { ejercicio: 'oso', segundos: 30 },
      { ejercicio: 'escalador', reps: 10 },
    ],
  },
  {
    tipo: 'series',
    titulo: 'Paseo con la mancuerna',
    descanso: 30,
    items: [{ ejercicio: 'mancuerna-paseo', series: 3, segundos: 45, carga: 'pesada' }],
  },
])

const MANCUERNA_ALTO: Programa = {
  id: 'mancuerna-alto',
  nombre: 'Mancuerna: nivel alto',
  nivel: 'avanzado',
  material: 'mancuerna',
  descripcion: 'Una pierna, press de pie y circuitos largos con la mancuerna al máximo. Si se te queda corta, la app te propone la pesa rusa.',
  semanas: 4,
  sesionesSemana: 3,
  sesiones: [M_V1, M_V2, M_V3, masDuro(M_V1, 'mv-1b', 1, 5), masDuro(M_V2, 'mv-2b', 1, 0), masDuro(M_V3, 'mv-3b', 1, 5), masDuro(M_V1, 'mv-1c', 2, 5), masDuro(M_V2, 'mv-2c', 2, 0), masDuro(M_V3, 'mv-3c', 2, 5), masDuro(M_V1, 'mv-1d', 3, 10), masDuro(M_V2, 'mv-2d', 3, 0), masDuro(M_V3, 'mv-3d', 3, 10)],
}

export const PROGRAMAS: Programa[] = [INICIACION, FUERZA_FONDO, UNA_PESA, MANCUERNA_INICIO, MANCUERNA_FUERZA, MANCUERNA_ALTO, CALISTENIA_INICIO, CALISTENIA_FUERZA, CALISTENIA_ALTO]

// ---------------------------------------------------------------------------- Sesiones sueltas

export const PRUEBA: Plantilla = {
  id: 'prueba',
  titulo: 'Prueba de nivel',
  subtitulo: 'Lo máximo que te sale con buena técnica',
  bloques: [
    CALENTAMIENTO,
    {
      tipo: 'prueba',
      titulo: 'Prueba',
      descanso: 90,
      items: [
        { ejercicio: 'flexiones' },
        // Con varias pesas, la pesada: las marcas de subir de nivel piden 12 y 16 kg (v0.5.1: antes, la del medio)
        { ejercicio: 'sentadilla-goblet', carga: 'pesada' },
        { ejercicio: 'peso-muerto', carga: 'pesada' },
        { ejercicio: 'plancha' },
      ],
    },
    ESTIRAMIENTOS,
  ],
}

/** Prueba de nivel sin pesa: los mismos ejercicios de cuerpo que la de pesa y la sentadilla sin peso */
export const PRUEBA_CUERPO: Plantilla = {
  id: 'prueba-cuerpo',
  titulo: 'Prueba de nivel',
  subtitulo: 'Lo máximo que te sale con buena técnica, sin pesa',
  bloques: [
    CALENTAMIENTO,
    {
      tipo: 'prueba',
      titulo: 'Prueba',
      descanso: 90,
      items: [{ ejercicio: 'flexiones' }, { ejercicio: 'sentadilla' }, { ejercicio: 'plancha' }],
    },
    ESTIRAMIENTOS,
  ],
}

/** Prueba de nivel con mancuerna (v0.6.0): la goblet y el peso muerto rumano con el peso máximo */
export const PRUEBA_MANCUERNA: Plantilla = {
  id: 'prueba-mancuerna',
  titulo: 'Prueba de nivel',
  subtitulo: 'Lo máximo que te sale con buena técnica, con la mancuerna',
  bloques: [
    CALENTAMIENTO,
    {
      tipo: 'prueba',
      titulo: 'Prueba',
      descanso: 90,
      items: [{ ejercicio: 'flexiones' }, { ejercicio: 'mancuerna-goblet', carga: 'pesada' }, { ejercicio: 'mancuerna-rumano', carga: 'pesada' }, { ejercicio: 'plancha' }],
    },
    ESTIRAMIENTOS,
  ],
}

export const PRUEBAS: Record<Material, Plantilla> = { pesa: PRUEBA, mancuerna: PRUEBA_MANCUERNA, cuerpo: PRUEBA_CUERPO }

export const esPrueba = (plantillaId: string): boolean => Object.values(PRUEBAS).some((p) => p.id === plantillaId)

export const SUELTAS: Plantilla[] = [
  {
    id: 'expres-10',
    titulo: 'Exprés',
    subtitulo: '12 minutos para los días sin tiempo',
    bloques: [
      CALENTAMIENTO_CORTO,
      {
        tipo: 'emom',
        titulo: 'Al empezar cada minuto, 10 minutos',
        minutos: 10,
        items: [
          { ejercicio: 'peso-muerto', reps: 8, carga: 'pesada' },
          { ejercicio: 'flexiones', reps: 5 },
        ],
      },
    ],
  },
  {
    id: 'expres-cuerpo',
    titulo: 'Exprés sin pesa',
    subtitulo: '12 minutos para los días sin tiempo',
    bloques: [
      CALENTAMIENTO_CORTO,
      {
        tipo: 'emom',
        titulo: 'Al empezar cada minuto, 10 minutos',
        minutos: 10,
        items: [
          { ejercicio: 'sentadilla', reps: 12 },
          { ejercicio: 'flexiones', reps: 5 },
        ],
      },
    ],
  },
  {
    id: 'expres-mancuerna',
    titulo: 'Exprés con mancuerna',
    subtitulo: '12 minutos para los días sin tiempo',
    bloques: [
      CALENTAMIENTO_CORTO,
      {
        tipo: 'emom',
        titulo: 'Al empezar cada minuto, 10 minutos',
        minutos: 10,
        items: [
          { ejercicio: 'mancuerna-goblet', reps: 8, carga: 'media' },
          { ejercicio: 'flexiones', reps: 5 },
        ],
      },
    ],
  },
  {
    id: 'sin-pesa-15',
    titulo: 'Sin pesa',
    subtitulo: 'Solo con el propio cuerpo, sin saltos',
    bloques: [
      CALENTAMIENTO_CORTO,
      {
        tipo: 'circuito',
        titulo: 'Circuito',
        vueltas: 3,
        descanso: 10,
        descanso_vuelta: 60,
        items: [
          { ejercicio: 'sentadilla', reps: 10 },
          { ejercicio: 'flexiones', reps: 6 },
          { ejercicio: 'zancada', reps: 6 },
          { ejercicio: 'puente', reps: 12 },
          { ejercicio: 'plancha', segundos: 20 },
          { ejercicio: 'superman', reps: 8 },
        ],
      },
      ESTIRAMIENTOS,
    ],
  },
  {
    id: 'movilidad',
    titulo: 'Movilidad',
    subtitulo: '10 minutos para soltar el cuerpo, ideal en los días de descanso',
    bloques: [
      {
        tipo: 'tiempo',
        titulo: 'Movilidad, dos vueltas',
        items: [
          { ejercicio: 'gato-camello', segundos: 60 },
          { ejercicio: 'circulos-brazos', segundos: 45 },
          { ejercicio: 'bisagra', segundos: 45 },
          { ejercicio: 'estiramiento-isquios', segundos: 60 },
          { ejercicio: 'estiramiento-cuadriceps', segundos: 60 },
          { ejercicio: 'postura-nino', segundos: 60 },
          { ejercicio: 'gato-camello', segundos: 45 },
          { ejercicio: 'circulos-brazos', segundos: 30 },
          { ejercicio: 'bisagra', segundos: 45 },
          { ejercicio: 'estiramiento-isquios', segundos: 45 },
          { ejercicio: 'estiramiento-cuadriceps', segundos: 45 },
          { ejercicio: 'postura-nino', segundos: 60 },
        ],
      },
    ],
  },
]

const TODAS = new Map<string, Plantilla>()
for (const p of PROGRAMAS) for (const s of p.sesiones) TODAS.set(s.id, s)
for (const s of [...SUELTAS, ...Object.values(PRUEBAS)]) TODAS.set(s.id, s)

export function plantilla(id: string): Plantilla | undefined {
  return TODAS.get(id)
}

export function programa(id: string): Programa | undefined {
  return PROGRAMAS.find((p) => p.id === id)
}

/** Programa con el que empieza cada nivel y material */
export function programaDeNivel(nivel: Nivel, material: Material = 'pesa'): Programa {
  const delMaterial = PROGRAMAS.filter((p) => p.material === material)
  return delMaterial.find((p) => p.nivel === nivel) ?? (nivel === 'avanzado' ? delMaterial[delMaterial.length - 1] : delMaterial[0])
}

/** Material que necesita una sesión: pesa rusa, mancuerna o nada (algún ejercicio con ella) */
export function materialDePlantilla(p: Plantilla): Material {
  const grupos = new Set(p.bloques.flatMap((b) => b.items.map((it) => ejercicio(it.ejercicio).grupo)))
  return grupos.has('pesa') ? 'pesa' : grupos.has('mancuerna') ? 'mancuerna' : 'cuerpo'
}

/** La sesión necesita pesa rusa (algún ejercicio con pesa fuera del calentamiento) */
export function usaPesa(p: Plantilla): boolean {
  return materialDePlantilla(p) === 'pesa'
}

/** Sesiones sueltas que se pueden hacer con el material que hay: las suyas y las sin pesa */
export function sueltasDe(material: Material): Plantilla[] {
  return SUELTAS.filter((s) => {
    const m = materialDePlantilla(s)
    return m === 'cuerpo' || m === material
  })
}

// ---------------------------------------------------------------------------- Calistenia con mancuerna (v0.6.0)

/**
 * Bloques con mancuerna que se añaden a las sesiones de calistenia si el usuario lo pide: uno cada vez, por turnos.
 * Tirón y cadera, lo que menos trabaja la calistenia sin barra, y piernas y empuje con carga
 */
export const MEZCLAS_MANCUERNA: Bloque[] = [
  {
    tipo: 'series',
    titulo: 'Con mancuerna: remo y peso muerto rumano',
    descanso: 45,
    items: [
      { ejercicio: 'mancuerna-remo', series: 3, reps: 10, carga: 'media' },
      { ejercicio: 'mancuerna-rumano', series: 3, reps: 10, carga: 'pesada' },
    ],
  },
  {
    tipo: 'series',
    titulo: 'Con mancuerna: sentadilla goblet y press en suelo',
    descanso: 45,
    items: [
      { ejercicio: 'mancuerna-goblet', series: 3, reps: 10, carga: 'media' },
      { ejercicio: 'mancuerna-press-suelo', series: 3, reps: 8, carga: 'ligera' },
    ],
  },
]

type DatosMezcla = Pick<Perfil, 'material' | 'mancuerna' | 'mezclar_mancuerna'>

/** Se añade la mancuerna a esa sesión: calistenia de un programa, con mancuerna y la mezcla activada */
export function llevaMezcla(p: Plantilla, perfil: DatosMezcla | null | undefined): boolean {
  if (!perfil || perfil.material !== 'cuerpo' || !perfil.mezclar_mancuerna || !perfil.mancuerna.length) return false
  return PROGRAMAS.some((x) => x.material === 'cuerpo' && x.sesiones.some((s) => s.id === p.id))
}

/**
 * La sesión tal y como se hace: en calistenia con la mezcla activada, con su bloque de mancuerna antes de los
 * estiramientos (por turnos según su posición en el programa). El resto, tal cual
 */
export function sesionPara(p: Plantilla, perfil: DatosMezcla | null | undefined): Plantilla {
  if (!llevaMezcla(p, perfil)) return p
  const prog = PROGRAMAS.find((x) => x.material === 'cuerpo' && x.sesiones.some((s) => s.id === p.id))!
  const bloque = MEZCLAS_MANCUERNA[prog.sesiones.findIndex((s) => s.id === p.id) % MEZCLAS_MANCUERNA.length]
  const ultimo = p.bloques.at(-1)
  const conEstiramientos = ultimo?.tipo === 'tiempo' && p.bloques.length > 1
  const bloques = conEstiramientos ? [...p.bloques.slice(0, -1), bloque, ultimo] : [...p.bloques, bloque]
  return { ...p, bloques }
}

/** Minutos a partir de los que una sesión ofrece su versión corta */
export const MINUTOS_PARA_CORTA = 18

/**
 * Versión corta de una sesión (unos 15 minutos): calentamiento corto, la mitad de series, una vuelta menos
 * de circuito, la mitad de minutos y estiramientos de 30 segundos. Mismo identificador: cuenta para el programa.
 */
export function recortar(p: Plantilla): Plantilla {
  const ultimo = p.bloques.length - 1
  return {
    ...p,
    bloques: p.bloques.map((b, i): Bloque => {
      if (b.tipo === 'tiempo') return i === 0 && ultimo > 0 ? CALENTAMIENTO_CORTO : { ...b, items: b.items.map((it) => ({ ...it, segundos: Math.min(it.segundos ?? 30, 30) })) }
      if (b.tipo === 'series') return { ...b, items: b.items.map((it) => ({ ...it, series: Math.ceil((it.series ?? 1) / 2) })) }
      if (b.tipo === 'circuito') return { ...b, vueltas: Math.max(1, b.vueltas - 1) }
      if (b.tipo === 'emom') {
        const minutos = Math.ceil(b.minutos / 2)
        return { ...b, minutos, titulo: b.titulo.replace(/\d+ minutos/, `${minutos} minutos`) }
      }
      return b
    }),
  }
}

/** Todos los ejercicios que usa una sesión, sin repetir */
export function ejerciciosDe(p: Plantilla, sinCalentamiento = true): string[] {
  const ids: string[] = []
  for (const b of p.bloques) {
    if (sinCalentamiento && b.tipo === 'tiempo' && p.bloques.length > 1) continue
    for (const it of b.items) if (!ids.includes(it.ejercicio)) ids.push(it.ejercicio)
  }
  return ids
}
