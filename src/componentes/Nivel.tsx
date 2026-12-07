/**
 * Subir de nivel: las marcas de la prueba de nivel con lo conseguido y el botón para subir, con «Deshacer».
 */
import { CheckCircle2, Circle } from 'lucide-react'
import { intentarDeshacible } from '../datos/ProveedorDatos'
import { subirNivel } from '../datos/operaciones'
import { NOMBRE_NIVEL } from '../lib/ejercicios'
import { NIVEL_SIGUIENTE, textoHecho, type Subida } from '../lib/nivel'
import { materialDe } from '../lib/plan'
import { programaDeNivel } from '../lib/programas'
import { registrar } from '../lib/registro'
import type { Perfil } from '../lib/tipos'
import { useInterfaz } from './Interfaz'

/** Cada marca del nivel siguiente: conseguida o no, y lo que salió en la prueba */
export function FilasMarcas({ subida, conPrueba, enLista = false }: { subida: Subida; conPrueba: boolean; enLista?: boolean }) {
  return (
    <>
      {subida.marcas.map((m) => (
        <div key={m.marca.ejercicio} className={enLista ? 'fila' : 'flex min-h-9 items-center gap-3'}>
          {m.conseguida ? <CheckCircle2 className="size-5 shrink-0 text-[#34C759]" aria-label="Conseguida" /> : <Circle className="size-5 shrink-0 text-zinc-300 dark:text-zinc-600" aria-label="Pendiente" />}
          <span className="min-w-0 flex-1 text-[15px]">{m.marca.texto}</span>
          {conPrueba && <span className="cifras shrink-0 text-[15px] text-zinc-500">{textoHecho(m)}</span>}
        </div>
      ))}
    </>
  )
}

export const nombreNivel = (n: Perfil['nivel']) => NOMBRE_NIVEL[n].toLowerCase()

/** Sube al nivel siguiente y avisa del programa nuevo, con «Deshacer» */
export function useSubirNivel(): (perfil: Perfil) => Promise<void> {
  const { avisar } = useInterfaz()
  return async (perfil) => {
    const a = NIVEL_SIGUIENTE[perfil.nivel]
    if (!a) return
    const { error, deshacer } = await intentarDeshacible((d) => subirNivel(d), `Subida de nivel a ${a}`)
    if (error) return avisar(error)
    registrar('info', 'Subida de nivel', { a })
    avisar(`Nivel ${nombreNivel(a)}: ${programaDeNivel(a, materialDe(perfil)).nombre}`, { texto: 'Deshacer', fn: () => void deshacer() }, 6000)
  }
}
