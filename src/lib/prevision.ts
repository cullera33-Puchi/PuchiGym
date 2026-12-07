/**
 * Previsión del peso con lo que se come y lo que se entrena (v0.10.0, opción A elegida por el usuario).
 *
 * - Gasto sin entrenar: el gasto real que se mide con la comida y la báscula (o, sin datos suficientes, el de la
 *   fórmula del objetivo) menos lo que se gasta entrenando de media en esas mismas semanas.
 * - Cada semana se baja por la comida (lo que se come frente al gasto sin entrenar) y por los entrenos (sus
 *   kcal), a unas 7.700 kcal por kilo. Lo comido es la media de los días apuntados enteros de las 2 últimas
 *   semanas; los entrenos, la media de las 4 últimas (al principio, el plan de la semana).
 * - Al bajar de peso se gasta algo menos: unas 12 kcal al día menos por kilo (el reposo, unas 10 por kilo, más
 *   la actividad del día a día). Por eso la fecha se calcula día a día y no con una recta.
 * - Horquilla: lo que varía lo comido de una semana a otra (como mínimo 100 kcal al día, y 150 más mientras el
 *   gasto sea el de la fórmula). Se ensancha cuanto más lejos está la fecha.
 * - Contraste con la báscula: si la tendencia de las 4 últimas semanas se separa más de 0,2 kg por semana de lo
 *   que dice lo apuntado, se dice.
 * Sin comida apuntada, la previsión es la de la báscula (la tendencia), sin desglose.
 * Todo se calcula en el iPhone; funciones puras, con sus pruebas en `prevision.test.ts`.
 */
import { diasEnteros, gastoReal, MIN_DIAS_PROYECCION, textoAlimentacion, umbralDiaEntero } from './alimentacion'
import { kcalBici, MET, PESO_POR_DEFECTO } from './calorias'
import { textoAnalisis } from './evolucion'
import { diaLargo, lunesDe, sumarDias } from './fechas'
import { formatearKg, formatearNumero } from './formato'
import { FACTOR_ACTIVIDAD, objetivoComida, pesoActual } from './nutricion'
import { KCAL_POR_KG, mediasPorLunes, proyectar, tendencia, type Tendencia } from './peso'
import type { BaseDatos, Sesion } from './tipos'

/** Días hacia atrás de lo comido */
export const DIAS_COMIDA = 14
/** Días hacia atrás de los entrenos */
export const DIAS_ENTRENO = 28
/** Días de historial de entrenos que hacen falta para usar lo hecho en lugar del plan */
export const MIN_DIAS_ENTRENO = 14
/** kcal al día que se dejan de gastar por cada kilo que se baja */
export const KCAL_DIA_POR_KG = 12
/** Diferencia con la báscula, en kg por semana, a partir de la cual se avisa */
export const MARGEN_BASCULA = 0.2
/** Horquilla mínima, en kcal al día, y lo que se suma mientras el gasto sea el de la fórmula */
export const INCERTIDUMBRE_MIN = 100
export const INCERTIDUMBRE_FORMULA = 150
/** Más allá de 3 años no se da fecha */
export const MAX_DIAS = 3 * 365
/** Distancia al objetivo con la que se considera alcanzado */
export const EN_OBJETIVO_KG = 0.3

const diasEntre = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000)
const media = (l: number[]) => (l.length ? l.reduce((s, x) => s + x, 0) / l.length : 0)
const kcalEntre = (sesiones: Sesion[], desde: string, hasta: string) => sesiones.reduce((t, s) => (s.fecha >= desde && s.fecha <= hasta ? t + s.kcal : t), 0)
/** kcal al día a kg por semana */
export const kgSemanaDe = (kcalDia: number): number => (kcalDia * 7) / KCAL_POR_KG

/* ---------- Entrenos ---------- */

export interface KcalSesion {
  fuerza: number
  bici: number
}

/** kcal de una sesión típica de cada tipo: la media de las 8 últimas semanas o, sin sesiones, una estimación */
export function kcalPorSesion(db: BaseDatos, hoy: string): KcalSesion {
  const desde = sumarDias(hoy, -56)
  const mediaDe = (tipo: Sesion['tipo']) => {
    const l = db.sesiones.filter((s) => s.tipo === tipo && s.fecha >= desde && s.fecha <= hoy && s.kcal > 0)
    return l.length ? Math.round(media(l.map((s) => s.kcal))) : null
  }
  const peso = pesoActual(db) ?? PESO_POR_DEFECTO
  // Unos 20 minutos de fuerza o media hora de bici a ritmo cómodo
  return { fuerza: mediaDe('pesas') ?? Math.round(MET.fuerza * peso * 0.35), bici: mediaDe('bici') ?? kcalBici(db.perfil?.vatios_comodos ?? 80, 1800) }
}

/** kcal al día del plan de la semana (sesiones de fuerza y de bici por su sesión típica) */
export function kcalPlan(db: BaseDatos, hoy: string): number {
  const p = db.perfil
  if (!p) return 0
  const k = kcalPorSesion(db, hoy)
  return (p.sesiones_pesas * k.fuerza + p.sesiones_bici * k.bici) / 7
}

export interface EntrenoPrevisto {
  kcalDia: number
  /** Sin historial suficiente: sale del plan de la semana */
  dePlan: boolean
}

/** Lo que se gasta entrenando al día: la media de las 4 últimas semanas o, con menos de 2 de historial, el plan */
export function entrenoPrevisto(db: BaseDatos, hoy: string): EntrenoPrevisto {
  const hasta = sumarDias(hoy, -1)
  let primera: string | null = null
  for (const s of db.sesiones) if (s.fecha <= hasta && (!primera || s.fecha < primera)) primera = s.fecha
  const dias = primera ? Math.min(DIAS_ENTRENO, diasEntre(primera, hasta) + 1) : 0
  if (dias >= MIN_DIAS_ENTRENO) return { kcalDia: kcalEntre(db.sesiones, sumarDias(hasta, -(dias - 1)), hasta) / dias, dePlan: false }
  return { kcalDia: kcalPlan(db, hoy), dePlan: true }
}

/* ---------- Balance de energía ---------- */

export interface Balance {
  /** Media al día de lo comido en los días apuntados enteros */
  comido: number
  dias: number
  /** Gasto sin entrenar */
  base: number
  /** Lo que se gasta entrenando al día */
  entreno: number
  gasto: number
  /** Gasto menos lo comido: positivo, se baja */
  deficit: number
  /** El gasto sale de los datos reales (comida y báscula), no de la fórmula */
  medido: boolean
}

/** Gasto sin entrenar: el medido (o el de la fórmula) menos los entrenos de esas semanas. null sin objetivo de comida */
export function gastoSinEntrenar(db: BaseDatos, hoy: string): { base: number; medido: boolean } | null {
  const obj = objetivoComida(db, hoy)
  if (!obj) return null
  const real = gastoReal(db, hoy)
  if (real) {
    const entreno = kcalEntre(db.sesiones, real.desde, real.hasta) / (diasEntre(real.desde, real.hasta) + 1)
    return { base: Math.round(Math.max(obj.reposo, real.gasto - entreno)), medido: true }
  }
  // La fórmula ya cuenta los entrenos en su factor de actividad: se quitan los del plan, sin bajar de sedentario
  return { base: Math.round(Math.max(obj.reposo * FACTOR_ACTIVIDAD.sedentaria, obj.total - kcalPlan(db, hoy))), medido: false }
}

/**
 * Lo comido de las 2 últimas semanas (días apuntados enteros hasta ayer) frente al gasto. `entreno`, las kcal al
 * día de los entrenos (por defecto, las de esas 2 semanas). null sin objetivo de comida o con menos de 5 días
 */
export function balanceComida(db: BaseDatos, hoy: string, entreno?: number): Balance | null {
  const obj = objetivoComida(db, hoy)
  const g = gastoSinEntrenar(db, hoy)
  if (!obj || !g) return null
  const hasta = sumarDias(hoy, -1)
  const desde = sumarDias(hoy, -DIAS_COMIDA)
  const dias = diasEnteros(db, desde, hasta, umbralDiaEntero(obj.kcal))
  if (dias.length < MIN_DIAS_PROYECCION) return null
  const comido = Math.round(media(dias.map((d) => d.kcal)))
  const e = Math.round(entreno ?? kcalEntre(db.sesiones, desde, hasta) / DIAS_COMIDA)
  const gasto = g.base + e
  return { comido, dias: dias.length, base: g.base, entreno: e, gasto, deficit: gasto - comido, medido: g.medido }
}

export interface SemanaCalorias {
  lunes: string
  /** La semana en curso (hasta ayer) */
  enCurso: boolean
  comido: number
  dias: number
  base: number
  entreno: number
}

/**
 * Lo comido frente a lo gastado por semanas, de la más antigua a la más reciente, solo las que tienen al menos 2
 * días apuntados enteros. La semana en curso entra con lo que va hasta ayer, si ya lleva 3 días. El gasto sin
 * entrenar de cada semana se corrige con su peso medio
 */
export function semanasCalorias(db: BaseDatos, hoy: string, n = 6): SemanaCalorias[] {
  const obj = objetivoComida(db, hoy)
  const g = gastoSinEntrenar(db, hoy)
  if (!obj || !g) return []
  const umbral = umbralDiaEntero(obj.kcal)
  const pesos = mediasPorLunes(db.pesadas)
  const r: SemanaCalorias[] = []
  for (let i = 0; i <= n && r.length < n; i++) {
    const lunes = sumarDias(lunesDe(hoy), -7 * i)
    const hasta = i === 0 ? sumarDias(hoy, -1) : sumarDias(lunes, 6)
    const ndias = diasEntre(lunes, hasta) + 1
    if (ndias < (i === 0 ? 3 : 1)) continue
    const dias = diasEnteros(db, lunes, hasta, umbral)
    if (dias.length < 2) continue
    const peso = pesos.get(lunes)?.media
    r.unshift({
      lunes,
      enCurso: i === 0,
      comido: Math.round(media(dias.map((d) => d.kcal))),
      dias: dias.length,
      base: Math.round(g.base + (peso !== undefined ? KCAL_DIA_POR_KG * (peso - obj.peso) : 0)),
      entreno: Math.round(kcalEntre(db.sesiones, lunes, hasta) / ndias),
    })
  }
  return r
}

/* ---------- Previsión ---------- */

/**
 * Días hasta llegar a `meta` desde `peso`, día a día, con el gasto bajando al bajar de peso. null si no se va
 * hacia la meta o se tarda más de 3 años
 */
export function diasHasta(peso: number, meta: number, base: number, entreno: number, comido: number): number | null {
  const signo = Math.sign(meta - peso)
  if (signo === 0) return 0
  let w = peso
  for (let d = 1; d <= MAX_DIAS; d++) {
    const cambio = (comido - (base - KCAL_DIA_POR_KG * (peso - w) + entreno)) / KCAL_POR_KG
    if (Math.sign(cambio) !== signo || Math.abs(cambio) < 1e-5) return null
    w += cambio
    if (Math.sign(meta - w) !== signo) return d
  }
  return null
}

/** Peso al cabo de `dias` días (sin pasar de la meta, si la hay) */
export function pesoTras(peso: number, dias: number, base: number, entreno: number, comido: number, meta: number | null): number {
  let w = peso
  for (let d = 0; d < dias; d++) {
    const siguiente = w + (comido - (base - KCAL_DIA_POR_KG * (peso - w) + entreno)) / KCAL_POR_KG
    if (meta !== null && Math.sign(meta - w) !== Math.sign(meta - siguiente)) return meta
    w = siguiente
  }
  return w
}

export interface Llegada {
  fecha: string
  /** Horquilla: con el ritmo un poco mejor y un poco peor; tarde es null si así no se llegaría */
  pronto: string
  tarde: string | null
  semanas: number
}

export type EstadoPrevision = 'sin objetivo' | 'en objetivo' | 'llega' | 'no llega'

export interface Prevision {
  /** «comida»: con lo comido y los entrenos; «bascula»: sin comida apuntada, con la tendencia */
  modo: 'comida' | 'bascula'
  /** Peso de partida, hoy */
  peso: number
  objetivo: number | null
  estado: EstadoPrevision
  llegada: Llegada | null
  /** Cambio por semana (negativo: bajando) y, con comida, de dónde sale */
  kgSemana: number
  comidaKg: number | null
  entrenoKg: number | null
  /** Con los entrenos previstos */
  balance: Balance | null
  entrenoDePlan: boolean
  /** Horquilla en kcal al día (modo comida) */
  incertidumbre: number
  /** Tendencia de la báscula y si cuadra con lo apuntado (null sin tendencia o sin comida) */
  tendencia: Tendencia | null
  bascula: number | null
  cuadra: boolean | null
}

/** Lo que varía lo comido de una semana a otra en las 4 últimas (desviación de las medias semanales) */
function variacionSemanal(db: BaseDatos, hoy: string, umbral: number): number {
  const medias: number[] = []
  for (let i = 1; i <= 4; i++) {
    const lunes = sumarDias(lunesDe(hoy), -7 * i)
    const dias = diasEnteros(db, lunes, sumarDias(lunes, 6), umbral)
    if (dias.length >= 2) medias.push(media(dias.map((d) => d.kcal)))
  }
  if (medias.length < 2) return 0
  const m = media(medias)
  return Math.sqrt(medias.reduce((s, x) => s + (x - m) ** 2, 0) / (medias.length - 1))
}

function estadoDe(peso: number, objetivo: number | null, llega: boolean): EstadoPrevision {
  if (objetivo === null) return 'sin objetivo'
  if (Math.abs(objetivo - peso) < EN_OBJETIVO_KG) return 'en objetivo'
  return llega ? 'llega' : 'no llega'
}

/** La previsión con lo que hay guardado; null sin pesadas o sin comida ni tendencia */
export function prevision(db: BaseDatos, hoy: string): Prevision | null {
  const objetivo = db.perfil?.objetivo_kg ?? null
  const t = tendencia(db.pesadas, hoy)
  const entreno = entrenoPrevisto(db, hoy)
  const b = balanceComida(db, hoy, entreno.kcalDia)
  const peso = pesoActual(db)
  if (b && peso !== null) {
    const obj = objetivoComida(db, hoy)
    const inc = Math.round(Math.max(INCERTIDUMBRE_MIN, variacionSemanal(db, hoy, umbralDiaEntero(obj?.kcal ?? null))) + (b.medido ? 0 : INCERTIDUMBRE_FORMULA))
    const comidaKg = kgSemanaDe(b.comido - b.base)
    const entrenoKg = -kgSemanaDe(b.entreno)
    const kgSemana = comidaKg + entrenoKg
    let llegada: Llegada | null = null
    if (objetivo !== null && Math.abs(objetivo - peso) >= EN_OBJETIVO_KG) {
      const d = diasHasta(peso, objetivo, b.base, b.entreno, b.comido)
      if (d !== null) {
        const signo = Math.sign(objetivo - peso)
        const pronto = diasHasta(peso, objetivo, b.base, b.entreno, b.comido + signo * inc) ?? d
        const tarde = diasHasta(peso, objetivo, b.base, b.entreno, b.comido - signo * inc)
        llegada = { fecha: sumarDias(hoy, d), pronto: sumarDias(hoy, pronto), tarde: tarde !== null ? sumarDias(hoy, tarde) : null, semanas: Math.round(d / 7) }
      }
    }
    return {
      modo: 'comida',
      peso,
      objetivo,
      estado: estadoDe(peso, objetivo, !!llegada),
      llegada,
      kgSemana,
      comidaKg,
      entrenoKg,
      balance: b,
      entrenoDePlan: entreno.dePlan,
      incertidumbre: inc,
      tendencia: t,
      bascula: t ? t.kgSemana : null,
      cuadra: t ? Math.abs(t.kgSemana - kgSemana) <= MARGEN_BASCULA : null,
    }
  }
  if (!t) return null
  // Sin comida: la tendencia de la báscula llevada a hoy
  const pesoHoy = t.actual + t.pendiente * Math.max(0, diasEntre(t.fecha, hoy))
  const p = objetivo !== null && Math.abs(objetivo - pesoHoy) >= EN_OBJETIVO_KG ? proyectar(t, objetivo, 0, hoy) : null
  const llegada = p && p.semanas > 0 ? { fecha: p.fecha, pronto: p.pronto, tarde: p.tarde, semanas: p.semanas } : null
  return {
    modo: 'bascula',
    peso: pesoHoy,
    objetivo,
    estado: estadoDe(pesoHoy, objetivo, !!llegada),
    llegada,
    kgSemana: t.kgSemana,
    comidaKg: null,
    entrenoKg: null,
    balance: null,
    entrenoDePlan: entreno.dePlan,
    incertidumbre: 0,
    tendencia: t,
    bascula: t.kgSemana,
    cuadra: null,
  }
}

/** Fecha prevista para llegar a un peso (por ejemplo, el siguiente hito); null si no se va hacia él */
export function fechaParaPeso(p: Prevision, kg: number, hoy: string): string | null {
  if (p.modo === 'comida' && p.balance) {
    const d = diasHasta(p.peso, kg, p.balance.base, p.balance.entreno, p.balance.comido)
    return d !== null && d > 0 ? sumarDias(hoy, d) : null
  }
  if (!p.tendencia) return null
  const r = proyectar(p.tendencia, kg, 0, hoy)
  return r && r.fecha > hoy ? r.fecha : null
}

export interface PuntoPrevision {
  fecha: string
  kg: number
  /** Horquilla: el peso con el ritmo un poco mejor y un poco peor */
  rapido: number
  lento: number
}

/** La previsión dibujada de hoy a `hasta`, un punto por semana y el último en `hasta` */
export function seriePrevision(p: Prevision, hoy: string, hasta: string): PuntoPrevision[] {
  const total = diasEntre(hoy, hasta)
  if (total <= 0) return []
  const dias: number[] = []
  for (let d = 0; d < total; d += 7) dias.push(d)
  dias.push(total)
  if (p.modo === 'comida' && p.balance) {
    const b = p.balance
    const signo = p.objetivo !== null ? Math.sign(p.objetivo - p.peso) || -1 : Math.sign(b.comido - b.gasto) || -1
    const en = (d: number, comido: number) => pesoTras(p.peso, d, b.base, b.entreno, comido, p.objetivo)
    return dias.map((d) => ({ fecha: sumarDias(hoy, d), kg: en(d, b.comido), rapido: en(d, b.comido + signo * p.incertidumbre), lento: en(d, b.comido - signo * p.incertidumbre) }))
  }
  const t = p.tendencia
  if (!t) return []
  const tope = (kg: number) => (p.objetivo === null ? kg : Math.sign(p.objetivo - p.peso) < 0 ? Math.max(kg, p.objetivo) : Math.min(kg, p.objetivo))
  const signo = Math.sign(t.pendiente) || -1
  return dias.map((d) => ({ fecha: sumarDias(hoy, d), kg: tope(p.peso + t.pendiente * d), rapido: tope(p.peso + (t.pendiente + signo * t.error) * d), lento: tope(p.peso + (t.pendiente - signo * t.error) * d) }))
}

/* ---------- ¿Y si…? ---------- */

export interface Cambio {
  /** kcal al día de más (positivo) o de menos (negativo) */
  kcalDia: number
  /** Sesiones a la semana de más o de menos */
  bici: number
  fuerza: number
}

export const SIN_CAMBIO: Cambio = { kcalDia: 0, bici: 0, fuerza: 0 }

export interface Simulacion {
  kgSemana: number
  comidaKg: number | null
  entrenoKg: number | null
  llegada: string | null
  /** Días antes (positivo) o después (negativo) que la previsión; null si alguna de las dos no llega */
  diferencia: number | null
}

/** La previsión con otro comer y otros entrenos */
export function simular(p: Prevision, c: Cambio, k: KcalSesion, hoy: string): Simulacion {
  const extraEntreno = (c.bici * k.bici + c.fuerza * k.fuerza) / 7
  const llegadaBase = p.llegada?.fecha ?? null
  const dif = (llegada: string | null) => (llegada && llegadaBase ? diasEntre(llegada, llegadaBase) : null)
  if (p.modo === 'comida' && p.balance) {
    const b = p.balance
    const comido = b.comido + c.kcalDia
    const entreno = Math.max(0, b.entreno + extraEntreno)
    const comidaKg = kgSemanaDe(comido - b.base)
    const entrenoKg = -kgSemanaDe(entreno)
    const d = p.objetivo !== null && p.estado !== 'en objetivo' && p.estado !== 'sin objetivo' ? diasHasta(p.peso, p.objetivo, b.base, entreno, comido) : null
    const llegada = d !== null ? sumarDias(hoy, d) : null
    return { kgSemana: comidaKg + entrenoKg, comidaKg, entrenoKg, llegada, diferencia: dif(llegada) }
  }
  // Sin comida apuntada: el cambio se suma a la tendencia
  const extraKcal = c.kcalDia - extraEntreno
  const kgSemana = p.kgSemana + kgSemanaDe(extraKcal)
  const r = p.tendencia && p.objetivo !== null && p.estado !== 'en objetivo' ? proyectar(p.tendencia, p.objetivo, extraKcal / KCAL_POR_KG, hoy) : null
  const llegada = r && r.fecha > hoy ? r.fecha : null
  return { kgSemana, comidaKg: null, entrenoKg: null, llegada, diferencia: dif(llegada) }
}

/* ---------- Textos ---------- */

const dosDecimales = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 })
const kg = (n: number) => `${dosDecimales.format(Math.round(Math.abs(n) * 100) / 100)} kg`

/** «0,45 kg menos», «0,1 kg más» o «igual» */
export function textoCambio(kgSemana: number): string {
  if (Math.abs(kgSemana) < 0.005) return 'igual'
  return `${kg(kgSemana)} ${kgSemana < 0 ? 'menos' : 'más'}`
}

/** De dónde sale el cambio de cada semana: «0,27 kg por lo que comes y 0,18 kg por lo que entrenas» */
export function textoDesglose(comidaKg: number, entrenoKg: number): string {
  const entreno = Math.abs(entrenoKg) >= 0.005 ? `${kg(entrenoKg)} por lo que entrenas` : null
  if (comidaKg <= 0) return [`${kg(comidaKg)} por lo que comes`, entreno].filter(Boolean).join(' y ')
  // Comiendo por encima del gasto sin entrenar: la comida suma y los entrenos restan
  return `lo que comes suma ${kg(comidaKg)}${entreno ? ` y lo que entrenas resta ${kg(entrenoKg)}` : ''}`
}

/** El contraste con la báscula, en una frase; null si no hay tendencia o no hay comida */
export function textoBascula(p: Prevision): string | null {
  if (p.bascula === null || p.cuadra === null) return null
  const ritmo = `${textoCambio(p.bascula)} por semana`
  if (p.cuadra) return `Tu báscula marca ${ritmo}: cuadra con lo que apuntas.`
  // La báscula va peor (sube o baja menos) que lo apuntado
  if (p.bascula > p.kgSemana) return `Tu báscula marca ${ritmo}, menos de lo que sale con lo que apuntas. Puede que falte algo por apuntar o que el cambio sea reciente.`
  return `Tu báscula marca ${ritmo}, más de lo que sale con lo que apuntas. Al principio es normal: se pierde agua.`
}

/* ---------- Texto para Claude ---------- */

/** La previsión en unas líneas, para el texto de Claude (lleva pesos: solo si se quiere incluir el peso) */
export function lineasPrevision(p: Prevision): string[] {
  const l: string[] = []
  const anyo = (f: string) => diaLargo(f, true)
  if (p.modo === 'comida' && p.balance && p.comidaKg !== null && p.entrenoKg !== null) {
    const b = p.balance
    l.push(
      `- Media al día de las 2 últimas semanas: ${formatearNumero(b.comido)} kcal comidas (${b.dias} días apuntados enteros), gasto sin entrenar de unas ${formatearNumero(b.base)} kcal (${b.medido ? 'medido con lo que como y la báscula' : 'calculado con la fórmula'}) y ${formatearNumero(b.entreno)} kcal entrenando${p.entrenoDePlan ? ' (según mi plan)' : ''}.`,
    )
    l.push(`- Cambio previsto: ${textoCambio(p.kgSemana)} por semana: ${textoDesglose(p.comidaKg, p.entrenoKg)}.`)
  } else l.push(`- Sin comida apuntada: la previsión sale de la tendencia de la báscula, ${textoCambio(p.kgSemana)} por semana.`)
  if (p.objetivo !== null) {
    if (p.estado === 'en objetivo') l.push(`- Estoy en mi peso objetivo (${formatearKg(p.objetivo)}).`)
    else if (p.llegada) l.push(`- Llegaría a ${formatearKg(p.objetivo)} hacia el ${anyo(p.llegada.fecha)} (entre el ${anyo(p.llegada.pronto)} y ${p.llegada.tarde ? `el ${anyo(p.llegada.tarde)}` : 'más adelante'}).`)
    else l.push(`- Así no me acerco a mi objetivo de ${formatearKg(p.objetivo)}.`)
  }
  if (p.modo === 'comida' && p.bascula !== null) l.push(`- La báscula marca ${textoCambio(p.bascula)} por semana en las 4 últimas semanas.`)
  return l
}

/**
 * «Analizar con Claude», todo junto (v0.10.0): el entreno de las últimas semanas, la alimentación de las 4
 * últimas y la previsión del peso, con una sola pregunta al final
 */
export function textoTodo(db: BaseDatos, hoy: string, conPeso: boolean, ahora = Date.now()): string {
  const bloques = (t: string) => t.split('\n\n')
  // Sin la pregunta final de cada uno ni la primera línea de la alimentación (se dice aquí)
  const entreno = bloques(textoAnalisis(db, hoy, conPeso)).slice(0, -1)
  const comida = bloques(textoAlimentacion(db, 4, hoy, conPeso, ahora)).slice(1, -1)
  const p = conPeso ? prevision(db, hoy) : null
  return [
    'Analiza mi entreno, mi alimentación y mi peso. Lo apunto todo en una app propia; los valores de la comida salen de las etiquetas o son estimaciones.',
    `ENTRENO\n${entreno.join('\n\n')}`,
    `ALIMENTACIÓN, LAS 4 ÚLTIMAS SEMANAS\n${comida.join('\n\n')}`,
    ...(p ? [`PREVISIÓN DEL PESO\n${lineasPrevision(p).join('\n')}`] : []),
    'Con todo esto, dime en pocas líneas qué va bien, qué cambiarías primero (comida, entrenos o descanso) y qué haría en las dos próximas semanas. Entreno en casa, sin saltos ni ruido.',
  ].join('\n\n')
}
