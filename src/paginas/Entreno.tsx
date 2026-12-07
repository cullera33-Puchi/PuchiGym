import { ChevronDown, Info, Pause, Play, SkipForward, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { Contador } from '../componentes/comunes'
import { Hoja, useInterfaz } from '../componentes/Interfaz'
import { intentar, useDatos } from '../datos/ProveedorDatos'
import { elegirVariante, guardarSesion, nuevoId } from '../datos/operaciones'
import { Figura } from '../figuras/Figura'
import { kcalPesas, PESO_POR_DEFECTO } from '../lib/calorias'
import { ejercicio, nombreConVariante } from '../lib/ejercicios'
import { diaLocal } from '../lib/fechas'
import { formatearDuracion, formatearNumero, formatearReloj } from '../lib/formato'
import { vibrar } from '../lib/haptica'
import { crearPasos, segundosPaso, textoObjetivo, tipoTiempo, type Paso, type PasoTrabajo } from '../lib/pasos'
import { ultimoPeso } from '../lib/peso'
import { progresoPrograma } from '../lib/plan'
import { plantilla as buscarPlantilla } from '../lib/programas'
import { registrar } from '../lib/registro'
import { kgMovidos } from '../lib/semana'
import { decir, pantallaEncendida, pitar, prepararAudio } from '../lib/sonido'
import type { Esfuerzo, Perfil, SerieHecha, Sesion, TiemposSesion } from '../lib/tipos'

/** Segundos de «preparado» antes de un ejercicio por tiempo */
const PREPARADO = 3

/**
 * Entreno guiado a pantalla completa: una cosa cada vez, botones grandes, cuenta atrás con pitidos y voz,
 * y la pantalla encendida. Los tiempos se calculan con la hora real: si el iPhone se bloquea o la app pasa
 * a segundo plano, al volver la cuenta atrás sigue donde debe.
 */
export function Entreno() {
  const { id = '' } = useParams()
  const db = useDatos()
  const p = buscarPlantilla(id)
  if (!p || !db.perfil) return <Navigate to="/" replace />
  return <Reproductor key={id} plantillaId={id} perfil={db.perfil} />
}

type Fase = 'inicio' | 'marcha' | 'fin'

function Reproductor({ plantillaId, perfil }: { plantillaId: string; perfil: Perfil }) {
  const db = useDatos()
  const navegar = useNavigate()
  const { avisar, confirmar } = useInterfaz()
  const plantilla = buscarPlantilla(plantillaId)!
  // Los pasos se fijan al empezar: cambiar una variante a mitad solo afecta a lo que queda
  const [pasos, setPasos] = useState<Paso[]>(() => crearPasos(plantilla, perfil))
  const [fase, setFase] = useState<Fase>('inicio')
  const [indice, setIndice] = useState(0)
  const [pausado, setPausado] = useState(false)
  const [ahora, setAhora] = useState(() => Date.now())
  const [reps, setReps] = useState(0)
  const [crono, setCrono] = useState<{ desde: number | null; acumulado: number }>({ desde: null, acumulado: 0 })
  const [series, setSeries] = useState<SerieHecha[]>([])
  const [esfuerzo, setEsfuerzo] = useState<Esfuerzo | null>(null)
  const [info, setInfo] = useState(false)
  const [guardada, setGuardada] = useState<Sesion | null>(null)

  // Reloj del paso: cuándo empezó (descontando pausas) y tiempo acumulado por tipo de bloque
  const inicioPaso = useRef(0)
  const inicioSesion = useRef<string>('')
  const tiempos = useRef<TiemposSesion>({ fuerza: 0, circuito: 0, suave: 0 })
  const pausaDesde = useRef<number | null>(null)
  const avisado = useRef<Set<string>>(new Set())

  const paso = pasos[indice] as Paso | undefined
  const siguienteTrabajo = useMemo(() => pasos.slice(indice + 1).find((x): x is PasoTrabajo => x.tipo === 'trabajo') ?? null, [pasos, indice])

  const sonar = useCallback((tipo: 'corto' | 'largo') => perfil.sonido && pitar(tipo), [perfil.sonido])
  const hablar = useCallback((t: string) => perfil.voz && decir(t), [perfil.voz])

  // Duración de la cuenta atrás del paso actual (con el «preparado» delante en los de tiempo)
  const duracion = !paso ? null : paso.tipo === 'descanso' ? paso.segundos : paso.modo === 'segundos' ? paso.objetivo + PREPARADO : paso.modo === 'emom' ? 60 : null
  const transcurrido = Math.max(0, ((pausado && pausaDesde.current ? pausaDesde.current : ahora) - inicioPaso.current) / 1000)
  const restante = duracion !== null ? Math.max(0, duracion - transcurrido) : null

  // Anuncio de cada paso al empezar
  const anunciar = useCallback(
    (p: Paso | undefined, siguiente: PasoTrabajo | null) => {
      if (!p) return
      if (p.tipo === 'descanso') {
        hablar(siguiente ? `Descanso. Después, ${nombreConVariante(ejercicio(siguiente.ejercicio), siguiente.variante)}` : 'Descanso')
      } else {
        const e = ejercicio(p.ejercicio)
        const cuanto = p.modo === 'reps' || p.modo === 'emom' ? `${p.objetivo}${p.porLados ? ' por lado' : ''}` : p.modo === 'segundos' ? `${p.objetivo} segundos` : 'al máximo'
        hablar(`${nombreConVariante(e, p.variante)}. ${cuanto}`)
      }
    },
    [hablar],
  )

  const irA = useCallback(
    (nuevo: number, registro?: SerieHecha) => {
      const t = Date.now()
      const actual = pasos[indice]
      if (actual) tiempos.current[tipoTiempo(actual.bloqueTipo)] += Math.max(0, (t - inicioPaso.current) / 1000)
      if (registro) setSeries((s) => [...s, registro])
      if (nuevo >= pasos.length) {
        setFase('fin')
        pantallaEncendida(false)
        sonar('largo')
        hablar('Sesión terminada. Muy bien')
        return
      }
      inicioPaso.current = t
      setAhora(t)
      setIndice(nuevo)
      setCrono({ desde: null, acumulado: 0 })
      const p = pasos[nuevo]
      setReps(p.tipo === 'trabajo' ? p.objetivo : 0)
      avisado.current = new Set()
      anunciar(p, pasos.slice(nuevo + 1).find((x): x is PasoTrabajo => x.tipo === 'trabajo') ?? null)
    },
    [pasos, indice, sonar, hablar, anunciar],
  )

  const registroDe = (p: PasoTrabajo, valor: number): SerieHecha | undefined =>
    p.registrar
      ? {
          ejercicio: p.ejercicio,
          variante: p.variante,
          kg: p.kg,
          reps: p.modo === 'segundos' || p.modo === 'cronometro' ? null : valor,
          segundos: p.modo === 'segundos' || p.modo === 'cronometro' ? valor : null,
          objetivo: p.objetivo,
        }
      : undefined

  // Tictac: 4 veces por segundo mientras haya cuenta atrás o cronómetro
  useEffect(() => {
    if (fase !== 'marcha' || pausado) return
    const t = window.setInterval(() => setAhora(Date.now()), 250)
    return () => window.clearInterval(t)
  }, [fase, pausado])

  // Pitidos de los últimos segundos, cambio de lado y paso automático al terminar la cuenta atrás
  useEffect(() => {
    if (fase !== 'marcha' || pausado || !paso || restante === null) return
    const una = (clave: string, f: () => void) => {
      if (avisado.current.has(clave)) return
      avisado.current.add(clave)
      f()
    }
    const s = Math.ceil(restante)
    if (paso.tipo === 'trabajo' && paso.modo === 'segundos' && transcurrido < PREPARADO) {
      una(`prep${s}`, () => sonar('corto'))
    } else if (s <= 3 && s >= 1) una(`fin${s}`, () => sonar('corto'))
    if (paso.tipo === 'trabajo' && paso.modo === 'segundos') {
      if (transcurrido >= PREPARADO) una('ya', () => sonar('largo'))
      if (paso.porLados && transcurrido >= PREPARADO + paso.objetivo / 2) una('lado', () => {
        sonar('largo')
        hablar('Cambia de lado')
      })
    }
    if (restante <= 0) {
      if (paso.tipo === 'descanso') {
        sonar('largo')
        irA(indice + 1)
      } else if (paso.modo === 'segundos') {
        irA(indice + 1, registroDe(paso, paso.objetivo))
      } else if (paso.modo === 'emom') {
        sonar('largo')
        irA(indice + 1, registroDe(paso, reps))
      }
    }
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [ahora, fase, pausado])

  // Al salir de la pantalla, la pantalla vuelve a poder apagarse
  useEffect(() => () => pantallaEncendida(false), [])

  const empezar = () => {
    prepararAudio()
    vibrar()
    pantallaEncendida(true)
    inicioSesion.current = new Date().toISOString()
    tiempos.current = { fuerza: 0, circuito: 0, suave: 0 }
    const t = Date.now()
    inicioPaso.current = t
    setAhora(t)
    setFase('marcha')
    setIndice(0)
    const p0 = pasos[0]
    setReps(p0?.tipo === 'trabajo' ? p0.objetivo : 0)
    anunciar(p0, pasos.slice(1).find((x): x is PasoTrabajo => x.tipo === 'trabajo') ?? null)
    registrar('info', 'Entreno empezado', { plantilla: plantilla.id, pasos: pasos.length })
  }

  const pausar = () => {
    vibrar()
    if (pausado) {
      const pausa = Date.now() - (pausaDesde.current ?? Date.now())
      inicioPaso.current += pausa
      if (crono.desde !== null) setCrono((c) => ({ ...c, desde: (c.desde ?? 0) + pausa }))
      pausaDesde.current = null
      setPausado(false)
      setAhora(Date.now())
    } else {
      pausaDesde.current = Date.now()
      setPausado(true)
      window.speechSynthesis?.cancel()
    }
  }

  const hecho = () => {
    if (!paso || paso.tipo !== 'trabajo') return
    vibrar()
    if (paso.modo === 'cronometro') {
      const seg = Math.round(crono.acumulado + (crono.desde !== null ? (Date.now() - crono.desde) / 1000 : 0))
      irA(indice + 1, registroDe(paso, seg))
    } else if (paso.modo === 'segundos') {
      // Terminado antes: cuenta lo aguantado
      irA(indice + 1, registroDe(paso, Math.max(0, Math.round(transcurrido - PREPARADO))))
    } else irA(indice + 1, registroDe(paso, reps))
  }

  const saltar = () => {
    vibrar()
    irA(indice + 1)
  }

  const terminarAntes = async () => {
    const ok = await confirmar({ titulo: 'Terminar la sesión', texto: 'Se guarda lo que has hecho hasta ahora.', aceptar: 'Terminar y guardar' })
    if (!ok) return
    const t = Date.now()
    if (paso) tiempos.current[tipoTiempo(paso.bloqueTipo)] += Math.max(0, (t - inicioPaso.current) / 1000)
    setIndice(pasos.length)
    setFase('fin')
    pantallaEncendida(false)
  }

  const salir = async () => {
    if (fase === 'marcha') {
      const ok = await confirmar({ titulo: 'Salir sin guardar', texto: 'Lo hecho en esta sesión no se guardará.', aceptar: 'Salir sin guardar', peligro: true })
      if (!ok) return
      registrar('info', 'Entreno abandonado sin guardar', { plantilla: plantilla.id, paso: indice })
    }
    pantallaEncendida(false)
    navegar(-1)
  }

  const cambiarVariante = async (ej: string, v: number) => {
    const error = await intentar((d) => elegirVariante(d, ej, v), 'Variante elegida')
    if (error) return avisar(error)
    // Lo que queda de la sesión pasa a la variante nueva
    setPasos((ps) => ps.map((x, i) => (i >= indice && x.tipo === 'trabajo' && x.ejercicio === ej ? { ...x, variante: v } : x)))
  }

  const duracionTotal = Math.round(tiempos.current.fuerza + tiempos.current.circuito + tiempos.current.suave)
  const pesoKg = ultimoPeso(db.pesadas)?.kg ?? PESO_POR_DEFECTO

  const guardar = async () => {
    const programaActual = progresoPrograma(perfil, db.sesiones).programa
    const esDelPrograma = programaActual.sesiones.some((s) => s.id === plantilla.id)
    const s: Sesion = {
      id: nuevoId(),
      fecha: diaLocal(new Date(inicioSesion.current)),
      inicio: inicioSesion.current,
      duracion_s: duracionTotal,
      tipo: 'pesas',
      programa_id: esDelPrograma ? programaActual.id : null,
      plantilla: plantilla.id,
      titulo: plantilla.subtitulo ? `${plantilla.titulo}: ${plantilla.subtitulo.charAt(0).toLowerCase()}${plantilla.subtitulo.slice(1)}` : plantilla.titulo,
      series,
      tiempos: { ...tiempos.current },
      bici: null,
      kcal: kcalPesas(tiempos.current, pesoKg),
      esfuerzo,
      incompleta: indice < pasos.length - 1 && series.length < pasos.filter((x) => x.tipo === 'trabajo' && x.registrar).length,
    }
    const error = await intentar((d) => guardarSesion(d, s), 'Sesión de pesas guardada')
    if (error) return avisar(error)
    registrar('info', 'Sesión guardada', { plantilla: plantilla.id, series: series.length, min: Math.round(duracionTotal / 60) })
    setGuardada(s)
  }

  // ---------------------------------------------------------------- Pantallas

  const base = 'fixed inset-0 z-30 flex flex-col bg-[#F2F2F7] px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] dark:bg-black'

  if (fase === 'inicio') {
    const minutos = Math.round(pasos.reduce((s, x) => s + segundosPaso(x), 0) / 60)
    const trabajos = pasos.filter((x): x is PasoTrabajo => x.tipo === 'trabajo')
    const bloques = plantilla.bloques.map((b, i) => ({ b, items: [...new Set(trabajos.filter((x) => x.bloque === i).map((x) => x.ejercicio))] }))
    return (
      <div className={`${base} overflow-y-auto`}>
        <div className="mx-auto w-full max-w-lg flex-1">
          <div className="flex min-h-11 items-center justify-between">
            <button className="-ml-2 flex min-h-11 items-center text-[17px] text-marca-700 dark:text-marca-500" onClick={() => navegar(-1)}>
              <ChevronDown className="size-7" /> Cerrar
            </button>
          </div>
          <h1 className="mt-2 text-[28px] leading-tight font-bold tracking-tight">{plantilla.titulo}</h1>
          <p className="text-[17px] text-zinc-500">
            {plantilla.subtitulo}. Unos {minutos} minutos.
          </p>
          <div className="mt-5 space-y-4">
            {bloques.map(({ b, items }, i) => (
              <section key={i}>
                <h2 className="mb-1.5 px-1 text-[13px] font-medium text-zinc-500 uppercase">{b.titulo}</h2>
                <div className="lista divide-y divide-zinc-200/80 dark:divide-zinc-800">
                  {items.map((ej) => {
                    const primero = trabajos.find((x) => x.bloque === i && x.ejercicio === ej)!
                    const e = ejercicio(ej)
                    const cuantas = trabajos.filter((x) => x.bloque === i && x.ejercicio === ej).length
                    return (
                      <div key={ej} className="fila">
                        <Figura id={ej} className="size-12 shrink-0" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px] font-medium">{nombreConVariante(e, primero.variante)}</span>
                          <span className="block text-[13px] text-zinc-500">
                            {b.tipo === 'tiempo' ? `${primero.objetivo} s` : b.tipo === 'prueba' ? 'Al máximo' : `${cuantas} × ${textoObjetivo(primero)}`}
                            {primero.kg ? `, ${primero.kg} kg` : ''}
                          </span>
                        </span>
                      </div>
                    )
                  })}
                </div>
              </section>
            ))}
          </div>
        </div>
        <div className="mx-auto mt-4 w-full max-w-lg">
          <button className="boton-primario boton-grande h-16 w-full rounded-2xl text-[20px] font-semibold" onClick={empezar}>
            <Play className="size-6 fill-current" /> Empezar
          </button>
        </div>
      </div>
    )
  }

  if (fase === 'fin') {
    const kcal = kcalPesas(tiempos.current, pesoKg)
    const kg = kgMovidos({ series } as Sesion)
    return (
      <div className={`${base} overflow-y-auto`}>
        <div className="mx-auto w-full max-w-lg flex-1 space-y-5 pt-6">
          <h1 className="text-[34px] leading-tight font-bold tracking-tight">{guardada ? 'Guardada' : 'Sesión terminada'}</h1>
          <div className="tarjeta grid grid-cols-3 gap-3">
            <Cifra valor={formatearDuracion(duracionTotal)} texto="tiempo" />
            <Cifra valor={formatearNumero(kcal)} texto="kcal (estimadas)" />
            <Cifra valor={formatearNumero(kg)} texto="kg movidos" />
          </div>
          <div>
            <p className="mb-2 text-[17px] font-semibold">¿Cómo ha ido?</p>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ['facil', 'Fácil'],
                  ['bien', 'Bien'],
                  ['duro', 'Duro'],
                ] as const
              ).map(([v, t]) => (
                <button
                  key={v}
                  aria-pressed={esfuerzo === v}
                  disabled={!!guardada}
                  onClick={() => {
                    vibrar()
                    setEsfuerzo(v)
                  }}
                  className={`h-14 rounded-2xl text-[17px] font-semibold ${esfuerzo === v ? 'bg-marca-600 text-white dark:bg-marca-500' : 'bg-white dark:bg-zinc-900'}`}
                >
                  {t}
                </button>
              ))}
            </div>
            <p className="mt-2 text-[13px] text-zinc-500">Sirve para saber cuándo subir: si varias sesiones seguidas te resultan fáciles, toca más repeticiones o la siguiente variante.</p>
          </div>
          {plantilla.id === 'prueba' && series.length > 0 && (
            <div className="tarjeta space-y-1 text-[15px]">
              <p className="font-semibold">Tu prueba</p>
              {series.map((s, i) => (
                <p key={i} className="flex justify-between">
                  <span>{nombreConVariante(ejercicio(s.ejercicio), s.variante)}</span>
                  <span className="cifras font-semibold">{s.reps !== null ? `${s.reps} rep.` : `${s.segundos} s`}</span>
                </p>
              ))}
            </div>
          )}
        </div>
        <div className="mx-auto mt-4 w-full max-w-lg">
          {guardada ? (
            <button className="boton-primario boton-grande h-16 w-full rounded-2xl text-[20px] font-semibold" onClick={() => navegar('/', { replace: true })}>
              Listo
            </button>
          ) : (
            <button className="boton-primario boton-grande h-16 w-full rounded-2xl text-[20px] font-semibold" onClick={() => void guardar()}>
              Guardar
            </button>
          )}
        </div>
      </div>
    )
  }

  if (!paso) return null
  const progreso = indice / pasos.length
  const anillo = duracion !== null && restante !== null ? restante / duracion : null

  return (
    <div className={base}>
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col">
        {/* Barra superior: salir, progreso y terminar */}
        <div className="flex min-h-11 items-center gap-3">
          <button aria-label="Salir sin guardar" className="-ml-2 grid size-11 place-items-center" onClick={() => void salir()}>
            <X className="size-6 text-zinc-500" />
          </button>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
            <div className="h-full rounded-full bg-marca-600 transition-[width] dark:bg-marca-500" style={{ width: `${progreso * 100}%` }} />
          </div>
          <button className="boton-texto min-h-11 px-1" onClick={() => void terminarAntes()}>
            Terminar
          </button>
        </div>

        {paso.tipo === 'descanso' ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
            <p className="text-[17px] font-semibold text-zinc-500 uppercase">{paso.cambio ? 'Prepárate' : 'Descanso'}</p>
            <Reloj valor={restante ?? 0} fraccion={anillo ?? 0} />
            {siguienteTrabajo && (
              <div className="flex items-center gap-3 rounded-2xl bg-white p-3 text-left dark:bg-zinc-900">
                <Figura id={siguienteTrabajo.ejercicio} className="size-16 shrink-0" postura="a" />
                <div>
                  <p className="text-[13px] text-zinc-500">Después</p>
                  <p className="text-[17px] font-semibold">{nombreConVariante(ejercicio(siguienteTrabajo.ejercicio), siguienteTrabajo.variante)}</p>
                  <p className="text-[15px] text-zinc-500">
                    {textoObjetivo(siguienteTrabajo)}
                    {siguienteTrabajo.kg ? `, ${siguienteTrabajo.kg} kg` : ''}
                  </p>
                </div>
              </div>
            )}
          </div>
        ) : (
          <Trabajo
            paso={paso}
            reps={reps}
            setReps={setReps}
            restante={restante}
            anillo={anillo}
            preparando={paso.modo === 'segundos' && transcurrido < PREPARADO}
            crono={crono}
            setCrono={setCrono}
            ahora={ahora}
            onInfo={() => setInfo(true)}
          />
        )}

        {/* Abajo: pausa, botón principal y saltar */}
        <div className="flex items-center gap-3">
          <button aria-label={pausado ? 'Seguir' : 'Pausa'} className="grid size-14 shrink-0 place-items-center rounded-full bg-white dark:bg-zinc-900" onClick={pausar}>
            {pausado ? <Play className="size-6 fill-current" /> : <Pause className="size-6 fill-current" />}
          </button>
          {paso.tipo === 'trabajo' && (paso.modo === 'reps' || paso.modo === 'maximo' || paso.modo === 'cronometro' || paso.modo === 'segundos') ? (
            <button
              className="boton-primario boton-grande h-16 flex-1 rounded-2xl text-[20px] font-semibold"
              onClick={hecho}
              disabled={pausado || (paso.modo === 'cronometro' && crono.desde === null && crono.acumulado === 0)}
            >
              {paso.modo === 'segundos' ? 'Terminar ya' : paso.modo === 'cronometro' ? 'Guardar' : 'Hecho'}
            </button>
          ) : (
            <button className="boton-secundario boton-grande h-16 flex-1 rounded-2xl text-[18px] font-semibold" onClick={saltar} disabled={pausado}>
              {paso.tipo === 'descanso' ? 'Saltar descanso' : 'Siguiente minuto'}
            </button>
          )}
          <button aria-label="Saltar este paso" className="grid size-14 shrink-0 place-items-center rounded-full bg-white dark:bg-zinc-900" onClick={saltar}>
            <SkipForward className="size-6" />
          </button>
        </div>
        {pausado && <p className="mt-2 text-center text-[15px] font-semibold text-marca-700 dark:text-marca-500">En pausa</p>}
      </div>

      {paso.tipo === 'trabajo' && <HojaTecnica abierta={info} paso={paso} onCerrar={() => setInfo(false)} onVariante={(v) => void cambiarVariante(paso.ejercicio, v)} />}
    </div>
  )
}

function Cifra({ valor, texto }: { valor: string; texto: string }) {
  return (
    <div>
      <p className="cifras text-[22px] font-semibold">{valor}</p>
      <p className="text-[13px] text-zinc-500">{texto}</p>
    </div>
  )
}

function Reloj({ valor, fraccion, pequeno = false }: { valor: number; fraccion: number; pequeno?: boolean }) {
  const r = 44
  const c = 2 * Math.PI * r
  return (
    <div className={`relative ${pequeno ? 'size-28' : 'size-56'}`}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="6" className="stroke-zinc-200 dark:stroke-zinc-800" />
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="6" strokeLinecap="round" className="anillo stroke-marca-600 dark:stroke-marca-500" strokeDasharray={c} strokeDashoffset={c * (1 - fraccion)} />
      </svg>
      <span className={`cifras absolute inset-0 grid place-items-center font-semibold ${pequeno ? 'text-[28px]' : 'text-6xl'}`}>{formatearReloj(Math.ceil(valor))}</span>
    </div>
  )
}

function Trabajo({
  paso,
  reps,
  setReps,
  restante,
  anillo,
  preparando,
  crono,
  setCrono,
  ahora,
  onInfo,
}: {
  paso: PasoTrabajo
  reps: number
  setReps: (n: number) => void
  restante: number | null
  anillo: number | null
  preparando: boolean
  crono: { desde: number | null; acumulado: number }
  setCrono: (c: { desde: number | null; acumulado: number }) => void
  ahora: number
  onInfo: () => void
}) {
  const e = ejercicio(paso.ejercicio)
  const segCrono = crono.acumulado + (crono.desde !== null ? (ahora - crono.desde) / 1000 : 0)
  return (
    <div className="flex flex-1 flex-col">
      <p className="mt-2 text-center text-[13px] font-semibold text-zinc-500 uppercase">
        {paso.bloqueTitulo}. {paso.posicion}
      </p>
      <button onClick={onInfo} className="relative mx-auto my-1 aspect-square w-full max-w-[min(84vw,340px)]" aria-label="Ver técnica">
        <Figura id={paso.ejercicio} animar className="size-full" etiqueta={e.nombre} />
        <span className="absolute top-1 right-0 flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[13px] font-medium text-marca-700 shadow-sm dark:bg-zinc-800/90 dark:text-marca-400">
          <Info className="size-4" /> Técnica
        </span>
      </button>
      <h1 className="text-center text-[26px] leading-tight font-bold">{nombreConVariante(e, paso.variante)}</h1>
      <p className="mt-1 text-center text-[17px] text-zinc-500">
        {paso.kg ? <span className="font-semibold text-zinc-800 dark:text-zinc-200">{paso.kg} kg. </span> : null}
        {textoObjetivo(paso)}
      </p>
      <div className="flex flex-1 items-center justify-center py-3">
        {paso.modo === 'reps' || paso.modo === 'maximo' ? (
          <div className="w-full max-w-xs">
            <Contador valor={reps} onCambio={setReps} min={0} max={200} etiqueta="repeticiones" grande />
            <p className="mt-1 text-center text-[13px] text-zinc-500">{paso.modo === 'maximo' ? 'Apunta las que te han salido bien' : 'Si no salen todas, ajusta antes de pulsar Hecho'}</p>
          </div>
        ) : paso.modo === 'emom' ? (
          <div className="flex w-full max-w-xs flex-col items-center gap-2">
            <Reloj valor={restante ?? 0} fraccion={anillo ?? 0} pequeno />
            <Contador valor={reps} onCambio={setReps} min={0} max={100} etiqueta="repeticiones" />
            <p className="text-center text-[13px] text-zinc-500">Haz las repeticiones y descansa lo que quede del minuto</p>
          </div>
        ) : paso.modo === 'cronometro' ? (
          <div className="flex flex-col items-center gap-3">
            <p className="cifras text-7xl font-semibold">{formatearReloj(segCrono)}</p>
            <button
              className="boton-secundario h-12 rounded-full px-6 text-[17px]"
              onClick={() => {
                vibrar()
                setCrono(crono.desde === null ? { desde: Date.now(), acumulado: crono.acumulado } : { desde: null, acumulado: segCrono })
              }}
            >
              {crono.desde === null ? (crono.acumulado ? 'Seguir' : 'Empezar') : 'Parar'}
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-1">
            {preparando ? (
              <>
                <p className="text-[17px] font-semibold text-zinc-500 uppercase">Prepárate</p>
                <p className="cifras text-7xl font-semibold">{Math.ceil((restante ?? 0) - paso.objetivo)}</p>
              </>
            ) : (
              <Reloj valor={restante ?? 0} fraccion={paso.duracion ? (restante ?? 0) / paso.duracion : 0} pequeno />
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function HojaTecnica({ abierta, paso, onCerrar, onVariante }: { abierta: boolean; paso: PasoTrabajo; onCerrar: () => void; onVariante: (v: number) => void }) {
  const e = ejercicio(paso.ejercicio)
  return (
    <Hoja abierta={abierta} titulo={e.nombre} onCerrar={onCerrar} listo="Listo">
      <div className="space-y-4">
        <div className="flex justify-center gap-2">
          <Figura id={e.id} postura="a" className="size-32 rounded-2xl bg-zinc-100 dark:bg-zinc-800" />
          <Figura id={e.id} postura="b" className="size-32 rounded-2xl bg-zinc-100 dark:bg-zinc-800" />
        </div>
        <ol className="list-decimal space-y-1.5 pl-5 text-[15px]">
          {e.tecnica.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ol>
        {e.errores.length > 0 && (
          <div>
            <p className="text-[13px] font-medium text-zinc-500 uppercase">Errores habituales</p>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-[15px] text-zinc-700 dark:text-zinc-300">
              {e.errores.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
        )}
        {e.variantes ? (
          <div>
            <p className="mb-1.5 text-[13px] font-medium text-zinc-500 uppercase">Variante (de más fácil a más difícil)</p>
            <div className="lista divide-y divide-zinc-200/80 dark:divide-zinc-800">
              {e.variantes.map((v, i) => (
                <button key={v} className="fila" onClick={() => onVariante(i)}>
                  <span className="flex-1 text-[17px]">{v}</span>
                  {paso.variante === i && <span className="text-[15px] font-semibold text-marca-700 dark:text-marca-500">Ahora</span>}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[13px] text-zinc-500">Se queda elegida para las próximas sesiones.</p>
          </div>
        ) : (
          <div className="space-y-1 text-[15px]">
            {e.facil && (
              <p>
                <span className="font-semibold">Más fácil: </span>
                {e.facil}
              </p>
            )}
            {e.dificil && (
              <p>
                <span className="font-semibold">Más difícil: </span>
                {e.dificil}
              </p>
            )}
          </div>
        )}
      </div>
    </Hoja>
  )
}
