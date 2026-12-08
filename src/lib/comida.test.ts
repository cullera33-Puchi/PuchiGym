import { describe, expect, it } from 'vitest'
import {
  alternarFavorito,
  apuntar,
  borrarDatosPrueba,
  cambiarApunte,
  configurarComida,
  copiarApuntes,
  guardarHabitual,
  guardarProducto,
  hayDatosPrueba,
  importarProductos,
  quitarProducto,
} from '../datos/operaciones'
import { migrar, problemaDeForma, validarArchivo } from '../datos/archivo'
import { crearDatosPrueba } from './datosPrueba'
import { productosFrescos } from './frescos'
import { apunteDe, apuntesMomento, buscarProductos, calcularObjetivo, HORA_MOMENTO, mediaKcal, MOMENTOS, momentoDeHora, NOMBRE_MOMENTO, objetivoComida, recientes, textoCantidad, totalesDia, valoresDe } from './nutricion'
import { avisosProducto, instruccionesClaude, leerPegado, lineaDe, noRompePorNombre } from './pegarProductos'
import { basePrueba } from './perfilPrueba'
import { nombreSupermercado } from './supermercados'
import { VERSION_ESQUEMA, type AjustesComida, type BaseDatos, type Momento, type Producto } from './tipos'

const HOY = '2026-12-07'
const AHORA = '2026-12-07T10:00:00.000Z'

const comida = (c: Partial<AjustesComida> = {}): Omit<AjustesComida, 'creado'> => ({
  sexo: 'mujer',
  nacimiento: 1996,
  altura_cm: 165,
  actividad: 'moderada',
  ritmo_kg: 0.5,
  proteina_g_kg: 1.6,
  kcal_manual: null,
  supermercados: [],
  ajuste: null,
  ...c,
})

/** Base con la comida configurada y un peso */
function conComida(c: Partial<AjustesComida> = {}, kg = 80): BaseDatos {
  return configurarComida(basePrueba({ pesadas: [{ id: 'p1', fecha: HOY, kg, cintura: null }] }), comida(c), AHORA)
}

const fresco = (db: BaseDatos, id: string) => db.productos.find((p) => p.id === `fresco-${id}`) as Producto

describe('objetivo de calorías (Mifflin-St Jeor)', () => {
  it('gasto en reposo por la actividad menos el déficit del ritmo', () => {
    // 10·80 + 6,25·165 − 5·30 − 161 = 1.520,25; por 1,55 = 2.356,4; menos 550 (0,5 kg a la semana)
    const o = calcularObjetivo({ ...comida(), creado: AHORA }, 80, null, HOY)
    expect(o.edad).toBe(30)
    expect(o.reposo).toBe(1520)
    expect(o.total).toBe(2356)
    expect(o.kcal).toBe(1810)
    expect(o.fase).toBe('bajar')
    expect(o.proteinas).toBe(128)
    expect(o.limitado).toBeNull()
    // Con menos gasto, los 550 pasarían del 25 %: se queda en el 25 %
    expect(calcularObjetivo({ ...comida({ actividad: 'ligera' }), creado: AHORA }, 70, null, HOY)).toMatchObject({ kcal: 1460, limitado: 'deficit' })
  })

  it('el déficit no pasa del 25 % ni el objetivo baja del mínimo', () => {
    const grande = calcularObjetivo({ ...comida({ sexo: 'hombre', nacimiento: 1976, altura_cm: 180, actividad: 'moderada', ritmo_kg: 0.75 }), creado: AHORA }, 95, null, HOY)
    expect(grande.limitado).toBe('deficit')
    expect(grande.kcal).toBe(Math.round((grande.total * 0.75) / 10) * 10)
    const minimo = calcularObjetivo({ ...comida({ nacimiento: 1966, altura_cm: 155, actividad: 'sedentaria', ritmo_kg: 0.75 }), creado: AHORA }, 60, null, HOY)
    expect(minimo.kcal).toBe(1200)
    expect(minimo.limitado).toBe('minimo')
  })

  it('con el peso objetivo alcanzado o sin ritmo, mantener; a mano manda lo escrito', () => {
    expect(calcularObjetivo({ ...comida(), creado: AHORA }, 80, 82, HOY)).toMatchObject({ fase: 'mantener', kcal: 2360 })
    expect(calcularObjetivo({ ...comida({ ritmo_kg: 0 }), creado: AHORA }, 70, null, HOY).fase).toBe('mantener')
    expect(calcularObjetivo({ ...comida({ kcal_manual: 1800 }), creado: AHORA }, 70, null, HOY)).toMatchObject({ kcal: 1800, manual: true })
  })

  it('sin configurar o sin peso no hay objetivo', () => {
    expect(objetivoComida(basePrueba(), HOY)).toBeNull()
    expect(objetivoComida(configurarComida(basePrueba(), comida(), AHORA), HOY)).toBeNull()
    expect(objetivoComida(conComida(), HOY)?.kcal).toBe(1810)
  })
})

describe('alimentos frescos', () => {
  const frescos = productosFrescos(AHORA)
  it('más de 100, sin repetir y con valores válidos', () => {
    expect(frescos.length).toBeGreaterThanOrEqual(100)
    expect(new Set(frescos.map((p) => p.id)).size).toBe(frescos.length)
    expect(new Set(frescos.map((p) => p.nombre)).size).toBe(frescos.length)
  })
  it('las kcal cuadran con los nutrientes (salvo las bebidas con alcohol)', () => {
    expect(frescos.filter((p) => avisosProducto(p).length).map((p) => p.nombre)).toEqual([])
  })
  it('agua, café solo, té e infusiones no rompen el ayuno', () => {
    expect(frescos.filter((p) => p.no_rompe_ayuno).map((p) => p.id)).toEqual(['fresco-agua', 'fresco-cafe-solo', 'fresco-te', 'fresco-infusion'])
  })
  it('se cargan al configurar la comida, una sola vez', () => {
    const db = conComida()
    expect(db.productos.length).toBe(frescos.length)
    const otra = configurarComida(guardarProducto(db, { ...fresco(db, 'manzana'), por100: { ...fresco(db, 'manzana').por100, kcal: 50 } }), comida({ ritmo_kg: 0.25 }), AHORA)
    expect(otra.productos.length).toBe(frescos.length)
    expect(fresco(otra, 'manzana').por100.kcal).toBe(50)
    expect(otra.comida?.ritmo_kg).toBe(0.25)
  })
})

describe('lo apuntado', () => {
  it('valores por cantidad y totales del día', () => {
    const db0 = conComida()
    const yogur = fresco(db0, 'yogur-natural')
    expect(valoresDe(yogur, 125)).toEqual({ kcal: 76, proteinas: 4.4, hidratos: 5.9, grasas: 4 })
    const a = apunteDe(yogur, 250, { id: 'a1', fecha: HOY, hora: '08:10', momento: 'desayuno' })
    const db = apuntar(db0, [a, apunteDe(fresco(db0, 'platano'), 120, { id: 'a2', fecha: HOY, hora: '08:15', momento: 'desayuno' })])
    expect(totalesDia(db, HOY)).toEqual({ kcal: 153 + 107, proteinas: Math.round(8.8 + 1.3), hidratos: Math.round(11.8 + 24), grasas: Math.round(8 + 0.4), apuntes: 2 })
    expect(mediaKcal(db, '2026-12-01', HOY)).toEqual({ media: 260, dias: 1 })
    expect(recientes(db).map((p) => p.id)).toEqual(['fresco-platano', 'fresco-yogur-natural'])
    expect(textoCantidad(125, 'g', yogur.racion)).toBe('1 yogur (125 g)')
    expect(textoCantidad(250, 'g', yogur.racion)).toBe('250 g')
  })

  it('tentempié (v0.12.0): entre el desayuno y la comida, con su hora, y se apunta, se mueve y se repite como los demás', () => {
    expect(MOMENTOS.slice(0, 3)).toEqual(['desayuno', 'tentempie', 'comida'])
    expect(NOMBRE_MOMENTO.tentempie).toBe('Tentempié')
    expect(HORA_MOMENTO.tentempie > HORA_MOMENTO.desayuno && HORA_MOMENTO.tentempie < HORA_MOMENTO.comida).toBe(true)
    const db0 = conComida()
    const db = apuntar(db0, [apunteDe(fresco(db0, 'mandarina'), 140, { id: 't', fecha: HOY, hora: '11:30', momento: 'tentempie' })])
    expect(apuntesMomento(db, HOY, 'tentempie').map((a) => a.id)).toEqual(['t'])
    expect(apuntesMomento(cambiarApunte(db, 't', { momento: 'merienda' }), HOY, 'tentempie')).toEqual([])
  })

  it('momento según la hora', () => {
    expect(momentoDeHora('08:30')).toBe('desayuno')
    expect(momentoDeHora('11:30')).toBe('tentempie')
    expect(momentoDeHora('12:45')).toBe('comida')
    expect(momentoDeHora('03:00')).toBe('otros')
    expect(momentoDeHora('14:00')).toBe('comida')
    expect(momentoDeHora('18:00')).toBe('merienda')
    expect(momentoDeHora('21:30')).toBe('cena')
  })

  it('cambiar la cantidad recalcula; copiar repite el día; datos no válidos no se guardan', () => {
    const db0 = conComida()
    const db = apuntar(db0, [apunteDe(fresco(db0, 'huevo'), 55, { id: 'h', fecha: '2026-12-06', hora: '20:30', momento: 'cena' })])
    const c = cambiarApunte(db, 'h', { cantidad: 110 })
    expect(c.apuntes[0]).toMatchObject({ cantidad: 110, kcal: 157 })
    const copia = copiarApuntes(c, c.apuntes, HOY)
    expect(copia.apuntes).toHaveLength(2)
    expect(copia.apuntes[1]).toMatchObject({ fecha: HOY, hora: '20:30', kcal: 157 })
    expect(copia.apuntes[1].id).not.toBe('h')
    expect(() => cambiarApunte(db, 'h', { cantidad: 0 })).toThrow('cantidad')
    expect(() => apuntar(db, [{ ...db.apuntes[0], id: 'x', hora: '25:00' }])).toThrow('hora')
    expect(() => apuntar(db, [{ ...db.apuntes[0], id: 'x', momento: 'almuerzo' as Momento }])).toThrow('Momento')
    expect(() => apuntar(db, [{ ...db.apuntes[0], id: 'x', producto_id: 'no-existe' }])).toThrow('producto')
  })

  it('corregir un producto pregunta por lo ya apuntado', () => {
    const db0 = conComida()
    const pan = fresco(db0, 'pan')
    const db = apuntar(db0, [apunteDe(pan, 100, { id: 'p', fecha: HOY, hora: '14:00', momento: 'comida' })])
    const corregido = { ...pan, por100: { ...pan.por100, kcal: 250 } }
    expect(guardarProducto(db, corregido).apuntes[0].kcal).toBe(270)
    expect(guardarProducto(db, corregido, { recalcular: true }).apuntes[0].kcal).toBe(250)
  })

  it('el código de barras no se repite y quitar un producto usado lo archiva', () => {
    const db0 = conComida()
    const a = guardarProducto(db0, { ...fresco(db0, 'skyr'), codigo: '8410000000001' })
    expect(() => guardarProducto(a, { ...fresco(a, 'kefir'), codigo: '8410000000001' })).toThrow('Skyr')
    const usado = apuntar(a, [apunteDe(fresco(a, 'skyr'), 150, { id: 's', fecha: HOY, hora: '17:00', momento: 'merienda' })])
    const conHabitual = guardarHabitual(usado, { id: 'm', nombre: 'Merienda', momento: 'merienda', items: [{ producto_id: 'fresco-skyr', cantidad: 150 }] })
    const quitado = quitarProducto(conHabitual, 'fresco-skyr')
    expect(fresco(quitado, 'skyr').archivado).toBe(true)
    expect(quitado.habituales).toEqual([])
    expect(buscarProductos(quitado.productos, 'skyr')).toEqual([])
    expect(quitarProducto(quitado, 'fresco-kefir').productos.some((p) => p.id === 'fresco-kefir')).toBe(false)
    expect(fresco(alternarFavorito(a, 'fresco-skyr'), 'skyr').favorito).toBe(true)
  })

  it('buscar sin acentos ni mayúsculas', () => {
    const db = conComida()
    expect(buscarProductos(db.productos, 'platano').map((p) => p.id)).toEqual(['fresco-platano'])
    expect(buscarProductos(db.productos, 'YOGUR griego').map((p) => p.id)).toEqual(['fresco-yogur-griego'])
  })

  it('una comida habitual necesita nombre y productos', () => {
    const db = conComida()
    expect(() => guardarHabitual(db, { id: 'x', nombre: ' ', momento: null, items: [] })).toThrow('nombre')
    expect(() => guardarHabitual(db, { id: 'x', nombre: 'Desayuno', momento: null, items: [] })).toThrow('producto')
    expect(guardarHabitual(db, { id: 'x', nombre: 'Desayuno', momento: 'desayuno', items: [{ producto_id: 'fresco-avena', cantidad: 40 }] }).habituales).toHaveLength(1)
  })
})

describe('pegar de Claude', () => {
  const base = () => conComida()

  it('lee las líneas, separa nuevos, cambios, iguales y errores', () => {
    const db = guardarProducto(base(), { ...fresco(base(), 'skyr'), marca: null })
    const texto = [
      'Nombre | Marca | Supermercado | Código de barras | g o ml | kcal | Proteínas | Hidratos | Azúcares | Grasas | Fibra | Sal | Ración',
      'Yogur natural | Marca A | mercadona | 8480000000001 | g | 61 | 3,5 | 4,7 | 4,7 | 3,2 |  | 0,1 | 1 yogur = 125',
      'Skyr natural |  |  |  | g | 63 | 11 | 3,9 | 3,9 | 0,2 |  | 0,1 | 1 tarrina = 150',
      'Skyr natural |  |  |  | g | 65 | 11 | 3,9 | 3,9 | 0,2 |  | 0,1 |',
      'Pan raro | | | | kg | 250 | 9 | 50 | | 2 | | |',
      'Galletas | | | | g | 450 | 7 | 70 | 80 | 15 | | |',
      'Agua mineral | Marca B | | | ml | 0 | 0 | 0 | 0 | 0 | | 0 | 1 botella = 500',
      'Sin columnas',
      '# comentario',
    ].join('\n')
    const r = leerPegado(texto, db.productos)
    expect(r.nuevos.map((n) => n.datos.nombre)).toEqual(['Yogur natural', 'Agua mineral'])
    expect(r.nuevos[0].datos).toMatchObject({ marca: 'Marca A', supermercado: 'Mercadona', codigo: '8480000000001', racion: { nombre: '1 yogur', cantidad: 125 } })
    expect(r.nuevos[1].datos.no_rompe_ayuno).toBe(true)
    expect(r.iguales).toBe(1)
    expect(r.errores.map((e) => e.linea)).toEqual([4, 5, 6])
    expect(r.errores[0].error).toContain('repetido')
    expect(r.errores[1].error).toContain('unidad')
    expect(r.errores[2].error).toContain('azúcares')
  })

  it('un cambio enseña antes y después y lo vacío no borra lo que había', () => {
    const db = base()
    const r = leerPegado('Skyr natural | Marca S |  |  | g | 66 | 11 | 4 |  | 0,2 |  |  |', db.productos.map((p) => (p.id === 'fresco-skyr' ? { ...p, marca: 'Marca S' } : p)))
    expect(r.cambios).toHaveLength(1)
    expect(r.cambios[0].campos).toEqual([
      { campo: 'kcal', antes: '63', despues: '66' },
      { campo: 'Hidratos', antes: '3,9', despues: '4' },
    ])
    expect(r.cambios[0].datos.por100.sal).toBe(0.1)
    expect(r.cambios[0].datos.racion).toEqual({ nombre: '1 tarrina', cantidad: 150 })
  })

  it('aplicar lo pegado da de alta y corrige', () => {
    const db = base()
    const r = leerPegado(['Tortitas de maíz | Marca T | Lidl |  | g | 380 | 8 | 80 | 0,5 | 3 | 3 | 0,1 | 1 tortita = 8', 'Skyr natural |  |  |  | g | 66 | 11 | 4 | 4 | 0,2 |  | 0,1 |'].join('\n'), db.productos)
    const d = importarProductos(db, r, AHORA)
    const tortitas = d.productos.find((p) => p.nombre === 'Tortitas de maíz')
    expect(tortitas).toMatchObject({ origen: 'claude', revisado: false, supermercado: 'Lidl' })
    expect(fresco(d, 'skyr')).toMatchObject({ origen: 'claude', por100: { kcal: 66 } })
  })

  it('tabla de Markdown, viñetas y supermercados del catálogo', () => {
    const r = leerPegado(['| Nombre | Marca |', '|---|---|', '- Zumo | | Dia | | ml | 45 | 0,7 | 10 | 8,4 | 0,2 | | | 1 vaso = 200'].join('\n'), [])
    expect(r.nuevos).toHaveLength(1)
    expect(r.nuevos[0].datos.supermercado).toBe('Dia')
    expect(nombreSupermercado('bon area')).toBe('BonÀrea')
    expect(nombreSupermercado('Super Pepe')).toBe('Super Pepe')
  })

  it('no rompe el ayuno solo lo que no tiene calorías y es agua, café, té o infusión', () => {
    expect(noRompePorNombre('Café solo', 2)).toBe(true)
    expect(noRompePorNombre('Café con leche', 35)).toBe(false)
    expect(noRompePorNombre('Té verde', 1)).toBe(true)
    expect(noRompePorNombre('Tomate', 18)).toBe(false)
  })

  it('las instrucciones llevan el formato y los supermercados elegidos; una línea vuelve igual', () => {
    expect(instruccionesClaude(['Dia', 'Condis'])).toContain('Compro en Dia, Condis.')
    const db = base()
    const r = leerPegado(lineaDe(fresco(db, 'yogur-natural')), db.productos)
    expect(r.iguales).toBe(1)
  })
})

describe('datos y archivo (esquema 5)', () => {
  it('un archivo del esquema 4 se adapta sin comida', () => {
    const viejo = { ...basePrueba(), esquema: 4 } as Partial<BaseDatos>
    for (const k of ['comida', 'productos', 'apuntes', 'habituales', 'ayuno', 'marcas_ayuno'] as const) delete viejo[k]
    const d = migrar(viejo)
    expect(d).toMatchObject({ esquema: VERSION_ESQUEMA, comida: null, productos: [], apuntes: [], habituales: [], marcas_ayuno: [] })
    expect(d.ayuno.activo).toBe(false)
  })

  it('un apunte o un producto incompleto no se importa', () => {
    const db = conComida()
    expect(problemaDeForma({ ...db, apuntes: [{ id: 'a' } as never] })).toContain('apunte')
    expect(problemaDeForma({ ...db, productos: [{ id: 'p', nombre: 'x' } as never] })).toContain('producto')
    expect(problemaDeForma({ ...db, marcas_ayuno: [{ id: 'm', tipo: 'otro', momento: AHORA } as never] })).toContain('ayuno')
    expect(problemaDeForma(db)).toBeNull()
    expect(() => validarArchivo({ app: 'PuchiGym', formato: 1, esquema: 5, datos: { ...db, comida: { sexo: 'x' } } })).toThrow('comida')
  })

  it('datos de prueba de comida: solo con la comida configurada, y se borran de una vez', () => {
    expect(crearDatosPrueba(basePrueba(), HOY).apuntes).toEqual([])
    const db = conComida()
    const conPrueba = crearDatosPrueba(db, HOY)
    expect(conPrueba.apuntes.length).toBeGreaterThan(40)
    expect(conPrueba.apuntes.every((a) => a.prueba && a.fecha < HOY)).toBe(true)
    // Cubren todos los momentos del día salvo «Otros», también el tentempié (v0.12.0)
    expect(new Set(conPrueba.apuntes.map((a) => a.momento))).toEqual(new Set(MOMENTOS.filter((m) => m !== 'otros')))
    expect(hayDatosPrueba(conPrueba)).toBe(true)
    expect(borrarDatosPrueba(conPrueba).apuntes).toEqual([])
    expect(borrarDatosPrueba(conPrueba).productos.length).toBe(db.productos.length)
  })
})
