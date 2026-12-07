/**
 * Música con el entreno (v0.6.0): una lista de Spotify por tipo de sesión, guardada como enlace. Al empezar,
 * «Poner música» abre la lista en la app de Spotify; no hay cuenta ni conexión con Spotify y nada sale del iPhone.
 * Una web no puede arrancar la música de otra app: el usuario le da a reproducir y vuelve.
 */

export type TipoMusica = 'fuerza' | 'bici' | 'movilidad'
export type Musica = Record<TipoMusica, string | null>

export const MUSICA_VACIA: Musica = { fuerza: null, bici: null, movilidad: null }
export const TIPOS_MUSICA: TipoMusica[] = ['fuerza', 'bici', 'movilidad']
export const NOMBRE_TIPO_MUSICA: Record<TipoMusica, string> = { fuerza: 'Fuerza', bici: 'Bici', movilidad: 'Movilidad y estiramientos' }

const TIPOS_SPOTIFY = ['playlist', 'album', 'artist', 'show'] as const
type TipoSpotify = (typeof TIPOS_SPOTIFY)[number]
const ID = /^[A-Za-z0-9]{10,40}$/

/**
 * Enlace de Spotify limpio (sin el código de seguimiento `si`), o null si no lo es. Admite lo que da «Compartir,
 * Copiar enlace» (también dentro de un texto), el enlace corto spotify.link y el URI spotify:playlist:…
 */
export function normalizarEnlace(texto: string): string | null {
  const t = texto.trim()
  const uri = t.match(/spotify:(playlist|album|artist|show):([A-Za-z0-9]+)/)
  if (uri && ID.test(uri[2])) return `https://open.spotify.com/${uri[1]}/${uri[2]}`
  const url = t.match(/https?:\/\/(open\.spotify\.com|spotify\.link)\/[^\s"'<>]+/i)
  if (!url) return null
  let u: URL
  try {
    u = new URL(url[0])
  } catch {
    return null
  }
  const partes = u.pathname.split('/').filter(Boolean)
  if (u.hostname.toLowerCase() === 'spotify.link') return partes.length === 1 && /^[A-Za-z0-9]{4,40}$/.test(partes[0]) ? `https://spotify.link/${partes[0]}` : null
  // open.spotify.com/intl-es/playlist/ID o /embed/playlist/ID
  const resto = partes.filter((p) => !/^intl-[a-z]{2}(-[a-z]{2})?$/i.test(p) && p !== 'embed')
  const [tipo, id] = resto
  if (!TIPOS_SPOTIFY.includes(tipo as TipoSpotify) || !id || !ID.test(id) || resto.length !== 2) return null
  return `https://open.spotify.com/${tipo}/${id}`
}

/** Dirección que abre la app de Spotify directamente (spotify:playlist:…), o null con un enlace corto */
export function enlaceApp(enlace: string): string | null {
  const m = enlace.match(/^https:\/\/open\.spotify\.com\/(playlist|album|artist|show)\/([A-Za-z0-9]+)$/)
  return m ? `spotify:${m[1]}:${m[2]}` : null
}

/** La lista de ese tipo o, si no tiene la suya, la primera que haya (fuerza, bici y movilidad) */
export function listaPara(m: Musica | null | undefined, tipo: TipoMusica): string | null {
  if (!m) return null
  return m[tipo] ?? TIPOS_MUSICA.map((t) => m[t]).find((x): x is string => !!x) ?? null
}

/** «Lista», «Álbum», «Artista», «Podcast» o «Enlace corto», según el enlace */
export function describirEnlace(enlace: string): string {
  const tipo = enlace.match(/^https:\/\/open\.spotify\.com\/(playlist|album|artist|show)\//)?.[1] as TipoSpotify | undefined
  return tipo ? { playlist: 'Lista', album: 'Álbum', artist: 'Artista', show: 'Podcast' }[tipo] : 'Enlace corto'
}

/** Cada valor guardado, limpio; lo que no es de Spotify se descarta (al leer archivos) */
export function limpiarMusica(m: unknown): Musica {
  const r: Musica = { ...MUSICA_VACIA }
  if (!m || typeof m !== 'object') return r
  for (const t of TIPOS_MUSICA) {
    const v = (m as Record<string, unknown>)[t]
    r[t] = typeof v === 'string' ? normalizarEnlace(v) : null
  }
  return r
}
