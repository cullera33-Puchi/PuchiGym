/** Logros nuevos al terminar una sesión (v0.6.0) */
import { Trophy } from 'lucide-react'
import type { BaseDatos } from '../lib/tipos'
import { logrosNuevos, type Logro } from '../lib/logros'

/** Los logros que trae un cambio; sin logros si el cambio no se puede hacer (lo dirá el guardado) */
export function nuevosCon(antes: BaseDatos, cambio: (d: BaseDatos) => BaseDatos, hoy: string): Logro[] {
  try {
    return logrosNuevos(antes, cambio(antes), hoy)
  } catch {
    return []
  }
}

export function TarjetaLogrosNuevos({ logros }: { logros: Logro[] }) {
  if (!logros.length) return null
  return (
    <div className="tarjeta space-y-2">
      <p className="flex items-center gap-2 text-[17px] font-semibold">
        <Trophy className="size-5 text-[#FF9500]" /> {logros.length === 1 ? 'Logro conseguido' : 'Logros conseguidos'}
      </p>
      {logros.map((l) => (
        <p key={l.id} className="text-[15px]">
          {l.titulo}
        </p>
      ))}
    </div>
  )
}
