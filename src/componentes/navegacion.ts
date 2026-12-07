/** Volver a la pantalla anterior de la pestaña activa (v0.8.0): nunca salta a otra pestaña */
import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { destinoVolver, estadoPestanas } from '../lib/pestanas'

/** «Volver»: la pantalla anterior de la pila de la pestaña; sin anterior, `inicio` o la raíz de la pestaña */
export function useVolver(): (inicio?: string) => void {
  const navegar = useNavigate()
  const { pathname, search } = useLocation()
  return useCallback(
    (inicio?: string) => {
      const ruta = pathname + search
      const d = destinoVolver(estadoPestanas(ruta), ruta, inicio)
      // Se sustituye la entrada del historial: el historial del navegador no decide a qué pestaña se vuelve
      navegar(d.ruta, { replace: true, state: d.estado })
    },
    [navegar, pathname, search],
  )
}
