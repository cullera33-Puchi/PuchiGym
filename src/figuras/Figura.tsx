import { useEffect, useRef, useState, type Ref } from 'react'
import { DIBUJO_MANCUERNA, DIBUJO_PESA, MEDIDAS, caminoSilla, geometria, interpolar, piezas, suavizar, type Pose } from './dibujo'
import { FIGURAS } from './poses'

/**
 * Figura de un ejercicio. Animada (de la postura inicial a la final y vuelta) o fija en una postura.
 * Con «reducir movimiento» del iPhone no se anima.
 */
export function Figura({
  id,
  animar = false,
  postura,
  className = '',
  etiqueta,
}: {
  id: string
  animar?: boolean
  postura?: 'a' | 'b'
  className?: string
  etiqueta?: string
}) {
  const f = FIGURAS[id]
  const [t, setT] = useState(0)
  const svg = useRef<SVGSVGElement>(null)
  const animable = animar && !!f?.b
  useEffect(() => {
    if (!animable) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    // Ciclo de 3,2 s: quieto en la inicial, pasa a la final, quieto y vuelve. A unos 30 fotogramas por segundo y
    // solo mientras se ve: fuera de la pantalla se para (v0.7.1)
    const CICLO = 3200
    let raf = 0
    let ultimo = 0
    const inicio = performance.now()
    const paso = (ahora: number) => {
      raf = requestAnimationFrame(paso)
      if (ahora - ultimo < 32) return
      ultimo = ahora
      const c = ((ahora - inicio) % CICLO) / CICLO
      const v = c < 0.15 ? 0 : c < 0.5 ? (c - 0.15) / 0.35 : c < 0.65 ? 1 : 1 - (c - 0.65) / 0.35
      setT(suavizar(v))
    }
    const arrancar = () => {
      if (!raf) raf = requestAnimationFrame(paso)
    }
    const parar = () => {
      cancelAnimationFrame(raf)
      raf = 0
    }
    arrancar()
    const el = svg.current
    const obs = el && 'IntersectionObserver' in window ? new IntersectionObserver(([e]) => (e?.isIntersecting ? arrancar() : parar())) : null
    if (el) obs?.observe(el)
    return () => {
      parar()
      obs?.disconnect()
    }
  }, [animable, id])

  if (!f) return <div className={`grid place-items-center text-xs text-zinc-400 ${className}`}>Sin figura</div>
  const pose: Pose = animable && f.b ? interpolar(f.a, f.b, t) : postura === 'b' && f.b ? f.b : postura === 'a' || !f.b ? f.a : f[f.miniatura ?? 'b'] ?? f.a
  return <Dibujo pose={pose} className={className} etiqueta={etiqueta} refSvg={svg} />
}

export function Dibujo({ pose, className = '', etiqueta, refSvg }: { pose: Pose; className?: string; etiqueta?: string; refSvg?: Ref<SVGSVGElement> }) {
  const pz = piezas(geometria(pose))
  return (
    <svg ref={refSvg} viewBox="0 0 200 200" className={`text-zinc-800 dark:text-zinc-100 ${className}`} role={etiqueta ? 'img' : undefined} aria-label={etiqueta} aria-hidden={etiqueta ? undefined : true}>
      <line x1="8" y1={MEDIDAS.suelo + 4.5} x2="192" y2={MEDIDAS.suelo + 4.5} stroke="currentColor" strokeOpacity="0.15" strokeWidth="2" strokeLinecap="round" />
      {pz.esterilla && <rect x="14" y={MEDIDAS.suelo + 0.5} width="172" height="3.5" rx="1.75" className="fill-marca-600 dark:fill-marca-500" fillOpacity="0.3" />}
      {pz.silla !== null && <path d={caminoSilla(pz.silla)} fill="none" stroke="currentColor" strokeOpacity="0.3" strokeWidth="5" strokeLinecap="round" />}
      {pz.trazos.map((tr, i) => (
        <path key={i} d={tr.d} fill="none" stroke="currentColor" strokeOpacity={tr.lejano ? 0.35 : 1} strokeWidth={tr.ancho} strokeLinecap="round" strokeLinejoin="round" />
      ))}
      <circle cx={pz.cabeza.c[0]} cy={pz.cabeza.c[1]} r={pz.cabeza.r} fill="currentColor" />
      {pz.pesa && (
        <g transform={`translate(${pz.pesa.cuerpo[0]} ${pz.pesa.cuerpo[1]}) rotate(${-pz.pesa.angulo})`} className="text-marca-600 dark:text-marca-500">
          {pz.pesa.forma === 'disco' ? (
            <>
              <circle r={DIBUJO_MANCUERNA.disco.r} fill="currentColor" />
              <circle r={DIBUJO_MANCUERNA.disco.centro} fill="#fff" fillOpacity="0.7" />
            </>
          ) : pz.pesa.forma === 'vertical' ? (
            <>
              <path d={DIBUJO_MANCUERNA.vertical.barra} stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
              <path d={DIBUJO_MANCUERNA.vertical.discos} fill="currentColor" />
            </>
          ) : (
            <>
              <path d={DIBUJO_PESA.asa} fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
              <path d={DIBUJO_PESA.cuerpo} fill="currentColor" />
            </>
          )}
        </g>
      )}
    </svg>
  )
}
