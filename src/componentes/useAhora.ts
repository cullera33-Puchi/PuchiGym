import { useEffect, useState } from 'react'

/**
 * Hora actual en milisegundos, que se actualiza cada `cada` ms, al volver a la app y cuando cambia `clave`
 * (por ejemplo, los datos: lo apuntado ahora mismo tiene que contar ya, sin esperar al siguiente tic)
 */
export function useAhora(cada = 30_000, clave?: unknown): number {
  const [ahora, setAhora] = useState(() => Date.now())
  const [ultima, setUltima] = useState(clave)
  if (clave !== ultima) {
    setUltima(clave)
    setAhora(Date.now())
  }
  useEffect(() => {
    const tic = () => setAhora(Date.now())
    const t = window.setInterval(tic, cada)
    document.addEventListener('visibilitychange', tic)
    return () => {
      window.clearInterval(t)
      document.removeEventListener('visibilitychange', tic)
    }
  }, [cada])
  return ahora
}
