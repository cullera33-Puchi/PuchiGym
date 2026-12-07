/**
 * Copias de seguridad y paso de datos entre dispositivos.
 *
 * - Copia diaria automática en el dispositivo (IndexedDB "puchigym-copias"), al abrir la app.
 * - Copia manual y copias automáticas antes de restaurar, importar o borrar, y antes de adaptar los datos a
 *   una versión nueva del modelo (v0.7.1), con lo que había tal cual.
 * - Se conservan las de los 3 últimos días (hoy y los dos anteriores), de cualquier tipo, y se borran solas
 *   (decisión del usuario, v0.3.0). Siempre queda al menos la más reciente y nunca más de 10. Antes de
 *   importar no se repite la copia si la última es de hace menos de 15 minutos y tiene los mismos datos.
 * - Exportar: archivo JSON con todos los datos, para guardarlo en Archivos o iCloud Drive y cargarlo
 *   en otro dispositivo. Importar sustituye todo por el contenido del archivo, exactamente igual.
 */
import { esperarGuardado, obtenerDatos, reemplazarDatos } from '../datos/almacen'
import { crearArchivo, FORMATO_ARCHIVO, leerArchivo, resumenArchivo, serializar, validarArchivo, type ArchivoPuchiGym } from '../datos/archivo'
import { compartirArchivo, type ResultadoCompartir } from './compartir'
import { anotar } from './escriturasEnCurso'
import { reemplazarFotos, todasLasFotos } from './fotos'
import { hoyIso, sumarDias } from './fechas'
import { registrar } from './registro'
import type { BaseDatos } from './tipos'

export type TipoCopia = 'diaria' | 'manual' | 'antes de restaurar' | 'antes de importar' | 'antes de borrar' | 'antes de actualizar'

export interface MetaCopia {
  clave: string
  tipo: TipoCopia
  creada: string
  dia: string
  version: string
  sesiones: number
  pesadas: number
}

/** Días que se conservan las copias: hoy y los dos anteriores */
export const DIAS_COPIAS = 3
/** Tope por si se hacen muchas copias a mano en pocos días */
export const MAX_COPIAS = 10
/** Antes de importar o de actualizar, no se repite la copia si la última es de hace menos de esto */
const RECIENTE_MS = 15 * 60 * 1000
const BASE = 'puchigym-copias'
const CLAVE_ULTIMA_EXPORTACION = 'puchigym-ultima-exportacion'
const CLAVE_SALTAR = 'puchigym-copia-saltar'

const oyentes = new Set<() => void>()
export function suscribirCopias(f: () => void): () => void {
  oyentes.add(f)
  return () => oyentes.delete(f)
}
const avisarCambio = () => oyentes.forEach((f) => f())

/** Día local (no UTC) de una fecha y hora ISO: la copia de madrugada es del día que se ve en el iPhone */
export function diaLocal(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso.slice(0, 10) : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function metaDe(archivo: ArchivoPuchiGym, tipo: TipoCopia, creada = new Date().toISOString()): MetaCopia {
  const dia = diaLocal(creada)
  return {
    clave: tipo === 'diaria' ? `${dia}#diaria` : `${creada}#${tipo}`,
    tipo,
    creada,
    dia,
    version: archivo.version_app,
    ...resumenArchivo(archivo),
  }
}

/** Qué copias sobran: las de antes de los 3 últimos días, sean del tipo que sean. Siempre queda la más reciente */
export function copiasSobrantes(lista: MetaCopia[], hoy = hoyIso()): string[] {
  const desde = sumarDias(hoy, -(DIAS_COPIAS - 1))
  const orden = [...lista].sort((a, b) => b.creada.localeCompare(a.creada))
  const quedan = orden.filter((m) => m.dia >= desde).slice(0, MAX_COPIAS)
  if (!quedan.length && orden.length) quedan.push(orden[0])
  const guardar = new Set(quedan.map((m) => m.clave))
  return orden.filter((m) => !guardar.has(m.clave)).map((m) => m.clave)
}

/**
 * La copia más reciente es de hace menos de 15 minutos y guarda exactamente los datos de ahora: otra copia
 * no aportaría nada (v0.5.1: antes bastaba con que fuera reciente, y lo apuntado después no quedaba en ninguna)
 */
export function copiaRepetida(ultima: MetaCopia | undefined, archivo: ArchivoPuchiGym | undefined, datos: BaseDatos, ahora = Date.now()): boolean {
  if (!ultima || !archivo || ahora - Date.parse(ultima.creada) >= RECIENTE_MS) return false
  return JSON.stringify(archivo.datos) === JSON.stringify(datos)
}

// ---------------------------------------------------------------------------
// IndexedDB: 'copias' guarda el archivo completo y 'meta' un resumen para listarlas sin leerlas
// ---------------------------------------------------------------------------

function abrir(): Promise<IDBDatabase> {
  return new Promise((resolver, rechazar) => {
    const r = indexedDB.open(BASE, 1)
    r.onupgradeneeded = () => {
      r.result.createObjectStore('copias', { keyPath: 'clave' })
      r.result.createObjectStore('meta', { keyPath: 'clave' })
    }
    r.onsuccess = () => resolver(r.result)
    r.onerror = () => rechazar(r.error)
  })
}

async function transaccion<T>(modo: IDBTransactionMode, fn: (copias: IDBObjectStore, meta: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await abrir()
  return new Promise((resolver, rechazar) => {
    const tx = db.transaction(['copias', 'meta'], modo)
    const peticion = fn(tx.objectStore('copias'), tx.objectStore('meta'))
    tx.oncomplete = () => {
      db.close()
      resolver(peticion ? peticion.result : undefined)
    }
    tx.onerror = () => {
      db.close()
      rechazar(tx.error)
    }
    tx.onabort = () => {
      db.close()
      rechazar(tx.error ?? new Error('Transacción abortada'))
    }
  })
}

export async function listarCopias(): Promise<MetaCopia[]> {
  const todas = ((await transaccion('readonly', (_c, meta) => meta.getAll())) ?? []) as MetaCopia[]
  return todas.sort((a, b) => b.creada.localeCompare(a.creada))
}

export async function leerCopia(clave: string): Promise<ArchivoPuchiGym | undefined> {
  const r = (await transaccion('readonly', (copias) => copias.get(clave))) as { clave: string; archivo: ArchivoPuchiGym } | undefined
  return r?.archivo
}

export async function borrarCopia(clave: string): Promise<void> {
  await transaccion('readwrite', (copias, meta) => {
    copias.delete(clave)
    meta.delete(clave)
  })
  registrar('info', 'Copia local borrada', clave)
  avisarCambio()
}

export async function borrarTodasLasCopias(): Promise<number> {
  const lista = await listarCopias()
  await transaccion('readwrite', (copias, meta) => {
    for (const m of lista) {
      copias.delete(m.clave)
      meta.delete(m.clave)
    }
  })
  registrar('info', 'Copias locales borradas', { n: lista.length })
  avisarCambio()
  return lista.length
}

/**
 * Guarda una copia de los datos actuales en el dispositivo. Antes de importar, si la última copia es de hace
 * menos de 15 minutos y tiene los mismos datos, no se hace otra (devuelve null)
 */
export function hacerCopia(tipo: TipoCopia): Promise<MetaCopia | null> {
  return anotar(hacerCopiaYa(tipo))
}

async function hacerCopiaYa(tipo: TipoCopia): Promise<MetaCopia | null> {
  await esperarGuardado()
  if (tipo === 'antes de importar') {
    const [ultima] = await listarCopias()
    if (copiaRepetida(ultima, ultima ? await leerCopia(ultima.clave) : undefined, obtenerDatos())) {
      registrar('info', `Copia ${tipo} no repetida: la última tiene los mismos datos`)
      return null
    }
  }
  const archivo = crearArchivo(structuredClone(obtenerDatos()))
  const m = metaDe(archivo, tipo)
  await transaccion('readwrite', (copias, meta) => {
    copias.put({ clave: m.clave, archivo })
    meta.put(m)
  })
  await limpiarCopias()
  registrar('info', `Copia ${tipo} guardada en el dispositivo`, { sesiones: m.sesiones, pesadas: m.pesadas })
  avisarCambio()
  return m
}

/** Borra las copias de hace más de 3 días */
async function limpiarCopias(): Promise<number> {
  const sobran = copiasSobrantes(await listarCopias())
  if (!sobran.length) return 0
  await transaccion('readwrite', (copias, meta) => {
    for (const c of sobran) {
      copias.delete(c)
      meta.delete(c)
    }
  })
  registrar('info', 'Copias antiguas borradas', { copias: sobran.length })
  avisarCambio()
  return sobran.length
}

/** Copia diaria: una al día, al abrir la app. Si se borró a mano la de hoy, no se repite hasta mañana */
export async function copiaDiaria(): Promise<MetaCopia | null> {
  try {
    await limpiarCopias()
    if (localStorage.getItem(CLAVE_SALTAR) === hoyIso()) return null
    // El mismo día local que «saltar la de hoy» (v0.34.0: antes, el día UTC)
    const hoy = hoyIso()
    if ((await listarCopias()).some((m) => m.tipo === 'diaria' && m.dia === hoy)) return null
    return await hacerCopia('diaria')
  } catch (e) {
    registrar('error', `Copia diaria fallida: ${(e as Error).message ?? e}`)
    return null
  }
}

export function saltarCopiaDeHoy(): void {
  try {
    localStorage.setItem(CLAVE_SALTAR, hoyIso())
  } catch {
    // sin almacenamiento
  }
}

/**
 * Copia de los datos tal como estaban antes de adaptarlos a un esquema nuevo (v0.7.1). Se guarda sin migrar:
 * al restaurarla, la versión de la app que haya entonces la vuelve a adaptar
 */
export async function copiaAntesDeAdaptar(original: unknown, esquema: number): Promise<void> {
  const datos = original as Partial<BaseDatos>
  const archivo = { app: 'PuchiGym', formato: FORMATO_ARCHIVO, esquema, version_app: `esquema ${esquema}`, exportado: new Date().toISOString(), datos } as ArchivoPuchiGym
  const creada = new Date().toISOString()
  const m: MetaCopia = {
    clave: `${creada}#antes de actualizar`,
    tipo: 'antes de actualizar',
    creada,
    dia: diaLocal(creada),
    version: `anterior (esquema ${esquema})`,
    sesiones: Array.isArray(datos.sesiones) ? datos.sesiones.length : 0,
    pesadas: Array.isArray(datos.pesadas) ? datos.pesadas.length : 0,
  }
  await transaccion('readwrite', (copias, meta) => {
    copias.put({ clave: m.clave, archivo })
    meta.put(m)
  })
  registrar('info', 'Copia antes de adaptar los datos guardada', { esquema, sesiones: m.sesiones, pesadas: m.pesadas })
  avisarCambio()
}

/**
 * Sustituye todos los datos por los del archivo. Antes guarda una copia del estado actual. Si el archivo trae
 * fotos y no se pueden guardar, vuelve a dejar los datos como estaban: se importa todo o nada (v0.7.1)
 */
export function restaurar(archivo: ArchivoPuchiGym, tipo: 'antes de restaurar' | 'antes de importar'): Promise<void> {
  return anotar(
    (async () => {
      const valido = validarArchivo(archivo)
      await hacerCopia(tipo)
      const anterior = obtenerDatos()
      await reemplazarDatos(valido.datos)
      // Las fotos solo cambian si el archivo las trae (v0.7.0); las copias del iPhone no las llevan
      if (valido.fotos) {
        try {
          await reemplazarFotos(valido.fotos)
        } catch (e) {
          registrar('error', `Fotos del archivo no guardadas: ${(e as Error)?.message ?? e}`)
          await reemplazarDatos(anterior)
          throw new Error('No se han podido guardar las fotos del archivo. No se ha importado nada.')
        }
      }
      registrar('info', tipo === 'antes de importar' ? 'Archivo importado' : 'Copia restaurada', { ...resumenArchivo(valido), fotos: valido.fotos?.length ?? 0 })
    })(),
  )
}

// ---------------------------------------------------------------------------
// Exportar e importar archivo
// ---------------------------------------------------------------------------

export function nombreArchivoExportacion(fecha = hoyIso()): string {
  return `PuchiGym ${fecha}.json`
}

export async function exportarArchivo(archivo?: ArchivoPuchiGym, conFotos = false): Promise<ResultadoCompartir> {
  await esperarGuardado()
  const fotos = !archivo && conFotos ? await todasLasFotos() : []
  const texto = archivo ? JSON.stringify(archivo, null, 1) : fotos.length ? JSON.stringify({ ...crearArchivo(obtenerDatos()), fotos }, null, 1) : serializar(obtenerDatos())
  const r = await compartirArchivo(new Blob([texto], { type: 'application/json' }), nombreArchivoExportacion(), 'Datos de PuchiGym')
  if (r !== 'cancelado' && !archivo) {
    try {
      localStorage.setItem(CLAVE_ULTIMA_EXPORTACION, new Date().toISOString())
    } catch {
      // sin almacenamiento
    }
    avisarCambio()
  }
  registrar('info', `Exportación: ${r}`, archivo ? resumenArchivo(archivo) : { sesiones: obtenerDatos().sesiones.length, fotos: fotos.length })
  return r
}

export function ultimaExportacion(): string | null {
  try {
    return localStorage.getItem(CLAVE_ULTIMA_EXPORTACION)
  } catch {
    return null
  }
}

/** Días sin exportar a partir de los que Hoy recuerda guardar una copia fuera del iPhone */
export const DIAS_AVISO_EXPORTAR = 14
/** «Más tarde» aplaza el aviso estos días */
export const DIAS_POSPONER_AVISO = 3
const CLAVE_POSPUESTO = 'puchigym-aviso-exportar'

/**
 * Hay que recordar exportar: hay datos reales y no se han exportado nunca o hace DIAS_AVISO_EXPORTAR días
 * o más (contando desde el primer dato real si nunca se exportó), y el aviso no está aplazado.
 */
export function tocaAvisoExportar(primerDatoReal: string | null, ultima: string | null, pospuestoHasta: string | null, hoy: string): boolean {
  if (!primerDatoReal) return false
  if (pospuestoHasta && pospuestoHasta >= hoy) return false
  // Día local de la exportación (v0.5.1: antes, el día UTC, y una de madrugada contaba como del día anterior)
  const desde = ultima ? diaLocal(ultima) : primerDatoReal
  return sumarDias(desde, DIAS_AVISO_EXPORTAR) <= hoy
}

export function avisoExportarPospuesto(): string | null {
  try {
    return localStorage.getItem(CLAVE_POSPUESTO)
  } catch {
    return null
  }
}

export function posponerAvisoExportar(hoy = hoyIso()): void {
  try {
    localStorage.setItem(CLAVE_POSPUESTO, sumarDias(hoy, DIAS_POSPONER_AVISO))
  } catch {
    // sin almacenamiento
  }
  avisarCambio()
}

export async function leerArchivoDeUsuario(archivo: File): Promise<ArchivoPuchiGym> {
  return leerArchivo(await archivo.text())
}
