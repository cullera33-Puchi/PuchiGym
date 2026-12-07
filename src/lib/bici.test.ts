import { describe, expect, it } from 'vitest'
import { biciGuiada, COMODO_FTP, duracionBici, FACTOR, finDeLoMedido, ftpDe, PRUEBA_BICI, PRUEBA_FTP, pruebaCompleta, siguienteBici, vatiosMediosFtp, vatiosObjetivo, zonaDe, zonasFtp } from './bici'
import { sesionPrueba } from './perfilPrueba'

describe('prueba FTP y zonas de potencia', () => {
  it('la prueba dura 35 minutos, con 20 al máximo', () => {
    expect(duracionBici(PRUEBA_FTP)).toBe(35 * 60)
    expect(PRUEBA_FTP.fases.filter((f) => f.intensidad === 'maximo').reduce((s, f) => s + f.segundos, 0)).toBe(20 * 60)
    expect(biciGuiada('bici-ftp')).toBe(PRUEBA_FTP)
  })

  it('FTP: el 95 % de la media de los 20 minutos', () => {
    expect(ftpDe(200)).toBe(190)
    expect(ftpDe(143)).toBe(136)
    expect(Math.round(200 * COMODO_FTP)).toBe(130)
  })

  it('zonas de Coggan sobre el FTP, sin huecos entre una y otra', () => {
    const z = zonasFtp(200)
    expect(z).toHaveLength(6)
    expect(z[1]).toMatchObject({ n: 2, min: 112, max: 150 })
    expect(z[5].max).toBeNull()
    for (let i = 1; i < z.length; i++) expect(z[i].min - (z[i - 1].max ?? 0)).toBeLessThanOrEqual(2)
    expect(zonaDe(100, 200).n).toBe(1)
    expect(zonaDe(130, 200).n).toBe(2)
    expect(zonaDe(150, 200).n).toBe(2)
    expect(zonaDe(200, 200).n).toBe(4)
    expect(zonaDe(250, 200).n).toBe(6)
  })

  it('el objetivo de los 20 minutos sale del FTP si lo hay y, si no, del ritmo cómodo', () => {
    expect(vatiosObjetivo('maximo', 100, 190)).toBe(200)
    expect(vatiosObjetivo('maximo', 100)).toBe(145)
    expect(vatiosObjetivo('suave', 100, 190)).toBe(75)
  })

  it('vatios medios de toda la prueba: los 20 minutos con lo apuntado y el resto con la referencia', () => {
    const esperado = PRUEBA_FTP.fases.reduce((t, f) => t + (f.intensidad === 'maximo' ? 200 : Math.round((100 * FACTOR[f.intensidad]) / 5) * 5) * f.segundos, 0) / duracionBici(PRUEBA_FTP)
    expect(vatiosMediosFtp(200, 100)).toBe(Math.round(esperado))
  })

  it('la prueba FTP no cuenta para la siguiente sesión guiada', () => {
    const sin = siguienteBici('principiante', [])
    const con = siguienteBici('principiante', [sesionPrueba('2026-12-01', 'bici', { plantilla: 'bici-ftp' })])
    expect(con.id).toBe(sin.id)
  })
})

describe('pruebas de bici paradas en la vuelta a la calma (v0.7.1)', () => {
  it('valen si lo que se mide está hecho', () => {
    // FTP: 5 + 5 de calentamiento (con arrancadas) y 20 al máximo; termina en el minuto 30 de 35
    expect(finDeLoMedido(PRUEBA_FTP)).toBe(30 * 60)
    expect(pruebaCompleta(PRUEBA_FTP, 31 * 60)).toBe(true)
    expect(pruebaCompleta(PRUEBA_FTP, 29 * 60)).toBe(false)
    const finRitmo = finDeLoMedido(PRUEBA_BICI)!
    expect(finRitmo).toBe(duracionBici(PRUEBA_BICI) - 2 * 60)
    expect(pruebaCompleta(PRUEBA_BICI, finRitmo)).toBe(true)
    expect(pruebaCompleta(PRUEBA_BICI, finRitmo - 60)).toBe(false)
    // Una sesión que no es prueba no tiene nada que medir
    expect(finDeLoMedido(biciGuiada('bici-continua-30')!)).toBeNull()
  })
})
