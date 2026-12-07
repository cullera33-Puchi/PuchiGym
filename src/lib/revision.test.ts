import { describe, expect, it } from 'vitest'
import { crearProducto, importarProductos } from '../datos/operaciones'
import { etiquetasResueltas, esDe } from './etiquetas'
import { productoPorCodigo } from './openFoodFacts'
import { leerPegado, type DatosProducto } from './pegarProductos'
import { dejarPendiente, completarPendiente, hayPendiente, tomarPendiente } from './pendiente'
import { basePrueba } from './perfilPrueba'
import { dudosos, motivosDe, textoEtiqueta, textoRevision } from './revisionProductos'
import type { Producto } from './tipos'

const AHORA = '2026-12-07T10:00:00.000Z'
const datos = (c: Partial<DatosProducto> = {}): DatosProducto => ({
  nombre: 'Galletas de avena',
  marca: 'Marca',
  supermercado: null,
  codigo: '4006381333931',
  unidad: 'g',
  por100: { kcal: 450, proteinas: 8, hidratos: 65, azucares: 20, grasas: 17, fibra: 6, sal: 0.5 },
  racion: null,
  no_rompe_ayuno: false,
  ...c,
})
const producto = (c: Partial<DatosProducto> = {}, origen: Producto['origen'] = 'mano', id?: string): Producto => crearProducto(datos(c), origen, AHORA, id)

describe('productos dudosos', () => {
  it('señala kcal que no cuadran, datos que faltan en lo envasado, solo calorías y Open Food Facts sin comprobar', () => {
    expect(motivosDe(producto())).toEqual([])
    expect(motivosDe(producto({ por100: { ...datos().por100, kcal: 200 } }))).toEqual(['las kcal no cuadran con los nutrientes'])
    expect(motivosDe(producto({ por100: { ...datos().por100, fibra: null, sal: null } }))).toEqual(['faltan fibra y sal'])
    // Lo casero sin marca ni código no tiene por qué traer sal
    expect(motivosDe(producto({ marca: null, codigo: null, por100: { ...datos().por100, sal: null } }))).toEqual([])
    expect(motivosDe(producto({ por100: { kcal: 300, proteinas: 0, hidratos: 0, azucares: null, grasas: 0, fibra: null, sal: null }, marca: null, codigo: null }))).toEqual([
      'las kcal no cuadran con los nutrientes',
      'solo tiene las calorías',
    ])
    expect(motivosDe(producto({}, 'openfoodfacts'))).toEqual(['de Open Food Facts, sin comprobar con la etiqueta'])
  })
  it('deja fuera los frescos de referencia y lo archivado', () => {
    const mal = { por100: { ...datos().por100, kcal: 100 } }
    const lista = [producto(mal, 'frescos', 'a'), { ...producto(mal, 'mano', 'b'), archivado: true }, producto(mal, 'mano', 'c')]
    expect(dudosos(lista).map((d) => d.producto.id)).toEqual(['c'])
  })
})

describe('texto para Claude', () => {
  it('lleva los productos en el formato de pegar, los motivos como comentarios y las fotos en orden', () => {
    const p = producto({ por100: { ...datos().por100, fibra: null } })
    const t = textoRevision([{ producto: p, motivos: motivosDe(p) }], [{ codigo: '96385074', nombre: null, producto_id: null }, { codigo: null, nombre: null, producto_id: null }], ['Mercado'])
    expect(t).toContain('Compro en Mercado.')
    expect(t).toContain('# Galletas de avena: faltan fibra')
    expect(t).toContain('Galletas de avena | Marca |  | 4006381333931 | g | 450 |')
    expect(t).toContain('Etiqueta 1: código 96385074')
    expect(t).toContain('Etiqueta 2: sin nombre ni código')
    // Pegado de vuelta entero, las líneas de texto y los comentarios no molestan
    const r = leerPegado(t, [p])
    expect(r.errores).toEqual([])
    expect(r.iguales).toBe(1)
    expect(r.igualesIds).toEqual([p.id])
  })
  it('nombra cada foto con lo que se sabía', () => {
    expect(textoEtiqueta({ codigo: '1', nombre: 'Yogur', producto_id: null }, 3)).toBe('Etiqueta 3: Yogur, código 1')
  })
})

describe('fotos de etiquetas', () => {
  it('se casan con su producto por identificador, código (con ceros delante) o nombre', () => {
    expect(esDe({ producto_id: 'x', codigo: null, nombre: null }, { id: 'x', codigo: null, nombre: 'Otro' })).toBe(true)
    expect(esDe({ producto_id: null, codigo: '0036000291452', nombre: null }, { codigo: '036000291452', nombre: 'Otro' })).toBe(true)
    expect(esDe({ producto_id: null, codigo: null, nombre: 'Galletas de Avena' }, { codigo: null, nombre: 'galletas de avena' })).toBe(true)
    expect(esDe({ producto_id: null, codigo: null, nombre: null }, { codigo: null, nombre: '' })).toBe(false)
    const e = [
      { id: '1', codigo: '4006381333931', nombre: null, producto_id: null },
      { id: '2', codigo: null, nombre: 'Pan', producto_id: null },
    ]
    expect(etiquetasResueltas(e, [{ codigo: '4006381333931', nombre: 'Galletas' }])).toEqual(['1'])
  })
  it('lo pegado de una foto queda con origen etiqueta y comprobado; lo demás, de Claude sin comprobar', () => {
    const db = basePrueba({ productos: [producto({}, 'openfoodfacts', 'p1')] })
    const r = leerPegado(
      ['Galletas de avena | Marca |  | 4006381333931 | g | 440 | 8 | 65 | 20 | 16 | 6 | 0,5 |', 'Pan de molde | Otra |  | 96385074 | g | 250 | 9 | 45 | 4 | 3 | 4 | 1,1 |', 'Leche | X |  |  | ml | 46 | 3,1 | 4,7 | 4,7 | 1,6 |  | 0,1 |'].join('\n'),
      db.productos,
    )
    const fotos = [{ codigo: '96385074', nombre: null, producto_id: null }]
    const d = importarProductos(db, r, AHORA, { deEtiqueta: (x, id) => fotos.some((e) => esDe(e, { id, codigo: x.codigo, nombre: x.nombre })) || id === 'p1' })
    const porNombre = (n: string) => d.productos.find((p) => p.nombre === n)
    expect(porNombre('Galletas de avena')).toMatchObject({ origen: 'etiqueta', revisado: true })
    expect(porNombre('Pan de molde')).toMatchObject({ origen: 'etiqueta', revisado: true })
    expect(porNombre('Leche')).toMatchObject({ origen: 'claude', revisado: false })
  })
})

describe('escanear', () => {
  it('encuentra el producto por código, primero lo que no está archivado', () => {
    const lista = [{ ...producto({}, 'mano', 'a'), archivado: true }, producto({}, 'mano', 'b'), producto({ codigo: '96385074' }, 'mano', 'c')]
    expect(productoPorCodigo(lista, '4006381333931')?.id).toBe('b')
    expect(productoPorCodigo(lista, '00096385074')?.id).toBe('c')
    expect(productoPorCodigo(lista, '036000291452')).toBeNull()
  })
  it('el apunte a medias vuelve solo si se guardó el producto, y una sola vez', () => {
    dejarPendiente({ fecha: '2026-12-07', momento: 'cena', hora: '21:00' })
    expect(hayPendiente()).toBe(true)
    expect(tomarPendiente()).toBeNull()
    expect(hayPendiente()).toBe(false)
    dejarPendiente({ fecha: '2026-12-07', momento: 'cena', hora: '21:00' })
    completarPendiente('p1')
    expect(tomarPendiente()).toEqual({ fecha: '2026-12-07', momento: 'cena', hora: '21:00', producto_id: 'p1' })
    expect(tomarPendiente()).toBeNull()
  })
})
