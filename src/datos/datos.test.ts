import { describe, expect, it } from 'vitest'
import { crearDatosPrueba } from '../lib/datosPrueba'
import { basePrueba, perfilPrueba, sesionPrueba } from '../lib/perfilPrueba'
import { VERSION_ESQUEMA } from '../lib/tipos'
import { ejercicio, varianteDe } from '../lib/ejercicios'
import { leerArchivo, migrar, serializar } from './archivo'
import { actualizarPerfil, apuntarPeso, borrarDatosPrueba, cambiarMaterial, editarBici, elegirVariante, empezarPrograma, ErrorDatos, fijarDiaPlan, guardarPerfil, guardarSesion, hayDatosPrueba, marcarMolestia, quitarMolestia, terminarSesion } from './operaciones'

describe('operaciones', () => {
  it('una pesada por día: la nueva sustituye a la anterior', () => {
    let db = apuntarPeso(basePrueba(), { fecha: '2026-12-07', kg: 80.04, cintura: null })
    db = apuntarPeso(db, { fecha: '2026-12-07', kg: 79.8, cintura: 92 })
    expect(db.pesadas).toHaveLength(1)
    expect(db.pesadas[0]).toMatchObject({ kg: 79.8, cintura: 92 })
    expect(() => apuntarPeso(db, { fecha: '2026-12-08', kg: 900, cintura: null })).toThrow(ErrorDatos)
  })

  it('bici guardada: tiempo, vatios y calorías se cambian a mano (v0.13.0)', () => {
    const s = sesionPrueba('2026-12-08', 'bici', { duracion_s: 1834, kcal: 183, bici: { minutos: 31, vatios_medios: 100, guiada: 'bici-continua-20', kcal_bici: 250 } })
    const db = guardarSesion(basePrueba(), s)
    // Mismos minutos: se conservan los segundos; las calorías apuntadas pasan a contar
    let d = editarBici(db, s.id, { minutos: 31, vatios: 110, kcal: 260 })
    expect(d.sesiones[0]).toMatchObject({ duracion_s: 1834, kcal: 260, bici: { minutos: 31, vatios_medios: 110, kcal_bici: 260, guiada: 'bici-continua-20' } })
    // Otro tiempo y sin calorías: se estiman con los vatios
    d = editarBici(d, s.id, { minutos: 47, vatios: 120, kcal: null })
    expect(d.sesiones[0]).toMatchObject({ duracion_s: 2820, kcal: 338, bici: { minutos: 47, vatios_medios: 120, kcal_bici: null } })
    expect(d.sesiones).toHaveLength(1)
    expect(() => editarBici(db, s.id, { minutos: 0, vatios: 100, kcal: null })).toThrow('El tiempo')
    expect(() => editarBici(db, s.id, { minutos: 30.5, vatios: 100, kcal: null })).toThrow('El tiempo')
    expect(() => editarBici(db, s.id, { minutos: 30, vatios: 0, kcal: null })).toThrow('Los vatios')
    expect(() => editarBici(db, s.id, { minutos: 30, vatios: 100, kcal: 9000 })).toThrow('Las calorías')
    expect(() => editarBici(db, 'otra', { minutos: 30, vatios: 100, kcal: null })).toThrow(ErrorDatos)
    const pesas = sesionPrueba('2026-12-08', 'pesas')
    expect(() => editarBici(guardarSesion(db, pesas), pesas.id, { minutos: 30, vatios: 100, kcal: null })).toThrow(ErrorDatos)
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
    // Con una pesada real cada día, ninguna se pierde (v0.5.1: se perdían las de los días con pesada inventada)
    let diaria = basePrueba()
    for (let d = 1; d <= 7; d++) diaria = apuntarPeso(diaria, { fecha: `2026-12-0${d}`, kg: 84 + d / 10, cintura: null })
    expect(borrarDatosPrueba(crearDatosPrueba(diaria, '2026-12-07')).pesadas).toEqual(diaria.pesadas)
  })
})

describe('sin pesa y con pesa', () => {
  const ahora = '2026-12-07T10:00:00.000Z'

  it('pasar a sin pesa cambia al programa de calistenia de su nivel y empieza de cero', () => {
    const db = cambiarMaterial(basePrueba(), 'cuerpo', ahora)
    expect(db.perfil).toMatchObject({ material: 'cuerpo', programa_id: 'calistenia-inicio', programa_desde: ahora, pesas: [16] })
    // Volver a la pesa conserva las pesas que ya había
    expect(cambiarMaterial(db, 'pesa', ahora).perfil).toMatchObject({ material: 'pesa', programa_id: 'primeras-4-semanas', pesas: [16] })
    // Sin cambios, nada cambia
    expect(cambiarMaterial(db, 'cuerpo', ahora)).toBe(db)
  })

  it('con pesa hace falta alguna; sin pesa, no', () => {
    const sinPesas = guardarPerfil(basePrueba(), perfilPrueba({ material: 'cuerpo', pesas: [], programa_id: 'calistenia-inicio' }))
    expect(sinPesas.perfil?.pesas).toEqual([])
    expect(() => cambiarMaterial(sinPesas, 'pesa', ahora)).toThrow('Indica qué pesa tienes')
    expect(cambiarMaterial(sinPesas, 'pesa', ahora, { pesas: [12] }).perfil).toMatchObject({ material: 'pesa', pesas: [12], programa_id: 'primeras-4-semanas' })
    expect(() => empezarPrograma(sinPesas, 'una-pesa-avanzado', ahora)).toThrow(/Añade tu pesa/)
  })

  it('el programa tiene que ser del material elegido', () => {
    expect(() => guardarPerfil(basePrueba(), perfilPrueba({ material: 'cuerpo', programa_id: 'primeras-4-semanas' }))).toThrow('Ese programa es con pesa rusa')
    expect(() => guardarPerfil(basePrueba(), perfilPrueba({ programa_id: 'calistenia-inicio' }))).toThrow('Ese programa es sin pesa')
    // Empezar un programa del otro material cambia el material
    expect(empezarPrograma(basePrueba(), 'calistenia-fuerza', ahora).perfil).toMatchObject({ material: 'cuerpo', programa_id: 'calistenia-fuerza' })
  })
})

describe('lo que la app aprende', () => {
  it('cambiar de variante empieza de cero la progresión de ese ejercicio', () => {
    const db = guardarPerfil(basePrueba(), perfilPrueba({ variantes: { flexiones: 1 }, progresion: { flexiones: { nivel: 2, desde: '' }, sentadilla: { nivel: 1, desde: '' } } }))
    expect(elegirVariante(db, 'flexiones', 1).perfil?.progresion.flexiones?.nivel).toBe(2)
    expect(elegirVariante(db, 'flexiones', 2, '2026-12-07T10:00:00.000Z').perfil?.progresion).toEqual({ flexiones: { nivel: 0, desde: '2026-12-07T10:00:00.000Z' }, sentadilla: { nivel: 1, desde: '' } })
    // Sin variante guardada, tocar la inicial (la que ya tiene) no borra lo ganado
    const sinElegir = guardarPerfil(basePrueba(), perfilPrueba({ variantes: {}, progresion: { flexiones: { nivel: 2, desde: '' } } }))
    const inicial = varianteDe(ejercicio('flexiones'), {})!
    expect(elegirVariante(sinElegir, 'flexiones', inicial).perfil?.progresion.flexiones?.nivel).toBe(2)
  })

  it('me molesta: 14 días, sin repetir, y se puede quitar', () => {
    let db = marcarMolestia(basePrueba(), 'flexiones', '2026-12-07')
    db = marcarMolestia(db, 'flexiones', '2026-12-08')
    expect(db.perfil?.molestias).toEqual([{ ejercicio: 'flexiones', hasta: '2026-12-22' }])
    expect(() => marcarMolestia(db, 'no-existe', '2026-12-08')).toThrow(ErrorDatos)
    expect(quitarMolestia(db, 'flexiones').perfil?.molestias).toEqual([])
  })

  it('al terminar una sesión se guardan la progresión y los descansos', () => {
    const variante = varianteDe(ejercicio('flexiones'), basePrueba().perfil!.variantes)
    const serie = (reps: number) => ({ ejercicio: 'flexiones', variante, kg: null, reps, segundos: null, objetivo: 6 })
    const s1 = sesionPrueba('2026-12-07', 'pesas', { plantilla: 'cal-a', esfuerzo: 'facil', series: [serie(6), serie(6)] })
    const s2 = sesionPrueba('2026-12-09', 'pesas', { plantilla: 'cal-b', esfuerzo: 'facil', series: [serie(7), serie(6)] })
    let db = terminarSesion(basePrueba(), s1, { flexiones: 15 })
    expect(db.perfil?.descansos).toEqual({ flexiones: 15 })
    expect(db.perfil?.progresion).toEqual({})
    db = terminarSesion(db, s2, { flexiones: 15, sentadilla: -15 })
    expect(db.sesiones).toHaveLength(2)
    expect(db.perfil?.descansos).toEqual({ flexiones: 30, sentadilla: -15 })
    expect(db.perfil?.progresion.flexiones).toEqual({ nivel: 1, desde: s2.inicio })
    // Los datos de prueba no enseñan nada
    const falsa = sesionPrueba('2026-12-10', 'pesas', { plantilla: 'cal-c', esfuerzo: 'facil', series: [serie(9)], prueba: true })
    expect(terminarSesion(db, falsa, { flexiones: 60 }).perfil).toEqual(db.perfil)
    // Guardar otra vez la misma sesión (doble toque o reintento) no la duplica ni vuelve a sumar
    const otraVez = terminarSesion(db, s2, { flexiones: 15, sentadilla: -15 })
    expect(otraVez.sesiones).toHaveLength(2)
    expect(otraVez.perfil).toEqual(db.perfil)
  })

  it('las series con otra variante (por una molestia) no cuentan para la progresión', () => {
    const variante = varianteDe(ejercicio('flexiones'), basePrueba().perfil!.variantes)!
    const serie = (v: number) => ({ ejercicio: 'flexiones', variante: v, kg: null, reps: 9, segundos: null, objetivo: 6 })
    const s1 = sesionPrueba('2026-12-07', 'pesas', { plantilla: 'cal-a', esfuerzo: 'facil', series: [serie(variante - 1)] })
    const s2 = sesionPrueba('2026-12-09', 'pesas', { plantilla: 'cal-b', esfuerzo: 'facil', series: [serie(variante - 1)] })
    const db = terminarSesion(terminarSesion(basePrueba(), s1), s2)
    expect(db.perfil?.progresion.flexiones).toBeUndefined()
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

  it('un archivo del esquema 1 se lee con pesa y sin nada aprendido', () => {
    const { material: _ma, mancuerna: _mn, kg_mancuerna: _k, mezclar_mancuerna: _mz, minutos_semana: _min, descargas: _dc, ftp: _f, descansos: _d, molestias: _m, progresion: _p, ...v1 } = perfilPrueba({ variantes: { flexiones: 2 } })
    const d = migrar({ esquema: 1, perfil: v1 as never, sesiones: [], pesadas: [], cambios_plan: [] })
    expect(d.esquema).toBe(VERSION_ESQUEMA)
    expect(d.perfil).toMatchObject({ material: 'pesa', mancuerna: [], kg_mancuerna: {}, mezclar_mancuerna: false, minutos_semana: 150, descargas: [], ftp: null, descansos: {}, molestias: [], progresion: {}, variantes: { flexiones: 2 }, programa_id: 'primeras-4-semanas' })
    expect(d.perfil).not.toHaveProperty('con_pesa')
  })

  it('un archivo del esquema 3 se lee sin descargas ni FTP, y una pesada antigua sin cadera ni pecho', () => {
    const { descargas: _dc, ftp: _f, ...v3 } = perfilPrueba()
    const pesada = { id: 'p', fecha: '2026-12-01', kg: 85, cintura: 92 }
    const d = migrar({ esquema: 3, perfil: v3 as never, sesiones: [], pesadas: [pesada], cambios_plan: [] })
    expect(d.perfil).toMatchObject({ descargas: [], ftp: null })
    expect(d.pesadas).toEqual([pesada])
    expect(migrar({ perfil: perfilPrueba({ descargas: ['2026-12-07', 7 as never, '2026-11-02'], ftp: -3 }) }).perfil).toMatchObject({ descargas: ['2026-11-02', '2026-12-07'], ftp: null })
  })

  it('un archivo del esquema 2 sin pesa pasa a material «cuerpo» y conserva su programa', () => {
    const { material: _ma, mancuerna: _mn, kg_mancuerna: _k, mezclar_mancuerna: _mz, minutos_semana: _min, ...resto } = perfilPrueba({ programa_id: 'calistenia-fuerza', nivel: 'intermedio' })
    const d = migrar({ esquema: 2, perfil: { ...resto, con_pesa: false } as never, sesiones: [], pesadas: [], cambios_plan: [] })
    expect(d.perfil).toMatchObject({ material: 'cuerpo', programa_id: 'calistenia-fuerza' })
    // Un programa que ya no existe pasa al de su nivel y material
    expect(migrar({ perfil: perfilPrueba({ material: 'cuerpo', programa_id: 'no-existe' }) }).perfil?.programa_id).toBe('calistenia-inicio')
    expect(migrar({ perfil: perfilPrueba({ material: 'mancuerna', mancuerna: [10, 12.5, 15], programa_id: 'no-existe' }) }).perfil?.programa_id).toBe('mancuerna-inicio')
  })
})
