/**
 * Iconos propios de trazo fino, con el mismo aspecto que los de lucide (24 por 24, trazo redondeado):
 * pesa rusa y báscula, que lucide no tiene.
 */
import { BicepsFlexed, Dumbbell } from 'lucide-react'
import type { ComponentType, SVGProps } from 'react'
import type { Material } from '../lib/tipos'

type Props = SVGProps<SVGSVGElement> & { strokeWidth?: number }

function Base({ children, strokeWidth = 1.8, ...p }: Props & { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>
      {children}
    </svg>
  )
}

export function IconoPesa(p: Props) {
  return (
    <Base {...p}>
      <path d="M8.2 9.6C7.4 5.8 8.9 3.5 12 3.5s4.6 2.3 3.8 6.1" />
      <path d="M5.5 15c0-3.6 2.9-6.2 6.5-6.2s6.5 2.6 6.5 6.2c0 2.7-1.6 5.5-4.1 5.5H9.6c-2.5 0-4.1-2.8-4.1-5.5Z" />
    </Base>
  )
}

export function IconoBascula(p: Props) {
  return (
    <Base {...p}>
      <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
      <path d="M8 9.5a5 5 0 0 1 8 0" />
      <path d="m12 10 1.6-2" />
    </Base>
  )
}

/** Icono de las sesiones de fuerza según el material: pesa rusa, mancuerna o, sin pesa, el brazo */
export const iconoFuerza = (material: Material): ComponentType<Props> => (material === 'pesa' ? IconoPesa : material === 'mancuerna' ? Dumbbell : BicepsFlexed)
