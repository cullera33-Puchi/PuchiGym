import { BicepsFlexed, Bike, CalendarDays, Check, Flame, History, Lock, MessageSquareText, Settings, Share, Trash2, Trophy } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Baldosa, BarraNavegacion, Contador, Dato, Encabezado, Fila, Grupo, Tarjeta } from '../componentes/comunes'
import { GraficoBalance, GraficoBarras } from '../componentes/graficos'
import { iconoFuerza, IconoPesa } from '../componentes/iconos'
import { HojaClaude } from '../componentes/HojaClaude'
import { FilaInterruptor, Hoja, Segmentado, useInterfaz } from '../componentes/Interfaz'
import { TarjetaPrevision, usePrevision } from '../componentes/Prevision'
import { useHoy } from '../componentes/useHoy'
import { intentar, intentarDeshacible, useDatos } from '../datos/ProveedorDatos'
import { borrarSesion, cambiarEsfuerzo, editarBici, marcarCompleta } from '../datos/operaciones'
import { pasosDeSesion, pesoDelDia, sePuedeCompletar } from '../lib/completar'
import { FilaCalorias } from './Bici'
import { BICI_MINUTOS, BICI_VATIOS, kcalApuntadas, kcalBici } from '../lib/calorias'
import { diasEnteros, semanasComida, textoAlimentacion, umbralDiaEntero } from '../lib/alimentacion'
import { compartirArchivo } from '../lib/compartir'
import { ejercicio, existeEjercicio, nombreConVariante } from '../lib/ejercicios'
import { comparativaPruebas, mejoresMarcas, resumenMes, textoAnalisis, textoValor, type Marca } from '../lib/evolucion'
import { diaLargo, fechaCorta, hora, lunesDe, sumarDias, sumarMeses } from '../lib/fechas'
import { formatearCambioKg, formatearDuracion, formatearKg, formatearNumero, formatearPesa, leerNumero, plural } from '../lib/formato'
import { cifrasImagen, imagenResumenMes } from '../lib/imagenMes'
import { calcularLogros, type Logro } from '../lib/logros'
import { objetivoComida } from '../lib/nutricion'
import { nombreFuerza } from '../lib/plan'
import { balanceComida, semanasCalorias, textoTodo, type SemanaCalorias } from '../lib/prevision'
import { esPrueba, materialDePlantilla, plantilla } from '../lib/programas'
import { registrar } from '../lib/registro'
import { fraseSemana, kgMovidos, racha, semanas, type ResumenSemana } from '../lib/semana'
import type { BaseDatos, Esfuerzo, Sesion } from '../lib/tipos'

const ESFUERZO: Record<Esfuerzo, string> = { facil: 'Fácil', bien: 'Bien', duro: 'Duro' }

function FilaLogro({ logro: l }: { logro: Logro }) {
  return (
    <div className="fila">
      <span className={`grid size-[30px] shrink-0 place-items-center rounded-[8px] ${l.fecha ? 'bg-[#FF9500] text-white' : 'bg-zinc-200 text-zinc-400 dark:bg-zinc-800 dark:text-zinc-500'}`}>
        {l.fecha ? <Trophy className="size-[18px]" strokeWidth={2} /> : <Lock className="size-4" strokeWidth={2} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block text-[17px] ${l.fecha ? '' : 'text-zinc-500'}`}>{l.titulo}</span>
        <span className="block text-[13px] text-zinc-500">{l.fecha ? diaLargo(l.fecha) : l.como}</span>
      </span>
    </div>
  )
}

/** Todos los logros: los conseguidos, del más reciente al más antiguo, y los que faltan */
export function Logros() {
  const db = useDatos()
  const hoy = useHoy()
  const logros = useMemo(() => calcularLogros(db, hoy), [db, hoy])
  const hechos = logros.filter((l) => l.fecha).sort((a, b) => b.fecha!.localeCompare(a.fecha!))
  const faltan = logros.filter((l) => !l.fecha)
  return (
    <div className="mx-auto max-w-lg">
      <BarraNavegacion titulo="Logros" atras="Progreso" inicio="/progreso" />
      {hechos.length > 0 && (
        <Grupo titulo={`Conseguidos, ${hechos.length} de ${logros.length}`}>
          {hechos.map((l) => (
            <FilaLogro key={l.id} logro={l} />
          ))}
        </Grupo>
      )}
      {faltan.length > 0 && (
        <Grupo titulo="Por conseguir" pie="Se calculan con lo que tienes guardado: si borras una sesión o una pesada, el logro puede volver a faltar.">
          {faltan.map((l) => (
            <FilaLogro key={l.id} logro={l} />
          ))}
        </Grupo>
      )}
    </div>
  )
}

/**
 * Progreso (rediseño de la v0.10.0, como Salud y Fitness del iPhone): cinco tarjetas con lo importante y una
 * lista con el detalle. Previsión del peso, calorías, entrenamiento, fuerza y logros
 */
export function Progreso() {
  const db = useDatos()
  const hoy = useHoy()
  const navegar = useNavigate()
  const [mes, setMes] = useState(false)
  const [claude, setClaude] = useState(false)
  const total = db.sesiones.length
  const vacio = total === 0 && !db.pesadas.length && !db.apuntes.length

  return (
    <div className="mx-auto max-w-lg">
      <Encabezado
        titulo="Progreso"
        accion={
          <>
            {total > 0 && (
              <button aria-label="Resumen del mes" className="boton-icono size-11" onClick={() => setMes(true)}>
                <Share className="size-6" />
              </button>
            )}
            <button aria-label="Ajustes" className="boton-icono size-11" onClick={() => navegar('/ajustes', { state: { atras: 'Progreso' } })}>
              <Settings className="size-6" />
            </button>
          </>
        }
      />

      {vacio ? (
        <div className="tarjeta mb-5 text-center text-[15px] text-zinc-500">Aquí verás hacia dónde va tu peso, lo que comes frente a lo que gastas, tus semanas y tus marcas cuando empieces a apuntar.</div>
      ) : (
        <>
          <TarjetaPrevision />
          <TarjetaCalorias hoy={hoy} />
          {total > 0 && <TarjetaEntreno hoy={hoy} />}
          {total > 0 && <TarjetaFuerza hoy={hoy} />}
          {total > 0 && <TarjetaLogros hoy={hoy} />}
          <Grupo>
            <Fila a="/progreso/semanas" icono={<Baldosa color="#16a06e" icono={CalendarDays} />} texto="Semanas" />
            {total > 0 && <Fila a="/progreso/historial" icono={<Baldosa color="#71717a" icono={History} />} texto="Historial de sesiones" valor={formatearNumero(total)} />}
            <Fila onClick={() => setClaude(true)} icono={<Baldosa color="#c2410c" icono={MessageSquareText} />} texto="Analizar con Claude" detalle="Entrenos, comida o todo junto" />
          </Grupo>
        </>
      )}

      <Hoja abierta={mes} titulo="Resumen del mes" onCerrar={() => setMes(false)} listo="Listo">
        {mes && <ContenidoMes hoy={hoy} />}
      </Hoja>
      <HojaAnalizar abierta={claude} hoy={hoy} onCerrar={() => setClaude(false)} />
    </div>
  )
}

/* ---------- Calorías ---------- */

/** Proteína media de los días apuntados enteros de las 2 últimas semanas y ayunos de la semana más reciente con ayuno */
function useComidaReciente(db: BaseDatos, hoy: string) {
  return useMemo(() => {
    const obj = objetivoComida(db, hoy)
    const dias = obj ? diasEnteros(db, sumarDias(hoy, -14), sumarDias(hoy, -1), umbralDiaEntero(obj.kcal)) : []
    const proteina = obj && dias.length ? { media: Math.round(dias.reduce((t, d) => t + d.proteinas, 0) / dias.length), objetivo: obj.proteinas } : null
    const s = semanasComida(db, hoy, 2).find((x) => x.ayunos && x.ayunos.programados > 0)
    const lunes = lunesDe(hoy)
    const ayuno = s?.ayunos ? { ...s.ayunos, cuando: s.lunes === lunes ? 'esta semana' : s.lunes === sumarDias(lunes, -7) ? 'la semana pasada' : `la semana del ${fechaCorta(s.lunes)}` } : null
    return { configurada: !!obj, proteina, ayuno }
  }, [db, hoy])
}

/** El balance de la previsión (mismas cifras que su pantalla); sin previsión, el de las 2 últimas semanas */
function useBalance(db: BaseDatos, hoy: string) {
  const p = usePrevision()
  return useMemo(() => p?.balance ?? balanceComida(db, hoy), [p, db, hoy])
}

function TarjetaCalorias({ hoy }: { hoy: string }) {
  const db = useDatos()
  const b = useBalance(db, hoy)
  const lista = useMemo(() => semanasCalorias(db, hoy, 6), [db, hoy])
  const { configurada, proteina, ayuno } = useComidaReciente(db, hoy)
  if (!configurada && !db.apuntes.length) return null
  return (
    <Tarjeta titulo="Calorías, media al día" a={lista.length || b ? '/progreso/calorias' : undefined}>
      {b ? (
        <div className="grid grid-cols-3 gap-3">
          <Dato valor={formatearNumero(b.comido)} etiqueta="comes" />
          <Dato valor={formatearNumero(b.gasto)} etiqueta="gastas" />
          <Dato valor={formatearNumero(Math.abs(b.deficit))} etiqueta={b.deficit >= 0 ? 'de déficit' : 'de superávit'} />
        </div>
      ) : (
        <p className="text-[15px] text-zinc-600 dark:text-zinc-400">
          {configurada ? 'Apunta todo lo que comes al menos 5 días en 2 semanas para ver lo que comes frente a lo que gastas.' : 'Ponte tu objetivo en Comida para ver lo que comes frente a lo que gastas.'}
        </p>
      )}
      {lista.length > 0 && (
        <div className="mt-3">
          <GraficoBalance semanas={lista} />
        </div>
      )}
      {(proteina || ayuno) && (
        <div className="mt-3 space-y-2 border-t border-zinc-200 pt-3 text-[15px] dark:border-zinc-800">
          {proteina && (
            <p className="flex justify-between gap-3">
              <span>Proteína</span>
              <span className="cifras">
                <b className="font-semibold">{formatearNumero(proteina.media)}</b> de {formatearNumero(proteina.objetivo)} g
              </span>
            </p>
          )}
          {ayuno && (
            <p className="flex justify-between gap-3">
              <span>Ayunos cumplidos {ayuno.cuando}</span>
              <span className="cifras shrink-0">
                <b className="font-semibold">{ayuno.cumplidos}</b> de {ayuno.programados}
              </span>
            </p>
          )}
        </div>
      )}
    </Tarjeta>
  )
}

/** Calorías por semana: el gráfico de 8 semanas y cada semana con su proteína y su ayuno */
export function ProgresoCalorias() {
  const db = useDatos()
  const hoy = useHoy()
  const b = useBalance(db, hoy)
  const lista = useMemo(() => semanasCalorias(db, hoy, 8), [db, hoy])
  const comida = useMemo(() => new Map(semanasComida(db, hoy, 8).map((s) => [s.lunes, s])), [db, hoy])
  const deficit = (s: SemanaCalorias) => s.base + s.entreno - s.comido
  return (
    <div className="mx-auto max-w-lg">
      <BarraNavegacion titulo="Calorías" atras="Progreso" inicio="/progreso" />
      {b && (
        <section className="tarjeta mb-4 grid grid-cols-3 gap-3">
          <Dato valor={formatearNumero(b.comido)} etiqueta="comes al día" />
          <Dato valor={formatearNumero(b.gasto)} etiqueta="gastas al día" />
          <Dato valor={formatearNumero(Math.abs(b.deficit))} etiqueta={b.deficit >= 0 ? 'de déficit' : 'de superávit'} />
        </section>
      )}
      {lista.length > 0 && (
        <section className="tarjeta mb-5">
          <GraficoBalance semanas={lista} />
        </section>
      )}
      <Grupo
        titulo="Por semana"
        pie="Medias al día de los días apuntados enteros: los días a medias no cuentan. El gasto sin entrenar sale de tus datos (o de la fórmula las dos primeras semanas) y se ajusta al peso de cada semana; los entrenos, de tus sesiones."
      >
        {lista.length ? (
          [...lista].reverse().map((s) => {
            const c = comida.get(s.lunes)
            const d = deficit(s)
            const partes = [
              `${formatearNumero(s.base + s.entreno)} de gasto`,
              c?.proteinas != null ? `${formatearNumero(c.proteinas)} g de proteína` : null,
              c?.ayunos && c.ayunos.programados ? `ayunos: ${c.ayunos.cumplidos} de ${c.ayunos.programados}` : null,
              plural(s.dias, 'día apuntado', 'días apuntados'),
            ].filter(Boolean)
            return (
              <div key={s.lunes} className="fila">
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-medium">
                    {s.enCurso ? 'Esta semana' : `Semana del ${fechaCorta(s.lunes)}`}
                  </span>
                  <span className="block text-[13px] text-zinc-500">{partes.join(', ')}</span>
                </span>
                <span className="cifras shrink-0 text-right">
                  <span className="block text-[17px] font-semibold">{formatearNumero(s.comido)} kcal</span>
                  <span className="block text-[12px] text-zinc-500">
                    {formatearNumero(Math.abs(d))} de {d >= 0 ? 'déficit' : 'superávit'}
                  </span>
                </span>
              </div>
            )
          })
        ) : (
          <p className="px-4 py-3 text-[15px] text-zinc-500">Aún no hay semanas con al menos 2 días apuntados enteros.</p>
        )}
      </Grupo>
    </div>
  )
}

/* ---------- Entrenamiento ---------- */

function TarjetaEntreno({ hoy }: { hoy: string }) {
  const db = useDatos()
  const lista = useMemo(() => semanas(db, hoy, 8), [db, hoy])
  const nRacha = useMemo(() => racha(db, hoy), [db, hoy])
  const esta = lista[0]
  const pasada = lista[1] ?? null
  const nf = { pesa: 'Pesa y cuerpo', mancuerna: 'Mancuerna y cuerpo', cuerpo: 'Fuerza' }[db.perfil?.material ?? 'pesa']
  const barras = [...lista].reverse().map((s) => ({ etiqueta: fechaCorta(s.lunes), detalle: s.lunes === esta.lunes ? 'Esta semana' : `Semana del ${fechaCorta(s.lunes)}`, valores: [s.minutos - s.minutosBici, s.minutosBici] }))
  const completas = lista.slice(1, 5)
  const kcalSemana = completas.length ? Math.round(completas.reduce((t, s) => t + s.kcal, 0) / completas.length) : esta.kcal
  const vatios = useMemo(() => {
    const desde = sumarDias(hoy, -28)
    const l = db.sesiones.filter((s) => s.tipo === 'bici' && s.fecha >= desde && (s.bici?.vatios_medios ?? 0) > 0)
    return l.length ? Math.round(l.reduce((t, s) => t + s.bici!.vatios_medios, 0) / l.length) : null
  }, [db.sesiones, hoy])
  const hechas = esta.pesas + esta.bici
  const objetivo = esta.objetivoPesas + esta.objetivoBici
  const titular = nRacha > 1 ? `${nRacha} semanas seguidas` : nRacha === 1 ? '1 semana cumplida' : `Esta semana, ${hechas} de ${plural(objetivo, 'sesión', 'sesiones')}`
  const texto =
    nRacha > 0
      ? `Cumpliendo tu plan. Esta semana, ${hechas} de ${objetivo} sesiones y ${formatearNumero(esta.minutos)} de ${formatearNumero(esta.objetivoMinutos)} minutos.`
      : pasada
        ? `La semana pasada, ${plural(pasada.pesas + pasada.bici, 'sesión', 'sesiones')} y ${formatearNumero(pasada.minutos)} minutos. Tu objetivo: ${formatearNumero(esta.objetivoMinutos)} minutos.`
        : `Tu objetivo: ${formatearNumero(esta.objetivoMinutos)} minutos a la semana.`
  return (
    <Tarjeta titulo="Entrenamiento" a="/progreso/semanas">
      <p className="text-[22px] leading-tight font-bold">{titular}</p>
      <p className="mt-1 text-[15px] text-zinc-600 dark:text-zinc-400">{texto}</p>
      <div className="mt-3">
        <GraficoBarras
          barras={barras}
          unidad="min"
          objetivo={esta.objetivoMinutos}
          series={[
            { nombre: nf, color: 'var(--serie-pesas)' },
            { nombre: 'Bici', color: 'var(--serie-bici)' },
          ]}
        />
      </div>
      <div className="mt-3 grid grid-cols-3 gap-3">
        <Dato valor={formatearNumero(esta.minutos)} etiqueta="min esta semana" />
        <Dato valor={formatearNumero(kcalSemana)} etiqueta="kcal a la semana" />
        {vatios !== null ? <Dato valor={`${vatios} W`} etiqueta="de media en bici" /> : <Dato valor={formatearNumero(db.sesiones.length)} etiqueta="sesiones en total" />}
      </div>
    </Tarjeta>
  )
}

/** Semanas de entreno y de comida, con el detalle de cada una */
export function ProgresoSemanas() {
  const db = useDatos()
  const hoy = useHoy()
  const [semanaAbierta, setSemanaAbierta] = useState<ResumenSemana | null>(null)
  const [sesionAbierta, setSesionAbierta] = useState<string | null>(null)
  const lista = useMemo(() => semanas(db, hoy, 12), [db, hoy])
  return (
    <div className="mx-auto max-w-lg">
      <BarraNavegacion titulo="Semanas" atras="Progreso" inicio="/progreso" />
      {db.sesiones.length > 0 && (
        <Grupo titulo="Entrenos">
          {lista.map((s) => (
            <button key={s.lunes} className="fila active:bg-zinc-100 dark:active:bg-zinc-800" onClick={() => setSemanaAbierta(s)}>
              <span className={`grid size-8 shrink-0 place-items-center rounded-full ${s.cumplida ? 'bg-[#34C759] text-white' : 'bg-zinc-200 text-zinc-500 dark:bg-zinc-800'}`}>
                {s.cumplida ? <Check className="size-4" strokeWidth={3} /> : <span className="text-[13px] font-semibold">{s.pesas + s.bici}</span>}
              </span>
              <span className="min-w-0 flex-1 text-left">
                <span className="block text-[15px] font-medium">Semana del {fechaCorta(s.lunes)}</span>
                <span className="block truncate text-[13px] text-zinc-500">{fraseSemana(s).replace(/^[^:]+: /, '')}</span>
              </span>
            </button>
          ))}
        </Grupo>
      )}
      <ComidaSemanas hoy={hoy} />
      <HojaSemana semana={semanaAbierta} onCerrar={() => setSemanaAbierta(null)} onSesion={(id) => {
        setSemanaAbierta(null)
        setSesionAbierta(id)
      }} />
      <HojaSesion id={sesionAbierta} onCerrar={() => setSesionAbierta(null)} />
    </div>
  )
}

function HojaSemana({ semana, onCerrar, onSesion }: { semana: ResumenSemana | null; onCerrar: () => void; onSesion: (id: string) => void }) {
  const db = useDatos()
  return (
    <Hoja abierta={!!semana} titulo={semana ? `Semana del ${fechaCorta(semana.lunes)}` : ''} onCerrar={onCerrar} listo="Listo">
      {semana && (
        <div className="space-y-4">
          <p className="text-[15px]">{fraseSemana(semana)}.</p>
          <div className="tarjeta grid grid-cols-3 gap-3 bg-zinc-100 dark:bg-zinc-800">
            <Dato valor={`${semana.pesas} de ${semana.objetivoPesas}`} etiqueta={nombreFuerza(db.perfil)} />
            <Dato valor={`${semana.bici} de ${semana.objetivoBici}`} etiqueta="bici" />
            <Dato valor={formatearNumero(semana.minutos)} etiqueta="minutos" />
            <Dato valor={formatearNumero(semana.kcal)} etiqueta="kcal" />
            <Dato valor={formatearNumero(semana.kgMovidos)} etiqueta="kg movidos" />
            <Dato valor={semana.pesoMedio !== null ? formatearKg(semana.pesoMedio) : '—'} etiqueta="peso medio" />
          </div>
          <div className="lista divide-y divide-zinc-200/80 bg-zinc-100 dark:divide-zinc-700 dark:bg-zinc-800">
            {semana.sesiones.length ? semana.sesiones.map((s) => <FilaSesion key={s.id} s={s} onClick={() => onSesion(s.id)} />) : <p className="px-4 py-3 text-[15px] text-zinc-500">Sin sesiones</p>}
          </div>
        </div>
      )}
    </Hoja>
  )
}

/** Comida y ayuno por semanas (v0.9.0): medias de los días apuntados enteros y ayunos cumplidos */
function ComidaSemanas({ hoy }: { hoy: string }) {
  const db = useDatos()
  const lista = useMemo(() => semanasComida(db, hoy, 4), [db, hoy])
  if (!lista.length) return null
  return (
    <Grupo titulo="Comida y ayuno" pie="Medias de los días apuntados enteros: los días a medias no cuentan.">
      {lista.map((s) => {
        const partes = [
          s.proteinas !== null ? `${formatearNumero(s.proteinas)}${s.objetivoProteinas ? ` de ${formatearNumero(s.objetivoProteinas)}` : ''} g de proteína` : null,
          s.dias ? `${s.dias} ${s.dias === 1 ? 'día apuntado' : 'días apuntados'}` : 'sin días apuntados enteros',
          s.ayunos && s.ayunos.programados ? `ayunos: ${s.ayunos.cumplidos} de ${s.ayunos.programados}` : null,
        ].filter(Boolean)
        return (
          <div key={s.lunes} className="fila">
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-medium">Semana del {fechaCorta(s.lunes)}</span>
              <span className="block text-[13px] text-zinc-500">{partes.join(', ')}</span>
            </span>
            {s.kcal !== null && (
              <span className="cifras shrink-0 text-right">
                <span className="block text-[17px] font-semibold">{formatearNumero(s.kcal)} kcal</span>
                {s.objetivoKcal !== null && <span className="block text-[12px] text-zinc-500">de {formatearNumero(s.objetivoKcal)}</span>}
              </span>
            )}
          </div>
        )
      })}
    </Grupo>
  )
}

/** Todas las sesiones, de la más reciente a la más antigua */
export function ProgresoHistorial() {
  const db = useDatos()
  const [abierta, setAbierta] = useState<string | null>(null)
  const lista = useMemo(() => [...db.sesiones].sort((a, b) => b.inicio.localeCompare(a.inicio)), [db.sesiones])
  return (
    <div className="mx-auto max-w-lg">
      <BarraNavegacion titulo="Historial" atras="Progreso" inicio="/progreso" />
      {lista.length ? (
        <Grupo titulo={plural(lista.length, 'sesión', 'sesiones')}>
          {lista.map((s) => (
            <FilaSesion key={s.id} s={s} onClick={() => setAbierta(s.id)} />
          ))}
        </Grupo>
      ) : (
        <div className="tarjeta text-center text-[15px] text-zinc-500">Aún no hay sesiones.</div>
      )}
      <HojaSesion id={abierta} onCerrar={() => setAbierta(null)} />
    </div>
  )
}

/* ---------- Fuerza ---------- */

const valorMarca = (m: Pick<Marca, 'valor' | 'kg' | 'segundos'>) => `${m.segundos ? `${m.valor} s` : m.valor}${m.kg ? ` × ${formatearPesa(m.kg)} kg` : ''}`

function ChipNueva() {
  return <span className="shrink-0 rounded-md bg-[#e7f6ef] px-1.5 py-px text-[12px] font-semibold text-[#0f7a52] dark:bg-[#123d2c] dark:text-[#4fd1a0]">nueva</span>
}

function TarjetaFuerza({ hoy }: { hoy: string }) {
  const db = useDatos()
  const marcas = useMemo(() => mejoresMarcas(db.sesiones, hoy), [db.sesiones, hoy])
  if (!marcas.length) return null
  const nuevas = marcas.filter((m) => m.nueva).length
  return (
    <Tarjeta titulo="Fuerza" a="/progreso/marcas">
      <p className="text-[22px] leading-tight font-bold">{nuevas ? `${plural(nuevas, 'marca nueva', 'marcas nuevas')} en 4 semanas` : 'Tus mejores marcas'}</p>
      <div className="mt-2 divide-y divide-zinc-100 dark:divide-zinc-800">
        {marcas.slice(0, 3).map((m) => (
          <p key={`${m.ejercicio}${m.variante}${m.kg}`} className="flex items-center gap-2.5 py-2.5 text-[15px]">
            <span className="min-w-0 flex-1 truncate">{nombreConVariante(ejercicio(m.ejercicio), m.variante)}</span>
            {m.nueva && <ChipNueva />}
            <span className="cifras shrink-0 font-semibold">{valorMarca(m)}</span>
          </p>
        ))}
      </div>
      <p className="mt-1 text-[13px] text-zinc-500">Todas las marcas, la evolución de cada ejercicio y las pruebas de nivel, dentro.</p>
    </Tarjeta>
  )
}

/** Mejores marcas de fuerza y de bici y pruebas de nivel; cada ejercicio lleva a su evolución */
export function ProgresoMarcas() {
  const db = useDatos()
  const hoy = useHoy()
  const [abierta, setAbierta] = useState<string | null>(null)
  const marcas = useMemo(() => mejoresMarcas(db.sesiones, hoy), [db.sesiones, hoy])
  const bici = db.sesiones.filter((s) => s.tipo === 'bici' && s.bici)
  const masVatios = bici.reduce<Sesion | null>((m, s) => (!m || (s.bici?.vatios_medios ?? 0) > (m.bici?.vatios_medios ?? 0) ? s : m), null)
  const masLarga = bici.reduce<Sesion | null>((m, s) => (!m || s.duracion_s > m.duracion_s ? s : m), null)
  const pruebas = db.sesiones.filter((s) => esPrueba(s.plantilla)).sort((a, b) => b.inicio.localeCompare(a.inicio))
  const avance = useMemo(() => comparativaPruebas(db.sesiones), [db.sesiones])
  return (
    <div className="mx-auto max-w-lg">
      <BarraNavegacion titulo="Marcas" atras="Progreso" inicio="/progreso" />
      {marcas.length > 0 && (
        <Grupo titulo="Fuerza" pie="La mejor serie de cada ejercicio, variante y peso. «Nueva» si la has mejorado en las 4 últimas semanas. Toca un ejercicio para ver su evolución.">
          {marcas.map((m) => (
            <Fila
              key={`${m.ejercicio}${m.variante}${m.kg}`}
              a={`/progreso/ejercicio/${m.ejercicio}`}
              icono={m.kg ? <IconoPesa className="size-5 shrink-0 text-[var(--serie-pesas)]" /> : <BicepsFlexed className="size-5 shrink-0 text-[var(--serie-pesas)]" />}
              texto={nombreConVariante(ejercicio(m.ejercicio), m.variante)}
              detalle={
                <span className="flex items-center gap-2">
                  {fechaCorta(m.fecha)}
                  {m.nueva && <ChipNueva />}
                </span>
              }
              valor={<span className="cifras font-semibold text-zinc-900 dark:text-zinc-100">{valorMarca(m)}</span>}
            />
          ))}
        </Grupo>
      )}
      {masVatios?.bici && masLarga && (
        <Grupo titulo="Bici">
          <div className="fila">
            <Bike className="size-5 shrink-0 text-[var(--serie-bici)]" />
            <span className="flex-1 text-[15px]">Más vatios medios</span>
            <span className="cifras text-[17px] font-semibold">{masVatios.bici.vatios_medios} W</span>
          </div>
          <div className="fila">
            <Bike className="size-5 shrink-0 text-[var(--serie-bici)]" />
            <span className="flex-1 text-[15px]">La más larga</span>
            <span className="cifras text-[17px] font-semibold">{formatearDuracion(masLarga.duracion_s)}</span>
          </div>
        </Grupo>
      )}
      {pruebas.length > 0 && (
        <Grupo titulo="Pruebas de nivel" pie="Repite la prueba al acabar cada programa para ver lo que has avanzado.">
          {avance.length > 0 && (
            <div className="px-4 py-3">
              <p className="mb-1 text-[13px] text-zinc-500">De la primera prueba a la última</p>
              {avance.map((a) => (
                <p key={a.ejercicio} className="flex justify-between text-[15px]">
                  <span>{ejercicio(a.ejercicio).nombre}</span>
                  <span className={`cifras font-semibold ${a.ultima > a.primera ? 'text-[#248a3d] dark:text-[#30d158]' : ''}`}>
                    {textoValor(a.primera, a.segundos)} a {textoValor(a.ultima, a.segundos)}
                  </span>
                </p>
              ))}
            </div>
          )}
          {pruebas.map((p) => (
            <button key={p.id} className="fila active:bg-zinc-100 dark:active:bg-zinc-800" onClick={() => setAbierta(p.id)}>
              <span className="w-16 shrink-0 text-left text-[15px] text-zinc-500">{fechaCorta(p.fecha)}</span>
              <span className="min-w-0 flex-1 truncate text-left text-[15px]">{p.series.map((x) => `${x.reps ?? `${x.segundos} s`}`).join(', ')}</span>
            </button>
          ))}
        </Grupo>
      )}
      {!marcas.length && !masVatios && !pruebas.length && <div className="tarjeta text-center text-[15px] text-zinc-500">Tus marcas aparecerán aquí cuando hagas la primera sesión.</div>}
      <HojaSesion id={abierta} onCerrar={() => setAbierta(null)} />
    </div>
  )
}

/* ---------- Logros ---------- */

function TarjetaLogros({ hoy }: { hoy: string }) {
  const db = useDatos()
  const logros = useMemo(() => calcularLogros(db, hoy), [db, hoy])
  const hechos = logros.filter((l) => l.fecha).sort((a, b) => b.fecha!.localeCompare(a.fecha!))
  const vista = hechos.length ? hechos.slice(0, 3) : logros.slice(0, 3)
  return (
    <Tarjeta titulo="Logros" a="/progreso/logros" extra={<span className="text-[15px]">{`${hechos.length} de ${logros.length}`}</span>}>
      <div className="grid grid-cols-3 gap-2 pt-1 pb-1 text-center">
        {vista.map((l) => (
          <div key={l.id} className="min-w-0">
            <span className={`mx-auto mb-1.5 grid size-[52px] place-items-center rounded-full ${l.fecha ? 'bg-gradient-to-br from-[#fbbf24] to-[#f59e0b] text-white' : 'bg-zinc-200 text-zinc-400 dark:bg-zinc-800 dark:text-zinc-500'}`}>
              {l.fecha ? <Trophy className="size-6" strokeWidth={2} /> : <Lock className="size-5" strokeWidth={2} />}
            </span>
            <span className={`line-clamp-2 text-[13px] leading-tight ${l.fecha ? 'text-zinc-700 dark:text-zinc-300' : 'text-zinc-500'}`}>{l.titulo}</span>
          </div>
        ))}
      </div>
    </Tarjeta>
  )
}

/* ---------- Analizar con Claude ---------- */

type QueAnalizar = 'entreno' | 'comida' | 'todo'

/** Una sola hoja para Claude (v0.10.0): los entrenos, la comida (2 o 4 semanas) o todo junto con la previsión */
function HojaAnalizar({ abierta, hoy, onCerrar }: { abierta: boolean; hoy: string; onCerrar: () => void }) {
  const db = useDatos()
  const conComida = db.apuntes.length > 0
  const [que, setQue] = useState<QueAnalizar | null>(null)
  const [nSemanas, setNSemanas] = useState<2 | 4>(2)
  const [conPeso, setConPeso] = useState(true)
  const elegido: QueAnalizar = que ?? (conComida && db.sesiones.length ? 'todo' : conComida ? 'comida' : 'entreno')
  const texto = useMemo(() => {
    if (!abierta) return ''
    if (elegido === 'entreno') return textoAnalisis(db, hoy, conPeso)
    if (elegido === 'comida') return textoAlimentacion(db, nSemanas, hoy, conPeso)
    return textoTodo(db, hoy, conPeso)
  }, [abierta, elegido, db, hoy, conPeso, nSemanas])
  return (
    <HojaClaude
      abierta={abierta}
      titulo="Analizar con Claude"
      texto={texto}
      nota="Este es el texto que se envía. No lleva tu nombre, edad, altura ni sexo; el peso, solo si lo dejas activado."
      opciones={
        <>
          <div className="p-3">
            <Segmentado
              etiqueta="Qué analizar"
              valor={elegido}
              onCambio={setQue}
              opciones={[
                ['entreno', 'Entrenos'],
                ['comida', 'Comida'],
                ['todo', 'Todo'],
              ]}
            />
          </div>
          {elegido === 'comida' && (
            <div className="px-3 pb-3">
              <Segmentado
                etiqueta="Semanas"
                valor={String(nSemanas) as '2' | '4'}
                onCambio={(v) => setNSemanas(v === '4' ? 4 : 2)}
                opciones={[
                  ['2', '2 semanas'],
                  ['4', '4 semanas'],
                ]}
              />
            </div>
          )}
          <FilaInterruptor texto="Incluir el peso" activo={conPeso} onCambio={setConPeso} />
        </>
      }
      tituloCompartir="Mi progreso en PuchiGym"
      evento={`Analizar con Claude: ${elegido}`}
      onCerrar={onCerrar}
    />
  )
}

/** Resumen del mes en curso o del anterior, con imagen para compartir (en una hoja desde la v0.10.0) */
function ContenidoMes({ hoy }: { hoy: string }) {
  const db = useDatos()
  const { avisar } = useInterfaz()
  const [cual, setCual] = useState<'este' | 'pasado'>(() => (Number(hoy.slice(8, 10)) <= 5 ? 'pasado' : 'este'))
  const [conPeso, setConPeso] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const mes = (cual === 'este' ? hoy : sumarMeses(hoy, -1)).slice(0, 7)
  const r = useMemo(() => resumenMes(db, mes, hoy), [db, mes, hoy])
  const nf = nombreFuerza(db.perfil)
  // La imagen se prepara antes del toque: Safari solo abre la hoja de compartir justo después de tocar, y
  // generarla en el toque podía hacer que acabara en una descarga (v0.5.1)
  const [lista, setLista] = useState<{ r: typeof r; conPeso: boolean; blob: Blob } | null>(null)
  // Un segundo después de entrar, para que la pantalla aparezca sin esperar al dibujo (v0.7.1)
  useEffect(() => {
    let vigente = true
    const t = window.setTimeout(() => {
      imagenResumenMes(r, { conPeso, nombreFuerza: nf }).then(
        (blob) => vigente && setLista({ r, conPeso, blob }),
        () => undefined,
      )
    }, 1000)
    return () => {
      vigente = false
      window.clearTimeout(t)
    }
  }, [r, conPeso, nf])
  const compartir = async () => {
    setOcupado(true)
    try {
      const blob = lista?.r === r && lista.conPeso === conPeso ? lista.blob : await imagenResumenMes(r, { conPeso, nombreFuerza: nf })
      const res = await compartirArchivo(blob, `PuchiGym ${mes}.png`, `Resumen de ${r.nombre}`)
      registrar('info', `Resumen del mes: ${res}`, { sesiones: r.sesiones })
    } catch (e) {
      registrar('error', 'No se ha podido crear la imagen del mes', String(e))
      avisar('No se ha podido crear la imagen')
    } finally {
      setOcupado(false)
    }
  }
  return (
    <div className="space-y-4">
      <Segmentado
        etiqueta="Mes"
        valor={cual}
        onCambio={setCual}
        opciones={[
          ['este', 'Este mes'],
          ['pasado', 'Mes pasado'],
        ]}
      />
      <div className="tarjeta space-y-3 bg-zinc-100 dark:bg-zinc-800">
      <p className="text-[15px] font-semibold">{r.nombre.charAt(0).toUpperCase() + r.nombre.slice(1)}</p>
      <div className="grid grid-cols-2 gap-x-3 gap-y-2">
        {cifrasImagen(r, nf).map((c) => (
          <div key={c.texto}>
            <p className="cifras text-[20px] font-semibold">{c.valor}</p>
            <p className="text-[13px] text-zinc-500">{c.texto}</p>
          </div>
        ))}
      </div>
      {r.mejoras.length > 0 && (
        <div className="text-[15px]">
          <p className="text-[13px] text-zinc-500">Mejoras del mes</p>
          {r.mejoras.slice(0, 3).map((m) => (
            <p key={m.ejercicio}>
              {ejercicio(m.ejercicio).nombre}: de {textoValor(m.antes, m.segundos)} a {textoValor(m.ahora, m.segundos)}
            </p>
          ))}
        </div>
      )}
      {r.pesoInicio !== null && r.pesoFin !== null && (
        <p className="text-[15px]">
          Peso medio: {formatearKg(r.pesoInicio)} a {formatearKg(r.pesoFin)}, {formatearCambioKg(r.pesoFin - r.pesoInicio)}
        </p>
      )}
      </div>
      <div className="lista bg-zinc-100 dark:bg-zinc-800">
        <FilaInterruptor texto="Incluir el peso en la imagen" activo={conPeso} onCambio={setConPeso} />
      </div>
      <button className="boton-secundario flex h-11 w-full items-center justify-center gap-2 rounded-xl" disabled={ocupado || r.sesiones === 0} onClick={() => void compartir()}>
        <Share className="size-5" /> Compartir imagen
      </button>
    </div>
  )
}

/** Pesa rusa o mancuerna si la sesión la usó; si no, el brazo */
function IconoSesion({ s }: { s: Sesion }) {
  const p = plantilla(s.plantilla)
  const grupos = new Set(s.series.map((x) => (existeEjercicio(x.ejercicio) ? ejercicio(x.ejercicio).grupo : 'cuerpo')))
  const I = iconoFuerza(grupos.has('pesa') ? 'pesa' : grupos.has('mancuerna') ? 'mancuerna' : p ? materialDePlantilla(p) : 'pesa')
  return <I className="size-5" />
}

function FilaSesion({ s, onClick }: { s: Sesion; onClick: () => void }) {
  return (
    <button className="fila active:bg-zinc-100 dark:active:bg-zinc-800" onClick={onClick}>
      <span className={`grid size-9 shrink-0 place-items-center rounded-[10px] text-white ${s.tipo === 'bici' ? 'bg-[var(--serie-bici)]' : 'bg-[var(--serie-pesas)]'}`}>
        {s.tipo === 'bici' ? <Bike className="size-5" /> : <IconoSesion s={s} />}
      </span>
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-[15px] font-medium">{s.titulo}</span>
        <span className="block text-[13px] text-zinc-500">
          {diaLargo(s.fecha)}. {formatearDuracion(s.duracion_s)}
          {s.prueba ? '. Datos de prueba' : ''}
        </span>
      </span>
      <span className="cifras flex items-center gap-1 text-[15px] text-zinc-500">
        <Flame className="size-4" />
        {formatearNumero(s.kcal)}
      </span>
    </button>
  )
}

/** Tiempo, vatios y calorías de una bici guardada, con Deshacer (v0.13.0) */
function EditarBici({ s, onTerminar }: { s: Sesion; onTerminar: () => void }) {
  const { avisar } = useInterfaz()
  const b = s.bici!
  const [minutos, setMinutos] = useState(b.minutos)
  const [vatios, setVatios] = useState(b.vatios_medios)
  // Las de la bici se proponen tal cual: al guardar, pasan a contar
  const [kcalTexto, setKcalTexto] = useState(b.kcal_bici !== null ? String(b.kcal_bici).replace('.', ',') : '')
  const [enCurso, setEnCurso] = useState(false)
  const segundos = minutos === b.minutos ? s.duracion_s : minutos * 60
  const guardar = async () => {
    const kcal = leerNumero(kcalTexto)
    if (kcalTexto.trim() && kcal === null) return avisar('Escribe las calorías solo con números')
    setEnCurso(true)
    const { error, deshacer } = await intentarDeshacible((d) => editarBici(d, s.id, { minutos, vatios, kcal }), 'Bici cambiada')
    setEnCurso(false)
    if (error) return avisar(error)
    registrar('info', 'Bici cambiada', { tiempo: minutos !== b.minutos, vatios: vatios !== b.vatios_medios, kcal_propias: kcal !== null })
    onTerminar()
    avisar('Bici cambiada', { texto: 'Deshacer', fn: () => void deshacer() })
  }
  return (
    <div className="space-y-3">
      <div className="lista bg-zinc-100 px-4 py-3 dark:bg-zinc-800">
        <Contador valor={minutos} onCambio={setMinutos} min={BICI_MINUTOS.min} max={BICI_MINUTOS.max} paso={5} etiqueta="minutos" unidad="min" escribible />
      </div>
      <div className="lista bg-zinc-100 dark:bg-zinc-800">
        <div className="px-4 py-3">
          <Contador valor={vatios} onCambio={setVatios} min={BICI_VATIOS.min} max={BICI_VATIOS.max} paso={5} etiqueta="vatios medios" unidad="W" escribible />
        </div>
        <FilaCalorias valor={kcalTexto} onCambio={setKcalTexto} estimadas={kcalBici(vatios, segundos)} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button className="h-11 rounded-xl bg-zinc-100 text-[17px] dark:bg-zinc-800" onClick={onTerminar}>
          Cancelar
        </button>
        <button className="boton-primario h-11 rounded-xl text-[17px] font-semibold disabled:opacity-60" disabled={enCurso} onClick={() => void guardar()}>
          Guardar cambios
        </button>
      </div>
    </div>
  )
}

function HojaSesion({ id, onCerrar: cerrarHoja }: { id: string | null; onCerrar: () => void }) {
  const db = useDatos()
  const { avisar, confirmar } = useInterfaz()
  const s = id ? db.sesiones.find((x) => x.id === id) : undefined
  // Cambiar el tiempo, los vatios o las calorías de una bici ya guardada (v0.13.0)
  const [editando, setEditando] = useState(false)
  const onCerrar = () => {
    setEditando(false)
    cerrarHoja()
  }
  const borrar = async () => {
    if (!s) return
    const ok = await confirmar({ titulo: 'Borrar la sesión', texto: 'Deja de contar en la semana, las calorías y el programa.', aceptar: 'Borrar', peligro: true })
    if (!ok) return
    const { error, deshacer } = await intentarDeshacible((d) => borrarSesion(d, s.id), 'Sesión borrada')
    if (error) return avisar(error)
    onCerrar()
    avisar('Sesión borrada', { texto: 'Deshacer', fn: () => void deshacer() })
  }
  // Marcar como completa (v0.14.0): si la app se quedó colgada o se terminó antes, lo que faltaba con su objetivo
  const completable = s && db.perfil ? sePuedeCompletar(s, pasosDeSesion(s, db.perfil), pesoDelDia(db.pesadas, s.fecha)) : null
  const completar = async () => {
    if (!s || !completable) return
    const c = completable.sesion
    const series = completable.anadidas ? `Se apuntan ${plural(completable.anadidas, 'serie', 'series')} que faltan con su objetivo` : 'Se apunta el tiempo de la sesión entera'
    const ok = await confirmar({
      titulo: 'Marcar como completa',
      texto: `${series}: ${formatearDuracion(c.duracion_s)} y ${formatearNumero(c.kcal)} kcal estimadas. Lo apuntado así no cuenta para subir de variante ni como marca.`,
      aceptar: 'Marcar como completa',
    })
    if (!ok) return
    const { error, deshacer } = await intentarDeshacible((d) => marcarCompleta(d, s.id), 'Sesión marcada como completa')
    if (error) return avisar(error)
    registrar('info', 'Sesión marcada como completa', { plantilla: s.plantilla, anadidas: completable.anadidas })
    avisar('Sesión completa', { texto: 'Deshacer', fn: () => void deshacer() })
  }
  const esfuerzo = async (e: Esfuerzo) => {
    if (!s) return
    const error = await intentar((d) => cambiarEsfuerzo(d, s.id, s.esfuerzo === e ? null : e), 'Esfuerzo cambiado')
    if (error) avisar(error)
  }
  return (
    <Hoja abierta={!!s} titulo={s?.titulo ?? ''} onCerrar={onCerrar} listo="Listo">
      {s && (
        <div className="space-y-4">
          <p className="text-[15px] text-zinc-500">
            {diaLargo(s.fecha, true)}, a las {hora(s.inicio)}. {formatearDuracion(s.duracion_s)}
            {s.incompleta ? '. Terminada antes' : ''}
          </p>
          <div className="tarjeta grid grid-cols-3 gap-3 bg-zinc-100 dark:bg-zinc-800">
            <Dato valor={formatearNumero(s.kcal)} etiqueta={kcalApuntadas(s) ? 'kcal apuntadas' : 'kcal estimadas'} />
            {s.bici ? (
              <>
                <Dato valor={`${s.bici.vatios_medios} W`} etiqueta="vatios medios" />
                {kcalApuntadas(s) ? (
                  <Dato valor={formatearNumero(kcalBici(s.bici.vatios_medios, s.duracion_s))} etiqueta="con los vatios" />
                ) : s.bici.kcal_bici !== null ? (
                  <Dato valor={formatearNumero(s.bici.kcal_bici)} etiqueta="kcal de la bici" />
                ) : (
                  <Dato valor={`${s.bici.minutos} min`} etiqueta="tiempo" />
                )}
              </>
            ) : (
              <>
                <Dato valor={formatearNumero(Math.round(kgMovidos(s)))} etiqueta="kg movidos" />
                <Dato valor={s.series.length} etiqueta={s.series.length === 1 ? 'serie' : 'series'} />
              </>
            )}
          </div>
          {completable && (
            <button className="h-11 w-full rounded-xl bg-zinc-100 text-[17px] text-marca-600 dark:bg-zinc-800 dark:text-marca-400" onClick={() => void completar()}>
              Marcar como completa
            </button>
          )}
          {s.bici &&
            (editando ? (
              <EditarBici s={s} onTerminar={() => setEditando(false)} />
            ) : (
              <button className="h-11 w-full rounded-xl bg-zinc-100 text-[17px] text-marca-600 dark:bg-zinc-800 dark:text-marca-400" onClick={() => setEditando(true)}>
                Cambiar tiempo, vatios o calorías
              </button>
            ))}
          <div>
            <p className="mb-1.5 px-1 text-[13px] font-medium text-zinc-500 uppercase">Cómo fue</p>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(ESFUERZO) as Esfuerzo[]).map((e) => (
                <button key={e} aria-pressed={s.esfuerzo === e} onClick={() => void esfuerzo(e)} className={`h-11 rounded-xl text-[15px] font-semibold ${s.esfuerzo === e ? 'bg-marca-600 text-white dark:bg-marca-500' : 'bg-zinc-100 dark:bg-zinc-800'}`}>
                  {ESFUERZO[e]}
                </button>
              ))}
            </div>
          </div>
          {s.series.length > 0 && (
            <div className="lista divide-y divide-zinc-200/80 bg-zinc-100 dark:divide-zinc-700 dark:bg-zinc-800">
              {s.series.map((x, i) => {
                const e = existeEjercicio(x.ejercicio) ? ejercicio(x.ejercicio) : null
                const corta = x.reps !== null ? x.reps < x.objetivo : x.segundos !== null && x.segundos < x.objetivo
                return (
                  <div key={i} className="fila">
                    <span className="min-w-0 flex-1 truncate text-[15px]">{e ? nombreConVariante(e, x.variante) : x.ejercicio}</span>
                    {x.a_mano && <span className="shrink-0 text-[13px] text-zinc-500">apuntada después</span>}
                    <span className={`cifras text-[15px] ${corta ? 'text-[#FF9500]' : ''} ${x.a_mano ? 'text-zinc-500' : ''}`}>
                      {x.reps !== null ? `${x.reps}` : `${x.segundos} s`}
                      {x.objetivo && !esPrueba(s.plantilla) ? ` de ${x.objetivo}` : ''}
                      {x.kg ? `, ${formatearPesa(x.kg)} kg` : ''}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
          <button className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-zinc-100 text-[17px] text-[#FF3B30] dark:bg-zinc-800 dark:text-[#FF453A]" onClick={() => void borrar()}>
            <Trash2 className="size-5" /> Borrar sesión
          </button>
        </div>
      )}
    </Hoja>
  )
}
