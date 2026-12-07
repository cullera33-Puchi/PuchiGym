import { describe, expect, it } from 'vitest'
import { crearDatosPrueba } from '../lib/datosPrueba'
import { basePrueba, perfilPrueba } from '../lib/perfilPrueba'
import { leerArchivo, migrar, serializar } from './archivo'
import { actualizarPerfil, apuntarPeso, borrarDatosPrueba, ErrorDatos, fijarDiaPlan, guardarPerfil, hayDatosPrueba } from './operaciones'

describe('operaciones', () => {
  it('una pesada por día: la nueva sustituye a la anterior', () => {
    let db = apuntarPeso(basePrueba(), { fecha: '2026-12-07', kg: 80.04, cintura: null })
    db = apuntarPeso(db, { fecha: '2026-12-07', kg: 79.8, cintura: 92 })
    expect(db.pesadas).toHaveLength(1)
    expect(db.pesadas[0]).toMatchObject({ kg: 79.8, cintura: 92 })
    expect(() => apuntarPeso(db, { fecha: '2026-12-08', kg: 900, cintura: null })).toThrow(ErrorDatos)
  })

  it('el perfil se comprueba', () => {
    expect(() => guardarPerfil(basePrueba(), perfilPrueba({ pesas: [] }))).toThrow(ErrorDatos)
    expect(() => guardarPerfil(basePrueba(), perfilPrueba({ sesiones_pesas: 5, sesiones_bici: 3 }))).toThrow(ErrorDatos)
    // Con un día de pesa y bici caben 8
    expect(guardarPerfil(basePrueba(), perfilPrueba({ sesiones_pesas: 5, sesiones_bici: 3, dias_bici: [1, 4, 5] })).perfil?.sesiones_bici).toBe(3)
    expect(actualizarPerfil(basePrueba(), { pesas: [16, 8, 16] }).perfil?.pesas).toEqual([8, 16])
  })

  it('fijar un día y volver a lo automático', () => {
    const db = fijarDiaPlan(basePrueba(), '2026-12-07', 'descanso', '2026-12-07')
    expect(db.cambios_plan).toEqual([{ fecha: '2026-12-07', tipo: 'descanso' }])
    expect(fijarDiaPlan(db, '2026-12-07', null, '2026-12-07').cambios_plan).toEqual([])
  })

  it('datos de prueba: se cargan y se borran sin tocar lo real', () => {
    const real = apuntarPeso(basePrueba(), { fecha: '2026-12-01', kg: 84, cintura: null })
    const con = crearDatosPrueba(real, '2026-12-07')
    expect(hayDatosPrueba(con)).toBe(true)
    expect(con.sesiones.length).toBeGreaterThan(10)
    const sin = borrarDatosPrueba(con)
    expect(sin.pesadas).toEqual(real.pesadas)
    expect(sin.sesiones).toEqual([])
  })
})

describe('archivo', () => {
  it('exportar e importar deja todo igual', () => {
    const db = crearDatosPrueba(basePrueba(), '2026-12-07')
    expect(leerArchivo(serializar(db)).datos).toEqual(db)
  })

  it('rechaza lo que no es de PuchiGym o es de una versión más nueva', () => {
    expect(() => leerArchivo('no')).toThrow()
    expect(() => leerArchivo(JSON.stringify({ app: 'PuchiFin', esquema: 1, datos: {} }))).toThrow('No es un archivo de PuchiGym')
    expect(() => leerArchivo(JSON.stringify({ app: 'PuchiGym', esquema: 999, datos: {} }))).toThrow(/más nueva/)
  })

  it('migrar rellena lo que falte y corrige un programa desconocido', () => {
    const { variantes: _v, sonido: _s, ...viejo } = perfilPrueba({ programa_id: 'no-existe' })
    const d = migrar({ perfil: viejo as never })
    expect(d.perfil).toMatchObject({ programa_id: 'primeras-4-semanas', variantes: {}, sonido: true, voz: true })
    expect(d.sesiones).toEqual([])
    expect(d.cambios_plan).toEqual([])
  })
})
