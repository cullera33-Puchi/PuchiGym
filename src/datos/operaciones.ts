/**
 * Todo cambio de datos pasa por una función pura de este fichero, aplicada con cambiar() o intentar().
 * Aquí van las comprobaciones (valores posibles, identificadores únicos), con sus pruebas.
 */
import { ejercicio, existeEjercicio, varianteDe } from '../lib/ejercicios'
import { NIVEL_SIGUIENTE } from '../lib/nivel'
import { fijarDia, limpiarCambios, materialDe, sesionesQueCaben } from '../lib/plan'
import { calcularProgresion, DIAS_MOLESTIA, sumarDescansos } from '../lib/progresion'
import { programa, programaDeNivel } from '../lib/programas'
import { sumarDias } from '../lib/fechas'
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
  if (p.con_pesa && !p.pesas.length) throw new ErrorDatos('Indica al menos una pesa')
  if (p.pesas.some((k) => !(k > 0 && k <= 64))) throw new ErrorDatos('Revisa los kilos de las pesas')
  if (p.sesiones_pesas < 0 || p.sesiones_pesas > 6 || p.sesiones_bici < 0 || p.sesiones_bici > 7) throw new ErrorDatos('Revisa las sesiones por semana')
  if (p.sesiones_pesas + p.sesiones_bici > sesionesQueCaben(p)) {
    const faltan = p.sesiones_pesas + p.sesiones_bici - 7
    throw new ErrorDatos(`Con ${p.sesiones_pesas + p.sesiones_bici} sesiones a la semana, marca ${faltan === 1 ? 'un día' : `${faltan} días`} de pesa y bici o baja alguna sesión`)
  }
  const prog = programa(p.programa_id)
  if (!prog) throw new ErrorDatos('Programa desconocido')
  if (prog.material !== materialDe(p)) throw new ErrorDatos(p.con_pesa ? 'Ese programa es sin pesa' : 'Ese programa necesita pesa rusa')
  if (p.molestias.some((m) => !existeEjercicio(m.ejercicio) || !FECHA.test(m.hasta))) throw new ErrorDatos('Revisa los ejercicios que molestan')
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

/**
 * Empieza un programa (o lo repite): lo hecho antes de este momento no cuenta para él. Un programa del otro
 * material cambia también el material (para uno con pesa, hace falta tener alguna).
 */
export function empezarPrograma(db: BaseDatos, programaId: string, ahora = new Date().toISOString()): BaseDatos {
  const prog = programa(programaId)
  if (!prog) throw new ErrorDatos('Programa desconocido')
  if (prog.material === 'pesa' && !db.perfil?.pesas.length) throw new ErrorDatos('Añade tu pesa en Ajustes antes de empezar un programa con pesa')
  return actualizarPerfil(db, { programa_id: programaId, programa_desde: ahora, con_pesa: prog.material === 'pesa' })
}

/**
 * Entrenar con pesa o sin ella: pasa al programa de su nivel con ese material, desde el principio.
 * Con pesa hace falta indicar al menos una (las que ya había se conservan).
 */
export function cambiarMaterial(db: BaseDatos, conPesa: boolean, ahora = new Date().toISOString(), pesas?: number[]): BaseDatos {
  const p = db.perfil
  if (!p) throw new ErrorDatos('Falta completar el primer uso')
  const nuevas = pesas ?? p.pesas
  if (p.con_pesa === conPesa && (!pesas || nuevas.join() === p.pesas.join())) return db
  if (conPesa && !nuevas.length) throw new ErrorDatos('Indica qué pesa tienes')
  const cambiaMaterial = p.con_pesa !== conPesa
  const prog = programaDeNivel(p.nivel, conPesa ? 'pesa' : 'cuerpo')
  return guardarPerfil(db, { ...p, con_pesa: conPesa, pesas: nuevas, ...(cambiaMaterial ? { programa_id: prog.id, programa_desde: ahora } : {}) })
}

/**
 * Sube al nivel siguiente: el programa pasa al de ese nivel con el mismo material, desde la primera sesión,
 * y la bici, a las sesiones de ese nivel. Lo ya hecho se queda en el historial.
 */
export function subirNivel(db: BaseDatos, ahora = new Date().toISOString()): BaseDatos {
  const p = db.perfil
  if (!p) throw new ErrorDatos('Falta completar el primer uso')
  const a = NIVEL_SIGUIENTE[p.nivel]
  if (!a) throw new ErrorDatos('Ya estás en el nivel más alto')
  return guardarPerfil(db, { ...p, nivel: a, programa_id: programaDeNivel(a, materialDe(p)).id, programa_desde: ahora })
}

/**
 * Cambia la variante de un ejercicio. La progresión de ese ejercicio vuelve a empezar desde ahora: las sesiones
 * de antes no cuentan (v0.5.1: antes se borraba y volvían a contar). Elegir la que ya tiene no cambia nada
 */
export function elegirVariante(db: BaseDatos, ejercicioId: string, variante: number, ahora = new Date().toISOString()): BaseDatos {
  if (!db.perfil) throw new ErrorDatos('Falta completar el primer uso')
  if (!existeEjercicio(ejercicioId)) throw new ErrorDatos('Ejercicio desconocido')
  const progresion = { ...db.perfil.progresion }
  if (varianteDe(ejercicio(ejercicioId), db.perfil.variantes) !== variante) progresion[ejercicioId] = { nivel: 0, desde: ahora }
  return actualizarPerfil(db, { variantes: { ...db.perfil.variantes, [ejercicioId]: variante }, progresion })
}

/** Marca que un ejercicio molesta: durante DIAS_MOLESTIA días se cambia por algo que no cargue la zona */
export function marcarMolestia(db: BaseDatos, ejercicioId: string, hoy: string): BaseDatos {
  if (!db.perfil) throw new ErrorDatos('Falta completar el primer uso')
  if (!existeEjercicio(ejercicioId)) throw new ErrorDatos('Ejercicio desconocido')
  const resto = db.perfil.molestias.filter((m) => m.ejercicio !== ejercicioId && m.hasta >= hoy)
  return actualizarPerfil(db, { molestias: [...resto, { ejercicio: ejercicioId, hasta: sumarDias(hoy, DIAS_MOLESTIA) }] })
}

export function quitarMolestia(db: BaseDatos, ejercicioId: string): BaseDatos {
  if (!db.perfil) throw new ErrorDatos('Falta completar el primer uso')
  return actualizarPerfil(db, { molestias: db.perfil.molestias.filter((m) => m.ejercicio !== ejercicioId) })
}

/**
 * Guarda una sesión de fuerza terminada y aprende de ella: progresión de cada ejercicio y descansos
 * ajustados durante la sesión (segundos de más o de menos tras cada ejercicio).
 */
export function terminarSesion(db: BaseDatos, s: Sesion, descansos: Record<string, number> = {}): BaseDatos {
  // Ya guardada (doble toque o reintento tras un fallo al escribir): solo se sustituye, sin volver a sumar
  // la progresión ni los descansos (v0.5.1)
  if (db.sesiones.some((x) => x.id === s.id)) return guardarSesion(db, s)
  const conSesion = guardarSesion(db, s)
  const p = conSesion.perfil
  if (!p || s.prueba) return conSesion
  const { progresion } = calcularProgresion(p, conSesion.sesiones, s)
  return { ...conSesion, perfil: { ...p, progresion, descansos: sumarDescansos(p.descansos, descansos) } }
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
