/**
 * Ayuno intermitente (v0.8.0): estado en curso con su anillo, semana, racha, historial y correcciones.
 * El ayuno sale de lo apuntado en Comida; las marcas a mano lo empiezan, lo terminan o corrigen sus horas.
 */
import { CalendarPlus, Check, Flame, Play, Square, Timer } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Dias, Fila, Grupo } from '../componentes/comunes'
import { FilaInterruptor, Hoja, useInterfaz } from '../componentes/Interfaz'
import { useAhora } from '../componentes/useAhora'
import { useHoy } from '../componentes/useHoy'
import { intentar, intentarDeshacible, useDatos } from '../datos/ProveedorDatos'
import { corregirAyuno, guardarAyuno, marcarAyuno, quitarMarcasAyuno } from '../datos/operaciones'
import {
  AYUNO_INICIAL,
  calcularAyunos,
  diaDe,
  estadoAyuno,
  HORA_MS,
  horaDe,
  horasObjetivo,
  icsFinAyuno,
  MIN_ENTRE_COMIDAS,
  nombreProtocolo,
  PROTOCOLOS,
  rachaAyuno,
  semanaAyuno,
  textoDuracion,
  ventanaDe,
  type AyunoHecho,
  type EstadoAyuno,
} from '../lib/ayuno'
import { compartirArchivo } from '../lib/compartir'
import { diaLargo, diaSemana, INICIALES, lunesDe, sumarDias } from '../lib/fechas'
import { plural } from '../lib/formato'
import { registrar } from '../lib/registro'
import type { AjustesAyuno, BaseDatos } from '../lib/tipos'

const NOTA_SALUD = 'El ayuno no es para todo el mundo. Consulta antes con un profesional si tomas medicación para la diabetes o la tensión, en el embarazo o si has tenido problemas con la comida.'

export function VistaAyuno() {
  const db = useDatos()
  if (!db.ayuno.activo && estadoAyuno(db, Date.now()).tipo === 'apagado') return <Presentacion />
  return <Seguimiento db={db} />
}

function Presentacion() {
  return (
    <>
      <section className="tarjeta mb-4 space-y-2">
        <p className="flex items-center gap-2 text-[17px] font-semibold">
          <Timer className="size-5 text-marca-700 dark:text-marca-500" /> Ayuno intermitente
        </p>
        <p className="text-[15px] text-zinc-600 dark:text-zinc-400">
          Comes dentro de una ventana de horas y el resto del día ayunas. La app lo cuenta sola con lo que apuntas en el registro: la última comida empieza el ayuno y la primera del día siguiente lo termina. El agua, el café solo, el té y las infusiones no lo rompen.
        </p>
        <p className="text-[15px] text-zinc-600 dark:text-zinc-400">Para empezar, 14:10 las dos primeras semanas (14 horas de ayuno y 10 para comer) y después 16:8.</p>
      </section>
      <FormAyuno />
    </>
  )
}

/* ---------- Seguimiento ---------- */

function Seguimiento({ db }: { db: BaseDatos }) {
  const ahora = useAhora(30_000, db)
  const hoy = useHoy()
  const navegar = useNavigate()
  const [corregir, setCorregir] = useState<AyunoHecho | 'curso' | 'empezar' | null>(null)
  const { hechos } = useMemo(() => calcularAyunos(db, ahora), [db, ahora])
  const estado = estadoAyuno(db, ahora)
  const semana = semanaAyuno(db, hechos, lunesDe(hoy))
  const racha = rachaAyuno(db, hechos, hoy)
  const a = db.ayuno
  const horas = horasObjetivo(a, hoy)
  const ventana = ventanaDe(a, hoy)
  const ultimos = hechos.slice(-14).reverse()

  return (
    <>
      <Estado db={db} estado={estado} ahora={ahora} onCorregir={() => setCorregir('curso')} onEmpezarAntes={() => setCorregir('empezar')} />

      <section className="tarjeta mb-4">
        <div className="mb-3 flex items-baseline justify-between">
          <p className="text-[17px] font-semibold">Esta semana</p>
          {racha > 0 && (
            <p className="flex items-center gap-1 text-[15px] text-zinc-600 dark:text-zinc-400">
              <Flame className="size-4 text-[#FF9500]" /> {plural(racha, 'día seguido', 'días seguidos')}
            </p>
          )}
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {semana.map((d, i) => {
            const futuro = d.fecha > hoy
            return (
              <div key={d.fecha} className="flex flex-col items-center gap-1">
                <span className={`text-[12px] font-semibold ${d.fecha === hoy ? 'text-marca-700 dark:text-marca-500' : 'text-zinc-500'}`}>{INICIALES[i]}</span>
                <span
                  className={`grid size-9 place-items-center rounded-full text-[12px] font-semibold ${
                    d.cumplido
                      ? 'bg-marca-600 text-white dark:bg-marca-500'
                      : d.horas !== null
                        ? 'ring-2 ring-marca-600 ring-inset dark:ring-marca-500'
                        : !d.programado
                          ? 'text-zinc-400'
                          : futuro
                            ? 'bg-zinc-100 dark:bg-zinc-800/60'
                            : 'bg-zinc-200/80 dark:bg-zinc-800'
                  }`}
                  aria-label={`${diaSemana(d.fecha)}: ${d.cumplido ? 'cumplido' : d.horas !== null ? `${Math.floor(d.horas)} horas` : d.programado ? 'sin ayuno' : 'no toca'}`}
                >
                  {d.cumplido ? <Check className="size-4" strokeWidth={3} /> : d.horas !== null ? Math.floor(d.horas) : !d.programado ? '–' : ''}
                </span>
              </div>
            )
          })}
        </div>
      </section>

      {ultimos.length > 0 && (
        <Grupo titulo="Últimos ayunos" pie="Toca uno para corregir las horas si no apuntaste la comida a su hora.">
          {ultimos.map((h) => (
            <button key={h.inicio} className="fila active:bg-zinc-100 dark:active:bg-zinc-800" onClick={() => setCorregir(h)}>
              <span className="min-w-0 flex-1">
                <span className="block text-[17px]">{diaSemana(h.fecha).replace(/^./, (c) => c.toUpperCase())}</span>
                <span className="block text-[13px] text-zinc-500">
                  {horaDe(h.inicio)} a {horaDe(h.fin)}
                  {h.inicioMano || h.finMano ? ', a mano' : ''}
                  {!h.programado ? ', día libre' : ''}
                </span>
              </span>
              <span className={`cifras text-[17px] ${h.cumplido ? 'text-zinc-900 dark:text-zinc-100' : 'text-zinc-500'}`}>{textoDuracion(h.fin - h.inicio)}</span>
              {h.cumplido ? <Check className="size-5 text-marca-700 dark:text-marca-500" strokeWidth={2.5} /> : <span className="size-5" />}
            </button>
          ))}
        </Grupo>
      )}

      <Grupo pie={NOTA_SALUD}>
        <Fila
          onClick={() => navegar('/ajustes/ayuno', { state: { atras: 'Ayuno' } })}
          texto="Protocolo"
          detalle={`Comes de ${horaDe(ventana.desde)} a ${horaDe(ventana.hasta)}${a.cambio && hoy < a.cambio.desde ? `. Desde el ${diaLargo(a.cambio.desde)}, ${nombreProtocolo(a.cambio.horas)}` : ''}`}
          valor={a.activo ? nombreProtocolo(horas) : 'Apagado'}
        />
      </Grupo>

      <HojaCorregir db={db} que={corregir} ahora={ahora} onCerrar={() => setCorregir(null)} />
    </>
  )
}

function Estado({ db, estado: e, ahora, onCorregir, onEmpezarAntes }: { db: BaseDatos; estado: EstadoAyuno; ahora: number; onCorregir: () => void; onEmpezarAntes: () => void }) {
  const { avisar, confirmar } = useInterfaz()
  const marcar = async (tipo: 'inicio' | 'fin', texto: string) => {
    const momento = new Date(Date.now()).toISOString()
    const { error, deshacer } = await intentarDeshacible((d) => marcarAyuno(d, tipo, momento), tipo === 'inicio' ? 'Ayuno empezado a mano' : 'Ayuno terminado a mano')
    if (error) return avisar(error)
    registrar('info', tipo === 'inicio' ? 'Ayuno empezado a mano' : 'Ayuno terminado a mano')
    avisar(texto, { texto: 'Deshacer', fn: () => void deshacer() })
  }

  if (e.tipo === 'ayunando') {
    const llevado = ahora - e.inicio
    const total = e.objetivo * HORA_MS
    const hecho = llevado >= total
    const terminar = async () => {
      if (!e.mano && llevado < MIN_ENTRE_COMIDAS) return avisar('Con menos de 8 horas desde la última comida aún no cuenta como ayuno. Apunta lo que comas y listo.')
      if (!hecho && !(await confirmar({ titulo: '¿Terminar el ayuno?', texto: `Llevas ${textoDuracion(llevado)} de ${e.objetivo} horas.`, aceptar: 'Terminar' }))) return
      await marcar('fin', `Ayuno terminado: ${textoDuracion(llevado)}`)
    }
    const calendario = async () => {
      const ics = icsFinAyuno(e.finPrevisto, Date.now(), e.objetivo)
      const r = await compartirArchivo(new Blob([ics], { type: 'text/calendar' }), 'fin-del-ayuno.ics', 'Fin del ayuno', true)
      registrar('info', 'Aviso de fin de ayuno en el calendario', r)
    }
    return (
      <section className="tarjeta mb-4">
        <div className="flex items-center gap-4">
          <Anillo valor={llevado / total} />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold tracking-wide text-zinc-500 uppercase">{hecho ? 'Objetivo cumplido' : 'Ayunando'}</p>
            <p className="cifras text-[28px] leading-tight font-semibold">{textoDuracion(llevado)}</p>
            <p className="text-[15px] text-zinc-600 dark:text-zinc-400">
              {hecho ? `Ya llevas tus ${e.objetivo} horas. Puedes comer cuando quieras.` : `Faltan ${textoDuracion(e.finPrevisto - ahora)}: termina ${diaDe(e.finPrevisto) !== diaDe(ahora) ? 'mañana ' : ''}a las ${horaDe(e.finPrevisto)}.`}
            </p>
            <p className="text-[13px] text-zinc-500">
              Desde las {horaDe(e.inicio)}
              {e.mano ? ', empezado a mano' : ', tu última comida'}
              {!e.programado ? '. Hoy no toca: es un día libre' : ''}
            </p>
          </div>
        </div>
        <div className="mt-4 flex gap-2">
          <button className="boton-secundario flex h-11 flex-1 items-center justify-center gap-2 rounded-xl text-[15px]" onClick={onCorregir}>
            Cambiar el inicio
          </button>
          <button className="boton-primario flex h-11 flex-1 items-center justify-center gap-2 rounded-xl text-[15px]" onClick={() => void terminar()}>
            <Square className="size-4 fill-current" /> Terminar
          </button>
        </div>
        {db.ayuno.alarma && !hecho && (
          <button className="boton-texto mt-2 flex min-h-11 items-center gap-2 text-[15px]" onClick={() => void calendario()}>
            <CalendarPlus className="size-5" /> Aviso en el calendario a las {horaDe(e.finPrevisto)}
          </button>
        )}
      </section>
    )
  }

  if (e.tipo === 'ventana')
    return (
      <section className="tarjeta mb-4 space-y-3">
        <div className="flex items-center gap-4">
          <Anillo valor={0} />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold tracking-wide text-zinc-500 uppercase">Ventana de comidas</p>
            <p className="text-[20px] leading-tight font-semibold">Hasta las {horaDe(e.hasta)}</p>
            <p className="text-[15px] text-zinc-600 dark:text-zinc-400">
              {e.ultimaComida ? `Última comida a las ${horaDe(e.ultimaComida)}. El ayuno empieza solo con la última que apuntes.` : 'Puedes comer. El ayuno empieza solo con la última comida que apuntes.'}
            </p>
          </div>
        </div>
        <button className="boton-secundario flex h-11 w-full items-center justify-center gap-2 rounded-xl text-[15px]" onClick={() => void marcar('inicio', 'Ayuno empezado')}>
          <Play className="size-4 fill-current" /> He terminado de comer: empezar ahora
        </button>
      </section>
    )

  return (
    <section className="tarjeta mb-4 space-y-3">
      <div className="flex items-center gap-4">
        <Anillo valor={0} />
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold tracking-wide text-zinc-500 uppercase">Sin empezar</p>
          <p className="text-[15px] text-zinc-600 dark:text-zinc-400">No hay ninguna comida apuntada desde la última vez. Empieza el ayuno ahora o di a qué hora comiste por última vez.</p>
        </div>
      </div>
      <div className="flex gap-2">
        <button className="boton-secundario h-11 flex-1 rounded-xl text-[15px]" onClick={onEmpezarAntes}>
          Empecé antes
        </button>
        <button className="boton-primario flex h-11 flex-1 items-center justify-center gap-2 rounded-xl text-[15px]" onClick={() => void marcar('inicio', 'Ayuno empezado')}>
          <Play className="size-4 fill-current" /> Empezar ahora
        </button>
      </div>
    </section>
  )
}

function Anillo({ valor }: { valor: number }) {
  const r = 34
  const c = 2 * Math.PI * r
  const v = Math.min(1, Math.max(0, valor))
  return (
    <svg viewBox="0 0 80 80" className="size-20 shrink-0 -rotate-90" role="progressbar" aria-valuenow={Math.round(v * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Ayuno">
      <circle cx="40" cy="40" r={r} fill="none" strokeWidth="8" className="stroke-zinc-200 dark:stroke-zinc-800" />
      {v > 0 && <circle cx="40" cy="40" r={r} fill="none" strokeWidth="8" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v)} className="stroke-marca-600 transition-[stroke-dashoffset] duration-700 dark:stroke-marca-500" />}
    </svg>
  )
}

/* ---------- Corregir ---------- */

/** «2026-12-01T20:00» en hora local, para los campos de fecha y hora */
const aCampo = (ms: number) => `${diaDe(ms)}T${horaDe(ms)}`
const deCampo = (v: string): string | null => {
  const t = new Date(v).getTime()
  return Number.isFinite(t) ? new Date(t).toISOString() : null
}

function HojaCorregir({ db, que, ahora, onCerrar }: { db: BaseDatos; que: AyunoHecho | 'curso' | 'empezar' | null; ahora: number; onCerrar: () => void }) {
  const { avisar } = useInterfaz()
  const [inicio, setInicio] = useState('')
  const [fin, setFin] = useState('')
  const [ultimo, setUltimo] = useState<typeof que>(null)
  if (que && que !== ultimo) {
    setUltimo(que)
    const e = estadoAyuno(db, ahora)
    if (que === 'curso') setInicio(e.tipo === 'ayunando' ? aCampo(e.inicio) : aCampo(ahora))
    else if (que === 'empezar') setInicio(aCampo(ahora - 2 * HORA_MS))
    else {
      setInicio(aCampo(que.inicio))
      setFin(aCampo(que.fin))
    }
  }
  const q = que ?? ultimo
  if (!q) return null
  const hecho = typeof q === 'object' ? q : null
  const enCurso = estadoAyuno(db, ahora)
  const marcasViejas = hecho ? hecho.marcas : q === 'curso' && enCurso.tipo === 'ayunando' && enCurso.marca ? [enCurso.marca] : []
  const ti = deCampo(inicio)
  const tf = hecho ? deCampo(fin) : null

  const guardar = async () => {
    if (!ti || (hecho && !tf)) return avisar('Revisa la fecha y la hora')
    const error = await intentar((d) => (q === 'empezar' ? marcarAyuno(d, 'inicio', ti) : corregirAyuno(d, marcasViejas, ti, tf)), 'Ayuno corregido')
    if (error) return avisar(error)
    registrar('info', q === 'empezar' ? 'Ayuno empezado a mano' : 'Ayuno corregido')
    onCerrar()
  }
  const quitar = async () => {
    const { error, deshacer } = await intentarDeshacible((d) => quitarMarcasAyuno(d, marcasViejas), 'Correcciones del ayuno quitadas')
    if (error) return avisar(error)
    onCerrar()
    avisar('Vuelve a contar con lo apuntado', { texto: 'Deshacer', fn: () => void deshacer() })
  }
  const titulo = q === 'empezar' ? '¿Cuándo comiste por última vez?' : q === 'curso' ? 'Inicio del ayuno' : 'Corregir el ayuno'
  return (
    <Hoja
      abierta={!!que}
      titulo={titulo}
      onCerrar={onCerrar}
      acciones={
        <button className="boton-primario h-12 w-full rounded-xl text-[17px]" onClick={() => void guardar()}>
          Guardar
        </button>
      }
    >
      <div className="space-y-4">
        <div className="lista divide-y divide-zinc-200/80 dark:divide-zinc-800">
          <label className="fila">
            <span className="flex-1 text-[17px]">{q === 'empezar' ? 'Última comida' : 'Inicio'}</span>
            <input type="datetime-local" value={inicio} max={aCampo(ahora)} onChange={(e) => setInicio(e.target.value)} className="bg-transparent text-right text-[17px] outline-none" aria-label="Inicio del ayuno" />
          </label>
          {hecho && (
            <label className="fila">
              <span className="flex-1 text-[17px]">Final</span>
              <input type="datetime-local" value={fin} max={aCampo(ahora)} onChange={(e) => setFin(e.target.value)} className="bg-transparent text-right text-[17px] outline-none" aria-label="Final del ayuno" />
            </label>
          )}
        </div>
        <p className="text-[13px] text-zinc-500">
          {q === 'empezar'
            ? 'El ayuno cuenta desde esa hora. Si la comida está sin apuntar, también puedes apuntarla en el registro.'
            : 'Si hay una comida apuntada en medio, cámbiale la hora o bórrala en el registro.'}
        </p>
        {marcasViejas.length > 0 && q !== 'empezar' && (
          <button className="boton-texto min-h-11 text-[15px] text-[#FF3B30] dark:text-[#FF453A]" onClick={() => void quitar()}>
            Quitar lo puesto a mano
          </button>
        )}
      </div>
    </Hoja>
  )
}

/* ---------- Protocolo: primera vez y Ajustes ---------- */

export function FormAyuno() {
  const db = useDatos()
  const hoy = useHoy()
  const { avisar } = useInterfaz()
  const inicial: AjustesAyuno = db.ayuno.activo ? db.ayuno : { ...AYUNO_INICIAL, ...db.ayuno, activo: true, cambio: db.ayuno.cambio ?? { desde: sumarDias(hoy, 14), horas: 16 } }
  const [a, setA] = useState<AjustesAyuno>(inicial)
  const cambiar = (c: Partial<AjustesAyuno>) => setA((x) => ({ ...x, ...c }))
  const siguiente = PROTOCOLOS.find((h) => h > a.horas) ?? null
  const ventana = ventanaDe(a, a.cambio && hoy >= a.cambio.desde ? a.cambio.desde : hoy)
  const guardar = async () => {
    const error = await intentar((d) => guardarAyuno(d, a), a.activo ? 'Ayuno configurado' : 'Ayuno apagado')
    if (error) return avisar(error)
    registrar('info', a.activo ? 'Ayuno configurado' : 'Ayuno apagado', { horas: a.horas, dias: a.dias.length })
    avisar(a.activo ? `Ayuno ${nombreProtocolo(horasObjetivo(a, hoy))} guardado` : 'Ayuno apagado')
  }
  return (
    <div>
      {db.ayuno.activo && (
        <Grupo>
          <FilaInterruptor texto="Ayuno intermitente" activo={a.activo} onCambio={(v) => cambiar({ activo: v })} />
        </Grupo>
      )}
      <Grupo titulo="Horas de ayuno" pie={`Comes de ${horaDe(ventana.desde)} a ${horaDe(ventana.hasta)}.`}>
        <div className="flex flex-wrap gap-2 p-3">
          {PROTOCOLOS.map((h) => (
            <button
              key={h}
              aria-pressed={a.horas === h}
              onClick={() => cambiar({ horas: h, cambio: a.cambio && a.cambio.horas > h ? a.cambio : null })}
              className={`min-h-9 rounded-full px-3.5 text-[15px] font-medium ${a.horas === h ? 'bg-marca-600 text-white dark:bg-marca-500' : 'bg-zinc-200/80 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200'}`}
            >
              {nombreProtocolo(h)}
            </button>
          ))}
        </div>
        {siguiente && (
          <FilaInterruptor
            texto={`Pasar a ${nombreProtocolo(siguiente)} en dos semanas`}
            nota={a.cambio ? `Desde el ${diaLargo(a.cambio.desde)}` : 'Para ir poco a poco'}
            activo={!!a.cambio}
            onCambio={(v) => cambiar({ cambio: v ? { desde: a.cambio?.desde ?? sumarDias(hoy, 14), horas: siguiente } : null })}
          />
        )}
        <label className="fila">
          <span className="min-w-0 flex-1">
            <span className="block text-[17px]">Hora de la cena</span>
            <span className="block text-[13px] text-zinc-500">Ahí se cierra la ventana de comidas</span>
          </span>
          <input type="time" value={a.ventana_hasta} onChange={(e) => e.target.value && cambiar({ ventana_hasta: e.target.value })} className="bg-transparent text-right text-[17px] outline-none" aria-label="Hora de la cena" />
        </label>
      </Grupo>
      <Grupo titulo="Días con ayuno" pie="El día en que empieza, con la cena. Los demás días no cuentan para la racha.">
        <div className="pt-3">
          <Dias valor={a.dias} onCambio={(dias) => cambiar({ dias })} etiqueta="Días con ayuno" />
        </div>
      </Grupo>
      <Grupo pie="Al empezar un ayuno, un botón crea un aviso en el calendario del iPhone para la hora en que termina.">
        <FilaInterruptor texto="Aviso en el calendario" activo={a.alarma} onCambio={(v) => cambiar({ alarma: v })} />
      </Grupo>
      <p className="mb-4 px-4 text-[13px] text-zinc-500">{NOTA_SALUD}</p>
      <button className="boton-primario mb-6 h-12 w-full rounded-xl text-[17px]" onClick={() => void guardar()}>
        {db.ayuno.activo ? 'Guardar' : 'Empezar el ayuno'}
      </button>
    </div>
  )
}
