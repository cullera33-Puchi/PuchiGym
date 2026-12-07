/**
 * Lector de códigos de barras (v0.9.0). Safari en el iPhone no trae el lector del sistema, así que se usa
 * zxing-wasm: va dentro de la app (sin CDN, funciona sin conexión) y solo se carga al abrir el escáner.
 */
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'
import { codigoValido } from './openFoodFacts'

type Lector = typeof import('zxing-wasm/reader')
let lector: Promise<Lector> | null = null

/** Carga el lector una sola vez; el .wasm sale de la propia app */
export function cargarLector(): Promise<Lector> {
  if (!lector)
    lector = import('zxing-wasm/reader').then((m) => {
      m.prepareZXingModule({ overrides: { locateFile: (ruta: string, prefijo: string) => (ruta.endsWith('.wasm') ? wasmUrl : prefijo + ruta) } })
      return m
    })
  lector.catch(() => {
    lector = null
  })
  return lector
}

/** El primer código de producto válido de una imagen (fotograma de la cámara o foto), o null */
export async function leerCodigo(imagen: ImageData | Blob): Promise<string | null> {
  const m = await cargarLector()
  const r = await m.readBarcodes(imagen, { formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE'], tryHarder: true, maxNumberOfSymbols: 1 })
  return r.find((x) => x.isValid && codigoValido(x.text))?.text ?? null
}
