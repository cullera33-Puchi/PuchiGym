/**
 * Evolución y resúmenes: la mejor serie de cada ejercicio sesión a sesión, las pruebas de nivel de la
 * primera a la última, el resumen de un mes y el texto para analizar el progreso con Claude.
 * Funciones puras, con sus pruebas.
 */
import { biciGuiada } from './bici'
import { ejercicio, existeEjercicio, nombreConVariante, NOMBRE_NIVEL } from './ejercicios'
import { fechaCorta, lunesDe, MESES, sumarDias, ultimoDeMes } from './fechas'
import { formatearCm, formatearDecimal, formatearKg, formatearNumero, formatearPesa } from './formato'
import { evaluarMarcas, textoHecho, ultimaPrueba } from './nivel'
import { evolucionMedidas, mediaMovil, tendencia } from './peso'
import { textoMancuerna } from './pesas'
import { materialDe, nombreFuerza } from './plan'
import { esPrueba, programa } from './programas'
import { kgMovidos, resumenSemana } from './semana'
import type { BaseDatos, Sesion } from './tipos'

// ---------------------------------------------------------------------------- Por ejercicio

export interface PuntoEvolucion {
  fecha: string
  inicio: string
  /** Mejor serie: repeticiones o segundos */
  valor: number
  kg: number | null
  variante: number | null
  segundos: boolean
}

/** La mejor serie de un ejercicio en cada sesión, de la más antigua a la más reciente (sin las pruebas de nivel) */
export function evolucionEjercicio(sesiones: Sesion[], ej: string): PuntoEvolucion[] {
  const puntos: PuntoEvolucion[] = []
  for (const s of [...sesiones].sort((a, b) => a.inicio.localeCompare(b.inicio))) {
    if (esPrueba(s.plantilla)) continue
    let mejor: PuntoEvolucion | null = null
    for (const x of s.series) {
      // Las apuntadas a mano al completar la sesión no se midieron (v0.14.0)
      if (x.ejercicio !== ej || x.a_mano) continue
      const valor = x.reps ?? x.segundos ?? 0
      // Con pesa manda el peso; a igual peso, las repeticiones
      if (!mejor || (x.kg ?? 0) > (mejor.kg ?? 0) || ((x.kg ?? 0) === (mejor.kg ?? 0) && valor > mejor.valor)) {
        mejor = { fecha: s.fecha, inicio: s.inicio, valor, kg: x.kg, variante: x.variante, segundos: x.reps === null }
      }
    }
    if (mejor) puntos.push(mejor)
  }
  return puntos
}

export interface ComparativaPrueba {
  ejercicio: string
  primera: number
  ultima: number
  fechaPrimera: string
  fechaUltima: string
  segundos: boolean
}

/** Cada ejercicio de las pruebas de nivel, de la primera prueba a la última (solo si hay al menos dos) */
export function comparativaPruebas(sesiones: Sesion[]): ComparativaPrueba[] {
  const pruebas = sesiones.filter((s) => esPrueba(s.plantilla)).sort((a, b) => a.inicio.localeCompare(b.inicio))
  const porEjercicio = new Map<string, { fecha: string; valor: number; segundos: boolean }[]>()
  for (const p of pruebas) {
    for (const x of p.series) {
      if (!existeEjercicio(x.ejercicio)) continue
      porEjercicio.set(x.ejercicio, [...(porEjercicio.get(x.ejercicio) ?? []), { fecha: p.fecha, valor: x.reps ?? x.segundos ?? 0, segundos: x.reps === null }])
    }
  }
  const r: ComparativaPrueba[] = []
  for (const [ej, lista] of porEjercicio) {
    if (lista.length < 2) continue
    const a = lista[0]
    const b = lista[lista.length - 1]
    r.push({ ejercicio: ej, primera: a.valor, ultima: b.valor, fechaPrimera: a.fecha, fechaUltima: b.fecha, segundos: a.segundos })
  }
  return r
}

export const textoValor = (valor: number, segundos: boolean): string => (segundos ? `${formatearNumero(valor)} s` : formatearNumero(valor))

// ---------------------------------------------------------------------------- Mejores marcas

export interface Marca {
  ejercicio: string
  variante: number | null
  kg: number | null
  /** Repeticiones o segundos */
  valor: number
  segundos: boolean
  /** Día de la mejor serie */
  fecha: string
  /** Mejoró una marca anterior en los últimos días (v0.10.0) */
  nueva: boolean
}

/**
 * La mejor serie de cada ejercicio, variante y peso. «Nueva» si en los últimos `dias` días superó lo mejor de
 * antes con la misma variante y el mismo peso (la primera vez que se hace no cuenta). Primero las nuevas y
 * después el resto, de la más reciente a la más antigua
 */
export function mejoresMarcas(sesiones: Sesion[], hoy: string, dias = 28): Marca[] {
  const desde = sumarDias(hoy, -dias)
  const mejores = new Map<string, Marca>()
  for (const s of [...sesiones].sort((a, b) => a.inicio.localeCompare(b.inicio))) {
    for (const x of s.series) {
      if (!existeEjercicio(x.ejercicio) || x.a_mano) continue
      const valor = x.reps ?? x.segundos ?? 0
      const k = `${x.ejercicio}|${x.variante ?? ''}|${x.kg ?? ''}`
      const actual = mejores.get(k)
      if (actual && valor <= actual.valor) continue
      mejores.set(k, { ejercicio: x.ejercicio, variante: x.variante, kg: x.kg, valor, segundos: x.reps === null, fecha: s.fecha, nueva: !!actual && s.fecha >= desde })
    }
  }
  return [...mejores.values()].sort((a, b) => Number(b.nueva) - Number(a.nueva) || b.fecha.localeCompare(a.fecha))
}

// ---------------------------------------------------------------------------- Resumen del mes

export interface Mejora {
  ejercicio: string
  antes: number
  ahora: number
  segundos: boolean
}

export interface ResumenMes {
  /** AAAA-MM */
  mes: string
  nombre: string
  desde: string
  hasta: string
  sesiones: number
  fuerza: number
  bici: number
  minutos: number
  kcal: number
  kgMovidos: number
  series: number
  semanasCumplidas: number
  semanas: number
  /** Media de vatios de las sesiones de bici del mes */
  vatiosMedios: number | null
  /** Ejercicios en los que el mes mejoró la mejor marca de antes (misma variante y peso) */
  mejoras: Mejora[]
  pesoInicio: number | null
  pesoFin: number | null
}

export function resumenMes(db: BaseDatos, mes: string, hoy: string): ResumenMes {
  const desde = `${mes}-01`
  const finMes = ultimoDeMes(desde)
  const hasta = finMes < hoy ? finMes : hoy
  const delMes = db.sesiones.filter((s) => s.fecha >= desde && s.fecha <= hasta)
  const antes = db.sesiones.filter((s) => s.fecha < desde && !esPrueba(s.plantilla))
  const bici = delMes.filter((s) => s.tipo === 'bici' && s.bici)
  // Semanas que empiezan en el mes y ya han terminado (o la actual, si está cumplida)
  let semanas = 0
  let cumplidas = 0
  for (let l = lunesDe(desde) < desde ? sumarDias(lunesDe(desde), 7) : desde; l <= hasta; l = sumarDias(l, 7)) {
    const r = resumenSemana(db, l)
    if (r.domingo > hoy && !r.cumplida) continue
    semanas++
    if (r.cumplida) cumplidas++
  }
  // Mejores marcas: lo mejor del mes frente a lo mejor de antes, con la misma variante y el mismo peso
  const clave = (x: { ejercicio: string; variante: number | null; kg: number | null }) => `${x.ejercicio}|${x.variante ?? ''}|${x.kg ?? ''}`
  const mejorAntes = new Map<string, number>()
  for (const s of antes) for (const x of s.series) if (!x.a_mano) mejorAntes.set(clave(x), Math.max(mejorAntes.get(clave(x)) ?? 0, x.reps ?? x.segundos ?? 0))
  const mejoras = new Map<string, Mejora>()
  for (const s of delMes) {
    if (esPrueba(s.plantilla)) continue
    for (const x of s.series) {
      const previo = mejorAntes.get(clave(x))
      const valor = x.reps ?? x.segundos ?? 0
      if (previo === undefined || valor <= previo || !existeEjercicio(x.ejercicio) || x.a_mano) continue
      const actual = mejoras.get(x.ejercicio)
      if (!actual || valor - previo > actual.ahora - actual.antes) mejoras.set(x.ejercicio, { ejercicio: x.ejercicio, antes: previo, ahora: valor, segundos: x.reps === null })
    }
  }
  const serie = mediaMovil(db.pesadas).filter((p) => p.fecha >= desde && p.fecha <= hasta)
  const [a, m] = mes.split('-').map(Number)
  return {
    mes,
    nombre: `${MESES[m - 1]} de ${a}`,
    desde,
    hasta,
    sesiones: delMes.length,
    fuerza: delMes.filter((s) => s.tipo === 'pesas').length,
    bici: bici.length,
    minutos: Math.round(delMes.reduce((t, s) => t + s.duracion_s, 0) / 60),
    kcal: delMes.reduce((t, s) => t + s.kcal, 0),
    kgMovidos: Math.round(delMes.reduce((t, s) => t + kgMovidos(s), 0)),
    series: delMes.reduce((t, s) => t + s.series.length, 0),
    semanasCumplidas: cumplidas,
    semanas,
    vatiosMedios: bici.length ? Math.round(bici.reduce((t, s) => t + (s.bici?.vatios_medios ?? 0), 0) / bici.length) : null,
    mejoras: [...mejoras.values()].sort((x, y) => y.ahora - y.antes - (x.ahora - x.antes)).slice(0, 5),
    pesoInicio: serie.length ? serie[0].media : null,
    pesoFin: serie.length ? serie[serie.length - 1].media : null,
  }
}

// ---------------------------------------------------------------------------- Texto para Claude

/** Semanas que entran en el análisis */
export const SEMANAS_ANALISIS = 8

/**
 * Resumen de las últimas semanas en texto, para pegarlo en Claude y pedir consejo. Sin nombres ni fechas de
 * nacimiento: nivel, plan, sesiones, ejercicios, bici y, si se quiere, el peso.
 */
export function textoAnalisis(db: BaseDatos, hoy: string, conPeso: boolean): string {
  const p = db.perfil
  if (!p) return ''
  const desde = sumarDias(lunesDe(hoy), -7 * (SEMANAS_ANALISIS - 1))
  const sesiones = db.sesiones.filter((s) => s.fecha >= desde && s.fecha <= hoy)
  const nf = nombreFuerza(p)
  const lineas: string[] = []
  const material = {
    pesa: `pesa rusa (${p.pesas.map((k) => `${k} kg`).join(', ')}) y ejercicios sin pesa`,
    mancuerna: `mancuerna regulable (${textoMancuerna(p.mancuerna)}), una sola, y ejercicios sin pesa`,
    cuerpo: p.mezclar_mancuerna && p.mancuerna.length ? `calistenia sin barra, con un bloque de mancuerna regulable (${textoMancuerna(p.mancuerna)}) en cada sesión` : 'calistenia sin barra, sin pesa',
  }[materialDe(p)]
  lineas.push(`Entreno en casa sin saltos ni impacto: ${material}, y bici estática.`)
  lineas.push(`Nivel: ${NOMBRE_NIVEL[p.nivel].toLowerCase()}. Programa: ${programa(p.programa_id)?.nombre ?? p.programa_id}. Objetivo semanal: ${p.sesiones_pesas} de ${nf} y ${p.sesiones_bici} de bici. Ritmo cómodo en la bici: ${p.vatios_comodos} W${p.ftp ? `; FTP de ${p.ftp} W` : ''}.`)
  if (conPeso && p.objetivo_kg) lineas.push(`Peso objetivo: ${formatearKg(p.objetivo_kg)}.`)
  lineas.push('', `Últimas ${SEMANAS_ANALISIS} semanas, de la más antigua a la más reciente:`)
  for (let l = desde; l <= hoy; l = sumarDias(l, 7)) {
    const r = resumenSemana(db, l)
    const partes = [`${r.pesas} de ${nf} y ${r.bici} de bici (objetivo ${r.objetivoPesas} y ${r.objetivoBici})`, `${r.minutos} min`, `${formatearNumero(r.kcal)} kcal`]
    if (conPeso && r.pesoMedio !== null) partes.push(`peso medio ${formatearKg(r.pesoMedio)}`)
    lineas.push(`- Semana del ${l}: ${partes.join(', ')}.`)
  }
  const ids = [...new Set(sesiones.filter((s) => !esPrueba(s.plantilla)).flatMap((s) => s.series.map((x) => x.ejercicio)))].filter(existeEjercicio)
  if (ids.length) {
    lineas.push('', 'Ejercicios (mejor serie de la primera y de la última sesión del periodo):')
    for (const ej of ids) {
      const ev = evolucionEjercicio(sesiones, ej)
      if (!ev.length) continue
      const e = ejercicio(ej)
      const fmt = (x: PuntoEvolucion) => `${textoValor(x.valor, x.segundos)}${x.kg ? ` con ${formatearPesa(x.kg)} kg` : ''} (${nombreConVariante(e, x.variante).toLowerCase()})`
      const a = ev[0]
      const b = ev[ev.length - 1]
      lineas.push(`- ${e.nombre}: ${ev.length === 1 ? fmt(a) : `${fmt(a)} a ${fmt(b)}`}, ${ev.length} ${ev.length === 1 ? 'sesión' : 'sesiones'}.`)
    }
  }
  const esfuerzos = sesiones.filter((s) => s.tipo === 'pesas' && s.esfuerzo)
  if (esfuerzos.length) {
    const n = (v: string) => esfuerzos.filter((s) => s.esfuerzo === v).length
    lineas.push(`Cómo fueron las sesiones de ${nf}: ${n('facil')} fáciles, ${n('bien')} bien y ${n('duro')} duras.`)
  }
  // Chequeo antes de empezar y descarga (v0.7.0)
  const conChequeo = sesiones.filter((s) => s.chequeo)
  if (conChequeo.length) {
    const flojas = conChequeo.filter((s) => s.chequeo!.sueno === 'mal' || s.chequeo!.energia === 'baja').length
    const molestias = conChequeo.filter((s) => s.chequeo!.molestias).length
    const suaves = sesiones.filter((s) => s.suave).length
    lineas.push(`Antes de empezar: ${flojas} de ${conChequeo.length} sesiones llegando con mal sueño o poca energía, ${molestias} con molestias y ${suaves} hechas en suave.`)
  }
  const descargas = p.descargas.filter((l) => l >= desde && l <= hoy)
  if (descargas.length) lineas.push(`Semanas de descarga (menos series, mismo peso): ${descargas.map((l) => `la del ${fechaCorta(l)}`).join(', ')}.`)
  const pruebas = comparativaPruebas(db.sesiones)
  if (pruebas.length) lineas.push(`Pruebas de nivel, primera y última: ${pruebas.map((x) => `${ejercicio(x.ejercicio).nombre.toLowerCase()} ${textoValor(x.primera, x.segundos)} a ${textoValor(x.ultima, x.segundos)}`).join('; ')}.`)
  const ultima = ultimaPrueba(db.sesiones, materialDe(p))
  const subida = evaluarMarcas(ultima?.series ?? [], materialDe(p), p.nivel)
  if (subida) lineas.push(`Marcas para subir a ${NOMBRE_NIVEL[subida.a].toLowerCase()} en la prueba de nivel: ${subida.marcas.map((m) => `${m.marca.texto.toLowerCase()}${ultima ? ` (en la última prueba: ${textoHecho(m).toLowerCase()})` : ''}`).join('; ')}.`)
  const bici = sesiones.filter((s) => s.tipo === 'bici' && s.bici).sort((a, b) => a.inicio.localeCompare(b.inicio))
  if (bici.length) {
    lineas.push('', `Bici: ${bici.length} sesiones. Vatios medios de cada una: ${bici.map((s) => `${s.bici?.vatios_medios} W en ${s.bici?.minutos} min${s.bici?.guiada ? ` (${biciGuiada(s.bici.guiada)?.nombre.toLowerCase() ?? 'guiada'})` : ''}`).join('; ')}.`)
  }
  if (conPeso) {
    const t = tendencia(db.pesadas, hoy)
    if (t) lineas.push('', `Peso: tendencia de ${formatearDecimal(Math.round(t.kgSemana * 100) / 100)} kg por semana en las últimas 4 semanas (${formatearKg(t.actual)} ahora).`)
    const medidas = evolucionMedidas(db.pesadas).filter((m) => m.veces > 1)
    if (medidas.length) lineas.push(`Medidas, primera y última: ${medidas.map((m) => `${m.nombre.toLowerCase()} de ${formatearCm(m.primera.cm)} a ${formatearCm(m.ultima.cm)}`).join('; ')}.`)
  }
  lineas.push(
    '',
    'Con estos datos, dime en pocas líneas: qué va bien, qué ajustarías del plan (sesiones, descansos, variantes o intensidad de la bici) y qué haría en las dos próximas semanas. Ten en cuenta que entreno en casa, sin saltos ni ruido.',
  )
  return lineas.join('\n')
}
