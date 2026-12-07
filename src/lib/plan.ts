/**
 * Plan de la semana y avance del programa.
 *
 * El plan no se guarda: se calcula cada vez con el objetivo semanal (sesiones de pesas y de bici), los días
 * preferidos, lo ya hecho y los cambios a mano («hoy no puedo», mover un día). Si un día no se entrena, el
 * resto de la semana se recoloca solo. El programa avanza por sesiones hechas: la siguiente espera.
 */
import { lunesDe, sumarDias } from './fechas'
import { PRUEBAS, programa, programaDeNivel, type Plantilla, type Programa } from './programas'
import type { CambioPlan, DiaSemana, Material, Perfil, Sesion, TipoDia } from './tipos'

export type EstadoDia = 'hecho' | 'hoy' | 'pendiente' | 'sin hacer' | 'descanso'

/** Lo que se entrena: un día doble lleva las dos */
export type Actividad = 'pesas' | 'bici'

export interface DiaPlan {
  fecha: string
  dia: DiaSemana
  /** Lo que toca o se hizo ese día (doble: pesa y bici) */
  tipo: TipoDia
  estado: EstadoDia
  hechas: Sesion[]
  /** Lo que queda por hacer ese día (hoy, si ya se hizo una de las dos, solo la otra) */
  falta: Actividad[]
  /** El día tiene un cambio puesto a mano */
  fijado: boolean
}

export interface PlanSemana {
  lunes: string
  dias: DiaPlan[]
  objetivo: { pesas: number; bici: number }
  hechas: { pesas: number; bici: number }
  /** Sesiones que ya no caben en lo que queda de semana */
  noCaben: { pesas: number; bici: number }
  /** Días a los que se ha juntado la bici detrás de la pesa porque no quedaban días libres */
  juntadas: string[]
}

type DatosPlan = Pick<Perfil, 'sesiones_pesas' | 'sesiones_bici' | 'dias_pesas' | 'dias_bici'>

const ACTIVIDADES: Actividad[] = ['pesas', 'bici']

export const diaDe = (fecha: string, lunes: string): DiaSemana => Math.round((Date.parse(fecha) - Date.parse(lunes)) / 86400000) as DiaSemana

export const actividadesDe = (t: TipoDia): Actividad[] => (t === 'doble' ? ['pesas', 'bici'] : t === 'descanso' ? [] : [t])

export function tipoDe(a: Iterable<Actividad>): TipoDia {
  const l = new Set(a)
  return l.has('pesas') && l.has('bici') ? 'doble' : l.has('pesas') ? 'pesas' : l.has('bici') ? 'bici' : 'descanso'
}

/** Días marcados a la vez como de pesa y de bici */
export function diasDobles(p: Pick<Perfil, 'dias_pesas' | 'dias_bici'>): number {
  return p.dias_pesas.filter((d) => p.dias_bici.includes(d)).length
}

/** Sesiones que caben en la semana: una por día, más una por cada día de pesa y bici */
export function sesionesQueCaben(p: Pick<Perfil, 'dias_pesas' | 'dias_bici'>): number {
  return 7 + diasDobles(p)
}

/** Sesión suelta de movilidad, la que se propone los días de descanso */
export const PLANTILLA_MOVILIDAD = 'movilidad'

/**
 * La sesión cuenta en el plan de la semana. La movilidad no (v0.6.0): es para los días de descanso y no ocupa el
 * hueco de una sesión de fuerza
 */
export const cuentaEnPlan = (s: Pick<Sesion, 'tipo' | 'plantilla'>): boolean => !(s.tipo === 'pesas' && s.plantilla === PLANTILLA_MOVILIDAD)

export function planSemana(perfil: DatosPlan, todas: Sesion[], cambios: CambioPlan[], hoy: string): PlanSemana {
  const sesiones = todas.filter(cuentaEnPlan)
  const lunes = lunesDe(hoy)
  const fechas = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i))
  const domingo = fechas[6]
  const deLaSemana = sesiones.filter((s) => s.fecha >= lunes && s.fecha <= domingo)
  const hechasDe = (f: string) => deLaSemana.filter((s) => s.fecha === f)
  const hechoEn = (f: string) => ACTIVIDADES.filter((a) => hechasDe(f).some((s) => s.tipo === a))
  const hechas = {
    pesas: deLaSemana.filter((s) => s.tipo === 'pesas').length,
    bici: deLaSemana.filter((s) => s.tipo === 'bici').length,
  }
  const objetivo = { pesas: perfil.sesiones_pesas, bici: perfil.sesiones_bici }
  const cambio = new Map(cambios.filter((c) => c.fecha >= lunes && c.fecha <= domingo).map((c) => [c.fecha, c.tipo]))
  const preferidas = (f: string): Actividad[] => {
    const d = diaDe(f, lunes)
    return ACTIVIDADES.filter((a) => (a === 'pesas' ? perfil.dias_pesas : perfil.dias_bici).includes(d))
  }

  const futuros = fechas.filter((f) => f >= hoy)
  const quedan = { pesas: Math.max(0, objetivo.pesas - hechas.pesas), bici: Math.max(0, objetivo.bici - hechas.bici) }
  const asignado = new Map<string, Set<Actividad>>(futuros.map((f) => [f, new Set()]))
  /** Días que no recibe el reparto automático: fijados a mano u hoy con algo ya hecho */
  const cerrado = new Set<string>()
  const poner = (f: string, a: Actividad) => {
    asignado.get(f)?.add(a)
    quedan[a] = Math.max(0, quedan[a] - 1)
  }

  // Hoy con algo ya hecho: si era un día de pesa y bici y se ha hecho una, queda la otra. Si se hizo otra cosa, el día se
  // cierra, salvo que se haya fijado a mano después (por ejemplo, añadir la pesa tras la bici)
  const hechoHoy = hechoEn(hoy)
  if (hechoHoy.length) {
    cerrado.add(hoy)
    const c = cambio.get(hoy)
    const planeado = c ? actividadesDe(c) : preferidas(hoy)
    if (c || planeado.some((a) => hechoHoy.includes(a))) for (const a of planeado) if (!hechoHoy.includes(a) && (c || quedan[a] > 0)) poner(hoy, a)
  }

  // Lo fijado a mano
  for (const f of futuros) {
    const c = cambio.get(f)
    if (!c || cerrado.has(f)) continue
    cerrado.add(f)
    for (const a of actividadesDe(c)) poner(f, a)
  }

  // Pesas ese día: asignadas o hechas, también el domingo de la semana anterior (v0.5.1: solo miraba esta semana)
  const esPesas = (f: string) => !!asignado.get(f)?.has('pesas') || sesiones.some((s) => s.fecha === f && s.tipo === 'pesas')
  const pegado = (f: string) => esPesas(sumarDias(f, -1)) || esPesas(sumarDias(f, 1))
  /** Pegado a un día de pesas que no es de los preferidos (hecho de más o fijado a mano): dos días seguidos que el usuario no eligió */
  const pegadoSinElegir = (f: string) => [-1, 1].some((d) => esPesas(sumarDias(f, d)) && !preferidas(sumarDias(f, d)).includes('pesas'))

  // Los días preferidos de cada tipo; un día preferido de los dos queda de pesa y bici. Un día de pesas pegado a otro
  // que no se eligió se deja para el reparto de abajo, que busca días sin pesas al lado (v0.5.1)
  for (const a of ACTIVIDADES)
    for (const f of futuros) {
      if (!quedan[a]) break
      if (!cerrado.has(f) && preferidas(f).includes(a) && !(a === 'pesas' && pegadoSinElegir(f))) poner(f, a)
    }

  // Lo que falta, en días libres. Las pesas, mejor sin dos días seguidos
  for (const a of ACTIVIDADES)
    while (quedan[a] > 0) {
      const libres = futuros.filter((f) => !cerrado.has(f) && !asignado.get(f)?.size)
      if (!libres.length) break
      poner((a === 'pesas' ? libres.find((f) => !pegado(f)) : undefined) ?? libres[0], a)
    }
  // Sin días libres, la bici que falta va detrás de un día de pesa (decisión del usuario). Las pesas no se juntan:
  // necesitan días de descanso entre medias. Los días fijados a mano no se tocan
  const juntadas: string[] = []
  while (quedan.bici > 0) {
    const f = futuros.find((x) => !cerrado.has(x) && asignado.get(x)?.size === 1 && asignado.get(x)?.has('pesas'))
    if (!f) break
    poner(f, 'bici')
    juntadas.push(f)
  }
  const noCaben = { ...quedan }

  const dias: DiaPlan[] = fechas.map((fecha) => {
    const dia = diaDe(fecha, lunes)
    const suyas = hechasDe(fecha)
    const fijado = cambio.has(fecha)
    if (fecha < hoy) {
      if (suyas.length) return { fecha, dia, tipo: tipoDe(hechoEn(fecha)), estado: 'hecho', hechas: suyas, falta: [], fijado }
      // Lo que tocaba según los días preferidos o el cambio a mano: si no se hizo, queda «sin hacer»
      const tocaba = cambio.get(fecha) ?? tipoDe(preferidas(fecha))
      return { fecha, dia, tipo: tocaba, estado: tocaba === 'descanso' ? 'descanso' : 'sin hacer', hechas: [], falta: [], fijado }
    }
    const falta = ACTIVIDADES.filter((a) => asignado.get(fecha)?.has(a))
    const tipo = tipoDe([...hechoEn(fecha), ...falta])
    const estado: EstadoDia = fecha === hoy ? (suyas.length && !falta.length ? 'hecho' : 'hoy') : tipo === 'descanso' ? 'descanso' : 'pendiente'
    return { fecha, dia, tipo, estado, hechas: suyas, falta, fijado }
  })
  return { lunes, dias, objetivo, hechas, noCaben, juntadas }
}

/** Cambios del plan tras fijar un día (null quita el cambio y lo deja automático) */
export function fijarDia(cambios: CambioPlan[], fecha: string, tipo: TipoDia | null): CambioPlan[] {
  const resto = cambios.filter((c) => c.fecha !== fecha)
  return tipo ? [...resto, { fecha, tipo }].sort((a, b) => a.fecha.localeCompare(b.fecha)) : resto
}

/** Quita los cambios de hace más de 8 semanas (ya no sirven para nada) */
export function limpiarCambios(cambios: CambioPlan[], hoy: string): CambioPlan[] {
  const limite = sumarDias(lunesDe(hoy), -56)
  return cambios.filter((c) => c.fecha >= limite)
}

// ---------------------------------------------------------------------------- Programa

export interface Progreso {
  programa: Programa
  hechas: number
  total: number
  /** Semana del programa en la que se está (1 a semanas) */
  semana: number
  siguiente: Plantilla | null
  terminado: boolean
}

/** Material con el que entrena: pesa rusa, mancuerna o solo el cuerpo */
export const materialDe = (perfil: Pick<Perfil, 'material'>): Material => perfil.material

/** Cómo se llama el entreno de fuerza en pantalla: «pesa» con pesa rusa y «fuerza» con mancuerna o sin pesa */
export const nombreFuerza = (perfil: Pick<Perfil, 'material'> | null | undefined): 'pesa' | 'fuerza' => (perfil && perfil.material !== 'pesa' ? 'fuerza' : 'pesa')

export function progresoPrograma(perfil: Pick<Perfil, 'programa_id' | 'programa_desde' | 'nivel' | 'material'>, sesiones: Sesion[]): Progreso {
  const p = programa(perfil.programa_id) ?? programaDeNivel(perfil.nivel, materialDe(perfil))
  const hechas = sesiones.filter((s) => s.tipo === 'pesas' && !s.prueba && s.programa_id === p.id && s.inicio >= perfil.programa_desde).length
  const total = p.sesiones.length
  const terminado = hechas >= total
  return {
    programa: p,
    hechas: Math.min(hechas, total),
    total,
    semana: Math.min(p.semanas, Math.floor(Math.min(hechas, total - 1) / p.sesionesSemana) + 1),
    siguiente: terminado ? null : p.sesiones[hechas],
    terminado,
  }
}

/**
 * Prueba de nivel que vale: real y con algo medido (v0.5.1: antes valía una dejada en el calentamiento). Una
 * terminada antes con parte medida vale: lo que falte sale como «Sin hacer» en las marcas
 */
export const pruebaValida = (s: Sesion): boolean => !s.prueba && s.series.length > 0

/** Ya hay una prueba de nivel con ese material (al pasar a la pesa, se hace la suya) */
export function hayPrueba(sesiones: Sesion[], material: Material = 'pesa'): boolean {
  return sesiones.some((s) => s.plantilla === PRUEBAS[material].id && pruebaValida(s))
}

export type Siguiente = { tipo: 'prueba'; plantilla: Plantilla } | { tipo: 'programa'; plantilla: Plantilla; progreso: Progreso } | { tipo: 'fin'; progreso: Progreso }

/** La próxima sesión de pesas: la prueba inicial, la siguiente del programa o el aviso de programa terminado */
export function siguientePesas(perfil: Perfil, sesiones: Sesion[]): Siguiente {
  const material = materialDe(perfil)
  if (!hayPrueba(sesiones, material)) return { tipo: 'prueba', plantilla: PRUEBAS[material] }
  const progreso = progresoPrograma(perfil, sesiones)
  if (progreso.siguiente) return { tipo: 'programa', plantilla: progreso.siguiente, progreso }
  return { tipo: 'fin', progreso }
}
