import { describe, expect, it } from 'vitest'
import { leerADosMetros, leerGiro, siguienteGiro } from './pantalla'

describe('pantalla del entreno y la bici (v0.11.0)', () => {
  it('el botón de girar pasa por horizontal, horizontal al revés y vertical', () => {
    expect(siguienteGiro(0)).toBe(90)
    expect(siguienteGiro(90)).toBe(-90)
    expect(siguienteGiro(-90)).toBe(0)
  })

  it('sin nada guardado, en vertical y sin «A dos metros»', () => {
    expect(leerGiro()).toBe(0)
    expect(leerADosMetros()).toBe(false)
  })
})
