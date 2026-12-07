/**
 * Almacén de datos en el dispositivo.
 *
 * La base de datos completa vive en memoria y se guarda en IndexedDB (base "puchigym", un único
 * registro). Ojo: PuchiFin y PuchiGym comparten origen en GitHub Pages (cullera33-puchi.github.io), así que
 * los nombres de la base y de las claves de localStorage llevan siempre el prefijo de la app. Cada cambio pasa por cambiar(), que aplica una operación pura, avisa a la interfaz y
 * guarda enseguida. Nada sale del dispositivo: para llevar los datos a otro, se exporta un archivo.
 */
import { abrirBase, ejecutar, ErrorTiempo } from '../lib/idb'
import { registrar } from '../lib/registro'
import { VERSION_ESQUEMA, type BaseDatos } from '../lib/tipos'
import { migrar } from './archivo'
import { ErrorDatos, comprobarBaseDatos, datosIniciales } from './operaciones'

const BASE = 'puchigym'
const ALMACEN = 'estado'
const CLAVE = 'datos'
/** Prueba de escritura al volver a la app (v0.7.2): un número, aparte de los datos */
const LATIDO = 'latido'
/** Fuera de la app más de esto, al volver se prueba la base del iPhone */
const FUERA_PARA_PROBAR_MS = 20000

let actual: BaseDatos | null = null
const oyentes = new Set<() => void>()
let cola: Promise<void> = Promise.resolve()
/** La escritura en el disco falló: lo cambiado sigue en la app y se vuelve a intentar (v0.7.1) */
export class ErrorGuardado extends Error {}

/** Lo que se ve en la app aún no está en el disco: la última escritura falló (v0.7.1) */
let sinGuardar = false
/** Datos de una versión más nueva de la app: no se escribe nada para no perder lo que esta no conoce (v0.7.1) */
let bloqueo: string | null = null
const avisar = () => oyentes.forEach((f) => f())

// Cada apertura y cada transacción tiene un tiempo máximo (src/lib/idb.ts): si iOS deja una escritura sin
// respuesta al volver de segundo plano, la app no se queda esperando (v0.7.2)
const abrir = () => abrirBase(BASE, 1, (r) => r.result.createObjectStore(ALMACEN))
const pausa = (ms: number) => new Promise((r) => setTimeout(r, ms))
const mensaje = (e: unknown) => (e as Error)?.message ?? String(e)

async function leerUnaVez(): Promise<unknown> {
  return ejecutar(await abrir(), ALMACEN, 'readonly', (tx) => tx.objectStore(ALMACEN).get(CLAVE), { que: 'leer los datos' })
}

/** Lee los datos; si iOS no contesta o falla, lo intenta una vez más con una conexión nueva (v0.7.2) */
async function leerDisco(): Promise<unknown> {
  try {
    return await leerUnaVez()
  } catch (e) {
    registrar('aviso', `Lectura fallida, se reintenta: ${mensaje(e)}`)
    await pausa(300)
    return leerUnaVez()
  }
}

async function escribirDisco(datos: BaseDatos): Promise<void> {
  await ejecutar(
    await abrir(),
    ALMACEN,
    'readwrite',
    (tx) => {
      tx.objectStore(ALMACEN).put(datos, CLAVE)
    },
    { que: 'guardar los datos' },
  )
}

/**
 * Escribe y, si falla o iOS no contesta a tiempo, lo intenta una vez más con una conexión nueva: en iOS,
 * «Connection to Indexed Database server lost» se suele arreglar así (v0.7.1)
 */
async function escribirConReintento(datos: BaseDatos): Promise<void> {
  try {
    await escribirDisco(datos)
  } catch (e) {
    registrar('aviso', `Escritura fallida, se reintenta: ${mensaje(e)}`)
    await pausa(300)
    await escribirDisco(datos)
  }
}

/** Lo que espera a que lo que se ve esté en el disco (por ejemplo, borrar el borrador de un entreno guardado) */
const alEstarEnDisco = new Set<() => void>()
/** Reintento programado mientras haya algo sin guardar, cada vez más espaciado (v0.7.2) */
let reintento: ReturnType<typeof setTimeout> | undefined
let fallosSeguidos = 0

function programarReintento(): void {
  if (reintento !== undefined || bloqueo) return
  const espera = Math.min(120000, 15000 * 2 ** Math.min(fallosSeguidos - 1, 3))
  reintento = setTimeout(() => {
    reintento = undefined
    if (sinGuardar && actual && !bloqueo) void guardar(actual).catch(() => undefined)
  }, espera)
}

/** Ejecuta f cuando todo lo que se ve esté en el disco del iPhone (enseguida, si ya lo está) */
export function cuandoEsteEnDisco(f: () => void): void {
  if (!sinGuardar) f()
  else alEstarEnDisco.add(f)
}

function enDisco(): void {
  sinGuardar = false
  fallosSeguidos = 0
  if (reintento !== undefined) {
    clearTimeout(reintento)
    reintento = undefined
  }
  const pendientes = [...alEstarEnDisco]
  alEstarEnDisco.clear()
  for (const f of pendientes) {
    try {
      f()
    } catch (e) {
      registrar('error', `Tras guardar: ${mensaje(e)}`)
    }
  }
}

/**
 * Guarda en orden: cada escritura espera a la anterior. Un fallo no bloquea las siguientes (v0.34.0: antes,
 * la cola quedaba rechazada para siempre y nada más se guardaba hasta cerrar la app). Cada escritura lleva el
 * documento entero, así que la siguiente que salga bien deja el disco al día
 */
function guardar(datos: BaseDatos): Promise<void> {
  const esta = cola
    .catch(() => {})
    .then(() => escribirConReintento(datos))
  cola = esta.then(
    () => {
      if (actual === datos) enDisco()
    },
    (e) => {
      sinGuardar = true
      fallosSeguidos++
      registrar('error', `No se pudieron guardar los datos: ${mensaje(e)}`)
      programarReintento()
    },
  )
  return esta
}

/**
 * Prueba de escritura al volver a la app tras un rato fuera (v0.7.2), en la misma cola que los guardados: si iOS
 * deja sin respuesta la primera escritura, le pasa a esta y no al «Guardar» del usuario. Lo que tarde de más
 * queda en el registro
 */
function latido(fueraMs: number): void {
  const esta = cola
    .catch(() => {})
    .then(async () => {
      await ejecutar(
        await abrir(),
        ALMACEN,
        'readwrite',
        (tx) => {
          tx.objectStore(ALMACEN).put(Date.now(), LATIDO)
        },
        { que: 'prueba al volver a la app' },
      )
    })
  cola = esta.then(
    () => undefined,
    (e) => registrar('aviso', e instanceof ErrorTiempo ? 'Base del iPhone sin respuesta al volver a la app' : `Prueba de la base al volver fallida: ${mensaje(e)}`, { fuera_min: Math.round(fueraMs / 60000) }),
  )
}

let ocultaDesde = 0
/** Lo que quedó sin guardar se vuelve a intentar al salir de la app y al volver a ella; al volver, se prueba la base */
function reintentarAlCambiarDeVista(): void {
  if (!actual || bloqueo) return
  const oculta = typeof document !== 'undefined' && document.visibilityState === 'hidden'
  if (oculta) ocultaDesde = Date.now()
  if (sinGuardar) {
    void guardar(actual).catch(() => undefined)
  } else if (!oculta && ocultaDesde && Date.now() - ocultaDesde > FUERA_PARA_PROBAR_MS) {
    latido(Date.now() - ocultaDesde)
  }
  if (!oculta) ocultaDesde = 0
}

/**
 * Carga los datos del dispositivo. En el primer arranque crea los datos iniciales.
 * Pide al navegador que no borre el almacenamiento (en el iPhone, instalada en la pantalla de inicio).
 */
export async function iniciarAlmacen(antesDeAdaptar?: (original: unknown, esquema: number) => Promise<void>): Promise<BaseDatos> {
  const t0 = performance.now()
  const guardado = await leerDisco()
  if (guardado) {
    const esquema = (guardado as Partial<BaseDatos>).esquema ?? 1
    actual = migrar(guardado as Partial<BaseDatos>)
    if (esquema > VERSION_ESQUEMA) {
      // Pasa si se publica una versión y se vuelve atrás: esta versión enseña lo que conoce y no escribe nada
      bloqueo = 'Tus datos son de una versión más nueva de PuchiGym. Actualiza la app antes de cambiar nada.'
      registrar('aviso', `Datos del esquema ${esquema}, más nuevo que el ${VERSION_ESQUEMA}: no se guarda nada`)
    } else if (esquema < VERSION_ESQUEMA) {
      // Si el esquema era anterior, se guarda ya adaptado, con una copia previa de lo que había (v0.7.1)
      try {
        await antesDeAdaptar?.(guardado, esquema)
      } catch (e) {
        registrar('error', `Copia antes de adaptar los datos fallida: ${(e as Error)?.message ?? e}`)
      }
      await guardar(actual)
      registrar('info', `Datos adaptados al esquema ${VERSION_ESQUEMA}`)
    }
    registrar('info', 'Datos cargados del dispositivo', { sesiones: actual.sesiones.length, pesadas: actual.pesadas.length, perfil: !!actual.perfil, ms: Math.round(performance.now() - t0) })
    // Lo guardado ya pasó las comprobaciones al escribirse; si algo no cuadra, se avisa sin bloquear la app. Después
    // de enseñarla, no antes (v0.7.1)
    const cargado = actual
    setTimeout(() => {
      const problemas = comprobarBaseDatos(cargado)
      if (problemas.length) registrar('aviso', `Comprobación de los datos: ${problemas.length} problemas`, problemas.slice(0, 5))
    }, 0)
  } else {
    actual = datosIniciales()
    await guardar(actual)
    registrar('info', 'Primer arranque: datos creados en el dispositivo')
  }
  // Sin esperar la respuesta: la app se enseña ya (v0.7.1)
  void Promise.resolve()
    .then(() => navigator.storage?.persist?.())
    .then(
      (persistente) => registrar('info', `Almacenamiento persistente: ${persistente ? 'sí' : 'no'}`),
      () => undefined,
    )
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', reintentarAlCambiarDeVista)
  avisar()
  return actual
}

export function obtenerDatos(): BaseDatos {
  if (!actual) throw new Error('Almacén sin iniciar')
  return actual
}

export function suscribirDatos(f: () => void): () => void {
  oyentes.add(f)
  return () => oyentes.delete(f)
}

/**
 * Aplica una operación (función pura) y la guarda. Si la operación lanza ErrorDatos, no cambia nada
 * y el error llega a quien llama, para mostrarlo.
 */
export async function cambiar(operacion: (db: BaseDatos) => BaseDatos, descripcion?: string): Promise<void> {
  if (bloqueo) throw new ErrorDatos(bloqueo)
  const nuevo = operacion(obtenerDatos())
  actual = nuevo
  avisar()
  // Si falla, lo nuevo se queda en la app y se vuelve a intentar al salir o volver y antes de actualizar
  try {
    await guardar(nuevo)
  } catch (e) {
    throw new ErrorGuardado((e as Error)?.message ?? String(e))
  }
  if (descripcion) registrar('info', descripcion)
}

/** Sustituye todos los datos (importar un archivo o restaurar una copia). Si no se puede guardar, vuelve a lo de antes */
export async function reemplazarDatos(datos: BaseDatos): Promise<void> {
  if (bloqueo) throw new ErrorDatos(bloqueo)
  if (!datos) throw new ErrorDatos('Sin datos')
  const anterior = actual
  actual = datos
  avisar()
  try {
    await guardar(datos)
  } catch (e) {
    if (actual === datos && anterior) {
      actual = anterior
      avisar()
    }
    throw e
  }
}

/**
 * Espera a que terminen las escrituras pendientes. Si lo último quedó sin guardar, lo intenta otra vez.
 * Devuelve si todo lo que se ve está en el disco
 */
export async function esperarGuardado(): Promise<boolean> {
  await cola
  if (sinGuardar && actual && !bloqueo) await guardar(actual).catch(() => undefined)
  return !sinGuardar
}

/** Solo para pruebas: vuelve al estado sin iniciar */
export function reiniciarParaPruebas(): void {
  actual = null
  sinGuardar = false
  bloqueo = null
  oyentes.clear()
  alEstarEnDisco.clear()
  if (reintento !== undefined) clearTimeout(reintento)
  reintento = undefined
  fallosSeguidos = 0
  ocultaDesde = 0
  if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', reintentarAlCambiarDeVista)
}
