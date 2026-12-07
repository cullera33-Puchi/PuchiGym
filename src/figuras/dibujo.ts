/**
 * Figuras de los ejercicios: una persona de perfil dibujada con trazos, mirando a la derecha.
 *
 * Cada postura se describe con ángulos (cinemática directa), no con coordenadas: así las
 * proporciones son siempre las mismas y se puede animar de una postura a otra interpolando ángulos.
 *
 * Convención de ángulos, en grados, para la dirección de cada segmento:
 *   0 = hacia abajo, 90 = hacia delante (derecha), 180 = hacia arriba, -90 = hacia atrás (izquierda).
 * Valores entre medias giran con suavidad: 45 es abajo y adelante, 135 arriba y adelante.
 *
 * Lienzo de 200 por 200, suelo en y = 184. Lado «C» es el cercano (trazo lleno) y «L», el lejano (más claro).
 */

export type Punto = [number, number]

export interface Pose {
  /** Posición de la cadera en el lienzo */
  cadera: Punto
  /** Dirección de la cadera al cuello (180 = de pie, 90 = tumbado boca abajo mirando a la derecha) */
  tronco: number
  /** Dirección del cuello a la cabeza; por defecto, la del tronco */
  cabeza?: number
  /** Brazo cercano: [hombro a codo, codo a mano] */
  brazoC: [number, number]
  /** Brazo lejano */
  brazoL: [number, number]
  /** Pierna cercana: [cadera a rodilla, rodilla a tobillo, pie] (pie por defecto 90: plano hacia delante) */
  piernaC: [number, number, number?]
  piernaL: [number, number, number?]
  /** Pesa rusa: en una mano o en las dos (las dos manos juntas) o apoyada en un punto del suelo */
  pesa?: PesaEnMano | PesaSuelta
  /** Esterilla bajo la figura (ejercicios en el suelo) */
  esterilla?: boolean
  /** Silla o banco bajo: x del centro del asiento (asiento a 42 de alto y 36 de ancho) */
  silla?: number
}

/**
 * Cómo se dibuja lo que se sujeta (v0.6.0): pesa rusa (por defecto); mancuerna vista de lado con el disco de
 * frente («disco», agarre neutro: colgando, en remo o en press), o mancuerna en vertical sujeta por el disco de
 * arriba («vertical», como en la sentadilla goblet o el pullover)
 */
export type FormaPesa = 'rusa' | 'disco' | 'vertical'

export interface PesaEnMano {
  mano: 'C' | 'L' | 'ambas'
  forma?: FormaPesa
  /** Dirección del asa al cuerpo de la pesa; por defecto, la del antebrazo (cuelga en línea con el brazo) */
  angulo?: number
}

export interface PesaSuelta {
  /** Punto del asa */
  en: Punto
  forma?: FormaPesa
  angulo?: number
}

/** Longitudes de los segmentos */
export const MEDIDAS = {
  tronco: 52,
  hombro: 47,
  cuello: 12,
  cabeza: 11,
  brazo: 27,
  antebrazo: 25,
  muslo: 40,
  espinilla: 38,
  pie: 12,
  suelo: 184,
}

const rad = (g: number) => (g * Math.PI) / 180
export const dir = (g: number): Punto => [Math.sin(rad(g)), Math.cos(rad(g))]
const mas = (p: Punto, g: number, l: number): Punto => {
  const [dx, dy] = dir(g)
  return [p[0] + dx * l, p[1] + dy * l]
}

export interface Geometria {
  cabeza: Punto
  cuello: Punto
  hombro: Punto
  cadera: Punto
  brazoC: [Punto, Punto]
  brazoL: [Punto, Punto]
  piernaC: [Punto, Punto, Punto]
  piernaL: [Punto, Punto, Punto]
  pesa: { asa: Punto; angulo: number; forma: FormaPesa } | null
  esterilla: boolean
  silla: number | null
}

/** Posición de cada articulación a partir de los ángulos */
export function geometria(p: Pose): Geometria {
  const m = MEDIDAS
  const hombro = mas(p.cadera, p.tronco, m.hombro)
  const cuello = mas(p.cadera, p.tronco, m.tronco)
  const cabeza = mas(cuello, p.cabeza ?? p.tronco, m.cuello)
  const brazo = (a: [number, number]): [Punto, Punto] => {
    const codo = mas(hombro, a[0], m.brazo)
    return [codo, mas(codo, a[1], m.antebrazo)]
  }
  const pierna = (a: [number, number, number?]): [Punto, Punto, Punto] => {
    const rodilla = mas(p.cadera, a[0], m.muslo)
    const tobillo = mas(rodilla, a[1], m.espinilla)
    return [rodilla, tobillo, mas(tobillo, a[2] ?? 90, m.pie)]
  }
  const brazoC = brazo(p.brazoC)
  const brazoL = brazo(p.brazoL)
  let pesa: Geometria['pesa'] = null
  if (p.pesa && 'mano' in p.pesa) {
    const manos = p.pesa.mano === 'C' ? [brazoC[1]] : p.pesa.mano === 'L' ? [brazoL[1]] : [brazoC[1], brazoL[1]]
    const asa: Punto = [manos.reduce((s, q) => s + q[0], 0) / manos.length, manos.reduce((s, q) => s + q[1], 0) / manos.length]
    const antebrazo = p.pesa.mano === 'L' ? p.brazoL[1] : p.brazoC[1]
    pesa = { asa, angulo: p.pesa.angulo ?? antebrazo, forma: p.pesa.forma ?? 'rusa' }
  } else if (p.pesa) {
    pesa = { asa: p.pesa.en, angulo: p.pesa.angulo ?? 0, forma: p.pesa.forma ?? 'rusa' }
  }
  return { cabeza, cuello, hombro, cadera: p.cadera, brazoC, brazoL, piernaC: pierna(p.piernaC), piernaL: pierna(p.piernaL), pesa, esterilla: !!p.esterilla, silla: p.silla ?? null }
}

const mezcla = (a: number, b: number, t: number) => a + (b - a) * t

/** Punto más bajo de lo que puede apoyarse en el suelo: pies, rodillas y manos */
function puntoMasBajo(p: Pose): number {
  const g = geometria(p)
  return Math.max(g.piernaC[0][1], g.piernaC[1][1], g.piernaC[2][1], g.piernaL[0][1], g.piernaL[1][1], g.piernaL[2][1], g.brazoC[1][1], g.brazoL[1][1])
}

/**
 * Postura intermedia entre dos (t de 0 a 1). Mezclar los ángulos en línea recta hace que, al doblar rodillas
 * o codos, lo que apoya en el suelo se hunda a mitad de movimiento: si las dos posturas apoyan, la cadera
 * se recoloca para que el punto más bajo vaya en línea recta entre el de una y el de la otra.
 */
export function interpolar(a: Pose, b: Pose, t: number): Pose {
  const p = mezclar(a, b, t)
  if (t <= 0 || t >= 1) return p
  const ya = puntoMasBajo(a)
  const yb = puntoMasBajo(b)
  const apoya = (y: number) => y >= MEDIDAS.suelo - 3
  if (!apoya(ya) || !apoya(yb)) return p
  const ajuste = mezcla(ya, yb, t) - puntoMasBajo(p)
  return { ...p, cadera: [p.cadera[0], p.cadera[1] + ajuste] }
}

function mezclar(a: Pose, b: Pose, t: number): Pose {
  const par = (x: [number, number], y: [number, number]): [number, number] => [mezcla(x[0], y[0], t), mezcla(x[1], y[1], t)]
  const pierna = (x: [number, number, number?], y: [number, number, number?]): [number, number, number] => [
    mezcla(x[0], y[0], t),
    mezcla(x[1], y[1], t),
    mezcla(x[2] ?? 90, y[2] ?? 90, t),
  ]
  let pesa: Pose['pesa'] = t < 0.5 ? a.pesa : b.pesa
  if (a.pesa && b.pesa && 'mano' in a.pesa && 'mano' in b.pesa && a.pesa.mano === b.pesa.mano) {
    const ga = a.pesa.angulo ?? (a.pesa.mano === 'L' ? a.brazoL[1] : a.brazoC[1])
    const gb = b.pesa.angulo ?? (b.pesa.mano === 'L' ? b.brazoL[1] : b.brazoC[1])
    pesa = { mano: a.pesa.mano, angulo: mezcla(ga, gb, t), forma: a.pesa.forma }
  } else if (a.pesa && b.pesa && 'en' in a.pesa && 'en' in b.pesa) {
    pesa = { en: [mezcla(a.pesa.en[0], b.pesa.en[0], t), mezcla(a.pesa.en[1], b.pesa.en[1], t)], angulo: mezcla(a.pesa.angulo ?? 0, b.pesa.angulo ?? 0, t), forma: a.pesa.forma }
  }
  return {
    cadera: [mezcla(a.cadera[0], b.cadera[0], t), mezcla(a.cadera[1], b.cadera[1], t)],
    tronco: mezcla(a.tronco, b.tronco, t),
    cabeza: mezcla(a.cabeza ?? a.tronco, b.cabeza ?? b.tronco, t),
    brazoC: par(a.brazoC, b.brazoC),
    brazoL: par(a.brazoL, b.brazoL),
    piernaC: pierna(a.piernaC, b.piernaC),
    piernaL: pierna(a.piernaL, b.piernaL),
    pesa,
    esterilla: a.esterilla || b.esterilla,
    silla: a.silla ?? b.silla,
  }
}

/** Curva suave de ida y vuelta para la animación */
export function suavizar(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
}

// ---------------------------------------------------------------------------
// Trazado: piezas que pintan tanto el componente de React como el script de comprobación
// ---------------------------------------------------------------------------

export interface Trazo {
  tipo: 'linea'
  d: string
  ancho: number
  lejano: boolean
}

export interface Pieza {
  trazos: Trazo[]
  cabeza: { c: Punto; r: number }
  pesa: { asa: Punto; angulo: number; cuerpo: Punto; forma: FormaPesa } | null
  esterilla: boolean
  silla: number | null
}

const f = (n: number) => Math.round(n * 10) / 10
const camino = (...p: Punto[]) => `M${p.map((q) => `${f(q[0])} ${f(q[1])}`).join('L')}`

export const GROSOR = { tronco: 14, miembro: 10 }
/** Distancia del asa al centro del cuerpo de la pesa; en la mancuerna vertical, de las manos al centro */
export const PESA = { asa: 12, radio: 8, vertical: 9 }

export function piezas(g: Geometria): Pieza {
  const trazos: Trazo[] = [
    // Lo lejano, primero (queda detrás)
    { tipo: 'linea', d: camino(g.cadera, ...g.piernaL), ancho: GROSOR.miembro, lejano: true },
    { tipo: 'linea', d: camino(g.hombro, ...g.brazoL), ancho: GROSOR.miembro, lejano: true },
    { tipo: 'linea', d: camino(g.cadera, g.cuello), ancho: GROSOR.tronco, lejano: false },
    { tipo: 'linea', d: camino(g.cadera, ...g.piernaC), ancho: GROSOR.miembro, lejano: false },
    { tipo: 'linea', d: camino(g.hombro, ...g.brazoC), ancho: GROSOR.miembro, lejano: false },
  ]
  // La mancuerna de frente se dibuja en la mano; la vertical, colgando de las manos; la pesa rusa, bajo el asa
  const pesa = g.pesa ? { ...g.pesa, cuerpo: g.pesa.forma === 'disco' ? g.pesa.asa : mas(g.pesa.asa, g.pesa.angulo, g.pesa.forma === 'vertical' ? PESA.vertical : PESA.asa) } : null
  return { trazos, cabeza: { c: g.cabeza, r: MEDIDAS.cabeza }, pesa, esterilla: g.esterilla, silla: g.silla }
}

/** Pesa rusa vertical con el cuerpo en (0,0) y el asa arriba; se gira con transform */
export const DIBUJO_PESA = {
  asa: 'M-5.5 -6.5 C-6.5 -14 -3.5 -17 0 -17 C3.5 -17 6.5 -14 5.5 -6.5',
  cuerpo: 'M-8.5 1.5 C-8.5 -5 -5 -8.5 0 -8.5 C5 -8.5 8.5 -5 8.5 1.5 C8.5 6 6 8.5 3 8.5 L-3 8.5 C-6 8.5 -8.5 6 -8.5 1.5 Z',
}

/**
 * Mancuerna con el centro en (0,0): de frente, el disco y el extremo de la barra; en vertical, los dos discos y la
 * barra, con el disco de las manos arriba. Se gira con transform como la pesa rusa
 */
export const DIBUJO_MANCUERNA = {
  disco: { r: 9, centro: 2.6 },
  vertical: {
    discos: 'M-8 -12.5 h16 a1.5 1.5 0 0 1 1.5 1.5 v3 a1.5 1.5 0 0 1 -1.5 1.5 h-16 a1.5 1.5 0 0 1 -1.5 -1.5 v-3 a1.5 1.5 0 0 1 1.5 -1.5 Z M-8 6.5 h16 a1.5 1.5 0 0 1 1.5 1.5 v3 a1.5 1.5 0 0 1 -1.5 1.5 h-16 a1.5 1.5 0 0 1 -1.5 -1.5 v-3 a1.5 1.5 0 0 1 1.5 -1.5 Z',
    barra: 'M0 -6.5 L0 6.5',
  },
}

/** Silla: asiento y patas (dibujo en coordenadas del lienzo) */
export function caminoSilla(x: number): string {
  const y = MEDIDAS.suelo - 42
  return `M${x - 18} ${y}L${x + 18} ${y}M${x - 15} ${y}L${x - 15} ${MEDIDAS.suelo + 3}M${x + 15} ${y}L${x + 15} ${MEDIDAS.suelo + 3}`
}

/** SVG completo como texto (script de comprobación y pruebas) */
export function svgTexto(p: Pose, color = '#27272a', acento = '#ea580c'): string {
  const pz = piezas(geometria(p))
  const partes: string[] = []
  partes.push(`<line x1="8" y1="${MEDIDAS.suelo + 4.5}" x2="192" y2="${MEDIDAS.suelo + 4.5}" stroke="${color}" stroke-opacity="0.15" stroke-width="2" stroke-linecap="round"/>`)
  if (pz.esterilla) partes.push(`<rect x="14" y="${MEDIDAS.suelo + 0.5}" width="172" height="3.5" rx="1.75" fill="${acento}" fill-opacity="0.25"/>`)
  if (pz.silla !== null) partes.push(`<path d="${caminoSilla(pz.silla)}" fill="none" stroke="${color}" stroke-opacity="0.3" stroke-width="5" stroke-linecap="round"/>`)
  for (const t of pz.trazos) partes.push(`<path d="${t.d}" fill="none" stroke="${color}" stroke-opacity="${t.lejano ? 0.35 : 1}" stroke-width="${t.ancho}" stroke-linecap="round" stroke-linejoin="round"/>`)
  partes.push(`<circle cx="${f(pz.cabeza.c[0])}" cy="${f(pz.cabeza.c[1])}" r="${pz.cabeza.r}" fill="${color}"/>`)
  if (pz.pesa) {
    const { cuerpo, angulo, forma } = pz.pesa
    const dentro =
      forma === 'disco'
        ? `<circle r="${DIBUJO_MANCUERNA.disco.r}" fill="${acento}"/><circle r="${DIBUJO_MANCUERNA.disco.centro}" fill="#fff" fill-opacity="0.7"/>`
        : forma === 'vertical'
          ? `<path d="${DIBUJO_MANCUERNA.vertical.barra}" stroke="${acento}" stroke-width="3.5" stroke-linecap="round"/><path d="${DIBUJO_MANCUERNA.vertical.discos}" fill="${acento}"/>`
          : `<path d="${DIBUJO_PESA.asa}" fill="none" stroke="${acento}" stroke-width="3.2" stroke-linecap="round"/><path d="${DIBUJO_PESA.cuerpo}" fill="${acento}"/>`
    partes.push(`<g transform="translate(${f(cuerpo[0])} ${f(cuerpo[1])}) rotate(${f(-angulo)})">${dentro}</g>`)
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${partes.join('')}</svg>`
}
