/**
 * Archivo de datos (JSON): exportar e importar todo, para la copia fuera del iPhone o pasar a otro.
 * Importar deja el dispositivo exactamente igual que el archivo. Si cambia el modelo, migrar() adapta los
 * archivos antiguos para que se sigan pudiendo importar.
 */
import { pesoCercano } from '../lib/pesas'
import { programa, programaDeNivel } from '../lib/programas'
import { AYUNO_INICIAL } from '../lib/ayuno'
import { VERSION_ESQUEMA, type AjustesComida, type BaseDatos, type Material, type Perfil } from '../lib/tipos'
import { APP_VERSION } from '../lib/version'
import { limpiarMusica } from '../lib/musica'
import { comprobarPerfil, datosIniciales, ErrorDatos } from './operaciones'
import { validarFotos, type Foto } from '../lib/fotos'

export const FORMATO_ARCHIVO = 1

/** Minutos de actividad a la semana por defecto: los 150 que recomienda la OMS */
export const MINUTOS_SEMANA = 150

export interface ArchivoPuchiGym {
  app: 'PuchiGym'
  formato: number
  esquema: number
  version_app: string
  exportado: string
  datos: BaseDatos
  /** Fotos de progreso (v0.7.0): solo si se eligió «Incluir las fotos» al exportar */
  fotos?: Foto[]
}

export function crearArchivo(datos: BaseDatos, exportado = new Date().toISOString()): ArchivoPuchiGym {
  return { app: 'PuchiGym', formato: FORMATO_ARCHIVO, esquema: VERSION_ESQUEMA, version_app: APP_VERSION, exportado, datos }
}

export function serializar(datos: BaseDatos): string {
  return JSON.stringify(crearArchivo(datos), null, 1)
}

export class ErrorArchivo extends Error {}

export function leerArchivo(texto: string): ArchivoPuchiGym {
  let json: unknown
  try {
    json = JSON.parse(texto)
  } catch {
    throw new ErrorArchivo('El archivo no es un JSON válido')
  }
  return validarArchivo(json)
}

export function validarArchivo(json: unknown): ArchivoPuchiGym {
  const a = json as Partial<ArchivoPuchiGym> | null
  if (!a || typeof a !== 'object' || a.app !== 'PuchiGym') throw new ErrorArchivo('No es un archivo de PuchiGym')
  if (typeof a.esquema !== 'number' || a.esquema > VERSION_ESQUEMA) throw new ErrorArchivo('El archivo es de una versión más nueva de la app: actualízala antes de importarlo')
  if (!a.datos || typeof a.datos !== 'object') throw new ErrorArchivo('El archivo no tiene datos')
  // Lo que se importa se comprueba como lo que se guarda a mano: si algo no cuadra, no se importa nada (v0.7.1)
  const forma = problemaDeForma(a.datos)
  if (forma) throw new ErrorArchivo(`El archivo no se puede importar: ${forma}`)
  let datos: BaseDatos
  try {
    datos = migrar(a.datos)
    if (datos.perfil) comprobarPerfil(datos.perfil)
  } catch (e) {
    throw new ErrorArchivo(`El archivo no se puede importar: ${e instanceof ErrorDatos ? e.message.toLowerCase() : 'tiene datos que no se pueden leer'}`)
  }
  const archivo: ArchivoPuchiGym = { app: 'PuchiGym', formato: a.formato ?? FORMATO_ARCHIVO, esquema: VERSION_ESQUEMA, version_app: a.version_app ?? '?', exportado: a.exportado ?? '', datos }
  if (a.fotos === undefined) return archivo
  const fotos = validarFotos(a.fotos)
  if (!fotos) throw new ErrorArchivo('Las fotos del archivo no se pueden leer')
  return { ...archivo, fotos }
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/
const HORA = /^\d{2}:\d{2}$/
const NIVELES = ['principiante', 'intermedio', 'avanzado']
const MATERIALES = ['pesa', 'mancuerna', 'cuerpo']
const esNumero = (x: unknown) => typeof x === 'number' && Number.isFinite(x)
const esTexto = (x: unknown) => typeof x === 'string'

/** Lo mínimo que tiene que tener cada parte para que la app no falle al usarla; null si todo está bien */
export function problemaDeForma(d: Partial<BaseDatos>): string | null {
  const p = d.perfil as (Partial<Perfil> & { con_pesa?: boolean }) | null | undefined
  if (p) {
    if (typeof p !== 'object') return 'el perfil no tiene la forma esperada'
    if (!NIVELES.includes(p.nivel as string)) return 'el nivel del perfil no es válido'
    if (p.material !== undefined && !MATERIALES.includes(p.material)) return 'el material del perfil no es válido'
    if (!Array.isArray(p.pesas) || !p.pesas.every(esNumero)) return 'faltan las pesas del perfil'
    if (!Array.isArray(p.dias_pesas) || !Array.isArray(p.dias_bici)) return 'faltan los días del perfil'
    if (!esNumero(p.sesiones_pesas) || !esNumero(p.sesiones_bici) || !esNumero(p.vatios_comodos)) return 'faltan las sesiones o los vatios del perfil'
    if (!esTexto(p.programa_id) || !esTexto(p.programa_desde) || !esTexto(p.creado)) return 'falta el programa del perfil'
  }
  if (d.sesiones !== undefined) {
    if (!Array.isArray(d.sesiones)) return 'las sesiones no tienen la forma esperada'
    for (const s of d.sesiones) {
      if (!s || typeof s !== 'object' || !esTexto(s.id) || !esTexto(s.fecha) || !FECHA.test(s.fecha) || !esTexto(s.inicio) || (s.tipo !== 'pesas' && s.tipo !== 'bici') || !Array.isArray(s.series) || !esNumero(s.duracion_s) || !esNumero(s.kcal)) {
        return 'hay una sesión incompleta'
      }
    }
  }
  if (d.pesadas !== undefined) {
    if (!Array.isArray(d.pesadas)) return 'las pesadas no tienen la forma esperada'
    for (const x of d.pesadas) if (!x || typeof x !== 'object' || !esTexto(x.id) || !esTexto(x.fecha) || !FECHA.test(x.fecha) || !esNumero(x.kg)) return 'hay una pesada incompleta'
  }
  if (d.cambios_plan !== undefined && !Array.isArray(d.cambios_plan)) return 'los cambios del plan no tienen la forma esperada'
  // Comida y ayuno (esquema 5)
  const c = d.comida as Partial<AjustesComida> | null | undefined
  if (c !== undefined && c !== null && (typeof c !== 'object' || (c.sexo !== 'hombre' && c.sexo !== 'mujer') || !esNumero(c.nacimiento) || !esNumero(c.altura_cm) || !Array.isArray(c.supermercados))) {
    return 'los datos de la comida no tienen la forma esperada'
  }
  if (d.productos !== undefined) {
    if (!Array.isArray(d.productos)) return 'los productos no tienen la forma esperada'
    for (const p of d.productos) {
      if (!p || typeof p !== 'object' || !esTexto(p.id) || !esTexto(p.nombre) || (p.unidad !== 'g' && p.unidad !== 'ml') || !p.por100 || !esNumero(p.por100.kcal) || !esNumero(p.por100.proteinas)) return 'hay un producto incompleto'
    }
  }
  if (d.apuntes !== undefined) {
    if (!Array.isArray(d.apuntes)) return 'lo apuntado de la comida no tiene la forma esperada'
    for (const a of d.apuntes) {
      if (!a || typeof a !== 'object' || !esTexto(a.id) || !esTexto(a.fecha) || !FECHA.test(a.fecha) || !esTexto(a.hora) || !HORA.test(a.hora) || !esNumero(a.cantidad) || !esNumero(a.kcal) || !esTexto(a.nombre)) return 'hay un apunte de comida incompleto'
    }
  }
  if (d.habituales !== undefined) {
    if (!Array.isArray(d.habituales)) return 'las comidas habituales no tienen la forma esperada'
    for (const h of d.habituales) if (!h || typeof h !== 'object' || !esTexto(h.id) || !esTexto(h.nombre) || !Array.isArray(h.items)) return 'hay una comida habitual incompleta'
  }
  if (d.marcas_ayuno !== undefined) {
    if (!Array.isArray(d.marcas_ayuno)) return 'los ayunos no tienen la forma esperada'
    for (const m of d.marcas_ayuno) if (!m || typeof m !== 'object' || !esTexto(m.id) || (m.tipo !== 'inicio' && m.tipo !== 'fin') || !esTexto(m.momento) || !Number.isFinite(Date.parse(m.momento))) return 'hay un ayuno incompleto'
  }
  if (d.ayuno !== undefined && (!d.ayuno || typeof d.ayuno !== 'object' || !esNumero(d.ayuno.horas) || !Array.isArray(d.ayuno.dias))) return 'el ayuno no tiene la forma esperada'
  return null
}

/** Adapta datos de cualquier esquema anterior al actual y rellena lo que falte */
export function migrar(d: Partial<BaseDatos>): BaseDatos {
  const base = datosIniciales()
  // Perfil de cualquier esquema: el 1 y el 2 tenían `con_pesa` en lugar de `material`
  const leido = (d.perfil ?? null) as (Perfil & { con_pesa?: boolean }) | null
  let perfil: Perfil | null = null
  if (leido) {
    // Esquema 2: descansos, molestias y progresión por ejercicio. Esquema 3: material (antes, con o sin pesa),
    // mancuerna, kilos por ejercicio, mezcla con calistenia, minutos a la semana y música
    const { con_pesa: conPesa, ...resto } = leido
    const material: Material = resto.material ?? (conPesa === false ? 'cuerpo' : 'pesa')
    const mancuerna = Array.isArray(resto.mancuerna) ? resto.mancuerna.filter((k) => typeof k === 'number' && k > 0).sort((a, b) => a - b) : []
    const kg = Object.fromEntries(Object.entries(resto.kg_mancuerna ?? {}).filter(([, k]) => typeof k === 'number' && mancuerna.length).map(([ej, k]) => [ej, pesoCercano(k, mancuerna)]))
    perfil = resto as Perfil
    // Un programa que ya no existe, o de otro material, pasa al de su nivel
    const prog = programa(perfil.programa_id)
    if (!prog || prog.material !== material) perfil = { ...perfil, programa_id: programaDeNivel(perfil.nivel, material).id }
    perfil = {
      ...perfil,
      material,
      mancuerna,
      kg_mancuerna: kg,
      mezclar_mancuerna: resto.mezclar_mancuerna ?? false,
      minutos_semana: resto.minutos_semana ?? MINUTOS_SEMANA,
      musica: limpiarMusica(resto.musica),
      // Esquema 4: semanas de descarga y FTP de la bici
      descargas: Array.isArray(resto.descargas) ? resto.descargas.filter((l) => typeof l === 'string').sort() : [],
      ftp: typeof resto.ftp === 'number' && resto.ftp > 0 ? resto.ftp : null,
      variantes: perfil.variantes ?? {},
      descansos: perfil.descansos ?? {},
      molestias: Array.isArray(perfil.molestias) ? perfil.molestias : [],
      progresion: perfil.progresion ?? {},
      sonido: perfil.sonido ?? true,
      voz: perfil.voz ?? true,
    }
  }
  return {
    esquema: VERSION_ESQUEMA,
    perfil,
    // Esquema 8 (v0.14.0): las series apuntadas al marcar una sesión como completa llevan `a_mano`. Lo anterior no cambia
    sesiones: Array.isArray(d.sesiones) ? d.sesiones : base.sesiones,
    pesadas: Array.isArray(d.pesadas) ? d.pesadas : base.pesadas,
    cambios_plan: Array.isArray(d.cambios_plan) ? d.cambios_plan : base.cambios_plan,
    // Esquema 5 (v0.8.0): comida y ayuno. Los archivos anteriores no traen nada
    // Esquema 6 (v0.9.0): ajuste del gasto con datos reales, sin ajuste en los anteriores
    comida: d.comida ? { ...d.comida, kcal_manual: d.comida.kcal_manual ?? null, supermercados: d.comida.supermercados ?? [], ajuste: d.comida.ajuste ?? null } : null,
    productos: Array.isArray(d.productos) ? d.productos : base.productos,
    // Esquema 7 (v0.12.0): el tentempié, un momento más. Lo apuntado antes no cambia
    apuntes: Array.isArray(d.apuntes) ? d.apuntes : base.apuntes,
    habituales: Array.isArray(d.habituales) ? d.habituales : base.habituales,
    ayuno: d.ayuno ? { ...AYUNO_INICIAL, ...d.ayuno } : base.ayuno,
    marcas_ayuno: Array.isArray(d.marcas_ayuno) ? d.marcas_ayuno : base.marcas_ayuno,
  }
}

export function resumenArchivo(a: ArchivoPuchiGym): { sesiones: number; pesadas: number; apuntes: number } {
  return { sesiones: a.datos.sesiones.length, pesadas: a.datos.pesadas.length, apuntes: a.datos.apuntes.length }
}
