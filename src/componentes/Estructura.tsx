import { CalendarCheck, ChartColumn, Utensils } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, type ComponentType } from 'react'
import { Link, Outlet, useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { alNavegar, conAltura, destinoPestana, estadoInicial, estadoPestanas, fijarEstadoPestanas, RAIZ, type IdPestana } from '../lib/pestanas'
import { registrar } from '../lib/registro'
import { useVolverDesdeBorde } from './gestos'
import { IconoBascula, IconoPesa } from './iconos'

/**
 * Estructura de la app del iPhone: contenido en una columna y barra de pestañas flotante de cristal
 * (iOS 26), con cinco secciones. El entreno guiado va fuera de esta estructura, a pantalla completa.
 *
 * Pestañas con memoria (v0.8.0): cada una vuelve a la pantalla y a la altura en que se dejó; tocar la activa
 * lleva a su raíz y, en la raíz, sube al principio. Volver no cambia de pestaña (src/lib/pestanas.ts).
 */
const SECCIONES: { id: IdPestana; texto: string; icono: ComponentType<{ className?: string; strokeWidth?: number }> }[] = [
  { id: 'hoy', texto: 'Hoy', icono: CalendarCheck },
  { id: 'entrenar', texto: 'Entrenar', icono: IconoPesa },
  { id: 'comida', texto: 'Comida', icono: Utensils },
  { id: 'peso', texto: 'Peso', icono: IconoBascula },
  { id: 'progreso', texto: 'Progreso', icono: ChartColumn },
]

const DOS_HORAS = 2 * 60 * 60 * 1000

export function Estructura() {
  const pantalla = useRef<HTMLElement>(null)
  const sombra = useRef<HTMLDivElement>(null)
  useVolverDesdeBorde(pantalla, sombra)
  const { pathname, search, key, state } = useLocation()
  const ruta = pathname + search
  const tipoNavegacion = useNavigationType()
  // Cada pantalla nueva empieza arriba; al volver a una pantalla de la pila (atrás o al cambiar de pestaña),
  // donde se dejó
  useLayoutEffect(() => {
    window.history.scrollRestoration = 'manual'
    const guardar = () => fijarEstadoPestanas(conAltura(estadoPestanas(ruta), window.scrollY))
    window.addEventListener('scroll', guardar, { passive: true })
    return () => window.removeEventListener('scroll', guardar)
    // La ruta solo sirve para crear el estado la primera vez
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useLayoutEffect(() => {
    const { estado, y } = alNavegar(estadoPestanas(ruta), ruta, tipoNavegacion, state)
    fijarEstadoPestanas(estado)
    window.scrollTo(0, y)
    // La lista puede tardar un fotograma en tener toda su altura
    if (y) requestAnimationFrame(() => window.scrollTo(0, y))
    // Una vez por navegación
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  // Cada pantalla nueva empieza en su sitio, aunque un gesto la dejara movida (como en PuchiFin)
  useLayoutEffect(() => {
    const p = pantalla.current
    if (p && (p.style.transform || p.style.pointerEvents)) {
      registrar('aviso', 'Pantalla recolocada tras un gesto interrumpido')
      p.style.transform = ''
      p.style.transition = ''
      p.style.willChange = ''
      p.style.pointerEvents = ''
    }
    if (sombra.current) {
      sombra.current.style.transform = ''
      sombra.current.style.opacity = '0'
    }
  }, [pathname])
  const navegar = useNavigate()
  // Las pantallas compartidas (Ajustes, apuntar la bici) se quedan en la pestaña desde la que se abren.
  // La pila tal como queda con esta pantalla (el efecto de arriba la guarda después de pintar)
  const vista = alNavegar(estadoPestanas(ruta), ruta, tipoNavegacion, state).estado
  const activa = vista.activa

  // Al volver tras más de dos horas fuera, la app vuelve a Hoy (salvo con una hoja abierta)
  useEffect(() => {
    let oculta = 0
    const cambio = () => {
      if (document.visibilityState === 'hidden') oculta = Date.now()
      else if (oculta && Date.now() - oculta > DOS_HORAS) {
        if (!document.documentElement.classList.contains('con-hoja')) {
          // Cada pestaña vuelve a su raíz, como al abrir la app
          fijarEstadoPestanas(estadoInicial('/'))
          if (window.location.pathname.replace(import.meta.env.BASE_URL, '/') !== '/') navegar('/', { replace: true })
        }
        oculta = 0
      }
    }
    document.addEventListener('visibilitychange', cambio)
    return () => document.removeEventListener('visibilitychange', cambio)
  }, [navegar])

  return (
    <div className="min-h-dvh overflow-x-clip">
      <div ref={sombra} aria-hidden className="pointer-events-none fixed inset-y-0 -left-4 z-10 w-4 bg-gradient-to-l from-black/15 to-transparent opacity-0" />
      <main ref={pantalla} className="mx-auto max-w-lg px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[calc(var(--alto-pestanas)+1.5rem)]">
        <div id="contenido">
          <Outlet />
        </div>
      </main>

      <nav data-pestanas="" aria-label="Pestañas" className="barra-pestanas pointer-events-none fixed inset-x-0 bottom-0 z-20 px-3">
        <div className="cristal-pestanas pointer-events-auto mx-auto grid h-[64px] max-w-md grid-cols-5 rounded-full p-1">
          {SECCIONES.map(({ id, texto, icono: Icono }) => {
            const esta = id === activa
            const destino = destinoPestana(vista, id, ruta)
            return (
              <Link
                key={id}
                to={destino?.ruta ?? RAIZ[id]}
                replace
                state={destino?.estado}
                aria-current={esta ? 'page' : undefined}
                onClick={(e) => {
                  // En la raíz de la pestaña activa, sube al principio
                  if (!destino) {
                    e.preventDefault()
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                  }
                }}
                className={`pestana flex flex-col items-center justify-center gap-0.5 rounded-full text-[10.5px] leading-none font-semibold ${
                  esta ? 'pestana-activa text-marca-700 dark:text-marca-500' : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                <Icono className="size-[26px]" strokeWidth={esta ? 2.1 : 1.7} />
                {texto}
              </Link>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
