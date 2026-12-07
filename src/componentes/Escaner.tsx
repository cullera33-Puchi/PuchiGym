/**
 * Escáner de códigos de barras (v0.9.0) a pantalla completa: cámara trasera, lectura de varios fotogramas por
 * segundo y, si no hay cámara o permiso, una foto del código o escribirlo a mano.
 */
import { Camera, Keyboard, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { vibrar } from '../lib/haptica'
import { leerCodigo } from '../lib/escaner'
import { codigoValido } from '../lib/openFoodFacts'
import { registrar } from '../lib/registro'

type Estado = 'iniciando' | 'leyendo' | 'sin-camara' | 'mano'

/** Cada cuánto se lee un fotograma */
const CADA_MS = 180

export function Escaner({ abierto, onCodigo, onCerrar }: { abierto: boolean; onCodigo: (codigo: string) => void; onCerrar: () => void }) {
  if (!abierto) return null
  return createPortal(<Pantalla onCodigo={onCodigo} onCerrar={onCerrar} />, document.body)
}

function Pantalla({ onCodigo, onCerrar }: { onCodigo: (codigo: string) => void; onCerrar: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const foto = useRef<HTMLInputElement>(null)
  const [estado, setEstado] = useState<Estado>('iniciando')
  const [aviso, setAviso] = useState<string | null>(null)
  const [escrito, setEscrito] = useState('')
  const hecho = useRef(false)
  const devolver = useRef(onCodigo)
  useEffect(() => {
    devolver.current = onCodigo
  }, [onCodigo])

  const terminar = (codigo: string, como: string) => {
    if (hecho.current) return
    hecho.current = true
    vibrar()
    registrar('info', 'Código leído', { como })
    devolver.current(codigo)
  }

  // Cámara: se pide al abrir y se suelta al cerrar o al salir de la app
  useEffect(() => {
    let flujo: MediaStream | null = null
    let parado = false
    let ocupado = false
    let reloj: number | undefined
    const canvas = document.createElement('canvas')
    const parar = () => {
      parado = true
      window.clearTimeout(reloj)
      flujo?.getTracks().forEach((t) => t.stop())
      flujo = null
      canvas.width = 0
      canvas.height = 0
    }
    const leer = async () => {
      const v = video.current
      if (parado || !v) return
      if (!ocupado && v.readyState >= 2 && v.videoWidth) {
        ocupado = true
        try {
          // Se lee la franja central, que es donde se apunta: más rápido que el fotograma entero
          const ancho = v.videoWidth
          const alto = Math.round(v.videoHeight * 0.5)
          canvas.width = ancho
          canvas.height = alto
          const ctx = canvas.getContext('2d', { willReadFrequently: true })
          if (ctx) {
            ctx.drawImage(v, 0, Math.round(v.videoHeight * 0.25), ancho, alto, 0, 0, ancho, alto)
            const codigo = await leerCodigo(ctx.getImageData(0, 0, ancho, alto))
            if (codigo && !parado) {
              parar()
              terminar(codigo, 'cámara')
              return
            }
          }
        } catch (e) {
          registrar('aviso', `Escáner: ${(e as Error)?.message ?? e}`)
        } finally {
          ocupado = false
        }
      }
      if (!parado) reloj = window.setTimeout(() => void leer(), CADA_MS)
    }
    const empezar = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setEstado('sin-camara')
        return
      }
      try {
        flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
        if (parado) return parar()
        const v = video.current
        if (!v) return parar()
        v.srcObject = flujo
        await v.play().catch(() => undefined)
        setEstado('leyendo')
        void leer()
      } catch (e) {
        const permiso = (e as Error)?.name === 'NotAllowedError'
        registrar('aviso', permiso ? 'Escáner sin permiso de cámara' : `Escáner sin cámara: ${(e as Error)?.name ?? e}`)
        setAviso(permiso ? 'Sin permiso para la cámara. Puedes hacer una foto del código o escribirlo.' : 'No se puede abrir la cámara. Puedes hacer una foto del código o escribirlo.')
        setEstado('sin-camara')
      }
    }
    const visibilidad = () => {
      if (document.visibilityState === 'hidden') {
        parar()
        setEstado((e) => (e === 'leyendo' ? 'sin-camara' : e))
        setAviso('La cámara se ha cerrado al salir de la app.')
      }
    }
    void empezar()
    document.addEventListener('visibilitychange', visibilidad)
    return () => {
      document.removeEventListener('visibilitychange', visibilidad)
      parar()
    }
    // terminar solo usa refs
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const deFoto = async (archivo: File | undefined) => {
    if (!archivo) return
    setAviso('Leyendo la foto…')
    try {
      const codigo = await leerCodigo(archivo)
      if (codigo) return terminar(codigo, 'foto')
      setAviso('No se ve ningún código en la foto. Prueba más cerca y con luz, o escríbelo.')
    } catch (e) {
      registrar('aviso', `Escáner, foto: ${(e as Error)?.message ?? e}`)
      setAviso('No se ha podido leer la foto. Escribe el código.')
    }
  }
  const limpio = escrito.replace(/\D/g, '')
  const valido = codigoValido(limpio)

  return (
    <div className="fixed inset-0 z-[70] flex flex-col bg-black text-white" role="dialog" aria-label="Escanear código de barras">
      <div className="flex items-center justify-between px-4 pt-[max(env(safe-area-inset-top),12px)] pb-2">
        <span className="text-[17px] font-semibold">Escanear</span>
        <button aria-label="Cerrar el escáner" className="grid size-11 place-items-center rounded-full bg-white/15 active:bg-white/25" onClick={onCerrar}>
          <X className="size-6" />
        </button>
      </div>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <video ref={video} className="absolute inset-0 size-full object-cover" playsInline muted autoPlay aria-hidden="true" />
        {estado !== 'mano' && (
          <div className="pointer-events-none absolute inset-x-8 top-1/2 h-36 -translate-y-1/2 rounded-2xl border-2 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
        )}
        <p className="absolute inset-x-6 bottom-6 text-center text-[15px] text-white/90" aria-live="polite">
          {aviso ?? (estado === 'iniciando' ? 'Abriendo la cámara…' : estado === 'leyendo' ? 'Apunta al código de barras' : '')}
        </p>
      </div>
      {estado === 'mano' ? (
        <div className="space-y-3 bg-zinc-900 px-4 pt-4 pb-[max(env(safe-area-inset-bottom),16px)]">
          <input
            autoFocus
            inputMode="numeric"
            value={escrito}
            onChange={(e) => setEscrito(e.target.value)}
            placeholder="8 o 13 cifras"
            aria-label="Código de barras"
            className="h-12 w-full rounded-xl bg-white/10 px-4 text-[20px] tracking-widest text-white outline-none placeholder:text-white/40"
          />
          {limpio.length >= 8 && !valido && <p className="text-[13px] text-[#FF9F0A]">Revisa el código: alguna cifra no cuadra.</p>}
          <button className="h-12 w-full rounded-xl bg-white text-[17px] font-semibold text-black disabled:opacity-40" disabled={!valido} onClick={() => terminar(limpio, 'a mano')}>
            Buscar
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2 bg-zinc-900 px-4 pt-3 pb-[max(env(safe-area-inset-bottom),16px)]">
          <button className="flex h-12 items-center justify-center gap-2 rounded-xl bg-white/15 text-[15px] active:bg-white/25" onClick={() => foto.current?.click()}>
            <Camera className="size-5" /> Hacer una foto
          </button>
          <button className="flex h-12 items-center justify-center gap-2 rounded-xl bg-white/15 text-[15px] active:bg-white/25" onClick={() => setEstado('mano')}>
            <Keyboard className="size-5" /> Escribirlo
          </button>
          <input ref={foto} type="file" accept="image/*" capture="environment" className="hidden" aria-label="Foto del código de barras" onChange={(e) => void deFoto(e.target.files?.[0])} />
        </div>
      )}
    </div>
  )
}
