/**
 * De una sesión (plantilla) a la lista de pasos que sigue el entreno guiado: cada ejercicio, cada serie
 * y cada descanso, en orden. Funciones puras, con sus pruebas.
 */
import { ejercicio, varianteDe } from './ejercicios'
import type { Bloque, Carga, Item, Plantilla } from './programas'
import type { Perfil, TiemposSesion } from './tipos'

/**
 * Cómo se hace cada paso de trabajo:
 *  - reps: se hacen las repeticiones y se pulsa «Hecho».
 *  - segundos: cuenta atrás; al terminar pasa solo.
 *  - emom: un minuto; las repeticiones al empezar y el resto del minuto se descansa.
 *  - maximo: prueba, se apunta cuántas han salido.
 *  - cronometro: prueba por tiempo, se para cuando ya no se aguanta.
 */
export type Modo = 'reps' | 'segundos' | 'emom' | 'maximo' | 'cronometro'

export interface PasoTrabajo {
  tipo: 'trabajo'
  bloque: number
  bloqueTipo: Bloque['tipo']
  bloqueTitulo: string
  ejercicio: string
  variante: number | null
  modo: Modo
  /** Repeticiones o segundos que se piden (0 en las pruebas) */
  objetivo: number
  /** Duración fija de la cuenta atrás (segundos y emom) */
  duracion: number | null
  kg: number | null
  porLados: boolean
  /** Posición: serie 2 de 3, vuelta 1 de 4 o minuto 5 de 10 */
  posicion: string
  /** Se guarda como serie hecha (el calentamiento y los estiramientos, no) */
  registrar: boolean
}

export interface PasoDescanso {
  tipo: 'descanso'
  bloque: number
  bloqueTipo: Bloque['tipo']
  segundos: number
  /** Entre bloques: para preparar la pesa o cambiar de sitio */
  cambio: boolean
}

export type Paso = PasoTrabajo | PasoDescanso

/** Descanso entre un bloque y el siguiente */
export const DESCANSO_ENTRE_BLOQUES = 30

/** Kilos para una carga: con una sola pesa, siempre esa; con varias, la ligera, la del medio o la pesada */
export function kgPara(carga: Carga | undefined, pesas: number[]): number | null {
  if (!carga || !pesas.length) return null
  const orden = [...pesas].sort((a, b) => a - b)
  if (carga === 'ligera') return orden[0]
  if (carga === 'pesada') return orden[orden.length - 1]
  return orden[Math.floor((orden.length - 1) / 2)]
}

type DatosPerfil = Pick<Perfil, 'pesas' | 'variantes'>

function trabajo(b: Bloque, i: number, it: Item, perfil: DatosPerfil, modo: Modo, posicion: string): PasoTrabajo {
  const e = ejercicio(it.ejercicio)
  const objetivo = modo === 'maximo' || modo === 'cronometro' ? 0 : (it.reps ?? it.segundos ?? 0)
  return {
    tipo: 'trabajo',
    bloque: i,
    bloqueTipo: b.tipo,
    bloqueTitulo: b.titulo,
    ejercicio: e.id,
    variante: varianteDe(e, perfil.variantes),
    modo,
    objetivo,
    duracion: modo === 'emom' ? 60 : modo === 'segundos' ? objetivo : null,
    kg: e.grupo === 'pesa' ? kgPara(it.carga ?? 'media', perfil.pesas) : null,
    porLados: e.porLados,
    posicion,
    registrar: b.tipo !== 'tiempo',
  }
}

const modoDe = (it: Item): Modo => (it.segundos !== undefined && it.reps === undefined ? 'segundos' : 'reps')

export function crearPasos(p: Plantilla, perfil: DatosPerfil): Paso[] {
  const pasos: Paso[] = []
  const descanso = (b: Bloque, i: number, segundos: number, cambio = false) => {
    if (segundos > 0) pasos.push({ tipo: 'descanso', bloque: i, bloqueTipo: b.tipo, segundos, cambio })
  }
  p.bloques.forEach((b, i) => {
    if (i > 0 && pasos.length) {
      const anterior = p.bloques[i - 1]
      // Del calentamiento al primer bloque y de ahí a los estiramientos, el mismo margen para colocarse
      descanso(b, i, anterior.tipo === 'tiempo' && b.tipo === 'tiempo' ? 0 : DESCANSO_ENTRE_BLOQUES, true)
    }
    const desde = pasos.length
    switch (b.tipo) {
      case 'tiempo':
        b.items.forEach((it, k) => pasos.push(trabajo(b, i, it, perfil, 'segundos', `${k + 1} de ${b.items.length}`)))
        break
      case 'series': {
        const orden: { it: Item; s: number; total: number }[] = []
        const maxSeries = Math.max(...b.items.map((it) => it.series ?? 1))
        if (b.alternar) {
          for (let s = 1; s <= maxSeries; s++) for (const it of b.items) if ((it.series ?? 1) >= s) orden.push({ it, s, total: it.series ?? 1 })
        } else {
          for (const it of b.items) for (let s = 1; s <= (it.series ?? 1); s++) orden.push({ it, s, total: it.series ?? 1 })
        }
        orden.forEach(({ it, s, total }, k) => {
          pasos.push(trabajo(b, i, it, perfil, modoDe(it), `Serie ${s} de ${total}`))
          if (k < orden.length - 1) descanso(b, i, b.descanso)
        })
        break
      }
      case 'circuito':
        for (let v = 1; v <= b.vueltas; v++) {
          b.items.forEach((it, k) => {
            pasos.push(trabajo(b, i, it, perfil, modoDe(it), `Vuelta ${v} de ${b.vueltas}`))
            const ultimo = k === b.items.length - 1
            if (!ultimo) descanso(b, i, b.descanso)
            else if (v < b.vueltas) descanso(b, i, b.descanso_vuelta)
          })
        }
        break
      case 'emom':
        for (let m = 0; m < b.minutos; m++) {
          pasos.push(trabajo(b, i, b.items[m % b.items.length], perfil, 'emom', `Minuto ${m + 1} de ${b.minutos}`))
        }
        break
      case 'prueba':
        b.items.forEach((it, k) => {
          const e = ejercicio(it.ejercicio)
          pasos.push(trabajo(b, i, it, perfil, e.medida === 'segundos' ? 'cronometro' : 'maximo', `Prueba ${k + 1} de ${b.items.length}`))
          if (k < b.items.length - 1) descanso(b, i, b.descanso)
        })
        break
    }
    // Un bloque vacío no deja su descanso de entrada colgando
    if (pasos.length === desde && pasos.at(-1)?.tipo === 'descanso') pasos.pop()
  })
  return pasos
}

/** Segundos aproximados de un paso: 3 s por repetición (el doble si es por lados) y un margen para colocarse */
export function segundosPaso(p: Paso): number {
  if (p.tipo === 'descanso') return p.segundos
  if (p.duracion !== null) return p.duracion
  if (p.modo === 'maximo' || p.modo === 'cronometro') return 60
  return p.objetivo * 3 * (p.porLados ? 2 : 1) + 5
}

export function estimarSegundos(pasos: Paso[]): number {
  return pasos.reduce((s, p) => s + segundosPaso(p), 0)
}

export function estimarMinutos(pasos: Paso[]): number {
  return Math.max(1, Math.round(estimarSegundos(pasos) / 60))
}

/** Tipo de esfuerzo de cada bloque, para las calorías */
export function tipoTiempo(b: Bloque['tipo']): keyof TiemposSesion {
  if (b === 'tiempo') return 'suave'
  if (b === 'circuito' || b === 'emom') return 'circuito'
  return 'fuerza'
}

/** Texto corto de lo que se pide: «8 reps», «8 por lado», «30 s», «Al máximo» */
export function textoObjetivo(p: PasoTrabajo): string {
  if (p.modo === 'maximo') return 'Las que salgan bien'
  if (p.modo === 'cronometro') return 'Lo que aguantes'
  if (p.modo === 'segundos') return p.porLados ? `${p.objetivo} s, cambiando de lado a la mitad` : `${p.objetivo} s`
  return p.porLados ? `${p.objetivo} por lado` : `${p.objetivo} repeticiones`
}
