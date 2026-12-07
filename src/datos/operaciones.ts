/**
 * Todo cambio de datos pasa por una función pura de este fichero, aplicada con cambiar() o intentar().
 * Aquí van las comprobaciones (valores posibles, identificadores únicos), con sus pruebas.
 */
import { fijarDia, limpiarCambios, sesionesQueCaben } from '../lib/plan'
import { programa } from '../lib/programas'
import { VERSION_ESQUEMA, type BaseDatos, type Esfuerzo, type Pesada, type Perfil, type Sesion, type TipoDia } from '../lib/tipos'

export class ErrorDatos extends Error {}

export function datosIniciales(): BaseDatos {
  return { esquema: VERSION_ESQUEMA, perfil: null, sesiones: [], pesadas: [], cambios_plan: [] }
}

export function nuevoId(): string {
  try {
    return crypto.randomUUID()
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  }
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/
export const PESO_MIN = 30
export const PESO_MAX = 300

function comprobarPerfil(p: Perfil): void {
  if (!p.pesas.length) throw new ErrorDatos('Indica al menos una pesa')
  if (p.pesas.some((k) => !(k > 0 && k <= 64))) throw new ErrorDatos('Revisa los kilos de las pesas')
  if (p.sesiones_pesas < 0 || p.sesiones_pesas > 6 || p.sesiones_bici < 0 || p.sesiones_bici > 7) throw new ErrorDatos('Revisa las sesiones por semana')
  if (p.sesiones_pesas + p.sesiones_bici > sesionesQueCaben(p)) {
    const faltan = p.sesiones_pesas + p.sesiones_bici - 7
    throw new ErrorDatos(`Con ${p.sesiones_pesas + p.sesiones_bici} sesiones a la semana, marca ${faltan === 1 ? 'un día' : `${faltan} días`} de pesa y bici o baja alguna sesión`)
  }
  if (!programa(p.programa_id)) throw new ErrorDatos('Programa desconocido')
  if (!(p.vatios_comodos >= 20 && p.vatios_comodos <= 600)) throw new ErrorDatos('Los vatios de referencia van de 20 a 600')
  if (p.objetivo_kg !== null && !(p.objetivo_kg >= PESO_MIN && p.objetivo_kg <= PESO_MAX)) throw new ErrorDatos('Revisa el peso objetivo')
  if (p.objetivo_fecha !== null && !FECHA.test(p.objetivo_fecha)) throw new ErrorDatos('Revisa la fecha del objetivo')
}

export function guardarPerfil(db: BaseDatos, perfil: Perfil): BaseDatos {
  const p = { ...perfil, pesas: [...new Set(perfil.pesas)].sort((a, b) => a - b) }
  comprobarPerfil(p)
  return { ...db, perfil: p }
}

export function actualizarPerfil(db: BaseDatos, cambios: Partial<Perfil>): BaseDatos {
  if (!db.perfil) throw new ErrorDatos('Falta completar el primer uso')
  return guardarPerfil(db, { ...db.perfil, ...cambios })
}

/** Empieza un programa (o lo repite): lo hecho antes de este momento no cuenta para él */
export function empezarPrograma(db: BaseDatos, programaId: string, ahora = new Date().toISOString()): BaseDatos {
  return actualizarPerfil(db, { programa_id: programaId, programa_desde: ahora })
}

export function elegirVariante(db: BaseDatos, ejercicioId: string, variante: number): BaseDatos {
  if (!db.perfil) throw new ErrorDatos('Falta completar el primer uso')
  return actualizarPerfil(db, { variantes: { ...db.perfil.variantes, [ejercicioId]: variante } })
}

export function guardarSesion(db: BaseDatos, s: Sesion): BaseDatos {
  if (!FECHA.test(s.fecha)) throw new ErrorDatos('Fecha de la sesión no válida')
  if (!(s.duracion_s >= 0) || !(s.kcal >= 0)) throw new ErrorDatos('Duración o calorías no válidas')
  if (s.bici && !(s.bici.vatios_medios >= 0 && s.bici.vatios_medios <= 2000)) throw new ErrorDatos('Revisa los vatios')
  const resto = db.sesiones.filter((x) => x.id !== s.id)
  return { ...db, sesiones: [...resto, s].sort((a, b) => a.inicio.localeCompare(b.inicio)) }
}

export function borrarSesion(db: BaseDatos, id: string): BaseDatos {
  return { ...db, sesiones: db.sesiones.filter((s) => s.id !== id) }
}

export function cambiarEsfuerzo(db: BaseDatos, id: string, esfuerzo: Esfuerzo | null): BaseDatos {
  return { ...db, sesiones: db.sesiones.map((s) => (s.id === id ? { ...s, esfuerzo } : s)) }
}

/** Apunta el peso de un día. Si ya había uno ese día, lo sustituye */
export function apuntarPeso(db: BaseDatos, p: Omit<Pesada, 'id'> & { id?: string }): BaseDatos {
  if (!FECHA.test(p.fecha)) throw new ErrorDatos('Fecha no válida')
  if (!(p.kg >= PESO_MIN && p.kg <= PESO_MAX)) throw new ErrorDatos(`El peso va de ${PESO_MIN} a ${PESO_MAX} kg`)
  if (p.cintura !== null && !(p.cintura >= 40 && p.cintura <= 250)) throw new ErrorDatos('La cintura va de 40 a 250 cm')
  const resto = db.pesadas.filter((x) => x.fecha !== p.fecha && x.id !== p.id)
  const nueva: Pesada = { id: p.id ?? nuevoId(), fecha: p.fecha, kg: Math.round(p.kg * 10) / 10, cintura: p.cintura, ...(p.prueba ? { prueba: true } : {}) }
  return { ...db, pesadas: [...resto, nueva].sort((a, b) => a.fecha.localeCompare(b.fecha)) }
}

export function borrarPesada(db: BaseDatos, id: string): BaseDatos {
  return { ...db, pesadas: db.pesadas.filter((p) => p.id !== id) }
}

/** Fija el plan de un día (null lo deja automático) y de paso limpia cambios viejos */
export function fijarDiaPlan(db: BaseDatos, fecha: string, tipo: TipoDia | null, hoy: string): BaseDatos {
  if (!FECHA.test(fecha)) throw new ErrorDatos('Fecha no válida')
  return { ...db, cambios_plan: limpiarCambios(fijarDia(db.cambios_plan, fecha, tipo), hoy) }
}

export function hayDatosPrueba(db: BaseDatos): boolean {
  return db.sesiones.some((s) => s.prueba) || db.pesadas.some((p) => p.prueba)
}

export function borrarDatosPrueba(db: BaseDatos): BaseDatos {
  return { ...db, sesiones: db.sesiones.filter((s) => !s.prueba), pesadas: db.pesadas.filter((p) => !p.prueba) }
}

/** Borra el historial y el peso; conserva el perfil */
export function empezarDeCero(db: BaseDatos): BaseDatos {
  return { ...db, sesiones: [], pesadas: [], cambios_plan: [] }
}

/** Comprobaciones de integridad al cargar: devuelve los problemas encontrados */
export function comprobarBaseDatos(db: BaseDatos): string[] {
  const problemas: string[] = []
  const ids = new Set<string>()
  for (const s of db.sesiones) {
    if (ids.has(s.id)) problemas.push(`Sesión repetida ${s.id}`)
    ids.add(s.id)
    if (!FECHA.test(s.fecha)) problemas.push(`Fecha no válida en la sesión ${s.id}`)
  }
  for (const p of db.pesadas) if (!(p.kg >= PESO_MIN && p.kg <= PESO_MAX)) problemas.push(`Peso fuera de rango ${p.id}`)
  if (db.perfil && !programa(db.perfil.programa_id)) problemas.push('Programa desconocido en el perfil')
  return problemas
}
