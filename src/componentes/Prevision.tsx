/**
 * Previsión del peso con lo que se come y lo que se entrena (v0.10.0): tarjeta, pantalla de detalle, hoja
 * «¿Y si…?» y objetivo. La comparten Progreso y Peso; el cálculo está en src/lib/prevision.ts
 */
import { CircleCheck, Info, Minus, Plus } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { intentar, useDatos } from '../datos/ProveedorDatos'
import { actualizarPerfil } from '../datos/operaciones'
import { diaLargo, fechaCorta } from '../lib/fechas'
import { formatearCambioKg, formatearKg, formatearNumero, leerNumero, plural } from '../lib/formato'
import { vibrar } from '../lib/haptica'
import { pesoInicio } from '../lib/hitos'
import { objetivoComida } from '../lib/nutricion'
import { sesionesQueCaben } from '../lib/plan'
import { kcalPorSesion, prevision, simular, SIN_CAMBIO, textoBascula, textoCambio, textoDesglose, type Cambio, type Prevision } from '../lib/prevision'
import { BarraNavegacion, Fila, Grupo, Tarjeta } from './comunes'
import { Hoja, useInterfaz } from './Interfaz'
import { useHoy } from './useHoy'

/** La previsión de hoy, calculada una vez por datos y día */
export function usePrevision(): Prevision | null {
  const db = useDatos()
  const hoy = useHoy()
  return useMemo(() => prevision(db, hoy), [db, hoy])
}

/** «10 de marzo»; con el año solo si queda a más de 10 meses, para que no se repita en cada fecha */
export const fechaTexto = (iso: string, hoy: string): string => diaLargo(iso, Math.abs(Date.parse(iso) - Date.parse(hoy)) > 300 * 86400000)

/** «79 kg» o «78,5 kg» */
const kgObjetivo = (kg: number) => formatearKg(kg, Number.isInteger(kg) ? 0 : 1)

const dosDecimales = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 })
const kgDos = (n: number) => `${dosDecimales.format(Math.round(Math.abs(n) * 100) / 100)} kg`

/** «2 semanas» o «5 días» */
const plazo = (dias: number) => (dias < 7 ? plural(dias, 'día', 'días') : plural(Math.round(dias / 7), 'semana', 'semanas'))

/** Frase grande y su explicación según el estado */
export function titularPrevision(p: Prevision, hoy: string): { grande: string; texto: string } {
  const ritmo = Math.abs(p.kgSemana) < 0.005 ? 'Te mantienes: ni subes ni bajas.' : `Cada semana, ${textoCambio(p.kgSemana)}.`
  const como = p.modo === 'comida' ? 'con lo que comes y lo que entrenas' : 'al ritmo de tu báscula'
  if (p.estado === 'llega' && p.llegada && p.objetivo !== null) {
    const l = p.llegada
    return {
      grande: `${kgObjetivo(p.objetivo)} hacia el ${fechaTexto(l.fecha, hoy)}`,
      texto: l.tarde ? `Entre el ${fechaTexto(l.pronto, hoy)} y el ${fechaTexto(l.tarde, hoy)}, ${como}.` : `Desde el ${fechaTexto(l.pronto, hoy)}, ${como}; si va algo peor, puede tardar mucho más.`,
    }
  }
  if (p.estado === 'no llega' && p.objetivo !== null) return { grande: `Así no llegas a ${kgObjetivo(p.objetivo)}`, texto: `${ritmo} Prueba en «¿Y si…?» qué te acercaría.` }
  if (p.estado === 'en objetivo') return { grande: 'Estás en tu objetivo', texto: `Ahora toca mantener. ${ritmo}` }
  return { grande: Math.abs(p.kgSemana) < 0.005 ? 'Te mantienes' : `${textoCambio(p.kgSemana)} por semana`, texto: 'Ponte un objetivo de peso para ver cuándo llegas.' }
}

/** La previsión completa: titular, camino hacia el objetivo, de dónde sale el cambio y la báscula */
export function ResumenPrevision({ p, completa = true }: { p: Prevision; completa?: boolean }) {
  const db = useDatos()
  const hoy = useHoy()
  const { grande, texto } = titularPrevision(p, hoy)
  const inicio = useMemo(() => pesoInicio(db.pesadas), [db.pesadas])
  const camino = p.objetivo !== null && inicio !== null && inicio - p.objetivo > 0.3 && p.estado !== 'sin objetivo' ? { total: inicio - p.objetivo, hecho: Math.min(inicio - p.objetivo, Math.max(0, inicio - p.peso)) } : null
  const reparto = p.modo === 'comida' && p.comidaKg !== null && p.entrenoKg !== null ? { comida: p.comidaKg, entreno: p.entrenoKg } : null
  const ambasBajan = reparto && reparto.comida < 0 && reparto.entreno < 0
  const bascula = textoBascula(p)
  return (
    <div>
      <p className="text-[26px] leading-tight font-bold tracking-tight">{grande}</p>
      <p className="mt-1 text-[15px] text-zinc-600 dark:text-zinc-400">{texto}</p>
      {completa && camino && (
        <div className="mt-4">
          <p className="text-[13px] text-zinc-500">
            <span className="cifras font-semibold text-zinc-900 dark:text-zinc-100">
              {formatearKg(camino.hecho).replace(' kg', '')} de {formatearKg(camino.total)}
            </span>{' '}
            hacia tu objetivo
          </p>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800" role="progressbar" aria-label="Camino hacia el objetivo" aria-valuenow={Math.round((camino.hecho / camino.total) * 100)} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-[var(--serie-peso)]" style={{ width: `${(camino.hecho / camino.total) * 100}%` }} />
          </div>
          <p className="mt-1.5 flex justify-between text-[13px] text-zinc-500">
            <span>Empezaste en {formatearNumero(Math.round(inicio! * 10) / 10)}</span>
            <span>Objetivo {formatearNumero(p.objetivo!)}</span>
          </p>
        </div>
      )}
      {completa && (
        <div className="mt-4 border-t border-zinc-200 pt-3 dark:border-zinc-800">
          <p className="flex items-baseline justify-between gap-3 text-[15px]">
            <span>Cada semana</span>
            <span className="cifras text-[17px] font-semibold">{textoCambio(p.kgSemana)}</span>
          </p>
          {reparto && ambasBajan && (
            <>
              <div className="mt-2 flex h-2.5 gap-0.5 overflow-hidden rounded-full" aria-hidden>
                <span className="block h-full bg-[var(--serie-peso)]" style={{ width: `${(reparto.comida / (reparto.comida + reparto.entreno)) * 100}%` }} />
                <span className="block h-full flex-1 bg-[var(--serie-pesas)]" />
              </div>
              <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-zinc-600 dark:text-zinc-400">
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-[3px] bg-[var(--serie-peso)]" />
                  Comida: {kgDos(reparto.comida)}
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-[3px] bg-[var(--serie-pesas)]" />
                  Entrenos: {kgDos(reparto.entreno)}
                </span>
              </p>
            </>
          )}
          {reparto && !ambasBajan && <p className="mt-1 text-[13px] text-zinc-500">{textoDesglose(reparto.comida, reparto.entreno).replace(/^./, (c) => c.toUpperCase())}.</p>}
          {p.modo === 'bascula' && <p className="mt-1 text-[13px] text-zinc-500">Con la tendencia de tu báscula. Apunta lo que comes para separar lo que viene de la comida y de los entrenos.</p>}
          {bascula && (
            <p className="mt-3 flex gap-2 text-[15px] text-zinc-700 dark:text-zinc-300">
              {p.cuadra ? <CircleCheck className="mt-0.5 size-[18px] shrink-0 text-[var(--serie-peso)]" strokeWidth={2.25} /> : <Info className="mt-0.5 size-[18px] shrink-0 text-zinc-400" strokeWidth={2.25} />}
              <span>{bascula}</span>
            </p>
          )}
        </div>
      )}
    </div>
  )
}

/** Tarjeta de Progreso: la previsión completa, con el detalle en /progreso/prevision */
export function TarjetaPrevision() {
  const p = usePrevision()
  return (
    <Tarjeta titulo="Previsión" a={p ? '/progreso/prevision' : undefined}>
      {p ? <ResumenPrevision p={p} /> : <p className="pb-1 text-[15px] text-zinc-600 dark:text-zinc-400">Apunta tu peso en Peso un par de veces por semana. Con lo que comes y lo que entrenas, aquí verás hacia dónde vas y cuándo llegas a tu objetivo.</p>}
    </Tarjeta>
  )
}

/** Paso con menos y más para la hoja «¿Y si…?» */
function Paso({ texto, valor, min, max, paso, mostrar, onCambio }: { texto: string; valor: number; min: number; max: number; paso: number; mostrar: (v: number) => string; onCambio: (v: number) => void }) {
  const cambiar = (d: number) => {
    const v = Math.min(max, Math.max(min, valor + d))
    if (v !== valor) {
      vibrar()
      onCambio(v)
    }
  }
  const boton = 'grid size-11 shrink-0 place-items-center rounded-full bg-white text-zinc-800 active:bg-zinc-200 disabled:opacity-30 dark:bg-zinc-700 dark:text-zinc-100 dark:active:bg-zinc-600'
  return (
    <div className="fila justify-between" role="group" aria-label={texto}>
      <span className="min-w-0 text-[17px]">{texto}</span>
      <span className="flex items-center gap-1.5">
        <button className={boton} aria-label={`Menos: ${texto}`} disabled={valor <= min} onClick={() => cambiar(-paso)}>
          <Minus className="size-5" strokeWidth={2.5} />
        </button>
        <span className="w-[6.75rem] text-center text-[15px] leading-tight font-semibold" aria-live="polite">
          {mostrar(valor)}
        </span>
        <button className={boton} aria-label={`Más: ${texto}`} disabled={valor >= max} onClick={() => cambiar(paso)}>
          <Plus className="size-5" strokeWidth={2.5} />
        </button>
      </span>
    </div>
  )
}

const textoKcal = (v: number) => (v === 0 ? 'igual' : `${formatearNumero(Math.abs(v))} kcal ${v < 0 ? 'menos' : 'más'}`)
const textoSesiones = (v: number) => (v === 0 ? 'igual' : `${plural(Math.abs(v), 'sesión', 'sesiones')} ${v < 0 ? 'menos' : 'más'} a la semana`)

/** «¿Y si…?»: comer algo menos o más, y una sesión de bici o de fuerza de más o de menos, con su efecto */
export function HojaYSi({ abierta, p, onCerrar }: { abierta: boolean; p: Prevision; onCerrar: () => void }) {
  const db = useDatos()
  const hoy = useHoy()
  const { avisar } = useInterfaz()
  const [c, setC] = useState<Cambio>(SIN_CAMBIO)
  const k = useMemo(() => kcalPorSesion(db, hoy), [db, hoy])
  const sim = useMemo(() => simular(p, c, k, hoy), [p, c, k, hoy])
  const perfil = db.perfil
  const sinCambio = c.kcalDia === 0 && c.bici === 0 && c.fuerza === 0
  const conObjetivo = p.objetivo !== null && (p.estado === 'llega' || p.estado === 'no llega')
  const sube = (c.bici > 0 || c.fuerza > 0) && c.bici >= 0 && c.fuerza >= 0
  const cabe = !!perfil && perfil.sesiones_pesas + c.fuerza + perfil.sesiones_bici + c.bici <= sesionesQueCaben(perfil) && perfil.sesiones_bici + c.bici <= 7 && perfil.sesiones_pesas + c.fuerza <= 7
  const cerrar = () => {
    onCerrar()
    setC(SIN_CAMBIO)
  }
  const anadir = async () => {
    if (!perfil) return
    const pesas = perfil.sesiones_pesas + c.fuerza
    const bici = perfil.sesiones_bici + c.bici
    const error = await intentar((d) => actualizarPerfil(d, { sesiones_pesas: pesas, sesiones_bici: bici }), 'Sesiones añadidas desde ¿Y si…?')
    if (error) return avisar(error)
    avisar(`Tu semana: ${plural(pesas, 'sesión', 'sesiones')} de fuerza y ${bici} de bici`)
    setC(SIN_CAMBIO)
  }
  const ritmo = `Cada semana, ${textoCambio(sim.kgSemana)}${sim.comidaKg !== null && sim.entrenoKg !== null ? `: ${textoDesglose(sim.comidaKg, sim.entrenoKg)}` : ''}.`
  let titular: string
  let detalle = ritmo
  if (conObjetivo) {
    if (sim.llegada) {
      titular = `Llegarías hacia el ${fechaTexto(sim.llegada, hoy)}`
      const d = sim.diferencia
      const cuando = sinCambio ? 'Como ahora.' : d && d > 0 ? `${plazo(d)} antes.` : d && d < 0 ? `${plazo(-d)} después.` : d === 0 ? 'La misma fecha.' : ''
      detalle = `${cuando} ${ritmo}`.trim()
    } else titular = 'Así no llegarías a tu objetivo'
  } else titular = Math.abs(sim.kgSemana) < 0.005 ? 'Te mantendrías' : `${textoCambio(sim.kgSemana)} por semana`.replace(/^./, (x) => x.toUpperCase())
  if (!conObjetivo && Math.abs(sim.kgSemana) >= 0.005) detalle = sim.comidaKg !== null && sim.entrenoKg !== null ? `${textoDesglose(sim.comidaKg, sim.entrenoKg).replace(/^./, (x) => x.toUpperCase())}.` : ''
  return (
    <Hoja abierta={abierta} titulo="¿Y si…?" onCerrar={cerrar} listo="Listo">
      <div className="space-y-4">
        <div className="lista divide-y divide-zinc-200/80 bg-zinc-100 dark:divide-zinc-700 dark:bg-zinc-800">
          <Paso texto="Comida al día" valor={c.kcalDia} min={-500} max={500} paso={100} mostrar={textoKcal} onCambio={(v) => setC({ ...c, kcalDia: v })} />
          <Paso texto="Bici" valor={c.bici} min={-(perfil?.sesiones_bici ?? 0)} max={3} paso={1} mostrar={textoSesiones} onCambio={(v) => setC({ ...c, bici: v })} />
          <Paso texto="Fuerza" valor={c.fuerza} min={-(perfil?.sesiones_pesas ?? 0)} max={3} paso={1} mostrar={textoSesiones} onCambio={(v) => setC({ ...c, fuerza: v })} />
        </div>
        <div className="tarjeta bg-zinc-100 dark:bg-zinc-800" aria-live="polite">
          <p className="text-[22px] leading-tight font-bold">{titular}</p>
          {detalle && <p className="mt-1 text-[15px] text-zinc-600 dark:text-zinc-400">{detalle}</p>}
        </div>
        {sube &&
          (cabe ? (
            <button className="boton-secundario h-12 w-full rounded-xl text-[17px]" onClick={() => void anadir()}>
              Añadir a mi semana
            </button>
          ) : (
            <p className="px-1 text-[13px] text-zinc-500">No cabe en tu semana: marca en Ajustes más días de entreno o cambia una sesión.</p>
          ))}
        <p className="px-1 text-[13px] text-zinc-500">
          Lo que más pesa es la comida: entrenar ayuda y mantiene el músculo. Una sesión de bici son unas {formatearNumero(k.bici)} kcal y una de fuerza, unas {formatearNumero(k.fuerza)}.
          {p.modo === 'bascula' ? ' Sin comida apuntada, el cambio se suma al ritmo de tu báscula.' : ''}
        </p>
      </div>
    </Hoja>
  )
}

function FilaDato({ texto, detalle, valor }: { texto: string; detalle: ReactNode; valor: string }) {
  return (
    <div className="fila">
      <span className="min-w-0 flex-1">
        <span className="block text-[17px]">{texto}</span>
        <span className="block text-[13px] text-zinc-500">{detalle}</span>
      </span>
      <span className="cifras shrink-0 text-[17px] font-semibold">{valor}</span>
    </div>
  )
}

/** Pantalla de la previsión, en Progreso y en Peso: de dónde sale, el objetivo y cómo se calcula */
export function PrevisionDetalle() {
  const db = useDatos()
  const hoy = useHoy()
  const { pathname } = useLocation()
  const desdePeso = pathname.startsWith('/peso')
  const p = usePrevision()
  const [ysi, setYsi] = useState(false)
  const [objetivo, setObjetivo] = useState(false)
  const k = useMemo(() => kcalPorSesion(db, hoy), [db, hoy])
  const obj = useMemo(() => objetivoComida(db, hoy), [db, hoy])
  const b = p?.balance ?? null
  // Comiendo justo el objetivo de calorías
  const conObjetivoKcal = p && b && obj && Math.abs(obj.kcal - b.comido) >= 50 ? simular(p, { kcalDia: obj.kcal - b.comido, bici: 0, fuerza: 0 }, k, hoy) : null
  const objetivoKg = db.perfil?.objetivo_kg ?? null
  return (
    <div className="mx-auto max-w-lg">
      <BarraNavegacion titulo="Previsión" atras={desdePeso ? 'Peso' : 'Progreso'} inicio={desdePeso ? '/peso' : '/progreso'} />
      {!p ? (
        <div className="tarjeta text-center text-[15px] text-zinc-500">Apunta tu peso un par de veces por semana para ver la previsión.</div>
      ) : (
        <>
          <section className="tarjeta mb-5">
            <ResumenPrevision p={p} />
            <button className="boton-secundario mt-4 h-12 w-full rounded-xl text-[17px] font-semibold" onClick={() => setYsi(true)}>
              ¿Y si…?
            </button>
          </section>

          {b && (
            <Grupo titulo="De dónde sale" pie={`Cada kilo son unas 7.700 kcal: ${formatearNumero(Math.abs(b.deficit))} kcal al día son ${textoCambio(p.kgSemana)} por semana.`}>
              <FilaDato texto="Comes" valor={`${formatearNumero(b.comido)} kcal`} detalle={`Media de ${plural(b.dias, 'día apuntado entero', 'días apuntados enteros')} en 2 semanas`} />
              <FilaDato texto="Gasto sin entrenar" valor={`${formatearNumero(b.base)} kcal`} detalle={b.medido ? 'Medido con lo que apuntas y tu báscula' : 'Con la fórmula: desde la tercera semana se mide con tus datos'} />
              <FilaDato texto="Entrenos" valor={`${formatearNumero(b.entreno)} kcal`} detalle={p.entrenoDePlan ? 'Según tu plan: aún hay pocas semanas de entrenos' : 'Media al día de las 4 últimas semanas'} />
              <FilaDato texto={b.deficit >= 0 ? 'Déficit' : 'Superávit'} valor={`${formatearNumero(Math.abs(b.deficit))} kcal`} detalle="Al día, lo que gastas menos lo que comes" />
            </Grupo>
          )}

          <Grupo titulo="Objetivo">
            <Fila texto="Peso objetivo" valor={objetivoKg !== null ? formatearKg(objetivoKg) : 'Sin objetivo'} onClick={() => setObjetivo(true)} />
            {(db.perfil?.objetivo_fecha && objetivoKg !== null) || conObjetivoKcal ? (
              <div className="space-y-1 px-4 py-3 text-[15px]">
                {db.perfil?.objetivo_fecha && objetivoKg !== null && <RitmoNecesario actual={p.peso} objetivo={objetivoKg} fecha={db.perfil.objetivo_fecha} ritmo={p.kgSemana} hoy={hoy} />}
                {conObjetivoKcal && obj && (
                  <p>
                    Comiendo tu objetivo de {formatearNumero(obj.kcal)} kcal: {textoCambio(conObjetivoKcal.kgSemana)} por semana
                    {conObjetivoKcal.llegada ? `, hacia el ${fechaTexto(conObjetivoKcal.llegada, hoy)}` : ''}.
                  </p>
                )}
              </div>
            ) : null}
          </Grupo>

          <Grupo titulo="Cómo se calcula">
            <p className="px-4 py-3 text-[15px] text-zinc-600 dark:text-zinc-400">
              {p.modo === 'comida'
                ? 'Lo que comes en los 14 últimos días frente a lo que gastas: el gasto sin entrenar, medido con tus datos de las 4 últimas semanas, más lo que gastas entrenando. Cada kilo son unas 7.700 kcal. Al bajar de peso se gasta algo menos, unas 12 kcal al día por kilo, y la fecha lo tiene en cuenta. La horquilla sale de lo que cambia lo que comes de una semana a otra. La báscula sirve de contraste: si no cuadra, puede faltar algo por apuntar.'
                : 'Sin comida apuntada, la previsión sigue la tendencia de tu báscula de las 4 últimas semanas. Apunta lo que comes al menos 5 días en 2 semanas para que cuenten también la comida y los entrenos.'}
            </p>
          </Grupo>
          <HojaYSi abierta={ysi} p={p} onCerrar={() => setYsi(false)} />
        </>
      )}
      <HojaObjetivo abierta={objetivo} onCerrar={() => setObjetivo(false)} />
    </div>
  )
}

export function RitmoNecesario({ actual, objetivo, fecha, ritmo, hoy }: { actual: number; objetivo: number; fecha: string; ritmo: number; hoy: string }) {
  const semanas = (Date.parse(fecha) - Date.parse(hoy)) / 86400000 / 7
  if (semanas <= 0) return <p className="text-[13px] text-zinc-500">La fecha que te pusiste ({fechaCorta(fecha)}) ya ha pasado.</p>
  const necesario = (objetivo - actual) / semanas
  const pct = Math.abs((necesario * 100) / actual)
  return (
    <p>
      Para llegar el {fechaCorta(fecha)} necesitas {formatearCambioKg(necesario)} por semana; ahora vas a {formatearCambioKg(ritmo)}.
      {pct > 1 ? ' Es más del 1 % del peso por semana: mejor una fecha más tardía.' : ''}
    </p>
  )
}

export function HojaObjetivo({ abierta, onCerrar }: { abierta: boolean; onCerrar: () => void }) {
  const db = useDatos()
  const { avisar } = useInterfaz()
  const [kg, setKg] = useState('')
  const [fecha, setFecha] = useState('')
  const [abiertaAntes, setAbiertaAntes] = useState(false)
  if (abierta && !abiertaAntes) {
    setAbiertaAntes(true)
    setKg(db.perfil?.objetivo_kg != null ? String(db.perfil.objetivo_kg).replace('.', ',') : '')
    setFecha(db.perfil?.objetivo_fecha ?? '')
  }
  if (!abierta && abiertaAntes) setAbiertaAntes(false)
  const valor = kg.trim() ? leerNumero(kg) : null
  const valido = !kg.trim() || (valor !== null && valor >= 30 && valor <= 300)
  const guardar = async () => {
    if (!valido) return
    const error = await intentar((d) => actualizarPerfil(d, { objetivo_kg: valor, objetivo_fecha: valor !== null && fecha ? fecha : null }), 'Objetivo de peso')
    if (error) return avisar(error)
    onCerrar()
  }
  return (
    <Hoja
      abierta={abierta}
      titulo="Objetivo"
      onCerrar={onCerrar}
      acciones={
        <button className="boton-primario h-12 w-full rounded-xl text-[17px]" disabled={!valido} onClick={() => void guardar()}>
          Guardar
        </button>
      }
    >
      <div className="space-y-4">
        <label className="block text-center">
          <span className="sr-only">Peso objetivo en kg</span>
          <input inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value)} placeholder="0,0" className="cifras w-40 bg-transparent text-center text-6xl font-semibold outline-none" />
          <span className="ml-1 text-2xl text-zinc-500">kg</span>
        </label>
        <label className="fila lista">
          <span className="flex-1">
            <span className="block text-[17px]">Fecha</span>
            <span className="block text-[13px] text-zinc-500">Opcional: calcula el ritmo que hace falta</span>
          </span>
          <input type="date" value={fecha} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setFecha(e.target.value)} className="bg-transparent text-right text-[17px] outline-none" aria-label="Fecha del objetivo" />
        </label>
        <p className="text-[13px] text-zinc-500">Un ritmo sano es bajar entre el 0,5 y el 1 % del peso por semana. Déjalo en blanco para quitar el objetivo.</p>
      </div>
    </Hoja>
  )
}
