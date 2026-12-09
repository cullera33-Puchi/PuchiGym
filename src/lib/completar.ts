/**
 * Marcar como completa una sesión de fuerza ya guardada (v0.14.0, petición del usuario): si la app se quedó
 * colgada o se terminó antes sin querer, lo que faltaba se apunta con su objetivo y el tiempo de la sesión
 * entera, para que cuenten las calorías. Las series añadidas llevan `a_mano`: no cuentan para subir de
 * variante, ni como marca, ni para las habilidades, porque no se midieron.
 */
import { kcalPesas, PESO_POR_DEFECTO } from './calorias'
import { aligerar } from './descarga'
import { crearPasos, segundosPaso, tipoTiempo, type Paso } from './pasos'
import { esPrueba, plantilla as buscarPlantilla, recortar, sesionPara } from './programas'
import type { Perfil, Pesada, SerieHecha, Sesion, TiemposSesion } from './tipos'

/** Los pasos de la sesión como se hicieron: con su versión corta, de descarga o suave */
export function pasosDeSesion(s: Sesion, perfil: Perfil): Paso[] | null {
  if (s.tipo !== 'pesas' || esPrueba(s.plantilla)) return null
  const p = buscarPlantilla(s.plantilla)
  if (!p) return null
  let pl = sesionPara(p, perfil)
  if (s.descarga) pl = aligerar(pl)
  if (s.corta) pl = recortar(pl)
  return crearPasos(pl, { ...perfil, suave: !!s.suave }, s.fecha)
}

/** El peso de ese día: la última pesada hasta entonces o, si no hay, la primera */
export function pesoDelDia(pesadas: Pesada[], fecha: string): number {
  let antes: Pesada | null = null
  let primera: Pesada | null = null
  for (const p of pesadas) {
    if (p.fecha <= fecha && (!antes || p.fecha > antes.fecha)) antes = p
    if (!primera || p.fecha < primera.fecha) primera = p
  }
  return (antes ?? primera)?.kg ?? PESO_POR_DEFECTO
}

export interface SesionCompletada {
  sesion: Sesion
  /** Series que se añaden con su objetivo */
  anadidas: number
}

/**
 * La sesión entera: las series hechas se quedan como están y, en su sitio, las que faltaban con su objetivo.
 * El tiempo de cada tipo de bloque es el de la sesión entera, o el hecho si fue más
 */
export function completarSesion(s: Sesion, pasos: Paso[], pesoKg: number): SesionCompletada {
  const hechas = new Map<string, SerieHecha[]>()
  for (const x of s.series) hechas.set(x.ejercicio, [...(hechas.get(x.ejercicio) ?? []), x])
  const series: SerieHecha[] = []
  let anadidas = 0
  for (const p of pasos) {
    if (p.tipo !== 'trabajo' || !p.registrar) continue
    const cola = hechas.get(p.ejercicio)
    if (cola?.length) {
      series.push(cola.shift()!)
      continue
    }
    const porTiempo = p.modo === 'segundos' || p.modo === 'cronometro'
    series.push({ ejercicio: p.ejercicio, variante: p.variante, kg: p.kg, reps: porTiempo ? null : p.objetivo, segundos: porTiempo ? p.objetivo : null, objetivo: p.objetivo, a_mano: true })
    anadidas++
  }
  // Las hechas que ya no están en la sesión (otra variante o un ejercicio cambiado) se conservan al final
  for (const cola of hechas.values()) series.push(...cola)
  const entera: TiemposSesion = { fuerza: 0, circuito: 0, suave: 0 }
  for (const p of pasos) entera[tipoTiempo(p.bloqueTipo)] += segundosPaso(p)
  const t = s.tiempos ?? { fuerza: 0, circuito: 0, suave: 0 }
  const tiempos: TiemposSesion = { fuerza: Math.max(t.fuerza, entera.fuerza), circuito: Math.max(t.circuito, entera.circuito), suave: Math.max(t.suave, entera.suave) }
  const total = Math.round(tiempos.fuerza + tiempos.circuito + tiempos.suave)
  return { sesion: { ...s, series, tiempos, duracion_s: Math.max(s.duracion_s, total), kcal: kcalPesas(tiempos, pesoKg), incompleta: false }, anadidas }
}

/** Si tiene sentido marcarla como completa: le faltan series o tiempo */
export function sePuedeCompletar(s: Sesion, pasos: Paso[] | null, pesoKg: number): SesionCompletada | null {
  if (!pasos) return null
  const c = completarSesion(s, pasos, pesoKg)
  return c.anadidas > 0 || s.incompleta || c.sesion.duracion_s > s.duracion_s + 60 ? c : null
}
