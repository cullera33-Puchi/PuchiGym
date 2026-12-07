/**
 * Fotos de progreso (v0.7.0). Se guardan solo en este iPhone, en una base de IndexedDB aparte de los datos
 * («puchigym-fotos»): no entran en las copias diarias ni en el archivo exportado, salvo que se active
 * «Incluir las fotos» al exportar (decisión del usuario). Se reducen a JPEG al guardarlas. El registro solo
 * anota recuentos: nunca la imagen.
 */
import { nuevoId } from '../datos/operaciones'
import { registrar } from './registro'

export interface Foto {
  id: string
  /** Día de la foto (AAAA-MM-DD) */
  fecha: string
  /** JPEG reducido, como data URL */
  datos: string
  /** JPEG pequeño para la cuadrícula */
  miniatura: string
}

const BASE = 'puchigym-fotos'
const ALMACEN = 'fotos'
/** Lado mayor de la foto guardada y de la miniatura, en píxeles */
export const LADO_FOTO = 1280
export const LADO_MINIATURA = 240
const FECHA = /^\d{4}-\d{2}-\d{2}$/
const JPEG = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/

const oyentes = new Set<() => void>()
export function suscribirFotos(f: () => void): () => void {
  oyentes.add(f)
  return () => oyentes.delete(f)
}
const avisarCambio = () => oyentes.forEach((f) => f())

/** Lista de fotos de un archivo: solo las que tienen la forma esperada; si algo no cuadra, ninguna */
export function validarFotos(json: unknown): Foto[] | null {
  if (!Array.isArray(json)) return null
  const lista: Foto[] = []
  for (const x of json) {
    const f = x as Partial<Foto> | null
    if (!f || typeof f.id !== 'string' || typeof f.fecha !== 'string' || !FECHA.test(f.fecha) || typeof f.datos !== 'string' || !JPEG.test(f.datos)) return null
    const miniatura = typeof f.miniatura === 'string' && JPEG.test(f.miniatura) ? f.miniatura : f.datos
    lista.push({ id: f.id, fecha: f.fecha, datos: f.datos, miniatura })
  }
  return ordenar(lista)
}

/** De la más reciente a la más antigua */
export function ordenar(fotos: Foto[]): Foto[] {
  return [...fotos].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id.localeCompare(a.id))
}

/** Medidas de una imagen reducida para que su lado mayor no pase de `lado` (sin ampliar las pequeñas) */
export function reducir(ancho: number, alto: number, lado: number): { ancho: number; alto: number } {
  const f = Math.min(1, lado / Math.max(ancho, alto, 1))
  return { ancho: Math.max(1, Math.round(ancho * f)), alto: Math.max(1, Math.round(alto * f)) }
}

// ---------------------------------------------------------------------------
// IndexedDB
// ---------------------------------------------------------------------------

function abrir(): Promise<IDBDatabase> {
  return new Promise((resolver, rechazar) => {
    const r = indexedDB.open(BASE, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(ALMACEN, { keyPath: 'id' })
    r.onsuccess = () => resolver(r.result)
    r.onerror = () => rechazar(r.error)
  })
}

async function transaccion<T>(modo: IDBTransactionMode, fn: (almacen: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await abrir()
  return new Promise((resolver, rechazar) => {
    const tx = db.transaction(ALMACEN, modo)
    const peticion = fn(tx.objectStore(ALMACEN))
    tx.oncomplete = () => {
      db.close()
      resolver(peticion ? peticion.result : undefined)
    }
    tx.onerror = () => {
      db.close()
      rechazar(tx.error)
    }
    tx.onabort = () => {
      db.close()
      rechazar(tx.error ?? new Error('Transacción abortada'))
    }
  })
}

export async function listarFotos(): Promise<Foto[]> {
  return ordenar(((await transaccion('readonly', (a) => a.getAll())) ?? []) as Foto[])
}

export async function guardarFoto(foto: Foto): Promise<void> {
  await transaccion('readwrite', (a) => {
    a.put(foto)
  })
  avisarCambio()
}

export async function borrarFoto(id: string): Promise<void> {
  await transaccion('readwrite', (a) => {
    a.delete(id)
  })
  registrar('info', 'Foto borrada')
  avisarCambio()
}

/** Sustituye todas las fotos (al importar un archivo que las trae) */
export async function reemplazarFotos(fotos: Foto[]): Promise<void> {
  await transaccion('readwrite', (a) => {
    a.clear()
    for (const f of fotos) a.put(f)
  })
  registrar('info', 'Fotos importadas', { fotos: fotos.length })
  avisarCambio()
}

export async function borrarTodasLasFotos(): Promise<void> {
  await transaccion('readwrite', (a) => {
    a.clear()
  })
  registrar('info', 'Fotos borradas')
  avisarCambio()
}

// ---------------------------------------------------------------------------
// Imagen: se lee con <img> (respeta la orientación de la cámara) y se reduce en un canvas
// ---------------------------------------------------------------------------

function cargarImagen(archivo: Blob): Promise<HTMLImageElement> {
  return new Promise((resolver, rechazar) => {
    const url = URL.createObjectURL(archivo)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolver(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      rechazar(new Error('No se puede leer la imagen'))
    }
    img.src = url
  })
}

function aJpeg(img: HTMLImageElement, lado: number, calidad: number): string {
  const { ancho, alto } = reducir(img.naturalWidth, img.naturalHeight, lado)
  const canvas = document.createElement('canvas')
  canvas.width = ancho
  canvas.height = alto
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Sin canvas')
  ctx.drawImage(img, 0, 0, ancho, alto)
  return canvas.toDataURL('image/jpeg', calidad)
}

/** Crea una foto a partir de la imagen elegida (cámara o fototeca), ya reducida */
export async function crearFoto(archivo: Blob, fecha: string): Promise<Foto> {
  const img = await cargarImagen(archivo)
  return { id: nuevoId(), fecha, datos: aJpeg(img, LADO_FOTO, 0.82), miniatura: aJpeg(img, LADO_MINIATURA, 0.7) }
}
