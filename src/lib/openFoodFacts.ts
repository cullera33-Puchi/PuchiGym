/**
 * Open Food Facts (v0.9.0): base de alimentos abierta y gratuita. Es la única consulta de la app a un servicio
 * externo y solo envía el código de barras: nada del usuario. Lo que devuelve se enseña en la ficha del producto
 * para revisarlo antes de guardar; nunca se guarda solo.
 */
import { noRompePorNombre, type DatosProducto } from './pegarProductos'
import type { Unidad } from './tipos'

export const API_OFF = 'https://world.openfoodfacts.org/api/v2/product/'
const CAMPOS = ['product_name', 'product_name_es', 'generic_name_es', 'brands', 'nutriments', 'serving_size', 'serving_quantity', 'nutrition_data_per', 'product_quantity_unit', 'quantity']
const ESPERA_MS = 8000

/** EAN-8, UPC-A (12), EAN-13 o EAN-14 con su dígito de control correcto */
export function codigoValido(codigo: string): boolean {
  if (!/^(\d{8}|\d{12,14})$/.test(codigo)) return false
  const d = codigo.split('').map(Number)
  const control = d.pop() as number
  const suma = d.reverse().reduce((s, n, i) => s + n * (i % 2 === 0 ? 3 : 1), 0)
  return (10 - (suma % 10)) % 10 === control
}

export type ResultadoOff =
  | { estado: 'encontrado'; datos: DatosProducto; faltan: string[] }
  | { estado: 'sin-valores'; nombre: string | null; marca: string | null }
  | { estado: 'no-esta' }
  | { estado: 'sin-conexion' }
  | { estado: 'error' }

const num = (v: unknown): number | null => {
  const n = typeof v === 'string' ? Number(v.replace(',', '.')) : typeof v === 'number' ? v : NaN
  return Number.isFinite(n) && n >= 0 ? n : null
}
const r1 = (n: number) => Math.round(n * 10) / 10
const r2 = (n: number) => Math.round(n * 100) / 100
const texto = (v: unknown, max: number): string | null => (typeof v === 'string' && v.trim() ? v.trim().replace(/\s+/g, ' ').slice(0, max) : null)

/** Lo que trae Open Food Facts, en los datos de un producto de la app (función pura, para los tests) */
export function datosDeOff(codigo: string, p: Record<string, unknown> | null | undefined): ResultadoOff {
  if (!p) return { estado: 'no-esta' }
  const nombre = texto(p.product_name_es, 80) ?? texto(p.product_name, 80) ?? texto(p.generic_name_es, 80)
  const marca = texto(typeof p.brands === 'string' ? p.brands.split(',')[0] : null, 40)
  const n = (p.nutriments ?? {}) as Record<string, unknown>
  // energy_100g va siempre en kJ en Open Food Facts
  const kj = num(n['energy-kj_100g']) ?? num(n.energy_100g)
  const kcal = num(n['energy-kcal_100g']) ?? (kj !== null ? kj / 4.184 : null)
  if (kcal === null) return nombre || marca ? { estado: 'sin-valores', nombre, marca } : { estado: 'no-esta' }
  const faltan: string[] = []
  const valor = (clave: string, etiqueta: string, obligatorio: boolean): number | null => {
    const v = num(n[`${clave}_100g`])
    if (v === null) faltan.push(etiqueta)
    return v === null ? (obligatorio ? 0 : null) : v
  }
  const proteinas = valor('proteins', 'proteínas', true) as number
  const hidratos = valor('carbohydrates', 'hidratos', true) as number
  const azucares = valor('sugars', 'azúcares', false)
  const grasas = valor('fat', 'grasas', true) as number
  const fibra = valor('fiber', 'fibra', false)
  let sal = num(n.salt_100g)
  if (sal === null && num(n.sodium_100g) !== null) sal = (num(n.sodium_100g) as number) * 2.5
  if (sal === null) faltan.push('sal')
  const porMl = p.nutrition_data_per === '100ml' || p.product_quantity_unit === 'ml' || /\d\s*(ml|cl|l)\b/i.test(String(p.quantity ?? ''))
  const unidad: Unidad = porMl ? 'ml' : 'g'
  const cantidadRacion = num(p.serving_quantity)
  let racion: DatosProducto['racion'] = null
  if (cantidadRacion && cantidadRacion > 0 && cantidadRacion <= 2000) {
    const t = texto(p.serving_size, 60)?.replace(/\(.*?\)/g, '').trim() ?? ''
    racion = { nombre: !t || /^[\d.,]+\s*(g|gr|ml|cl)?$/i.test(t) ? '1 ración' : t.slice(0, 40), cantidad: r1(cantidadRacion) }
  }
  const k = Math.round(kcal)
  const datos: DatosProducto = {
    nombre: nombre ?? '',
    marca,
    supermercado: null,
    codigo,
    unidad,
    por100: { kcal: k, proteinas: r1(proteinas), hidratos: r1(hidratos), azucares: azucares === null ? null : r1(azucares), grasas: r1(grasas), fibra: fibra === null ? null : r1(fibra), sal: sal === null ? null : r2(sal) },
    racion,
    no_rompe_ayuno: noRompePorNombre(nombre ?? '', k),
  }
  return { estado: 'encontrado', datos, faltan }
}

/** Busca un código en Open Food Facts. Solo sale el código; con un tiempo máximo para no dejar la pantalla esperando */
export async function buscarEnOff(codigo: string, f: typeof fetch = fetch): Promise<ResultadoOff> {
  const ctrl = new AbortController()
  const reloj = setTimeout(() => ctrl.abort(), ESPERA_MS)
  try {
    const r = await f(`${API_OFF}${encodeURIComponent(codigo)}.json?fields=${CAMPOS.join(',')}`, { signal: ctrl.signal, headers: { Accept: 'application/json' } })
    if (r.status === 404) return { estado: 'no-esta' }
    if (!r.ok) return { estado: 'error' }
    const j = (await r.json()) as { status?: number; product?: Record<string, unknown> }
    if (j.status !== 1 || !j.product) return { estado: 'no-esta' }
    return datosDeOff(codigo, j.product)
  } catch {
    return typeof navigator !== 'undefined' && navigator.onLine === false ? { estado: 'sin-conexion' } : { estado: 'error' }
  } finally {
    clearTimeout(reloj)
  }
}

/** Mismo código aunque uno venga con ceros delante (UPC-A leído como EAN-13) */
export const mismoCodigo = (a: string, b: string) => a.replace(/^0+/, '') === b.replace(/^0+/, '')

/** El producto de la lista con ese código: primero los que no están archivados */
export function productoPorCodigo<T extends { codigo: string | null; archivado: boolean }>(productos: T[], codigo: string): T | null {
  const con = productos.filter((p) => p.codigo && mismoCodigo(p.codigo, codigo))
  return con.find((p) => !p.archivado) ?? con[0] ?? null
}
