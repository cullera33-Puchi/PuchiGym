import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { basePrueba, perfilPrueba } from '../lib/perfilPrueba'
import { VERSION_ESQUEMA } from '../lib/tipos'
import { cambiar, esperarGuardado, iniciarAlmacen, obtenerDatos, reiniciarParaPruebas } from './almacen'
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
