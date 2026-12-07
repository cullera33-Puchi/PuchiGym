/**
 * Cómo se ve la pantalla del entreno y de la bici (v0.11.0). Se guarda en el iPhone, como el tema:
 *  - «A dos metros»: letras y cifras grandes y con más contraste, para el iPhone en el suelo o en el manillar.
 *  - Giro de la bici: la pantalla en horizontal, para el iPhone de lado en el manillar. Se gira la propia
 *    pantalla de la app, así que vale también con la rotación bloqueada en el iPhone.
 */
import { useSyncExternalStore } from 'react'

const CLAVE_GRANDE = 'puchigym-a-dos-metros'
const CLAVE_GIRO = 'puchigym-bici-giro'
const EVENTO = 'puchigym-pantalla'
const APAISADO = '(orientation: landscape)'

/** 0, en vertical; 90, con la parte de arriba de la app hacia la derecha del iPhone; -90, hacia la izquierda */
export type Giro = 0 | 90 | -90

function leer(clave: string): string | null {
  try {
    return localStorage.getItem(clave)
  } catch {
    return null
  }
}

function escribir(clave: string, valor: string | null): void {
  try {
    if (valor === null) localStorage.removeItem(clave)
    else localStorage.setItem(clave, valor)
  } catch {
    // sin almacenamiento: vale para esta vez
  }
  window.dispatchEvent(new Event(EVENTO))
}

export const leerADosMetros = (): boolean => leer(CLAVE_GRANDE) === '1'
export const guardarADosMetros = (v: boolean): void => escribir(CLAVE_GRANDE, v ? '1' : null)

export function leerGiro(): Giro {
  const g = leer(CLAVE_GIRO)
  return g === '90' ? 90 : g === '-90' ? -90 : 0
}
export const guardarGiro = (g: Giro): void => escribir(CLAVE_GIRO, g ? String(g) : null)

/** Lo que hace el botón de girar: horizontal, horizontal al revés y otra vez vertical */
export const siguienteGiro = (g: Giro): Giro => (g === 0 ? 90 : g === 90 ? -90 : 0)

const suscribir = (aviso: () => void) => {
  window.addEventListener(EVENTO, aviso)
  window.addEventListener('storage', aviso)
  return () => {
    window.removeEventListener(EVENTO, aviso)
    window.removeEventListener('storage', aviso)
  }
}

export const useADosMetros = (): boolean => useSyncExternalStore(suscribir, leerADosMetros)
export const useGiro = (): Giro => useSyncExternalStore(suscribir, leerGiro)

const suscribirApaisado = (aviso: () => void) => {
  const m = window.matchMedia?.(APAISADO)
  m?.addEventListener('change', aviso)
  return () => m?.removeEventListener('change', aviso)
}

/** El iPhone ya ha girado la app (con la rotación sin bloquear): se usa la pantalla horizontal sin girarla */
export const useApaisado = (): boolean => useSyncExternalStore(suscribirApaisado, () => !!window.matchMedia?.(APAISADO).matches)
