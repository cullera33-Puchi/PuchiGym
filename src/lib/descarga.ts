/**
 * Semana de descarga (v0.7.0): cada 4 a 6 semanas seguidas de fuerza, o antes si se acumulan sesiones duras, una
 * semana con menos series y el mismo peso para recuperar y seguir progresando. Hoy la propone; empieza cuando el
 * usuario la acepta (o la marca en Ajustes, Tu semana) y dura de lunes a domingo. Las sesiones de esa semana cuentan
 * como sesiones del programa, pero no para subir en los ejercicios. La bici no cambia.
 */
import { lunesDe, sumarDias } from './fechas'
import { PLANTILLA_MOVILIDAD } from './plan'
import { esPrueba, type Bloque, type Plantilla } from './programas'
import type { BaseDatos, Perfil, Sesion } from './tipos'

/** Semanas seguidas de fuerza a partir de las que se propone siempre */
export const SEMANAS_DESCARGA = 6
/** Días hacia atrás en los que se miran las sesiones duras */
const DIAS_DURAS = 14
/** Parte de las series que se hace en la descarga */
export const PARTE_DESCARGA = 0.6

const CLAVE_APLAZADA = 'puchigym-descarga-aplazada'

/** Sesión de fuerza del plan: sin pruebas de nivel, movilidad ni datos de prueba (v0.7.1) */
const esFuerza = (s: Sesion) => s.tipo === 'pesas' && !s.prueba && s.plantilla !== PLANTILLA_MOVILIDAD && !esPrueba(s.plantilla)

export function enDescarga(perfil: Pick<Perfil, 'descargas'> | null | undefined, fecha: string): boolean {
  return !!perfil?.descargas?.includes(lunesDe(fecha))
}

export interface EstadoDescarga {
  toca: boolean
  /** Semanas seguidas con fuerza, sin contar la actual, desde la última descarga o la última semana sin fuerza */
  semanas: number
  /** Sesiones de fuerza marcadas duras en los últimos 14 días */
  duras: number
  motivo: string | null
}

/**
 * Toca descarga con 6 semanas seguidas de fuerza, con 4 y al menos 2 sesiones duras en dos semanas, o con 3 y al
 * menos 3 duras. Una semana sin fuerza ya es un descanso: la cuenta vuelve a empezar
 */
export function estadoDescarga(db: BaseDatos, hoy: string): EstadoDescarga {
  const p = db.perfil
  const lunes = lunesDe(hoy)
  const ultima = p?.descargas.filter((l) => l < lunes).at(-1) ?? null
  const fuerza = db.sesiones.filter(esFuerza)
  let semanas = 0
  for (let l = sumarDias(lunes, -7); !ultima || l > ultima; l = sumarDias(l, -7)) {
    const domingo = sumarDias(l, 6)
    if (!fuerza.some((s) => s.fecha >= l && s.fecha <= domingo)) break
    semanas++
    if (semanas > 52) break
  }
  const desde = sumarDias(hoy, -(DIAS_DURAS - 1))
  const duras = fuerza.filter((s) => s.esfuerzo === 'duro' && !s.suave && !s.descarga && s.fecha >= desde && s.fecha <= hoy).length
  const toca = !!p && p.sesiones_pesas > 0 && !enDescarga(p, hoy) && (semanas >= SEMANAS_DESCARGA || (semanas >= 4 && duras >= 2) || (semanas >= 3 && duras >= 3))
  const motivo = !toca
    ? null
    : semanas >= SEMANAS_DESCARGA && duras < 2
      ? `Llevas ${semanas} semanas seguidas entrenando la fuerza.`
      : `Llevas ${semanas} semanas seguidas entrenando la fuerza y ${duras} sesiones duras en las dos últimas.`
  return { toca, semanas, duras, motivo }
}

const parte = (n: number) => Math.max(1, Math.round(n * PARTE_DESCARGA))

/** La sesión en semana de descarga: el 60 % de las series, vueltas y minutos, con el mismo calentamiento y estiramientos */
export function aligerar(p: Plantilla): Plantilla {
  return {
    ...p,
    bloques: p.bloques.map((b): Bloque => {
      if (b.tipo === 'series') return { ...b, items: b.items.map((it) => ({ ...it, series: parte(it.series ?? 1) })) }
      if (b.tipo === 'circuito') return { ...b, vueltas: parte(b.vueltas) }
      if (b.tipo === 'emom') {
        const minutos = parte(b.minutos)
        return { ...b, minutos, titulo: b.titulo.replace(/\d+ minutos/, `${minutos} minutos`) }
      }
      return b
    }),
  }
}

/** «Ahora no»: la propuesta no vuelve a salir hasta dentro de una semana */
export function aplazarDescarga(hoy: string): void {
  try {
    localStorage.setItem(CLAVE_APLAZADA, sumarDias(hoy, 7))
  } catch {
    // Sin almacenamiento, el aviso vuelve a salir: no pasa nada
  }
}

export function descargaAplazada(hoy: string): boolean {
  try {
    const hasta = localStorage.getItem(CLAVE_APLAZADA)
    return !!hasta && hoy < hasta
  } catch {
    return false
  }
}
