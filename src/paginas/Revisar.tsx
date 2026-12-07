/**
 * «Revisar con Claude» (v0.9.0): los productos dudosos (o todos los propios) en el formato de «Pegar de
 * Claude», con las fotos de etiquetas pendientes. Se ve lo que se manda antes de enviarlo; la respuesta vuelve
 * por «Pegar de Claude». Las fotos se borran al revisar su producto.
 */
import { ClipboardPaste, Copy, ExternalLink, Images, Send, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BarraNavegacion, Fila, Grupo } from '../componentes/comunes'
import { abrirClaude } from '../componentes/HojaClaude'
import { Segmentado, useInterfaz } from '../componentes/Interfaz'
import { useEtiquetas } from '../componentes/useEtiquetas'
import { useDatos } from '../datos/ProveedorDatos'
import { compartirArchivos, compartirTexto, copiarTexto } from '../lib/compartir'
import { blobDe, borrarEtiquetas } from '../lib/etiquetas'
import { formatearNumero, plural } from '../lib/formato'
import { registrar } from '../lib/registro'
import { dudosos, motivosDe, textoEtiqueta, textoRevision, type Dudoso } from '../lib/revisionProductos'

type Vista = 'dudosos' | 'todos'

export function RevisarClaude() {
  const db = useDatos()
  const navegar = useNavigate()
  const { avisar, confirmar } = useInterfaz()
  const etiquetas = useEtiquetas()
  const [vista, setVista] = useState<Vista>('dudosos')
  const [verTexto, setVerTexto] = useState(false)
  const lista = useMemo(() => dudosos(db.productos), [db.productos])
  const todos = useMemo<Dudoso[]>(
    () =>
      db.productos
        .filter((p) => p.origen !== 'frescos' && !p.archivado)
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
        .map((p) => ({ producto: p, motivos: motivosDe(p) })),
    [db.productos],
  )
  const productos = vista === 'dudosos' ? lista : todos
  const fotos = useMemo(() => etiquetas ?? [], [etiquetas])
  const texto = useMemo(() => textoRevision(productos, fotos, db.comida?.supermercados ?? []), [productos, fotos, db.comida?.supermercados])
  // Los archivos se preparan antes: la hoja de compartir del iPhone tiene que abrirse en el mismo toque
  const archivos = useMemo(() => fotos.map((e, i) => ({ blob: blobDe(e.datos), nombre: `etiqueta-${i + 1}.jpg` })), [fotos])
  const nada = !productos.length && !fotos.length

  const anotar = (como: string) => registrar('info', 'Revisar con Claude', { productos: productos.length, fotos: fotos.length, como })
  const copiar = async () => {
    const ok = await copiarTexto(texto)
    anotar('copiado')
    avisar(ok ? (fotos.length ? 'Texto copiado: pégalo en Claude con las fotos' : 'Copiado. Pégalo en Claude') : 'No se ha podido copiar')
  }
  const mandarFotos = async () => {
    const r = await compartirArchivos(archivos, 'Etiquetas para Claude')
    anotar(`fotos ${r}`)
    if (r === 'descargado') avisar('Fotos descargadas: adjúntalas en Claude con el texto')
  }
  const mandarTexto = async () => {
    const r = await compartirTexto(texto, 'Revisar productos')
    anotar(`texto ${r}`)
    if (r === 'copiado') avisar('Copiado. Pégalo en Claude')
  }
  const abrir = async () => {
    anotar('enlace')
    await abrirClaude(texto, avisar)
  }
  const borrarFoto = async (id: string, n: number) => {
    const ok = await confirmar({ titulo: `¿Borrar la etiqueta ${n}?`, texto: 'La foto se borra de este iPhone.', aceptar: 'Borrar', peligro: true })
    if (!ok) return
    try {
      await borrarEtiquetas([id])
      avisar('Foto borrada')
    } catch {
      avisar('No se ha podido borrar la foto')
    }
  }

  return (
    <>
      <BarraNavegacion titulo="Revisar con Claude" atras="Productos" inicio="/comida/productos" />
      <div className="mb-3">
        <Segmentado
          etiqueta="Qué productos"
          valor={vista}
          onCambio={setVista}
          opciones={[
            ['dudosos', `Dudosos (${lista.length})`],
            ['todos', `Todos los míos (${todos.length})`],
          ]}
        />
      </div>
      <Grupo
        titulo={vista === 'dudosos' ? 'Productos dudosos' : 'Tus productos'}
        pie={vista === 'dudosos' ? 'Calorías que no cuadran con los nutrientes, datos que faltan en lo envasado o valores de Open Food Facts sin comprobar.' : 'Los frescos de referencia no se mandan.'}
      >
        {productos.map((d) => (
          <Fila key={d.producto.id} a={`/comida/producto/${d.producto.id}`} texto={d.producto.nombre} detalle={d.motivos.length ? d.motivos.join(', ').replace(/^./, (c) => c.toUpperCase()) : (d.producto.marca ?? undefined)} />
        ))}
        {!productos.length && <p className="px-4 py-3 text-[15px] text-zinc-500">{vista === 'dudosos' ? 'Nada dudoso: los valores cuadran.' : 'Aún no has añadido productos.'}</p>}
      </Grupo>

      <Grupo titulo={`Fotos de etiquetas (${fotos.length})`} pie={fotos.length ? 'Se borran al pegar la respuesta de Claude o al marcar el producto como comprobado.' : 'Se hacen desde la ficha de cada producto: «Foto de la etiqueta».'}>
        {fotos.map((e, i) => (
          <div key={e.id} className="fila">
            <img src={e.miniatura} alt={`Etiqueta ${i + 1}`} className="size-12 shrink-0 rounded-lg object-cover" />
            <span className="min-w-0 flex-1 text-[15px]">{textoEtiqueta(e, i + 1)}</span>
            <button aria-label={`Borrar la etiqueta ${i + 1}`} className="boton-icono -mr-2 size-11 shrink-0" onClick={() => void borrarFoto(e.id, i + 1)}>
              <Trash2 className="size-5 text-[#FF3B30] dark:text-[#FF453A]" />
            </button>
          </div>
        ))}
        {!fotos.length && <p className="px-4 py-3 text-[15px] text-zinc-500">Sin fotos pendientes.</p>}
      </Grupo>

      {fotos.length ? (
        <Grupo titulo="Mandar a Claude" pie="Copia el texto, manda las fotos a Claude y pega el texto en el mismo mensaje.">
          <Fila onClick={() => void copiar()} icono={<Copy className="size-5 text-marca-700 dark:text-marca-500" />} texto="1. Copiar el texto" />
          <Fila onClick={() => void mandarFotos()} icono={<Images className="size-5 text-marca-700 dark:text-marca-500" />} texto={`2. Mandar ${plural(fotos.length, 'la foto', 'las fotos')}`} valor={fotos.length > 1 ? formatearNumero(fotos.length) : undefined} />
        </Grupo>
      ) : (
        <Grupo titulo="Mandar a Claude" pie={nada ? 'No hay nada que revisar.' : 'Abre Claude con el texto ya escrito o mándalo con la hoja de compartir.'}>
          {!nada && (
            <>
              <Fila onClick={() => void abrir()} icono={<ExternalLink className="size-5 text-marca-700 dark:text-marca-500" />} texto="Abrir Claude" />
              <Fila onClick={() => void mandarTexto()} icono={<Send className="size-5 text-marca-700 dark:text-marca-500" />} texto="Compartir el texto" />
              <Fila onClick={() => void copiar()} icono={<Copy className="size-5 text-marca-700 dark:text-marca-500" />} texto="Copiar el texto" />
            </>
          )}
        </Grupo>
      )}

      {!nada && (
        <section className="mb-5">
          <button className="boton-texto mb-2 min-h-11 px-4 text-[15px]" aria-expanded={verTexto} onClick={() => setVerTexto((v) => !v)}>
            {verTexto ? 'Ocultar el texto' : 'Ver el texto que se manda'}
          </button>
          {verTexto && (
            <pre className="max-h-72 overflow-y-auto rounded-xl bg-zinc-100 p-3 text-[12px] leading-snug whitespace-pre-wrap dark:bg-zinc-800" aria-label="Texto para Claude">
              {texto}
            </pre>
          )}
        </section>
      )}

      <Grupo titulo="Después" pie="Pega la respuesta de Claude: antes de guardar se ve qué cambia.">
        <Fila onClick={() => navegar('/comida/productos/pegar')} icono={<ClipboardPaste className="size-5 text-marca-700 dark:text-marca-500" />} texto="Pegar de Claude" />
      </Grupo>
    </>
  )
}
