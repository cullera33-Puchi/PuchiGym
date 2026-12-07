/**
 * Hoja para mandar un texto a Claude (v0.9.0, sacada de Progreso): enseña el texto antes de enviarlo y ofrece
 * abrir Claude con el texto ya escrito (por enlace si cabe; si no, copiado), copiarlo o compartirlo.
 * Sin API ni coste: el análisis se hace dentro de la suscripción del usuario.
 */
import type { ReactNode } from 'react'
import { compartirTexto, copiarTexto } from '../lib/compartir'
import { registrar } from '../lib/registro'
import { Hoja, useInterfaz } from './Interfaz'

/** Longitud máxima del texto codificado en el enlace de claude.ai */
export const MAX_ENLACE = 6000

export async function abrirClaude(texto: string, avisar: (t: string) => void): Promise<void> {
  const q = encodeURIComponent(texto)
  if (q.length <= MAX_ENLACE) {
    window.open(`https://claude.ai/new?q=${q}`, '_blank', 'noopener')
    return
  }
  await copiarTexto(texto)
  avisar('Texto copiado: pégalo en Claude')
  window.open('https://claude.ai/new', '_blank', 'noopener')
}

export function HojaClaude({
  abierta,
  titulo,
  texto,
  nota,
  opciones,
  tituloCompartir,
  evento,
  onCerrar,
}: {
  abierta: boolean
  titulo: string
  texto: string
  nota: ReactNode
  /** Interruptores que cambian el texto (incluir el peso, semanas…) */
  opciones?: ReactNode
  tituloCompartir: string
  /** Nombre del evento en el registro (solo se anota cuántos caracteres) */
  evento: string
  onCerrar: () => void
}) {
  const { avisar } = useInterfaz()
  const copiar = async () => avisar((await copiarTexto(texto)) ? 'Copiado. Pégalo en Claude' : 'No se ha podido copiar')
  const compartir = async () => {
    const r = await compartirTexto(texto, tituloCompartir)
    registrar('info', evento, { caracteres: texto.length, como: r })
    if (r === 'copiado') avisar('Copiado. Pégalo en Claude')
  }
  const abrir = async () => {
    registrar('info', evento, { caracteres: texto.length, como: 'enlace' })
    await abrirClaude(texto, avisar)
  }
  return (
    <Hoja abierta={abierta} titulo={titulo} onCerrar={onCerrar} listo="Listo">
      <div className="space-y-3">
        <p className="text-[15px] text-zinc-600 dark:text-zinc-400">{nota}</p>
        {opciones && <div className="lista divide-y divide-zinc-200/80 dark:divide-zinc-800">{opciones}</div>}
        <pre className="max-h-64 overflow-y-auto rounded-xl bg-zinc-100 p-3 text-[12px] leading-snug whitespace-pre-wrap dark:bg-zinc-800" aria-label="Texto para Claude">
          {texto}
        </pre>
        <button className="boton-primario h-12 w-full rounded-xl text-[17px]" onClick={() => void abrir()}>
          Abrir Claude
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button className="boton-secundario h-11 rounded-xl" onClick={() => void copiar()}>
            Copiar
          </button>
          <button className="boton-secundario h-11 rounded-xl" onClick={() => void compartir()}>
            Compartir
          </button>
        </div>
      </div>
    </Hoja>
  )
}
