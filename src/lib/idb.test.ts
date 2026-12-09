import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { abrirBase, ejecutar, ErrorTiempo } from './idb'
import { esParada, esParadaVigia, nombrePantalla, PARADA_MS } from './vigilancia'

const original = IDBDatabase.prototype.transaction
/** Simula el fallo de iOS: las próximas n escrituras no avisan nunca de que terminan */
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

const abrir = () => abrirBase('prueba-idb', 1, (r) => r.result.createObjectStore('t'))

describe('base del iPhone con tiempo máximo (v0.7.2)', () => {
  afterEach(() => {
    IDBDatabase.prototype.transaction = original
  })

  it('una transacción que termina devuelve su resultado', async () => {
    await ejecutar(await abrir(), 't', 'readwrite', (tx) => {
      tx.objectStore('t').put(7, 'k')
    })
    expect(await ejecutar(await abrir(), 't', 'readonly', (tx) => tx.objectStore('t').get('k'))).toBe(7)
  })

  it('si iOS no contesta, rechaza con ErrorTiempo en lugar de quedarse esperando', async () => {
    colgarEscrituras(1)
    const t0 = Date.now()
    await expect(
      ejecutar(
        await abrir(),
        't',
        'readwrite',
        (tx) => {
          tx.objectStore('t').put(8, 'k')
        },
        { espera: 60 },
      ),
    ).rejects.toThrow(ErrorTiempo)
    expect(Date.now() - t0).toBeLessThan(1000)
    // La siguiente, ya sin el fallo, funciona
    await ejecutar(await abrir(), 't', 'readwrite', (tx) => {
      tx.objectStore('t').put(9, 'k')
    })
    expect(await ejecutar(await abrir(), 't', 'readonly', (tx) => tx.objectStore('t').get('k'))).toBe(9)
  })
})

describe('vigilancia de bloqueos (v0.7.2)', () => {
  it('nombra la pantalla por la primera parte de la ruta', () => {
    expect(nombrePantalla('/')).toBe('hoy')
    expect(nombrePantalla('/bici/bici-continua-20')).toBe('bici')
    expect(nombrePantalla('/ajustes/datos')).toBe('ajustes')
  })

  it('solo anota retrasos largos con la app a la vista todo el rato', () => {
    expect(esParada(PARADA_MS, true)).toBe(true)
    expect(esParada(PARADA_MS - 1, true)).toBe(false)
    expect(esParada(60000, false)).toBe(false)
  })

  it('el vigía en otro hilo solo avisa de paradas largas (v0.14.0)', () => {
    expect(esParadaVigia(PARADA_MS)).toBe(true)
    expect(esParadaVigia(PARADA_MS - 1)).toBe(false)
    expect(esParadaVigia('5000')).toBe(false)
    expect(esParadaVigia(Number.NaN)).toBe(false)
  })
})
