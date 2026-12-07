import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { copiaAntesDeAdaptar, copiaDiaria } from '../lib/copias'
import { registrar } from '../lib/registro'
import type { BaseDatos } from '../lib/tipos'
import { cambiar, ErrorGuardado, iniciarAlmacen, obtenerDatos, suscribirDatos } from './almacen'
import { ErrorDatos } from './operaciones'

/** Carga los datos del dispositivo antes de mostrar la app y hace la copia diaria, al abrirla y al volver a ella */
export function ProveedorDatos({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<'cargando' | 'listo' | 'error'>('cargando')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    // iOS deja la app suspendida días enteros: la copia diaria se hace al abrirla y también al volver a ella (v0.5.1)
    const alVolver = () => {
      if (document.visibilityState === 'visible' && obtenerDatos().perfil) void copiaDiaria()
    }
    iniciarAlmacen(copiaAntesDeAdaptar).then(
      async () => {
        setEstado('listo')
        document.addEventListener('visibilitychange', alVolver)
        if (obtenerDatos().perfil) await copiaDiaria()
      },
      (e) => {
        registrar('error', `No se pudieron cargar los datos: ${(e as Error)?.message ?? e}`)
        setError((e as Error)?.message ?? String(e))
        setEstado('error')
      },
    )
    return () => document.removeEventListener('visibilitychange', alVolver)
  }, [])

  if (estado === 'cargando') return <div className="grid min-h-dvh place-items-center text-sm text-zinc-500">Cargando…</div>
  if (estado === 'error') {
    return (
      <div className="mx-auto grid min-h-dvh max-w-md place-items-center p-6">
        <div className="tarjeta space-y-2 text-sm">
          <p className="font-semibold">No se han podido abrir los datos del iPhone</p>
          <p className="text-zinc-600 dark:text-zinc-400">{error}</p>
          <p className="text-zinc-600 dark:text-zinc-400">Cierra la app y vuelve a abrirla. Si sigue igual, el registro de errores tiene el detalle.</p>
        </div>
      </div>
    )
  }
  return <>{children}</>
}

/** Datos actuales; la pantalla se actualiza con cada cambio */
// oxlint-disable-next-line react/only-export-components
export function useDatos(): BaseDatos {
  return useSyncExternalStore(suscribirDatos, obtenerDatos)
}

/** Aplica una operación y devuelve el mensaje de error, o null si ha ido bien */
// oxlint-disable-next-line react/only-export-components
export async function intentar(operacion: (db: BaseDatos) => BaseDatos, descripcion?: string): Promise<string | null> {
  try {
    await cambiar(operacion, descripcion)
    return null
  } catch (e) {
    if (e instanceof ErrorDatos) return e.message
    // Ya anotado al guardar; lo cambiado sigue en la app y se vuelve a intentar al salir y volver a ella
    if (e instanceof ErrorGuardado) return 'No se ha podido guardar en el iPhone. Se volverá a intentar al salir de la app y volver a ella.'
    registrar('error', `Operación fallida: ${(e as Error)?.message ?? e}`)
    return 'No se ha podido guardar. Mira el registro en Ajustes.'
  }
}

/** Como intentar, y además devuelve cómo deshacerlo si no ha habido otros cambios entre medias */
// oxlint-disable-next-line react/only-export-components
export async function intentarDeshacible(operacion: (db: BaseDatos) => BaseDatos, descripcion?: string): Promise<{ error: string | null; deshacer: () => Promise<boolean> }> {
  const antes = obtenerDatos()
  // El resultado de esta operación, no lo que haya al terminar de escribir: si entre medias llega otro cambio,
  // deshacer no lo borra (v0.5.1)
  let despues: BaseDatos | null = null
  const error = await intentar((d) => (despues = operacion(d)), descripcion)
  return {
    error,
    deshacer: async () => {
      if (error || obtenerDatos() !== despues) {
        registrar('aviso', 'Deshacer omitido: hubo cambios posteriores')
        return false
      }
      await cambiar(() => antes, `Deshecho: ${descripcion ?? 'cambio'}`)
      return true
    },
  }
}
