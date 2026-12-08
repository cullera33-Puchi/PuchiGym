/** Piezas pequeñas de la interfaz, al estilo de iOS */
import { ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react'
import { useState, type ComponentType, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { INICIALES } from '../lib/fechas'
import { vibrar } from '../lib/haptica'
import type { DiaSemana } from '../lib/tipos'
import { useVolver } from './navegacion'

export function Encabezado({ titulo, subtitulo, accion }: { titulo: string; subtitulo?: string; accion?: ReactNode }) {
  return (
    <header className="mb-3 pt-1">
      <div className="flex min-h-11 items-center gap-2">
        <h1 className="flex-1 truncate text-[28px] leading-tight font-bold tracking-tight">{titulo}</h1>
        {accion && <div className="flex items-center gap-1">{accion}</div>}
      </div>
      {subtitulo && <p className="text-[15px] text-zinc-500">{subtitulo}</p>}
    </header>
  )
}

/**
 * Barra de una pantalla secundaria: «‹ Atrás», título centrado y acción opcional. También se vuelve deslizando.
 * Vuelve a la pantalla anterior de la pestaña (v0.8.0); sin anterior, a `inicio` o a la raíz de la pestaña
 */
export function BarraNavegacion({ titulo, atras = 'Atrás', inicio, accion }: { titulo: string; atras?: string; inicio?: string; accion?: ReactNode }) {
  const volver = useVolver()
  return (
    <header className="mb-3">
      <div className="grid min-h-11 grid-cols-[1fr_auto_1fr] items-center gap-2">
        <button
          data-volver=""
          className="-ml-2 flex min-h-11 items-center justify-self-start text-[17px] text-marca-700 active:opacity-60 dark:text-marca-500"
          onClick={() => volver(inicio)}
        >
          <ChevronLeft className="size-7" strokeWidth={2.25} />
          <span className="max-w-[6.5rem] truncate">{atras}</span>
        </button>
        <h1 className="max-w-[13rem] truncate text-center text-[17px] font-semibold">{titulo}</h1>
        <div className="flex items-center justify-self-end">{accion}</div>
      </div>
    </header>
  )
}

/** Grupo de filas con cabecera, como las listas agrupadas de Ajustes */
export function Grupo({ titulo, pie, children, className = '' }: { titulo?: ReactNode; pie?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`mb-5 ${className}`}>
      {titulo && <h2 className="mb-1.5 px-4 text-[13px] font-medium text-zinc-500 uppercase">{titulo}</h2>}
      <div className="lista divide-y divide-zinc-200/80 dark:divide-zinc-800">{children}</div>
      {pie && <p className="mt-1.5 px-4 text-[13px] text-zinc-500">{pie}</p>}
    </section>
  )
}

/**
 * Tarjeta de resumen con su cabecera en versalitas (v0.10.0), como en Salud del iPhone. La cabecera lleva a la
 * pantalla de detalle; el contenido no, para que los gráficos se puedan tocar
 */
export function Tarjeta({ titulo, a, extra, children, className = '' }: { titulo: string; a?: string; extra?: ReactNode; children: ReactNode; className?: string }) {
  const cabecera = (
    <>
      <span>{titulo}</span>
      <span className="flex items-center gap-1 font-normal tracking-normal normal-case">
        {extra}
        {a && <ChevronRight className="size-5 text-zinc-400 dark:text-zinc-500" strokeWidth={2.25} />}
      </span>
    </>
  )
  const clase = 'flex min-h-11 items-center justify-between gap-2 text-[13px] font-semibold tracking-wide text-zinc-500 uppercase'
  return (
    <section className={`tarjeta mb-4 pt-1 ${className}`}>
      {a ? (
        <Link to={a} className={`${clase} -mx-4 px-4 active:opacity-60`}>
          {cabecera}
        </Link>
      ) : (
        <h2 className={clase}>{cabecera}</h2>
      )}
      {children}
    </section>
  )
}

/** Fila con chevrón que lleva a otra pantalla o ejecuta una acción */
export function Fila({ a, onClick, icono, texto, detalle, valor, peligro }: { a?: string; onClick?: () => void; icono?: ReactNode; texto: ReactNode; detalle?: ReactNode; valor?: ReactNode; peligro?: boolean }) {
  const contenido = (
    <>
      {icono}
      <span className="min-w-0 flex-1">
        <span className={`block text-[17px] ${peligro ? 'text-[#FF3B30] dark:text-[#FF453A]' : ''}`}>{texto}</span>
        {detalle && <span className="block text-[13px] text-zinc-500">{detalle}</span>}
      </span>
      {valor !== undefined && <span className="max-w-[62%] min-w-0 truncate text-right text-[17px] text-zinc-500">{valor}</span>}
      {(a || !peligro) && <ChevronRight className="size-5 shrink-0 text-zinc-300 dark:text-zinc-600" strokeWidth={2.25} />}
    </>
  )
  if (a)
    return (
      <Link to={a} className="fila active:bg-zinc-100 dark:active:bg-zinc-800">
        {contenido}
      </Link>
    )
  return (
    <button onClick={onClick} className="fila active:bg-zinc-100 dark:active:bg-zinc-800">
      {contenido}
    </button>
  )
}

/** Contador con menos y más, de toque grande (repeticiones, kilos, minutos) */
export function Contador({
  valor,
  onCambio,
  min = 0,
  max = 999,
  paso = 1,
  etiqueta,
  unidad,
  grande = false,
  enorme = false,
  escribible = false,
  disabled = false,
}: {
  valor: number
  onCambio: (v: number) => void
  min?: number
  max?: number
  paso?: number
  etiqueta: string
  unidad?: string
  grande?: boolean
  /** Cifra aún más grande, para el entreno «a dos metros» (v0.11.0) */
  enorme?: boolean
  /** La cifra se toca para escribir cualquier valor entre el mínimo y el máximo; los botones van al múltiplo del paso más cercano (v0.13.0) */
  escribible?: boolean
  disabled?: boolean
}) {
  // Texto mientras se escribe; null si no se está escribiendo
  const [texto, setTexto] = useState<string | null>(null)
  const entero = Number.isInteger(paso)
  const redondear = (v: number) => (entero ? Math.round(v) : Math.round(v * 100) / 100)
  const leer = (t: string) => {
    const limpio = t.trim().replace(',', '.')
    return /^\d+(\.\d+)?$/.test(limpio) ? redondear(Number(limpio)) : null
  }
  const cambiar = (d: number) => {
    // Escribible: de 32 con paso 5 se pasa a 35 o a 30
    const base = escribible ? (d > 0 ? Math.floor(valor / paso + 1e-9) * paso + paso : Math.ceil(valor / paso - 1e-9) * paso - paso) : valor + d
    const v = Math.round(Math.min(max, Math.max(min, base)) * 100) / 100
    if (v !== valor) {
      vibrar()
      onCambio(v)
    }
  }
  const terminar = () => {
    if (texto === null) return
    const v = leer(texto)
    if (v !== null) {
      const dentro = Math.min(max, Math.max(min, v))
      if (dentro !== valor) onCambio(dentro)
    }
    setTexto(null)
  }
  const boton = `grid shrink-0 place-items-center rounded-full bg-zinc-200/80 text-zinc-900 active:bg-zinc-300 disabled:opacity-30 dark:bg-zinc-800 dark:text-zinc-100 dark:active:bg-zinc-700 ${grande ? 'size-16' : 'size-11'}`
  const tamano = enorme ? 'text-[88px] leading-none' : grande ? 'text-6xl' : 'text-[28px]'
  const textoUnidad = unidad && <span className={`ml-1 font-medium text-zinc-500 ${grande ? 'text-2xl' : 'text-base'}`}>{unidad}</span>
  const visible = texto ?? valor.toLocaleString('es-ES', { useGrouping: false })
  return (
    <div className="flex items-center justify-between gap-3" role="group" aria-label={etiqueta}>
      <button className={boton} aria-label={`Menos ${etiqueta}`} onClick={() => cambiar(-paso)} disabled={disabled || valor <= min}>
        <Minus className={grande ? 'size-7' : 'size-5'} strokeWidth={2.5} />
      </button>
      {escribible ? (
        <label className={`cifras flex min-w-0 flex-1 items-baseline justify-center font-semibold ${tamano}`}>
          <input
            inputMode={entero ? 'numeric' : 'decimal'}
            value={visible}
            disabled={disabled}
            aria-label={etiqueta.charAt(0).toUpperCase() + etiqueta.slice(1)}
            onFocus={(e) => {
              setTexto(String(valor).replace('.', ','))
              // Se selecciona para escribir encima. Después del toque, que en iOS coloca el cursor; y solo si sigue
              // con el foco, para no quitárselo a otro campo
              const el = e.currentTarget
              requestAnimationFrame(() => {
                if (document.activeElement === el) el.select()
              })
            }}
            onChange={(e) => {
              setTexto(e.target.value)
              // Se aplica según se escribe si ya es un valor posible, para que lo que depende de él se vea al momento
              const v = leer(e.target.value)
              if (v !== null && v >= min && v <= max && v !== valor) onCambio(v)
            }}
            onBlur={terminar}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
            }}
            style={{ width: `${Math.max(2, visible.length) + 0.4}ch` }}
            className="rounded-lg bg-transparent text-center underline decoration-zinc-300 decoration-dotted underline-offset-[6px] outline-none focus:bg-zinc-200/60 focus:no-underline dark:decoration-zinc-600 dark:focus:bg-zinc-800"
          />
          {textoUnidad}
        </label>
      ) : (
        <span className={`cifras min-w-0 flex-1 text-center font-semibold ${tamano}`} aria-live="polite">
          {valor.toLocaleString('es-ES')}
          {textoUnidad}
        </span>
      )}
      <button className={boton} aria-label={`Más ${etiqueta}`} onClick={() => cambiar(paso)} disabled={disabled || valor >= max}>
        <Plus className={grande ? 'size-7' : 'size-5'} strokeWidth={2.5} />
      </button>
    </div>
  )
}

/** Chip seleccionable */
export function Chip({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      onClick={() => {
        vibrar()
        onClick()
      }}
      aria-pressed={activo}
      className={`min-h-9 rounded-full px-3.5 text-[15px] font-medium transition-colors ${
        activo ? 'bg-marca-600 text-white dark:bg-marca-500' : 'bg-zinc-200/80 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200'
      }`}
    >
      {children}
    </button>
  )
}

/** Cifra grande con su etiqueta, para resúmenes */
export function Dato({ valor, etiqueta, color }: { valor: ReactNode; etiqueta: string; color?: string }) {
  return (
    <div className="min-w-0">
      <p className="cifras truncate text-[22px] leading-tight font-semibold" style={color ? { color } : undefined}>
        {valor}
      </p>
      <p className="text-[13px] leading-tight text-zinc-500">{etiqueta}</p>
    </div>
  )
}

/** Barra de progreso fina */
export function Barra({ valor, className = '' }: { valor: number; className?: string }) {
  return (
    <div className={`h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800 ${className}`} role="progressbar" aria-valuenow={Math.round(valor * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-marca-600 transition-[width] duration-500 dark:bg-marca-500" style={{ width: `${Math.min(100, Math.max(0, valor * 100))}%` }} />
    </div>
  )
}

/** Baldosa de color con un icono blanco, como en los Ajustes del iPhone */
export function Baldosa({ color, icono: Icono, grande = false }: { color: string; icono: ComponentType<{ className?: string; strokeWidth?: number }>; grande?: boolean }) {
  return (
    <span className={`grid shrink-0 place-items-center text-white ${grande ? 'size-10 rounded-[11px]' : 'size-[30px] rounded-[8px]'}`} style={{ background: color }}>
      <Icono className={grande ? 'size-[22px]' : 'size-[19px]'} strokeWidth={2} />
    </span>
  )
}

/** Días de la semana como botones redondos (L M X J V S D); `otros` marca con un anillo los de otra cosa */
export function Dias({ valor, onCambio, otros, etiqueta }: { valor: DiaSemana[]; onCambio: (d: DiaSemana[]) => void; otros?: DiaSemana[]; etiqueta: string }) {
  return (
    <div className="flex justify-between gap-1 px-4 pb-3" role="group" aria-label={etiqueta}>
      {INICIALES.map((l, i) => {
        const d = i as DiaSemana
        const activo = valor.includes(d)
        return (
          <button
            key={l}
            aria-pressed={activo}
            aria-label={`${etiqueta}: ${l}`}
            onClick={() => onCambio(activo ? valor.filter((x) => x !== d) : [...valor, d].sort())}
            className={`grid size-10 place-items-center rounded-full text-[15px] font-semibold ${activo ? 'bg-marca-600 text-white dark:bg-marca-500' : otros?.includes(d) ? 'bg-zinc-200/80 ring-2 ring-marca-300 ring-inset dark:bg-zinc-800 dark:ring-marca-900' : 'bg-zinc-200/80 dark:bg-zinc-800'}`}
          >
            {l}
          </button>
        )
      })}
    </div>
  )
}
