import { describe, expect, it } from 'vitest'
import { migrar } from '../datos/archivo'
import { guardarMusica } from '../datos/operaciones'
import { describirEnlace, enlaceApp, limpiarMusica, listaPara, MUSICA_VACIA, normalizarEnlace } from './musica'
import { basePrueba } from './perfilPrueba'

const ID = '37i9dQZF1DX76Wlfdnj7AP'

describe('música de Spotify', () => {
  it('limpia lo que da «Copiar enlace», también dentro de un texto', () => {
    expect(normalizarEnlace(`https://open.spotify.com/playlist/${ID}?si=abc123def`)).toBe(`https://open.spotify.com/playlist/${ID}`)
    expect(normalizarEnlace(`  https://open.spotify.com/intl-es/playlist/${ID}?si=x  `)).toBe(`https://open.spotify.com/playlist/${ID}`)
    expect(normalizarEnlace(`Escucha Beast Mode en Spotify: https://open.spotify.com/playlist/${ID}?si=x`)).toBe(`https://open.spotify.com/playlist/${ID}`)
    expect(normalizarEnlace(`https://open.spotify.com/album/${ID}`)).toBe(`https://open.spotify.com/album/${ID}`)
    expect(normalizarEnlace(`spotify:playlist:${ID}`)).toBe(`https://open.spotify.com/playlist/${ID}`)
    expect(normalizarEnlace('https://spotify.link/AbCdEf123')).toBe('https://spotify.link/AbCdEf123')
  })

  it('rechaza lo que no es una lista, un álbum, un artista o un podcast de Spotify', () => {
    for (const t of ['', 'hola', 'https://music.apple.com/es/playlist/x', `https://open.spotify.com/track/${ID}`, 'https://open.spotify.com/playlist/', `https://evil.com/open.spotify.com/playlist/${ID}`, 'https://open.spotify.com/playlist/abc'])
      expect(normalizarEnlace(t), t).toBeNull()
  })

  it('abre la app con el URI y describe el enlace', () => {
    expect(enlaceApp(`https://open.spotify.com/playlist/${ID}`)).toBe(`spotify:playlist:${ID}`)
    expect(enlaceApp('https://spotify.link/AbCdEf123')).toBeNull()
    expect(describirEnlace(`https://open.spotify.com/playlist/${ID}`)).toBe('Lista')
    expect(describirEnlace(`https://open.spotify.com/artist/${ID}`)).toBe('Artista')
    expect(describirEnlace('https://spotify.link/AbCdEf123')).toBe('Enlace corto')
  })

  it('sin lista propia, la primera que haya', () => {
    const fuerza = `https://open.spotify.com/playlist/${ID}`
    expect(listaPara({ ...MUSICA_VACIA, fuerza }, 'bici')).toBe(fuerza)
    expect(listaPara({ ...MUSICA_VACIA, movilidad: fuerza }, 'fuerza')).toBe(fuerza)
    expect(listaPara({ fuerza, bici: 'https://spotify.link/Bici12345', movilidad: null }, 'bici')).toBe('https://spotify.link/Bici12345')
    expect(listaPara(MUSICA_VACIA, 'fuerza')).toBeNull()
    expect(listaPara(undefined, 'fuerza')).toBeNull()
  })

  it('se guarda limpio, vacío la quita y lo que no es de Spotify no entra', () => {
    const db = basePrueba()
    const r = guardarMusica(db, 'bici', `https://open.spotify.com/playlist/${ID}?si=zzz`)
    expect(r.perfil!.musica).toEqual({ fuerza: null, bici: `https://open.spotify.com/playlist/${ID}`, movilidad: null })
    expect(guardarMusica(r, 'bici', '  ').perfil!.musica.bici).toBeNull()
    expect(() => guardarMusica(db, 'fuerza', 'https://youtube.com/x')).toThrow('no es de Spotify')
  })

  it('al leer un archivo: sin música, vacía; lo que no es de Spotify se descarta', () => {
    expect(limpiarMusica(undefined)).toEqual(MUSICA_VACIA)
    expect(limpiarMusica({ fuerza: `https://open.spotify.com/playlist/${ID}?si=1`, bici: 'https://otra.web', movilidad: 3 })).toEqual({ fuerza: `https://open.spotify.com/playlist/${ID}`, bici: null, movilidad: null })
    const { perfil, ...resto } = basePrueba()
    const { musica: _, ...sinMusica } = perfil!
    expect(migrar({ ...resto, perfil: sinMusica as never }).perfil!.musica).toEqual(MUSICA_VACIA)
  })
})
