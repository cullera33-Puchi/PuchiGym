import { CalendarCheck, ChartColumn } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, type ComponentType } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { registrar } from '../lib/registro'
import { useVolverDesdeBorde } from './gestos'
import { IconoBascula, IconoPesa } from './iconos'

/**
 * Estructura de la app del iPhone: contenido en una columna y barra de pestañas flotante de cristal
 * (iOS 26), con cuatro secciones. El entreno guiado va fuera de esta estructura, a pantalla completa.
 */
const SECCIONES: { a: string; texto: string; icono: ComponentType<{ className?: string; strokeWidth?: number }>; fin: boolean }[] = [
  { a: '/', texto: 'Hoy', icono: CalendarCheck, fin: true },
  { a: '/entrenar', texto: 'Entrenar', icono: IconoPesa, fin: false },
  { a: '/peso', texto: 'Peso', icono: IconoBascula, fin: false },
  { a: '/progreso', texto: 'Progreso', icono: ChartColumn, fin: false },
]

const DOS_HORAS = 2 * 60 * 60 * 1000

export function Estructura() {
  const pantalla = useRef<HTMLElement>(null)
  const sombra = useRef<HTMLDivElement>(null)
  useVolverDesdeBorde(pantalla, sombra)
  const { pathname } = useLocation()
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
  // Ajustes cuelga de Progreso
  const activa = pathname === '/' ? 0 : SECCIONES.findIndex((s, i) => i > 0 && pathname.startsWith(s.a)) >= 0 ? SECCIONES.findIndex((s, i) => i > 0 && pathname.startsWith(s.a)) : pathname.startsWith('/ajustes') ? 3 : -1

  // Al volver tras más de dos horas fuera, la app vuelve a Hoy (salvo con una hoja abierta)
  useEffect(() => {
    let oculta = 0
    const cambio = () => {
      if (document.visibilityState === 'hidden') oculta = Date.now()
      else if (oculta && Date.now() - oculta > DOS_HORAS) {
        if (!document.documentElement.classList.contains('con-hoja') && window.location.pathname.replace(import.meta.env.BASE_URL, '/') !== '/') navegar('/', { replace: true })
        oculta = 0
      }
    }
    document.addEventListener('visibilitychange', cambio)
    return () => document.removeEventListener('visibilitychange', cambio)
  }, [navegar])

  return (
    <div className="min-h-dvh overflow-x-clip">
      <div ref={sombra} aria-hidden className="pointer-events-none fixed inset-y-0 -left-4 z-10 w-4 bg-gradient-to-l from-black/15 to-transparent opacity-0" />
      <main ref={pantalla} className="mx-auto max-w-lg px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-[calc(var(--alto-pestanas)+1.5rem)]">
        <div id="contenido">
          <Outlet />
        </div>
      </main>

      <nav data-pestanas="" aria-label="Pestañas" className="barra-pestanas pointer-events-none fixed inset-x-0 bottom-0 z-20 px-4">
        <div className="cristal-pestanas pointer-events-auto relative mx-auto grid h-[62px] max-w-md grid-cols-4 rounded-full p-1">
          {activa >= 0 && (
            <span aria-hidden className="pestana-marca absolute inset-y-1 left-1 rounded-full" style={{ width: 'calc((100% - 0.5rem) / 4)', transform: `translateX(${activa * 100}%)` }} />
          )}
          {SECCIONES.map(({ a, texto, icono: Icono, fin }, i) => {
            const esta = i === activa
            return (
              <NavLink
                key={a}
                to={a}
                end={fin}
                aria-current={esta ? 'page' : undefined}
                onClick={(e) => {
                  if (pathname === a) {
                    e.preventDefault()
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                  }
                }}
                className={`pestana relative z-10 flex flex-col items-center justify-center gap-0.5 rounded-full text-[10px] font-semibold ${esta ? 'text-marca-700 dark:text-marca-500' : 'text-zinc-600 dark:text-zinc-300'}`}
              >
                <Icono className="size-6" strokeWidth={esta ? 2 : 1.7} />
                {texto}
              </NavLink>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
