/**
 * De una sesión (plantilla) a la lista de pasos que sigue el entreno guiado: cada ejercicio, cada serie
 * y cada descanso, en orden. Funciones puras, con sus pruebas.
 */
import { ejercicio, varianteDe } from './ejercicios'
import { kgMancuerna, kgPara } from './pesas'
import { arregloMolestia, DESCANSO_MIN, incrementoDe } from './progresion'
import type { Bloque, Item, Plantilla } from './programas'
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
  /** Paso de progresión aplicado al objetivo (0 sin progresión) */
  progresion: number
  /** Ejercicio que se cambió por este porque molesta */
  enLugarDe: string | null
  /** Variante bajada porque el ejercicio molesta */
  porMolestia: boolean
  /** Más fácil que de costumbre porque hoy la sesión va en suave (v0.7.0): variante o peso un paso por debajo */
  masFacil?: boolean
}

export interface PasoDescanso {
  tipo: 'descanso'
  bloque: number
  bloqueTipo: Bloque['tipo']
  segundos: number
  /** Entre bloques: para preparar la pesa o cambiar de sitio */
  cambio: boolean
  /** Ejercicio que se acaba de hacer: el descanso se ajusta a su medida */
  tras: string | null
  /** Kilos a los que poner la mancuerna para lo siguiente (v0.6.0): solo cuando cambia */
  kg?: number
}

export type Paso = PasoTrabajo | PasoDescanso

/** Descanso entre un bloque y el siguiente */
export const DESCANSO_ENTRE_BLOQUES = 30

export { kgPara } from './pesas'

/** Segundos para cambiar el peso de la mancuerna entre un ejercicio y otro (discos y rosca) */
export const DESCANSO_CAMBIO_PESO = 45

export type DatosPerfil = Pick<Perfil, 'pesas' | 'variantes'> &
  Partial<Pick<Perfil, 'descansos' | 'molestias' | 'progresion' | 'mancuerna' | 'kg_mancuerna'>> & {
    /** Sesión en suave por el chequeo (v0.7.0): variantes y peso de la mancuerna un paso por debajo, sin progresión */
    suave?: boolean
  }

function trabajo(b: Bloque, i: number, it: Item, perfil: DatosPerfil, modo: Modo, posicion: string, hoy: string): PasoTrabajo {
  let e = ejercicio(it.ejercicio)
  let variante = varianteDe(e, perfil.variantes)
  let enLugarDe: string | null = null
  let porMolestia = false
  let base = it.reps ?? it.segundos ?? 0
  // Lo que molesta: variante más fácil o un ejercicio de otra zona (en las pruebas, no: miden el máximo)
  const arreglo = b.tipo === 'prueba' ? null : arregloMolestia(e.id, variante, perfil.molestias, hoy)
  if (arreglo?.tipo === 'variante') {
    variante = arreglo.variante
    porMolestia = true
  } else if (arreglo?.tipo === 'recambio') {
    const otro = ejercicio(arreglo.ejercicio)
    if (otro.medida !== e.medida && b.tipo !== 'tiempo') {
      base = otro.medida === 'segundos' ? 20 : 8
      if (modo === 'segundos' || modo === 'reps') modo = otro.medida === 'segundos' ? 'segundos' : 'reps'
    }
    enLugarDe = e.id
    e = otro
    variante = varianteDe(e, perfil.variantes)
  }
  // En suave (v0.7.0): un paso más fácil en el trabajo, salvo lo que ya se cambió por una molestia
  const suave = !!perfil.suave && b.tipo !== 'tiempo' && b.tipo !== 'prueba'
  let masFacil = false
  if (suave && !arreglo && e.variantes && variante !== null && variante > 0) {
    variante--
    masFacil = true
  }
  // Progresión: solo en el trabajo del programa (no en calentamiento, estiramientos ni pruebas), y en suave no
  const nivel = b.tipo === 'tiempo' || b.tipo === 'prueba' || enLugarDe || suave ? 0 : (perfil.progresion?.[e.id]?.nivel ?? 0)
  const objetivo = modo === 'maximo' || modo === 'cronometro' ? 0 : base + nivel * incrementoDe(e)
  // En la prueba de nivel, la mancuerna va con el peso de la prueba, no con el que haya subido cada ejercicio
  let kg = e.grupo === 'pesa' ? kgPara(it.carga ?? 'media', perfil.pesas) : e.grupo === 'mancuerna' ? kgMancuerna(e.id, it.carga, { mancuerna: perfil.mancuerna ?? [], kg_mancuerna: b.tipo === 'prueba' ? {} : perfil.kg_mancuerna }) : null
  if (suave && kg !== null && e.grupo === 'mancuerna') {
    const menos = [...(perfil.mancuerna ?? [])].reverse().find((k) => k < kg! - 1e-9)
    if (menos !== undefined) {
      kg = menos
      masFacil = true
    }
  }
  return {
    tipo: 'trabajo',
    bloque: i,
    bloqueTipo: b.tipo,
    bloqueTitulo: b.titulo,
    ejercicio: e.id,
    variante,
    modo,
    objetivo,
    duracion: modo === 'emom' ? 60 : modo === 'segundos' ? objetivo : null,
    kg,
    porLados: e.porLados,
    posicion,
    registrar: b.tipo !== 'tiempo',
    progresion: nivel,
    enLugarDe,
    porMolestia,
    ...(masFacil ? { masFacil } : {}),
  }
}

const modoDe = (it: Item): Modo => (it.segundos !== undefined && it.reps === undefined ? 'segundos' : 'reps')

/**
 * Pasos de una sesión con lo aprendido del perfil: variante elegida, paso de progresión, descanso a medida
 * después de cada ejercicio y ejercicios que molestan (hasta el día `hoy`).
 */
export function crearPasos(p: Plantilla, perfil: DatosPerfil, hoy = ''): Paso[] {
  const pasos: Paso[] = []
  const descanso = (b: Bloque, i: number, segundos: number, cambio = false) => {
    if (segundos <= 0) return
    const anterior = pasos.at(-1)
    const tras = anterior?.tipo === 'trabajo' ? anterior.ejercicio : null
    const ajuste = !cambio && tras ? (perfil.descansos?.[tras] ?? 0) : 0
    pasos.push({ tipo: 'descanso', bloque: i, bloqueTipo: b.tipo, segundos: ajuste ? Math.max(DESCANSO_MIN, segundos + ajuste) : segundos, cambio, tras })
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
        b.items.forEach((it, k) => pasos.push(trabajo(b, i, it, perfil, 'segundos', `${k + 1} de ${b.items.length}`, hoy)))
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
          pasos.push(trabajo(b, i, it, perfil, modoDe(it), `Serie ${s} de ${total}`, hoy))
          if (k < orden.length - 1) descanso(b, i, b.descanso)
        })
        break
      }
      case 'circuito':
        for (let v = 1; v <= b.vueltas; v++) {
          b.items.forEach((it, k) => {
            pasos.push(trabajo(b, i, it, perfil, modoDe(it), `Vuelta ${v} de ${b.vueltas}`, hoy))
            const ultimo = k === b.items.length - 1
            if (!ultimo) descanso(b, i, b.descanso)
            else if (v < b.vueltas) descanso(b, i, b.descanso_vuelta)
          })
        }
        break
      case 'emom':
        for (let m = 0; m < b.minutos; m++) {
          pasos.push(trabajo(b, i, b.items[m % b.items.length], perfil, 'emom', `Minuto ${m + 1} de ${b.minutos}`, hoy))
        }
        break
      case 'prueba':
        b.items.forEach((it, k) => {
          const e = ejercicio(it.ejercicio)
          pasos.push(trabajo(b, i, it, perfil, e.medida === 'segundos' ? 'cronometro' : 'maximo', `Prueba ${k + 1} de ${b.items.length}`, hoy))
          if (k < b.items.length - 1) descanso(b, i, b.descanso)
        })
        break
    }
    // Un bloque vacío no deja su descanso de entrada colgando
    if (pasos.length === desde && pasos.at(-1)?.tipo === 'descanso') pasos.pop()
  })
  return conCambiosDePeso(pasos)
}

/**
 * Mancuerna regulable (v0.6.0): antes del primer ejercicio con ella y de cada cambio de peso, el descanso dice a
 * qué peso ponerla y dura al menos DESCANSO_CAMBIO_PESO segundos si hay que cambiarla. Sin descanso delante, se añade.
 */
function conCambiosDePeso(pasos: Paso[]): Paso[] {
  const r: Paso[] = []
  let actual: number | null = null
  for (const p of pasos) {
    if (p.tipo === 'trabajo' && p.kg !== null && ejercicio(p.ejercicio).grupo === 'mancuerna' && p.kg !== actual) {
      const cambio = actual !== null
      const anterior = r.at(-1)
      if (anterior?.tipo === 'descanso') r[r.length - 1] = { ...anterior, kg: p.kg, segundos: cambio ? Math.max(anterior.segundos, DESCANSO_CAMBIO_PESO) : anterior.segundos }
      else r.push({ tipo: 'descanso', bloque: p.bloque, bloqueTipo: p.bloqueTipo, segundos: cambio ? DESCANSO_CAMBIO_PESO : 15, cambio: true, tras: null, kg: p.kg })
      actual = p.kg
    }
    r.push(p)
  }
  return r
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
