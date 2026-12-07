import { useEffect, useState } from 'react'
import { hoyIso } from '../lib/fechas'

/** Fecha de hoy, que cambia sola al pasar la medianoche o al volver a la app otro día */
export function useHoy(): string {
  const [hoy, setHoy] = useState(hoyIso)
  useEffect(() => {
    const comprobar = () => setHoy(hoyIso())
    document.addEventListener('visibilitychange', comprobar)
    const t = window.setInterval(comprobar, 60_000)
    return () => {
      document.removeEventListener('visibilitychange', comprobar)
      window.clearInterval(t)
    }
  }, [])
  return hoy
}
