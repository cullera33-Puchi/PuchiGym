import { describe, expect, it, vi } from 'vitest'
import { buscarEnOff, codigoValido, datosDeOff } from './openFoodFacts'

// Productos inventados con la forma de Open Food Facts
const YOGUR = {
  product_name_es: 'Yogur natural',
  brands: 'Marca Uno, Otra',
  nutriments: { 'energy-kcal_100g': 61, proteins_100g: 3.6, carbohydrates_100g: 4.7, sugars_100g: 4.7, fat_100g: 3.1, fiber_100g: 0, salt_100g: 0.13 },
  serving_size: '1 yogur (125 g)',
  serving_quantity: 125,
  quantity: '4 x 125 g',
}

describe('codigoValido', () => {
  it('acepta EAN-13, EAN-8 y UPC-A con el dígito de control correcto', () => {
    expect(codigoValido('4006381333931')).toBe(true)
    expect(codigoValido('96385074')).toBe(true)
    expect(codigoValido('036000291452')).toBe(true)
  })
  it('rechaza un dígito de control erróneo, letras o longitudes raras', () => {
    expect(codigoValido('4006381333932')).toBe(false)
    expect(codigoValido('40063813339')).toBe(false)
    expect(codigoValido('ABCDEFGH')).toBe(false)
    expect(codigoValido('')).toBe(false)
  })
})

describe('datosDeOff', () => {
  it('lee nombre, primera marca, nutrientes y ración', () => {
    const r = datosDeOff('4006381333931', YOGUR)
    expect(r.estado).toBe('encontrado')
    if (r.estado !== 'encontrado') return
    expect(r.datos.nombre).toBe('Yogur natural')
    expect(r.datos.marca).toBe('Marca Uno')
    expect(r.datos.codigo).toBe('4006381333931')
    expect(r.datos.unidad).toBe('g')
    expect(r.datos.por100).toEqual({ kcal: 61, proteinas: 3.6, hidratos: 4.7, azucares: 4.7, grasas: 3.1, fibra: 0, sal: 0.13 })
    expect(r.datos.racion).toEqual({ nombre: '1 yogur', cantidad: 125 })
    expect(r.faltan).toEqual([])
  })
  it('calcula las kcal desde los kJ cuando no vienen (energy_100g siempre en kJ)', () => {
    const r = datosDeOff('1', { product_name: 'Galletas', nutriments: { energy_100g: 2000, energy_unit: 'kcal', proteins_100g: 7, carbohydrates_100g: 70, fat_100g: 18 } })
    expect(r.estado).toBe('encontrado')
    if (r.estado === 'encontrado') expect(r.datos.por100.kcal).toBe(478)
  })
  it('saca la sal del sodio y apunta lo que falta', () => {
    const r = datosDeOff('1', { product_name: 'Pan', nutriments: { 'energy-kcal_100g': 250, proteins_100g: 9, carbohydrates_100g: 48, fat_100g: 2, sodium_100g: 0.4 } })
    if (r.estado !== 'encontrado') throw new Error(r.estado)
    expect(r.datos.por100.sal).toBe(1)
    expect(r.faltan).toEqual(['azúcares', 'fibra'])
  })
  it('las bebidas van por 100 ml y la ración sin texto útil es «1 ración»', () => {
    const r = datosDeOff('1', { product_name: 'Leche semidesnatada', quantity: '1 l', nutriments: { 'energy-kcal_100g': 46, proteins_100g: 3.1, carbohydrates_100g: 4.7, fat_100g: 1.6 }, serving_size: '200 ml', serving_quantity: '200' })
    if (r.estado !== 'encontrado') throw new Error(r.estado)
    expect(r.datos.unidad).toBe('ml')
    expect(r.datos.racion).toEqual({ nombre: '1 ración', cantidad: 200 })
  })
  it('marca el café solo como que no rompe el ayuno', () => {
    const r = datosDeOff('1', { product_name: 'Café soluble', nutriments: { 'energy-kcal_100g': 2, proteins_100g: 0.1, carbohydrates_100g: 0.3, fat_100g: 0 } })
    if (r.estado !== 'encontrado') throw new Error(r.estado)
    expect(r.datos.no_rompe_ayuno).toBe(true)
  })
  it('sin calorías: el nombre sin valores, o no está si tampoco hay nombre', () => {
    expect(datosDeOff('1', { product_name: 'Algo', brands: 'X', nutriments: {} })).toEqual({ estado: 'sin-valores', nombre: 'Algo', marca: 'X' })
    expect(datosDeOff('1', { nutriments: {} })).toEqual({ estado: 'no-esta' })
    expect(datosDeOff('1', null)).toEqual({ estado: 'no-esta' })
  })
})

describe('buscarEnOff', () => {
  const respuesta = (status: number, cuerpo: unknown) => ({ status, ok: status >= 200 && status < 300, json: async () => cuerpo }) as Response
  it('solo envía el código de barras', async () => {
    const f = vi.fn(async () => respuesta(200, { status: 1, product: YOGUR }))
    const r = await buscarEnOff('4006381333931', f as unknown as typeof fetch)
    expect(r.estado).toBe('encontrado')
    const url = new URL(String((f.mock.calls[0] as unknown[])[0]))
    expect(url.host).toBe('world.openfoodfacts.org')
    expect(url.pathname).toBe('/api/v2/product/4006381333931.json')
    expect([...url.searchParams.keys()]).toEqual(['fields'])
  })
  it('404 o status 0: no está; otro error: error', async () => {
    expect(await buscarEnOff('1', (async () => respuesta(404, {})) as unknown as typeof fetch)).toEqual({ estado: 'no-esta' })
    expect(await buscarEnOff('1', (async () => respuesta(200, { status: 0 })) as unknown as typeof fetch)).toEqual({ estado: 'no-esta' })
    expect(await buscarEnOff('1', (async () => respuesta(500, {})) as unknown as typeof fetch)).toEqual({ estado: 'error' })
    expect(await buscarEnOff('1', (async () => { throw new Error('red') }) as unknown as typeof fetch)).toEqual({ estado: 'error' })
  })
})
