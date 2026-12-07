/**
 * «Pegar de Claude» (v0.8.0): alta y corrección de productos en bloque con un formato fijo, una línea por
 * producto. Antes de aplicar se ven los nuevos, los que cambian (antes y después) y los errores por línea.
 *
 * Formato (valores por 100 g o 100 ml, decimales con coma o punto; lo opcional se deja vacío):
 * Nombre | Marca | Supermercado | Código de barras | g o ml | kcal | Proteínas | Hidratos | Azúcares | Grasas | Fibra | Sal | Ración
 * La ración se escribe «1 yogur = 125».
 */
import { normalizar } from './nutricion'
import { nombreSupermercado } from './supermercados'
import type { Nutrientes, Producto, Unidad } from './tipos'

export const COLUMNAS = ['Nombre', 'Marca', 'Supermercado', 'Código de barras', 'g o ml', 'kcal', 'Proteínas', 'Hidratos', 'Azúcares', 'Grasas', 'Fibra', 'Sal', 'Ración']

/** Lo que trae una línea: un producto sin identificador ni estado */
export interface DatosProducto {
  nombre: string
  marca: string | null
  supermercado: string | null
  codigo: string | null
  unidad: Unidad
  por100: Nutrientes
  racion: { nombre: string; cantidad: number } | null
  no_rompe_ayuno: boolean
}

export interface CambioCampo {
  campo: string
  antes: string
  despues: string
}

export interface ResultadoPegado {
  nuevos: { linea: number; datos: DatosProducto; avisos: string[] }[]
  cambios: { linea: number; producto: Producto; datos: DatosProducto; campos: CambioCampo[]; avisos: string[] }[]
  iguales: number
  /** Los productos que ya estaban igual: con foto de etiqueta, quedan revisados (v0.9.0) */
  igualesIds: string[]
  errores: { linea: number; texto: string; error: string }[]
}

const numero = (t: string): number | null => {
  const s = t.trim().replace(/\s/g, '').replace(',', '.')
  if (!s) return null
  if (!/^-?\d+(\.\d+)?$/.test(s)) return NaN
  return Number(s)
}

/** Agua, café solo, té e infusiones: no rompen el ayuno */
export function noRompePorNombre(nombre: string, kcal: number): boolean {
  const n = normalizar(nombre)
  if (kcal > 5 || /con leche|leche|azucar|miel|zumo/.test(n)) return false
  return /\b(agua|cafe|te|infusion|tisana|manzanilla|poleo|rooibos)\b/.test(n)
}

/** Lee una ración «1 yogur = 125» */
export function leerRacion(t: string): { nombre: string; cantidad: number } | null | 'error' {
  const s = t.trim()
  if (!s) return null
  const m = s.match(/^(.+?)\s*=\s*([\d.,]+)\s*(g|ml)?$/i)
  if (!m) return 'error'
  const cantidad = numero(m[2])
  if (cantidad === null || !Number.isFinite(cantidad) || !(cantidad > 0 && cantidad <= 2000)) return 'error'
  return { nombre: m[1].trim().slice(0, 40), cantidad }
}

/** Comprobaciones de un producto: el primer problema o null */
export function problemaProducto(d: DatosProducto): string | null {
  if (!d.nombre.trim()) return 'falta el nombre'
  if (d.nombre.length > 80) return 'el nombre es demasiado largo'
  const n = d.por100
  if (!(n.kcal >= 0 && n.kcal <= 900)) return 'las kcal van de 0 a 900 por 100'
  for (const [nombre, v] of [['las proteínas', n.proteinas], ['los hidratos', n.hidratos], ['las grasas', n.grasas]] as const) if (!(v >= 0 && v <= 100)) return `${nombre} van de 0 a 100 g`
  for (const [nombre, v] of [['los azúcares', n.azucares], ['la fibra', n.fibra], ['la sal', n.sal]] as const) if (v !== null && !(v >= 0 && v <= 100)) return `${nombre} van de 0 a 100 g`
  if (n.proteinas + n.hidratos + n.grasas > 101) return 'proteínas, hidratos y grasas suman más de 100 g'
  if (n.azucares !== null && n.azucares > n.hidratos + 0.5) return 'los azúcares no pueden pasar de los hidratos'
  if (d.codigo !== null && !/^\d{8,14}$/.test(d.codigo)) return 'el código de barras tiene que tener de 8 a 14 cifras'
  if (d.racion && !(d.racion.cantidad > 0 && d.racion.cantidad <= 2000)) return 'revisa la ración'
  return null
}

/** Avisos que no impiden guardar: calorías que no cuadran con los nutrientes (salvo bebidas con alcohol) */
export function avisosProducto(d: DatosProducto): string[] {
  const n = d.por100
  const calculadas = 4 * n.proteinas + 4 * n.hidratos + 9 * n.grasas + 2 * (n.fibra ?? 0)
  const alcohol = /cerveza|vino|licor|ron|ginebra|whisky|vermut|sidra|cava/.test(normalizar(d.nombre))
  if (!alcohol && Math.abs(calculadas - n.kcal) > Math.max(25, n.kcal * 0.2)) return [`Las kcal no cuadran con los nutrientes (salen unas ${Math.round(calculadas)})`]
  return []
}

export function leerLinea(texto: string): DatosProducto | string {
  const c = texto.split('|').map((x) => x.trim())
  if (c.length < 7) return 'faltan columnas: hacen falta al menos nombre, marca, supermercado, código, unidad, kcal y proteínas'
  if (c.length > COLUMNAS.length) return `sobran columnas: son ${COLUMNAS.length}`
  while (c.length < COLUMNAS.length) c.push('')
  const [nombre, marca, super_, codigo, unidad, kcal, prot, hidr, azuc, gras, fibra, sal, racion] = c
  const u = unidad.toLowerCase()
  if (u && u !== 'g' && u !== 'ml') return 'la unidad tiene que ser g o ml'
  const valores = { kcal: numero(kcal), proteinas: numero(prot), hidratos: numero(hidr), azucares: numero(azuc), grasas: numero(gras), fibra: numero(fibra), sal: numero(sal) }
  for (const [k, v] of Object.entries(valores)) if (Number.isNaN(v)) return `${k} no es un número`
  if (valores.kcal === null) return 'faltan las kcal'
  const r = leerRacion(racion)
  if (r === 'error') return 'la ración se escribe así: 1 yogur = 125'
  const datos: DatosProducto = {
    nombre: nombre.slice(0, 80),
    marca: marca ? marca.slice(0, 40) : null,
    supermercado: nombreSupermercado(super_),
    codigo: codigo ? codigo.replace(/\s/g, '') : null,
    unidad: (u || 'g') as Unidad,
    por100: {
      kcal: valores.kcal,
      proteinas: valores.proteinas ?? 0,
      hidratos: valores.hidratos ?? 0,
      azucares: valores.azucares,
      grasas: valores.grasas ?? 0,
      fibra: valores.fibra,
      sal: valores.sal,
    },
    racion: r,
    no_rompe_ayuno: noRompePorNombre(nombre, valores.kcal),
  }
  return problemaProducto(datos) ?? datos
}

const clave = (nombre: string, marca: string | null) => `${normalizar(nombre)}|${normalizar(marca ?? '')}`

/** El producto ya guardado que corresponde: por código de barras o por nombre y marca */
export function productoIgual(productos: Producto[], d: DatosProducto): Producto | null {
  if (d.codigo) {
    const p = productos.find((x) => x.codigo === d.codigo)
    if (p) return p
  }
  const k = clave(d.nombre, d.marca)
  return productos.find((x) => clave(x.nombre, x.marca) === k) ?? null
}

const num = (v: number | null) => (v === null ? '' : String(v).replace('.', ','))
const textoRacion = (r: DatosProducto['racion']) => (r ? `${r.nombre} = ${num(r.cantidad)}` : '')

/** Campos que cambian de un producto guardado a los datos nuevos */
export function camposCambiados(p: Producto, d: DatosProducto): CambioCampo[] {
  const pares: [string, string, string][] = [
    ['Nombre', p.nombre, d.nombre],
    ['Marca', p.marca ?? '', d.marca ?? ''],
    ['Supermercado', p.supermercado ?? '', d.supermercado ?? ''],
    ['Código', p.codigo ?? '', d.codigo ?? ''],
    ['Unidad', p.unidad, d.unidad],
    ['kcal', num(p.por100.kcal), num(d.por100.kcal)],
    ['Proteínas', num(p.por100.proteinas), num(d.por100.proteinas)],
    ['Hidratos', num(p.por100.hidratos), num(d.por100.hidratos)],
    ['Azúcares', num(p.por100.azucares), num(d.por100.azucares)],
    ['Grasas', num(p.por100.grasas), num(d.por100.grasas)],
    ['Fibra', num(p.por100.fibra), num(d.por100.fibra)],
    ['Sal', num(p.por100.sal), num(d.por100.sal)],
    ['Ración', textoRacion(p.racion), textoRacion(d.racion)],
  ]
  // Lo que viene vacío no borra lo que ya había
  return pares.filter(([, antes, despues]) => despues !== '' && antes !== despues).map(([campo, antes, despues]) => ({ campo, antes, despues }))
}

/** Une los datos pegados con un producto guardado: lo vacío conserva lo que había */
export function unirDatos(p: Producto, d: DatosProducto): DatosProducto {
  const n = d.por100
  return {
    nombre: d.nombre,
    marca: d.marca ?? p.marca,
    supermercado: d.supermercado ?? p.supermercado,
    codigo: d.codigo ?? p.codigo,
    unidad: d.unidad,
    por100: { ...n, azucares: n.azucares ?? p.por100.azucares, fibra: n.fibra ?? p.por100.fibra, sal: n.sal ?? p.por100.sal },
    racion: d.racion ?? p.racion,
    no_rompe_ayuno: p.no_rompe_ayuno || d.no_rompe_ayuno,
  }
}

/** Lee todo lo pegado y lo compara con lo guardado */
export function leerPegado(texto: string, productos: Producto[]): ResultadoPegado {
  const r: ResultadoPegado = { nuevos: [], cambios: [], iguales: 0, igualesIds: [], errores: [] }
  const vistas = new Set<string>()
  texto.split(/\r?\n/).forEach((linea, i) => {
    const t = linea.trim().replace(/^[-*•]\s*/, '')
    // Vacías, comentarios, la cabecera y las líneas de tabla de Markdown no cuentan
    if (!t || t.startsWith('#') || /^nombre\s*\|/i.test(t) || /^\|?[\s|:-]+$/.test(t) || !t.includes('|')) return
    const d = leerLinea(t.replace(/^\||\|$/g, ''))
    if (typeof d === 'string') return r.errores.push({ linea: i + 1, texto: t, error: d })
    const k = d.codigo ?? clave(d.nombre, d.marca)
    if (vistas.has(k)) return r.errores.push({ linea: i + 1, texto: t, error: 'producto repetido en lo pegado' })
    vistas.add(k)
    const p = productoIgual(productos, d)
    if (!p) return r.nuevos.push({ linea: i + 1, datos: d, avisos: avisosProducto(d) })
    const campos = camposCambiados(p, d)
    if (!campos.length) {
      r.igualesIds.push(p.id)
      return r.iguales++
    }
    const unido = unirDatos(p, d)
    r.cambios.push({ linea: i + 1, producto: p, datos: unido, campos, avisos: avisosProducto(unido) })
  })
  return r
}

/** Una línea en el formato, para copiar productos y pedir que se revisen */
export function lineaDe(p: Producto): string {
  const n = p.por100
  return [p.nombre, p.marca ?? '', p.supermercado ?? '', p.codigo ?? '', p.unidad, num(n.kcal), num(n.proteinas), num(n.hidratos), num(n.azucares), num(n.grasas), num(n.fibra), num(n.sal), textoRacion(p.racion)].join(' | ')
}

/** Instrucciones para pedir a Claude los productos en el formato de la app */
export function instruccionesClaude(supermercados: string[]): string {
  const donde = supermercados.length ? `Compro en ${supermercados.join(', ')}.` : 'Compro en supermercados de España.'
  return [
    'Necesito los valores nutricionales de los productos que compro para apuntarlos en mi app de comida.',
    donde,
    '',
    'Te paso la lista de productos (con marca si la sé). Devuélvemelos en un bloque de texto, un producto por línea y con este formato exacto, separado por barras verticales:',
    '',
    COLUMNAS.join(' | '),
    '',
    'Reglas:',
    '- Valores por 100 g o por 100 ml, como en la etiqueta. Decimales con coma.',
    '- Unidad: g o ml.',
    '- Código de barras: solo si lo conoces con seguridad; si no, déjalo vacío.',
    '- Azúcares, fibra y sal: vacío si no lo sabes.',
    '- Ración: la habitual, escrita así: 1 yogur = 125.',
    '- Sin cabecera, sin tabla de Markdown y sin texto antes ni después del bloque.',
    '- Si un valor es una estimación porque no tienes la etiqueta, dímelo aparte, después del bloque.',
    '',
    'Ejemplo:',
    'Yogur natural | Marca | Supermercado |  | g | 61 | 3,5 | 4,7 | 4,7 | 3,2 |  | 0,1 | 1 yogur = 125',
    '',
    'Productos:',
    '',
  ].join('\n')
}
