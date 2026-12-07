/**
 * Red de seguridad (v0.5.1): si una pantalla falla al dibujarse, en lugar de quedarse en blanco, la app lo
 * dice, lo apunta en el registro y deja volver al inicio. Los datos están guardados: no se pierde nada.
 */
import { Component, type ErrorInfo, type ReactNode } from 'react'
import { registrar } from '../lib/registro'

interface Estado {
  error: boolean
}

export class ErrorPantalla extends Component<{ children: ReactNode }, Estado> {
  state: Estado = { error: false }

  static getDerivedStateFromError(): Estado {
    return { error: true }
  }

  componentDidCatch(e: Error, info: ErrorInfo): void {
    // Solo el mensaje y dónde: nunca datos del usuario
    registrar('error', `Pantalla con error: ${e?.message ?? e}`, (info.componentStack ?? '').split('\n').slice(0, 4).join(' ').trim())
  }

  render(): ReactNode {
    if (!this.state.error) return this.props.children
    const inicio = import.meta.env.BASE_URL || '/'
    return (
      <div className="mx-auto grid min-h-dvh max-w-md place-items-center p-6">
        <div className="tarjeta space-y-3 text-[15px]">
          <p className="text-[17px] font-semibold">Algo ha fallado en esta pantalla</p>
          <p className="text-zinc-600 dark:text-zinc-400">Tus datos están guardados. Vuelve al inicio y, si se repite, copia el registro desde Ajustes, Registro e incidencias, y pásamelo.</p>
          <button className="boton-primario h-12 w-full rounded-xl text-[17px] font-semibold" onClick={() => window.location.assign(inicio)}>
            Volver al inicio
          </button>
        </div>
      </div>
    )
  }
}
