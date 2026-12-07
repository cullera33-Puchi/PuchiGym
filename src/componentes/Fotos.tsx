import { Camera } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Fila, Grupo } from './comunes'
import { Hoja, useInterfaz } from './Interfaz'
import { diaLargo, fechaCorta, hoyIso } from '../lib/fechas'
import { plural } from '../lib/formato'
import { borrarFoto, contarFotos, crearFoto, guardarFoto, leerFoto, listarFotos, suscribirFotos, type Foto, type Miniatura } from '../lib/fotos'
import { registrar } from '../lib/registro'

/** Lee algo de la base de fotos al montar y con cada cambio */
function useDeFotos<T>(leer: () => Promise<T>, siFalla: T): T | null {
  const [valor, setValor] = useState<T | null>(null)
  useEffect(() => {
    let vivo = true
    const cargar = () =>
      void leer()
        .then((v) => vivo && setValor(v))
        .catch(() => vivo && setValor(siFalla))
    cargar()
    const quitar = suscribirFotos(cargar)
    return () => {
      vivo = false
      quitar()
    }
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return valor
}

/** Miniaturas de las fotos de progreso guardadas en este iPhone (sin las fotos grandes), al día con cada cambio */
export function useFotos(): Miniatura[] | null {
  return useDeFotos(listarFotos, [])
}

/** Cuántas fotos hay, sin leerlas (v0.7.1) */
export function useNumeroFotos(): number | null {
  return useDeFotos(contarFotos, 0)
}

/** Fotos de progreso en Peso (v0.7.0): añadir, ver, borrar y comparar la primera con la última */
export function GrupoFotos() {
  const fotos = useFotos()
  const { avisar, confirmar } = useInterfaz()
  const entrada = useRef<HTMLInputElement>(null)
  // La foto grande se lee al abrirla o al comparar, no con la cuadrícula (v0.7.1)
  const [abierta, setAbierta] = useState<Foto | null>(null)
  const [comparar, setComparar] = useState<Foto[] | null>(null)
  const [guardando, setGuardando] = useState(false)
  if (!fotos) return null
  const primera = fotos[fotos.length - 1]
  const ultima = fotos[0]

  const abrir = async (m: Miniatura) => {
    try {
      const f = await leerFoto(m.id)
      if (f) setAbierta(f)
      else avisar('No se encuentra la foto')
    } catch {
      avisar('No se ha podido abrir la foto')
    }
  }

  const abrirComparacion = async () => {
    try {
      const par = await Promise.all([leerFoto(primera.id), leerFoto(ultima.id)])
      if (par[0] && par[1]) setComparar([par[0], par[1]])
    } catch {
      avisar('No se han podido abrir las fotos')
    }
  }

  const anadir = async (f: File | undefined) => {
    if (!f) return
    setGuardando(true)
    try {
      await guardarFoto(await crearFoto(f, hoyIso()))
      registrar('info', 'Foto añadida', { fotos: fotos.length + 1 })
      avisar('Foto guardada en este iPhone')
    } catch (e) {
      registrar('error', `Foto no guardada: ${(e as Error)?.message ?? e}`)
      avisar('No se ha podido guardar la foto')
    } finally {
      setGuardando(false)
      if (entrada.current) entrada.current.value = ''
    }
  }

  const borrar = async (foto: Foto) => {
    const ok = await confirmar({ titulo: 'Borrar la foto', texto: `Se borra la foto del ${diaLargo(foto.fecha)} de este iPhone.`, aceptar: 'Borrar', peligro: true })
    if (!ok) return
    setAbierta(null)
    try {
      await borrarFoto(foto.id)
      avisar('Foto borrada', { texto: 'Deshacer', fn: () => void guardarFoto(foto) })
    } catch {
      avisar('No se ha podido borrar la foto')
    }
  }

  const semanas = primera && ultima ? Math.round((Date.parse(ultima.fecha) - Date.parse(primera.fecha)) / 86400000 / 7) : 0

  return (
    <>
      <Grupo titulo="Fotos de progreso" pie="Se guardan solo en este iPhone, aparte de tus datos: no van en las copias ni en el archivo, salvo que actives «Incluir las fotos» al exportar (Ajustes, Datos). Mejor con la misma luz, ropa y postura, cada dos o cuatro semanas.">
        {fotos.length > 0 && (
          <div className="grid grid-cols-3 gap-1.5 p-2">
            {fotos.map((f) => (
              <button key={f.id} onClick={() => void abrir(f)} className="relative aspect-[3/4] overflow-hidden rounded-lg bg-zinc-100 active:opacity-70 dark:bg-zinc-800" aria-label={`Foto del ${diaLargo(f.fecha)}`}>
                <img src={f.miniatura} alt="" decoding="async" loading="lazy" className="size-full object-cover" />
                <span className="absolute inset-x-0 bottom-0 bg-black/45 px-1.5 py-0.5 text-left text-[12px] text-white">{fechaCorta(f.fecha)}</span>
              </button>
            ))}
          </div>
        )}
        {fotos.length > 1 && <Fila texto="Comparar la primera y la última" detalle={plural(semanas, 'semana entre una y otra', 'semanas entre una y otra')} onClick={() => void abrirComparacion()} />}
        <Fila icono={<Camera className="size-6 text-marca-600" strokeWidth={1.75} />} texto={guardando ? 'Guardando…' : 'Añadir foto'} detalle="Con la cámara o de tus fotos" onClick={() => entrada.current?.click()} />
      </Grupo>
      <input ref={entrada} type="file" accept="image/*" className="hidden" aria-label="Elegir foto" onChange={(e) => void anadir(e.target.files?.[0])} />

      <Hoja
        abierta={!!abierta}
        titulo={abierta ? diaLargo(abierta.fecha) : 'Foto'}
        onCerrar={() => setAbierta(null)}
        acciones={
          abierta && (
            <button className="h-12 w-full rounded-xl text-[17px] text-[#FF3B30] active:bg-zinc-100 dark:text-[#FF453A] dark:active:bg-zinc-800" onClick={() => void borrar(abierta)}>
              Borrar la foto
            </button>
          )
        }
      >
        {abierta && <img src={abierta.datos} alt={`Foto del ${diaLargo(abierta.fecha)}`} className="mx-auto max-h-[60vh] rounded-xl object-contain" />}
      </Hoja>

      <Hoja abierta={!!comparar} titulo="Antes y ahora" onCerrar={() => setComparar(null)}>
        {comparar && (
          <div className="grid grid-cols-2 gap-2">
            {comparar.map((f) => (
              <figure key={f.id}>
                <img src={f.datos} alt={`Foto del ${diaLargo(f.fecha)}`} className="aspect-[3/4] w-full rounded-xl bg-zinc-100 object-cover dark:bg-zinc-800" />
                <figcaption className="mt-1 text-center text-[13px] text-zinc-500">{fechaCorta(f.fecha)}</figcaption>
              </figure>
            ))}
          </div>
        )}
      </Hoja>
    </>
  )
}
