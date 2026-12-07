/**
 * Alimentación con datos reales (v0.9.0, lo previsto para la v0.10):
 * - Objetivo adaptativo (método C): desde la tercera semana, el gasto real se mide con la media de lo comido y
 *   la tendencia del peso de las últimas 4 semanas, y se propone ajustar el objetivo si se separa de la fórmula.
 *   Nunca se cambia solo: el usuario lo acepta o lo descarta, y no se vuelve a proponer hasta pasada una semana.
 * - Proyección hacia el peso objetivo con lo que se come de verdad y con el objetivo cumplido.
 * - Medias por semana para Progreso y el texto de «Analizar mi alimentación con Claude».
 * Todo se calcula en el iPhone y sin coste.
 */
import { calcularAyunos, msDe, nombreProtocolo, semanaAyuno, type AyunoHecho } from './ayuno'
import { diaSemana, fechaCorta, lunesDe, sumarDias } from './fechas'
import { formatearNumero, plural } from './formato'
import { apuntesPorDia, calcularObjetivo, MOMENTOS, NOMBRE_MOMENTO, objetivoComida, pesoActual, sumar, textoCantidad, type Totales } from './nutricion'
import { KCAL_POR_KG, mediasPorLunes, tendencia } from './peso'
import type { BaseDatos, Momento } from './tipos'

/** Días hacia atrás con los que se mide el gasto real */
export const VENTANA_AJUSTE = 28
/** Días apuntados enteros que hacen falta para medirlo (desde la tercera semana) */
export const MIN_DIAS_AJUSTE = 14
/** Diferencia mínima con el gasto que se usa ahora para proponer el cambio */
export const MIN_CAMBIO_KCAL = 100
/** Días entre una decisión (aceptar o descartar) y la siguiente propuesta */
export const DIAS_ENTRE_AJUSTES = 7
/** Límites del ajuste sobre la fórmula: fuera de ellos, lo más probable es que falten cosas por apuntar */
export const FACTOR_MIN = 0.75
export const FACTOR_MAX = 1.3
/** Días con algo apuntado que hacen falta para la proyección (de los 14 últimos) */
export const MIN_DIAS_PROYECCION = 5

const diasEntre = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000)
const media = (l: number[]) => (l.length ? l.reduce((s, x) => s + x, 0) / l.length : 0)

/** Un día cuenta como apuntado entero si llega a 800 kcal y al 40 % del objetivo: los días a medias falsean las medias */
export function umbralDiaEntero(objetivoKcal: number | null): number {
  return Math.max(800, Math.round((objetivoKcal ?? 0) * 0.4))
}

export interface DiaComida extends Totales {
  fecha: string
}

/** Los días apuntados enteros entre `desde` y `hasta` (incluidos) */
export function diasEnteros(db: BaseDatos, desde: string, hasta: string, umbral: number): DiaComida[] {
  const porDia = apuntesPorDia(db.apuntes)
  const r: DiaComida[] = []
  for (let f = desde; f <= hasta; f = sumarDias(f, 1)) {
    const l = porDia.get(f)
    if (!l?.length) continue
    const t = sumar(l)
    if (t.kcal >= umbral) r.push({ fecha: f, ...t })
  }
  return r
}

/* ---------- Gasto real y ajuste del objetivo ---------- */

export interface GastoReal {
  /** kcal al día medidas, dentro de los límites */
  gasto: number
  /** Factor sobre la fórmula (redondeado a milésimas) */
  factor: number
  /** Media de lo comido en los días enteros */
  ingesta: number
  dias: number
  /** Tendencia del peso en esas semanas */
  kgSemana: number
  /** Gasto según la fórmula */
  formula: number
  /** El medido salía fuera de los límites y se ha recortado */
  limitado: boolean
  desde: string
  hasta: string
}

/**
 * Gasto real con las 4 últimas semanas hasta ayer: media de lo comido menos lo que dice el peso (7.700 kcal por
 * kilo). null sin 14 días enteros apuntados o sin tendencia del peso
 */
export function gastoReal(db: BaseDatos, hoy: string): GastoReal | null {
  const c = db.comida
  const peso = pesoActual(db)
  if (!c || peso === null) return null
  const base = calcularObjetivo({ ...c, ajuste: null, kcal_manual: null }, peso, db.perfil?.objetivo_kg ?? null, hoy)
  const hasta = sumarDias(hoy, -1)
  const desde = sumarDias(hoy, -VENTANA_AJUSTE)
  const dias = diasEnteros(db, desde, hasta, umbralDiaEntero(base.kcal))
  if (dias.length < MIN_DIAS_AJUSTE) return null
  const t = tendencia(db.pesadas, hasta)
  if (!t) return null
  const ingesta = media(dias.map((d) => d.kcal))
  const medido = ingesta - t.pendiente * KCAL_POR_KG
  const bruto = medido / base.formula
  const factor = Math.round(Math.min(FACTOR_MAX, Math.max(FACTOR_MIN, bruto)) * 1000) / 1000
  return { gasto: Math.round(base.formula * factor), factor, ingesta: Math.round(ingesta), dias: dias.length, kgSemana: t.kgSemana, formula: base.formula, limitado: bruto < FACTOR_MIN || bruto > FACTOR_MAX, desde, hasta }
}

export interface PropuestaAjuste {
  real: GastoReal
  /** Gasto y objetivo que se usan ahora */
  gastoActual: number
  kcalActual: number
  /** Objetivo con el ajuste */
  kcalNuevo: number
}

/** Propuesta de ajustar el objetivo con el gasto real; null si no toca (objetivo a mano, pocos datos o diferencia pequeña) */
export function propuestaAjuste(db: BaseDatos, hoy: string): PropuestaAjuste | null {
  const c = db.comida
  if (!c || c.kcal_manual !== null) return null
  if (c.ajuste && diasEntre(c.ajuste.fecha, hoy) < DIAS_ENTRE_AJUSTES) return null
  const actual = objetivoComida(db, hoy)
  const real = gastoReal(db, hoy)
  if (!actual || !real) return null
  if (Math.abs(real.gasto - actual.total) < MIN_CAMBIO_KCAL) return null
  const nuevo = calcularObjetivo({ ...c, ajuste: { factor: real.factor, fecha: hoy } }, actual.peso, db.perfil?.objetivo_kg ?? null, hoy)
  if (nuevo.kcal === actual.kcal) return null
  return { real, gastoActual: actual.total, kcalActual: actual.kcal, kcalNuevo: nuevo.kcal }
}

/* ---------- Proyección del peso con lo que se come ---------- */

export interface ProyeccionComida {
  /** Media de lo comido en los días enteros de las 2 últimas semanas */
  ingesta: number
  dias: number
  /** Gasto con el que se calcula: el medido si lo hay; si no, el del objetivo */
  gasto: number
  medido: boolean
  /** kg por semana con lo que se come (negativo: bajando) */
  kgSemana: number
  /** Fecha estimada para llegar al peso objetivo; null si no se va en esa dirección o queda muy lejos */
  llegada: string | null
  objetivoKcal: number
  kgSemanaObjetivo: number
  llegadaObjetivo: string | null
  /** Ya en el peso objetivo (a menos de 0,3 kg) */
  enObjetivo: boolean
}

function llegadaCon(kgSemana: number, peso: number, meta: number, hoy: string): string | null {
  const falta = meta - peso
  if (Math.sign(kgSemana) !== Math.sign(falta) || Math.abs(kgSemana) < 0.02) return null
  const semanas = falta / kgSemana
  return semanas > 156 ? null : sumarDias(hoy, Math.ceil(semanas * 7))
}

export function proyeccionComida(db: BaseDatos, hoy: string): ProyeccionComida | null {
  const obj = objetivoComida(db, hoy)
  if (!obj) return null
  const dias = diasEnteros(db, sumarDias(hoy, -14), sumarDias(hoy, -1), umbralDiaEntero(obj.kcal))
  if (dias.length < MIN_DIAS_PROYECCION) return null
  const ingesta = Math.round(media(dias.map((d) => d.kcal)))
  const real = gastoReal(db, hoy)
  const gasto = real?.gasto ?? obj.total
  const kgSemana = ((ingesta - gasto) * 7) / KCAL_POR_KG
  const kgSemanaObjetivo = ((obj.kcal - gasto) * 7) / KCAL_POR_KG
  const meta = db.perfil?.objetivo_kg ?? null
  const enObjetivo = meta !== null && Math.abs(meta - obj.peso) < 0.3
  return {
    ingesta,
    dias: dias.length,
    gasto,
    medido: !!real,
    kgSemana,
    llegada: meta === null || enObjetivo ? null : llegadaCon(kgSemana, obj.peso, meta, hoy),
    objetivoKcal: obj.kcal,
    kgSemanaObjetivo,
    llegadaObjetivo: meta === null || enObjetivo ? null : llegadaCon(kgSemanaObjetivo, obj.peso, meta, hoy),
    enObjetivo,
  }
}

/* ---------- Semanas para Progreso ---------- */

export interface SemanaComida {
  lunes: string
  /** Días apuntados enteros */
  dias: number
  kcal: number | null
  proteinas: number | null
  objetivoKcal: number | null
  objetivoProteinas: number | null
  /** Ayunos cumplidos de los programados que ya han pasado; null sin ayuno */
  ayunos: { cumplidos: number; programados: number } | null
}

/** Hasta `n` semanas recientes (de la más reciente a la más antigua) con comida apuntada o ayunos */
export function semanasComida(db: BaseDatos, hoy: string, n = 4, ahora = Date.now()): SemanaComida[] {
  const obj = objetivoComida(db, hoy)
  const umbral = umbralDiaEntero(obj?.kcal ?? null)
  const hechos = db.ayuno.activo || db.marcas_ayuno.length ? calcularAyunos(db, ahora).hechos : []
  const r: SemanaComida[] = []
  // Si la semana en curso aún no tiene nada, se enseñan las `n` anteriores
  for (let i = 0; i <= n && r.length < n; i++) {
    const lunes = sumarDias(lunesDe(hoy), -7 * i)
    const hasta = i === 0 ? hoy : sumarDias(lunes, 6)
    const dias = diasEnteros(db, lunes, hasta, umbral)
    let ayunos: SemanaComida['ayunos'] = null
    if (db.ayuno.activo) {
      const semana = semanaAyuno(db, hechos, lunes).filter((d) => d.fecha <= hoy && d.programado && (d.fecha < hoy || d.cumplido))
      ayunos = { cumplidos: semana.filter((d) => d.cumplido).length, programados: semana.length }
    }
    if (!dias.length && !ayunos?.cumplidos) continue
    r.push({
      lunes,
      dias: dias.length,
      kcal: dias.length ? Math.round(media(dias.map((d) => d.kcal))) : null,
      proteinas: dias.length ? Math.round(media(dias.map((d) => d.proteinas))) : null,
      objetivoKcal: obj?.kcal ?? null,
      objetivoProteinas: obj?.proteinas ?? null,
      ayunos,
    })
  }
  return r
}

/* ---------- Texto para Claude ---------- */

const decimal = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',')
const kgSemanaTexto = (n: number) => `${n > 0 ? '+' : ''}${decimal(n)} kg por semana`

/**
 * «Analizar mi alimentación con Claude»: 2 o 4 semanas hasta ayer, con las medias, lo que más se repite, cada
 * día, el ayuno, los entrenos y, si se quiere, el peso. Sin nombre, edad, altura ni sexo
 */
export function textoAlimentacion(db: BaseDatos, semanas: 2 | 4, hoy: string, conPeso: boolean, ahora = Date.now()): string {
  const hasta = sumarDias(hoy, -1)
  const desde = sumarDias(hoy, -7 * semanas)
  const obj = objetivoComida(db, hoy)
  const umbral = umbralDiaEntero(obj?.kcal ?? null)
  const enteros = diasEnteros(db, desde, hasta, umbral)
  const porDia = apuntesPorDia(db.apuntes)
  const l: string[] = [
    `Analiza mi alimentación de las últimas ${semanas} semanas (del ${fechaCorta(desde)} al ${fechaCorta(hasta)}). La apunto en una app propia; los valores salen de las etiquetas o son estimaciones.`,
    '',
  ]
  if (obj) {
    const meta = conPeso && db.perfil?.objetivo_kg ? ` Peso objetivo: ${decimal(db.perfil.objetivo_kg)} kg.` : ''
    l.push(
      `Mi objetivo: ${formatearNumero(obj.kcal)} kcal y ${formatearNumero(obj.proteinas)} g de proteína al día, ${obj.fase === 'bajar' && db.comida ? `para bajar unos ${decimal(db.comida.ritmo_kg)} kg por semana` : 'para mantener el peso'}.${meta}`,
    )
    if (obj.factor !== null) l.push(`El gasto está ajustado con mis datos reales: unas ${formatearNumero(obj.total)} kcal al día.`)
    l.push('')
  }

  l.push('Resumen:')
  const total = diasEntre(desde, hasta) + 1
  l.push(`- Días apuntados enteros: ${enteros.length} de ${total} (los días a medias no cuentan en las medias).`)
  if (enteros.length) {
    const m = (k: keyof Totales) => Math.round(media(enteros.map((d) => d[k])))
    l.push(`- Media al día: ${formatearNumero(m('kcal'))} kcal, ${m('proteinas')} g de proteína, ${m('hidratos')} g de hidratos y ${m('grasas')} g de grasas.`)
    if (obj) {
      const dentro = enteros.filter((d) => Math.abs(d.kcal - obj.kcal) <= obj.kcal * 0.1).length
      const proteina = enteros.filter((d) => d.proteinas >= obj.proteinas * 0.9).length
      l.push(`- Días dentro del objetivo de calorías (más o menos un 10 %): ${dentro}. Días que llegan a la proteína: ${proteina}.`)
    }
    l.push('', 'Por momento del día (media de los días enteros):')
    const fechas = new Set(enteros.map((d) => d.fecha))
    const suma = new Map<Momento, number>()
    for (const f of fechas) for (const a of porDia.get(f) ?? []) suma.set(a.momento, (suma.get(a.momento) ?? 0) + a.kcal)
    for (const mo of MOMENTOS) if (suma.get(mo)) l.push(`- ${NOMBRE_MOMENTO[mo]}: ${formatearNumero(Math.round((suma.get(mo) ?? 0) / fechas.size))} kcal`)
  }

  // Lo que más se repite en todo el periodo
  const veces = new Map<string, { nombre: string; n: number; cantidad: number; unidad: string; kcal: number; rapido: boolean }>()
  for (let f = desde; f <= hasta; f = sumarDias(f, 1))
    for (const a of porDia.get(f) ?? []) {
      const k = a.producto_id ?? `rapido:${a.nombre}`
      const x = veces.get(k) ?? { nombre: a.nombre, n: 0, cantidad: 0, unidad: a.unidad, kcal: 0, rapido: !a.producto_id }
      x.n++
      x.cantidad += a.cantidad
      x.kcal += a.kcal
      veces.set(k, x)
    }
  const repetidos = [...veces.values()].filter((x) => x.n > 1).sort((a, b) => b.n - a.n || b.kcal - a.kcal)
  if (repetidos.length) {
    l.push('', 'Lo que más se repite:')
    for (const x of repetidos.slice(0, 12))
      l.push(`- ${x.nombre}: ${plural(x.n, 'vez', 'veces')}, ${x.rapido ? '' : `${textoCantidad(Math.round(x.cantidad / x.n), x.unidad)} y `}${formatearNumero(Math.round(x.kcal / x.n))} kcal de media`)
  }

  l.push('', 'Día a día:')
  for (let f = desde; f <= hasta; f = sumarDias(f, 1)) {
    const lista = porDia.get(f) ?? []
    if (!lista.length) {
      l.push(`- ${diaSemana(f).slice(0, 3)} ${fechaCorta(f)}: sin apuntar`)
      continue
    }
    const t = sumar(lista)
    l.push(`- ${diaSemana(f).slice(0, 3)} ${fechaCorta(f)}: ${formatearNumero(t.kcal)} kcal, ${t.proteinas} g de proteína${t.kcal < umbral ? ' (apuntado a medias)' : ''}`)
  }

  // Ayuno
  const hechos: AyunoHecho[] = db.ayuno.activo || db.marcas_ayuno.length ? calcularAyunos(db, Math.min(ahora, msDe(hasta, '23:59'))).hechos.filter((h) => h.fecha >= desde && h.fecha <= hasta) : []
  if (db.ayuno.activo || hechos.length) {
    l.push('', 'Ayuno:')
    if (db.ayuno.activo) l.push(`- Protocolo ${nombreProtocolo(db.ayuno.horas)}${db.ayuno.cambio ? `, con paso a ${nombreProtocolo(db.ayuno.cambio.horas)} desde el ${fechaCorta(db.ayuno.cambio.desde)}` : ''}; la ventana de comidas se cierra a las ${db.ayuno.ventana_hasta}.`)
    if (hechos.length) {
      const programados = hechos.filter((h) => h.programado)
      l.push(`- Ayunos hechos: ${hechos.length}, de ${decimal(media(hechos.map((h) => h.horas)))} horas de media. Cumplidos: ${programados.filter((h) => h.cumplido).length} de ${programados.length} programados.`)
    } else l.push('- Sin ayunos completos en estas semanas.')
  }

  // Entrenos
  const sesiones = db.sesiones.filter((s) => s.fecha >= desde && s.fecha <= hasta)
  l.push('', 'Entrenos:')
  if (sesiones.length) {
    const minutos = sesiones.reduce((s, x) => s + x.duracion_s, 0) / 60
    const kcal = sesiones.reduce((s, x) => s + x.kcal, 0)
    const pesas = sesiones.filter((s) => s.tipo === 'pesas').length
    l.push(`- ${plural(sesiones.length, 'sesión', 'sesiones')} (${pesas} de fuerza y ${sesiones.length - pesas} de bici): unos ${formatearNumero(Math.round(minutos / semanas))} minutos y ${formatearNumero(Math.round(kcal / semanas))} kcal por semana.`)
  } else l.push('- Sin entrenos apuntados.')

  // Peso
  if (conPeso) {
    const lunes = mediasPorLunes(db.pesadas)
    const primera = lunes.get(lunesDe(desde))
    const ultima = lunes.get(lunesDe(hasta))
    const t = tendencia(db.pesadas, hasta)
    if (primera || ultima || t) {
      l.push('', 'Peso (media de 7 días):')
      if (primera && ultima && primera.lunes !== ultima.lunes) l.push(`- Semana del ${fechaCorta(primera.lunes)}: ${decimal(primera.media)} kg; semana del ${fechaCorta(ultima.lunes)}: ${decimal(ultima.media)} kg.`)
      else if (ultima ?? primera) l.push(`- ${decimal((ultima ?? primera)!.media)} kg.`)
      if (t) l.push(`- Tendencia de las últimas 4 semanas: ${kgSemanaTexto(t.kgSemana)}.`)
    }
  }

  l.push(
    '',
    'Preguntas:',
    '1. ¿Cómo voy frente al objetivo de calorías y de proteína?',
    '2. De lo que más repito, ¿qué cambiarías para comer mejor sin pasar hambre?',
    '3. ¿Encajan el ayuno y los horarios de las comidas con los entrenos?',
    '4. Propón tres cambios concretos y fáciles para las dos próximas semanas.',
  )
  return l.join('\n')
}
