/**
 * Fotos de etiquetas (v0.9.0): cuando un producto no está en Open Food Facts, se hace una foto de su tabla
 * nutricional para mandarla a Claude con «Revisar con Claude». Se guardan solo en este iPhone, en una base
 * aparte («puchigym-etiquetas»), y no van en las copias ni en el archivo exportado: son de paso. Se borran
 * solas cuando el producto queda revisado (al pegar la respuesta de Claude o al marcarlo comprobado). El
 * registro solo anota recuentos: nunca la imagen, el nombre ni el código.
 */
import { nuevoId } from '../datos/operaciones'
import { anotar } from './escriturasEnCurso'
import { cargarImagen, dibujar, liberar, reducir } from './fotos'
import { abrirBase, ejecutar } from './idb'
import { normalizar } from './nutricion'
import { mismoCodigo } from './openFoodFacts'
import { registrar } from './registro'

export interface Etiqueta {
  id: string
  /** Fecha y hora (ISO) */
  creada: string
  /** Lo que se sabía al hacer la foto, para casar la respuesta de Claude con el producto */
  codigo: string | null
  nombre: string | null
  producto_id: string | null
  /** JPEG como data URL, con detalle suficiente para leer la tabla */
  datos: string
  miniatura: string
}

const BASE = 'puchigym-etiquetas'
const TIENDA = 'etiquetas'
/** La tabla nutricional tiene letra pequeña: más resolución que las fotos de progreso */
export const LADO_ETIQUETA = 1600
const LADO_MINIATURA = 200
const ESPERA = 20000

const oyentes = new Set<() => void>()
export function suscribirEtiquetas(f: () => void): () => void {
  oyentes.add(f)
  return () => oyentes.delete(f)
}
const avisarCambio = () => oyentes.forEach((f) => f())

function abrir(): Promise<IDBDatabase> {
  return abrirBase(
    BASE,
    1,
    (r) => {
      if (!r.result.objectStoreNames.contains(TIENDA)) r.result.createObjectStore(TIENDA, { keyPath: 'id' })
    },
    ESPERA,
  )
}

async function transaccion<T>(modo: IDBTransactionMode, fn: (t: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return ejecutar(await abrir(), TIENDA, modo, (tx) => fn(tx.objectStore(TIENDA)), { espera: ESPERA, que: 'etiquetas' })
}

/** De la más antigua a la más reciente: el orden en que se mandan a Claude */
export async function listarEtiquetas(): Promise<Etiqueta[]> {
  const lista = ((await transaccion('readonly', (t) => t.getAll())) ?? []) as Etiqueta[]
  return lista.sort((a, b) => a.creada.localeCompare(b.creada) || a.id.localeCompare(b.id))
}

export function guardarEtiqueta(e: Etiqueta): Promise<void> {
  return anotar(
    (async () => {
      await transaccion('readwrite', (t) => {
        t.put(e)
      })
      registrar('info', 'Foto de etiqueta guardada')
      avisarCambio()
    })(),
  )
}

export function borrarEtiquetas(ids: string[]): Promise<void> {
  if (!ids.length) return Promise.resolve()
  return anotar(
    (async () => {
      await transaccion('readwrite', (t) => {
        for (const id of ids) t.delete(id)
      })
      registrar('info', 'Fotos de etiquetas borradas', { fotos: ids.length })
      avisarCambio()
    })(),
  )
}

/** Lo que se sabe del producto al hacer la foto */
export type DatosEtiqueta = Pick<Etiqueta, 'codigo' | 'nombre' | 'producto_id'>

/** Reduce la foto de la cámara y prepara la etiqueta (no la guarda) */
export async function crearEtiqueta(archivo: Blob, datos: DatosEtiqueta, ahora = new Date().toISOString()): Promise<Etiqueta> {
  const img = await cargarImagen(archivo)
  let grande: HTMLCanvasElement | null = null
  let peque: HTMLCanvasElement | null = null
  try {
    const g = reducir(img.naturalWidth, img.naturalHeight, LADO_ETIQUETA)
    grande = dibujar(img, g.ancho, g.alto)
    const p = reducir(g.ancho, g.alto, LADO_MINIATURA)
    peque = dibujar(grande, p.ancho, p.alto)
    return { id: nuevoId(), creada: ahora, ...datos, datos: grande.toDataURL('image/jpeg', 0.85), miniatura: peque.toDataURL('image/jpeg', 0.7) }
  } finally {
    liberar(grande)
    liberar(peque)
    img.src = ''
  }
}

/** Una foto cualquiera (el ticket o la lista de la compra) reducida para mandarla a Claude, sin guardarla */
export async function reducirParaClaude(archivo: Blob): Promise<Blob> {
  const img = await cargarImagen(archivo)
  let c: HTMLCanvasElement | null = null
  try {
    const g = reducir(img.naturalWidth, img.naturalHeight, LADO_ETIQUETA)
    c = dibujar(img, g.ancho, g.alto)
    const lienzo = c
    return await new Promise<Blob>((resolver, rechazar) => lienzo.toBlob((b) => (b ? resolver(b) : rechazar(new Error('No se puede preparar la foto'))), 'image/jpeg', 0.85))
  } finally {
    liberar(c)
    img.src = ''
  }
}

/** Data URL a Blob, para mandar la foto con la hoja de compartir */
export function blobDe(dataUrl: string): Blob {
  const [cabecera, b64] = dataUrl.split(',')
  const tipo = /data:([^;]+)/.exec(cabecera)?.[1] ?? 'image/jpeg'
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: tipo })
}

/** Lo que identifica un producto revisado: su identificador (si ya existía), su código y su nombre */
export interface Tocado {
  id?: string | null
  codigo: string | null
  nombre: string
}

/** La etiqueta es de ese producto: mismo producto, mismo código o mismo nombre */
export function esDe(e: DatosEtiqueta, t: Tocado): boolean {
  if (e.producto_id && t.id && e.producto_id === t.id) return true
  if (e.codigo && t.codigo && mismoCodigo(e.codigo, t.codigo)) return true
  return !!e.nombre && !!normalizar(e.nombre) && normalizar(e.nombre) === normalizar(t.nombre)
}

/** Las etiquetas que ya no hacen falta porque su producto está revisado (función pura, para los tests) */
export function etiquetasResueltas(etiquetas: (DatosEtiqueta & { id: string })[], tocados: Tocado[]): string[] {
  return etiquetas.filter((e) => tocados.some((t) => esDe(e, t))).map((e) => e.id)
}
