import { ALargeSmall, BatteryLow, ChevronDown, Dumbbell, Info, Pause, Play, SkipForward, TrendingUp, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { AvisoAMedias, useCerrar, useSeguirAMedias } from '../componentes/AMedias'
import { Contador } from '../componentes/comunes'
import { FilaInterruptor, Hoja, Segmentado, useInterfaz } from '../componentes/Interfaz'
import { nuevosCon, TarjetaLogrosNuevos } from '../componentes/Logros'
import { BotonMusica } from '../componentes/Musica'
import { FilasMarcas, nombreNivel, useSubirNivel } from '../componentes/Nivel'
import { useHoy } from '../componentes/useHoy'
import { cuandoEsteEnDisco } from '../datos/almacen'
import { AVISO_SIN_DISCO, intentar, intentarGuardar, useDatos } from '../datos/ProveedorDatos'
import { elegirVariante, marcarMolestia, nuevoId, quitarMolestia, subirKgMancuerna, terminarSesion } from '../datos/operaciones'
import { Figura } from '../figuras/Figura'
import { kcalPesas, PESO_POR_DEFECTO } from '../lib/calorias'
import { CHEQUEO_INICIAL, consejoChequeo } from '../lib/chequeo'
import { aligerar, enDescarga } from '../lib/descarga'
import { ejercicio, nombreConVariante, varianteDe } from '../lib/ejercicios'
import { borrarBorrador, borrarBorradorSiEs, guardarBorrador, leerBorrador, nombreBorrador, resumenBorrador, seriesDe, type BorradorFuerza } from '../lib/enCurso'
import { diaLocal } from '../lib/fechas'
import { formatearDuracion, formatearNumero, formatearPesa, formatearReloj } from '../lib/formato'
import { vibrar } from '../lib/haptica'
import { crearPasos, segundosPaso, textoObjetivo, tipoTiempo, type Paso, type PasoTrabajo } from '../lib/pasos'
import { ultimoPeso } from '../lib/peso'
import type { Logro } from '../lib/logros'
import { evaluarMarcas } from '../lib/nivel'
import { materialDe, PLANTILLA_MOVILIDAD, progresoPrograma } from '../lib/plan'
import { calcularProgresion, DESCANSO_MIN, DIAS_MOLESTIA, incrementoDe, molestiaActiva, sumarDescansos, varianteSiguiente, type CambioProgresion } from '../lib/progresion'
import { plantilla as buscarPlantilla, esPrueba, MINUTOS_PARA_CORTA, recortar, sesionPara, type Plantilla } from '../lib/programas'
import { registrar } from '../lib/registro'
import { kgMovidos } from '../lib/semana'
import { guardarADosMetros, useADosMetros } from '../lib/pantalla'
import { decir, pantallaEncendida, pitar, prepararAudio, reanudarAudio } from '../lib/sonido'
import { pesoSiguiente, sugerirPesa, textoKg } from '../lib/pesas'
import type { Chequeo, Esfuerzo, Perfil, SerieHecha, Sesion, TiemposSesion } from '../lib/tipos'

/** Segundos de «preparado» antes de un ejercicio por tiempo */
const PREPARADO = 3

/**
 * Entreno guiado a pantalla completa: una cosa cada vez, botones grandes, cuenta atrás con pitidos y voz,
 * y la pantalla encendida. Los tiempos se calculan con la hora real: si el iPhone se bloquea o la app pasa
 * a segundo plano, al volver la cuenta atrás sigue donde debe.
 */
export function Entreno() {
  const { id = '' } = useParams()
  const [buscar] = useSearchParams()
  const db = useDatos()
  const p = buscarPlantilla(id)
  // «Seguir» desde Hoy o desde el aviso de la pantalla de inicio: el entreno que iOS cerró a medias, si es de esta plantilla
  const seguir = buscar.get('seguir') === '1'
  const borrador = useMemo(() => {
    const b = seguir ? leerBorrador() : null
    return b?.tipo === 'pesas' && b.plantilla === id ? b : null
  }, [seguir, id])
  if (!p || !db.perfil) return <Navigate to="/" replace />
  return <Reproductor key={`${id}${seguir ? '-seguir' : ''}`} plantillaId={id} perfil={db.perfil} cortaInicial={buscar.get('corta') === '1'} borrador={borrador} />
}

/** Segundos que suma o resta cada toque en el descanso */
const PASO_DESCANSO = 15

type Fase = 'inicio' | 'marcha' | 'fin'

function Reproductor({ plantillaId, perfil, cortaInicial, borrador }: { plantillaId: string; perfil: Perfil; cortaInicial: boolean; borrador: BorradorFuerza | null }) {
  const db = useDatos()
  const hoy = useHoy()
  const navegar = useNavigate()
  const cerrar = useCerrar()
  const { avisar, confirmar } = useInterfaz()
  // Otro entreno (o este) a medias: se avisa en la pantalla de inicio y al empezar se confirma (v0.7.1)
  const [aMedias, setAMedias] = useState(() => (borrador ? null : leerBorrador()))
  const mismoAMedias = aMedias?.tipo === 'pesas' && aMedias.plantilla === plantillaId
  const seguirAMedias = useSeguirAMedias()
  // Chequeo antes de empezar y semana de descarga (v0.7.0): en las sesiones de fuerza, no en pruebas ni movilidad
  const conChequeo = !esPrueba(plantillaId) && plantillaId !== PLANTILLA_MOVILIDAD
  const [descarga] = useState(() => (borrador ? !!borrador.sesion.descarga : conChequeo && enDescarga(perfil, hoy)))
  const [suave, setSuave] = useState(!!borrador?.sesion.suave)
  const [chequeo, setChequeo] = useState<Chequeo>(borrador?.sesion.chequeo ?? CHEQUEO_INICIAL)
  const consejo = consejoChequeo(chequeo)
  const conSuave = (pf: Perfil, v = suave) => ({ ...pf, suave: v })
  // La sesión tal y como se hace: en calistenia, con su bloque de mancuerna si se ha pedido (v0.6.0), y en
  // semana de descarga, con menos series (v0.7.0)
  const completa = useMemo(() => {
    const p = sesionPara(buscarPlantilla(plantillaId)!, perfil)
    return descarga ? aligerar(p) : p
  }, [plantillaId, perfil, descarga])
  const minutosCompleta = useMemo(() => estimarMin(crearPasos(completa, perfil, hoy)), [completa, perfil, hoy])
  const puedeCorta = !esPrueba(completa.id) && minutosCompleta >= MINUTOS_PARA_CORTA
  const minutosCorta = useMemo(() => estimarMin(crearPasos(recortar(completa), perfil, hoy)), [completa, perfil, hoy])
  const [corta, setCorta] = useState(borrador ? borrador.corta : cortaInicial && puedeCorta)
  const plantilla: Plantilla = useMemo(() => (corta ? recortar(completa) : completa), [corta, completa])
  // Los pasos se fijan al empezar: cambiar una variante a mitad solo afecta a lo que queda
  const [pasos, setPasos] = useState<Paso[]>(() => borrador?.pasos ?? crearPasos(plantilla, conSuave(perfil), hoy))
  // Con borrador, se sigue en el paso en el que se quedó, en pausa: «Seguir» lo arranca (y da permiso al sonido)
  const terminadoAntes = !!borrador?.fin
  const [fase, setFase] = useState<Fase>(borrador ? (terminadoAntes ? 'fin' : 'marcha') : 'inicio')
  // La fase de ahora, para lo que espera una confirmación (el reloj sigue mientras tanto)
  const faseRef = useRef(fase)
  faseRef.current = fase
  // Cuándo cambió el paso: un doble toque en el botón principal no cae en el paso siguiente (v0.7.1)
  const cambioPaso = useRef(0)
  const [indice, setIndice] = useState(borrador ? Math.min(Math.max(0, borrador.indice), borrador.pasos.length - 1) : 0)
  const [pausado, setPausado] = useState(!!borrador && !terminadoAntes)
  // Terminada con «Terminar» antes del final: se guarda como «Terminada antes» si faltan series
  const [terminadaAntes, setTerminadaAntes] = useState(!!borrador?.sesion.incompleta)
  const [ahora, setAhora] = useState(() => Date.now())
  const [reps, setReps] = useState(() => {
    const p0 = borrador?.pasos[borrador.indice]
    return p0?.tipo === 'trabajo' ? p0.objetivo : 0
  })
  const [crono, setCrono] = useState<{ desde: number | null; acumulado: number }>({ desde: null, acumulado: 0 })
  // «A dos metros» (v0.11.0): nombre y cifras en grande y con más contraste, para el iPhone en el suelo
  const grande = useADosMetros()
  const [series, setSeries] = useState<SerieHecha[]>(borrador?.series ?? [])
  const [esfuerzo, setEsfuerzo] = useState<Esfuerzo | null>(borrador?.sesion.esfuerzo ?? null)
  const [info, setInfo] = useState(false)
  const [guardada, setGuardada] = useState<Sesion | null>(null)
  // El nivel con el que se empezó: si se sube al terminar la prueba, el resultado sigue mirando a ese nivel
  const [nivelAlEmpezar] = useState(perfil.nivel)
  const subir = useSubirNivel()
  const [subidas, setSubidas] = useState<CambioProgresion[]>([])
  const [logros, setLogros] = useState<Logro[]>([])
  // Segundos de descanso cambiados en esta sesión, por ejercicio anterior
  const ajustes = useRef<Record<string, number>>(borrador?.ajustes ?? {})
  // Un solo id por entreno y sin guardar dos veces a la vez: un doble toque no duplica la sesión (v0.5.1)
  const [idSesion] = useState(() => borrador?.sesion.id ?? nuevoId())
  const guardando = useRef(false)
  const [enCurso, setEnCurso] = useState(false)

  // Reloj del paso: cuándo empezó (descontando pausas) y tiempo acumulado por tipo de bloque
  const inicioPaso = useRef(borrador ? ahora : 0)
  const inicioSesion = useRef<string>(borrador?.sesion.inicio ?? '')
  const tiempos = useRef<TiemposSesion>(borrador ? { ...borrador.tiempos } : { fuerza: 0, circuito: 0, suave: 0 })
  const pausaDesde = useRef<number | null>(borrador && !terminadoAntes ? ahora : null)
  // Al seguir un entreno recuperado, se anuncia el paso en el que se quedó
  const porAnunciar = useRef(!!borrador && !terminadoAntes)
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
        const mancuerna = p.kg !== undefined ? `Pon la mancuerna a ${formatearPesa(p.kg)} kilos. ` : ''
        hablar(siguiente ? `${p.cambio && mancuerna ? '' : 'Descanso. '}${mancuerna}Después, ${nombreConVariante(ejercicio(siguiente.ejercicio), siguiente.variante)}` : 'Descanso')
      } else {
        const e = ejercicio(p.ejercicio)
        const cuanto = p.modo === 'reps' || p.modo === 'emom' ? `${p.objetivo}${p.porLados ? ' por lado' : ''}` : p.modo === 'segundos' ? `${p.objetivo} segundos` : 'al máximo'
        hablar(`${nombreConVariante(e, p.variante)}. ${cuanto}`)
      }
    },
    [hablar],
  )

  const irA = useCallback(
    (nuevo: number, registro?: SerieHecha, finPrevisto?: number) => {
      const t = Date.now()
      cambioPaso.current = t
      // En pausa, el paso acaba cuando empezó la pausa: la pausa no cuenta como tiempo de entreno (v0.5.1). Un paso
      // con cuenta atrás que termina solo cuenta como mucho su duración: el rato en otra app no suma (v0.7.1)
      const hasta = Math.min(pausado && pausaDesde.current !== null ? pausaDesde.current : t, finPrevisto ?? Infinity)
      const actual = pasos[indice]
      if (actual) tiempos.current[tipoTiempo(actual.bloqueTipo)] += Math.max(0, (hasta - inicioPaso.current) / 1000)
      if (registro) setSeries((s) => [...s, registro])
      setInfo(false)
      if (nuevo >= pasos.length) {
        inicioPaso.current = t
        setFase('fin')
        setPausado(false)
        pausaDesde.current = null
        pantallaEncendida(false)
        sonar('largo')
        hablar('Sesión terminada. Muy bien')
        return
      }
      inicioPaso.current = t
      // Saltar en pausa: el paso nuevo empieza ya en pausa, y al seguir no se adelanta su cuenta atrás
      if (pausado) pausaDesde.current = t
      setAhora(t)
      setIndice(nuevo)
      setCrono({ desde: null, acumulado: 0 })
      const p = pasos[nuevo]
      setReps(p.tipo === 'trabajo' ? p.objetivo : 0)
      avisado.current = new Set()
      anunciar(p, pasos.slice(nuevo + 1).find((x): x is PasoTrabajo => x.tipo === 'trabajo') ?? null)
    },
    [pasos, indice, pausado, sonar, hablar, anunciar],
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

  // Tictac: 4 veces por segundo, solo mientras haya cuenta atrás o cronómetro (v0.7.1: antes, en todos los pasos)
  const conReloj = duracion !== null || crono.desde !== null
  useEffect(() => {
    if (fase !== 'marcha' || pausado || !conReloj) return
    const t = window.setInterval(() => setAhora(Date.now()), 250)
    return () => window.clearInterval(t)
  }, [fase, pausado, conReloj])

  // Pitidos de los últimos segundos, cambio de lado y paso automático al terminar la cuenta atrás
  useEffect(() => {
    if (fase !== 'marcha' || pausado || !paso) return
    const una = (clave: string, f: () => void) => {
      if (avisado.current.has(clave)) return
      avisado.current.add(clave)
      f()
    }
    // Cronómetro de las pruebas (v0.11.0): 3 segundos para colocarse con un pitido cada uno y uno largo al arrancar
    if (paso.tipo === 'trabajo' && paso.modo === 'cronometro' && crono.desde !== null) {
      const falta = (crono.desde - ahora) / 1000
      if (falta > 0) una(`crono${crono.desde}-${Math.ceil(falta)}`, () => sonar('corto'))
      else una(`crono${crono.desde}-ya`, () => sonar('largo'))
    }
    if (restante === null) return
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
      const fin = inicioPaso.current + (duracion ?? 0) * 1000
      if (paso.tipo === 'descanso') {
        sonar('largo')
        irA(indice + 1, undefined, fin)
      } else if (paso.modo === 'segundos') {
        irA(indice + 1, registroDe(paso, paso.objetivo), fin)
      } else if (paso.modo === 'emom') {
        sonar('largo')
        irA(indice + 1, registroDe(paso, reps), fin)
      }
    }
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [ahora, fase, pausado])

  // Al salir de la pantalla, la pantalla vuelve a poder apagarse
  useEffect(() => () => pantallaEncendida(false), [])

  // Registro para saber qué pasa si se queda colgada (v0.14.0): las vueltas a la app durante el entreno y si la
  // pantalla se cierra a medias sin «Salir sin guardar» (por ejemplo, con el gesto de volver de iOS)
  const estado = useRef({ fase, indice, total: pasos.length, guardada: false, saliendo: false })
  estado.current = { ...estado.current, fase, indice, total: pasos.length, guardada: !!guardada }
  useEffect(() => {
    if (fase !== 'marcha') return
    let fueraDesde = 0
    const cambio = () => {
      if (document.visibilityState === 'hidden') {
        fueraDesde = Date.now()
        return
      }
      setAhora(Date.now())
      if (fueraDesde && Date.now() - fueraDesde > 20000) registrar('info', 'Vuelta a la app durante el entreno', { fuera_min: Math.round((Date.now() - fueraDesde) / 60000), paso: estado.current.indice, de: estado.current.total })
      fueraDesde = 0
    }
    document.addEventListener('visibilitychange', cambio)
    return () => document.removeEventListener('visibilitychange', cambio)
  }, [fase])
  useEffect(
    () => () => {
      const e = estado.current
      if (e.saliendo || e.guardada || e.fase === 'inicio') return
      registrar('aviso', 'Pantalla del entreno cerrada a medias', { fase: e.fase, paso: e.indice, de: e.total, min: Math.round((tiempos.current.fuerza + tiempos.current.circuito + tiempos.current.suave) / 60) })
    },
    [],
  )

  // Borrador en el iPhone a cada paso: si iOS cierra la app, Hoy ofrece seguir o guardar lo hecho (v0.5.1)
  useEffect(() => {
    if (fase === 'inicio' || guardada) return
    guardarBorrador({
      tipo: 'pesas',
      plantilla: plantillaId,
      corta,
      indice,
      fin: fase === 'fin',
      pasos,
      series,
      tiempos: { ...tiempos.current },
      ajustes: { ...ajustes.current },
      sesion: sesionActual(),
      guardado: Date.now(),
    })
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [fase, indice, series, pasos, corta, esfuerzo, guardada, terminadaAntes])

  const empezar = async () => {
    prepararAudio()
    vibrar()
    if (aMedias) {
      const ok = await confirmar({ titulo: 'Empezar de nuevo', texto: `Lo que tienes a medias de «${nombreBorrador(aMedias)}» se pierde: ${resumenBorrador(aMedias)}.`, aceptar: 'Empezar de nuevo', peligro: true })
      if (!ok) return
      registrar('info', 'Entreno a medias descartado al empezar otro', { tipo: aMedias.tipo })
    }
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
      // El toque de «Seguir» devuelve el sonido y la pantalla encendida (tras una llamada o al recuperar el entreno)
      prepararAudio()
      pantallaEncendida(true)
      if (porAnunciar.current) {
        porAnunciar.current = false
        anunciar(paso, siguienteTrabajo)
      }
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

  /** El paso acaba de cambiar: el toque es el segundo de un doble toque, o el fantasma de iOS */
  const recienCambiado = () => Date.now() - cambioPaso.current < 400

  const hecho = () => {
    if (!paso || paso.tipo !== 'trabajo' || recienCambiado()) return
    vibrar()
    reanudarAudio()
    if (paso.modo === 'cronometro') {
      const seg = Math.round(crono.acumulado + (crono.desde !== null ? Math.max(0, Date.now() - crono.desde) / 1000 : 0))
      irA(indice + 1, registroDe(paso, seg))
    } else if (paso.modo === 'segundos') {
      // Terminado antes: cuenta lo aguantado
      irA(indice + 1, registroDe(paso, Math.max(0, Math.round(transcurrido - PREPARADO))))
    } else irA(indice + 1, registroDe(paso, reps))
  }

  const saltar = () => {
    vibrar()
    reanudarAudio()
    irA(indice + 1)
  }

  /** El icono de saltar está en otro sitio: tocar después el botón principal no es un doble toque */
  const saltarConIcono = () => {
    saltar()
    cambioPaso.current = 0
  }

  /** Botón principal de los descansos y del EMOM: en el EMOM apunta las repeticiones del minuto (v0.7.1) */
  const siguiente = () => {
    if (!paso || recienCambiado()) return
    if (paso.tipo === 'trabajo' && paso.modo === 'emom') {
      vibrar()
      reanudarAudio()
      irA(indice + 1, registroDe(paso, reps))
    } else saltar()
  }

  const terminarAntes = async () => {
    const ok = await confirmar({ titulo: 'Terminar la sesión', texto: 'Se guarda lo que has hecho hasta ahora.', aceptar: 'Terminar y guardar' })
    // Si terminó sola mientras se confirmaba, ya está apuntada
    if (!ok || faseRef.current !== 'marcha') return
    const t = pausado && pausaDesde.current !== null ? pausaDesde.current : Date.now()
    if (paso) tiempos.current[tipoTiempo(paso.bloqueTipo)] += Math.max(0, (t - inicioPaso.current) / 1000)
    setTerminadaAntes(true)
    setPausado(false)
    pausaDesde.current = null
    setFase('fin')
    pantallaEncendida(false)
  }

  const salir = async () => {
    if (fase === 'marcha') {
      const ok = await confirmar({ titulo: 'Salir sin guardar', texto: 'Lo hecho en esta sesión no se guardará.', aceptar: 'Salir sin guardar', peligro: true })
      if (!ok) return
      registrar('info', 'Entreno abandonado sin guardar', { plantilla: plantilla.id, paso: indice })
      borrarBorrador()
    }
    estado.current.saliendo = true
    pantallaEncendida(false)
    cerrar()
  }

  /**
   * Rehace lo que queda de la sesión con el perfil nuevo (variante, molestia): mismos pasos, en el mismo orden,
   * con los descansos ya ajustados en esta sesión
   */
  const rehacer = (nuevo: Perfil) => {
    const rehechos = crearPasos(plantilla, { ...nuevo, suave, descansos: sumarDescansos(nuevo.descansos, ajustes.current) }, hoy)
    setPasos((ps) => {
      const r = [...ps.slice(0, indice), ...rehechos.slice(indice)]
      const antes = ps[indice]
      const ahora = r[indice]
      if (fase === 'marcha' && ahora?.tipo === 'trabajo' && (antes?.tipo !== 'trabajo' || antes.ejercicio !== ahora.ejercicio || antes.objetivo !== ahora.objetivo)) setReps(ahora.objetivo)
      return r
    })
  }

  const cambiarPerfil = async (op: (d: typeof db) => typeof db, descripcion: string): Promise<boolean> => {
    let nuevo: Perfil | null = null
    try {
      nuevo = op(db).perfil
    } catch (e) {
      avisar(e instanceof Error ? e.message : 'No se ha podido cambiar')
      return false
    }
    const error = await intentar(op, descripcion)
    if (error) {
      avisar(error)
      return false
    }
    if (nuevo) rehacer(nuevo)
    return true
  }

  const cambiarVariante = (ej: string, v: number) => void cambiarPerfil((d) => elegirVariante(d, ej, v), 'Variante elegida')

  const meMolesta = async (ej: string) => {
    const ok = await cambiarPerfil((d) => marcarMolestia(d, ej, hoy), 'Ejercicio que molesta')
    if (!ok) return
    setInfo(false)
    avisar(`Durante ${DIAS_MOLESTIA} días se cambia por algo más suave. Si el dolor sigue, consulta a un médico`)
  }

  const yaNoMolesta = (ej: string) => void cambiarPerfil((d) => quitarMolestia(d, ej), 'Molestia quitada')

  /** Más o menos descanso: este y los siguientes después del mismo ejercicio. Se recuerda al guardar */
  const ajustarDescanso = (delta: number) => {
    if (!paso || paso.tipo !== 'descanso' || paso.cambio || !paso.tras) return
    vibrar()
    const tras = paso.tras
    if (delta < 0 && paso.segundos <= DESCANSO_MIN) return
    ajustes.current = { ...ajustes.current, [tras]: (ajustes.current[tras] ?? 0) + delta }
    setPasos((ps) => ps.map((x, i) => (i >= indice && x.tipo === 'descanso' && !x.cambio && x.tras === tras ? { ...x, segundos: Math.max(DESCANSO_MIN, x.segundos + delta) } : x)))
  }

  const elegirCorta = (v: boolean) => {
    setCorta(v)
    setPasos(crearPasos(v ? recortar(completa) : completa, conSuave(perfil), hoy))
  }

  /** En suave: variantes y peso un paso por debajo y sin progresión (v0.7.0) */
  const elegirSuave = (v: boolean) => {
    setSuave(v)
    setPasos(crearPasos(plantilla, conSuave(perfil, v), hoy))
  }

  /** Al pasar de un chequeo bueno a uno flojo (o al revés), la sesión se pone en suave sola; se puede cambiar */
  const cambiarChequeo = (c: Chequeo) => {
    const flojo = (x: Chequeo) => consejoChequeo(x).consejo !== 'normal'
    if (flojo(c) !== flojo(chequeo)) elegirSuave(flojo(c))
    setChequeo(c)
  }

  const molestaAntes = async (ej: string) => {
    const ok = await confirmar({
      titulo: `¿Te molesta ${ejercicio(ej).nombre.toLowerCase()}?`,
      texto: `Durante ${DIAS_MOLESTIA} días se cambia por una variante más fácil o por otro ejercicio que no cargue la zona.`,
      aceptar: 'Me molesta',
    })
    if (ok) await meMolesta(ej)
  }

  const duracionTotal = Math.round(tiempos.current.fuerza + tiempos.current.circuito + tiempos.current.suave)
  const pesoKg = ultimoPeso(db.pesadas)?.kg ?? PESO_POR_DEFECTO

  const guardar = async () => {
    if (guardando.current) return
    guardando.current = true
    setEnCurso(true)
    try {
      await guardarSesionHecha()
    } finally {
      guardando.current = false
      setEnCurso(false)
    }
  }

  /** La sesión tal y como se guardaría ahora */
  const sesionActual = (): Sesion => {
    const programaActual = progresoPrograma(perfil, db.sesiones).programa
    const esDelPrograma = programaActual.sesiones.some((s) => s.id === plantilla.id)
    return {
      id: idSesion,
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
      // v0.5.1: antes nunca salía «Terminada antes» (el índice ya estaba al final al llegar aquí)
      incompleta: terminadaAntes && series.length < seriesDe(pasos),
      ...(corta ? { corta: true } : {}),
      ...(conChequeo ? { chequeo } : {}),
      ...(suave ? { suave: true } : {}),
      ...(descarga ? { descarga: true } : {}),
    }
  }

  const guardarSesionHecha = async () => {
    const s = sesionActual()
    const { cambios } = calcularProgresion(perfil, [...db.sesiones, s], s)
    const nuevos = nuevosCon(db, (d) => terminarSesion(d, s, ajustes.current), hoy)
    const { error, enDisco } = await intentarGuardar((d) => terminarSesion(d, s, ajustes.current), 'Sesión de fuerza guardada')
    if (error) return avisar(error)
    // Si iOS no ha dejado escribir, la sesión ya está en la app y se guarda sola: la pantalla no se bloquea y el
    // borrador sigue hasta que llegue al disco (v0.7.2)
    if (enDisco) borrarBorrador()
    else {
      cuandoEsteEnDisco(() => borrarBorradorSiEs(s.id))
      avisar(AVISO_SIN_DISCO, undefined, 6000)
    }
    registrar('info', 'Sesión guardada', { plantilla: plantilla.id, series: series.length, min: Math.round(duracionTotal / 60), corta, suave, descarga, subidas: cambios.length, descansos: Object.keys(ajustes.current).length, ...(enDisco ? {} : { en_disco: false }) })
    setSubidas(cambios)
    setLogros(nuevos)
    setGuardada(s)
  }

  // ---------------------------------------------------------------- Pantallas

  const base = 'fixed inset-0 z-30 flex flex-col bg-[#F2F2F7] px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] dark:bg-black'

  if (fase === 'inicio') {
    const minutos = Math.round(pasos.reduce((s, x) => s + segundosPaso(x), 0) / 60)
    const trabajos = pasos.filter((x): x is PasoTrabajo => x.tipo === 'trabajo')
    const bloques = plantilla.bloques.map((b, i) => ({ b, items: [...new Set(trabajos.filter((x) => x.bloque === i).map((x) => x.ejercicio))] }))
    const conMancuerna = trabajos.some((x) => x.kg !== null && ejercicio(x.ejercicio).grupo === 'mancuerna')
    return (
      <div className={`${base} overflow-y-auto`}>
        <div className="mx-auto w-full max-w-lg flex-1">
          <div className="flex min-h-11 items-center justify-between">
            <button className="-ml-2 flex min-h-11 items-center text-[17px] text-marca-700 dark:text-marca-500" onClick={cerrar}>
              <ChevronDown className="size-7" /> Cerrar
            </button>
          </div>
          <h1 className="mt-2 text-[28px] leading-tight font-bold tracking-tight">{plantilla.titulo}</h1>
          <p className="text-[17px] text-zinc-500">
            {plantilla.subtitulo}. Unos {minutos} minutos.
          </p>
          {aMedias && <AvisoAMedias borrador={aMedias} mismo={mismoAMedias} onGuardado={() => setAMedias(null)} />}
          {puedeCorta && (
            <div className="mt-4">
              <Segmentado
                etiqueta="Duración"
                valor={corta ? 'corta' : 'completa'}
                onCambio={(v) => elegirCorta(v === 'corta')}
                opciones={[
                  ['completa', `Completa, ${minutosCompleta} min`],
                  ['corta', `Corta, ${minutosCorta} min`],
                ]}
              />
              {corta && <p className="mt-1.5 px-1 text-[13px] text-zinc-500">La mitad de series y menos calentamiento. Cuenta como la sesión del programa.</p>}
            </div>
          )}
          {descarga && (
            <p className="mt-4 flex gap-2 rounded-2xl bg-white p-3 text-[15px] text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
              <BatteryLow className="mt-0.5 size-5 shrink-0 text-marca-600 dark:text-marca-500" />
              <span>Semana de descarga: menos series y el mismo peso, para recuperar. Cuenta como sesión del programa, pero no para subir en los ejercicios.</span>
            </p>
          )}
          {conChequeo && (
            <section className="mt-5" aria-label="Cómo llegas hoy">
              <h2 className="mb-1.5 px-1 text-[13px] font-medium text-zinc-500 uppercase">¿Cómo llegas hoy?</h2>
              <div className="lista divide-y divide-zinc-200/80 dark:divide-zinc-800">
                <div className="space-y-2 px-4 py-3">
                  <p className="text-[15px]">Has dormido</p>
                  <Segmentado<Chequeo['sueno']> etiqueta="Sueño" valor={chequeo.sueno} onCambio={(v) => cambiarChequeo({ ...chequeo, sueno: v })} opciones={[['bien', 'Bien'], ['regular', 'Regular'], ['mal', 'Mal']]} />
                </div>
                <div className="space-y-2 px-4 py-3">
                  <p className="text-[15px]">Energía</p>
                  <Segmentado<Chequeo['energia']> etiqueta="Energía" valor={chequeo.energia} onCambio={(v) => cambiarChequeo({ ...chequeo, energia: v })} opciones={[['alta', 'Mucha'], ['normal', 'Normal'], ['baja', 'Poca']]} />
                </div>
                <div className="space-y-2 px-4 py-3">
                  <p className="text-[15px]">¿Algo te molesta?</p>
                  <Segmentado etiqueta="Molestias" valor={chequeo.molestias ? 'si' : 'no'} onCambio={(v) => cambiarChequeo({ ...chequeo, molestias: v === 'si' })} opciones={[['no', 'No'], ['si', 'Sí']]} />
                </div>
                <FilaInterruptor texto="Hoy, más suave" nota="Variantes y peso un paso por debajo, sin subir repeticiones" activo={suave} onCambio={elegirSuave} />
              </div>
              {consejo.texto && <p className="mt-1.5 px-4 text-[13px] text-zinc-500">{consejo.texto}</p>}
              {chequeo.molestias && <p className="mt-1.5 px-4 text-[13px] text-zinc-500">Si es dolor, hoy mejor descansa. Si es una molestia, toca abajo el ejercicio que te molesta: durante {DIAS_MOLESTIA} días se cambia por algo más suave.</p>}
              {consejo.consejo === 'movilidad' && (
                <button className="boton-secundario mt-3 h-11 w-full rounded-xl text-[15px]" onClick={() => navegar(`/entreno/${PLANTILLA_MOVILIDAD}`, { replace: true })}>
                  Hacer movilidad en su lugar
                </button>
              )}
            </section>
          )}
          {conMancuerna && (
            <p className="mt-4 flex gap-2 rounded-2xl bg-white p-3 text-[15px] text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
              <Dumbbell className="mt-0.5 size-5 shrink-0 text-marca-600 dark:text-marca-500" />
              <span>Antes de cada ejercicio con mancuerna, la app te dice el peso. Al cambiarlo, comprueba que los discos quedan bien apretados.</span>
            </p>
          )}
          <div className="mt-5 space-y-4">
            {bloques.map(({ b, items }, i) => (
              <section key={i}>
                <h2 className="mb-1.5 px-1 text-[13px] font-medium text-zinc-500 uppercase">{b.titulo}</h2>
                <div className="lista divide-y divide-zinc-200/80 dark:divide-zinc-800">
                  {items.map((ej) => {
                    const primero = trabajos.find((x) => x.bloque === i && x.ejercicio === ej)!
                    const e = ejercicio(ej)
                    const cuantas = trabajos.filter((x) => x.bloque === i && x.ejercicio === ej).length
                    const contenido = (
                      <>
                        <Figura id={ej} className="size-12 shrink-0" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px] font-medium">{nombreConVariante(e, primero.variante)}</span>
                          <span className="block text-[13px] text-zinc-500">
                            {b.tipo === 'tiempo' ? `${primero.objetivo} s` : b.tipo === 'prueba' ? 'Al máximo' : `${cuantas} × ${textoObjetivo(primero)}`}
                            {primero.kg ? `, ${formatearPesa(primero.kg)} kg` : ''}
                          </span>
                          {primero.enLugarDe && <span className="block text-[13px] text-[#FF9500]">En lugar de {ejercicio(primero.enLugarDe).nombre.toLowerCase()}, que te molesta</span>}
                          {primero.porMolestia && <span className="block text-[13px] text-[#FF9500]">Variante más fácil: te molesta</span>}
                          {primero.masFacil && <span className="block text-[13px] text-zinc-500">Un paso más fácil: hoy, en suave</span>}
                        </span>
                      </>
                    )
                    // Con molestias en el chequeo, se toca el ejercicio que molesta (v0.7.0)
                    return chequeo.molestias && conChequeo ? (
                      <button key={ej} className="fila w-full text-left" onClick={() => void molestaAntes(ej)} aria-label={`Me molesta: ${e.nombre}`}>
                        {contenido}
                        <span className="shrink-0 text-[13px] text-marca-700 dark:text-marca-500">Me molesta</span>
                      </button>
                    ) : (
                      <div key={ej} className="fila">
                        {contenido}
                      </div>
                    )
                  })}
                </div>
              </section>
            ))}
          </div>
        </div>
        <div className="mx-auto mt-4 w-full max-w-lg space-y-3">
          <BotonMusica tipo={plantilla.id === PLANTILLA_MOVILIDAD ? 'movilidad' : 'fuerza'} />
          {/* Con esta misma sesión a medias, lo principal es seguirla (v0.14.0) */}
          {mismoAMedias && aMedias ? (
            <>
              <button className="boton-primario boton-grande h-16 w-full rounded-2xl text-[20px] font-semibold" onClick={() => seguirAMedias(aMedias, true)}>
                <Play className="size-6 fill-current" /> Seguir donde lo dejé
              </button>
              <button className="min-h-11 w-full text-[17px] text-marca-700 active:opacity-60 dark:text-marca-500" onClick={() => void empezar()}>
                Empezar de nuevo
              </button>
            </>
          ) : (
            <button className="boton-primario boton-grande h-16 w-full rounded-2xl text-[20px] font-semibold" onClick={() => void empezar()}>
              <Play className="size-6 fill-current" /> Empezar
            </button>
          )}
        </div>
      </div>
    )
  }

  if (fase === 'fin') {
    const kcal = kcalPesas(tiempos.current, pesoKg)
    const kg = kgMovidos({ series } as Sesion)
    const ejercicios = [...new Set(series.map((x) => x.ejercicio))]
    // Con mancuerna, primero más peso; con el peso máximo, la variante siguiente (v0.6.0)
    const ultimoKg = (ej: string) => series.findLast((x) => x.ejercicio === ej)?.kg ?? null
    // En suave o en descarga no se propone subir (v0.7.0)
    const sube = !!guardada && !!db.perfil && !suave && !descarga
    const pesos = sube ? ejercicios.map((ej) => ({ ej, kg: pesoSiguiente(db.perfil!, ej, ultimoKg(ej)) })).filter((x): x is { ej: string; kg: number } => x.kg !== null) : []
    const propuestas = sube
        ? ejercicios
            .filter((ej) => !pesos.some((x) => x.ej === ej))
            .map((ej) => ({ ej, v: varianteSiguiente(db.perfil!, ej) }))
            .filter((x): x is { ej: string; v: number } => x.v !== null)
        : []
    const pesaNueva = guardada && db.perfil ? sugerirPesa(db.perfil) : null
    const evaluacion = esPrueba(plantilla.id) ? evaluarMarcas(series, materialDe(perfil), nivelAlEmpezar) : null
    const subido = !!db.perfil && db.perfil.nivel !== nivelAlEmpezar
    return (
      <div className={`${base} overflow-y-auto`}>
        <div className="mx-auto w-full max-w-lg flex-1 space-y-5 pt-6">
          <h1 className="text-[34px] leading-tight font-bold tracking-tight">{guardada ? 'Guardada' : 'Sesión terminada'}</h1>
          <div className="tarjeta grid grid-cols-3 gap-3">
            <Cifra valor={formatearDuracion(duracionTotal)} texto="tiempo" />
            <Cifra valor={formatearNumero(kcal)} texto="kcal (estimadas)" />
            {kg > 0 ? <Cifra valor={formatearNumero(kg)} texto="kg movidos" /> : <Cifra valor={formatearNumero(series.length)} texto="series" />}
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
          {guardada && <TarjetaLogrosNuevos logros={logros} />}
          {guardada && subidas.length > 0 && (
            <div className="tarjeta space-y-1.5 text-[15px]">
              <p className="flex items-center gap-2 font-semibold">
                <TrendingUp className="size-5 text-[#34C759]" /> Para la próxima sesión
              </p>
              {subidas.map((c) => {
                const e = ejercicio(c.ejercicio)
                const n = Math.abs(c.a - c.de) * incrementoDe(e)
                const unidad = e.medida === 'segundos' ? 's' : e.porLados ? 'por lado' : 'repeticiones'
                return (
                  <p key={c.ejercicio}>
                    {e.nombre}: {c.a > c.de ? `${n} ${unidad} más` : `${n} ${unidad} menos, para recuperar la técnica`}
                  </p>
                )
              })}
            </div>
          )}
          {propuestas.map(({ ej, v }) => {
            const e = ejercicio(ej)
            return (
              <div key={ej} className="tarjeta space-y-2 text-[15px]">
                <p className="font-semibold">{e.nombre} ya te sale con margen</p>
                <p className="text-zinc-600 dark:text-zinc-400">Puedes pasar a la variante siguiente: {e.variantes?.[v].toLowerCase()}. Empezará con las repeticiones del programa.</p>
                <button
                  className="boton-secundario h-11 w-full rounded-xl"
                  onClick={async () => {
                    const error = await intentar((d) => elegirVariante(d, ej, v), 'Variante subida')
                    avisar(error ?? `Usarás: ${e.variantes?.[v]}`)
                  }}
                >
                  Pasar a la siguiente
                </button>
              </div>
            )
          })}
          {pesos.map(({ ej, kg: nuevoKg }) => {
            const e = ejercicio(ej)
            return (
              <div key={ej} className="tarjeta space-y-2 text-[15px]">
                <p className="font-semibold">{e.nombre} ya te sale con margen</p>
                <p className="text-zinc-600 dark:text-zinc-400">Sube la mancuerna a {textoKg(nuevoKg)}. Empezará con las repeticiones del programa.</p>
                <button
                  className="boton-secundario h-11 w-full rounded-xl"
                  onClick={async () => {
                    const error = await intentar((d) => subirKgMancuerna(d, ej, nuevoKg, new Date().toISOString()), 'Peso de mancuerna subido')
                    avisar(error ?? `${e.nombre}: ${textoKg(nuevoKg)}`)
                  }}
                >
                  Subir a {textoKg(nuevoKg)}
                </button>
              </div>
            )
          })}
          {pesaNueva && (
            <div className="tarjeta space-y-1 text-[15px]">
              {perfil.material === 'mancuerna' ? (
                <>
                  <p className="font-semibold">Es buen momento para la pesa rusa de {pesaNueva} kg</p>
                  <p className="text-zinc-600 dark:text-zinc-400">Las piernas o la cadera ya van al máximo con tu mancuerna. Cuando la compres, cámbialo en Ajustes, Nivel y material.</p>
                </>
              ) : (
                <>
                  <p className="font-semibold">Te vendría bien una pesa de {pesaNueva} kg</p>
                  <p className="text-zinc-600 dark:text-zinc-400">Las piernas y la cadera ya van al máximo con la tuya. Si la compras, añádela en Ajustes y la app la usará en los ejercicios pesados.</p>
                </>
              )}
            </div>
          )}
          {esPrueba(plantilla.id) && series.length > 0 && (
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
          {evaluacion && series.length > 0 && (
            <div className="tarjeta space-y-2">
              <p className="text-[17px] font-semibold">{evaluacion.lista ? `Ya puedes pasar a ${nombreNivel(evaluacion.a)}` : `Para pasar a ${nombreNivel(evaluacion.a)}`}</p>
              <FilasMarcas subida={evaluacion} conPrueba />
              {subido ? (
                <p className="text-[15px] text-zinc-600 dark:text-zinc-400">Ahora estás en el nivel {nombreNivel(db.perfil!.nivel)}.</p>
              ) : evaluacion.lista ? (
                guardada ? (
                  <button className="boton-primario h-12 w-full rounded-xl text-[17px] font-semibold" onClick={() => void subir(db.perfil!)}>
                    Subir a {nombreNivel(evaluacion.a)}
                  </button>
                ) : (
                  <p className="text-[13px] text-zinc-500">Guarda la prueba y podrás subir de nivel.</p>
                )
              ) : (
                <p className="text-[13px] text-zinc-500">Cuando llegues a todas, la app te propone subir. La prueba toca al empezar y al terminar cada programa.</p>
              )}
            </div>
          )}
        </div>
        <div className="mx-auto mt-4 w-full max-w-lg">
          {guardada ? (
            <button className="boton-primario boton-grande h-16 w-full rounded-2xl text-[20px] font-semibold" onClick={() => navegar('/', { replace: true })}>
              Listo
            </button>
          ) : (
            <button className="boton-primario boton-grande h-16 w-full rounded-2xl text-[20px] font-semibold disabled:opacity-60" disabled={enCurso} onClick={() => void guardar()}>
              {enCurso ? 'Guardando…' : 'Guardar'}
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
    <div className={`${base} ${grande ? 'a-dos-metros' : ''}`}>
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col">
        {/* Barra superior: salir, progreso, «A dos metros» y terminar */}
        <div className="flex min-h-11 items-center gap-3">
          <button aria-label="Salir sin guardar" className="-ml-2 grid size-11 place-items-center" onClick={() => void salir()}>
            <X className="size-6 text-zinc-500" />
          </button>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
            <div className="h-full rounded-full bg-marca-600 transition-[width] dark:bg-marca-500" style={{ width: `${progreso * 100}%` }} />
          </div>
          <button aria-label="A dos metros" aria-pressed={grande} className={`-mr-1 grid size-11 place-items-center rounded-full ${grande ? 'text-marca-700 dark:text-marca-500' : 'text-zinc-500'}`} onClick={() => guardarADosMetros(!grande)}>
            <ALargeSmall className="size-6" />
          </button>
          <button className="boton-texto min-h-11 px-1" onClick={() => void terminarAntes()}>
            Terminar
          </button>
        </div>

        {paso.tipo === 'descanso' ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
            <p className={`font-semibold text-zinc-500 uppercase ${grande ? 'text-[22px]' : 'text-[17px]'}`}>{paso.cambio ? 'Prepárate' : 'Descanso'}</p>
            <Reloj valor={restante ?? 0} fraccion={anillo ?? 0} enorme={grande} />
            {paso.kg !== undefined && (
              <p className="flex items-center gap-2 rounded-2xl bg-marca-50 px-4 py-2.5 text-[20px] font-semibold text-marca-700 dark:bg-marca-900/50 dark:text-marca-300">
                <Dumbbell className="size-6" /> Pon la mancuerna a {textoKg(paso.kg)}
              </p>
            )}
            {!paso.cambio && paso.tras && (
              <div className="flex flex-col items-center gap-1">
                <div className="flex gap-3">
                  <button className="boton-secundario h-11 min-w-20 rounded-full px-4 text-[17px]" aria-label={`${PASO_DESCANSO} segundos menos de descanso`} disabled={paso.segundos <= DESCANSO_MIN} onClick={() => ajustarDescanso(-PASO_DESCANSO)}>
                    −{PASO_DESCANSO} s
                  </button>
                  <button className="boton-secundario h-11 min-w-20 rounded-full px-4 text-[17px]" aria-label={`${PASO_DESCANSO} segundos más de descanso`} onClick={() => ajustarDescanso(PASO_DESCANSO)}>
                    +{PASO_DESCANSO} s
                  </button>
                </div>
                {(ajustes.current[paso.tras] ?? 0) !== 0 && <p className="text-[13px] text-zinc-500">Se recordará para la próxima vez</p>}
              </div>
            )}
            {siguienteTrabajo && (
              <div className="flex items-center gap-3 rounded-2xl bg-white p-3 text-left dark:bg-zinc-900">
                <Figura id={siguienteTrabajo.ejercicio} className="size-16 shrink-0" postura="a" />
                <div>
                  <p className={`text-zinc-500 ${grande ? 'text-[15px]' : 'text-[13px]'}`}>Después</p>
                  <p className={`font-semibold ${grande ? 'text-[24px] leading-tight' : 'text-[17px]'}`}>{nombreConVariante(ejercicio(siguienteTrabajo.ejercicio), siguienteTrabajo.variante)}</p>
                  <p className={`text-zinc-500 ${grande ? 'text-[18px]' : 'text-[15px]'}`}>
                    {textoObjetivo(siguienteTrabajo)}
                    {siguienteTrabajo.kg ? `, ${formatearPesa(siguienteTrabajo.kg)} kg` : ''}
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
            pausado={pausado}
            grande={grande}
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
              disabled={pausado || (paso.modo === 'cronometro' && crono.acumulado === 0 && (crono.desde === null || ahora < crono.desde))}
            >
              {paso.modo === 'segundos' ? 'Terminar ya' : paso.modo === 'cronometro' ? 'Guardar' : 'Hecho'}
            </button>
          ) : (
            <button className="boton-secundario boton-grande h-16 flex-1 rounded-2xl text-[18px] font-semibold" onClick={siguiente} disabled={pausado}>
              {paso.tipo === 'descanso' ? 'Saltar descanso' : 'Siguiente minuto'}
            </button>
          )}
          <button aria-label="Saltar este paso" className="grid size-14 shrink-0 place-items-center rounded-full bg-white dark:bg-zinc-900" onClick={saltarConIcono}>
            <SkipForward className="size-6" />
          </button>
        </div>
        {pausado && <p className="mt-2 text-center text-[15px] font-semibold text-marca-700 dark:text-marca-500">En pausa</p>}
      </div>

      {paso.tipo === 'trabajo' && (
        <HojaTecnica
          abierta={info}
          paso={paso}
          molesta={molestiaActiva(db.perfil?.molestias, paso.enLugarDe ?? paso.ejercicio, hoy)}
          elegida={varianteDe(ejercicio(paso.ejercicio), perfil.variantes)}
          onCerrar={() => setInfo(false)}
          onVariante={(v) => cambiarVariante(paso.ejercicio, v)}
          onMolesta={() => void meMolesta(paso.ejercicio)}
          onYaNo={() => yaNoMolesta(paso.enLugarDe ?? paso.ejercicio)}
        />
      )}
    </div>
  )
}

function estimarMin(pasos: Paso[]): number {
  return Math.max(1, Math.round(pasos.reduce((s, x) => s + segundosPaso(x), 0) / 60))
}

function Cifra({ valor, texto }: { valor: string; texto: string }) {
  return (
    <div>
      <p className="cifras text-[22px] font-semibold">{valor}</p>
      <p className="text-[13px] text-zinc-500">{texto}</p>
    </div>
  )
}

function Reloj({ valor, fraccion, pequeno = false, enorme = false }: { valor: number; fraccion: number; pequeno?: boolean; enorme?: boolean }) {
  const r = 44
  const c = 2 * Math.PI * r
  return (
    <div className={`relative ${pequeno ? 'size-28' : enorme ? 'size-72' : 'size-56'}`}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="6" className="stroke-zinc-200 dark:stroke-zinc-800" />
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="6" strokeLinecap="round" className="anillo stroke-marca-600 dark:stroke-marca-500" strokeDasharray={c} strokeDashoffset={c * (1 - fraccion)} />
      </svg>
      <span className={`cifras absolute inset-0 grid place-items-center font-semibold ${pequeno ? 'text-[28px]' : enorme ? 'text-[84px]' : 'text-6xl'}`}>{formatearReloj(Math.ceil(valor))}</span>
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
  pausado,
  grande,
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
  pausado: boolean
  /** «A dos metros» (v0.11.0) */
  grande: boolean
  onInfo: () => void
}) {
  const e = ejercicio(paso.ejercicio)
  const segCrono = crono.acumulado + (crono.desde !== null ? Math.max(0, ahora - crono.desde) / 1000 : 0)
  // Cuenta atrás para colocarse antes de que arranque el cronómetro (v0.11.0)
  const preparandoCrono = crono.desde !== null && ahora < crono.desde
  return (
    <div className="flex flex-1 flex-col">
      <p className={`mt-2 text-center font-semibold text-zinc-500 uppercase ${grande ? 'text-[15px]' : 'text-[13px]'}`}>
        {paso.bloqueTitulo}. {paso.posicion}
      </p>
      <button onClick={onInfo} className={`relative mx-auto my-1 aspect-square w-full ${grande ? 'max-w-[min(56vw,220px)]' : 'max-w-[min(84vw,340px)]'}`} aria-label="Ver técnica">
        <Figura id={paso.ejercicio} animar className="size-full" etiqueta={e.nombre} />
        <span className="absolute top-1 right-0 flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[13px] font-medium text-marca-700 shadow-sm dark:bg-zinc-800/90 dark:text-marca-400">
          <Info className="size-4" /> Técnica
        </span>
      </button>
      <h1 className={`text-center leading-tight font-bold ${grande ? 'text-[36px]' : 'text-[26px]'}`}>{nombreConVariante(e, paso.variante)}</h1>
      <p className={`mt-1 text-center text-zinc-500 ${grande ? 'text-[22px] font-semibold' : 'text-[17px]'}`}>
        {paso.kg ? <span className="font-semibold text-zinc-800 dark:text-zinc-200">{formatearPesa(paso.kg)} kg. </span> : null}
        {textoObjetivo(paso)}
      </p>
      <div className="flex flex-1 items-center justify-center py-3">
        {paso.modo === 'reps' || paso.modo === 'maximo' ? (
          <div className="w-full max-w-xs">
            <Contador valor={reps} onCambio={setReps} min={0} max={200} etiqueta="repeticiones" grande enorme={grande} />
            <p className="mt-1 text-center text-[13px] text-zinc-500">{paso.modo === 'maximo' ? 'Apunta las que te han salido bien' : 'Si no salen todas, ajusta antes de pulsar Hecho'}</p>
          </div>
        ) : paso.modo === 'emom' ? (
          <div className="flex w-full max-w-xs flex-col items-center gap-2">
            <Reloj valor={restante ?? 0} fraccion={anillo ?? 0} pequeno={!grande} />
            <Contador valor={reps} onCambio={setReps} min={0} max={100} etiqueta="repeticiones" grande={grande} />
            <p className="text-center text-[13px] text-zinc-500">Haz las repeticiones y descansa lo que quede del minuto</p>
          </div>
        ) : paso.modo === 'cronometro' ? (
          <div className="flex flex-col items-center gap-3">
            {preparandoCrono ? (
              <>
                <p className={`font-semibold text-zinc-500 uppercase ${grande ? 'text-[22px]' : 'text-[17px]'}`}>Prepárate</p>
                <p className={`cifras leading-none font-semibold ${grande ? 'text-[120px]' : 'text-7xl'}`}>{Math.ceil(((crono.desde ?? ahora) - ahora) / 1000)}</p>
              </>
            ) : (
              <p className={`cifras font-semibold ${grande ? 'text-[96px] leading-none' : 'text-7xl'}`}>{formatearReloj(segCrono)}</p>
            )}
            <button
              className="boton-secundario h-12 rounded-full px-6 text-[17px]"
              // En pausa no se arranca: al seguir, la pausa se descuenta y se perdería lo aguantado (v0.7.1)
              disabled={pausado}
              onClick={() => {
                vibrar()
                // Al arrancar, PREPARADO segundos para colocarse; parar durante la cuenta atrás no suma nada
                setCrono(crono.desde === null ? { desde: Date.now() + PREPARADO * 1000, acumulado: crono.acumulado } : { desde: null, acumulado: segCrono })
              }}
            >
              {crono.desde === null ? (crono.acumulado ? 'Seguir' : 'Empezar') : 'Parar'}
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-1">
            {preparando ? (
              <>
                <p className={`font-semibold text-zinc-500 uppercase ${grande ? 'text-[22px]' : 'text-[17px]'}`}>Prepárate</p>
                <p className={`cifras leading-none font-semibold ${grande ? 'text-[120px]' : 'text-7xl'}`}>{Math.ceil((restante ?? 0) - paso.objetivo)}</p>
              </>
            ) : (
              <Reloj valor={restante ?? 0} fraccion={paso.duracion ? (restante ?? 0) / paso.duracion : 0} pequeno={!grande} />
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function HojaTecnica({
  abierta,
  paso,
  molesta,
  elegida,
  onCerrar,
  onVariante,
  onMolesta,
  onYaNo,
}: {
  abierta: boolean
  paso: PasoTrabajo
  molesta: boolean
  /** La variante elegida en el perfil; en suave, hoy se hace la anterior (v0.7.1) */
  elegida: number | null
  onCerrar: () => void
  onVariante: (v: number) => void
  onMolesta: () => void
  onYaNo: () => void
}) {
  const e = ejercicio(paso.ejercicio)
  const rebajada = !!paso.masFacil && elegida !== null && elegida !== paso.variante
  return (
    <Hoja abierta={abierta} titulo={e.nombre} onCerrar={onCerrar} listo="Listo">
      <div className="space-y-4">
        {paso.enLugarDe && <p className="rounded-xl bg-amber-100 px-3 py-2 text-[13px] text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">En lugar de {ejercicio(paso.enLugarDe).nombre.toLowerCase()}, que te molesta.</p>}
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
                  {(rebajada ? elegida : paso.variante) === i && <span className="text-[15px] font-semibold text-marca-700 dark:text-marca-500">{rebajada ? 'La tuya' : 'Ahora'}</span>}
                  {rebajada && paso.variante === i && <span className="text-[15px] text-zinc-500">Hoy</span>}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[13px] text-zinc-500">{rebajada ? 'Hoy, en suave, se hace la anterior a la tuya. La que elijas se queda para las próximas sesiones.' : 'Se queda elegida para las próximas sesiones.'}</p>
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
        {molesta ? (
          <button className="boton-secundario h-11 w-full rounded-xl" onClick={onYaNo}>
            Ya no me molesta
          </button>
        ) : (
          paso.bloqueTipo !== 'prueba' && (
            <div>
              <button className="boton-secundario h-11 w-full rounded-xl text-[#FF3B30]" onClick={onMolesta}>
                Me molesta
              </button>
              <p className="mt-1.5 text-[13px] text-zinc-500">Durante {DIAS_MOLESTIA} días se cambia por una variante más fácil o por un ejercicio que no cargue esa zona. Si es dolor, para y consulta a un médico.</p>
            </div>
          )
        )}
      </div>
    </Hoja>
  )
}
