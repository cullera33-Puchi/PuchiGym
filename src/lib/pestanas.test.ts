import { describe, expect, it } from 'vitest'
import { alNavegar, conAltura, destinoPestana, destinoVolver, esRaiz, estadoInicial, pestanaDeRuta, type EstadoPestanas } from './pestanas'

const ir = (e: EstadoPestanas, ruta: string, tipo: 'PUSH' | 'REPLACE' | 'POP' = 'PUSH', estado?: unknown) => alNavegar(e, ruta, tipo, estado).estado

describe('pestañas con memoria', () => {
  it('reconoce la pestaña de cada ruta', () => {
    expect(pestanaDeRuta('/')).toBe('hoy')
    expect(pestanaDeRuta('/entrenar/programa/x')).toBe('entrenar')
    expect(pestanaDeRuta('/comida/productos?buscar=a')).toBe('comida')
    expect(pestanaDeRuta('/peso')).toBe('peso')
    expect(pestanaDeRuta('/progreso/logros')).toBe('progreso')
    expect(pestanaDeRuta('/ajustes/copias')).toBeNull()
    expect(pestanaDeRuta('/pesos')).toBeNull()
    expect(esRaiz('/comida')).toBe(true)
    expect(esRaiz('/comida/productos')).toBe(false)
  })

  it('cada pestaña recuerda su última pantalla y su altura', () => {
    let e = estadoInicial('/')
    e = ir(e, '/entrenar', 'REPLACE')
    e = ir(e, '/entrenar/programas')
    e = conAltura(e, 640)
    e = ir(e, '/peso', 'REPLACE')
    expect(e.activa).toBe('peso')
    const d = destinoPestana(e, 'entrenar', '/peso')
    expect(d).toMatchObject({ ruta: '/entrenar/programas', y: 640 })
    const r = alNavegar(e, d!.ruta, 'REPLACE')
    expect(r.y).toBe(640)
    expect(r.estado.activa).toBe('entrenar')
    expect(r.estado.pilas.entrenar.map((x) => x.ruta)).toEqual(['/entrenar', '/entrenar/programas'])
  })

  it('volver recorre solo la pestaña activa', () => {
    let e = estadoInicial('/')
    e = ir(e, '/ajustes', 'PUSH', { atras: 'Hoy' })
    e = ir(e, '/progreso', 'REPLACE')
    e = ir(e, '/progreso/logros')
    expect(destinoVolver(e, '/progreso/logros').ruta).toBe('/progreso')
    // En la raíz de Progreso no hay a dónde volver: se queda en la pestaña
    e = ir(e, '/progreso', 'REPLACE')
    expect(destinoVolver(e, '/progreso').ruta).toBe('/progreso')
    // Hoy sigue con Ajustes encima y su estado
    const hoy = destinoPestana(e, 'hoy', '/progreso')
    expect(hoy).toMatchObject({ ruta: '/ajustes', estado: { atras: 'Hoy' } })
  })

  it('Ajustes se apila en la pestaña desde la que se abre', () => {
    let e = estadoInicial('/progreso')
    e = ir(e, '/ajustes', 'PUSH', { atras: 'Progreso' })
    e = ir(e, '/ajustes/copias')
    expect(e.activa).toBe('progreso')
    expect(destinoVolver(e, '/ajustes/copias').ruta).toBe('/ajustes')
    expect(destinoVolver(ir(e, '/ajustes', 'REPLACE'), '/ajustes')).toMatchObject({ ruta: '/progreso' })
  })

  it('tocar la pestaña activa lleva a su raíz y, en la raíz, sube al principio', () => {
    let e = estadoInicial('/')
    e = ir(e, '/entrenar', 'REPLACE')
    e = ir(e, '/entrenar/ejercicios')
    e = ir(e, '/entrenar/ejercicio/flexiones')
    expect(destinoPestana(e, 'entrenar', '/entrenar/ejercicio/flexiones')?.ruta).toBe('/entrenar')
    e = ir(e, '/entrenar', 'REPLACE')
    expect(e.pilas.entrenar).toHaveLength(1)
    expect(destinoPestana(e, 'entrenar', '/entrenar')).toBeNull()
  })

  it('un enlace a otra pestaña cambia de pestaña sin tocar la pila de la de origen', () => {
    let e = estadoInicial('/')
    e = ir(e, '/ajustes')
    e = ir(e, '/peso')
    expect(e.activa).toBe('peso')
    expect(e.pilas.hoy.map((x) => x.ruta)).toEqual(['/', '/ajustes'])
    e = ir(e, '/entrenar/programas')
    expect(e.pilas.entrenar.map((x) => x.ruta)).toEqual(['/entrenar', '/entrenar/programas'])
  })

  it('al salir de una pantalla completa se vuelve a lo último de la pestaña', () => {
    let e = estadoInicial('/')
    e = ir(e, '/entrenar', 'REPLACE')
    e = ir(e, '/entrenar/programa/a')
    // El entreno va fuera de la estructura y no se apila
    expect(destinoVolver(e, '/entreno/a1').ruta).toBe('/entrenar/programa/a')
    // Abierta directamente en el entreno (iOS recargó la app ahí): al salir, a Hoy
    expect(destinoVolver(estadoInicial('/entreno/a1'), '/entreno/a1').ruta).toBe('/')
  })

  it('abrir la app en una pantalla interior deja su raíz debajo', () => {
    const e = estadoInicial('/entrenar/programas')
    expect(e.activa).toBe('entrenar')
    expect(destinoVolver(e, '/entrenar/programas').ruta).toBe('/entrenar')
    // Una pantalla compartida abierta de primeras usa el destino que indique
    const a = estadoInicial('/ajustes/copias')
    expect(destinoVolver(a, '/ajustes/copias', '/ajustes').ruta).toBe('/ajustes')
    expect(destinoVolver(a, '/ajustes/copias').ruta).toBe('/')
  })

  it('la misma pantalla con otra búsqueda no se apila y se recuerda', () => {
    let e = estadoInicial('/')
    e = ir(e, '/comida?vista=ayuno')
    expect(e.pilas.comida.map((x) => x.ruta)).toEqual(['/comida?vista=ayuno'])
    e = ir(e, '/comida', 'PUSH')
    e = ir(e, '/comida?vista=ayuno', 'PUSH')
    expect(e.pilas.comida.map((x) => x.ruta)).toEqual(['/comida?vista=ayuno'])
    expect(destinoPestana(e, 'comida', '/comida?vista=ayuno')).toBeNull()
    e = ir(e, '/peso', 'REPLACE')
    expect(destinoPestana(e, 'comida', '/peso')?.ruta).toBe('/comida?vista=ayuno')
  })

  it('volver por el historial del navegador recorta la pila', () => {
    let e = estadoInicial('/')
    e = ir(e, '/entrenar', 'REPLACE')
    e = ir(e, '/entrenar/programas')
    e = ir(e, '/entrenar/programa/a')
    e = ir(e, '/entrenar/programas', 'POP')
    expect(e.pilas.entrenar.map((x) => x.ruta)).toEqual(['/entrenar', '/entrenar/programas'])
  })
})
