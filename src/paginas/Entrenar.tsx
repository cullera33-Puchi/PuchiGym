import { Bike, BookOpen, Check, Play } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { Barra, BarraNavegacion, Chip, Contador, Encabezado, Fila, Grupo } from '../componentes/comunes'
import { Segmentado, useInterfaz } from '../componentes/Interfaz'
import { IconoPesa } from '../componentes/iconos'
import { intentar, useDatos } from '../datos/ProveedorDatos'
import { actualizarPerfil, elegirVariante, empezarPrograma } from '../datos/operaciones'
import { Figura } from '../figuras/Figura'
import { biciDeNivel, duracionBici, siguienteBici, TEXTO_INTENSIDAD, vatiosObjetivo } from '../lib/bici'
import { EJERCICIOS, ejercicio, existeEjercicio, NOMBRE_GRUPO, NOMBRE_NIVEL, nombreConVariante, type Grupo as GrupoEjercicio } from '../lib/ejercicios'
import { fechaCorta } from '../lib/fechas'
import { formatearNumero, plural } from '../lib/formato'
import { crearPasos, estimarMinutos } from '../lib/pasos'
import { progresoPrograma } from '../lib/plan'
import { ejerciciosDe, PROGRAMAS, programa as buscarPrograma, PRUEBA, SUELTAS, type Plantilla } from '../lib/programas'
import type { Perfil } from '../lib/tipos'

const CLAVE_VISTA = 'puchigym-entrenar-vista'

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
            ['pesas', 'Pesa y cuerpo'],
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
  const progreso = progresoPrograma(perfil, db.sesiones)
  const sig = progreso.siguiente
  return (
    <>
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
              <p className="text-[13px] text-zinc-500">Unos {estimarMinutos(crearPasos(sig, perfil))} minutos</p>
            </div>
            <Miniaturas p={sig} />
            <button className="boton-primario boton-grande h-12 w-full rounded-xl text-[17px] font-semibold" onClick={() => onAbrir(`/entreno/${sig.id}`)}>
              <Play className="size-5 fill-current" /> Empezar
            </button>
          </>
        ) : (
          <button className="boton-primario h-12 w-full rounded-xl text-[17px]" onClick={() => onAbrir('/entrenar/programas')}>
            Elegir el siguiente programa
          </button>
        )}
      </section>

      <Grupo titulo="Sesiones sueltas" pie="No cuentan para el programa, pero sí para la semana y las calorías.">
        {[PRUEBA, ...SUELTAS].map((p) => (
          <Fila
            key={p.id}
            a={`/entreno/${p.id}`}
            icono={<Figura id={ejerciciosDe(p)[0]} className="size-10 shrink-0 rounded-lg bg-zinc-100 dark:bg-zinc-800" />}
            texto={p.titulo}
            detalle={`${p.subtitulo}. Unos ${estimarMinutos(crearPasos(p, perfil))} min`}
          />
        ))}
      </Grupo>

      <Grupo>
        <Fila a="/entrenar/programas" icono={<IconoPesa className="size-6 text-marca-600" />} texto="Programas" detalle="Por nivel, para cuando acabes este" />
        <Fila a="/entrenar/ejercicios" icono={<BookOpen className="size-6 text-marca-600" strokeWidth={1.75} />} texto="Ejercicios" detalle={`${EJERCICIOS.length} ejercicios, con su técnica`} />
      </Grupo>
    </>
  )
}

function VistaBici({ perfil, onAbrir }: { perfil: Perfil; onAbrir: (a: string) => void }) {
  const db = useDatos()
  const { avisar } = useInterfaz()
  const sig = siguienteBici(perfil.nivel, db.sesiones)
  const ref = perfil.vatios_comodos
  const cambiarRef = async (v: number) => {
    const error = await intentar((d) => actualizarPerfil(d, { vatios_comodos: v }), 'Vatios de referencia')
    if (error) avisar(error)
  }
  return (
    <>
      <section className="tarjeta mb-5 space-y-3">
        <p className="text-[13px] font-medium text-zinc-500 uppercase">Siguiente sesión guiada</p>
        <div>
          <h2 className="text-[20px] font-bold">{sig.nombre}</h2>
          <p className="text-[15px] text-zinc-500">{sig.descripcion}</p>
        </div>
        <button className="boton-primario boton-grande h-12 w-full rounded-xl text-[17px] font-semibold" onClick={() => onAbrir(`/bici/${sig.id}`)}>
          <Play className="size-5 fill-current" /> Empezar
        </button>
        <button className="boton-texto w-full py-1" onClick={() => onAbrir('/bici-apuntar')}>
          Pedalear sin guía y apuntarlo
        </button>
      </section>

      <Grupo titulo="Sesiones guiadas">
        {biciDeNivel(perfil.nivel).map((b) => (
          <Fila key={b.id} a={`/bici/${b.id}`} icono={<Bike className="size-6 text-[#34C759]" strokeWidth={1.75} />} texto={b.nombre} detalle={`${Math.round(duracionBici(b) / 60)} min. ${NOMBRE_NIVEL[b.nivel]}`} />
        ))}
      </Grupo>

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
  return (
    <div className="mx-auto max-w-lg">
      <BarraNavegacion titulo="Programas" atras="Entrenar" inicio="/entrenar" />
      {(['principiante', 'intermedio', 'avanzado'] as const).map((n) => (
        <Grupo key={n} titulo={NOMBRE_NIVEL[n]}>
          {PROGRAMAS.filter((p) => p.nivel === n).map((p) => (
            <Fila key={p.id} a={`/entrenar/programa/${p.id}`} texto={p.nombre} detalle={`${p.semanas} semanas, ${p.sesionesSemana} sesiones por semana`} valor={p.id === actual ? 'En curso' : undefined} />
          ))}
        </Grupo>
      ))}
      <p className="px-4 text-[13px] text-zinc-500">Con una sola pesa se progresa con más repeticiones, más series, menos descanso y ejercicios a una mano. Si tienes otra pesa, añádela en Ajustes y la app la usará en los ejercicios pesados.</p>
    </div>
  )
}

export function ProgramaDetalle() {
  const { id = '' } = useParams()
  const db = useDatos()
  const navegar = useNavigate()
  const { avisar, confirmar } = useInterfaz()
  const p = buscarPrograma(id)
  if (!p || !db.perfil) return <Navigate to="/entrenar/programas" replace />
  const enCurso = db.perfil.programa_id === p.id
  const progreso = enCurso ? progresoPrograma(db.perfil, db.sesiones) : null

  const empezar = async () => {
    const ok = await confirmar({
      titulo: enCurso ? 'Volver a empezar' : `Empezar «${p.nombre}»`,
      texto: enCurso ? 'El programa vuelve a la primera sesión. Lo ya hecho se queda en el historial.' : 'Tu próxima sesión de pesas será la primera de este programa. Lo ya hecho se queda en el historial.',
      aceptar: enCurso ? 'Volver a empezar' : 'Empezar',
    })
    if (!ok) return
    const error = await intentar((d) => empezarPrograma(d, p.id), 'Programa elegido')
    if (error) return avisar(error)
    avisar(`Programa: ${p.nombre}`)
    navegar('/entrenar')
  }

  return (
    <div className="mx-auto max-w-lg">
      <BarraNavegacion titulo={p.nombre} atras="Programas" inicio="/entrenar/programas" />
      <p className="mb-1 text-[13px] font-medium text-zinc-500 uppercase">{NOMBRE_NIVEL[p.nivel]}</p>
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
  const lista = EJERCICIOS.filter((e) => grupo === 'todos' || e.grupo === grupo)
  return (
    <div className="mx-auto max-w-lg">
      <BarraNavegacion titulo="Ejercicios" atras="Entrenar" inicio="/entrenar" />
      <div className="mb-4 flex flex-wrap gap-2">
        <Chip activo={grupo === 'todos'} onClick={() => elegir('todos')}>
          Todos
        </Chip>
        {(['pesa', 'cuerpo', 'movilidad'] as const).map((g) => (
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
  const db = useDatos()
  const { avisar } = useInterfaz()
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
      <BarraNavegacion titulo={e.nombre} atras="Ejercicios" inicio="/entrenar/ejercicios" />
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
      <Grupo titulo="Tu historial" pie={series ? `${plural(series, 'serie', 'series')} en total. Lo mejor: ${formatearNumero(mejor ?? 0)} ${e.medida === 'segundos' ? 's' : 'repeticiones'}.` : undefined}>
        {ultimos.length ? (
          ultimos.map((h) => (
            <div key={h.fecha} className="fila">
              <span className="w-16 shrink-0 text-[15px] text-zinc-500">{fechaCorta(h.fecha)}</span>
              <span className="flex-1 truncate text-[15px]">{nombreConVariante(e, h.variante)}</span>
              <span className="cifras text-[17px] font-semibold">
                {h.reps !== null ? `${h.reps}` : `${h.segundos} s`}
                {h.kg ? ` × ${h.kg} kg` : ''}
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
