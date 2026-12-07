import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { basePrueba, perfilPrueba } from '../lib/perfilPrueba'
import { VERSION_ESQUEMA } from '../lib/tipos'
import { fijarEsperaParaPruebas } from '../lib/idb'
import { cambiar, cuandoEsteEnDisco, ErrorGuardado, esperarGuardado, iniciarAlmacen, obtenerDatos, reiniciarParaPruebas } from './almacen'
import { crearArchivo, problemaDeForma, validarArchivo, ErrorArchivo } from './archivo'
import { ErrorDatos, fijarDiaPlan } from './operaciones'

/** Escribe directamente en la base de la app, como si lo hubiera guardado otra versión */
function escribirComoOtraVersion(datos: unknown): Promise<void> {
  return new Promise((resolver, rechazar) => {
    const r = indexedDB.open('puchigym', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('estado')
    r.onsuccess = () => {
      const tx = r.result.transaction('estado', 'readwrite')
      tx.objectStore('estado').put(datos, 'datos')
      tx.oncomplete = () => {
        r.result.close()
        resolver()
      }
      tx.onerror = () => rechazar(tx.error)
    }
    r.onerror = () => rechazar(r.error)
  })
}

describe('almacén al arrancar (v0.7.1)', () => {
  beforeEach(() => reiniciarParaPruebas())

  it('antes de adaptar datos de un esquema anterior, entrega lo que había tal cual para la copia', async () => {
    const viejo = { esquema: 3, perfil: perfilPrueba(), sesiones: [], pesadas: [], cambios_plan: [] }
    await escribirComoOtraVersion(viejo)
    let copia: { original: unknown; esquema: number } | null = null
    await iniciarAlmacen(async (original, esquema) => {
      copia = { original, esquema }
    })
    expect(copia).toEqual({ original: viejo, esquema: 3 })
    expect(obtenerDatos().esquema).toBe(VERSION_ESQUEMA)
    expect(await esperarGuardado()).toBe(true)
  })

  it('con datos de una versión más nueva no escribe nada', async () => {
    await escribirComoOtraVersion({ ...basePrueba(), esquema: VERSION_ESQUEMA + 1, medidas: [1] })
    let llamada = false
    await iniciarAlmacen(async () => {
      llamada = true
    })
    expect(llamada).toBe(false)
    await expect(cambiar((d) => fijarDiaPlan(d, '2026-12-08', 'descanso', '2026-12-07'))).rejects.toThrow(ErrorDatos)
  })
})

describe('importar un archivo: forma mínima (v0.7.1)', () => {
  it('rechaza un perfil incompleto, un material desconocido o sesiones y pesadas sin lo básico', () => {
    const base = crearArchivo(basePrueba())
    expect(problemaDeForma(base.datos)).toBeNull()
    const { pesas: _p, dias_pesas: _d, ...incompleto } = perfilPrueba()
    expect(() => validarArchivo({ ...base, datos: { ...base.datos, perfil: incompleto } })).toThrow(ErrorArchivo)
    expect(() => validarArchivo({ ...base, datos: { ...base.datos, perfil: { ...perfilPrueba(), material: 'barra' } } })).toThrow(/material/)
    expect(() => validarArchivo({ ...base, datos: { ...base.datos, sesiones: [{ id: 's', fecha: '2026-12-01' }] } })).toThrow(/sesión incompleta/)
    expect(() => validarArchivo({ ...base, datos: { ...base.datos, pesadas: [{ id: 'p', fecha: '2026-12-01', kg: '80' }] } })).toThrow(/pesada incompleta/)
    // Un perfil con la forma bien pero valores que la app no admite tampoco entra
    expect(() => validarArchivo({ ...base, datos: { ...base.datos, perfil: perfilPrueba({ vatios_comodos: 5 }) } })).toThrow(/vatios/)
  })
})

describe('iOS deja la escritura sin respuesta al volver a la app (v0.7.2)', () => {
  const original = IDBDatabase.prototype.transaction
  /** Las próximas n escrituras no avisan nunca de que terminan, como en el iPhone */
  function colgarEscrituras(n: number) {
    let quedan = n
    IDBDatabase.prototype.transaction = function (this: IDBDatabase, ...args: Parameters<IDBDatabase['transaction']>) {
      const tx = original.apply(this, args)
      if (quedan > 0 && args[1] === 'readwrite') {
        quedan--
        for (const ev of ['oncomplete', 'onerror', 'onabort']) Object.defineProperty(tx, ev, { set() {}, get: () => null, configurable: true })
      }
      return tx
    } as IDBDatabase['transaction']
  }

  beforeEach(() => {
    reiniciarParaPruebas()
    fijarEsperaParaPruebas(40)
  })
  afterEach(() => {
    IDBDatabase.prototype.transaction = original
    fijarEsperaParaPruebas(4000)
    reiniciarParaPruebas()
  })

  it('guardar no se queda esperando: el cambio sigue en la app y llega al disco en el siguiente intento', async () => {
    await escribirComoOtraVersion(basePrueba())
    await iniciarAlmacen()
    colgarEscrituras(2)
    const op = (d: ReturnType<typeof obtenerDatos>) => fijarDiaPlan(d, '2026-12-08', 'descanso', '2026-12-07')
    await expect(cambiar(op)).rejects.toThrow(ErrorGuardado)
    // Lo cambiado se ve en la app
    expect(obtenerDatos().cambios_plan.length).toBe(1)
    let enDisco = false
    cuandoEsteEnDisco(() => (enDisco = true))
    expect(enDisco).toBe(false)
    // El siguiente intento (al volver a la app o al reintentar solo) lo deja en el disco
    expect(await esperarGuardado()).toBe(true)
    expect(enDisco).toBe(true)
    // Y al arrancar otra vez, está
    reiniciarParaPruebas()
    await iniciarAlmacen()
    expect(obtenerDatos().cambios_plan.length).toBe(1)
  })

  it('con todo guardado, lo que espera al disco se hace enseguida', async () => {
    await escribirComoOtraVersion(basePrueba())
    await iniciarAlmacen()
    let hecho = false
    cuandoEsteEnDisco(() => (hecho = true))
    expect(hecho).toBe(true)
  })
})
