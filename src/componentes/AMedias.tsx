import { Play } from 'lucide-react'
import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useInterfaz } from './Interfaz'
import { useVolver } from './navegacion'
import { cuandoEsteEnDisco } from '../datos/almacen'
import { AVISO_SIN_DISCO, intentarGuardar } from '../datos/ProveedorDatos'
import { terminarSesion } from '../datos/operaciones'
import { borrarBorrador, borrarBorradorSiEs, nombreBorrador, resumenBorrador, rutaSeguir, sesionDeBorrador, type Borrador, type BorradorFuerza } from '../lib/enCurso'
import { plural } from '../lib/formato'
import { registrar } from '../lib/registro'
import { prepararAudio } from '../lib/sonido'

/**
 * En la pantalla de inicio de un entreno o de la bici, si hay otro a medias (v0.7.1): seguirlo, guardar lo hecho
 * o saber que al empezar este se pierde. Con la misma sesión a medias, «Seguir donde lo dejé» es el botón
 * principal de la pantalla (v0.14.0): antes lo era «Empezar», y tras un cuelgue se perdió un entreno entero
 */
export function AvisoAMedias({ borrador, mismo, onGuardado }: { borrador: Borrador; mismo: boolean; onGuardado: () => void }) {
  const seguir = useSeguirAMedias()
  const guardarLoHecho = useGuardarLoHecho()
  const resumen = resumenBorrador(borrador)
  const conSeries = borrador.tipo === 'pesas' && borrador.series.length > 0
  const boton = 'min-h-11 text-[17px] font-semibold text-marca-700 active:opacity-60 dark:text-marca-500'
  return (
    <div className="mt-4 rounded-2xl bg-white p-3 dark:bg-zinc-900">
      <p className="text-[15px] text-zinc-600 dark:text-zinc-400">
        {mismo ? `Tienes esta sesión a medias: ${resumen}. Si empiezas de nuevo, se pierde.` : `Tienes a medias «${nombreBorrador(borrador)}»: ${resumen}. Si empiezas esta, lo hecho en la otra se pierde.`}
      </p>
      {/* La misma sesión: seguir, a la vista nada más entrar (abajo está también) */}
      {mismo && (
        <button className="boton-primario mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl text-[17px] font-semibold" onClick={() => seguir(borrador, true)}>
          <Play className="size-5 fill-current" /> Seguir donde lo dejé
        </button>
      )}
      {(!mismo || conSeries) && (
        <div className="mt-1 flex flex-wrap gap-x-5">
          {!mismo && (
            <button className={boton} onClick={() => seguir(borrador, true)}>
              Seguir donde lo dejé
            </button>
          )}
          {conSeries && borrador.tipo === 'pesas' && (
            <button
              className={boton}
              onClick={() =>
                void guardarLoHecho(borrador).then((ok) => {
                  if (ok) onGuardado()
                })
              }
            >
              Guardar lo hecho
            </button>
          )}
        </div>
      )}
    </div>
  )
}

/** Seguir lo que está a medias: el entreno o la bici, en pausa donde se quedó */
export function useSeguirAMedias(): (b: Borrador, sustituir?: boolean) => void {
  const navegar = useNavigate()
  return useCallback(
    (b: Borrador, sustituir = false) => {
      // Dentro del toque: iOS solo deja sonar tras un toque. La pantalla encendida la pide el entreno al seguir
      prepararAudio()
      registrar('info', 'Entreno recuperado', { tipo: b.tipo })
      navegar(rutaSeguir(b), { replace: sustituir })
    },
    [navegar],
  )
}

/** Guardar lo hecho de un entreno de fuerza a medias, como sesión terminada antes. Devuelve si se ha guardado */
export function useGuardarLoHecho(): (b: BorradorFuerza) => Promise<boolean> {
  const { avisar } = useInterfaz()
  return useCallback(
    async (b: BorradorFuerza) => {
      const { error, enDisco } = await intentarGuardar((d) => terminarSesion(d, sesionDeBorrador(b), b.ajustes), 'Entreno a medias guardado')
      if (error) {
        avisar(error)
        return false
      }
      if (!enDisco) {
        cuandoEsteEnDisco(() => borrarBorradorSiEs(b.sesion.id))
        avisar(AVISO_SIN_DISCO, undefined, 6000)
        return true
      }
      borrarBorrador()
      avisar(`Guardado: ${plural(b.series.length, 'serie', 'series')}`)
      return true
    },
    [avisar],
  )
}

/** Cerrar una pantalla a pantalla completa: a lo último de la pestaña desde la que se abrió (v0.8.0) */
export function useCerrar(): () => void {
  const volver = useVolver()
  return useCallback(() => volver(), [volver])
}
