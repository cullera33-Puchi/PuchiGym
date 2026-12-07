/**
 * Acceso a IndexedDB con tiempo máximo (v0.7.2).
 *
 * En una app instalada en la pantalla de inicio del iPhone, iOS deja a veces sin respuesta la primera
 * escritura al volver de segundo plano: no llega ni el final ni el error, a veces durante media hora (WebKit,
 * fallo 315804). Lo que esperaba esa escritura se quedaba colgado: «Guardar» no hacía nada y no se podía
 * salir del final de la bici. Ahora cada apertura y cada transacción tiene un tiempo máximo: si se pasa, la
 * transacción se anula (para que no se escriba tarde encima de algo más nuevo), se cierra la conexión y quien
 * llama recibe un ErrorTiempo y decide (reintentar o seguir con los datos en la app).
 */
import { registrar } from './registro'

/** iOS no ha contestado a tiempo */
export class ErrorTiempo extends Error {}

/** Lo que tarda de más una operación para anotarla en el registro como lenta */
const LENTA_MS = 1500

let esperaPorDefecto = 4000
/** Solo para pruebas: tiempo máximo más corto */
export function fijarEsperaParaPruebas(ms: number): void {
  esperaPorDefecto = ms
}
export const esperaIdb = (): number => esperaPorDefecto

/** Abre una base. Si iOS no contesta a tiempo, rechaza; si la conexión llega después, se cierra sin usarla */
export function abrirBase(nombre: string, version: number, crear: (r: IDBOpenDBRequest) => void, espera = esperaPorDefecto): Promise<IDBDatabase> {
  return new Promise((resolver, rechazar) => {
    let fuera = false
    const r = indexedDB.open(nombre, version)
    const reloj = setTimeout(() => {
      fuera = true
      rechazar(new ErrorTiempo(`Sin respuesta al abrir ${nombre}`))
    }, espera)
    r.onupgradeneeded = () => crear(r)
    r.onsuccess = () => {
      clearTimeout(reloj)
      if (fuera) r.result.close()
      else resolver(r.result)
    }
    r.onerror = () => {
      clearTimeout(reloj)
      if (!fuera) rechazar(r.error ?? new Error(`No se pudo abrir ${nombre}`))
    }
  })
}

/**
 * Ejecuta una transacción y cierra la conexión al terminar. `fn` pone las peticiones; el resultado es el de
 * la petición que devuelva. Si no termina a tiempo, se anula, se cierra la conexión y rechaza con ErrorTiempo
 */
export function ejecutar<T>(
  db: IDBDatabase,
  tiendas: string | string[],
  modo: IDBTransactionMode,
  fn: (tx: IDBTransaction) => IDBRequest<T> | void,
  { espera = esperaPorDefecto, que = 'operación' }: { espera?: number; que?: string } = {},
): Promise<T | undefined> {
  return new Promise((resolver, rechazar) => {
    const t0 = Date.now()
    let hecho = false
    let reloj: ReturnType<typeof setTimeout> | undefined
    const acabar = (f: () => void) => {
      if (hecho) return
      hecho = true
      clearTimeout(reloj)
      try {
        db.close()
      } catch {
        // ya cerrada
      }
      const ms = Date.now() - t0
      if (ms >= LENTA_MS) registrar('aviso', 'Base del iPhone lenta', { que, ms })
      f()
    }
    let tx: IDBTransaction
    let peticion: IDBRequest<T> | void
    try {
      tx = db.transaction(tiendas, modo)
      peticion = fn(tx)
    } catch (e) {
      hecho = true
      try {
        db.close()
      } catch {
        // ya cerrada
      }
      rechazar(e)
      return
    }
    reloj = setTimeout(() => {
      // Se anula para que no se escriba más tarde, cuando iOS la suelte, encima de lo que se guarde después
      try {
        tx.abort()
      } catch {
        // ya terminada o anulada
      }
      acabar(() => rechazar(new ErrorTiempo(`Sin respuesta de iOS (${que})`)))
    }, espera)
    tx.oncomplete = () => acabar(() => resolver(peticion ? peticion.result : undefined))
    tx.onerror = () => acabar(() => rechazar(tx.error ?? new Error('Error en la base del iPhone')))
    tx.onabort = () => acabar(() => rechazar(tx.error ?? new Error('Transacción anulada')))
  })
}
