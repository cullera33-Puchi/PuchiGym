/**
 * Comida (v0.8.0): objetivo de calorías y de proteína, valores de lo apuntado y totales del día.
 *
 * Objetivo (método C, decisión del usuario): gasto en reposo con la fórmula de Mifflin-St Jeor (sexo, edad,
 * altura y peso), por la actividad del día a día con los entrenos ya incluidos, menos el déficit del ritmo
 * elegido hacia el peso objetivo (0,5 kg a la semana son unas 550 kcal al día). Nunca por debajo del mínimo
 * de seguridad ni con un déficit de más del 25 %. Las calorías del ejercicio no se suman al objetivo del día.
 *
 * Desde la v0.9.0, el gasto de la fórmula se puede ajustar con los datos reales (lo comido y la tendencia del
 * peso, src/lib/alimentacion.ts): se guarda como factor sobre la fórmula y el usuario lo acepta o lo descarta.
 */
import { guardado } from './cache'
import { sumarDias } from './fechas'
import { KCAL_POR_KG, mediaMovil, ultimoPeso } from './peso'
import type { Actividad, AjustesComida, Apunte, BaseDatos, Momento, Producto, Sexo } from './tipos'

export const FACTOR_ACTIVIDAD: Record<Actividad, number> = { sedentaria: 1.2, ligera: 1.375, moderada: 1.55, alta: 1.725 }

export const NOMBRE_ACTIVIDAD: Record<Actividad, { nombre: string; nota: string }> = {
  sedentaria: { nombre: 'Sedentaria', nota: 'Trabajo sentado y casi sin entrenos' },
  ligera: { nombre: 'Ligera', nota: 'Trabajo sentado y 1 a 3 entrenos a la semana' },
  moderada: { nombre: 'Moderada', nota: '3 a 5 entrenos a la semana o un trabajo de pie' },
  alta: { nombre: 'Alta', nota: '6 o 7 entrenos a la semana o un trabajo físico' },
}

/** Mínimo de calorías al día sin supervisión médica */
export const MINIMO_KCAL: Record<Sexo, number> = { hombre: 1500, mujer: 1200 }
/** Déficit máximo sobre el gasto total */
export const DEFICIT_MAX = 0.25
export const RITMOS = [0, 0.25, 0.5, 0.75]
export const PROTEINA_G_KG = [1.6, 1.8, 2]

/** Actividad propuesta según los entrenos de la semana */
export function actividadPropuesta(sesionesSemana: number): Actividad {
  if (sesionesSemana <= 0) return 'sedentaria'
  if (sesionesSemana <= 3) return 'ligera'
  if (sesionesSemana <= 5) return 'moderada'
  return 'alta'
}

export const edadDe = (nacimiento: number, hoy: string): number => Number(hoy.slice(0, 4)) - nacimiento

/** Gasto en reposo (Mifflin-St Jeor) */
export function gastoReposo(sexo: Sexo, pesoKg: number, alturaCm: number, edad: number): number {
  return 10 * pesoKg + 6.25 * alturaCm - 5 * edad + (sexo === 'hombre' ? 5 : -161)
}

/** Peso de referencia: la media de 7 días o, si no hay, la última pesada */
export function pesoActual(db: BaseDatos): number | null {
  const serie = mediaMovil(db.pesadas)
  if (serie.length) return Math.round(serie[serie.length - 1].media * 10) / 10
  return ultimoPeso(db.pesadas)?.kg ?? null
}

export interface ObjetivoComida {
  kcal: number
  proteinas: number
  /** Desglose del cálculo */
  reposo: number
  /** Gasto total del día: el de la fórmula o, con ajuste, el medido */
  total: number
  /** Gasto total según la fórmula, sin ajuste */
  formula: number
  /** Ajuste con datos reales aceptado (factor sobre la fórmula) o null */
  factor: number | null
  deficit: number
  peso: number
  edad: number
  fase: 'bajar' | 'mantener'
  /** Limitado por el mínimo de seguridad o el déficit máximo */
  limitado: 'minimo' | 'deficit' | null
  manual: boolean
}

const redondear10 = (n: number) => Math.round(n / 10) * 10

export function calcularObjetivo(c: AjustesComida, peso: number, objetivoKg: number | null, hoy: string): ObjetivoComida {
  const edad = edadDe(c.nacimiento, hoy)
  const reposo = gastoReposo(c.sexo, peso, c.altura_cm, edad)
  const formula = reposo * FACTOR_ACTIVIDAD[c.actividad]
  const factor = c.ajuste?.factor ?? null
  const total = factor ? formula * factor : formula
  const bajar = c.ritmo_kg > 0 && (objetivoKg === null || peso > objetivoKg)
  const pedido = bajar ? (c.ritmo_kg * KCAL_POR_KG) / 7 : 0
  let limitado: ObjetivoComida['limitado'] = null
  let deficit = pedido
  if (deficit > total * DEFICIT_MAX) {
    deficit = total * DEFICIT_MAX
    limitado = 'deficit'
  }
  let kcal = redondear10(total - deficit)
  if (kcal < MINIMO_KCAL[c.sexo]) {
    kcal = MINIMO_KCAL[c.sexo]
    limitado = 'minimo'
  }
  const proteinas = Math.round(peso * c.proteina_g_kg)
  const base = { reposo: Math.round(reposo), total: Math.round(total), formula: Math.round(formula), factor, deficit: Math.round(total - kcal), peso, edad, fase: bajar ? ('bajar' as const) : ('mantener' as const), proteinas }
  if (c.kcal_manual !== null) return { ...base, kcal: c.kcal_manual, limitado: null, manual: true }
  return { ...base, kcal, limitado, manual: false }
}

/** Objetivo con los datos guardados; null sin configurar o sin ningún peso */
export function objetivoComida(db: BaseDatos, hoy: string): ObjetivoComida | null {
  const peso = pesoActual(db)
  if (!db.comida || peso === null) return null
  return calcularObjetivo(db.comida, peso, db.perfil?.objetivo_kg ?? null, hoy)
}

/* ---------- Lo apuntado ---------- */

/** En el orden del día: el tentempié (v0.12.0) va entre el desayuno y la comida */
export const MOMENTOS: Momento[] = ['desayuno', 'tentempie', 'comida', 'merienda', 'cena', 'otros']
export const NOMBRE_MOMENTO: Record<Momento, string> = { desayuno: 'Desayuno', tentempie: 'Tentempié', comida: 'Comida', merienda: 'Merienda', cena: 'Cena', otros: 'Otros' }
/** Hora por defecto de cada momento cuando se apunta otro día o más tarde */
export const HORA_MOMENTO: Record<Momento, string> = { desayuno: '08:00', tentempie: '11:30', comida: '14:00', merienda: '17:30', cena: '21:00', otros: '12:00' }

/** Momento según la hora */
export function momentoDeHora(hora: string): Momento {
  const m = Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5))
  if (m >= 5 * 60 && m < 11 * 60) return 'desayuno'
  if (m >= 11 * 60 && m < 12 * 60 + 30) return 'tentempie'
  if (m >= 12 * 60 + 30 && m < 16 * 60 + 30) return 'comida'
  if (m >= 16 * 60 + 30 && m < 19 * 60 + 30) return 'merienda'
  if (m >= 19 * 60 + 30 || m < 60) return 'cena'
  return 'otros'
}

export function horaLocal(d = new Date()): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

const r1 = (n: number) => Math.round(n * 10) / 10

/** Calorías y macronutrientes de una cantidad de producto */
export function valoresDe(p: Producto, cantidad: number): { kcal: number; proteinas: number; hidratos: number; grasas: number } {
  const f = cantidad / 100
  return { kcal: Math.round(p.por100.kcal * f), proteinas: r1(p.por100.proteinas * f), hidratos: r1(p.por100.hidratos * f), grasas: r1(p.por100.grasas * f) }
}

export function apunteDe(p: Producto, cantidad: number, datos: { id: string; fecha: string; hora: string; momento: Momento; prueba?: boolean }): Apunte {
  return {
    id: datos.id,
    fecha: datos.fecha,
    hora: datos.hora,
    momento: datos.momento,
    producto_id: p.id,
    nombre: p.marca ? `${p.nombre} (${p.marca})` : p.nombre,
    cantidad,
    unidad: p.unidad,
    ...valoresDe(p, cantidad),
    rompe_ayuno: !p.no_rompe_ayuno,
    ...(datos.prueba ? { prueba: true } : {}),
  }
}

export interface Totales {
  kcal: number
  proteinas: number
  hidratos: number
  grasas: number
  apuntes: number
}

export const VACIO: Totales = { kcal: 0, proteinas: 0, hidratos: 0, grasas: 0, apuntes: 0 }

export function sumar(apuntes: Apunte[]): Totales {
  const t = apuntes.reduce((a, x) => ({ kcal: a.kcal + x.kcal, proteinas: a.proteinas + x.proteinas, hidratos: a.hidratos + x.hidratos, grasas: a.grasas + x.grasas, apuntes: a.apuntes + 1 }), VACIO)
  return { ...t, kcal: Math.round(t.kcal), proteinas: Math.round(t.proteinas), hidratos: Math.round(t.hidratos), grasas: Math.round(t.grasas) }
}

/** Lo apuntado de cada día, por hora */
export const apuntesPorDia: (apuntes: Apunte[]) => Map<string, Apunte[]> = guardado((apuntes: Apunte[]) => {
  const m = new Map<string, Apunte[]>()
  for (const a of apuntes) {
    const l = m.get(a.fecha)
    if (l) l.push(a)
    else m.set(a.fecha, [a])
  }
  for (const l of m.values()) l.sort((a, b) => a.hora.localeCompare(b.hora))
  return m
})

export const apuntesDe = (db: BaseDatos, fecha: string): Apunte[] => apuntesPorDia(db.apuntes).get(fecha) ?? []

export function totalesDia(db: BaseDatos, fecha: string): Totales {
  return sumar(apuntesDe(db, fecha))
}

/** Media de calorías de los días con algo apuntado entre `desde` y `hasta` (incluidos) */
export function mediaKcal(db: BaseDatos, desde: string, hasta: string): { media: number; dias: number } | null {
  const porDia = apuntesPorDia(db.apuntes)
  let suma = 0
  let dias = 0
  for (let f = desde; f <= hasta; f = sumarDias(f, 1)) {
    const l = porDia.get(f)
    if (!l?.length) continue
    suma += sumar(l).kcal
    dias++
  }
  return dias ? { media: Math.round(suma / dias), dias } : null
}

/* ---------- Búsqueda y listas ---------- */

export const normalizar = (t: string): string =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()

export function buscarProductos(productos: Producto[], texto: string): Producto[] {
  const palabras = normalizar(texto).split(/\s+/).filter(Boolean)
  const visibles = productos.filter((p) => !p.archivado)
  if (!palabras.length) return visibles
  return visibles.filter((p) => {
    const t = normalizar(`${p.nombre} ${p.marca ?? ''} ${p.supermercado ?? ''} ${p.codigo ?? ''}`)
    return palabras.every((w) => t.includes(w))
  })
}

/** Productos usados hace poco, del más reciente al más antiguo */
export function recientes(db: BaseDatos, maximo = 15): Producto[] {
  const porId = new Map(db.productos.map((p) => [p.id, p]))
  const vistos = new Set<string>()
  const lista: Producto[] = []
  const ordenados = [...db.apuntes].sort((a, b) => `${b.fecha}${b.hora}`.localeCompare(`${a.fecha}${a.hora}`))
  for (const a of ordenados) {
    if (!a.producto_id || vistos.has(a.producto_id)) continue
    vistos.add(a.producto_id)
    const p = porId.get(a.producto_id)
    if (p && !p.archivado) lista.push(p)
    if (lista.length >= maximo) break
  }
  return lista
}

/** Lo apuntado en un momento de un día, para repetirlo («Igual que ayer») */
export function apuntesMomento(db: BaseDatos, fecha: string, momento: Momento): Apunte[] {
  return apuntesDe(db, fecha).filter((a) => a.momento === momento)
}

/** Texto de una cantidad: «125 g», «1 yogur (125 g)», «2 yogures»… */
export function textoCantidad(cantidad: number, unidad: string, racion?: { nombre: string; cantidad: number } | null): string {
  const base = `${Number.isInteger(cantidad) ? cantidad : cantidad.toFixed(1).replace('.', ',')} ${unidad}`
  if (!racion || !racion.cantidad) return base
  const veces = cantidad / racion.cantidad
  if (Math.abs(veces - 1) < 0.01) return `${racion.nombre} (${base})`
  return base
}
