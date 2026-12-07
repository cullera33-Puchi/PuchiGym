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
  const { error, enDisco } = await intentarGuardar(operacion, descripcion)
  // Ya anotado al guardar; lo cambiado sigue en la app y se vuelve a intentar solo
  return error ?? (enDisco ? null : 'No se ha podido guardar en el iPhone. Se volverá a intentar solo.')
}

/**
 * Como intentar, pero distingue lo que queda en la app sin llegar todavía al disco del iPhone (v0.7.2): iOS a
 * veces no deja escribir al volver de segundo plano. Lo cambiado sigue en la app y se guarda solo en cuanto
 * iOS lo deja; quien llama puede darlo por guardado y no bloquear la pantalla
 */
// oxlint-disable-next-line react/only-export-components
export async function intentarGuardar(operacion: (db: BaseDatos) => BaseDatos, descripcion?: string): Promise<{ error: string | null; enDisco: boolean }> {
  try {
    await cambiar(operacion, descripcion)
    return { error: null, enDisco: true }
  } catch (e) {
    if (e instanceof ErrorDatos) return { error: e.message, enDisco: false }
    if (e instanceof ErrorGuardado) {
      if (descripcion) registrar('aviso', `${descripcion} en la app, pendiente de escribir en el iPhone`)
      return { error: null, enDisco: false }
    }
    registrar('error', `Operación fallida: ${(e as Error)?.message ?? e}`)
    return { error: 'No se ha podido guardar. Mira el registro en Ajustes.', enDisco: false }
  }
}

/** Aviso cuando lo guardado se queda en la app a la espera de iOS */
export const AVISO_SIN_DISCO = 'Guardada en la app. iOS no ha dejado escribir en el iPhone ahora: se guardará sola en cuanto lo deje.'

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
