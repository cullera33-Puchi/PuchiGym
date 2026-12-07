import { useEffect, useState } from 'react'
import { listarEtiquetas, suscribirEtiquetas, type Etiqueta } from '../lib/etiquetas'
import { registrar } from '../lib/registro'

/** Las fotos de etiquetas pendientes (null mientras se leen); se ponen al día al guardar o borrar una */
export function useEtiquetas(): Etiqueta[] | null {
  const [lista, setLista] = useState<Etiqueta[] | null>(null)
  useEffect(() => {
    let vivo = true
    const leer = () =>
      listarEtiquetas()
        .then((l) => vivo && setLista(l))
        .catch((e) => {
          registrar('aviso', `No se pueden leer las fotos de etiquetas: ${(e as Error)?.message ?? e}`)
          if (vivo) setLista([])
        })
    void leer()
    const quitar = suscribirEtiquetas(() => void leer())
    return () => {
      vivo = false
      quitar()
    }
  }, [])
  return lista
}
