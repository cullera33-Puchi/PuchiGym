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
import type { Nivel } from './tipos'

/** Qué pesa usar cuando hay varias: con una sola, siempre la misma */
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

const CALENTAMIENTO_CORTO: Bloque = {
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
  descripcion: 'Ejercicios a una mano, levantamiento turco y circuitos largos. Saca partido a una sola pesa cuando ya se te queda corta a dos manos.',
  semanas: 4,
  sesionesSemana: 3,
  sesiones: [V1, V2, V3, masDuro(V1, 'ava-1b', 1, 0), masDuro(V2, 'ava-2b', 1, 5), masDuro(V3, 'ava-3b', 1, 0), masDuro(V1, 'ava-1c', 2, 0), masDuro(V2, 'ava-2c', 2, 10), masDuro(V3, 'ava-3c', 2, 0), masDuro(V1, 'ava-1d', 3, 0), masDuro(V2, 'ava-2d', 3, 15), masDuro(V3, 'ava-3d', 3, 0)],
}

export const PROGRAMAS: Programa[] = [INICIACION, FUERZA_FONDO, UNA_PESA]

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
        { ejercicio: 'sentadilla-goblet', carga: 'media' },
        { ejercicio: 'peso-muerto', carga: 'pesada' },
        { ejercicio: 'plancha' },
      ],
    },
    ESTIRAMIENTOS,
  ],
}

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
    subtitulo: 'Para soltar el cuerpo o como calentamiento largo',
    bloques: [
      {
        tipo: 'tiempo',
        titulo: 'Movilidad',
        items: [
          { ejercicio: 'gato-camello', segundos: 60 },
          { ejercicio: 'bisagra', segundos: 45 },
          { ejercicio: 'circulos-brazos', segundos: 45 },
          { ejercicio: 'estiramiento-isquios', segundos: 60 },
          { ejercicio: 'estiramiento-cuadriceps', segundos: 60 },
          { ejercicio: 'postura-nino', segundos: 60 },
        ],
      },
    ],
  },
]

const TODAS = new Map<string, Plantilla>()
for (const p of PROGRAMAS) for (const s of p.sesiones) TODAS.set(s.id, s)
for (const s of [...SUELTAS, PRUEBA]) TODAS.set(s.id, s)

export function plantilla(id: string): Plantilla | undefined {
  return TODAS.get(id)
}

export function programa(id: string): Programa | undefined {
  return PROGRAMAS.find((p) => p.id === id)
}

/** Programa con el que empieza cada nivel */
export function programaDeNivel(nivel: Nivel): Programa {
  return PROGRAMAS.find((p) => p.nivel === nivel) ?? PROGRAMAS[0]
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
