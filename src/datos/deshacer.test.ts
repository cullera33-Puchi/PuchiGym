import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { basePrueba } from '../lib/perfilPrueba'
import { iniciarAlmacen, obtenerDatos, reemplazarDatos, reiniciarParaPruebas } from './almacen'
import { fijarDiaPlan } from './operaciones'
import { intentar, intentarDeshacible } from './ProveedorDatos'

describe('deshacer', () => {
  beforeEach(async () => {
    reiniciarParaPruebas()
    await iniciarAlmacen()
    await reemplazarDatos(basePrueba())
  })

  it('deshace su cambio', async () => {
    const { error, deshacer } = await intentarDeshacible((d) => fijarDiaPlan(d, '2026-12-08', 'descanso', '2026-12-07'))
    expect(error).toBeNull()
    expect(obtenerDatos().cambios_plan).toHaveLength(1)
    expect(await deshacer()).toBe(true)
    expect(obtenerDatos().cambios_plan).toEqual([])
  })

  it('no borra un cambio que llegó mientras se guardaba el suyo', async () => {
    // Dos cambios seguidos sin esperar: el segundo entra antes de que termine de escribirse el primero
    const primero = intentarDeshacible((d) => fijarDiaPlan(d, '2026-12-08', 'descanso', '2026-12-07'))
    const segundo = intentar((d) => fijarDiaPlan(d, '2026-12-09', 'bici', '2026-12-07'))
    const { deshacer } = await primero
    await segundo
    expect(obtenerDatos().cambios_plan).toHaveLength(2)
    expect(await deshacer()).toBe(false)
    expect(obtenerDatos().cambios_plan).toHaveLength(2)
  })
})
