import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useVolver } from './navegacion'
import { nombreBorrador, rutaSeguir, type Borrador } from '../lib/enCurso'
import { prepararAudio } from '../lib/sonido'

/**
 * En la pantalla de inicio de un entreno o de la bici, si hay otro a medias (v0.7.1): seguirlo, o saber que al
 * empezar este se descarta. Antes, entrar por «Empezar» lo borraba sin avisar
 */
export function AvisoAMedias({ borrador, mismo }: { borrador: Borrador; mismo: boolean }) {
  const navegar = useNavigate()
  return (
    <div className="mt-4 rounded-2xl bg-white p-3 dark:bg-zinc-900">
      <p className="text-[15px] text-zinc-600 dark:text-zinc-400">
        {mismo ? 'Tienes esta sesión a medias.' : `Tienes a medias «${nombreBorrador(borrador)}».`} Si empiezas de nuevo, lo hecho en ella se descarta.
      </p>
      <button
        className="mt-1 min-h-11 text-[17px] font-semibold text-marca-700 active:opacity-60 dark:text-marca-500"
        onClick={() => {
          // Dentro del toque: iOS solo deja sonar tras un toque
          prepararAudio()
          navegar(rutaSeguir(borrador), { replace: true })
        }}
      >
        Seguir donde lo dejé
      </button>
    </div>
  )
}

/** Cerrar una pantalla a pantalla completa: a lo último de la pestaña desde la que se abrió (v0.8.0) */
export function useCerrar(): () => void {
  const volver = useVolver()
  return useCallback(() => volver(), [volver])
}
