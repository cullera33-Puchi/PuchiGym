import { Bike, BookOpen, Check, Lock, Play, Timer, TrendingUp, Tv } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Barra, BarraNavegacion, Chip, Contador, Encabezado, Fila, Grupo } from '../componentes/comunes'
import { Hoja, Segmentado, useInterfaz } from '../componentes/Interfaz'
import { useHoy } from '../componentes/useHoy'
import { IconoPesa } from '../componentes/iconos'
import { HojaMancuerna, NOMBRE_MATERIAL, OPCIONES_MATERIAL, TEXTO_MATERIAL, useCambiarMaterial } from '../componentes/Material'
import { FilasMarcas, nombreNivel, useSubirNivel } from '../componentes/Nivel'
import { intentar, useDatos } from '../datos/ProveedorDatos'
import { actualizarPerfil, elegirVariante, empezarPrograma, FTP_MAX, FTP_MIN, guardarFtp, guardarMancuerna, marcarMolestia, quitarMolestia, subirKgMancuerna } from '../datos/operaciones'
import { GraficoLinea } from '../componentes/graficos'
import { evolucionEjercicio } from '../lib/evolucion'
import { DIAS_MOLESTIA, molestiaActiva, MAX_PROGRESION, incrementoDe } from '../lib/progresion'
import { Figura } from '../figuras/Figura'
import { BICI_LIBRE, BICI_SERIES, biciDeNivel, duracionBici, PRUEBA_BICI, PRUEBA_FTP, siguienteBici, TEXTO_INTENSIDAD, vatiosObjetivo } from '../lib/bici'
import { FilasZonas } from './Bici'
import { CATALOGO, ejercicio, existeEjercicio, NOMBRE_GRUPO, NOMBRE_NIVEL, nombreConVariante, varianteDe, type Grupo as GrupoEjercicio } from '../lib/ejercicios'
import { estadoRamas, RAMAS, textoPaso, type PasoRama } from '../lib/habilidades'
import { diaLargo, fechaCorta } from '../lib/fechas'
import { evaluarMarcas, ultimaPrueba } from '../lib/nivel'
import { formatearNumero, formatearPesa, plural } from '../lib/formato'
import { crearPasos, estimarMinutos } from '../lib/pasos'
import { materialDe, progresoPrograma } from '../lib/plan'
import { PESAS_POSIBLES } from '../lib/pesas'
import { ejerciciosDe, MINUTOS_PARA_CORTA, PROGRAMAS, programa as buscarPrograma, PRUEBAS, sesionPara, sueltasDe, type Plantilla } from '../lib/programas'
import type { Material, Perfil } from '../lib/tipos'

const CLAVE_VISTA = 'puchigym-entrenar-vista'

/** Títulos de los programas de cada material */
const TITULO_PROGRAMAS: Record<Material, string> = { pesa: 'Con pesa rusa', mancuerna: 'Con mancuerna', cuerpo: 'Sin pesa, calistenia' }

/** Nombre de la vista de fuerza según el material */
const NOMBRE_VISTA: Record<Material, string> = { pesa: 'Pesa y cuerpo', mancuerna: 'Mancuerna y cuerpo', cuerpo: 'Fuerza' }

/** El perfil añade la mancuerna a la calistenia (en las sesiones de su programa) */
const llevaMezclaPerfil = (perfil: Perfil) => perfil.material === 'cuerpo' && perfil.mezclar_mancuerna && perfil.mancuerna.length > 0

export function Entrenar() {
  const db = useDatos()
  const navegar = useNavigate()
  const [vista, setVista] = useState<'pesas' | 'bici'>(() => (sessionStorage.getItem(CLAVE_VISTA) === 'bici' ? 'bici' : 'pesas'))
  const perfil = db.perfil
  if (!perfil) return null
  const cambiarVista = (v: 'pesas' | 'bici') => {
    sessionStorage.setItem(CLAVE_VISTA, v)
    setVista(v)
  }
  return (
    <div className="mx-auto max-w-lg">
      <Encabezado titulo="Entrenar" />
      <div className="mb-5">
        <Segmentado
          etiqueta="Tipo de entreno"
          valor={vista}
          onCambio={cambiarVista}
          opciones={[
            ['pesas', NOMBRE_VISTA[perfil.material]],
            ['bici', 'Bici'],
          ]}
        />
      </div>
      {vista === 'pesas' ? <VistaPesas perfil={perfil} onAbrir={navegar} /> : <VistaBici perfil={perfil} onAbrir={navegar} />}
    </div>
  )
}

function Miniaturas({ p }: { p: Plantilla }) {
  return (
    <div className="flex gap-1.5 overflow-hidden">
      {ejerciciosDe(p)
        .slice(0, 5)
        .map((id) => (
          <Figura key={id} id={id} className="size-12 shrink-0 rounded-xl bg-zinc-100 dark:bg-zinc-800" />
        ))}
    </div>
  )
}

function VistaPesas({ perfil, onAbrir }: { perfil: Perfil; onAbrir: (a: string) => void }) {
  const db = useDatos()
  const hoy = useHoy()
  const progreso = progresoPrograma(perfil, db.sesiones)
  // La siguiente tal y como se hace: en calistenia, con su bloque de mancuerna si se ha pedido (v0.6.0)
  const sig = progreso.siguiente ? sesionPara(progreso.siguiente, perfil) : null
  const material = materialDe(perfil)
  const minutosSig = sig ? estimarMinutos(crearPasos(sig, perfil, hoy)) : 0
  const subir = useSubirNivel()
  const prueba = useMemo(() => ultimaPrueba(db.sesiones, material), [db.sesiones, material])
  const subida = evaluarMarcas(prueba?.series ?? [], material, perfil.nivel)
  const pasosHechos = useMemo(() => estadoRamas(db.sesiones).reduce((n, r) => n + r.hechos, 0), [db.sesiones])
  return (
    <>
      <ElegirMaterial perfil={perfil} />
      <section className="tarjeta mb-5 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-zinc-500 uppercase">Tu programa</p>
            <h2 className="text-[20px] font-bold">{progreso.programa.nombre}</h2>
          </div>
          <button className="boton-texto min-h-11 shrink-0" onClick={() => onAbrir(`/entrenar/programa/${progreso.programa.id}`)}>
            Ver
          </button>
        </div>
        <div>
          <Barra valor={progreso.hechas / progreso.total} />
          <p className="mt-1 text-[13px] text-zinc-500">
            {progreso.terminado ? 'Terminado' : `Semana ${progreso.semana} de ${progreso.programa.semanas}`}. {progreso.hechas} de {progreso.total} sesiones.
          </p>
        </div>
        {sig ? (
          <>
            <div>
              <p className="text-[17px] font-semibold">
                Siguiente: {sig.titulo}, {sig.subtitulo.toLowerCase()}
              </p>
              <p className="text-[13px] text-zinc-500">Unos {minutosSig} minutos</p>
            </div>
            <Miniaturas p={sig} />
            <button className="boton-primario boton-grande h-12 w-full rounded-xl text-[17px] font-semibold" onClick={() => onAbrir(`/entreno/${sig.id}`)}>
              <Play className="size-5 fill-current" /> Empezar
            </button>
            {minutosSig >= MINUTOS_PARA_CORTA && (
              <button className="boton-texto flex w-full items-center justify-center gap-1.5 py-1" onClick={() => onAbrir(`/entreno/${sig.id}?corta=1`)}>
                <Timer className="size-[18px]" /> Tengo 15 minutos
              </button>
            )}
          </>
        ) : (
          <button className="boton-primario h-12 w-full rounded-xl text-[17px]" onClick={() => onAbrir('/entrenar/programas')}>
            Elegir el siguiente programa
          </button>
        )}
      </section>

      {subida && (
        <Grupo
          titulo={`Para subir a ${nombreNivel(subida.a)}`}
          pie={
            subida.lista
              ? 'Llegas a todas las marcas.'
              : prueba
                ? `Según tu prueba de nivel del ${diaLargo(prueba.fecha)}. Se mide en la prueba, al empezar y al terminar cada programa; cuando llegues a todas, la app te avisa.`
                : 'Se mide en la prueba de nivel, al empezar y al terminar cada programa; cuando llegues a todas, la app te avisa.'
          }
        >
          <FilasMarcas subida={subida} conPrueba={!!prueba} enLista />
          {subida.lista && (
            <button className="fila justify-center text-[17px] font-semibold text-marca-700 dark:text-marca-500" onClick={() => void subir(perfil)}>
              Subir a {nombreNivel(subida.a)}
            </button>
          )}
        </Grupo>
      )}

      <Grupo titulo="Sesiones sueltas" pie="No cuentan para el programa, pero sí para la semana y las calorías.">
        {[PRUEBAS[material], ...sueltasDe(material)].map((p) => (
          <Fila
            key={p.id}
            a={`/entreno/${p.id}`}
            icono={<Figura id={ejerciciosDe(p)[0]} className="size-10 shrink-0 rounded-lg bg-zinc-100 dark:bg-zinc-800" />}
            texto={p.titulo}
            detalle={`${p.subtitulo}. Unos ${estimarMinutos(crearPasos(p, perfil, hoy))} min`}
          />
        ))}
      </Grupo>

      <Grupo>
        <Fila a="/entrenar/programas" icono={<IconoPesa className="size-6 text-marca-600" />} texto="Programas" detalle="Por nivel, para cuando acabes este" />
        <Fila a="/entrenar/ejercicios" icono={<BookOpen className="size-6 text-marca-600" strokeWidth={1.75} />} texto="Ejercicios" detalle={`${CATALOGO.length} ejercicios, con su técnica`} />
        <Fila a="/entrenar/habilidades" icono={<TrendingUp className="size-6 text-marca-600" strokeWidth={1.75} />} texto="Habilidades sin barra" detalle={`${pasosHechos} de ${PASOS_TOTALES} pasos conseguidos`} />
      </Grupo>
    </>
  )
}

const PASOS_TOTALES = RAMAS.reduce((n, r) => n + r.pasos.length, 0)

function FilaPaso({ x, actual, onUsar }: { x: PasoRama; actual: number | null; onUsar: () => void }) {
  const usar = x.estado === 'siguiente' && actual !== null && actual < x.paso.variante
  return (
    <div className="fila">
      <span className={`grid size-[30px] shrink-0 place-items-center rounded-[8px] ${x.estado === 'hecho' ? 'bg-[#34C759] text-white' : x.estado === 'siguiente' ? 'bg-marca-600 text-white' : 'bg-zinc-200 text-zinc-400 dark:bg-zinc-800 dark:text-zinc-500'}`}>
        {x.estado === 'hecho' ? <Check className="size-[18px]" strokeWidth={2.5} /> : x.estado === 'siguiente' ? <TrendingUp className="size-[18px]" strokeWidth={2} /> : <Lock className="size-4" strokeWidth={2} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block text-[17px] ${x.estado === 'bloqueado' ? 'text-zinc-500' : ''}`}>{textoPaso(x.paso)}</span>
        <span className="block text-[13px] text-zinc-500">{x.fecha ? diaLargo(x.fecha) : x.estado === 'siguiente' ? 'Tu siguiente paso' : 'Cuando consigas el anterior'}</span>
        {usar && (
          <button onClick={onUsar} className="mt-1 text-[15px] text-marca-600 active:opacity-60">
            Practicarlo en tus sesiones
          </button>
        )}
      </span>
    </div>
  )
}

/** Árbol de habilidades sin barra: cada rama, de más fácil a más difícil, con lo conseguido y el siguiente paso */
export function Habilidades() {
  const db = useDatos()
  const { avisar } = useInterfaz()
  const navegar = useNavigate()
  const ramas = useMemo(() => estadoRamas(db.sesiones), [db.sesiones])
  const [abiertas, setAbiertas] = useState<string[]>([])
  const variantes = db.perfil?.variantes ?? {}
  const usar = async (id: string, v: number) => {
    const error = await intentar((d) => elegirVariante(d, id, v), 'Variante elegida')
    avisar(error ?? `Desde la próxima sesión: ${nombreConVariante(ejercicio(id), v)}`)
  }
  return (
    <div className="mx-auto max-w-lg">
      <BarraNavegacion titulo="Habilidades" atras="Entrenar" inicio="/entrenar" />
      <p className="mb-4 px-4 text-[15px] text-zinc-500">
        Seis ramas de ejercicios con tu peso, sin barra y sin saltos. Cada paso se consigue con una serie que llegue a la marca, con esa variante o una más difícil.
      </p>
      {ramas.map(({ rama, pasos, hechos }) => {
        // Plegada: el último conseguido, el siguiente y el que viene después
        const abierta = abiertas.includes(rama.id)
        const sig = pasos.findIndex((x) => x.estado === 'siguiente')
        const centro = sig === -1 ? pasos.length - 1 : sig
        const desde = Math.max(0, Math.min(centro - 1, pasos.length - 3))
        const visibles = abierta ? pasos : pasos.slice(desde, desde + 3)
        return (
          <Grupo key={rama.id} titulo={`${rama.nombre}, ${hechos} de ${pasos.length}`} pie={rama.descripcion}>
            {visibles.map((x) => {
              const e = ejercicio(x.paso.ejercicio)
              return (
                <div key={x.paso.id} className="flex items-stretch">
                  <div className="min-w-0 flex-1">
                    <FilaPaso x={x} actual={varianteDe(e, variantes)} onUsar={() => usar(e.id, x.paso.variante)} />
                  </div>
                  <button onClick={() => navegar(`/entrenar/ejercicio/${e.id}`)} aria-label={`Técnica: ${e.nombre}`} className="grid w-14 shrink-0 place-items-center active:opacity-60">
                    <Figura id={e.id} className="size-10 rounded-lg bg-zinc-100 dark:bg-zinc-800" />
                  </button>
                </div>
              )
            })}
            {pasos.length > visibles.length || abierta ? (
              <button
                className="fila w-full justify-center text-[15px] text-marca-700 active:bg-zinc-100 dark:text-marca-500 dark:active:bg-zinc-800"
                onClick={() => setAbiertas((l) => (abierta ? l.filter((r) => r !== rama.id) : [...l, rama.id]))}
              >
                {abierta ? 'Ver menos' : `Ver los ${pasos.length} pasos`}
              </button>
            ) : null}
          </Grupo>
        )
      })}
    </div>
  )
}

/** Pesa rusa, mancuerna o sin pesa: cambia el programa al de tu nivel con ese material */
function ElegirMaterial({ perfil }: { perfil: Perfil }) {
  const cambiar = useCambiarMaterial(perfil)
  const [hoja, setHoja] = useState<'pesa' | 'mancuerna' | null>(null)
  const [pesas, setPesas] = useState<number[]>(perfil.pesas.length ? perfil.pesas : [16])
  const material = materialDe(perfil)
  const elegir = (m: Material) => {
    if (m === 'pesa' && !perfil.pesas.length) return setHoja('pesa')
    if (m === 'mancuerna' && !perfil.mancuerna.length) return setHoja('mancuerna')
    void cambiar(m)
  }
  const nota = material === 'cuerpo' ? `${TEXTO_MATERIAL.cuerpo}${llevaMezclaPerfil(perfil) ? ' Con un bloque de mancuerna en cada sesión.' : ''} Cuando tengas la pesa, cámbialo aquí.` : TEXTO_MATERIAL[material]
  return (
    <div className="mb-5">
      <Segmentado etiqueta="Material" valor={material} onCambio={elegir} opciones={OPCIONES_MATERIAL} />
      <p className="mt-1.5 px-1 text-[13px] text-zinc-500">{nota}</p>
      <Hoja abierta={hoja === 'pesa'} titulo="¿Qué pesa tienes?" onCerrar={() => setHoja(null)}>
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {PESAS_POSIBLES.map((k) => (
              <Chip key={k} activo={pesas.includes(k)} onClick={() => setPesas((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k].sort((a, b) => a - b)))}>
                {k} kg
              </Chip>
            ))}
          </div>
          <button className="boton-primario h-12 w-full rounded-xl text-[17px]" disabled={!pesas.length} onClick={async () => (await cambiar('pesa', { pesas })) && setHoja(null)}>
            Seguir
          </button>
        </div>
      </Hoja>
      <HojaMancuerna abierta={hoja === 'mancuerna'} inicial={perfil.mancuerna} boton="Seguir" onCerrar={() => setHoja(null)} onGuardar={async (mancuerna) => (await cambiar('mancuerna', { mancuerna })) && setHoja(null)} />
    </div>
  )
}

function VistaBici({ perfil, onAbrir }: { perfil: Perfil; onAbrir: (a: string) => void }) {
  const db = useDatos()
  const { avisar } = useInterfaz()
  const hoy = useHoy()
  const sig = siguienteBici(perfil.nivel, db.sesiones, hoy)
  const ref = perfil.vatios_comodos
  const vatios = useMemo(
    () =>
      db.sesiones
        .filter((s) => s.tipo === 'bici' && s.bici && s.bici.vatios_medios > 0)
        .sort((a, b) => a.inicio.localeCompare(b.inicio))
        .slice(-24)
        .map((s) => ({ fecha: s.fecha, valor: s.bici!.vatios_medios, detalle: `${s.bici!.vatios_medios} W de media en ${s.bici!.minutos} min${s.plantilla === PRUEBA_BICI.id ? '. Prueba de ritmo' : ''}` })),
    [db.sesiones],
  )
  const cambiarFtp = async (v: number | null) => {
    const error = await intentar((d) => guardarFtp(d, v), v === null ? 'FTP quitado' : 'FTP cambiado')
    if (error) avisar(error)
  }
  const cambiarRef = async (v: number) => {
    const error = await intentar((d) => actualizarPerfil(d, { vatios_comodos: v }), 'Vatios de referencia')
    if (error) avisar(error)
  }
  return (
    <>
      <section className="tarjeta mb-5 space-y-3">
        <p className="text-[13px] font-medium text-zinc-500 uppercase">{sig.prueba ? 'Toca la prueba de ritmo' : 'Siguiente sesión guiada'}</p>
        <div>
          <h2 className="text-[20px] font-bold">{sig.nombre}</h2>
          <p className="text-[15px] text-zinc-500">{sig.descripcion}</p>
        </div>
        <button className="boton-primario boton-grande h-12 w-full rounded-xl text-[17px] font-semibold" onClick={() => onAbrir(`/bici/${sig.id}`)}>
          <Play className="size-5 fill-current" /> Empezar
        </button>
        <button className="boton-texto w-full py-1" onClick={() => onAbrir(`/bici/${BICI_LIBRE.id}`)}>
          Libre con cronómetro
        </button>
        <button className="boton-texto w-full py-1" onClick={() => onAbrir('/bici-apuntar')}>
          Apuntar una que ya has hecho
        </button>
      </section>

      {vatios.length >= 2 && (
        <Grupo titulo="Vatios medios" pie="Media de cada sesión. Cada 4 semanas toca una prueba de ritmo para ajustar tu ritmo cómodo.">
          <div className="px-3 pt-3 pb-1">
            <GraficoLinea puntos={vatios} unidad="W" color="var(--serie-bici)" etiqueta="Vatios medios de cada sesión de bici" />
          </div>
        </Grupo>
      )}

      <Grupo titulo="Sesiones guiadas">
        {biciDeNivel(perfil.nivel).map((b) => (
          <Fila key={b.id} a={`/bici/${b.id}`} icono={<Bike className="size-6 text-[#34C759]" strokeWidth={1.75} />} texto={b.nombre} detalle={`${Math.round(duracionBici(b) / 60)} min. ${NOMBRE_NIVEL[b.nivel]}`} />
        ))}
        <Fila a={`/bici/${PRUEBA_BICI.id}`} icono={<Bike className="size-6 text-[#FF9500]" strokeWidth={1.75} />} texto={PRUEBA_BICI.nombre} detalle="Ajusta tu ritmo cómodo con un dato medido" />
        <Fila a={`/bici/${PRUEBA_FTP.id}`} icono={<Bike className="size-6 text-[#AF52DE]" strokeWidth={1.75} />} texto={PRUEBA_FTP.nombre} detalle="Opcional, cuando aguantes 30 minutos: tu FTP y tus zonas" />
      </Grupo>

      <Grupo titulo="Para ver una serie" pie="Sin voz y con la pantalla en grande. Mientras ves la serie, el tiempo sigue contando; al volver a PuchiGym ves en qué fase vas y cuánto queda.">
        {BICI_SERIES.map((b) => (
          <Fila key={b.id} a={`/bici/${b.id}`} icono={<Tv className="size-6 text-[#5856D6]" strokeWidth={1.75} />} texto={b.nombre} detalle={`${plural(b.fases.length, 'fase', 'fases')} de 5 a 10 minutos`} />
        ))}
        <Fila a={`/bici/${BICI_LIBRE.id}`} icono={<Timer className="size-6 text-[#5856D6]" strokeWidth={1.75} />} texto={BICI_LIBRE.nombre} detalle="A tu ritmo; al terminar apuntas los vatios medios" />
      </Grupo>

      {perfil.ftp ? (
        <Grupo titulo="Tus zonas de potencia" pie="Salen de tu FTP, la potencia que aguantarías casi una hora. Repite la prueba cada 6 a 8 semanas o cámbialo aquí. En las sesiones guiadas, la bici te dice en qué zona vas.">
          <div className="px-4 py-3">
            <Contador valor={perfil.ftp} onCambio={(v) => void cambiarFtp(v)} min={FTP_MIN} max={FTP_MAX} paso={5} etiqueta="FTP" unidad="W" />
          </div>
          <FilasZonas ftp={perfil.ftp} />
          <button className="fila w-full text-[17px] text-[#FF3B30]" onClick={() => void cambiarFtp(null)}>
            Quitar el FTP
          </button>
        </Grupo>
      ) : null}

      <Grupo titulo="Tu ritmo cómodo" pie="Los vatios a los que puedes pedalear un buen rato hablando sin esfuerzo. De ahí salen los vatios de cada ritmo. Súbelo 5 W cuando las sesiones te resulten fáciles.">
        <div className="px-4 py-3">
          <Contador valor={ref} onCambio={(v) => void cambiarRef(v)} min={20} max={400} paso={5} etiqueta="vatios de referencia" unidad="W" />
        </div>
        {(['suave', 'moderado', 'fuerte'] as const).map((i) => (
          <div key={i} className="fila">
            <span className="flex-1 text-[17px]">{TEXTO_INTENSIDAD[i].nombre}</span>
            <span className="cifras text-[17px] text-zinc-500">{vatiosObjetivo(i, ref)} W</span>
          </div>
        ))}
      </Grupo>
    </>
  )
}

// ---------------------------------------------------------------------------- Programas

export function Programas() {
  const db = useDatos()
  const actual = db.perfil?.programa_id
  // Primero los del material con el que entrenas
  const primero: Material = db.perfil?.material ?? 'pesa'
  const orden: Material[] = [primero, ...(['pesa', 'mancuerna', 'cuerpo'] as const).filter((m) => m !== primero)]
  return (
    <div className="mx-auto max-w-lg">
      <BarraNavegacion titulo="Programas" atras="Entrenar" inicio="/entrenar" />
      {orden.map((m) => (
        <Grupo key={m} titulo={TITULO_PROGRAMAS[m]}>
          {PROGRAMAS.filter((p) => p.material === m).map((p) => (
            <Fila key={p.id} a={`/entrenar/programa/${p.id}`} texto={p.nombre} detalle={`${NOMBRE_NIVEL[p.nivel]}. ${p.semanas} semanas, ${p.sesionesSemana} sesiones por semana`} valor={p.id === actual ? 'En curso' : undefined} />
          ))}
        </Grupo>
      ))}
      <p className="px-4 text-[13px] text-zinc-500">Con una sola pesa se progresa con más repeticiones, más series, menos descanso y ejercicios a una mano. Si tienes otra pesa, añádela en Ajustes y la app la usará en los ejercicios pesados. Con la mancuerna regulable, cada ejercicio sube de peso cuando te sale con margen.</p>
    </div>
  )
}

export function ProgramaDetalle() {
  const { id = '' } = useParams()
  const db = useDatos()
  const navegar = useNavigate()
  const { avisar, confirmar } = useInterfaz()
  const [hojaMancuerna, setHojaMancuerna] = useState(false)
  const p = buscarPrograma(id)
  if (!p || !db.perfil) return <Navigate to="/entrenar/programas" replace />
  const enCurso = db.perfil.programa_id === p.id
  const progreso = enCurso ? progresoPrograma(db.perfil, db.sesiones) : null
  const faltaMancuerna = p.material === 'mancuerna' && !db.perfil.mancuerna.length

  const empezar = async (mancuerna?: number[]) => {
    if (faltaMancuerna && !mancuerna) return setHojaMancuerna(true)
    const ok = await confirmar({
      titulo: enCurso ? 'Volver a empezar' : `Empezar «${p.nombre}»`,
      texto: enCurso
        ? 'El programa vuelve a la primera sesión. Lo ya hecho se queda en el historial.'
        : `Tu próxima sesión de ${p.material === 'pesa' ? 'pesa' : 'fuerza'} será la primera de este programa${p.material !== materialDe(db.perfil!) ? { pesa: ', ya con pesa rusa', mancuerna: ', ya con mancuerna', cuerpo: ', ya sin pesa' }[p.material] : ''}. Lo ya hecho se queda en el historial.`,
      aceptar: enCurso ? 'Volver a empezar' : 'Empezar',
    })
    if (!ok) return
    const error = await intentar((d) => empezarPrograma(mancuerna ? guardarMancuerna(d, mancuerna) : d, p.id), 'Programa elegido')
    if (error) return avisar(error)
    setHojaMancuerna(false)
    avisar(`Programa: ${p.nombre}`)
    navegar('/entrenar')
  }

  return (
    <div className="mx-auto max-w-lg">
      <BarraNavegacion titulo={p.nombre} atras="Programas" inicio="/entrenar/programas" />
      <p className="mb-1 text-[13px] font-medium text-zinc-500 uppercase">
        {NOMBRE_NIVEL[p.nivel]}. {NOMBRE_MATERIAL[p.material]}
      </p>
      <p className="mb-5 text-[17px]">{p.descripcion}</p>
      <Grupo titulo={`${p.semanas} semanas, ${p.sesionesSemana} sesiones por semana`} pie="Las sesiones se hacen en orden. Si un día no entrenas, la siguiente espera.">
        {p.sesiones.map((s, i) => {
          const hecha = progreso ? i < progreso.hechas : false
          const siguiente = progreso ? i === progreso.hechas : false
          return (
            <Fila
              key={s.id}
              a={`/entreno/${s.id}`}
              icono={
                <span className={`grid size-8 shrink-0 place-items-center rounded-full text-[13px] font-semibold ${hecha ? 'bg-[#34C759] text-white' : siguiente ? 'bg-marca-600 text-white' : 'bg-zinc-200 dark:bg-zinc-800'}`}>
                  {hecha ? <Check className="size-4" strokeWidth={3} /> : i + 1}
                </span>
              }
              texto={`Semana ${Math.floor(i / p.sesionesSemana) + 1}, ${s.titulo.toLowerCase()}`}
              detalle={s.subtitulo}
              valor={siguiente ? 'Siguiente' : undefined}
            />
          )
        })}
      </Grupo>
      <button className={`${enCurso ? 'boton-secundario' : 'boton-primario'} h-12 w-full rounded-xl text-[17px]`} onClick={() => void empezar()}>
        {enCurso ? 'Volver a empezar' : 'Empezar este programa'}
      </button>
      <HojaMancuerna abierta={hojaMancuerna} inicial={db.perfil.mancuerna} boton="Seguir" onCerrar={() => setHojaMancuerna(false)} onGuardar={(pesos) => void empezar(pesos)} />
    </div>
  )
}

// ---------------------------------------------------------------------------- Ejercicios

export function Ejercicios() {
  const [grupo, setGrupo] = useState<GrupoEjercicio | 'todos'>(() => (sessionStorage.getItem('puchigym-ejercicios-grupo') as GrupoEjercicio | null) ?? 'todos')
  const elegir = (g: GrupoEjercicio | 'todos') => {
    sessionStorage.setItem('puchigym-ejercicios-grupo', g)
    setGrupo(g)
  }
  const lista = CATALOGO.filter((e) => grupo === 'todos' || e.grupo === grupo)
  return (
    <div className="mx-auto max-w-lg">
      <BarraNavegacion titulo="Ejercicios" atras="Entrenar" inicio="/entrenar" />
      <div className="mb-4 flex flex-wrap gap-2">
        <Chip activo={grupo === 'todos'} onClick={() => elegir('todos')}>
          Todos
        </Chip>
        {(['pesa', 'mancuerna', 'cuerpo', 'movilidad'] as const).map((g) => (
          <Chip key={g} activo={grupo === g} onClick={() => elegir(g)}>
            {NOMBRE_GRUPO[g]}
          </Chip>
        ))}
      </div>
      <Grupo pie="Todos se hacen en casa, sin saltos ni golpes.">
        {lista.map((e) => (
          <Fila key={e.id} a={`/entrenar/ejercicio/${e.id}`} icono={<Figura id={e.id} className="size-12 shrink-0 rounded-xl bg-zinc-100 dark:bg-zinc-800" />} texto={e.nombre} detalle={`${e.musculos}. ${NOMBRE_NIVEL[e.nivel]}`} />
        ))}
      </Grupo>
    </div>
  )
}

export function EjercicioDetalle() {
  const { id = '' } = useParams()
  // También se abre desde las marcas de Progreso (v0.10.0): vuelve allí
  const desdeMarcas = useLocation().pathname.startsWith('/progreso')
  const db = useDatos()
  const hoy = useHoy()
  const { avisar } = useInterfaz()
  const evolucion = useMemo(() => (existeEjercicio(id) ? evolucionEjercicio(db.sesiones, id) : []), [db.sesiones, id])
  const historial = useMemo(
    () =>
      db.sesiones
        .filter((s) => !s.prueba || true)
        .flatMap((s) => s.series.filter((x) => x.ejercicio === id).map((x) => ({ ...x, fecha: s.fecha, sesion: s.id })))
        .sort((a, b) => (a.fecha < b.fecha ? 1 : -1)),
    [db.sesiones, id],
  )
  if (!existeEjercicio(id)) return <Navigate to="/entrenar/ejercicios" replace />
  const e = ejercicio(id)
  const elegida = db.perfil?.variantes[id] ?? e.inicial ?? 0

  const usar = async (v: number) => {
    const error = await intentar((d) => elegirVariante(d, id, v), 'Variante elegida')
    if (error) return avisar(error)
    avisar(`Usarás: ${e.variantes?.[v]}`)
  }
  const molestia = db.perfil?.molestias.find((m) => m.ejercicio === id && m.hasta >= hoy)
  const molesta = molestiaActiva(db.perfil?.molestias, id, hoy)
  const marcar = async () => {
    const error = await intentar((d) => (molesta ? quitarMolestia(d, id) : marcarMolestia(d, id, hoy)), molesta ? 'Molestia quitada' : 'Ejercicio que molesta')
    if (error) return avisar(error)
    avisar(molesta ? 'Vuelve a entrar en tus sesiones' : `Durante ${DIAS_MOLESTIA} días se cambia por algo más suave`)
  }
  const nivel = db.perfil?.progresion[id]?.nivel ?? 0
  // Mancuerna: el peso de este ejercicio, que se puede fijar a mano (v0.6.0)
  const mancuerna = e.grupo === 'mancuerna' ? (db.perfil?.mancuerna ?? []) : []
  const kgPropio = db.perfil?.kg_mancuerna[id]
  const fijarKg = async (kg: number) => {
    const error = await intentar((d) => subirKgMancuerna(d, id, kg), 'Peso de mancuerna elegido')
    avisar(error ?? `${e.nombre}: ${formatearPesa(kg)} kg`)
  }

  // Por sesión: la mejor serie de cada día
  const porDia = new Map<string, (typeof historial)[number]>()
  for (const h of historial) {
    const actual = porDia.get(h.fecha)
    const valor = (x: typeof h) => (x.kg ?? 1) * (x.reps ?? x.segundos ?? 0)
    if (!actual || valor(h) > valor(actual)) porDia.set(h.fecha, h)
  }
  const ultimos = [...porDia.values()].slice(0, 8)
  const series = historial.length
  const mejor = historial.reduce<number | null>((m, h) => Math.max(m ?? 0, h.reps ?? h.segundos ?? 0), null)

  return (
    <div className="mx-auto max-w-lg">
      <BarraNavegacion titulo={e.nombre} atras={desdeMarcas ? 'Marcas' : 'Ejercicios'} inicio={desdeMarcas ? '/progreso/marcas' : '/entrenar/ejercicios'} />
      <div className="tarjeta mb-5 p-2">
        <Figura id={e.id} animar className="mx-auto aspect-square w-full max-w-[300px]" etiqueta={e.nombre} />
      </div>
      <p className="mb-1 text-[13px] font-medium text-zinc-500 uppercase">
        {NOMBRE_GRUPO[e.grupo]}. {NOMBRE_NIVEL[e.nivel]}
        {e.porLados ? '. Por lados' : ''}
      </p>
      <p className="mb-5 text-[17px]">{e.musculos}</p>

      <Grupo titulo="Cómo se hace">
        <ol className="list-decimal space-y-2 py-3 pr-4 pl-9 text-[17px]">
          {e.tecnica.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ol>
      </Grupo>
      {e.errores.length > 0 && (
        <Grupo titulo="Errores habituales">
          <ul className="list-disc space-y-2 py-3 pr-4 pl-9 text-[17px]">
            {e.errores.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </Grupo>
      )}
      {e.variantes ? (
        <Grupo titulo="Variantes, de más fácil a más difícil" pie="Cambia a la siguiente cuando hagas todas las repeticiones con buena técnica dos sesiones seguidas.">
          {e.variantes.map((v, i) => (
            <button key={v} className="fila active:bg-zinc-100 dark:active:bg-zinc-800" onClick={() => void usar(i)}>
              <span className="flex-1 text-left text-[17px]">{v}</span>
              {elegida === i && <Check className="size-5 text-marca-600 dark:text-marca-500" strokeWidth={2.5} />}
            </button>
          ))}
        </Grupo>
      ) : (
        (e.facil || e.dificil) && (
          <Grupo titulo="Para ajustarlo">
            {e.facil && (
              <div className="fila">
                <span className="flex-1">
                  <span className="block text-[13px] text-zinc-500">Más fácil</span>
                  <span className="block text-[17px]">{e.facil}</span>
                </span>
              </div>
            )}
            {e.dificil && (
              <div className="fila">
                <span className="flex-1">
                  <span className="block text-[13px] text-zinc-500">Más difícil</span>
                  <span className="block text-[17px]">{e.dificil}</span>
                </span>
              </div>
            )}
          </Grupo>
        )
      )}
      {mancuerna.length > 0 && (
        <Grupo titulo="Peso de la mancuerna" pie={kgPropio === undefined ? 'Ahora usa el peso que marca el programa. Si eliges uno, se usará siempre en este ejercicio y la progresión empezará de cero.' : 'Sube solo cuando te salga con margen; la app te lo propone al terminar la sesión.'}>
          <div className="flex flex-wrap gap-2 px-4 py-3">
            {mancuerna.map((k) => (
              <Chip key={k} activo={kgPropio === k} onClick={() => void fijarKg(k)}>
                {formatearPesa(k)} kg
              </Chip>
            ))}
          </div>
        </Grupo>
      )}
      {evolucion.length >= 2 && (
        <Grupo titulo="Evolución" pie={`Mejor serie de cada sesión${e.grupo === 'pesa' || e.grupo === 'mancuerna' ? ', con su peso' : ''}. Al cambiar de variante, el número puede bajar: el ejercicio es más difícil.`}>
          <div className="px-3 pt-3 pb-1">
            <GraficoLinea
              puntos={evolucion.map((x) => ({ fecha: x.fecha, valor: x.valor, detalle: `${x.segundos ? `${x.valor} s` : `${x.valor} repeticiones`}${x.kg ? ` con ${formatearPesa(x.kg)} kg` : ''}. ${nombreConVariante(e, x.variante)}` }))}
              unidad={e.medida === 'segundos' ? 's' : 'repeticiones'}
              color={e.grupo === 'pesa' || e.grupo === 'mancuerna' ? 'var(--serie-pesas)' : 'var(--serie-peso)'}
              etiqueta={`Evolución de ${e.nombre}`}
              desdeCero
            />
          </div>
        </Grupo>
      )}
      {nivel > 0 && (
        <p className="-mt-3 mb-5 px-4 text-[13px] text-zinc-500">
          Has subido {nivel} de {MAX_PROGRESION} pasos: {nivel * incrementoDe(e)} {e.medida === 'segundos' ? 's' : e.porLados ? 'por lado' : 'repeticiones'} más que el programa.
        </p>
      )}
      {e.grupo !== 'movilidad' && (
        <Grupo pie={molestia ? `Hasta el ${diaLargo(molestia.hasta)} se cambia por una variante más fácil o por otro ejercicio.` : `Si te molesta, durante ${DIAS_MOLESTIA} días se cambia por una variante más fácil o por un ejercicio que no cargue esa zona. Si es dolor, consulta a un médico.`}>
          <button className={`fila justify-center text-[17px] ${molesta ? 'text-marca-700 dark:text-marca-500' : 'text-[#FF3B30]'}`} onClick={() => void marcar()}>
            {molesta ? 'Ya no me molesta' : 'Me molesta'}
          </button>
        </Grupo>
      )}
      <Grupo titulo="Tu historial" pie={series ? `${plural(series, 'serie', 'series')} en total. Lo mejor: ${formatearNumero(mejor ?? 0)} ${e.medida === 'segundos' ? 's' : 'repeticiones'}.` : undefined}>
        {ultimos.length ? (
          ultimos.map((h) => (
            <div key={h.fecha} className="fila">
              <span className="w-16 shrink-0 text-[15px] text-zinc-500">{fechaCorta(h.fecha)}</span>
              <span className="flex-1 truncate text-[15px]">{nombreConVariante(e, h.variante)}</span>
              <span className="cifras text-[17px] font-semibold">
                {h.reps !== null ? `${h.reps}` : `${h.segundos} s`}
                {h.kg ? ` × ${formatearPesa(h.kg)} kg` : ''}
              </span>
            </div>
          ))
        ) : (
          <p className="px-4 py-3 text-[15px] text-zinc-500">Aún no lo has hecho.</p>
        )}
      </Grupo>
    </div>
  )
}
