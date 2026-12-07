/**
 * Gráficos propios en SVG, sin librerías: peso con su media y tendencia, y barras apiladas por semana.
 * Trazo fino, rejilla discreta, leyenda debajo y un toque (o arrastrar el dedo) para ver el dato.
 */
import { useLayoutEffect, useRef, useState, type PointerEvent as EventoPuntero, type ReactNode } from 'react'
import { fechaCorta } from '../lib/fechas'
import { formatearKg, formatearNumero } from '../lib/formato'

function useAncho<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [ancho, setAncho] = useState(340)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    setAncho(el.clientWidth || 340)
    const ro = new ResizeObserver(([e]) => setAncho(Math.round(e.contentRect.width) || 340))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, ancho] as const
}

const dia = (iso: string) => Date.parse(iso) / 86400000

/** Valores redondos para el eje: pasos de 0,5, 1, 2 o 5 */
function marcas(min: number, max: number, cuantas = 4): number[] {
  const rango = Math.max(0.5, max - min)
  const paso = [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000].find((p) => rango / p <= cuantas) ?? 5000
  const desde = Math.floor(min / paso) * paso
  const lista: number[] = []
  // Hasta la primera marca que cubre el máximo, para que ningún dato quede por encima de la escala
  for (let v = desde; ; v += paso) {
    lista.push(Math.round(v * 100) / 100)
    if (v >= max - paso * 0.01 || lista.length > 20) break
  }
  return lista
}

function Leyenda({ items }: { items: { marca: ReactNode; texto: string }[] }) {
  return (
    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-zinc-600 dark:text-zinc-400">
      {items.map((i) => (
        <span key={i.texto} className="flex items-center gap-1.5">
          <svg width="18" height="10" aria-hidden>
            {i.marca}
          </svg>
          {i.texto}
        </span>
      ))}
    </div>
  )
}

function Globo({ x, ancho, children }: { x: number; ancho: number; children: ReactNode }) {
  const w = 150
  const izq = Math.min(Math.max(0, x - w / 2), ancho - w)
  return (
    <div className="pointer-events-none absolute top-0 z-10 rounded-xl bg-white/95 px-2.5 py-1.5 text-[13px] shadow-md ring-1 ring-black/5 dark:bg-zinc-800/95 dark:ring-white/10" style={{ left: izq, width: w }}>
      {children}
    </div>
  )
}

// ---------------------------------------------------------------------------- Peso

export interface PuntoPeso {
  fecha: string
  kg: number
  media: number
}

export function GraficoPeso({ puntos, objetivo, tendencia }: { puntos: PuntoPeso[]; objetivo: number | null; tendencia: { desde: { fecha: string; kg: number }; hasta: { fecha: string; kg: number } } | null }) {
  const [ref, ancho] = useAncho<HTMLDivElement>()
  const [activo, setActivo] = useState<number | null>(null)
  const alto = 200
  const m = { izq: 34, der: 8, arr: 46, aba: 22 }
  if (!puntos.length) return null

  const x0 = dia(puntos[0].fecha)
  const x1 = Math.max(dia(puntos[puntos.length - 1].fecha), tendencia ? dia(tendencia.hasta.fecha) : 0, x0 + 6)
  const valores = puntos.flatMap((p) => [p.kg, p.media])
  if (tendencia) valores.push(tendencia.hasta.kg)
  let yMin = Math.min(...valores)
  let yMax = Math.max(...valores)
  // El objetivo se ve si está cerca; si no, se indica con texto
  const objetivoVisible = objetivo !== null && objetivo >= yMin - 3 && objetivo <= yMax + 3
  if (objetivoVisible && objetivo !== null) {
    yMin = Math.min(yMin, objetivo)
    yMax = Math.max(yMax, objetivo)
  }
  const ticks = marcas(yMin - 0.3, yMax + 0.3)
  yMin = ticks[0]
  yMax = ticks[ticks.length - 1]
  const sx = (d: number) => m.izq + ((d - x0) / (x1 - x0)) * (ancho - m.izq - m.der)
  const sy = (v: number) => m.arr + (1 - (v - yMin) / (yMax - yMin || 1)) * (alto - m.arr - m.aba)
  const linea = puntos.map((p, i) => `${i ? 'L' : 'M'}${sx(dia(p.fecha)).toFixed(1)},${sy(p.media).toFixed(1)}`).join('')

  const elegir = (e: EventoPuntero<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - r.left
    let mejor = 0
    for (let i = 1; i < puntos.length; i++) if (Math.abs(sx(dia(puntos[i].fecha)) - x) < Math.abs(sx(dia(puntos[mejor].fecha)) - x)) mejor = i
    setActivo(mejor)
  }
  const a = activo !== null ? puntos[activo] : null
  const fechas = [puntos[0].fecha, puntos[Math.floor((puntos.length - 1) / 2)].fecha, puntos[puntos.length - 1].fecha].filter((f, i, l) => l.indexOf(f) === i)
  if (tendencia && tendencia.hasta.fecha > puntos[puntos.length - 1].fecha) fechas.push(tendencia.hasta.fecha)
  // Sin etiquetas pegadas: se quita la de en medio que choque con otra (la primera y la última se quedan)
  const etiquetas = fechas.filter((f, i) => i === 0 || i === fechas.length - 1 || (sx(dia(f)) - sx(dia(fechas[i - 1])) > 48 && sx(dia(fechas[fechas.length - 1])) - sx(dia(f)) > 48))
  if (etiquetas.length === 2 && sx(dia(etiquetas[1])) - sx(dia(etiquetas[0])) < 48) etiquetas.pop()

  return (
    <div>
      <div ref={ref} className="relative">
        {a && (
          <Globo x={sx(dia(a.fecha))} ancho={ancho}>
            <p className="font-semibold">{fechaCorta(a.fecha)}</p>
            <p className="cifras">
              Pesada {formatearKg(a.kg)}. Media {formatearKg(a.media)}
            </p>
          </Globo>
        )}
        <svg
          width={ancho}
          height={alto}
          className="block touch-pan-y select-none"
          data-deslizable
          role="img"
          aria-label="Evolución del peso"
          onPointerDown={elegir}
          onPointerMove={(e) => (e.pointerType !== 'mouse' || e.buttons || activo !== null) && elegir(e)}
          onPointerLeave={(e) => e.pointerType === 'mouse' && setActivo(null)}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={m.izq} x2={ancho - m.der} y1={sy(t)} y2={sy(t)} stroke="var(--graf-rejilla)" strokeWidth={1} />
              <text x={m.izq - 6} y={sy(t) + 4} textAnchor="end" fontSize={11} fill="var(--graf-texto)" className="cifras">
                {formatearNumero(t)}
              </text>
            </g>
          ))}
          {etiquetas.map((f, i) => (
            <text key={f} x={sx(dia(f))} y={alto - 6} textAnchor={i === 0 ? 'start' : i === etiquetas.length - 1 ? 'end' : 'middle'} fontSize={11} fill="var(--graf-texto)">
              {fechaCorta(f)}
            </text>
          ))}
          {objetivoVisible && objetivo !== null && (
            <g>
              <line x1={m.izq} x2={ancho - m.der} y1={sy(objetivo)} y2={sy(objetivo)} stroke="var(--graf-texto)" strokeWidth={1} strokeDasharray="2 4" />
              <text x={m.izq + 4} y={sy(objetivo) - 5} textAnchor="start" fontSize={11} fill="var(--graf-texto)">
                Objetivo {formatearKg(objetivo)}
              </text>
            </g>
          )}
          {tendencia && (
            <line x1={sx(dia(tendencia.desde.fecha))} y1={sy(tendencia.desde.kg)} x2={sx(dia(tendencia.hasta.fecha))} y2={sy(tendencia.hasta.kg)} stroke="var(--serie-peso)" strokeWidth={2} strokeDasharray="5 5" strokeLinecap="round" strokeOpacity={0.7} />
          )}
          {puntos.map((p) => (
            <circle key={p.fecha} cx={sx(dia(p.fecha))} cy={sy(p.kg)} r={3.5} className="fill-zinc-400 dark:fill-zinc-500" fillOpacity={0.75} />
          ))}
          <path d={linea} fill="none" stroke="var(--serie-peso)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {a && (
            <g>
              <line x1={sx(dia(a.fecha))} x2={sx(dia(a.fecha))} y1={m.arr - 4} y2={alto - m.aba} stroke="var(--graf-texto)" strokeWidth={1} />
              <circle cx={sx(dia(a.fecha))} cy={sy(a.media)} r={5} fill="var(--serie-peso)" className="stroke-white dark:stroke-zinc-900" strokeWidth={2} />
            </g>
          )}
        </svg>
      </div>
      <Leyenda
        items={[
          { marca: <circle cx="9" cy="5" r="3.5" className="fill-zinc-400" />, texto: 'Pesada' },
          { marca: <line x1="1" x2="17" y1="5" y2="5" stroke="var(--serie-peso)" strokeWidth="2" strokeLinecap="round" />, texto: 'Media de 7 días' },
          ...(tendencia ? [{ marca: <line x1="1" x2="17" y1="5" y2="5" stroke="var(--serie-peso)" strokeWidth="2" strokeDasharray="4 3" />, texto: 'Tendencia' }] : []),
        ]}
      />
    </div>
  )
}

// ---------------------------------------------------------------------------- Barras apiladas por semana

export interface BarraSemana {
  etiqueta: string
  detalle: string
  valores: number[]
}

export function GraficoBarras({ barras, series, unidad, objetivo }: { barras: BarraSemana[]; series: { nombre: string; color: string }[]; unidad: string; objetivo?: number }) {
  const [ref, ancho] = useAncho<HTMLDivElement>()
  const [activo, setActivo] = useState<number | null>(null)
  const alto = 180
  const m = { izq: 38, der: 6, arr: 50, aba: 22 }
  if (!barras.length) return null
  const total = (b: BarraSemana) => b.valores.reduce((s, v) => s + v, 0)
  const ticks = marcas(0, Math.max(objetivo ?? 0, ...barras.map(total), 1), 3)
  const yMax = ticks[ticks.length - 1]
  const hueco = (ancho - m.izq - m.der) / barras.length
  const anchoBarra = Math.min(28, Math.max(6, hueco * 0.62))
  const sy = (v: number) => m.arr + (1 - v / yMax) * (alto - m.arr - m.aba)
  const cx = (i: number) => m.izq + hueco * (i + 0.5)
  const elegir = (e: EventoPuntero<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const i = Math.floor((e.clientX - r.left - m.izq) / hueco)
    setActivo(Math.min(barras.length - 1, Math.max(0, i)))
  }
  const a = activo !== null ? barras[activo] : null
  const cadaN = Math.ceil(barras.length / 5)

  return (
    <div>
      <div ref={ref} className="relative">
        {a && activo !== null && (
          <Globo x={cx(activo)} ancho={ancho}>
            <p className="font-semibold">{a.detalle}</p>
            {series.map((s, i) => (
              <p key={s.nombre} className="cifras flex justify-between gap-2">
                <span>{s.nombre}</span>
                <span>{formatearNumero(a.valores[i])}</span>
              </p>
            ))}
            {series.length > 1 && (
              <p className="cifras flex justify-between gap-2 font-semibold">
                <span>Total</span>
                <span>
                  {formatearNumero(total(a))} {unidad}
                </span>
              </p>
            )}
          </Globo>
        )}
        <svg
          width={ancho}
          height={alto}
          className="block touch-pan-y select-none"
          data-deslizable
          role="img"
          aria-label={`Barras por semana, en ${unidad}`}
          onPointerDown={elegir}
          onPointerMove={(e) => (e.pointerType !== 'mouse' || e.buttons || activo !== null) && elegir(e)}
          onPointerLeave={(e) => e.pointerType === 'mouse' && setActivo(null)}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={m.izq} x2={ancho - m.der} y1={sy(t)} y2={sy(t)} stroke="var(--graf-rejilla)" strokeWidth={1} />
              <text x={m.izq - 6} y={sy(t) + 4} textAnchor="end" fontSize={11} fill="var(--graf-texto)" className="cifras">
                {formatearNumero(t)}
              </text>
            </g>
          ))}
          {objetivo !== undefined && objetivo > 0 && <line x1={m.izq} x2={ancho - m.der} y1={sy(objetivo)} y2={sy(objetivo)} stroke="var(--graf-texto)" strokeWidth={1} strokeDasharray="2 4" />}
          {barras.map((b, i) => {
            let base = 0
            const ultimo = b.valores.reduce((u, v, j) => (v > 0 ? j : u), -1)
            return (
              <g key={i} opacity={activo === null || activo === i ? 1 : 0.45}>
                {b.valores.map((v, j) => {
                  if (v <= 0) return null
                  const y0 = sy(base)
                  base += v
                  const y1 = sy(base)
                  // 2 px de separación entre tramos apilados
                  const h = Math.max(1, y0 - y1 - (j < ultimo ? 2 : 0))
                  const x = cx(i) - anchoBarra / 2
                  const r = j === ultimo ? Math.min(4, anchoBarra / 2, h) : 0
                  const top = y0 - h - (j < ultimo ? 0 : 0)
                  const d = r
                    ? `M${x},${y0}V${top + r}Q${x},${top} ${x + r},${top}H${x + anchoBarra - r}Q${x + anchoBarra},${top} ${x + anchoBarra},${top + r}V${y0}Z`
                    : `M${x},${y0}V${top}H${x + anchoBarra}V${y0}Z`
                  return <path key={j} d={d} fill={series[j].color} />
                })}
              </g>
            )
          })}
          {barras.map((b, i) =>
            i % cadaN === (barras.length - 1) % cadaN ? (
              <text key={i} x={cx(i)} y={alto - 6} textAnchor="middle" fontSize={11} fill="var(--graf-texto)">
                {b.etiqueta}
              </text>
            ) : null,
          )}
        </svg>
      </div>
      {series.length > 1 && <Leyenda items={series.map((s) => ({ marca: <rect x="3" y="1" width="12" height="8" rx="2" fill={s.color} />, texto: s.nombre }))} />}
    </div>
  )
}

// ---------------------------------------------------------------------------- Línea simple por fechas

export interface PuntoLinea {
  fecha: string
  valor: number
  /** Texto del globo bajo la fecha (por defecto, el valor con la unidad) */
  detalle?: string
}

/**
 * Una serie por fechas: línea de 2 px con sus puntos y un toque para ver el dato. Sin leyenda: el título de
 * la tarjeta dice qué es. Para la evolución de un ejercicio o de los vatios en la bici.
 */
export function GraficoLinea({ puntos, unidad, color, etiqueta, desdeCero = false }: { puntos: PuntoLinea[]; unidad: string; color: string; etiqueta: string; desdeCero?: boolean }) {
  const [ref, ancho] = useAncho<HTMLDivElement>()
  const [activo, setActivo] = useState<number | null>(null)
  const alto = 170
  const m = { izq: 34, der: 10, arr: 46, aba: 22 }
  if (puntos.length < 2) return null

  const x0 = dia(puntos[0].fecha)
  const x1 = Math.max(dia(puntos[puntos.length - 1].fecha), x0 + 1)
  const valores = puntos.map((p) => p.valor)
  const ticks = marcas(desdeCero ? 0 : Math.min(...valores), Math.max(...valores) + 0.01)
  const yMin = ticks[0]
  const yMax = ticks[ticks.length - 1]
  const sx = (d: number) => m.izq + ((d - x0) / (x1 - x0)) * (ancho - m.izq - m.der)
  const sy = (v: number) => m.arr + (1 - (v - yMin) / (yMax - yMin || 1)) * (alto - m.arr - m.aba)
  const linea = puntos.map((p, i) => `${i ? 'L' : 'M'}${sx(dia(p.fecha)).toFixed(1)},${sy(p.valor).toFixed(1)}`).join('')

  const elegir = (e: EventoPuntero<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - r.left
    let mejor = 0
    for (let i = 1; i < puntos.length; i++) if (Math.abs(sx(dia(puntos[i].fecha)) - x) < Math.abs(sx(dia(puntos[mejor].fecha)) - x)) mejor = i
    setActivo(mejor)
  }
  const a = activo !== null ? puntos[activo] : null
  const primera = puntos[0].fecha
  const ultima = puntos[puntos.length - 1].fecha

  return (
    <div ref={ref} className="relative">
      {a && (
        <Globo x={sx(dia(a.fecha))} ancho={ancho}>
          <p className="font-semibold">{fechaCorta(a.fecha)}</p>
          <p className="cifras">{a.detalle ?? `${formatearNumero(a.valor)} ${unidad}`}</p>
        </Globo>
      )}
      <svg
        width={ancho}
        height={alto}
        className="block touch-pan-y select-none"
        data-deslizable
        role="img"
        aria-label={etiqueta}
        onPointerDown={elegir}
        onPointerMove={(e) => (e.pointerType !== 'mouse' || e.buttons || activo !== null) && elegir(e)}
        onPointerLeave={(e) => e.pointerType === 'mouse' && setActivo(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={m.izq} x2={ancho - m.der} y1={sy(t)} y2={sy(t)} stroke="var(--graf-rejilla)" strokeWidth={1} />
            <text x={m.izq - 6} y={sy(t) + 4} textAnchor="end" fontSize={11} fill="var(--graf-texto)" className="cifras">
              {formatearNumero(t)}
            </text>
          </g>
        ))}
        <text x={sx(x0)} y={alto - 6} textAnchor="start" fontSize={11} fill="var(--graf-texto)">
          {fechaCorta(primera)}
        </text>
        {sx(x1) - sx(x0) > 90 && (
          <text x={sx(x1)} y={alto - 6} textAnchor="end" fontSize={11} fill="var(--graf-texto)">
            {fechaCorta(ultima)}
          </text>
        )}
        <path d={linea} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {puntos.map((p, i) => (
          <circle key={`${p.fecha}-${i}`} cx={sx(dia(p.fecha))} cy={sy(p.valor)} r={4} fill={color} className="stroke-white dark:stroke-zinc-900" strokeWidth={2} />
        ))}
        {a && (
          <g>
            <line x1={sx(dia(a.fecha))} x2={sx(dia(a.fecha))} y1={m.arr - 4} y2={alto - m.aba} stroke="var(--graf-texto)" strokeWidth={1} />
            <circle cx={sx(dia(a.fecha))} cy={sy(a.valor)} r={6} fill={color} className="stroke-white dark:stroke-zinc-900" strokeWidth={2} />
          </g>
        )}
      </svg>
    </div>
  )
}
