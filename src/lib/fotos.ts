/**
 * Fotos de progreso (v0.7.0). Se guardan solo en este iPhone, en una base de IndexedDB aparte de los datos
 * («puchigym-fotos»): no entran en las copias diarias ni en el archivo exportado, salvo que se active
 * «Incluir las fotos» al exportar (decisión del usuario). Se reducen a JPEG al guardarlas. El registro solo
 * anota recuentos: nunca la imagen.
 *
 * Desde la v0.7.1, la miniatura va también en un almacén aparte («miniaturas»), para que la cuadrícula y los
 * recuentos no carguen las fotos enteras: la foto grande solo se lee al abrirla, al compararla o al exportar.
 */
import { nuevoId } from '../datos/operaciones'
import { anotar } from './escriturasEnCurso'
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

/** Lo que enseña la cuadrícula: la foto sin la imagen grande */
export type Miniatura = Omit<Foto, 'datos'>

const BASE = 'puchigym-fotos'
const FOTOS = 'fotos'
const MINIATURAS = 'miniaturas'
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

/** La foto tiene la forma esperada: identificador, día y JPEG en data URL */
export function fotoValida(f: Partial<Foto> | null | undefined): f is Foto {
  return !!f && typeof f.id === 'string' && !!f.id && typeof f.fecha === 'string' && FECHA.test(f.fecha) && typeof f.datos === 'string' && JPEG.test(f.datos) && typeof f.miniatura === 'string' && JPEG.test(f.miniatura)
}

/**
 * Fotos de un archivo: las que tienen la forma esperada (sin miniatura, se usa la foto). Las que no, se dejan
 * fuera sin bloquear el resto del archivo (v0.7.1: antes, una foto mal formada impedía importar los datos)
 */
export function validarFotos(json: unknown): Foto[] | null {
  if (!Array.isArray(json)) return null
  const lista: Foto[] = []
  for (const x of json) {
    const f = x as Partial<Foto> | null
    const conMiniatura = f && typeof f === 'object' ? { ...f, miniatura: typeof f.miniatura === 'string' && JPEG.test(f.miniatura) ? f.miniatura : f.datos } : null
    if (fotoValida(conMiniatura)) lista.push({ id: conMiniatura.id, fecha: conMiniatura.fecha, datos: conMiniatura.datos, miniatura: conMiniatura.miniatura })
  }
  if (lista.length < json.length) registrar('aviso', 'Fotos del archivo descartadas por no poder leerse', { fotos: json.length - lista.length })
  return ordenar(lista)
}

/** De la más reciente a la más antigua */
export function ordenar<T extends { id: string; fecha: string }>(fotos: T[]): T[] {
  return [...fotos].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id.localeCompare(a.id))
}

/** Medidas de una imagen reducida para que su lado mayor no pase de `lado` (sin ampliar las pequeñas) */
export function reducir(ancho: number, alto: number, lado: number): { ancho: number; alto: number } {
  const f = Math.min(1, lado / Math.max(ancho, alto, 1))
  return { ancho: Math.max(1, Math.round(ancho * f)), alto: Math.max(1, Math.round(alto * f)) }
}

const miniaturaDe = (f: Foto): Miniatura => ({ id: f.id, fecha: f.fecha, miniatura: f.miniatura })

// ---------------------------------------------------------------------------
// IndexedDB
// ---------------------------------------------------------------------------

function abrir(): Promise<IDBDatabase> {
  return new Promise((resolver, rechazar) => {
    const r = indexedDB.open(BASE, 2)
    r.onupgradeneeded = () => {
      const db = r.result
      if (!db.objectStoreNames.contains(FOTOS)) db.createObjectStore(FOTOS, { keyPath: 'id' })
      if (!db.objectStoreNames.contains(MINIATURAS)) {
        const miniaturas = db.createObjectStore(MINIATURAS, { keyPath: 'id' })
        // Versión 2 (v0.7.1): las fotos que ya había pasan su miniatura al almacén nuevo
        const cursor = r.transaction!.objectStore(FOTOS).openCursor()
        cursor.onsuccess = () => {
          const c = cursor.result
          if (!c) return
          miniaturas.put(miniaturaDe(c.value as Foto))
          c.continue()
        }
      }
    }
    r.onsuccess = () => resolver(r.result)
    r.onerror = () => rechazar(r.error)
  })
}

async function transaccion<T>(modo: IDBTransactionMode, fn: (fotos: IDBObjectStore, miniaturas: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await abrir()
  return new Promise((resolver, rechazar) => {
    const tx = db.transaction([FOTOS, MINIATURAS], modo)
    const peticion = fn(tx.objectStore(FOTOS), tx.objectStore(MINIATURAS))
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

/** Las miniaturas, de la más reciente a la más antigua, sin leer las fotos grandes */
export async function listarFotos(): Promise<Miniatura[]> {
  return ordenar(((await transaccion('readonly', (_f, m) => m.getAll())) ?? []) as Miniatura[])
}

export async function contarFotos(): Promise<number> {
  return (await transaccion('readonly', (_f, m) => m.count())) ?? 0
}

/** Una foto entera, al abrirla */
export async function leerFoto(id: string): Promise<Foto | undefined> {
  return (await transaccion('readonly', (f) => f.get(id))) as Foto | undefined
}

/** Todas las fotos enteras, para exportarlas */
export async function todasLasFotos(): Promise<Foto[]> {
  return ordenar(((await transaccion('readonly', (f) => f.getAll())) ?? []) as Foto[])
}

export function guardarFoto(foto: Foto): Promise<void> {
  return anotar(
    (async () => {
      if (!fotoValida(foto)) throw new Error('La foto no tiene la forma esperada')
      await transaccion('readwrite', (f, m) => {
        f.put(foto)
        m.put(miniaturaDe(foto))
      })
      avisarCambio()
    })(),
  )
}

export function borrarFoto(id: string): Promise<void> {
  return anotar(
    (async () => {
      await transaccion('readwrite', (f, m) => {
        f.delete(id)
        m.delete(id)
      })
      registrar('info', 'Foto borrada')
      avisarCambio()
    })(),
  )
}

/** Sustituye todas las fotos (al importar un archivo que las trae), en una sola transacción */
export function reemplazarFotos(fotos: Foto[]): Promise<void> {
  return anotar(
    (async () => {
      await transaccion('readwrite', (f, m) => {
        f.clear()
        m.clear()
        for (const x of fotos) {
          f.put(x)
          m.put(miniaturaDe(x))
        }
      })
      registrar('info', 'Fotos importadas', { fotos: fotos.length })
      avisarCambio()
    })(),
  )
}

export function borrarTodasLasFotos(): Promise<void> {
  return anotar(
    (async () => {
      await transaccion('readwrite', (f, m) => {
        f.clear()
        m.clear()
      })
      registrar('info', 'Fotos borradas')
      avisarCambio()
    })(),
  )
}

// ---------------------------------------------------------------------------
// Imagen: se lee con <img> (respeta la orientación de la cámara) y se reduce en un canvas
// ---------------------------------------------------------------------------

function cargarImagen(archivo: Blob): Promise<HTMLImageElement> {
  return new Promise((resolver, rechazar) => {
    const url = URL.createObjectURL(archivo)
    const img = new Image()
    img.decoding = 'async'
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

function dibujar(fuente: CanvasImageSource, ancho: number, alto: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = ancho
  canvas.height = alto
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Sin canvas')
  ctx.drawImage(fuente, 0, 0, ancho, alto)
  return canvas
}

/** En iOS, un canvas cuenta para el límite de memoria hasta que se libera: se deja a cero en cuanto se usa */
function liberar(canvas: HTMLCanvasElement | null): void {
  if (!canvas) return
  canvas.width = 0
  canvas.height = 0
}

/**
 * Crea una foto a partir de la imagen elegida (cámara o fototeca), ya reducida. La miniatura sale de la foto
 * reducida, no del original de la cámara, que se descodifica una sola vez (v0.7.1)
 */
export async function crearFoto(archivo: Blob, fecha: string): Promise<Foto> {
  const img = await cargarImagen(archivo)
  let grande: HTMLCanvasElement | null = null
  let peque: HTMLCanvasElement | null = null
  try {
    const g = reducir(img.naturalWidth, img.naturalHeight, LADO_FOTO)
    grande = dibujar(img, g.ancho, g.alto)
    const p = reducir(g.ancho, g.alto, LADO_MINIATURA)
    peque = dibujar(grande, p.ancho, p.alto)
    return { id: nuevoId(), fecha, datos: grande.toDataURL('image/jpeg', 0.82), miniatura: peque.toDataURL('image/jpeg', 0.7) }
  } finally {
    liberar(grande)
    liberar(peque)
    img.src = ''
  }
}
