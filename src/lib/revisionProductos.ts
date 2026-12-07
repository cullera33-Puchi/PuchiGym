/**
 * «Revisar con Claude» (v0.9.0): la app señala los productos dudosos (calorías que no cuadran con los
 * nutrientes, datos que faltan en lo envasado, lo de Open Food Facts sin comprobar) y prepara el texto para
 * Claude con esos productos en el formato de «Pegar de Claude» y la lista de fotos de etiquetas que van con él.
 * La respuesta vuelve por «Pegar de Claude», que enseña qué cambia antes de guardar.
 */
import type { DatosEtiqueta } from './etiquetas'
import { avisosProducto, COLUMNAS, lineaDe } from './pegarProductos'
import type { Producto } from './tipos'

export interface Dudoso {
  producto: Producto
  motivos: string[]
}

const enumerar = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}`)

/** Por qué un producto merece una revisión (vacío si nada) */
export function motivosDe(p: Producto): string[] {
  const motivos: string[] = []
  if (avisosProducto(p).length) motivos.push('las kcal no cuadran con los nutrientes')
  // Lo envasado trae azúcares, fibra y sal en la etiqueta; lo casero o a granel, no siempre
  if (p.codigo || p.marca) {
    const faltan = (
      [
        ['azúcares', p.por100.azucares],
        ['fibra', p.por100.fibra],
        ['sal', p.por100.sal],
      ] as const
    )
      .filter(([, v]) => v === null)
      .map(([n]) => n)
    if (faltan.length) motivos.push(`faltan ${enumerar(faltan)}`)
  }
  if (p.por100.kcal > 0 && p.por100.proteinas === 0 && p.por100.hidratos === 0 && p.por100.grasas === 0) motivos.push('solo tiene las calorías')
  if (p.origen === 'openfoodfacts' && !p.revisado) motivos.push('de Open Food Facts, sin comprobar con la etiqueta')
  return motivos
}

/** Productos propios (no los frescos de referencia) que merecen revisión, de más a menos motivos */
export function dudosos(productos: Producto[]): Dudoso[] {
  return productos
    .filter((p) => p.origen !== 'frescos' && !p.archivado)
    .map((p) => ({ producto: p, motivos: motivosDe(p) }))
    .filter((d) => d.motivos.length)
    .sort((a, b) => b.motivos.length - a.motivos.length || a.producto.nombre.localeCompare(b.producto.nombre, 'es'))
}

/** Cómo se nombra una foto en el texto: lo que se sabía del producto al hacerla */
export function textoEtiqueta(e: DatosEtiqueta, n: number): string {
  const partes = [e.nombre?.trim(), e.codigo ? `código ${e.codigo}` : null].filter(Boolean)
  return `Etiqueta ${n}: ${partes.length ? partes.join(', ') : 'sin nombre ni código; usa el nombre que ponga en el envase'}`
}

/**
 * El texto para Claude. Las líneas de productos van en el formato de «Pegar de Claude» y los motivos, en
 * comentarios que empiezan por #, para que la respuesta se pueda pegar entera sin que molesten
 */
export function textoRevision(productos: Dudoso[], etiquetas: DatosEtiqueta[], supermercados: string[]): string {
  const donde = supermercados.length ? `Compro en ${supermercados.join(', ')}.` : 'Compro en supermercados de España.'
  const l = [
    'Revisa los valores nutricionales de los productos de mi app de comida y corrige lo que esté mal o falte.',
    donde,
    '',
    'Devuélvemelos en un bloque de texto, un producto por línea y con este formato exacto, separado por barras verticales:',
    '',
    COLUMNAS.join(' | '),
    '',
    'Reglas:',
    '- Valores por 100 g o por 100 ml, como en la etiqueta. Decimales con coma.',
    '- Deja el nombre, la marca y el código de barras como te los paso, para que la app reconozca el producto.',
    '- Azúcares, fibra y sal: vacío si no lo sabes.',
    '- Ración: la habitual, escrita así: 1 yogur = 125.',
    '- Sin cabecera, sin tabla de Markdown y sin texto antes ni después del bloque.',
    '- Si un valor es una estimación, dímelo aparte, después del bloque.',
  ]
  if (etiquetas.length)
    l.push(
      '- Te mando fotos de la tabla nutricional de algunos productos. Usa los valores de la foto y devuelve una línea por foto, con el código de barras que te indico. Si una foto no se lee bien, dímelo aparte.',
    )
  if (productos.length) {
    l.push('', 'Productos a revisar (en las líneas con # te digo qué me parece dudoso):', '')
    for (const d of productos) {
      if (d.motivos.length) l.push(`# ${d.producto.nombre}: ${enumerar(d.motivos)}`)
      l.push(lineaDe(d.producto))
    }
  }
  if (etiquetas.length) {
    l.push('', `Fotos de etiquetas (van adjuntas, en este orden):`, '')
    etiquetas.forEach((e, i) => l.push(textoEtiqueta(e, i + 1)))
  }
  return l.join('\n')
}
