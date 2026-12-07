/**
 * Ayuno intermitente (v0.8.0). El ayuno sale de lo apuntado: la última comida lo empieza y la primera comida
 * después lo termina. Lo que no rompe el ayuno (agua, café solo, té, infusiones) no cuenta. Las marcas a mano
 * lo empiezan o lo terminan cuando la comida no se ha apuntado, o corrigen sus horas.
 *
 * Reglas:
 * - Entre dos comidas, solo es ayuno si pasan al menos 8 horas y la ventana de comidas ya se había cerrado (así
 *   no cuentan los ratos entre comidas aunque no se apunte alguna).
 * - El día de un ayuno empieza a las 5 de la mañana: lo que se come de madrugada es de la noche anterior.
 * - Empezado a mano, una comida lo termina si han pasado al menos 4 horas; antes, el ayuno vuelve a empezar
 *   desde esa comida. «Terminar» a mano lo termina siempre que esté en curso.
 * - El ayuno es del día en que empieza: cuenta para ese día de la semana y su objetivo de horas.
 * - En curso desde la última comida: con la ventana de comidas aún abierta (antes de la hora de la cena), todavía
 *   no se cuenta como ayuno.
 */
import { sumarDias } from './fechas'
import type { AjustesAyuno, BaseDatos, DiaSemana } from './tipos'

export const HORA_MS = 3600 * 1000
export const MIN_ENTRE_COMIDAS = 8 * HORA_MS
export const MIN_DESDE_INICIO_A_MANO = 4 * HORA_MS
/** Margen para dar un ayuno por cumplido: 3 minutos */
const MARGEN_MS = 3 * 60 * 1000

export const AYUNO_INICIAL: AjustesAyuno = { activo: false, horas: 14, cambio: null, ventana_hasta: '20:00', dias: [0, 1, 2, 3, 4, 5, 6], alarma: false }

/** Protocolos habituales: horas de ayuno y de ventana */
export const PROTOCOLOS = [12, 14, 16, 18] as const

/** Milisegundos de un día y una hora locales */
export function msDe(fecha: string, hora: string): number {
  return new Date(Number(fecha.slice(0, 4)), Number(fecha.slice(5, 7)) - 1, Number(fecha.slice(8, 10)), Number(hora.slice(0, 2)), Number(hora.slice(3, 5))).getTime()
}

/** Día local (AAAA-MM-DD) de un instante */
export function diaDe(ms: number): string {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Hora local (HH:MM) de un instante */
export function horaDe(ms: number): string {
  const d = new Date(ms)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** Día de la semana de una fecha: 0 lunes … 6 domingo */
export function diaSemanaDe(fecha: string): DiaSemana {
  const d = new Date(`${fecha}T00:00:00Z`).getUTCDay()
  return ((d + 6) % 7) as DiaSemana
}

/** Horas de ayuno que tocan en una fecha (14:10 hasta el cambio y después 16:8, por ejemplo) */
export function horasObjetivo(a: AjustesAyuno, fecha: string): number {
  return a.cambio && fecha >= a.cambio.desde ? a.cambio.horas : a.horas
}

export const programado = (a: AjustesAyuno, fecha: string): boolean => a.dias.includes(diaSemanaDe(fecha))

/** Día al que pertenece un instante para el ayuno: hasta las 5 de la mañana, el anterior */
export const diaAyuno = (ms: number): string => diaDe(ms - 5 * HORA_MS)

/** Cuándo se cierra la ventana de comidas tras una comida: a la hora de la cena de su día, o con ella si es más tarde */
export const cierreTras = (a: AjustesAyuno, comida: number): number => Math.max(ventanaDe(a, diaAyuno(comida)).hasta, comida)

/** Ventana de comidas de un día: se cierra a la hora de la cena y se abre `24 - horas` antes */
export function ventanaDe(a: AjustesAyuno, fecha: string): { desde: number; hasta: number } {
  const hasta = msDe(fecha, a.ventana_hasta)
  return { desde: hasta - (24 - horasObjetivo(a, fecha)) * HORA_MS, hasta }
}

interface Evento {
  t: number
  tipo: 'fin' | 'comida' | 'inicio'
  marca?: string
}

const ORDEN: Record<Evento['tipo'], number> = { fin: 0, comida: 1, inicio: 2 }

function eventos(db: BaseDatos, hasta: number): Evento[] {
  const l: Evento[] = []
  for (const a of db.apuntes) if (a.rompe_ayuno) l.push({ t: msDe(a.fecha, a.hora), tipo: 'comida' })
  for (const m of db.marcas_ayuno) l.push({ t: Date.parse(m.momento), tipo: m.tipo, marca: m.id })
  return l.filter((e) => Number.isFinite(e.t) && e.t <= hasta).sort((a, b) => a.t - b.t || ORDEN[a.tipo] - ORDEN[b.tipo])
}

export interface AyunoHecho {
  inicio: number
  fin: number
  /** Día en que empieza */
  fecha: string
  horas: number
  objetivo: number
  programado: boolean
  cumplido: boolean
  inicioMano: boolean
  finMano: boolean
  /** Marcas a mano que lo forman (para corregirlo o borrarlo) */
  marcas: string[]
}

export interface Abierto {
  inicio: number
  mano: boolean
  marca: string | null
}

/** Ayunos terminados (del más antiguo al más reciente) y el que está abierto, con lo pasado hasta `ahora` */
export function calcularAyunos(db: BaseDatos, ahora: number): { hechos: AyunoHecho[]; abierto: Abierto | null } {
  const a = db.ayuno
  const hechos: AyunoHecho[] = []
  let abierto: Abierto | null = null
  const cerrar = (fin: number, finMano: boolean, marcaFin?: string) => {
    if (!abierto) return
    const fecha = diaAyuno(abierto.inicio)
    const objetivo = horasObjetivo(a, fecha)
    hechos.push({
      inicio: abierto.inicio,
      fin,
      fecha,
      horas: (fin - abierto.inicio) / HORA_MS,
      objetivo,
      programado: programado(a, fecha),
      cumplido: fin - abierto.inicio >= objetivo * HORA_MS - MARGEN_MS,
      inicioMano: abierto.mano,
      finMano,
      marcas: [abierto.marca, marcaFin].filter((x): x is string => !!x),
    })
  }
  // Desde una comida, es ayuno si han pasado 8 horas y la ventana ya se había cerrado
  const trasComida = (x: Abierto, t: number) => t - x.inicio >= MIN_ENTRE_COMIDAS && t > cierreTras(a, x.inicio)
  for (const e of eventos(db, ahora)) {
    if (e.tipo === 'comida') {
      if (abierto && (abierto.mano ? e.t - abierto.inicio >= MIN_DESDE_INICIO_A_MANO : trasComida(abierto, e.t))) cerrar(e.t, false)
      abierto = { inicio: e.t, mano: false, marca: null }
    } else if (e.tipo === 'inicio') {
      abierto = { inicio: e.t, mano: true, marca: e.marca ?? null }
    } else if (abierto && e.t > abierto.inicio && (abierto.mano || trasComida(abierto, e.t))) {
      cerrar(e.t, true, e.marca)
      abierto = null
    }
  }
  return { hechos, abierto }
}

export type EstadoAyuno =
  | { tipo: 'apagado' }
  | { tipo: 'ayunando'; inicio: number; mano: boolean; marca: string | null; objetivo: number; finPrevisto: number; programado: boolean }
  | { tipo: 'ventana'; hasta: number; ultimaComida: number | null }
  | { tipo: 'esperando' }

export function estadoAyuno(db: BaseDatos, ahora: number): EstadoAyuno {
  const a = db.ayuno
  const { abierto } = calcularAyunos(db, ahora)
  if (!a.activo && !abierto?.mano) return { tipo: 'apagado' }
  const ayunando = (x: Abierto): EstadoAyuno => {
    const fecha = diaAyuno(x.inicio)
    const objetivo = horasObjetivo(a, fecha)
    return { tipo: 'ayunando', inicio: x.inicio, mano: x.mano, marca: x.marca, objetivo, finPrevisto: x.inicio + objetivo * HORA_MS, programado: programado(a, fecha) }
  }
  if (abierto?.mano) return ayunando(abierto)
  if (abierto) {
    // La ventana se cierra a la hora de la cena del día de esa comida (o con la propia comida, si es más tarde)
    const cierre = cierreTras(a, abierto.inicio)
    if (ahora >= cierre) return ayunando(abierto)
    return { tipo: 'ventana', hasta: cierre, ultimaComida: abierto.inicio }
  }
  const v = ventanaDe(a, diaDe(ahora))
  if (ahora >= v.desde && ahora < v.hasta) return { tipo: 'ventana', hasta: v.hasta, ultimaComida: null }
  return { tipo: 'esperando' }
}

/** El mejor ayuno que empezó cada día */
function mejorPorDia(hechos: AyunoHecho[]): Map<string, AyunoHecho> {
  const m = new Map<string, AyunoHecho>()
  for (const h of hechos) {
    const x = m.get(h.fecha)
    if (!x || h.horas > x.horas) m.set(h.fecha, h)
  }
  return m
}

/** Días seguidos con ayuno cumplido, contando solo los días que tocan. Hoy no rompe la racha si aún no ha terminado */
export function rachaAyuno(db: BaseDatos, hechos: AyunoHecho[], hoy: string): number {
  const a = db.ayuno
  if (!hechos.length || !a.dias.length) return 0
  const porDia = mejorPorDia(hechos)
  const primero = hechos[0].fecha
  let n = 0
  let f = porDia.get(hoy)?.cumplido ? hoy : sumarDias(hoy, -1)
  for (let i = 0; i < 400 && f >= primero; i++, f = sumarDias(f, -1)) {
    if (!programado(a, f)) continue
    if (porDia.get(f)?.cumplido) n++
    else break
  }
  return n
}

export interface DiaAyuno {
  fecha: string
  programado: boolean
  horas: number | null
  cumplido: boolean
}

/** Los siete días de una semana, de lunes a domingo */
export function semanaAyuno(db: BaseDatos, hechos: AyunoHecho[], lunes: string): DiaAyuno[] {
  const porDia = mejorPorDia(hechos)
  return Array.from({ length: 7 }, (_, i) => {
    const fecha = sumarDias(lunes, i)
    const h = porDia.get(fecha)
    return { fecha, programado: programado(db.ayuno, fecha), horas: h ? h.horas : null, cumplido: !!h?.cumplido }
  })
}

/** «14 h 05 min», «45 min» */
export function textoDuracion(ms: number): string {
  const min = Math.max(0, Math.floor(ms / 60000))
  const h = Math.floor(min / 60)
  const m = min % 60
  if (!h) return `${m} min`
  return `${h} h ${String(m).padStart(2, '0')} min`
}

/** «14:10», «16:8» */
export const nombreProtocolo = (horas: number): string => `${horas}:${24 - horas}`

const fechaIcs = (ms: number) =>
  new Date(ms)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '')

/** Evento de calendario para el final del ayuno, con aviso a esa hora (se abre con la hoja de compartir) */
export function icsFinAyuno(fin: number, ahora: number, horas: number): string {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//PuchiGym//Ayuno//ES',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:ayuno-${fin}@puchigym`,
    `DTSTAMP:${fechaIcs(ahora)}`,
    `DTSTART:${fechaIcs(fin)}`,
    `DTEND:${fechaIcs(fin + 15 * 60 * 1000)}`,
    'SUMMARY:Fin del ayuno',
    `DESCRIPTION:Has completado ${horas} horas de ayuno. Ya puedes comer.`,
    'BEGIN:VALARM',
    'TRIGGER:PT0M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Fin del ayuno',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n')
}
