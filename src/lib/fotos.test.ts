import { describe, expect, it } from 'vitest'
import { crearArchivo, ErrorArchivo, validarArchivo } from '../datos/archivo'
import { reducir, validarFotos, type Foto } from './fotos'
import { basePrueba } from './perfilPrueba'

const JPEG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ=='
const foto = (id: string, fecha: string): Foto => ({ id, fecha, datos: JPEG, miniatura: JPEG })

describe('fotos de progreso', () => {
  it('reduce el lado mayor sin ampliar las pequeñas', () => {
    expect(reducir(4032, 3024, 1280)).toEqual({ ancho: 1280, alto: 960 })
    expect(reducir(3024, 4032, 240)).toEqual({ ancho: 180, alto: 240 })
    expect(reducir(800, 600, 1280)).toEqual({ ancho: 800, alto: 600 })
  })

  it('valida las fotos de un archivo y las ordena de la más reciente a la más antigua', () => {
    expect(validarFotos([foto('a', '2026-11-01'), foto('b', '2026-12-01')])?.map((f) => f.id)).toEqual(['b', 'a'])
    // Sin miniatura, usa la foto
    expect(validarFotos([{ id: 'a', fecha: '2026-11-01', datos: JPEG }])?.[0].miniatura).toBe(JPEG)
    expect(validarFotos('no')).toBeNull()
    // Las mal formadas se dejan fuera sin bloquear las demás (v0.7.1)
    expect(validarFotos([{ ...foto('a', '2026-11-01'), datos: 'https://ejemplo.com/a.jpg' }, foto('b', '2026-11-02')])?.map((f) => f.id)).toEqual(['b'])
    expect(validarFotos([{ ...foto('a', '1/11/2026') }])).toEqual([])
  })

  it('el archivo trae las fotos solo si se eligieron al exportar; las que no se pueden leer se quedan fuera', () => {
    const base = crearArchivo(basePrueba())
    expect(validarArchivo(JSON.parse(JSON.stringify(base))).fotos).toBeUndefined()
    const con = validarArchivo(JSON.parse(JSON.stringify({ ...base, fotos: [foto('a', '2026-11-01'), { id: 'b' }] })))
    expect(con.fotos?.map((f) => f.id)).toEqual(['a'])
    expect(() => validarArchivo({ ...base, fotos: 'no' })).toThrow(ErrorArchivo)
  })
})
