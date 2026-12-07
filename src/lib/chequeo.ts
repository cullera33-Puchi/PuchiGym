/**
 * Chequeo antes de empezar (v0.7.0): cómo has dormido, con cuánta energía llegas y si algo te molesta. Con
 * respuestas bajas, la app propone la sesión más suave (variantes un paso más fáciles y sin la progresión) o, si
 * todo va mal, movilidad en su lugar. Lo contestado se guarda con la sesión.
 */
import type { Chequeo } from './tipos'

export const CHEQUEO_INICIAL: Chequeo = { sueno: 'bien', energia: 'normal', molestias: false }

export type Consejo = 'normal' | 'suave' | 'movilidad'

const PUNTOS_SUENO: Record<Chequeo['sueno'], number> = { bien: 0, regular: 1, mal: 2 }
const PUNTOS_ENERGIA: Record<Chequeo['energia'], number> = { alta: 0, normal: 0, baja: 2 }

/** Qué conviene hoy según el chequeo: con 2 puntos o más, más suave; con 4 (mal sueño y sin energía), movilidad */
export function consejoChequeo(c: Chequeo): { consejo: Consejo; texto: string | null } {
  const puntos = PUNTOS_SUENO[c.sueno] + PUNTOS_ENERGIA[c.energia]
  if (puntos >= 4) return { consejo: 'movilidad', texto: 'Has dormido mal y llegas sin energía. Hoy te conviene más la movilidad de 10 minutos; si entrenas, mejor en suave.' }
  if (puntos >= 2) return { consejo: 'suave', texto: 'Hoy mejor en suave: variantes un paso más fáciles y sin subir repeticiones. No cuenta para subir en los ejercicios.' }
  if (puntos === 1) return { consejo: 'normal', texto: 'Si a mitad notas que no es tu día, «Terminar» guarda lo hecho.' }
  return { consejo: 'normal', texto: null }
}

/** Para el registro y para Claude: el chequeo en una palabra por pregunta */
export function textoChequeo(c: Chequeo): string {
  const sueno = { bien: 'ha dormido bien', regular: 'ha dormido regular', mal: 'ha dormido mal' }[c.sueno]
  const energia = { alta: 'mucha energía', normal: 'energía normal', baja: 'poca energía' }[c.energia]
  return `${sueno}, ${energia}${c.molestias ? ', con molestias' : ''}`
}
