/**
 * Todo cambio de datos pasa por una función pura de este fichero, aplicada con cambiar() o intentar().
 * Aquí van las comprobaciones (valores posibles, identificadores únicos), con sus pruebas.
 */
import { ejercicio, existeEjercicio, varianteDe } from '../lib/ejercicios'
import { NIVEL_SIGUIENTE } from '../lib/nivel'
import { pesoCercano, MANCUERNA_MAX } from '../lib/pesas'
import { normalizarEnlace, TIPOS_MUSICA, type TipoMusica } from '../lib/musica'
import { fijarDia, limpiarCambios, materialDe, sesionesQueCaben } from '../lib/plan'
import { calcularProgresion, DIAS_MOLESTIA, sumarDescansos } from '../lib/progresion'
import { programa, programaDeNivel } from '../lib/programas'
import { lunesDe, sumarDias } from '../lib/fechas'
import { AYUNO_INICIAL, diaDe, msDe } from '../lib/ayuno'
import { PREFIJO_FRESCOS, productosFrescos } from '../lib/frescos'
import { apunteDe, MOMENTOS } from '../lib/nutricion'
import { BICI_KCAL_MAX, BICI_MINUTOS, BICI_VATIOS, kcalSesionBici } from '../lib/calorias'
import { completarSesion, pasosDeSesion, pesoDelDia } from '../lib/completar'
import { problemaProducto, type DatosProducto, type ResultadoPegado } from '../lib/pegarProductos'
import {
  VERSION_ESQUEMA,
  type AjustesAyuno,
  type AjustesComida,
  type Apunte,
  type BaseDatos,
  type Esfuerzo,
  type Habitual,
  type Material,
  type Momento,
  type OrigenProducto,
  type Pesada,
  type Perfil,
  type Producto,
  type Sesion,
  type TipoDia,
} from '../lib/tipos'

export class ErrorDatos extends Error {}

export function datosIniciales(): BaseDatos {
  return { esquema: VERSION_ESQUEMA, perfil: null, sesiones: [], pesadas: [], cambios_plan: [], comida: null, productos: [], apuntes: [], habituales: [], ayuno: AYUNO_INICIAL, marcas_ayuno: [] }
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

/** Cómo se dice cada material en los avisos */
const CON_MATERIAL: Record<Material, string> = { pesa: 'con pesa rusa', mancuerna: 'con mancuerna', cuerpo: 'sin pesa' }

export function comprobarPerfil(p: Perfil): void {
  if (p.material === 'pesa' && !p.pesas.length) throw new ErrorDatos('Indica al menos una pesa')
  if ((p.material === 'mancuerna' || p.mezclar_mancuerna) && !p.mancuerna.length) throw new ErrorDatos('Indica los pesos de tu mancuerna')
  if (p.pesas.some((k) => !(k > 0 && k <= 64))) throw new ErrorDatos('Revisa los kilos de las pesas')
  if (p.mancuerna.some((k) => !(k > 0 && k <= MANCUERNA_MAX))) throw new ErrorDatos('Revisa los kilos de la mancuerna')
  if (!(p.minutos_semana >= 30 && p.minutos_semana <= 1000)) throw new ErrorDatos('Los minutos a la semana van de 30 a 1.000')
  if (TIPOS_MUSICA.some((t) => p.musica[t] !== null && normalizarEnlace(p.musica[t]!) !== p.musica[t])) throw new ErrorDatos('Revisa los enlaces de música')
  if (p.sesiones_pesas < 0 || p.sesiones_pesas > 6 || p.sesiones_bici < 0 || p.sesiones_bici > 7) throw new ErrorDatos('Revisa las sesiones por semana')
  if (p.sesiones_pesas + p.sesiones_bici > sesionesQueCaben(p)) {
    const faltan = p.sesiones_pesas + p.sesiones_bici - 7
    throw new ErrorDatos(`Con ${p.sesiones_pesas + p.sesiones_bici} sesiones a la semana, marca ${faltan === 1 ? 'un día' : `${faltan} días`} de pesa y bici o baja alguna sesión`)
  }
  const prog = programa(p.programa_id)
  if (!prog) throw new ErrorDatos('Programa desconocido')
  if (prog.material !== materialDe(p)) throw new ErrorDatos(`Ese programa es ${CON_MATERIAL[prog.material]}`)
  if (p.molestias.some((m) => !existeEjercicio(m.ejercicio) || !FECHA.test(m.hasta))) throw new ErrorDatos('Revisa los ejercicios que molestan')
  if (!(p.vatios_comodos >= 20 && p.vatios_comodos <= 600)) throw new ErrorDatos('Los vatios de referencia van de 20 a 600')
  if (p.objetivo_kg !== null && !(p.objetivo_kg >= PESO_MIN && p.objetivo_kg <= PESO_MAX)) throw new ErrorDatos('Revisa el peso objetivo')
  if (p.objetivo_fecha !== null && !FECHA.test(p.objetivo_fecha)) throw new ErrorDatos('Revisa la fecha del objetivo')
  if (p.descargas.some((l) => !FECHA.test(l))) throw new ErrorDatos('Revisa las semanas de descarga')
  if (p.ftp !== null && !(p.ftp >= FTP_MIN && p.ftp <= FTP_MAX)) throw new ErrorDatos(`El FTP va de ${FTP_MIN} a ${FTP_MAX} W`)
}

export const FTP_MIN = 30
export const FTP_MAX = 600

export function guardarPerfil(db: BaseDatos, perfil: Perfil): BaseDatos {
  const ordenar = (l: number[]) => [...new Set(l)].sort((a, b) => a - b)
  const p = { ...perfil, pesas: ordenar(perfil.pesas), mancuerna: ordenar(perfil.mancuerna) }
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
  if (prog.material === 'mancuerna' && !db.perfil?.mancuerna.length) throw new ErrorDatos('Añade tu mancuerna en Ajustes antes de empezar un programa con mancuerna')
  return actualizarPerfil(db, { programa_id: programaId, programa_desde: ahora, material: prog.material })
}

/**
 * Entrenar con pesa rusa, con mancuerna o sin pesa: pasa al programa de su nivel con ese material, desde el
 * principio. Con pesa o mancuerna hace falta indicar sus kilos (los que ya había se conservan).
 */
export function cambiarMaterial(db: BaseDatos, material: Material, ahora = new Date().toISOString(), kilos: { pesas?: number[]; mancuerna?: number[] } = {}): BaseDatos {
  const p = db.perfil
  if (!p) throw new ErrorDatos('Falta completar el primer uso')
  const pesas = kilos.pesas ?? p.pesas
  const mancuerna = kilos.mancuerna ?? p.mancuerna
  if (p.material === material && pesas.join() === p.pesas.join() && mancuerna.join() === p.mancuerna.join()) return db
  if (material === 'pesa' && !pesas.length) throw new ErrorDatos('Indica qué pesa tienes')
  if (material === 'mancuerna' && !mancuerna.length) throw new ErrorDatos('Indica los pesos de tu mancuerna')
  const prog = programaDeNivel(p.nivel, material)
  const cambia = p.material !== material ? { programa_id: prog.id, programa_desde: ahora } : {}
  return guardarPerfil(db, { ...p, material, pesas, mancuerna, kg_mancuerna: ajustarKgMancuerna(p.kg_mancuerna, mancuerna), ...cambia })
}

/** Los kilos subidos por ejercicio, llevados al peso más cercano de la mancuerna (sin mancuerna, ninguno) */
function ajustarKgMancuerna(kg: Record<string, number>, mancuerna: number[]): Record<string, number> {
  if (!mancuerna.length) return {}
  return Object.fromEntries(Object.entries(kg).map(([ej, k]) => [ej, pesoCercano(k, mancuerna)]))
}

/**
 * Lista de Spotify para un tipo de sesión: se guarda el enlace limpio. Vacío la quita. Solo se aceptan enlaces
 * de Spotify (lo que da «Compartir, Copiar enlace»)
 */
export function guardarMusica(db: BaseDatos, tipo: TipoMusica, texto: string): BaseDatos {
  const p = db.perfil
  if (!p) throw new ErrorDatos('Falta completar el primer uso')
  const enlace = texto.trim() ? normalizarEnlace(texto) : null
  if (texto.trim() && !enlace) throw new ErrorDatos('Ese enlace no es de Spotify. En Spotify, abre la lista y toca Compartir, Copiar enlace')
  return guardarPerfil(db, { ...p, musica: { ...p.musica, [tipo]: enlace } })
}

/** Pesos que admite la mancuerna regulable (también sin entrenar con ella, para la mezcla con calistenia) */
export function guardarMancuerna(db: BaseDatos, pesos: number[]): BaseDatos {
  const p = db.perfil
  if (!p) throw new ErrorDatos('Falta completar el primer uso')
  if (!pesos.length && (p.material === 'mancuerna' || p.mezclar_mancuerna)) throw new ErrorDatos('Indica los pesos de tu mancuerna')
  return guardarPerfil(db, { ...p, mancuerna: pesos, kg_mancuerna: ajustarKgMancuerna(p.kg_mancuerna, [...pesos].sort((a, b) => a - b)) })
}

/**
 * Sube el peso de la mancuerna en un ejercicio: desde ahora usa esos kilos y su progresión vuelve a empezar
 * (las repeticiones del programa con el peso nuevo)
 */
export function subirKgMancuerna(db: BaseDatos, ejercicioId: string, kg: number, ahora = new Date().toISOString()): BaseDatos {
  const p = db.perfil
  if (!p) throw new ErrorDatos('Falta completar el primer uso')
  if (!existeEjercicio(ejercicioId) || ejercicio(ejercicioId).grupo !== 'mancuerna') throw new ErrorDatos('Ese ejercicio no es con mancuerna')
  if (!p.mancuerna.includes(kg)) throw new ErrorDatos('Tu mancuerna no admite ese peso')
  return guardarPerfil(db, { ...p, kg_mancuerna: { ...p.kg_mancuerna, [ejercicioId]: kg }, progresion: { ...p.progresion, [ejercicioId]: { nivel: 0, desde: ahora } } })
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
/** Semana de descarga (v0.7.0): la de ese día, de lunes a domingo */
export function empezarDescarga(db: BaseDatos, fecha: string): BaseDatos {
  if (!FECHA.test(fecha)) throw new ErrorDatos('Fecha no válida')
  if (!db.perfil) throw new ErrorDatos('Falta completar el primer uso')
  const lunes = lunesDe(fecha)
  return actualizarPerfil(db, { descargas: [...new Set([...db.perfil.descargas, lunes])].sort() })
}

export function quitarDescarga(db: BaseDatos, fecha: string): BaseDatos {
  if (!db.perfil) throw new ErrorDatos('Falta completar el primer uso')
  const lunes = lunesDe(fecha)
  return actualizarPerfil(db, { descargas: db.perfil.descargas.filter((l) => l !== lunes) })
}

/**
 * FTP de la bici (v0.7.0), de la prueba de 20 minutos o escrito a mano. Con `ritmo`, también el ritmo cómodo de
 * las sesiones guiadas, redondeado a 5 W
 */
export function guardarFtp(db: BaseDatos, ftp: number | null, ritmo: number | null = null): BaseDatos {
  const valor = ftp === null ? null : Math.round(ftp)
  return actualizarPerfil(db, { ftp: valor, ...(ritmo !== null ? { vatios_comodos: Math.round(ritmo / 5) * 5 } : {}) })
}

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
  if (s.bici && !(s.bici.vatios_medios >= 0 && s.bici.vatios_medios <= BICI_VATIOS.max)) throw new ErrorDatos('Revisa los vatios')
  if (s.bici && s.bici.kcal_bici !== null && !(s.bici.kcal_bici >= 0 && s.bici.kcal_bici <= BICI_KCAL_MAX)) throw new ErrorDatos(`Las calorías van de 0 a ${BICI_KCAL_MAX.toLocaleString('es-ES')}`)
  const resto = db.sesiones.filter((x) => x.id !== s.id)
  return { ...db, sesiones: [...resto, s].sort((a, b) => a.inicio.localeCompare(b.inicio)) }
}

/**
 * Cambia el tiempo, los vatios y las calorías de una sesión de bici ya guardada (v0.13.0). Las calorías apuntadas
 * cuentan; sin ellas, se estiman con los vatios. Si no se cambian los minutos, se conservan los segundos
 */
export function editarBici(db: BaseDatos, id: string, c: { minutos: number; vatios: number; kcal: number | null }): BaseDatos {
  const s = db.sesiones.find((x) => x.id === id)
  if (!s || !s.bici) throw new ErrorDatos('No se encuentra la sesión de bici')
  if (!(Number.isInteger(c.minutos) && c.minutos >= BICI_MINUTOS.min && c.minutos <= BICI_MINUTOS.max)) throw new ErrorDatos(`El tiempo va de ${BICI_MINUTOS.min} a ${BICI_MINUTOS.max} minutos`)
  if (!(c.vatios >= BICI_VATIOS.min && c.vatios <= BICI_VATIOS.max)) throw new ErrorDatos(`Los vatios van de ${BICI_VATIOS.min} a ${BICI_VATIOS.max.toLocaleString('es-ES')}`)
  const kcal = c.kcal === null ? null : Math.round(c.kcal)
  const duracion = c.minutos === s.bici.minutos ? s.duracion_s : c.minutos * 60
  const vatios = Math.round(c.vatios)
  return guardarSesion(db, { ...s, duracion_s: duracion, bici: { ...s.bici, minutos: c.minutos, vatios_medios: vatios, kcal_bici: kcal }, kcal: kcalSesionBici(vatios, duracion, kcal) })
}

/**
 * Marca como completa una sesión de fuerza guardada (v0.14.0): lo que faltaba, con su objetivo y el tiempo de la
 * sesión entera. No cambia la progresión: las series añadidas van `a_mano` y no cuentan para subir
 */
export function marcarCompleta(db: BaseDatos, id: string): BaseDatos {
  const s = db.sesiones.find((x) => x.id === id)
  if (!s || s.tipo !== 'pesas') throw new ErrorDatos('No se encuentra la sesión')
  if (!db.perfil) throw new ErrorDatos('Falta el perfil')
  const pasos = pasosDeSesion(s, db.perfil)
  if (!pasos) throw new ErrorDatos('Esta sesión no se puede completar a mano')
  return guardarSesion(db, completarSesion(s, pasos, pesoDelDia(db.pesadas, s.fecha)).sesion)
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
  // Cadera y pecho (esquema 4): opcionales
  if (p.cadera != null && !(p.cadera >= 50 && p.cadera <= 250)) throw new ErrorDatos('La cadera va de 50 a 250 cm')
  if (p.pecho != null && !(p.pecho >= 50 && p.pecho <= 250)) throw new ErrorDatos('El pecho va de 50 a 250 cm')
  const resto = db.pesadas.filter((x) => x.fecha !== p.fecha && x.id !== p.id)
  const nueva: Pesada = {
    id: p.id ?? nuevoId(),
    fecha: p.fecha,
    kg: Math.round(p.kg * 10) / 10,
    cintura: p.cintura,
    ...(p.cadera != null ? { cadera: p.cadera } : {}),
    ...(p.pecho != null ? { pecho: p.pecho } : {}),
    ...(p.prueba ? { prueba: true } : {}),
  }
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
  return [db.sesiones, db.pesadas, db.apuntes, db.marcas_ayuno, db.productos, db.habituales].some((l: { prueba?: boolean }[]) => l.some((x) => x.prueba))
}

export function borrarDatosPrueba(db: BaseDatos): BaseDatos {
  const sinPrueba = <T extends { prueba?: boolean }>(l: T[]) => l.filter((x) => !x.prueba)
  return {
    ...db,
    sesiones: sinPrueba(db.sesiones),
    pesadas: sinPrueba(db.pesadas),
    apuntes: sinPrueba(db.apuntes),
    marcas_ayuno: sinPrueba(db.marcas_ayuno),
    productos: sinPrueba(db.productos),
    habituales: sinPrueba(db.habituales),
  }
}

/** Borra el historial, el peso, lo comido y los ayunos; conserva el perfil, los productos y las comidas habituales */
export function empezarDeCero(db: BaseDatos): BaseDatos {
  return { ...db, sesiones: [], pesadas: [], cambios_plan: [], apuntes: [], marcas_ayuno: [] }
}

/* ---------- Comida (v0.8.0) ---------- */

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/

export function comprobarComida(c: AjustesComida): void {
  if (c.sexo !== 'hombre' && c.sexo !== 'mujer') throw new ErrorDatos('Indica el sexo para la fórmula')
  if (!(Number.isInteger(c.nacimiento) && c.nacimiento >= 1920 && c.nacimiento <= 2015)) throw new ErrorDatos('Revisa la edad')
  if (!(c.altura_cm >= 120 && c.altura_cm <= 230)) throw new ErrorDatos('La altura va de 120 a 230 cm')
  if (!['sedentaria', 'ligera', 'moderada', 'alta'].includes(c.actividad)) throw new ErrorDatos('Elige la actividad')
  if (!(c.ritmo_kg >= 0 && c.ritmo_kg <= 1)) throw new ErrorDatos('El ritmo va de 0 a 1 kg por semana')
  if (!(c.proteina_g_kg >= 1.2 && c.proteina_g_kg <= 2.5)) throw new ErrorDatos('La proteína va de 1,2 a 2,5 g por kilo')
  if (c.kcal_manual !== null && !(c.kcal_manual >= 1000 && c.kcal_manual <= 5000)) throw new ErrorDatos('El objetivo de calorías va de 1.000 a 5.000')
  if (!Array.isArray(c.supermercados) || c.supermercados.some((x) => typeof x !== 'string')) throw new ErrorDatos('Revisa los supermercados')
  if (c.ajuste !== null && (typeof c.ajuste !== 'object' || !FECHA.test(c.ajuste.fecha) || (c.ajuste.factor !== null && !(c.ajuste.factor >= 0.75 && c.ajuste.factor <= 1.3)))) throw new ErrorDatos('Revisa el ajuste del gasto')
}

/**
 * Datos para el objetivo de calorías. La primera vez se cargan también los alimentos frescos (los que falten:
 * si se han borrado o corregido, no se tocan)
 */
export function configurarComida(db: BaseDatos, c: Omit<AjustesComida, 'creado' | 'ajuste'> & { ajuste?: AjustesComida['ajuste'] }, ahora = new Date().toISOString()): BaseDatos {
  // El ajuste con datos reales se mide contra la fórmula: si cambia lo que la forma, vuelve a empezar (v0.9.0)
  const p = db.comida
  const misma = !!p && p.sexo === c.sexo && p.nacimiento === c.nacimiento && p.altura_cm === c.altura_cm && p.actividad === c.actividad
  const ajuste = c.ajuste !== undefined ? c.ajuste : misma && p ? p.ajuste : null
  const comida: AjustesComida = { ...c, ajuste, supermercados: [...new Set(c.supermercados)], creado: db.comida?.creado ?? ahora }
  comprobarComida(comida)
  if (db.comida) return { ...db, comida }
  const hay = new Set(db.productos.map((p) => p.id))
  const frescos = productosFrescos(ahora).filter((p) => !hay.has(p.id))
  return { ...db, comida, productos: [...db.productos, ...frescos] }
}

export function actualizarComida(db: BaseDatos, cambios: Partial<AjustesComida>): BaseDatos {
  if (!db.comida) throw new ErrorDatos('Falta configurar la comida')
  const comida = { ...db.comida, ...cambios }
  comprobarComida(comida)
  return { ...db, comida }
}

export const esFresco = (p: Producto): boolean => p.id.startsWith(PREFIJO_FRESCOS)

/** Producto nuevo con los datos de un formulario o de lo pegado */
export function crearProducto(d: DatosProducto, origen: OrigenProducto, ahora: string, id = nuevoId()): Producto {
  return { ...d, id, origen, revisado: origen === 'etiqueta', favorito: false, archivado: false, actualizado: ahora }
}

/** Lo apuntado de un producto, con sus valores de ahora (lo demás no cambia) */
function recalcularApuntes(apuntes: Apunte[], productos: Producto[]): Apunte[] {
  const porId = new Map(productos.map((p) => [p.id, p]))
  return apuntes.map((a) => {
    const p = a.producto_id ? porId.get(a.producto_id) : undefined
    return p ? apunteDe(p, a.cantidad, { id: a.id, fecha: a.fecha, hora: a.hora, momento: a.momento, prueba: a.prueba }) : a
  })
}

function comprobarProducto(db: BaseDatos, p: Producto): void {
  const problema = problemaProducto(p)
  if (problema) throw new ErrorDatos(problema.charAt(0).toUpperCase() + problema.slice(1))
  const otro = p.codigo ? db.productos.find((x) => x.codigo === p.codigo && x.id !== p.id) : null
  if (otro) throw new ErrorDatos(`Ya hay un producto con ese código: ${otro.nombre}`)
}

/**
 * Guarda un producto nuevo o corregido. Con `recalcular`, lo ya apuntado de ese producto pasa a los valores
 * nuevos; sin él, el historial se queda como estaba
 */
export function guardarProducto(db: BaseDatos, p: Producto, { recalcular = false }: { recalcular?: boolean } = {}): BaseDatos {
  const limpio: Producto = { ...p, nombre: p.nombre.trim(), marca: p.marca?.trim() || null, supermercado: p.supermercado?.trim() || null, codigo: p.codigo?.trim() || null }
  comprobarProducto(db, limpio)
  const productos = db.productos.some((x) => x.id === p.id) ? db.productos.map((x) => (x.id === p.id ? limpio : x)) : [...db.productos, limpio]
  if (!recalcular) return { ...db, productos }
  const solo = productos.filter((x) => x.id === p.id)
  return { ...db, productos, apuntes: db.apuntes.map((a) => (a.producto_id === p.id ? recalcularApuntes([a], solo)[0] : a)) }
}

export function alternarFavorito(db: BaseDatos, id: string): BaseDatos {
  return { ...db, productos: db.productos.map((p) => (p.id === id ? { ...p, favorito: !p.favorito } : p)) }
}

/**
 * Quita un producto. Si hay algo apuntado con él, se archiva (sale de las listas, pero el historial lo
 * conserva). Sale también de las comidas habituales; una habitual que se queda vacía se borra
 */
export function quitarProducto(db: BaseDatos, id: string): BaseDatos {
  const usado = db.apuntes.some((a) => a.producto_id === id)
  const productos = usado ? db.productos.map((p) => (p.id === id ? { ...p, archivado: true, favorito: false } : p)) : db.productos.filter((p) => p.id !== id)
  const habituales = db.habituales.map((h) => ({ ...h, items: h.items.filter((i) => i.producto_id !== id) })).filter((h) => h.items.length)
  return { ...db, productos, habituales }
}

/**
 * Aplica lo pegado de Claude: altas y correcciones. Con `recalcular`, también lo ya apuntado de lo corregido.
 * Lo que Claude ha sacado de una foto de la etiqueta (`deEtiqueta`, v0.9.0) queda con ese origen y comprobado
 */
export function importarProductos(
  db: BaseDatos,
  r: ResultadoPegado,
  ahora: string,
  { recalcular = false, deEtiqueta = () => false }: { recalcular?: boolean; deEtiqueta?: (d: DatosProducto, id: string | null) => boolean } = {},
): BaseDatos {
  let d = db
  for (const n of r.nuevos) d = guardarProducto(d, crearProducto(n.datos, deEtiqueta(n.datos, null) ? 'etiqueta' : 'claude', ahora))
  for (const c of r.cambios) {
    const actual = d.productos.find((p) => p.id === c.producto.id)
    if (!actual) continue
    const etiqueta = deEtiqueta(c.datos, actual.id)
    d = guardarProducto(d, { ...actual, ...c.datos, origen: etiqueta ? 'etiqueta' : 'claude', revisado: etiqueta, archivado: false, actualizado: ahora }, { recalcular })
  }
  return d
}

const FECHA_HORA = (a: Pick<Apunte, 'fecha' | 'hora'>) => FECHA.test(a.fecha) && HORA.test(a.hora)

function comprobarApunte(db: BaseDatos, a: Apunte): void {
  if (!FECHA_HORA(a)) throw new ErrorDatos('Revisa el día y la hora')
  if (!MOMENTOS.includes(a.momento)) throw new ErrorDatos('Momento del día no válido')
  if (!(a.cantidad > 0 && a.cantidad <= 5000)) throw new ErrorDatos('La cantidad va de 1 a 5.000')
  if (!(a.kcal >= 0 && a.kcal <= 10000)) throw new ErrorDatos('Revisa las calorías')
  if (!a.nombre.trim()) throw new ErrorDatos('Falta el nombre')
  if (a.producto_id && !db.productos.some((p) => p.id === a.producto_id)) throw new ErrorDatos('Ese producto ya no existe')
}

/** Apunta lo comido (uno o varios a la vez) */
export function apuntar(db: BaseDatos, nuevos: Apunte[]): BaseDatos {
  for (const a of nuevos) comprobarApunte(db, a)
  const ids = new Set(nuevos.map((a) => a.id))
  return { ...db, apuntes: [...db.apuntes.filter((a) => !ids.has(a.id)), ...nuevos] }
}

/** Cambia la cantidad, la hora o el momento de algo apuntado. La cantidad recalcula sus valores */
export function cambiarApunte(db: BaseDatos, id: string, cambios: { cantidad?: number; hora?: string; momento?: Momento; fecha?: string }): BaseDatos {
  const a = db.apuntes.find((x) => x.id === id)
  if (!a) throw new ErrorDatos('Ese apunte ya no existe')
  let nuevo: Apunte = { ...a, ...cambios }
  if (cambios.cantidad !== undefined && cambios.cantidad !== a.cantidad) {
    const p = a.producto_id ? db.productos.find((x) => x.id === a.producto_id) : undefined
    if (p) nuevo = apunteDe(p, cambios.cantidad, nuevo)
    else {
      // Apunte rápido: sus valores cambian en proporción
      const f = a.cantidad ? cambios.cantidad / a.cantidad : 1
      nuevo = { ...nuevo, kcal: Math.round(a.kcal * f), proteinas: Math.round(a.proteinas * f * 10) / 10, hidratos: Math.round(a.hidratos * f * 10) / 10, grasas: Math.round(a.grasas * f * 10) / 10 }
    }
    // El nombre que tenía al apuntarlo se conserva
    nuevo = { ...nuevo, nombre: a.nombre }
  }
  comprobarApunte(db, nuevo)
  return { ...db, apuntes: db.apuntes.map((x) => (x.id === id ? nuevo : x)) }
}

export function borrarApuntes(db: BaseDatos, ids: string[]): BaseDatos {
  const quitar = new Set(ids)
  return { ...db, apuntes: db.apuntes.filter((a) => !quitar.has(a.id)) }
}

/** Repite lo apuntado otro día en una fecha («Igual que ayer»), a las mismas horas */
export function copiarApuntes(db: BaseDatos, origen: Apunte[], fecha: string): BaseDatos {
  if (!FECHA.test(fecha)) throw new ErrorDatos('Fecha no válida')
  return apuntar(
    db,
    origen.map((a) => {
      const { prueba: _prueba, ...resto } = a
      return { ...resto, id: nuevoId(), fecha }
    }),
  )
}

export function guardarHabitual(db: BaseDatos, h: Habitual): BaseDatos {
  const nombre = h.nombre.trim()
  if (!nombre) throw new ErrorDatos('Ponle un nombre')
  if (nombre.length > 60) throw new ErrorDatos('El nombre es demasiado largo')
  if (!h.items.length) throw new ErrorDatos('Añade al menos un producto')
  if (h.momento !== null && !MOMENTOS.includes(h.momento)) throw new ErrorDatos('Momento del día no válido')
  const ids = new Set(db.productos.map((p) => p.id))
  for (const i of h.items) {
    if (!ids.has(i.producto_id)) throw new ErrorDatos('Hay un producto que ya no existe')
    if (!(i.cantidad > 0 && i.cantidad <= 5000)) throw new ErrorDatos('Las cantidades van de 1 a 5.000')
  }
  const limpio = { ...h, nombre }
  return { ...db, habituales: db.habituales.some((x) => x.id === h.id) ? db.habituales.map((x) => (x.id === h.id ? limpio : x)) : [...db.habituales, limpio] }
}

export function borrarHabitual(db: BaseDatos, id: string): BaseDatos {
  return { ...db, habituales: db.habituales.filter((h) => h.id !== id) }
}

/* ---------- Ayuno (v0.8.0) ---------- */

export function comprobarAyuno(a: AjustesAyuno): void {
  if (!(Number.isInteger(a.horas) && a.horas >= 10 && a.horas <= 23)) throw new ErrorDatos('Las horas de ayuno van de 10 a 23')
  if (a.cambio && (!FECHA.test(a.cambio.desde) || !(Number.isInteger(a.cambio.horas) && a.cambio.horas >= 10 && a.cambio.horas <= 23))) throw new ErrorDatos('Revisa el cambio de protocolo')
  if (!HORA.test(a.ventana_hasta)) throw new ErrorDatos('Revisa la hora de la última comida')
  if (!Array.isArray(a.dias) || a.dias.some((d) => !(Number.isInteger(d) && d >= 0 && d <= 6))) throw new ErrorDatos('Revisa los días')
  if (a.activo && !a.dias.length) throw new ErrorDatos('Marca al menos un día')
}

export function guardarAyuno(db: BaseDatos, a: AjustesAyuno): BaseDatos {
  const limpio = { ...a, dias: [...new Set(a.dias)].sort((x, y) => x - y) }
  comprobarAyuno(limpio)
  return { ...db, ayuno: limpio }
}

/** Una marca a mano en el futuro no tiene sentido: como mucho, 5 minutos por delante (relojes) */
function comprobarMomento(momento: string, ahora: number): number {
  const t = Date.parse(momento)
  if (!Number.isFinite(t)) throw new ErrorDatos('Revisa la hora')
  if (t > ahora + 5 * 60 * 1000) throw new ErrorDatos('Esa hora todavía no ha llegado')
  return t
}

/** Empieza o termina el ayuno a mano */
export function marcarAyuno(db: BaseDatos, tipo: 'inicio' | 'fin', momento: string, ahora = Date.now(), id = nuevoId()): BaseDatos {
  comprobarMomento(momento, ahora)
  return { ...db, marcas_ayuno: [...db.marcas_ayuno, { id, tipo, momento: new Date(Date.parse(momento)).toISOString() }] }
}

export function quitarMarcasAyuno(db: BaseDatos, ids: string[]): BaseDatos {
  const quitar = new Set(ids)
  return { ...db, marcas_ayuno: db.marcas_ayuno.filter((m) => !quitar.has(m.id)) }
}

/**
 * Corrige las horas de un ayuno: sus marcas a mano se sustituyen por un inicio y, si ha terminado, un final.
 * No puede haber una comida apuntada en medio (se cambia o se borra la comida)
 */
export function corregirAyuno(db: BaseDatos, marcasViejas: string[], inicio: string, fin: string | null, ahora = Date.now()): BaseDatos {
  const ti = comprobarMomento(inicio, ahora)
  const tf = fin === null ? ahora : comprobarMomento(fin, ahora)
  if (tf <= ti) throw new ErrorDatos('El final tiene que ser después del inicio')
  if (tf - ti > 72 * 3600 * 1000) throw new ErrorDatos('Un ayuno de más de 72 horas no se puede apuntar')
  const comida = db.apuntes.find((a) => a.rompe_ayuno && msDe(a.fecha, a.hora) > ti && msDe(a.fecha, a.hora) < tf)
  if (comida) throw new ErrorDatos(`Hay una comida apuntada el ${diaDe(msDe(comida.fecha, comida.hora)).slice(8, 10)} a las ${comida.hora}: cámbiale la hora o bórrala`)
  let d = quitarMarcasAyuno(db, marcasViejas)
  d = marcarAyuno(d, 'inicio', inicio, ahora)
  if (fin !== null) d = marcarAyuno(d, 'fin', fin, ahora)
  return d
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
  const apuntes = new Set<string>()
  for (const a of db.apuntes) {
    if (apuntes.has(a.id)) problemas.push(`Apunte repetido ${a.id}`)
    apuntes.add(a.id)
  }
  const productos = new Set<string>()
  for (const p of db.productos) {
    if (productos.has(p.id)) problemas.push(`Producto repetido ${p.id}`)
    productos.add(p.id)
  }
  return problemas
}
