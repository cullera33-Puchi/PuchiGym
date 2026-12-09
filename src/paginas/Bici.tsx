import { ALargeSmall, ChevronDown, Pause, Play, RotateCw, Square } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useVolver } from '../componentes/navegacion'
import { AvisoAMedias, useCerrar, useSeguirAMedias } from '../componentes/AMedias'
import { BarraNavegacion, Contador, Grupo } from '../componentes/comunes'
import { FilaInterruptor, Segmentado, useInterfaz } from '../componentes/Interfaz'
import { nuevosCon, TarjetaLogrosNuevos } from '../componentes/Logros'
import { BotonMusica } from '../componentes/Musica'
import { cuandoEsteEnDisco } from '../datos/almacen'
import { AVISO_SIN_DISCO, intentarGuardar, useDatos } from '../datos/ProveedorDatos'
import { actualizarPerfil, guardarFtp, guardarSesion, nuevoId } from '../datos/operaciones'
import { biciGuiada, COMODO_FTP, duracionBici, faseEn, ftpDe, MAX_LIBRE_MIN, pruebaCompleta, redondearVatios, TEXTO_INTENSIDAD, vatiosMediosFtp, vatiosMediosObjetivo, vatiosMediosPrueba, vatiosObjetivo, zonaDe, zonasFtp, type BiciGuiada, type Fase } from '../lib/bici'
import { BICI_KCAL_MAX, BICI_MINUTOS, BICI_VATIOS, kcalBici, kcalSesionBici } from '../lib/calorias'
import { borrarBorrador, borrarBorradorSiEs, guardarBorrador, leerBorrador, nombreBorrador, resumenBorrador, type BorradorBici } from '../lib/enCurso'
import { diaLocal, hoyIso, sumarDias } from '../lib/fechas'
import { formatearNumero, formatearReloj, leerNumero } from '../lib/formato'
import { vibrar } from '../lib/haptica'
import { registrar } from '../lib/registro'
import { guardarADosMetros, guardarGiro, siguienteGiro, useADosMetros, useApaisado, useGiro, type Giro } from '../lib/pantalla'
import { decir, pantallaEncendida, pitar, prepararAudio } from '../lib/sonido'
import type { BaseDatos, Esfuerzo, Perfil, Sesion } from '../lib/tipos'
import type { Logro } from '../lib/logros'

const COLOR: Record<Fase['intensidad'], string> = { suave: '#34C759', moderado: '#FF9500', fuerte: '#FF3B30', maximo: '#AF52DE' }

/** Perfil de la sesión: una barra por fase, de alto según la intensidad */
function PerfilFases({ fases, hasta, bajo = false }: { fases: Fase[]; hasta?: number; bajo?: boolean }) {
  const total = fases.reduce((s, f) => s + f.segundos, 0)
  const alto = { suave: 35, moderado: 65, fuerte: 100, maximo: 100 }
  return (
    <div className={`relative flex items-end gap-px ${bajo ? 'h-9' : 'h-16'}`} aria-hidden>
      {fases.map((f, i) => (
        <div key={i} className="rounded-t-[3px]" style={{ width: `${(f.segundos / total) * 100}%`, height: `${alto[f.intensidad]}%`, background: COLOR[f.intensidad], opacity: 0.85 }} />
      ))}
      {hasta !== undefined && <div className="absolute inset-y-0 w-0.5 rounded bg-zinc-900 dark:bg-white" style={{ left: `${Math.min(100, (hasta / total) * 100)}%` }} />}
    </div>
  )
}

export function BiciGuiadaPagina() {
  const { id = '' } = useParams()
  const [buscar] = useSearchParams()
  const db = useDatos()
  const b = biciGuiada(id)
  // «Seguir» desde Hoy o desde el aviso de la pantalla de inicio: la sesión que iOS cerró a medias, si es esta
  const seguir = buscar.get('seguir') === '1'
  const borrador = useMemo(() => {
    const x = seguir ? leerBorrador() : null
    return x?.tipo === 'bici' && x.bici === id ? x : null
  }, [seguir, id])
  if (!b || !db.perfil) return <Navigate to="/" replace />
  return <Reproductor key={`${id}${seguir ? '-seguir' : ''}`} bici={b} perfil={db.perfil} borrador={borrador} />
}

type Fase_ = 'inicio' | 'marcha' | 'fin'

function Reproductor({ bici, perfil, borrador }: { bici: BiciGuiada; perfil: Perfil; borrador: BorradorBici | null }) {
  const cerrar = useCerrar()
  const { avisar, confirmar } = useInterfaz()
  // Otra sesión (o esta) a medias: se avisa en la pantalla de inicio y al empezar se confirma (v0.7.1)
  const [aMedias, setAMedias] = useState(() => (borrador ? null : leerBorrador()))
  const mismoAMedias = aMedias?.tipo === 'bici' && aMedias.bici === bici.id
  const seguirAMedias = useSeguirAMedias()
  const ref = perfil.vatios_comodos
  const total = duracionBici(bici)
  // Con borrador, la cuenta sigue con la hora real desde que se empezó: el pedaleo siguió aunque la app se cerrara
  const [fase, setFase] = useState<Fase_>(borrador ? (borrador.hecho !== null ? 'fin' : 'marcha') : 'inicio')
  const faseRef = useRef(fase)
  faseRef.current = fase
  const [ahora, setAhora] = useState(() => Date.now())
  const [pausado, setPausado] = useState(borrador?.pausaDesde != null && borrador.hecho === null)
  const inicio = useRef(borrador?.inicioMs ?? 0)
  const inicioIso = useRef(borrador?.inicioIso ?? '')
  const pausaDesde = useRef<number | null>(borrador?.pausaDesde ?? null)
  const avisado = useRef(new Set<string>())
  const [hecho, setHecho] = useState(borrador?.hecho ?? 0)
  // Un solo id por sesión, también en el borrador: si se guarda dos veces (al recuperarla), no se duplica (v0.7.2)
  const [idSesion] = useState(() => borrador?.sesion_id ?? nuevoId())

  /** Borrador en el iPhone: si iOS cierra la app, Hoy ofrece seguir (v0.5.1) */
  const apuntarBorrador = useCallback(
    (segundosHechos: number | null) =>
      guardarBorrador({
        tipo: 'bici',
        bici: bici.id,
        nombre: bici.nombre,
        inicioMs: inicio.current,
        inicioIso: inicioIso.current,
        pausaDesde: pausaDesde.current,
        hecho: segundosHechos,
        sesion_id: idSesion,
        guardado: Date.now(),
      }),
    [bici.id, bici.nombre, idSesion],
  )

  const transcurrido = fase === 'marcha' ? Math.max(0, ((pausado && pausaDesde.current ? pausaDesde.current : ahora) - inicio.current) / 1000) : hecho
  const { indice, restante } = faseEn(bici.fases, transcurrido)
  const actual = bici.fases[indice]
  const siguiente = bici.fases[indice + 1]

  // Sin voz para ver una serie y en la libre (v0.11.0): no tapa la serie y no hay fases que anunciar
  const conVoz = perfil.voz && !bici.serie && !bici.libre
  const hablar = useCallback((t: string) => conVoz && decir(t), [conVoz])
  const aDosMetros = useADosMetros()
  const giro = useGiro()
  const apaisado = useApaisado()
  const sonar = useCallback((t: 'corto' | 'largo') => perfil.sonido && pitar(t), [perfil.sonido])

  const terminar = useCallback(
    (segundos: number) => {
      setHecho(Math.round(segundos))
      setFase('fin')
      pantallaEncendida(false)
      apuntarBorrador(Math.round(segundos))
    },
    [apuntarBorrador],
  )

  useEffect(() => {
    if (fase !== 'marcha' || pausado) return
    const t = window.setInterval(() => setAhora(Date.now()), 250)
    return () => window.clearInterval(t)
  }, [fase, pausado])

  // Avisos al cambiar de fase y fin de la sesión
  useEffect(() => {
    if (fase !== 'marcha' || pausado) return
    const una = (k: string, f: () => void) => {
      if (!avisado.current.has(k)) {
        avisado.current.add(k)
        f()
      }
    }
    if (transcurrido >= total) {
      sonar('largo')
      hablar('Sesión terminada')
      terminar(total)
      return
    }
    if (!bici.libre)
      una(`fase${indice}`, () => {
        if (indice > 0) sonar('largo')
        hablar(`${TEXTO_INTENSIDAD[actual.intensidad].nombre}. ${vatiosObjetivo(actual.intensidad, ref, perfil.ftp)} vatios`)
      })
    const s = Math.ceil(restante)
    if (siguiente && s <= 3 && s >= 1) una(`cuenta${indice}-${s}`, () => sonar('corto'))
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [ahora, fase, pausado])

  useEffect(() => () => pantallaEncendida(false), [])

  // Al volver a la app (por ejemplo, desde la serie), la pantalla se pone al día enseguida, sin esperar al
  // reloj, y la vuelta queda en el registro para saber qué pasa si algo se queda parado (v0.7.2)
  useEffect(() => {
    if (fase !== 'marcha') return
    let fueraDesde = 0
    const cambio = () => {
      if (document.visibilityState === 'hidden') {
        fueraDesde = Date.now()
        return
      }
      setAhora(Date.now())
      if (fueraDesde && Date.now() - fueraDesde > 20000) registrar('info', 'Vuelta a la app durante la bici', { fuera_min: Math.round((Date.now() - fueraDesde) / 60000) })
      fueraDesde = 0
    }
    document.addEventListener('visibilitychange', cambio)
    return () => document.removeEventListener('visibilitychange', cambio)
  }, [fase])

  const empezar = async () => {
    prepararAudio()
    vibrar()
    if (aMedias) {
      const ok = await confirmar({ titulo: 'Empezar de nuevo', texto: `Lo que tienes a medias de «${nombreBorrador(aMedias)}» se pierde: ${resumenBorrador(aMedias)}.`, aceptar: 'Empezar de nuevo', peligro: true })
      if (!ok) return
      registrar('info', 'Entreno a medias descartado al empezar otro', { tipo: aMedias.tipo })
    }
    pantallaEncendida(true)
    inicio.current = Date.now()
    inicioIso.current = new Date().toISOString()
    avisado.current = new Set()
    setAhora(Date.now())
    setFase('marcha')
    apuntarBorrador(null)
    registrar('info', bici.libre ? 'Bici libre empezada' : 'Bici guiada empezada', { sesion: bici.id })
  }

  const pausar = () => {
    vibrar()
    if (pausado) {
      prepararAudio()
      pantallaEncendida(true)
      inicio.current += Date.now() - (pausaDesde.current ?? Date.now())
      pausaDesde.current = null
      setPausado(false)
      setAhora(Date.now())
    } else {
      pausaDesde.current = Date.now()
      setPausado(true)
      window.speechSynthesis?.cancel()
    }
    apuntarBorrador(null)
  }

  const terminarAntes = async () => {
    const ok = await confirmar(
      bici.libre
        ? { titulo: 'Terminar la bici', texto: 'Después apuntas los vatios medios que marca la bici.', aceptar: 'Terminar' }
        : { titulo: 'Terminar la sesión', texto: 'Se apunta el tiempo que llevas.', aceptar: 'Terminar' },
    )
    // Con la hora del toque en «Terminar», no la de antes de abrir la confirmación; si terminó sola, ya está apuntada
    if (!ok || faseRef.current !== 'marcha') return
    const t = pausado && pausaDesde.current ? pausaDesde.current : Date.now()
    terminar(Math.min(total, Math.max(0, (t - inicio.current) / 1000)))
  }

  const base = 'fixed inset-0 z-30 flex flex-col bg-[#F2F2F7] px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] dark:bg-black'

  if (fase === 'inicio')
    return (
      <div className={`${base} overflow-y-auto`}>
        <div className="mx-auto w-full max-w-lg flex-1">
          <button className="-ml-2 flex min-h-11 items-center text-[17px] text-marca-700 dark:text-marca-500" onClick={cerrar}>
            <ChevronDown className="size-7" /> Cerrar
          </button>
          <h1 className="mt-2 text-[28px] leading-tight font-bold tracking-tight">{bici.nombre}</h1>
          <p className="text-[17px] text-zinc-500">{bici.descripcion}</p>
          {aMedias && <AvisoAMedias borrador={aMedias} mismo={mismoAMedias} onGuardado={() => setAMedias(null)} />}
          {!bici.libre && (
            <div className="tarjeta mt-5">
              <PerfilFases fases={bici.fases} />
            </div>
          )}
          {(bici.serie || bici.libre) && (
            <p className="mt-5 rounded-2xl bg-white p-3 text-[15px] text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
              {bici.serie
                ? 'Sin voz, para no tapar la serie. Puedes irte a la app de la serie: el tiempo sigue contando, aunque con otra app delante el iPhone no deja sonar los pitidos. Al volver, la pantalla te dice en grande en qué fase vas, cuánto queda y qué viene después.'
                : `Puedes irte a la app de la serie: el tiempo sigue contando. Al volver, toca Terminar. Si se te olvida, a las ${MAX_LIBRE_MIN / 60} horas se para sola.`}
            </p>
          )}
          {bici.ftp && (
            <p className="mt-5 rounded-2xl bg-white p-3 text-[15px] text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
              Prueba exigente: hazla descansado y cuando ya aguantes 30 minutos seguidos. Empieza los 20 minutos un poco por debajo de lo que creas y sube en los últimos 5 si te queda fuerza. Lo que cuenta es la media.
            </p>
          )}
          {bici.libre ? (
            <Grupo titulo="Tu referencia" className="mt-5" pie="A ritmo cómodo puedes hablar sin esfuerzo. Lo cambias en Entrenar, Bici.">
              <div className="fila">
                <span className="flex-1 text-[17px]">Ritmo cómodo</span>
                <span className="cifras text-[17px] font-semibold">{ref} W</span>
              </div>
            </Grupo>
          ) : (
          <Grupo
            titulo="Vatios de cada ritmo"
            pie={bici.ftp && !perfil.ftp ? `Salen de tu ritmo cómodo, ${ref} W. Los del máximo son solo una referencia para empezar.` : `Salen de tu ritmo cómodo, ${ref} W. Lo puedes cambiar en Entrenar, Bici.`}
            className="mt-5"
          >
            {(['suave', 'moderado', 'fuerte', 'maximo'] as const)
              .filter((i) => bici.fases.some((f) => f.intensidad === i))
              .map((i) => (
                <div key={i} className="fila">
                  <span className="size-3 shrink-0 rounded-full" style={{ background: COLOR[i] }} />
                  <span className="flex-1">
                    <span className="block text-[17px]">{TEXTO_INTENSIDAD[i].nombre}</span>
                    <span className="block text-[13px] text-zinc-500">{TEXTO_INTENSIDAD[i].como}</span>
                  </span>
                  <span className="cifras text-[17px] font-semibold">{vatiosObjetivo(i, ref, perfil.ftp)} W</span>
                </div>
              ))}
          </Grupo>
          )}
        </div>
        <div className="mx-auto mt-4 w-full max-w-lg space-y-3">
          <BotonMusica tipo="bici" />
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

  if (fase === 'fin') return <FinBici base={base} bici={bici} perfil={perfil} segundos={hecho} inicioIso={inicioIso.current} idSesion={idSesion} onAviso={avisar} />

  const vatios = vatiosObjetivo(actual.intensidad, ref, perfil.ftp)
  // Con FTP, la zona de potencia de cada fase (v0.7.0)
  const zona = perfil.ftp && !bici.libre ? zonaDe(vatios, perfil.ftp) : null
  const datos: DatosMarcha = {
    libre: !!bici.libre,
    nombre: TEXTO_INTENSIDAD[actual.intensidad].nombre,
    color: COLOR[actual.intensidad],
    vatios,
    como: TEXTO_INTENSIDAD[actual.intensidad].como,
    zona: zona ? `Zona ${zona.n}, ${zona.nombre.toLowerCase()}` : null,
    restante,
    ultima: !siguiente,
    despues: siguiente ? `Después: ${TEXTO_INTENSIDAD[siguiente.intensidad].nombre.toLowerCase()}, ${vatiosObjetivo(siguiente.intensidad, ref, perfil.ftp)} W` : 'Última fase',
    fase: `Fase ${indice + 1} de ${bici.fases.length}`,
    faltan: Math.max(0, total - transcurrido),
    transcurrido,
    ref,
  }
  // Para ver una serie y la libre, siempre en grande; las demás, con «A dos metros» (v0.11.0)
  const grande = aDosMetros || !!bici.serie || !!bici.libre
  // En horizontal: el iPhone ya ha girado la app, o se gira la pantalla con el botón (rotación bloqueada)
  const horizontal = apaisado || giro !== 0
  const textoGiro = giro === 0 ? 'Poner en horizontal' : giro === 90 ? 'Dar la vuelta' : 'Poner en vertical'
  const arriba = (
    <div className="flex min-h-11 items-center justify-between gap-2">
      <span className={`cifras text-zinc-500 ${grande ? 'text-[17px] font-semibold' : 'text-[15px]'}`}>{bici.libre ? 'Bici libre' : `${formatearReloj(transcurrido)} de ${formatearReloj(total)}`}</span>
      <div className="flex items-center">
        {!bici.serie && !bici.libre && (
          <button aria-label="A dos metros" aria-pressed={aDosMetros} className={`grid size-11 place-items-center rounded-full ${aDosMetros ? 'text-marca-700 dark:text-marca-500' : 'text-zinc-500'}`} onClick={() => guardarADosMetros(!aDosMetros)}>
            <ALargeSmall className="size-6" />
          </button>
        )}
        {!apaisado && (
          <button aria-label={textoGiro} className={`grid size-11 place-items-center rounded-full ${giro ? 'text-marca-700 dark:text-marca-500' : 'text-zinc-500'}`} onClick={() => guardarGiro(siguienteGiro(giro))}>
            <RotateCw className="size-6" />
          </button>
        )}
        {!bici.libre && (
          <button className="boton-texto min-h-11 px-1" onClick={() => void terminarAntes()}>
            Terminar
          </button>
        )}
      </div>
    </div>
  )
  const botonPausa = (clase: string) => (
    <button className={`boton-secundario boton-grande rounded-2xl font-semibold ${clase}`} onClick={pausar}>
      {pausado ? <Play className="size-6 fill-current" /> : <Pause className="size-6 fill-current" />} {pausado ? 'Seguir' : 'Pausa'}
    </button>
  )
  const botonTerminar = (clase: string) => (
    <button className={`boton-primario boton-grande rounded-2xl font-semibold ${clase}`} onClick={() => void terminarAntes()}>
      <Square className="size-5 fill-current" /> Terminar
    </button>
  )

  if (horizontal)
    return (
      <Girada giro={apaisado ? 0 : giro} contraste={grande}>
        {arriba}
        {bici.libre ? <CentroLibre datos={datos} pausado={pausado} horizontal /> : <CentroHorizontal datos={datos} />}
        <div className="flex items-center gap-3 pt-1">
          {bici.libre ? (
            <>
              {botonPausa('h-12 flex-1 text-[18px]')}
              {botonTerminar('h-12 flex-1 text-[18px]')}
            </>
          ) : (
            <>
              <div className="min-w-0 flex-1">
                <PerfilFases fases={bici.fases} hasta={transcurrido} bajo />
              </div>
              {botonPausa('h-12 px-6 text-[18px]')}
            </>
          )}
        </div>
      </Girada>
    )

  return (
    <div className={`${base} ${grande ? 'a-dos-metros' : ''}`}>
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col">
        {arriba}
        {bici.libre ? <CentroLibre datos={datos} pausado={pausado} /> : grande ? <CentroGrande datos={datos} /> : <CentroNormal datos={datos} />}
        {!bici.libre && (
          <div className="tarjeta mb-4">
            <PerfilFases fases={bici.fases} hasta={transcurrido} />
          </div>
        )}
        {bici.libre ? (
          <div className="grid grid-cols-2 gap-3">
            {botonPausa('h-16 text-[20px]')}
            {botonTerminar('h-16 text-[20px]')}
          </div>
        ) : (
          botonPausa('h-16 w-full text-[20px]')
        )}
      </div>
    </div>
  )
}

/** Lo que enseña la pantalla de la bici en marcha */
interface DatosMarcha {
  libre: boolean
  nombre: string
  color: string
  vatios: number
  como: string
  zona: string | null
  /** Segundos que quedan de la fase */
  restante: number
  ultima: boolean
  despues: string
  fase: string
  /** Segundos que quedan de la sesión */
  faltan: number
  transcurrido: number
  ref: number
}

function CentroNormal({ datos: d }: { datos: DatosMarcha }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
      <p className="text-[22px] font-bold uppercase" style={{ color: d.color }}>
        {d.nombre}
      </p>
      <p className="cifras text-[96px] leading-none font-bold">
        {d.vatios}
        <span className="ml-1 text-4xl font-semibold text-zinc-500">W</span>
      </p>
      <p className="text-[17px] text-zinc-500">{d.como}</p>
      {d.zona && <p className="text-[15px] text-zinc-500">{d.zona}</p>}
      <p className="cifras mt-6 text-6xl font-semibold">{formatearReloj(Math.ceil(d.restante))}</p>
      <p className="text-[15px] text-zinc-500">{d.despues}</p>
    </div>
  )
}

/**
 * En grande (v0.11.0): para ver una serie y con «A dos metros». Al volver de la serie se ve de un vistazo en qué
 * fase se va, cuánto queda y qué viene después
 */
function CentroGrande({ datos: d }: { datos: DatosMarcha }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-1 text-center">
      <p className="text-[34px] leading-tight font-bold uppercase" style={{ color: d.color }}>
        {d.nombre}
      </p>
      <p className="cifras text-[124px] leading-none font-bold">
        {d.vatios}
        <span className="ml-1 text-5xl font-semibold text-zinc-500">W</span>
      </p>
      <p className="text-[20px] font-medium text-zinc-500">{d.como}</p>
      {d.zona && <p className="text-[17px] text-zinc-500">{d.zona}</p>}
      <p className="mt-5 text-[17px] font-semibold text-zinc-500 uppercase">{d.ultima ? 'Termina en' : 'Cambia en'}</p>
      <p className="cifras text-[84px] leading-none font-semibold">{formatearReloj(Math.ceil(d.restante))}</p>
      <p className="mt-2 text-[22px] font-semibold">{d.despues}</p>
      <p className="text-[17px] text-zinc-500">
        {d.fase}. Quedan {formatearReloj(Math.ceil(d.faltan))} en total
      </p>
    </div>
  )
}

/** En horizontal (v0.11.0): el ritmo a la izquierda y el tiempo a la derecha */
function CentroHorizontal({ datos: d }: { datos: DatosMarcha }) {
  return (
    <div className="grid flex-1 grid-cols-2 items-center gap-4 text-center">
      <div>
        <p className="text-[28px] leading-tight font-bold uppercase" style={{ color: d.color }}>
          {d.nombre}
        </p>
        <p className="cifras text-[112px] leading-none font-bold">
          {d.vatios}
          <span className="ml-1 text-4xl font-semibold text-zinc-500">W</span>
        </p>
        <p className="text-[17px] font-medium text-zinc-500">{d.zona ?? d.como}</p>
      </div>
      <div>
        <p className="text-[15px] font-semibold text-zinc-500 uppercase">{d.ultima ? 'Termina en' : 'Cambia en'}</p>
        <p className="cifras text-[84px] leading-none font-semibold">{formatearReloj(Math.ceil(d.restante))}</p>
        <p className="mt-1 text-[20px] font-semibold">{d.despues}</p>
        <p className="text-[15px] text-zinc-500">
          {d.fase}. Quedan {formatearReloj(Math.ceil(d.faltan))}
        </p>
      </div>
    </div>
  )
}

/** Bici libre (v0.11.0): el tiempo que se lleva, en grande */
function CentroLibre({ datos: d, pausado, horizontal = false }: { datos: DatosMarcha; pausado: boolean; horizontal?: boolean }) {
  const largo = d.transcurrido >= 3600
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
      <p className="text-[22px] font-bold text-zinc-500 uppercase">{pausado ? 'En pausa' : 'A tu ritmo'}</p>
      <p className={`cifras leading-none font-bold ${horizontal ? 'text-[132px]' : largo ? 'text-[80px]' : 'text-[104px]'}`}>{formatearReloj(d.transcurrido)}</p>
      <p className="text-[17px] text-zinc-500">Tu ritmo cómodo: {d.ref} W</p>
    </div>
  )
}

/**
 * Pantalla de la bici en horizontal (v0.11.0). Con la rotación del iPhone bloqueada, la app sigue en vertical:
 * se gira la propia pantalla 90 grados a un lado o al otro, y los márgenes de la isla y la barra de inicio pasan
 * a los lados. Si el iPhone ya ha girado la app, se pinta sin girar.
 */
function Girada({ giro, contraste, children }: { giro: Giro; contraste: boolean; children: ReactNode }) {
  const arriba = 'max(1rem, env(safe-area-inset-top))'
  const abajo = 'max(1rem, env(safe-area-inset-bottom))'
  const estilo: CSSProperties =
    giro === 90
      ? { top: 0, left: 0, width: '100dvh', height: '100vw', transformOrigin: 'top left', transform: 'translateX(100vw) rotate(90deg)', paddingLeft: arriba, paddingRight: abajo, paddingTop: '0.5rem', paddingBottom: '0.5rem' }
      : giro === -90
        ? { top: 0, left: 0, width: '100dvh', height: '100vw', transformOrigin: 'top left', transform: 'translateY(100dvh) rotate(-90deg)', paddingLeft: abajo, paddingRight: arriba, paddingTop: '0.5rem', paddingBottom: '0.5rem' }
        : {
            inset: 0,
            paddingLeft: 'max(1rem, env(safe-area-inset-left))',
            paddingRight: 'max(1rem, env(safe-area-inset-right))',
            paddingTop: 'max(0.5rem, env(safe-area-inset-top))',
            paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
          }
  return (
    <div data-giro={giro} className={`fixed z-30 flex flex-col overflow-hidden bg-[#F2F2F7] dark:bg-black ${contraste ? 'a-dos-metros' : ''}`} style={estilo}>
      {children}
    </div>
  )
}

/** Final de una sesión de bici, guiada o apuntada: vatios medios, calorías y cómo ha ido */
function FinBici({ base, bici, perfil, segundos, inicioIso, idSesion, onAviso }: { base: string; bici: BiciGuiada; perfil: Perfil; segundos: number; inicioIso: string; idSesion: string; onAviso: (t: string, accion?: undefined, duracion?: number) => void }) {
  const navegar = useNavigate()
  const ref = perfil.vatios_comodos
  // Prueba de ritmo completa: se apuntan los vatios del tramo a ritmo cómodo y pasan a ser la referencia. Vale
  // también si se para en la vuelta a la calma, con lo que se mide ya hecho (v0.7.1)
  const esPrueba = !!bici.prueba && pruebaCompleta(bici, segundos)
  // Prueba FTP completa (v0.7.0): se apuntan los vatios de los 20 minutos; el FTP es el 95 %
  const esFtp = !!bici.ftp && pruebaCompleta(bici, segundos)
  // Libre con cronómetro (v0.11.0): sin vatios objetivo, se propone el ritmo cómodo
  const libre = !!bici.libre
  const [vatios, setVatios] = useState(() => (esPrueba ? ref : esFtp ? vatiosObjetivo('maximo', ref, perfil.ftp) : libre ? ref : vatiosMediosObjetivo(bici.fases, ref, segundos) || ref))
  const [usarPrueba, setUsarPrueba] = useState(true)
  const ftp = esFtp ? ftpDe(vatios) : null
  const comodoFtp = ftp ? redondearVatios(ftp * COMODO_FTP) : null
  const [usarFtp, setUsarFtp] = useState(true)
  const [kcalTexto, setKcalTexto] = useState('')
  const [esfuerzo, setEsfuerzo] = useState<Esfuerzo | null>(null)
  const db = useDatos()
  const [guardada, setGuardada] = useState(false)
  const [logros, setLogros] = useState<Logro[]>([])
  const [nuevaRef, setNuevaRef] = useState<number | null>(null)
  // Sin guardar dos veces a la vez: un doble toque no la duplica (v0.5.1). El id llega de la sesión (v0.7.2)
  const guardando = useRef(false)
  const [enCurso, setEnCurso] = useState(false)
  const vatiosSesion = esPrueba ? vatiosMediosPrueba(vatios, ref) : esFtp ? vatiosMediosFtp(vatios, ref) : vatios
  // El tiempo del cronómetro se puede cambiar si no coincide con lo hecho (v0.13.0); sin tocarlo, se guardan sus segundos
  const minutosCrono = Math.max(1, Math.round(segundos / 60))
  const [minutos, setMinutos] = useState(minutosCrono)
  const segundosSesion = minutos === minutosCrono ? segundos : minutos * 60
  // Las calorías apuntadas cuentan; sin ellas, las estimadas con los vatios (v0.13.0)
  const kcalPropias = leerNumero(kcalTexto)
  const kcal = kcalSesionBici(vatiosSesion, segundosSesion, kcalPropias)
  const sugerida = esPrueba || esFtp || libre ? null : esfuerzo === 'facil' ? ref + 5 : esfuerzo === 'duro' ? Math.max(20, ref - 5) : null
  const refPrueba = esPrueba && usarPrueba ? redondearVatios(vatios) : null

  const guardar = async () => {
    if (guardando.current) return
    guardando.current = true
    setEnCurso(true)
    try {
      await guardarHecha()
    } finally {
      guardando.current = false
      setEnCurso(false)
    }
  }

  const guardarHecha = async () => {
    if (kcalTexto.trim() && kcalPropias === null) return onAviso('Escribe las calorías solo con números')
    const s: Sesion = {
      id: idSesion,
      fecha: diaLocal(new Date(inicioIso)),
      inicio: inicioIso,
      duracion_s: segundosSesion,
      tipo: 'bici',
      programa_id: null,
      // La libre se guarda como la que se apunta a mano: «Bici a mi aire», sin sesión guiada
      plantilla: bici.id,
      titulo: libre ? 'Bici a mi aire' : `Bici: ${bici.nombre.charAt(0).toLowerCase()}${bici.nombre.slice(1)}`,
      series: [],
      tiempos: null,
      bici: { minutos, vatios_medios: vatiosSesion, guiada: libre ? null : bici.id, kcal_bici: kcalPropias },
      kcal,
      esfuerzo,
      incompleta: !libre && !esPrueba && !esFtp && segundosSesion < duracionBici(bici) - 30,
    }
    // La subida o bajada del ritmo cómodo solo vale si sigue a la vista: cambiar el esfuerzo la anula (v0.7.1)
    const referencia = refPrueba ?? (nuevaRef !== null && nuevaRef === sugerida ? nuevaRef : null)
    const cambio = (d: BaseDatos) => {
      const conSesion = guardarSesion(d, s)
      if (ftp) return guardarFtp(conSesion, ftp, usarFtp ? comodoFtp : null)
      return referencia ? actualizarPerfil(conSesion, { vatios_comodos: referencia }) : conSesion
    }
    const nuevos = nuevosCon(db, cambio, hoyIso())
    const { error, enDisco } = await intentarGuardar(cambio, 'Sesión de bici guardada')
    if (error) return onAviso(error)
    // Si iOS no ha dejado escribir, la sesión ya está en la app y se guarda sola en cuanto lo deje: no se
    // bloquea la pantalla. El borrador sigue hasta entonces, por si iOS cierra la app antes (v0.7.2)
    if (enDisco) borrarBorrador()
    else {
      cuandoEsteEnDisco(() => borrarBorradorSiEs(idSesion))
      onAviso(AVISO_SIN_DISCO, undefined, 6000)
    }
    registrar('info', 'Bici guardada', { min: minutos, guiada: !libre, ...(libre ? { cronometro: true } : { prueba: esPrueba, ftp: esFtp }), ...(minutos !== minutosCrono ? { tiempo_cambiado: true } : {}), ...(kcalPropias !== null ? { kcal_propias: true } : {}), ...(enDisco ? {} : { en_disco: false }) })
    setLogros(nuevos)
    setGuardada(true)
  }

  return (
    <div className={`${base} overflow-y-auto`}>
      <div className="mx-auto w-full max-w-lg flex-1 space-y-5 pt-6">
        <h1 className="text-[34px] leading-tight font-bold tracking-tight">{guardada ? 'Guardada' : 'Bici terminada'}</h1>
        <div className="tarjeta grid grid-cols-2 gap-3">
          <div>
            <p className="cifras text-[22px] font-semibold">{minutos} min</p>
            <p className="text-[13px] text-zinc-500">tiempo</p>
          </div>
          <div>
            <p className="cifras text-[22px] font-semibold">{formatearNumero(kcal)} kcal</p>
            <p className="text-[13px] text-zinc-500">{kcalPropias !== null ? 'las que has apuntado' : 'estimadas con los vatios'}</p>
          </div>
        </div>
        <Grupo titulo="Tiempo" pie={`El cronómetro marca ${minutosCrono} min. Si has hecho otro tiempo, toca la cifra y escríbelo.`}>
          <div className="px-4 py-3">
            <Contador valor={minutos} onCambio={setMinutos} min={BICI_MINUTOS.min} max={BICI_MINUTOS.max} paso={5} etiqueta="minutos" unidad="min" escribible disabled={guardada} />
          </div>
        </Grupo>
        <Grupo
          titulo="Lo que marca la bici"
          pie={
            esPrueba
              ? 'Apunta los vatios que has mantenido de media en los 15 minutos a ritmo cómodo, sin contar los suaves.'
              : esFtp
                ? 'Apunta los vatios medios de los 20 minutos al máximo, sin el calentamiento ni la vuelta a la calma.'
                : libre
                  ? 'Apunta los vatios medios que marca la pantalla de la bici.'
                  : 'Los vatios medios están propuestos con la sesión; cámbialos por los de la pantalla de la bici.'
          }
        >
          <div className="fila">
            <span className="flex-1 text-[17px]">{esPrueba ? 'Vatios de los 15 minutos' : esFtp ? 'Vatios de los 20 minutos' : 'Vatios medios'}</span>
          </div>
          <div className="px-4 pb-3">
            <Contador valor={vatios} onCambio={setVatios} min={BICI_VATIOS.min} max={BICI_VATIOS.max} paso={5} etiqueta="vatios medios" unidad="W" escribible disabled={guardada} />
          </div>
          <FilaCalorias valor={kcalTexto} onCambio={setKcalTexto} estimadas={kcalBici(vatiosSesion, segundosSesion)} disabled={guardada} />
        </Grupo>
        {ftp && comodoFtp && (
          <>
            <Grupo titulo={`Tu FTP: ${ftp} W`} pie={`El 95 % de la media de los 20 minutos.${perfil.ftp ? ` Antes, ${perfil.ftp} W.` : ''} Con él, la bici te dice en qué zona vas.`}>
              <FilasZonas ftp={ftp} />
            </Grupo>
            <Grupo pie={`Ahora es de ${ref} W. El 65 % del FTP queda en medio de la zona 2, en la que puedes hablar.`}>
              <FilaInterruptor texto={`Usar ${comodoFtp} W como ritmo cómodo`} activo={usarFtp} onCambio={setUsarFtp} />
            </Grupo>
          </>
        )}
        {esPrueba && (
          <Grupo pie={`Ahora es de ${ref} W. Las sesiones guiadas calculan sus vatios con este dato.`}>
            <FilaInterruptor texto={`Usar ${redondearVatios(vatios)} W como ritmo cómodo`} activo={usarPrueba} onCambio={setUsarPrueba} />
          </Grupo>
        )}
        <ElegirEsfuerzo valor={esfuerzo} onCambio={setEsfuerzo} disabled={guardada} />
        {guardada && <TarjetaLogrosNuevos logros={logros} />}
        {sugerida && !guardada && (
          <div className="tarjeta flex items-center gap-3">
            <p className="flex-1 text-[15px]">{esfuerzo === 'facil' ? `Si te ha resultado fácil, sube tu ritmo cómodo a ${sugerida} W.` : `Si te ha costado, baja tu ritmo cómodo a ${sugerida} W.`}</p>
            <button
              aria-pressed={nuevaRef === sugerida}
              onClick={() => setNuevaRef(nuevaRef === sugerida ? null : sugerida)}
              className={`h-10 shrink-0 rounded-full px-4 text-[15px] font-semibold ${nuevaRef === sugerida ? 'bg-marca-600 text-white dark:bg-marca-500' : 'bg-zinc-200/80 dark:bg-zinc-800'}`}
            >
              {nuevaRef === sugerida ? 'Hecho' : esfuerzo === 'facil' ? 'Subir' : 'Bajar'}
            </button>
          </div>
        )}
      </div>
      <div className="mx-auto mt-4 w-full max-w-lg">
        <button className="boton-primario boton-grande h-16 w-full rounded-2xl text-[20px] font-semibold disabled:opacity-60" disabled={enCurso} onClick={() => (guardada ? navegar('/', { replace: true }) : void guardar())}>
          {guardada ? 'Listo' : enCurso ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
    </div>
  )
}

/** Las seis zonas de potencia con sus vatios (v0.7.0) */
export function FilasZonas({ ftp }: { ftp: number }) {
  return (
    <>
      {zonasFtp(ftp).map((z) => (
        <div key={z.n} className="fila">
          <span className="cifras w-8 shrink-0 text-[15px] font-semibold text-zinc-500">Z{z.n}</span>
          <span className="min-w-0 flex-1">
            <span className="block text-[17px]">{z.nombre}</span>
            <span className="block text-[13px] text-zinc-500">{z.como}</span>
          </span>
          <span className="cifras shrink-0 text-[15px] font-semibold">{z.max === null ? `Más de ${z.min} W` : z.n === 1 ? `Hasta ${z.max} W` : `${z.min} a ${z.max} W`}</span>
        </div>
      ))}
    </>
  )
}

export function ElegirEsfuerzo({ valor, onCambio, disabled }: { valor: Esfuerzo | null; onCambio: (e: Esfuerzo) => void; disabled?: boolean }) {
  return (
    <div>
      <p className="mb-2 px-1 text-[17px] font-semibold">¿Cómo ha ido?</p>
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
            aria-pressed={valor === v}
            disabled={disabled}
            onClick={() => {
              vibrar()
              onCambio(v)
            }}
            className={`h-14 rounded-2xl text-[17px] font-semibold ${valor === v ? 'bg-marca-600 text-white dark:bg-marca-500' : 'bg-white dark:bg-zinc-900'}`}
          >
            {t}
          </button>
        ))}
      </div>
    </div>
  )
}

/**
 * Calorías quemadas que apunta la persona (de la bici o del reloj). Vacío, se usan las estimadas con los vatios,
 * que se ven en gris (v0.13.0)
 */
export function FilaCalorias({ valor, onCambio, estimadas, disabled }: { valor: string; onCambio: (t: string) => void; estimadas: number; disabled?: boolean }) {
  const n = leerNumero(valor)
  const mal = valor.trim() !== '' && (n === null || n > BICI_KCAL_MAX)
  return (
    <label className="fila">
      <span className="flex-1">
        <span className="block text-[17px]">Calorías quemadas</span>
        <span className={`block text-[13px] ${mal ? 'text-[#FF3B30] dark:text-[#FF453A]' : 'text-zinc-500'}`}>{mal ? `Solo números, hasta ${formatearNumero(BICI_KCAL_MAX)}` : n !== null ? 'Cuentan las que apuntas' : 'Las de la bici o el reloj. Si no, las estimadas'}</span>
      </span>
      <input inputMode="numeric" value={valor} onChange={(e) => onCambio(e.target.value)} placeholder={formatearNumero(estimadas)} disabled={disabled} className="w-20 bg-transparent text-right text-[17px] outline-none placeholder:text-zinc-400" aria-label="Calorías quemadas" />
      <span className="ml-1 text-[17px] text-zinc-500">kcal</span>
    </label>
  )
}

/** Apuntar a mano una sesión de bici hecha sin guía: minutos, vatios medios y, si se quiere, las calorías (v0.13.0) */
export function BiciApuntar() {
  const db = useDatos()
  const volver = useVolver()
  const { avisar } = useInterfaz()
  const ref = db.perfil?.vatios_comodos ?? 80
  const [dia, setDia] = useState<'hoy' | 'ayer'>('hoy')
  const [minutos, setMinutos] = useState(30)
  const [vatios, setVatios] = useState(ref)
  const [kcalTexto, setKcalTexto] = useState('')
  const [esfuerzo, setEsfuerzo] = useState<Esfuerzo | null>(null)
  const [idSesion] = useState(nuevoId)
  const guardando = useRef(false)
  const [enCurso, setEnCurso] = useState(false)
  if (!db.perfil) return <Navigate to="/" replace />
  // Las calorías apuntadas cuentan; sin ellas, las estimadas con los vatios (v0.13.0)
  const estimadas = kcalBici(vatios, minutos * 60)
  const kcalPropias = leerNumero(kcalTexto)
  const kcal = kcalSesionBici(vatios, minutos * 60, kcalPropias)

  const guardar = async () => {
    if (guardando.current) return
    guardando.current = true
    setEnCurso(true)
    try {
      await guardarHecha()
    } finally {
      guardando.current = false
      setEnCurso(false)
    }
  }

  const guardarHecha = async () => {
    if (kcalTexto.trim() && kcalPropias === null) return avisar('Escribe las calorías solo con números')
    const fecha = dia === 'hoy' ? hoyIso() : sumarDias(hoyIso(), -1)
    const ahora = new Date()
    // La hora de inicio: hace los minutos de la sesión (hoy) o a la misma hora de ayer
    const inicio = new Date(ahora.getTime() - minutos * 60000 - (dia === 'ayer' ? 86400000 : 0))
    const s: Sesion = {
      id: idSesion,
      fecha,
      inicio: inicio.toISOString(),
      duracion_s: minutos * 60,
      tipo: 'bici',
      programa_id: null,
      plantilla: 'bici-libre',
      titulo: 'Bici a mi aire',
      series: [],
      tiempos: null,
      bici: { minutos, vatios_medios: vatios, guiada: null, kcal_bici: kcalPropias },
      kcal,
      esfuerzo,
      incompleta: false,
    }
    const nuevos = nuevosCon(db, (d) => guardarSesion(d, s), hoyIso())
    const { error, enDisco } = await intentarGuardar((d) => guardarSesion(d, s), 'Bici apuntada')
    if (error) return avisar(error)
    registrar('info', 'Bici guardada', { min: minutos, guiada: false, ...(kcalPropias !== null ? { kcal_propias: true } : {}), ...(enDisco ? {} : { en_disco: false }) })
    // Si iOS no deja escribir ahora, queda en la app y se guarda sola (v0.7.2)
    if (!enDisco) avisar(AVISO_SIN_DISCO, undefined, 6000)
    else avisar(`Bici apuntada: ${minutos} min y ${formatearNumero(kcal)} kcal${nuevos.length ? `. Logro: ${nuevos[0].titulo.toLowerCase()}` : ''}`, undefined, nuevos.length ? 6000 : undefined)
    volver()
  }

  return (
    <div className="mx-auto max-w-lg">
      <BarraNavegacion titulo="Apuntar bici" />
      <div className="space-y-5">
        <Segmentado
          etiqueta="Día"
          valor={dia}
          onCambio={setDia}
          opciones={[
            ['hoy', 'Hoy'],
            ['ayer', 'Ayer'],
          ]}
        />
        <Grupo titulo="Tiempo" pie="Toca la cifra para escribir los minutos exactos.">
          <div className="px-4 py-3">
            <Contador valor={minutos} onCambio={setMinutos} min={BICI_MINUTOS.min} max={BICI_MINUTOS.max} paso={5} etiqueta="minutos" unidad="min" escribible />
          </div>
        </Grupo>
        <Grupo titulo="Lo que marca la bici" pie="Los vatios medios vienen con tu ritmo cómodo: toca la cifra para escribir los de la bici. Si apuntas las calorías, cuentan esas.">
          <div className="px-4 py-3">
            <Contador valor={vatios} onCambio={setVatios} min={BICI_VATIOS.min} max={BICI_VATIOS.max} paso={5} etiqueta="vatios medios" unidad="W" escribible />
          </div>
          <FilaCalorias valor={kcalTexto} onCambio={setKcalTexto} estimadas={estimadas} />
        </Grupo>
        <div className="tarjeta text-center">
          <p className="cifras text-[34px] font-semibold">{formatearNumero(kcal)} kcal</p>
          <p className="text-[13px] text-zinc-500">{kcalPropias !== null ? 'Las que has apuntado' : 'Estimadas con los vatios: cada kilojulio en los pedales es aproximadamente una kilocaloría gastada'}</p>
        </div>
        <ElegirEsfuerzo valor={esfuerzo} onCambio={setEsfuerzo} />
        <button className="boton-primario boton-grande h-14 w-full rounded-2xl text-[18px] font-semibold disabled:opacity-60" disabled={enCurso} onClick={() => void guardar()}>
          {enCurso ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
    </div>
  )
}
