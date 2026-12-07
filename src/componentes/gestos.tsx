/**
 * Gestos: volver a la pantalla anterior deslizando hacia la derecha (desde el borde o desde cualquier
 * punto sin gesto propio). Traído de PuchiFin.
 */
import { useEffect, type RefObject } from 'react'
import { useLocation } from 'react-router-dom'
import { vibrar } from '../lib/haptica'
import { esRaiz } from '../lib/pestanas'
import { useVolver } from './navegacion'
import { crearVelocidad, esLanzamiento, type Velocidad } from '../lib/velocidad'

/** El gesto empieza sobre una fila deslizable */
const enFila = (t: EventTarget | null) => t instanceof Element && !!t.closest('[data-fila-deslizable]')

/** Elementos con deslizamiento lateral propio: filas, cambio de mes, campos y listas que se desplazan en horizontal */
const conGestoPropio = (t: EventTarget | null) =>
  t instanceof Element && !!t.closest('[data-fila-deslizable], [data-deslizable], input, textarea, select, [contenteditable], .overflow-x-auto')

/**
 * Deslizar desde el borde izquierdo (o desde cualquier punto sin gesto propio) vuelve a la pantalla
 * anterior, con la pantalla siguiendo al dedo. El desplazamiento se aplica directamente a la capa de la
 * pantalla, una vez por fotograma y sin pasar por React (v0.29.0): el gesto no redibuja la app. La
 * sombra es una franja fina aparte, que se mueve con la pantalla.
 */
// oxlint-disable-next-line react/only-export-components
export function useVolverDesdeBorde(pantalla: RefObject<HTMLElement | null>, sombra: RefObject<HTMLElement | null>): void {
  const volver = useVolver()
  const { pathname } = useLocation()
  // Desde la raíz de una pestaña no se vuelve atrás
  const raiz = esRaiz(pathname)

  useEffect(() => {
    if (raiz) return
    // horizontal: null mientras no se sabe si el gesto es de volver o de desplazar en vertical
    let inicio: { x: number; y: number; vel: Velocidad; horizontal: boolean | null } | null = null
    let actual = 0
    let ultimoT = 0
    let fotograma = 0
    let temporizador = 0
    const CURVA = 'transform 0.3s var(--curva)'

    // Saliendo: la pantalla se va hacia la derecha y aún no se ha vuelto atrás (0,3 s)
    let saliendo = false
    const pintar = (dx: number, transicion: string) => {
      for (const el of [pantalla.current, sombra.current]) {
        if (!el) continue
        el.style.transition = transicion
        el.style.transform = dx ? `translate3d(${dx}px,0,0)` : ''
      }
      if (sombra.current) sombra.current.style.opacity = dx ? '1' : '0'
    }
    const preparar = (si: boolean) => {
      // Capa propia solo mientras dura el gesto: el navegador mueve la pantalla sin volver a pintarla
      if (pantalla.current) pantalla.current.style.willChange = si ? 'transform' : ''
    }
    /** Todo a su sitio: la pantalla en 0, sin capa propia y otra vez tocable */
    const recolocar = () => {
      cancelAnimationFrame(fotograma)
      fotograma = 0
      window.clearTimeout(temporizador)
      inicio = null
      actual = 0
      saliendo = false
      pintar(0, 'none')
      preparar(false)
      if (pantalla.current) pantalla.current.style.pointerEvents = ''
    }

    const alEmpezar = (e: TouchEvent) => {
      // Mientras la pantalla sale no empieza otro gesto (y la pantalla que se va no recibe toques)
      if (saliendo) return
      // Un segundo dedo a mitad del gesto lo anula: la pantalla vuelve a su sitio y no se queda a medias
      if (inicio?.horizontal) {
        cancelAnimationFrame(fotograma)
        fotograma = 0
        actual = 0
        pintar(0, CURVA)
        window.clearTimeout(temporizador)
        temporizador = window.setTimeout(() => preparar(false), 300)
      }
      inicio = null
      const t = e.touches[0]
      if (e.touches.length !== 1) return
      // Con una hoja abierta, el gesto es de la hoja
      if (document.documentElement.classList.contains('con-hoja')) return
      // Desde el borde vale casi siempre; sobre una fila, solo el mismo borde de la pantalla (las filas empiezan a 16 px)
      if (t.clientX > 12 && enFila(e.target)) return
      // Desde cualquier otro punto de una pantalla apilada, salvo en lo que tiene deslizamiento propio
      if (t.clientX > 28 && conGestoPropio(e.target)) return
      inicio = { x: t.clientX, y: t.clientY, vel: crearVelocidad(t.clientX, e.timeStamp), horizontal: null }
    }
    const alMover = (e: TouchEvent) => {
      if (!inicio) return
      const t = e.touches[0]
      const mx = t.clientX - inicio.x
      const my = t.clientY - inicio.y
      if (inicio.horizontal === null) {
        if (Math.abs(mx) < 10 && Math.abs(my) < 10) return
        // Solo hacia la derecha y claramente lateral; si no, es scroll y no se toca
        inicio.horizontal = mx > 0 && Math.abs(mx) > Math.abs(my) * 1.2
        if (!inicio.horizontal) {
          inicio = null
          return
        }
        inicio.x = t.clientX - 1
        preparar(true)
      }
      // Mientras vuelve, la pantalla no se desplaza en vertical
      if (e.cancelable) e.preventDefault()
      actual = Math.max(0, t.clientX - inicio.x)
      inicio.vel.mover(t.clientX, e.timeStamp)
      ultimoT = e.timeStamp
      // Un solo cambio por fotograma, aunque lleguen varios movimientos del dedo
      if (!fotograma)
        fotograma = requestAnimationFrame(() => {
          fotograma = 0
          pintar(actual, 'none')
        })
    }
    const alTerminar = (e: TouchEvent) => {
      if (!inicio) return
      const fijo = inicio.horizontal
      const v = inicio.vel.valor(e.type === 'touchcancel' ? ultimoT + 1000 : e.timeStamp)
      inicio = null
      if (!fijo) return
      cancelAnimationFrame(fotograma)
      fotograma = 0
      if (e.type !== 'touchcancel' && (actual > window.innerWidth / 3 || esLanzamiento(v, actual, 1))) {
        vibrar()
        saliendo = true
        // Un toque durante la salida abría otra pantalla, que cancelaba la vuelta y dejaba esta fuera, a la
        // derecha: la pantalla en negro (v0.35.1). Mientras sale, no se puede tocar
        if (pantalla.current) pantalla.current.style.pointerEvents = 'none'
        pintar(window.innerWidth, CURVA)
        temporizador = window.setTimeout(() => {
          // Como «‹» de la barra de la pantalla, si la tiene (sabe a dónde volver sin pila); si no, la pila de la pestaña
          const atras = document.querySelector<HTMLElement>('[data-volver]')
          if (atras) atras.click()
          else volver()
          // La pantalla nueva aparece en su sitio, sin animar la vuelta
          recolocar()
        }, 300)
      } else {
        pintar(0, CURVA)
        temporizador = window.setTimeout(() => preparar(false), 300)
      }
      actual = 0
    }
    window.addEventListener('touchstart', alEmpezar, { passive: true })
    // No pasivo: una vez decidido que es volver, se anula el desplazamiento vertical
    window.addEventListener('touchmove', alMover, { passive: false })
    window.addEventListener('touchend', alTerminar)
    window.addEventListener('touchcancel', alTerminar)
    // La app pasa a segundo plano a mitad del gesto: al volver, la pantalla está en su sitio
    const alOcultar = () => document.visibilityState === 'hidden' && (inicio || saliendo) && recolocar()
    document.addEventListener('visibilitychange', alOcultar)
    return () => {
      window.removeEventListener('touchstart', alEmpezar)
      window.removeEventListener('touchmove', alMover)
      window.removeEventListener('touchend', alTerminar)
      window.removeEventListener('touchcancel', alTerminar)
      document.removeEventListener('visibilitychange', alOcultar)
      // Si se va de la pantalla por otro camino a mitad del gesto o de la salida, no se queda descolocada
      recolocar()
    }
  }, [raiz, volver, pantalla, sombra])
}
