/**
 * Pestañas con memoria (v0.8.0). Cada pestaña guarda su propia pila de pantallas, con dónde se dejó cada una:
 * al volver a una pestaña se ve la última pantalla que tenía abierta, a la misma altura. Volver (con «‹» o
 * deslizando) solo recorre la pila de la pestaña activa: nunca salta a otra pestaña.
 *
 * Las pantallas compartidas (Ajustes, apuntar la bici) se apilan en la pestaña desde la que se abren. Un enlace
 * a otra pestaña (por ejemplo, la tarjeta del peso en Hoy) cambia de pestaña. Las pantallas completas (entreno y
 * bici guiada) no se apilan: al salir de ellas se vuelve a lo último de la pestaña.
 */

export type IdPestana = 'hoy' | 'entrenar' | 'comida' | 'peso' | 'progreso'

export const ORDEN_PESTANAS: IdPestana[] = ['hoy', 'entrenar', 'comida', 'peso', 'progreso']

export const RAIZ: Record<IdPestana, string> = { hoy: '/', entrenar: '/entrenar', comida: '/comida', peso: '/peso', progreso: '/progreso' }

export interface Entrada {
  /** Ruta con su búsqueda (?…) */
  ruta: string
  /** Desplazamiento vertical en el que se dejó */
  y: number
  /** Estado de la navegación (por ejemplo, el texto de «‹ Hoy» en Ajustes) */
  estado?: unknown
}

export interface EstadoPestanas {
  activa: IdPestana
  pilas: Record<IdPestana, Entrada[]>
}

export type TipoNavegacion = 'PUSH' | 'REPLACE' | 'POP'

const camino = (ruta: string) => ruta.split(/[?#]/)[0] || '/'

/** Pestaña a la que pertenece una ruta; null en las pantallas compartidas */
export function pestanaDeRuta(ruta: string): IdPestana | null {
  const c = camino(ruta)
  if (c === '/') return 'hoy'
  for (const id of ORDEN_PESTANAS) if (id !== 'hoy' && (c === RAIZ[id] || c.startsWith(`${RAIZ[id]}/`))) return id
  return null
}

export const esRaiz = (ruta: string): boolean => ORDEN_PESTANAS.some((id) => RAIZ[id] === camino(ruta))

/** Entreno y bici guiada: van a pantalla completa, fuera de las pestañas */
const PANTALLA_COMPLETA = /^\/(entreno|bici)\//

/** Al abrir la app: la pestaña de la ruta. Si es una pantalla interior, la raíz de su pestaña queda debajo */
export function estadoInicial(rutaAbierta: string): EstadoPestanas {
  // Abierta en un entreno (iOS la recargó ahí): al salir, a Hoy
  const ruta = PANTALLA_COMPLETA.test(rutaAbierta) ? '/' : rutaAbierta
  const propia = pestanaDeRuta(ruta)
  const activa = propia ?? 'hoy'
  const pilas = Object.fromEntries(ORDEN_PESTANAS.map((id) => [id, [{ ruta: RAIZ[id], y: 0 }]])) as Record<IdPestana, Entrada[]>
  // Una pantalla compartida abierta de primeras se queda sola: «‹» usa entonces el destino que indique la pantalla
  if (ruta !== RAIZ[activa]) pilas[activa] = propia ? [{ ruta: RAIZ[activa], y: 0 }, { ruta, y: 0 }] : [{ ruta, y: 0 }]
  return { activa, pilas }
}

/**
 * Se ha llegado a una ruta. Si ya estaba en la pila de su pestaña, la pila se recorta hasta ella (es una vuelta)
 * y se recupera su altura; si no, se apila (o sustituye a la última, si la navegación la sustituye).
 */
export function alNavegar(e: EstadoPestanas, ruta: string, tipo: TipoNavegacion, estado?: unknown): { estado: EstadoPestanas; y: number } {
  const p = pestanaDeRuta(ruta) ?? e.activa
  const pila = e.pilas[p]
  const i = pila.findIndex((x) => x.ruta === ruta)
  let nueva: Entrada[]
  let y = 0
  if (i >= 0) {
    nueva = pila.slice(0, i + 1)
    y = pila[i].y
    if (estado !== undefined && estado !== null) nueva[i] = { ...nueva[i], estado }
  } else if (p !== e.activa) {
    // Enlace a una pantalla interior de otra pestaña: su raíz queda debajo
    nueva = camino(ruta) === RAIZ[p] ? [{ ruta, y: 0, estado }] : [{ ruta: RAIZ[p], y: 0 }, { ruta, y: 0, estado }]
  } else if (tipo === 'REPLACE' || camino(ruta) === camino(pila[pila.length - 1].ruta)) {
    // La misma pantalla con otra búsqueda (por ejemplo, Registro o Ayuno en Comida) no se apila
    nueva = [...pila.slice(0, -1), { ruta, y: 0, estado }]
  } else {
    nueva = [...pila, { ruta, y: 0, estado }]
  }
  return { estado: { activa: p, pilas: { ...e.pilas, [p]: nueva } }, y }
}

/** Guarda la altura de la pantalla visible */
export function conAltura(e: EstadoPestanas, y: number): EstadoPestanas {
  const pila = e.pilas[e.activa]
  const ultima = pila[pila.length - 1]
  if (ultima.y === y) return e
  return { ...e, pilas: { ...e.pilas, [e.activa]: [...pila.slice(0, -1), { ...ultima, y }] } }
}

/**
 * Al tocar una pestaña: otra pestaña lleva a su última pantalla. La activa, desde una pantalla interior, a su
 * raíz; en la raíz, null (se sube al principio)
 */
export function destinoPestana(e: EstadoPestanas, id: IdPestana, rutaActual: string): Entrada | null {
  const pila = e.pilas[id]
  if (id !== e.activa) return pila[pila.length - 1]
  if (camino(rutaActual) !== RAIZ[id]) return camino(pila[0].ruta) === RAIZ[id] ? pila[0] : { ruta: RAIZ[id], y: 0 }
  return null
}

/**
 * A dónde lleva «volver» desde la ruta actual: la pantalla anterior de la pila de la pestaña activa. Desde una
 * pantalla completa (fuera de la pila), la última de la pestaña. Sin anterior, `inicio` o la raíz de la pestaña
 */
export function destinoVolver(e: EstadoPestanas, rutaActual: string, inicio?: string): Entrada {
  const pila = e.pilas[e.activa]
  const ultima = pila[pila.length - 1]
  if (ultima.ruta !== rutaActual) return ultima
  if (pila.length > 1) return pila[pila.length - 2]
  const destino = inicio ?? RAIZ[e.activa]
  return { ruta: destino === rutaActual ? RAIZ[e.activa] : destino, y: 0 }
}

// Estado de la app: vive mientras la app está abierta (al cerrarla, cada pestaña vuelve a su raíz)
let actual: EstadoPestanas | null = null

export function estadoPestanas(rutaInicial: string): EstadoPestanas {
  if (!actual) actual = estadoInicial(rutaInicial)
  return actual
}

export function fijarEstadoPestanas(e: EstadoPestanas): void {
  actual = e
}

/** Solo para pruebas */
export function reiniciarPestanas(): void {
  actual = null
}
