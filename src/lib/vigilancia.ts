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

/**
 * Vigía en otro hilo (v0.14.0). Si la app se bloquea y se sale de ella antes de que se desbloquee, la vigilancia
 * de este hilo no lo ve: el cambio de visibilidad anula la medida. Un worker sigue contando aunque la app esté
 * bloqueada: recibe un latido por segundo y, si deja de llegar más de PARADA_MS mientras él sigue despierto,
 * avisa de cuánto ha durado cuando vuelve el latido. Al pasar a segundo plano la app se lo dice y deja de medir;
 * si la app está bloqueada no puede decírselo, y por eso se ve. Si su propio reloj se para (iOS suspende la
 * app), ese rato no cuenta.
 */
const CODIGO_VIGIA = `
let latido = Date.now(), tic = Date.now(), parada = 0, fuera = false
onmessage = (e) => {
  if (e.data === 'fuera') { fuera = true; return }
  if (parada) postMessage(Math.round(parada))
  parada = 0
  fuera = false
  latido = Date.now()
}
setInterval(() => {
  const ahora = Date.now()
  const propio = ahora - tic
  tic = ahora
  if (propio > 2000) latido += propio
  if (fuera) return
  const hueco = ahora - latido
  if (hueco > ${PARADA_MS}) parada = Math.max(parada, hueco)
}, 500)
`

/** Duración de una parada que avisa el vigía, si merece anotarse */
export function esParadaVigia(ms: unknown): ms is number {
  return typeof ms === 'number' && Number.isFinite(ms) && ms >= PARADA_MS
}

/** Pone el vigía en otro hilo. Devuelve si ha podido */
function vigiaEnOtroHilo(rutaActual: () => string): boolean {
  if (typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL.createObjectURL !== 'function') return false
  try {
    const w = new Worker(URL.createObjectURL(new Blob([CODIGO_VIGIA], { type: 'text/javascript' })))
    w.onmessage = (e: MessageEvent) => {
      if (esParadaVigia(e.data)) registrar('aviso', 'La app ha estado bloqueada', { s: Math.round(e.data / 1000), pantalla: nombrePantalla(rutaActual()), visible: document.visibilityState === 'visible' })
    }
    const latir = () => w.postMessage(document.visibilityState === 'hidden' ? 'fuera' : 0)
    document.addEventListener('visibilitychange', latir)
    window.setInterval(latir, CADA_MS)
    return true
  } catch {
    return false
  }
}

let instalada = false
export function vigilarBloqueos(rutaActual: () => string): void {
  if (instalada || typeof document === 'undefined') return
  instalada = true
  // Con el vigía en otro hilo, este ya no hace falta (anotaría lo mismo dos veces)
  if (vigiaEnOtroHilo(rutaActual)) return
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
