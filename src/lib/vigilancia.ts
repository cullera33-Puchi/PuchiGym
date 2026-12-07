/**
 * Vigilancia de bloqueos (v0.7.2). Si la app se queda parada estando a la vista (sin pasar a segundo plano), el
 * reloj de esta vigilancia se retrasa: se anota en el registro cuánto y en qué pantalla, para saber la próxima
 * vez si la pantalla congelada es la app atascada o iOS sin devolverle el control. Solo la pantalla, sin datos.
 */
import { registrar } from './registro'

const CADA_MS = 1000
/** Retraso a partir del cual se anota */
export const PARADA_MS = 5000

/** Primera parte de la ruta, como nombre de pantalla: «bici», «entreno», «peso»… */
export function nombrePantalla(ruta: string): string {
  const primera = ruta.split('/').filter(Boolean)[0]
  return primera ?? 'hoy'
}

/** Si un retraso del reloj, estando la app a la vista, merece anotarse */
export function esParada(hueco: number, visibleTodoElRato: boolean): boolean {
  return visibleTodoElRato && hueco >= PARADA_MS
}

let instalada = false
export function vigilarBloqueos(rutaActual: () => string): void {
  if (instalada || typeof document === 'undefined') return
  instalada = true
  let ultimo = Date.now()
  // Un cambio de visibilidad entre dos tics anula la medida: estar fuera no es un bloqueo
  let cambioVisibilidad = false
  document.addEventListener('visibilitychange', () => {
    cambioVisibilidad = true
  })
  window.setInterval(() => {
    const ahora = Date.now()
    const hueco = ahora - ultimo - CADA_MS
    ultimo = ahora
    const visible = !cambioVisibilidad && document.visibilityState === 'visible'
    cambioVisibilidad = false
    if (esParada(hueco, visible)) registrar('aviso', 'La app ha estado parada a la vista', { s: Math.round(hueco / 1000), pantalla: nombrePantalla(rutaActual()) })
  }, CADA_MS)
}
