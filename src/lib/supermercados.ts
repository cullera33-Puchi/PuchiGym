/**
 * Cadenas de supermercados de España (v0.8.0). El usuario marca en la app las suyas: ninguna va marcada en el
 * código. Un producto también admite un supermercado que no esté en la lista.
 */
export const SUPERMERCADOS = [
  'Mercadona',
  'Carrefour',
  'Lidl',
  'Dia',
  'Alcampo',
  'Aldi',
  'Eroski',
  'Consum',
  'Caprabo',
  'Condis',
  'Bonpreu',
  'Esclat',
  'BonÀrea',
  'El Corte Inglés',
  'Hipercor',
  'Supercor',
  'Ahorramás',
  'Gadis',
  'Froiz',
  'Alimerka',
  'BM',
  'Masymas',
  'Covirán',
  'Spar',
  'Familia',
  'Plusfresc',
  'Ametller Origen',
  'Veritas',
  'Lupa',
  'Hiperber',
  'Mercado o tienda de barrio',
] as const

const normal = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')

/** Nombre del catálogo que corresponde a un texto («mercadona», «DIA», «Bon Àrea»); si no hay, el texto limpio */
export function nombreSupermercado(texto: string): string | null {
  const t = texto.trim()
  if (!t) return null
  const n = normal(t)
  return SUPERMERCADOS.find((s) => normal(s) === n) ?? t.slice(0, 40)
}
