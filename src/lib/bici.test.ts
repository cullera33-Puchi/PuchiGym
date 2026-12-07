import { describe, expect, it } from 'vitest'
import { biciGuiada, COMODO_FTP, duracionBici, FACTOR, ftpDe, PRUEBA_FTP, siguienteBici, vatiosMediosFtp, vatiosObjetivo, zonaDe, zonasFtp } from './bici'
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
