/**
 * Logros (v0.6.0): se calculan con lo guardado, sin guardar nada aparte. Cada uno lleva el día en que se consiguió
 * o, si aún no, lo que falta. Al terminar una sesión o apuntar el peso, la app enseña los nuevos.
 */
import { guardadoConClave } from './cache'
import { sumarDias, lunesDe } from './fechas'
import { formatearKg, plural } from './formato'
import { hitosPeso } from './hitos'
import { evaluarMarcas } from './nivel'
import { mediaMovil } from './peso'
import { cuentaEnPlan, pruebaValida } from './plan'
import { programa, PRUEBAS } from './programas'
import { resumenSemana } from './semana'
import type { BaseDatos, Material, Sesion } from './tipos'

export interface Logro {
  id: string
  titulo: string
  /** Qué hay que hacer para conseguirlo */
  como: string
  /** Día en que se consiguió; null si aún no */
  fecha: string | null
}

const SESIONES = [10, 25, 50, 100, 200]
const RACHAS = [4, 12, 26]

/** Semanas desde la primera con sesiones hasta la de hoy, en orden */
function semanasDesde(db: BaseDatos, hoy: string) {
  if (!db.sesiones.length) return []
  const primera = lunesDe(db.sesiones.reduce((m, s) => (s.fecha < m ? s.fecha : m), db.sesiones[0].fecha))
  const r = []
  for (let l = primera; l <= lunesDe(hoy); l = sumarDias(l, 7)) r.push(resumenSemana(db, l))
  return r
}

/** Día de la sesión con la que la semana llegó a cumplirse (el plan o los minutos) */
function diaQueCumple(sesiones: Sesion[], cumple: (hechas: Sesion[]) => boolean): string | null {
  for (let i = 1; i <= sesiones.length; i++) if (cumple(sesiones.slice(0, i))) return sesiones[i - 1].fecha
  return null
}

const logrosGuardados = guardadoConClave<BaseDatos, Logro[]>()

/** Los logros con los datos de ahora. Guardados por datos y día: Hoy, Progreso y cada cambio piden los mismos */
export function calcularLogros(db: BaseDatos, hoy: string): Logro[] {
  return logrosGuardados(db, hoy, () => calcular(db, hoy))
}

function calcular(db: BaseDatos, hoy: string): Logro[] {
  const p = db.perfil
  const sesiones = db.sesiones.filter((s) => s.fecha <= hoy).sort((a, b) => a.inicio.localeCompare(b.inicio))
  const logros: Logro[] = []
  const nueva = (id: string, titulo: string, como: string, fecha: string | null) => logros.push({ id, titulo, como, fecha })

  nueva('primera', 'Primera sesión', 'Haz tu primera sesión', sesiones[0]?.fecha ?? null)
  for (const n of SESIONES) nueva(`sesiones-${n}`, `${n} sesiones`, `Llega a ${n} sesiones`, sesiones[n - 1]?.fecha ?? null)

  // Semanas: la primera cumplida, la primera con los minutos y las rachas de semanas cumplidas seguidas
  const semanas = semanasDesde(db, hoy)
  const objetivoPesas = p?.sesiones_pesas ?? 0
  const objetivoBici = p?.sesiones_bici ?? 0
  const cumplePlan = (h: Sesion[]) => h.length > 0 && h.filter((s) => s.tipo === 'pesas' && cuentaEnPlan(s)).length >= objetivoPesas && h.filter((s) => s.tipo === 'bici').length >= objetivoBici
  const diaCumplida = (i: number) => diaQueCumple(semanas[i].sesiones, cumplePlan)
  const primeraCumplida = semanas.findIndex((s) => s.cumplida)
  nueva('semana', 'Primera semana cumplida', 'Haz todas las sesiones de una semana', primeraCumplida >= 0 ? diaCumplida(primeraCumplida) : null)
  const minutos = p?.minutos_semana ?? 150
  const conMinutos = semanas.find((s) => s.minutos >= minutos)
  nueva('minutos', `${minutos} minutos en una semana`, `Llega a ${minutos} minutos de actividad en una semana`, conMinutos ? diaQueCumple(conMinutos.sesiones, (h) => h.reduce((t, s) => t + s.duracion_s, 0) / 60 >= minutos - 0.5) : null)
  for (const n of RACHAS) {
    let seguidas = 0
    let fecha: string | null = null
    for (let i = 0; i < semanas.length && !fecha; i++) {
      seguidas = semanas[i].cumplida ? seguidas + 1 : 0
      if (seguidas === n) fecha = diaCumplida(i)
    }
    nueva(`racha-${n}`, `${n} semanas seguidas`, `Cumple ${plural(n, 'semana', 'semanas')} seguidas`, fecha)
  }

  // Programa terminado: tantas sesiones de un programa como tiene
  const porPrograma = new Map<string, Sesion[]>()
  for (const s of sesiones) if (s.programa_id) porPrograma.set(s.programa_id, [...(porPrograma.get(s.programa_id) ?? []), s])
  const terminados = [...porPrograma.entries()]
    .map(([id, l]) => {
      const total = programa(id)?.sesiones.length
      return total && l.length >= total ? l[total - 1].fecha : null
    })
    .filter((f): f is string => !!f)
    .sort()
  nueva('programa', 'Primer programa terminado', 'Termina un programa completo', terminados[0] ?? null)

  // Marcas de nivel en una prueba de nivel
  const materialDePrueba = (id: string) => (Object.entries(PRUEBAS) as [Material, { id: string }][]).find(([, x]) => x.id === id)?.[0]
  const pruebas = sesiones.filter((s) => materialDePrueba(s.plantilla) && pruebaValida(s))
  const conMarcas = (desde: 'principiante' | 'intermedio') => pruebas.find((s) => evaluarMarcas(s.series, materialDePrueba(s.plantilla)!, desde)?.lista)?.fecha ?? null
  nueva('nivel-intermedio', 'Marcas de intermedio', 'Llega a las marcas de intermedio en la prueba de nivel', conMarcas('principiante'))
  nueva('nivel-avanzado', 'Marcas de avanzado', 'Llega a las marcas de avanzado en la prueba de nivel', conMarcas('intermedio'))

  // Bici
  const bici = sesiones.filter((s) => s.tipo === 'bici')
  nueva('bici-30', 'Media hora de bici', 'Haz 30 minutos seguidos de bici', bici.find((s) => s.duracion_s >= 30 * 60 - 30)?.fecha ?? null)
  nueva('bici-10', '10 sesiones de bici', 'Llega a 10 sesiones de bici', bici[9]?.fecha ?? null)

  // Peso: los primeros hitos y el objetivo
  const hitos = hitosPeso(db.pesadas, p?.objetivo_kg ?? null, hoy)
  if (hitos) {
    const primeroKg = [...hitos.conseguidos].find((h) => h.tipo === 'kg')
    nueva('peso-kg', '2 kg menos', 'Baja 2 kg, con la media de 7 días', primeroKg?.fecha ?? null)
    const primeroPct = [...hitos.conseguidos].find((h) => h.tipo === 'pct')
    nueva('peso-pct', '5 % de tu peso', 'Baja un 5 % de tu peso de partida', primeroPct?.fecha ?? null)
  }
  if (p?.objetivo_kg && hitos) {
    const llegado = mediaMovil(db.pesadas).find((m) => m.fecha <= hoy && m.media <= p.objetivo_kg! + 1e-9)
    nueva('objetivo', 'Peso objetivo', `Llega a ${formatearKg(p.objetivo_kg)}, con la media de 7 días`, llegado?.fecha ?? null)
  }
  return logros
}

/** Logros que se consiguen con un cambio (una sesión o una pesada nuevas) */
export function logrosNuevos(antes: BaseDatos, despues: BaseDatos, hoy: string): Logro[] {
  const ya = new Set(calcularLogros(antes, hoy).filter((l) => l.fecha).map((l) => l.id))
  return calcularLogros(despues, hoy).filter((l) => l.fecha && !ya.has(l.id))
}

/** Qué celebrar al apuntar una pesada: llegar al objetivo, un hito nuevo o un logro; null si nada */
export function novedadPeso(antes: BaseDatos, despues: BaseDatos, hoy: string): string | null {
  const nuevos = logrosNuevos(antes, despues, hoy)
  if (nuevos.some((l) => l.id === 'objetivo')) return 'Has llegado a tu peso objetivo'
  const conseguidos = (db: BaseDatos) => hitosPeso(db.pesadas, db.perfil?.objetivo_kg ?? null, hoy)?.conseguidos ?? []
  const ahora = conseguidos(despues)
  if (ahora.length > conseguidos(antes).length) return `Hito conseguido: ${ahora[ahora.length - 1].texto}`
  return nuevos[0] ? `Logro: ${nuevos[0].titulo.toLowerCase()}` : null
}
