import { describe, expect, it } from 'vitest'
import { copiasSobrantes, type MetaCopia } from './copias'

const copia = (creada: string, tipo: MetaCopia['tipo'] = 'diaria'): MetaCopia => ({ clave: `${creada}#${tipo}`, tipo, creada, dia: creada.slice(0, 10), version: '0.3.0', sesiones: 1, pesadas: 1 })

describe('copias de seguridad', () => {
  it('se guardan las de los 3 últimos días y las anteriores se borran', () => {
    const lista = ['2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07'].map((d) => copia(`${d}T08:00:00.000Z`))
    expect(copiasSobrantes(lista, '2026-12-07')).toEqual(['2026-12-04T08:00:00.000Z#diaria', '2026-12-03T08:00:00.000Z#diaria'])
  })

  it('cuentan todos los tipos, también varias del mismo día', () => {
    const lista = [copia('2026-12-07T08:00:00.000Z'), copia('2026-12-07T09:00:00.000Z', 'manual'), copia('2026-12-07T10:00:00.000Z', 'antes de importar'), copia('2026-12-01T10:00:00.000Z', 'manual')]
    expect(copiasSobrantes(lista, '2026-12-07')).toEqual(['2026-12-01T10:00:00.000Z#manual'])
  })

  it('tras días sin abrir la app queda al menos la más reciente', () => {
    const lista = [copia('2026-11-20T08:00:00.000Z'), copia('2026-11-21T08:00:00.000Z')]
    expect(copiasSobrantes(lista, '2026-12-07')).toEqual(['2026-11-20T08:00:00.000Z#diaria'])
  })

  it('nunca más de 10', () => {
    const lista = Array.from({ length: 12 }, (_, i) => copia(`2026-12-07T${String(i + 8).padStart(2, '0')}:00:00.000Z`, 'manual'))
    expect(copiasSobrantes(lista, '2026-12-07')).toHaveLength(2)
  })
})
