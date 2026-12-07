/**
 * Registro de errores y eventos de la app, guardado en el dispositivo (localStorage, 400 entradas), para
 * copiarlo y pegarlo en el chat al depurar (Ajustes, Registro e incidencias).
 *
 * Nunca lleva datos personales: ni pesos, ni medidas, ni notas. Solo recuentos, identificadores internos y
 * mensajes técnicos. Toda operación relevante (sesión guardada, copia, restauración, exportación) se anota.
 */
import { APP_VERSION } from './version'

export type Nivel = 'info' | 'aviso' | 'error'

export interface Entrada {
  t: string
  l: Nivel
  m: string
  x?: string
  /** Veces seguidas que se ha repetido la misma entrada */
  n?: number
}

const AGRUPAR_MS = 10 * 60 * 1000
export const CLAVE_REGISTRO = 'puchigym-registro'
export const MAX_ENTRADAS = 400

let entradas: Entrada[] = leer()
const oyentes = new Set<() => void>()

function leer(): Entrada[] {
  try {
    const v = JSON.parse(localStorage.getItem(CLAVE_REGISTRO) ?? '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

function guardar() {
  try {
    if (entradas.length) localStorage.setItem(CLAVE_REGISTRO, JSON.stringify(entradas))
    else localStorage.removeItem(CLAVE_REGISTRO)
  } catch {
    // Sin almacenamiento: el registro vive solo en memoria
  }
  oyentes.forEach((f) => f())
}

export function registrar(nivel: Nivel, mensaje: string, extra?: unknown): void {
  const e: Entrada = { t: new Date().toISOString(), l: nivel, m: String(mensaje) }
  if (extra !== undefined) {
    try {
      e.x = typeof extra === 'string' ? extra : JSON.stringify(extra)
    } catch {
      e.x = String(extra)
    }
  }
  const ultima = entradas[entradas.length - 1]
  if (ultima && ultima.l === e.l && ultima.m === e.m && ultima.x === e.x && Date.parse(e.t) - Date.parse(ultima.t) < AGRUPAR_MS) {
    entradas = [...entradas.slice(0, -1), { ...ultima, t: e.t, n: (ultima.n ?? 1) + 1 }]
  } else entradas = [...entradas, e].slice(-MAX_ENTRADAS)
  guardar()
}

export function entradasRegistro(): readonly Entrada[] {
  return entradas
}

export function borrarRegistro(): Entrada[] {
  const antes = entradas
  entradas = []
  guardar()
  return antes
}

/** Vuelve a poner lo borrado («Deshacer»), con lo que se haya anotado después */
export function restaurarRegistro(antes: Entrada[]): void {
  entradas = [...antes, ...entradas].slice(-MAX_ENTRADAS)
  guardar()
}

export function suscribirRegistro(f: () => void): () => void {
  oyentes.add(f)
  return () => oyentes.delete(f)
}

function modo(): string {
  try {
    const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true || matchMedia('(display-mode: standalone)').matches
    return standalone ? 'instalada' : 'navegador'
  } catch {
    return '?'
  }
}

/** Texto para pegar en el chat: la incidencia contada por el usuario (si la hay), cabecera con versión y dispositivo, y una línea por entrada */
export function textoRegistro(resumenDatos?: string, incidencia?: string): string {
  const cabecera = [`PuchiGym v${APP_VERSION}`, modo(), navigator.userAgent, `${window.innerWidth}x${window.innerHeight}@${window.devicePixelRatio}`, new Date().toString(), resumenDatos].filter(Boolean).join(' | ')
  const lineas = entradas.map((e) => `${e.t.replace('T', ' ').slice(5, 19)} [${e.l}] ${e.m}${e.n ? ` (x${e.n})` : ''}${e.x ? ` | ${e.x}` : ''}`)
  const texto = incidencia?.trim() ? `Incidencia: ${incidencia.trim()}\n\n` : ''
  return `${texto}${cabecera}\n${lineas.length ? lineas.join('\n') : '(sin entradas)'}`
}

let instalado = false

/** Captura errores no controlados, promesas rechazadas y console.error */
export function instalarCapturaErrores(): void {
  if (instalado) return
  instalado = true
  window.addEventListener('error', (e) => registrar('error', e.message || 'Error', `${(e.filename || '').split('/').pop()}:${e.lineno}:${e.colno}${e.error?.stack ? `\n${e.error.stack}` : ''}`))
  window.addEventListener('unhandledrejection', (e) => {
    const r = e.reason as { message?: string; stack?: string } | undefined
    registrar('error', `Promesa rechazada: ${r?.message ?? String(e.reason)}`, r?.stack)
  })
  const original = console.error.bind(console)
  console.error = (...args: unknown[]) => {
    registrar('error', args.map((a) => (a as { message?: string })?.message ?? String(a)).join(' '))
    original(...args)
  }
}
