/** «Poner música» al empezar una sesión: abre en Spotify la lista de ese tipo de sesión (v0.6.0) */
import { Music } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useDatos } from '../datos/ProveedorDatos'
import { vibrar } from '../lib/haptica'
import { enlaceApp, listaPara, type TipoMusica } from '../lib/musica'
import { registrar } from '../lib/registro'
import { mezclarConOtraMusica } from '../lib/sonido'

/** Abre la lista en la app de Spotify; con un enlace corto, el enlace (iOS lo pasa a la app) */
export function abrirMusica(enlace: string, tipo: TipoMusica, directo = true): void {
  mezclarConOtraMusica()
  // Solo el tipo: el registro nunca guarda el enlace
  registrar('info', 'Música abierta', { tipo, directo: directo ? 1 : 0 })
  const app = directo ? enlaceApp(enlace) : null
  if (app) window.location.href = app
  else window.open(enlace, '_blank', 'noopener')
}

export function BotonMusica({ tipo }: { tipo: TipoMusica }) {
  const db = useDatos()
  const navegar = useNavigate()
  const enlace = listaPara(db.perfil?.musica, tipo)
  if (!enlace)
    return (
      <button className="boton-texto flex min-h-11 w-full items-center justify-center gap-1.5" onClick={() => navegar('/ajustes/musica')}>
        <Music className="size-[18px]" /> Añadir música de Spotify
      </button>
    )
  return (
    <div className="space-y-1">
      <button
        className="boton-secundario flex h-12 w-full items-center justify-center gap-2 rounded-xl text-[17px]"
        onClick={() => {
          vibrar()
          abrirMusica(enlace, tipo)
        }}
      >
        <Music className="size-5" /> Poner música
      </button>
      <p className="px-1 text-center text-[13px] text-zinc-500">
        Se abre Spotify: dale a reproducir y vuelve aquí.{' '}
        {enlaceApp(enlace) && (
          <button className="text-marca-700 underline dark:text-marca-500" onClick={() => abrirMusica(enlace, tipo, false)}>
            ¿No se abre?
          </button>
        )}
      </p>
    </div>
  )
}
