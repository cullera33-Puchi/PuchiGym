/**
 * Apunte a medias (v0.9.0): al escanear algo que no está en la lista, se da de alta el producto y al volver se
 * sigue apuntándolo en el mismo día, momento y hora. Solo en memoria: si se cierra la app, se pierde.
 */
import type { Momento } from './tipos'

export interface ApuntePendiente {
  fecha: string
  momento: Momento
  hora: string
  /** El producto dado de alta; null mientras no se guarde */
  producto_id: string | null
}

let pendiente: ApuntePendiente | null = null

export function dejarPendiente(p: Omit<ApuntePendiente, 'producto_id'>): void {
  pendiente = { ...p, producto_id: null }
}

/** La ficha avisa del producto que se acaba de guardar */
export function completarPendiente(producto_id: string): void {
  if (pendiente) pendiente = { ...pendiente, producto_id }
}

export function hayPendiente(): boolean {
  return pendiente !== null
}

/** Al volver a Comida: el apunte que sigue, si se guardó el producto. Siempre lo olvida */
export function tomarPendiente(): ApuntePendiente | null {
  const p = pendiente
  pendiente = null
  return p?.producto_id ? p : null
}
