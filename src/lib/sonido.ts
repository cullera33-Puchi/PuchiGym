/**
 * Avisos del entreno guiado: pitidos, voz y pantalla encendida.
 *
 * En el iPhone una app web no puede vibrar con navigator.vibrate (se usa el toque háptico de haptica.ts al
 * pulsar), así que los avisos son con sonido. Safari solo deja sonar audio después de un toque: el contexto
 * de audio se prepara al pulsar «Empezar».
 */
import { registrar } from './registro'

let contexto: AudioContext | null = null

/**
 * Que los pitidos suenen por encima de la música de otra app (Spotify) en lugar de pararla (v0.6.0): sesión de
 * audio «ambiente», que además respeta el modo silencio. Safari 17 o posterior; en otros navegadores no hace nada
 */
export function mezclarConOtraMusica(): void {
  try {
    const sesion = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
    if (sesion && sesion.type !== 'ambient') sesion.type = 'ambient'
  } catch {
    // sin Audio Session API
  }
}

/** Prepara el audio dentro de un toque del usuario (requisito de iOS) */
export function prepararAudio(): void {
  mezclarConOtraMusica()
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    if (!contexto) {
      contexto = new Ctx()
      // Para el registro (v0.14.0): otra app (un vídeo, una llamada) le quita el audio a la app
      const c = contexto
      c.onstatechange = () => {
        if ((c.state as string) === 'interrupted') registrar('info', 'Audio de la app interrumpido por otra app')
      }
    }
    // Tras una llamada o Siri, Safari lo deja «interrupted»: se reanuda en cualquier estado que no sea «running»
    if (contexto.state !== 'running') void contexto.resume()
    // Un sonido vacío desbloquea el audio en iOS
    const o = contexto.createOscillator()
    const g = contexto.createGain()
    g.gain.value = 0
    o.connect(g).connect(contexto.destination)
    o.start()
    o.stop(contexto.currentTime + 0.01)
    // La voz también se desbloquea con un primer mensaje vacío
    if ('speechSynthesis' in window) window.speechSynthesis.speak(new SpeechSynthesisUtterance(''))
  } catch (e) {
    registrar('aviso', `Audio no disponible: ${(e as Error)?.message ?? e}`)
  }
}

/** Reanuda el audio si Safari lo paró (llamada, Siri): se llama en cada toque del entreno */
export function reanudarAudio(): void {
  try {
    if (contexto && contexto.state !== 'running') void contexto.resume()
  } catch {
    // sin sonido
  }
}

/** Pitido corto (cuenta atrás) o largo (cambio) */
export function pitar(tipo: 'corto' | 'largo' = 'corto'): void {
  try {
    if (!contexto) return
    if (contexto.state !== 'running') void contexto.resume()
    const o = contexto.createOscillator()
    const g = contexto.createGain()
    o.type = 'sine'
    o.frequency.value = tipo === 'largo' ? 1046 : 880
    const t = contexto.currentTime
    const dur = tipo === 'largo' ? 0.45 : 0.12
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g).connect(contexto.destination)
    o.start(t)
    o.stop(t + dur + 0.02)
  } catch {
    // sin sonido
  }
}

let vozElegida: SpeechSynthesisVoice | null | undefined

function vozEspanol(): SpeechSynthesisVoice | null {
  if (vozElegida !== undefined) return vozElegida
  const voces = window.speechSynthesis.getVoices()
  if (!voces.length) return null
  vozElegida = voces.find((v) => v.lang === 'es-ES' && v.localService) ?? voces.find((v) => v.lang === 'es-ES') ?? voces.find((v) => v.lang.startsWith('es')) ?? null
  return vozElegida
}

/** Dice un texto en español (sustituye a lo que estuviera diciendo) */
export function decir(texto: string): void {
  try {
    if (!('speechSynthesis' in window)) return
    const s = window.speechSynthesis
    s.cancel()
    const u = new SpeechSynthesisUtterance(texto)
    u.lang = 'es-ES'
    const v = vozEspanol()
    if (v) u.voice = v
    u.rate = 1.05
    // Cortar una frase para decir la siguiente da «interrupted» o «canceled»: eso no se anota (v0.14.0)
    u.onerror = (e) => {
      if (e.error !== 'interrupted' && e.error !== 'canceled') registrar('aviso', 'La voz no ha podido hablar', { error: e.error })
    }
    s.speak(u)
  } catch {
    // sin voz
  }
}

// ---------------------------------------------------------------------------- Pantalla encendida

let candado: WakeLockSentinel | null = null
let quiereCandado = false

let pidiendo = false

async function pedirCandado() {
  // Con uno ya activo no se pide otro: el anterior se quedaría sin soltar y la pantalla no se apagaría (v0.7.1)
  if (pidiendo || (candado && !candado.released)) return
  pidiendo = true
  try {
    if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') return
    const nuevo = await navigator.wakeLock.request('screen')
    // Si mientras tanto se terminó el entreno, se suelta enseguida: la pantalla no se queda encendida (v0.5.1)
    if (!quiereCandado) {
      void nuevo.release().catch(() => undefined)
      return
    }
    candado = nuevo
    nuevo.addEventListener('release', () => {
      if (candado === nuevo) candado = null
    })
  } catch (e) {
    registrar('aviso', `Pantalla encendida no disponible: ${(e as Error)?.message ?? e}`)
  } finally {
    pidiendo = false
  }
}

const alVolver = () => {
  if (quiereCandado && document.visibilityState === 'visible' && !candado) void pedirCandado()
}

/** Mantiene la pantalla encendida mientras dura el entreno (al volver a la app se pide otra vez) */
export function pantallaEncendida(si: boolean): void {
  quiereCandado = si
  if (si) {
    document.addEventListener('visibilitychange', alVolver)
    void pedirCandado()
  } else {
    document.removeEventListener('visibilitychange', alVolver)
    void candado?.release().catch(() => undefined)
    candado = null
  }
}
