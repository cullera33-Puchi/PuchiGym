import { describe, expect, it } from 'vitest'
import { fijarDia, limpiarCambios, planSemana, progresoPrograma, sesionesQueCaben, siguientePesas } from './plan'
import { perfilPrueba, sesionPrueba } from './perfilPrueba'
import type { DiaPlan } from './plan'
import { sumarDias } from './fechas'

// El lunes 7 de diciembre de 2026
const LUNES = '2026-12-07'
const dia = (n: number) => `2026-12-${String(7 + n).padStart(2, '0')}`
// p pesa, b bici, 2 pesa y bici, - descanso
const tipos = (dias: DiaPlan[]) => dias.map((d) => ({ pesas: 'p', bici: 'b', doble: '2', descanso: '-' })[d.tipo]).join('')

describe('plan de la semana', () => {
  const perfil = perfilPrueba()

  it('reparte las sesiones en los días preferidos', () => {
    const p = planSemana(perfil, [], [], LUNES)
    expect(p.lunes).toBe(LUNES)
    // L pesas, M bici, X pesas, J descanso, V pesas, S bici, D descanso
    expect(tipos(p.dias)).toBe('pbp-pb-')
    expect(p.dias[0].estado).toBe('hoy')
    expect(p.noCaben).toEqual({ pesas: 0, bici: 0 })
  })

  it('si se salta un día, el resto de la semana se recoloca sola', () => {
    // Martes sin haber hecho nada el lunes
    const p = planSemana(perfil, [], [], dia(1))
    expect(p.dias[0].estado).toBe('sin hacer')
    // La sesión de pesas del lunes pasa al domingo, que no está pegado a otro día de pesas
    expect(tipos(p.dias.slice(1))).toBe('bp-pbp')
    expect(p.noCaben).toEqual({ pesas: 0, bici: 0 })
  })

  it('«hoy no puedo» deja el día de descanso y recoloca', () => {
    const cambios = fijarDia([], LUNES, 'descanso')
    const p = planSemana(perfil, [], cambios, LUNES)
    expect(p.dias[0]).toMatchObject({ tipo: 'descanso', estado: 'hoy', fijado: true })
    expect(p.dias.filter((d) => d.tipo === 'pesas')).toHaveLength(3)
    expect(p.dias.filter((d) => d.tipo === 'bici')).toHaveLength(2)
  })

  it('mover un entreno a otro día', () => {
    const cambios = fijarDia([], dia(3), 'pesas')
    const p = planSemana(perfil, [], cambios, LUNES)
    expect(p.dias[3]).toMatchObject({ tipo: 'pesas', fijado: true })
    expect(p.dias.filter((d) => d.tipo === 'pesas')).toHaveLength(3)
  })

  it('cuenta lo ya hecho y no repite', () => {
    const sesiones = [sesionPrueba(LUNES, 'pesas'), sesionPrueba(dia(1), 'bici')]
    const p = planSemana(perfil, sesiones, [], dia(2))
    expect(p.hechas).toEqual({ pesas: 1, bici: 1 })
    expect(p.dias[0].estado).toBe('hecho')
    expect(p.dias[1].estado).toBe('hecho')
    expect(p.dias.filter((d) => d.estado !== 'hecho' && d.tipo === 'pesas')).toHaveLength(2)
    expect(p.dias.filter((d) => d.estado !== 'hecho' && d.tipo === 'bici')).toHaveLength(1)
  })

  it('lo hecho hoy cierra el día', () => {
    const p = planSemana(perfil, [sesionPrueba(LUNES, 'bici')], [], LUNES)
    expect(p.dias[0]).toMatchObject({ estado: 'hecho', tipo: 'bici' })
    expect(p.dias.filter((d) => d.tipo === 'bici')).toHaveLength(2)
  })

  it('avisa de lo que ya no cabe', () => {
    const p = planSemana(perfil, [], [], dia(6))
    // La pesa va al domingo y una bici detrás; las pesas no se juntan
    expect(p.dias[6]).toMatchObject({ tipo: 'doble', falta: ['pesas', 'bici'] })
    expect(p.juntadas).toEqual([dia(6)])
    expect(p.noCaben).toEqual({ pesas: 2, bici: 1 })
  })

  it('sin días libres, la bici va detrás del primer día de pesa', () => {
    // Viernes sin nada hecho en la semana: V pesa, S bici, D pesa y la otra bici se junta con el viernes
    const p = planSemana(perfil, [], [], dia(4))
    expect(tipos(p.dias.slice(4))).toBe('2bp')
    expect(p.juntadas).toEqual([dia(4)])
    expect(p.noCaben).toEqual({ pesas: 1, bici: 0 })
  })

  it('no junta nada mientras haya días libres ni en un día fijado a mano', () => {
    expect(planSemana(perfil, [], [], dia(1)).juntadas).toEqual([])
    const fijado = planSemana(perfil, [], fijarDia([], dia(4), 'pesas'), dia(4))
    // El viernes está fijado como pesa: la bici que sobra se junta con el domingo
    expect(fijado.dias[4].tipo).toBe('pesas')
    expect(fijado.juntadas).toEqual([dia(6)])
  })

  it('una sesión de más no rompe el plan', () => {
    const sesiones = [LUNES, dia(1), dia(2), dia(3)].map((f) => sesionPrueba(f, 'pesas'))
    const p = planSemana(perfil, sesiones, [], dia(4))
    expect(p.hechas.pesas).toBe(4)
    expect(p.dias.slice(4).filter((d) => d.tipo === 'pesas')).toHaveLength(0)
    expect(p.dias.slice(4).filter((d) => d.tipo === 'bici')).toHaveLength(2)
  })

  it('un día preferido de pesa y de bici lleva las dos', () => {
    const doble = perfilPrueba({ dias_bici: [2, 5] })
    const p = planSemana(doble, [], [], LUNES)
    expect(tipos(p.dias)).toBe('p-2-pb-')
    expect(p.dias[2].falta).toEqual(['pesas', 'bici'])
    expect(p.noCaben).toEqual({ pesas: 0, bici: 0 })
  })

  it('fijar un día de pesa y bici', () => {
    const p = planSemana(perfil, [], fijarDia([], dia(3), 'doble'), LUNES)
    expect(p.dias[3]).toMatchObject({ tipo: 'doble', fijado: true, falta: ['pesas', 'bici'] })
    // El resto de la semana se ajusta para no pasarse del objetivo, y la pesa que falta no va pegada al jueves
    expect(tipos(p.dias)).toBe('pb-2-p-')
  })

  it('sin dos días de pesa seguidos si hay días libres que lo evitan', () => {
    // Pesa el lunes y una de más el martes: hoy miércoles no toca pesa, va el viernes
    const hecho = [sesionPrueba(dia(0), 'pesas'), sesionPrueba(dia(1), 'pesas')]
    const p = planSemana(perfil, hecho, [], dia(2))
    expect(p.dias[2].falta).not.toContain('pesas')
    expect(p.dias[4].falta).toContain('pesas')
    // Los días preferidos seguidos los eligió el usuario: se respetan
    const seguidos = planSemana(perfilPrueba({ dias_pesas: [0, 1, 2], dias_bici: [4, 5] }), [], [], LUNES)
    expect(tipos(seguidos.dias).slice(0, 3)).toBe('ppp')
    // La pesa del domingo anterior también cuenta como día pegado al lunes
    const domingo = planSemana(perfil, [sesionPrueba(sumarDias(LUNES, -1), 'pesas')], [], LUNES)
    expect(domingo.dias[0].falta).not.toContain('pesas')
    expect(domingo.dias[6].falta).toContain('pesas')
  })

  it('hecha una de las dos, hoy queda la otra', () => {
    const doble = perfilPrueba({ dias_bici: [2, 5] })
    const conPesa = planSemana(doble, [sesionPrueba(dia(2), 'pesas')], [], dia(2))
    expect(conPesa.dias[2]).toMatchObject({ tipo: 'doble', estado: 'hoy', falta: ['bici'] })
    const conLasDos = planSemana(doble, [sesionPrueba(dia(2), 'pesas'), sesionPrueba(dia(2), 'bici')], [], dia(2))
    expect(conLasDos.dias[2]).toMatchObject({ tipo: 'doble', estado: 'hecho', falta: [] })
  })

  it('después de la bici se puede añadir la pesa hoy', () => {
    const p = planSemana(perfil, [sesionPrueba(LUNES, 'bici')], fijarDia([], LUNES, 'doble'), LUNES)
    expect(p.dias[0]).toMatchObject({ tipo: 'doble', estado: 'hoy', falta: ['pesas'] })
  })

  it('un día de pesa y bici sin hacer pasa las dos al resto de la semana', () => {
    const doble = perfilPrueba({ dias_bici: [0, 5] })
    const p = planSemana(doble, [], [], dia(1))
    expect(p.dias[0]).toMatchObject({ tipo: 'doble', estado: 'sin hacer' })
    expect(p.dias.slice(1).filter((d) => d.falta.includes('pesas'))).toHaveLength(3)
    expect(p.dias.slice(1).filter((d) => d.falta.includes('bici'))).toHaveLength(2)
    expect(p.noCaben).toEqual({ pesas: 0, bici: 0 })
  })

  it('las sesiones que caben suben con los días de pesa y bici', () => {
    expect(sesionesQueCaben(perfilPrueba())).toBe(7)
    expect(sesionesQueCaben(perfilPrueba({ dias_bici: [0, 2, 5] }))).toBe(9)
  })

  it('quitar el cambio vuelve a lo automático y los cambios viejos se limpian', () => {
    const cambios = fijarDia(fijarDia([], LUNES, 'descanso'), LUNES, null)
    expect(cambios).toEqual([])
    expect(limpiarCambios([{ fecha: '2026-01-05', tipo: 'bici' }, { fecha: LUNES, tipo: 'bici' }], LUNES)).toEqual([{ fecha: LUNES, tipo: 'bici' }])
  })
})

describe('programa', () => {
  it('empieza por la prueba de nivel y después sigue el programa en orden', () => {
    const perfil = perfilPrueba()
    expect(siguientePesas(perfil, []).tipo).toBe('prueba')
    const prueba = sesionPrueba(LUNES, 'pesas', { plantilla: 'prueba' })
    const s = siguientePesas(perfil, [prueba])
    expect(s.tipo === 'programa' && s.plantilla.id).toBe('ini-a')
    const hecha = sesionPrueba(dia(2), 'pesas', { plantilla: 'ini-a', programa_id: 'primeras-4-semanas' })
    const s2 = siguientePesas(perfil, [prueba, hecha])
    expect(s2.tipo === 'programa' && s2.plantilla.id).toBe('ini-b')
  })

  it('los datos de prueba no cuentan para el programa ni como prueba de nivel', () => {
    const perfil = perfilPrueba()
    const falsas = [sesionPrueba(LUNES, 'pesas', { plantilla: 'prueba', prueba: true }), sesionPrueba(dia(1), 'pesas', { plantilla: 'ini-a', programa_id: 'primeras-4-semanas', prueba: true })]
    expect(siguientePesas(perfil, falsas).tipo).toBe('prueba')
    expect(progresoPrograma(perfil, falsas).hechas).toBe(0)
  })

  it('lo hecho antes de empezar el programa no cuenta', () => {
    const perfil = perfilPrueba({ programa_desde: '2026-12-08T00:00:00.000Z' })
    const antes = sesionPrueba(LUNES, 'pesas', { plantilla: 'ini-a', programa_id: 'primeras-4-semanas' })
    expect(progresoPrograma(perfil, [antes]).hechas).toBe(0)
  })

  it('semana del programa y final', () => {
    const perfil = perfilPrueba()
    const p = progresoPrograma(perfil, [])
    const todas = p.programa.sesiones.map((pl, i) => sesionPrueba(dia(i % 7), 'pesas', { plantilla: pl.id, programa_id: p.programa.id }))
    expect(progresoPrograma(perfil, todas.slice(0, 3)).semana).toBe(2)
    const fin = progresoPrograma(perfil, todas)
    expect(fin).toMatchObject({ terminado: true, siguiente: null, semana: 4 })
  })
})
