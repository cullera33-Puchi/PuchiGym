/**
 * Comida (v0.8.0): registro del día por momentos, objetivo de calorías y de proteína, y el ayuno en la misma
 * pestaña («Registro» y «Ayuno»). Los productos y las comidas habituales están en src/paginas/Productos.tsx.
 */
import { BookmarkPlus, Check, ChevronLeft, ChevronRight, Copy, PackageSearch, Plus, ScanBarcode, Star, Target, Timer, Trash2, Utensils, Zap } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Barra, Chip, Encabezado, Fila, Grupo } from '../componentes/comunes'
import { Escaner } from '../componentes/Escaner'
import { Hoja, Segmentado, useInterfaz } from '../componentes/Interfaz'
import { useAhora } from '../componentes/useAhora'
import { useHoy } from '../componentes/useHoy'
import { intentar, intentarDeshacible, useDatos } from '../datos/ProveedorDatos'
import { actualizarComida, actualizarPerfil, apuntar, apuntarPeso, borrarApuntes, cambiarApunte, configurarComida, copiarApuntes, guardarHabitual, nuevoId } from '../datos/operaciones'
import { propuestaAjuste } from '../lib/alimentacion'
import { estadoAyuno, horaDe, textoDuracion } from '../lib/ayuno'
import { diaLargo, diaSemana, sumarDias } from '../lib/fechas'
import { formatearCambioKg, formatearKg, formatearNumero, leerNumero, plural } from '../lib/formato'
import {
  actividadPropuesta,
  apunteDe,
  apuntesDe,
  apuntesMomento,
  buscarProductos,
  calcularObjetivo,
  edadDe,
  HORA_MOMENTO,
  horaLocal,
  MINIMO_KCAL,
  MOMENTOS,
  NOMBRE_ACTIVIDAD,
  NOMBRE_MOMENTO,
  objetivoComida,
  pesoActual,
  PROTEINA_G_KG,
  recientes,
  RITMOS,
  sumar,
  textoCantidad,
  valoresDe,
  type ObjetivoComida,
} from '../lib/nutricion'
import { productoPorCodigo } from '../lib/openFoodFacts'
import { dejarPendiente, tomarPendiente, type ApuntePendiente } from '../lib/pendiente'
import { registrar } from '../lib/registro'
import { SUPERMERCADOS } from '../lib/supermercados'
import type { Actividad, Apunte, BaseDatos, Momento, Producto, Sexo } from '../lib/tipos'
import { VistaAyuno } from './Ayuno'

export function Comida() {
  const db = useDatos()
  const [params, setParams] = useSearchParams()
  const vista = params.get('vista') === 'ayuno' ? 'ayuno' : 'registro'
  const navegar = useNavigate()
  return (
    <>
      <Encabezado
        titulo="Comida"
        accion={
          <button aria-label="Productos" className="boton-icono size-11" onClick={() => navegar('/comida/productos')}>
            <PackageSearch className="size-6" />
          </button>
        }
      />
      <div className="mb-4">
        <Segmentado
          etiqueta="Vista"
          valor={vista}
          onCambio={(v) => setParams(v === 'ayuno' ? { vista: 'ayuno' } : {}, { replace: true })}
          opciones={[
            ['registro', 'Registro'],
            ['ayuno', 'Ayuno'],
          ]}
        />
      </div>
      {vista === 'ayuno' ? <VistaAyuno /> : db.comida ? <Registro db={db} /> : <PrimeraVez />}
    </>
  )
}

/* ---------- Registro del día ---------- */

function Registro({ db }: { db: BaseDatos }) {
  const hoy = useHoy()
  const navegar = useNavigate()
  const { avisar } = useInterfaz()
  // Al volver de dar de alta un producto escaneado, se sigue apuntándolo donde se dejó
  const [inicial, setInicial] = useState<ApuntePendiente | null>(() => tomarPendiente())
  const [fecha, setFecha] = useState(() => inicial?.fecha ?? hoy)
  const [anadir, setAnadir] = useState<Momento | null>(() => inicial?.momento ?? null)
  const [editar, setEditar] = useState<Apunte | null>(null)
  const [detalle, setDetalle] = useState(false)
  const objetivo = useMemo(() => objetivoComida(db, hoy), [db, hoy])
  const apuntes = apuntesDe(db, fecha)
  const total = sumar(apuntes)
  const ayer = sumarDias(fecha, -1)

  const repetir = async (origen: Apunte[], que: string) => {
    const { error, deshacer } = await intentarDeshacible((d) => copiarApuntes(d, origen, fecha), 'Comida repetida')
    if (error) return avisar(error)
    registrar('info', 'Comida repetida', { apuntes: origen.length })
    avisar(`${que}: ${plural(origen.length, 'producto', 'productos')} apuntados`, { texto: 'Deshacer', fn: () => void deshacer() })
  }
  const guardarComoHabitual = async (momento: Momento, lista: Apunte[]) => {
    const items = lista.filter((a) => a.producto_id).map((a) => ({ producto_id: a.producto_id as string, cantidad: a.cantidad }))
    if (!items.length) return avisar('Los apuntes rápidos no se pueden guardar como comida habitual')
    const nombre = `${NOMBRE_MOMENTO[momento]} del ${diaSemana(fecha)}`
    const error = await intentar((d) => guardarHabitual(d, { id: nuevoId(), nombre, momento, items }), 'Comida habitual guardada')
    if (error) return avisar(error)
    avisar(`Guardada como «${nombre}». Cámbiale el nombre en Comidas habituales`, { texto: 'Ver', fn: () => navegar('/comida/habituales') }, 6000)
  }

  return (
    <>
      <div className="mb-3 flex items-center justify-between">
        <button aria-label="Día anterior" className="boton-icono size-11" onClick={() => setFecha(ayer)}>
          <ChevronLeft className="size-6" />
        </button>
        <button className="min-h-11 text-[17px] font-semibold" onClick={() => setFecha(hoy)}>
          {fecha === hoy ? 'Hoy' : fecha === sumarDias(hoy, -1) ? 'Ayer' : `${diaSemana(fecha).replace(/^./, (c) => c.toUpperCase())}, ${diaLargo(fecha)}`}
        </button>
        <button aria-label="Día siguiente" className="boton-icono size-11" disabled={fecha >= hoy} onClick={() => setFecha(sumarDias(fecha, 1))}>
          <ChevronRight className="size-6" />
        </button>
      </div>

      <section className="tarjeta mb-4 space-y-3">
        {objetivo ? (
          <>
            <BarraNutriente etiqueta="Calorías" valor={total.kcal} objetivo={objetivo.kcal} unidad="kcal" />
            <BarraNutriente etiqueta="Proteína" valor={total.proteinas} objetivo={objetivo.proteinas} unidad="g" />
            <p className="text-[15px]">
              {total.kcal <= objetivo.kcal ? (
                <>
                  Te quedan <strong className="cifras">{formatearNumero(objetivo.kcal - total.kcal)} kcal</strong>
                </>
              ) : (
                <>
                  Te has pasado <strong className="cifras">{formatearNumero(total.kcal - objetivo.kcal)} kcal</strong>
                </>
              )}
              {total.proteinas < objetivo.proteinas && total.apuntes > 0 ? ` y ${formatearNumero(objetivo.proteinas - total.proteinas)} g de proteína para el objetivo` : ''}.
            </p>
          </>
        ) : (
          <p className="text-[15px] text-zinc-600 dark:text-zinc-400">Apunta tu peso para calcular el objetivo de calorías. Mientras, se suma lo que comes: {formatearNumero(total.kcal)} kcal.</p>
        )}
        <button className="boton-texto min-h-9 text-[15px]" onClick={() => setDetalle(true)}>
          Detalle y cómo se calcula
        </button>
      </section>

      <PropuestaObjetivo db={db} hoy={hoy} />

      <AvisoAyuno db={db} onVer={() => navegar('/comida?vista=ayuno', { replace: true })} />

      {MOMENTOS.map((m) => {
        const lista = apuntes.filter((a) => a.momento === m)
        const deAyer = lista.length ? [] : apuntesMomento(db, ayer, m)
        const kcal = sumar(lista).kcal
        return (
          <Grupo
            key={m}
            titulo={
              <span className="flex items-baseline justify-between pr-1">
                <span>{NOMBRE_MOMENTO[m]}</span>
                {kcal > 0 && <span className="cifras normal-case">{formatearNumero(kcal)} kcal</span>}
              </span>
            }
          >
            {lista.map((a) => (
              <button key={a.id} className="fila active:bg-zinc-100 dark:active:bg-zinc-800" onClick={() => setEditar(a)}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[17px]">{a.nombre}</span>
                  <span className="block text-[13px] text-zinc-500">
                    {textoCantidad(a.cantidad, a.unidad)}, {a.hora}
                    {!a.rompe_ayuno ? ', no rompe el ayuno' : ''}
                  </span>
                </span>
                <span className="cifras text-[17px] text-zinc-500">{formatearNumero(a.kcal)}</span>
              </button>
            ))}
            {deAyer.length > 0 && (
              <button className="fila active:bg-zinc-100 dark:active:bg-zinc-800" onClick={() => void repetir(deAyer, `${NOMBRE_MOMENTO[m]} como el día anterior`)}>
                <Copy className="size-5 shrink-0 text-marca-700 dark:text-marca-500" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[17px] text-marca-700 dark:text-marca-500">Igual que {fecha === hoy ? 'ayer' : 'el día anterior'}</span>
                  <span className="block truncate text-[13px] text-zinc-500">
                    {deAyer.map((a) => a.nombre).join(', ')}, {formatearNumero(sumar(deAyer).kcal)} kcal
                  </span>
                </span>
              </button>
            )}
            <div className="flex">
              <button className="fila flex-1 text-marca-700 active:bg-zinc-100 dark:text-marca-500 dark:active:bg-zinc-800" onClick={() => setAnadir(m)} aria-label={`Añadir a ${NOMBRE_MOMENTO[m]}`}>
                <Plus className="size-5 shrink-0" strokeWidth={2.25} />
                <span className="text-[17px]">Añadir</span>
              </button>
              {lista.length > 1 && (
                <button aria-label={`Guardar ${NOMBRE_MOMENTO[m]} como comida habitual`} className="boton-icono mr-2 size-11 self-center" onClick={() => void guardarComoHabitual(m, lista)}>
                  <BookmarkPlus className="size-5" />
                </button>
              )}
            </div>
          </Grupo>
        )
      })}

      <Grupo>
        <Fila a="/comida/habituales" icono={<Star className="size-5 text-marca-700 dark:text-marca-500" />} texto="Comidas habituales" valor={db.habituales.length ? formatearNumero(db.habituales.length) : undefined} />
        <Fila a="/comida/productos" icono={<PackageSearch className="size-5 text-marca-700 dark:text-marca-500" />} texto="Productos" valor={formatearNumero(db.productos.filter((p) => !p.archivado).length)} />
        <Fila onClick={() => navegar('/ajustes/comida', { state: { atras: 'Comida' } })} icono={<Target className="size-5 text-marca-700 dark:text-marca-500" />} texto="Tu objetivo" valor={objetivo ? `${formatearNumero(objetivo.kcal)} kcal` : undefined} />
      </Grupo>

      <HojaAnadir
        db={db}
        fecha={fecha}
        hoy={hoy}
        momento={anadir}
        inicial={inicial}
        onCerrar={() => {
          setAnadir(null)
          setInicial(null)
        }}
      />
      <HojaApunte db={db} apunte={editar} onCerrar={() => setEditar(null)} />
      <HojaDetalle abierta={detalle} onCerrar={() => setDetalle(false)} apuntes={apuntes} objetivo={objetivo} />
    </>
  )
}

/** Objetivo adaptativo (v0.9.0): con dos semanas de datos, se propone ajustar el gasto al real. Nunca solo */
function PropuestaObjetivo({ db, hoy }: { db: BaseDatos; hoy: string }) {
  const { avisar } = useInterfaz()
  const p = useMemo(() => propuestaAjuste(db, hoy), [db, hoy])
  if (!p || !db.comida) return null
  const c = db.comida
  const decidir = async (aceptar: boolean) => {
    const ajuste = aceptar ? { factor: p.real.factor, fecha: hoy } : { factor: c.ajuste?.factor ?? null, fecha: hoy }
    const { error, deshacer } = await intentarDeshacible((d) => actualizarComida(d, { ajuste }), aceptar ? 'Objetivo ajustado' : 'Ajuste descartado')
    if (error) return avisar(error)
    registrar('info', aceptar ? 'Objetivo ajustado con datos reales' : 'Ajuste del objetivo descartado', { dias: p.real.dias, limitado: p.real.limitado })
    avisar(aceptar ? `Objetivo: ${formatearNumero(p.kcalNuevo)} kcal al día` : 'Sigues con el objetivo de ahora: lo vuelvo a mirar en una semana', { texto: 'Deshacer', fn: () => void deshacer() })
  }
  return (
    <section className="tarjeta mb-4 space-y-2" aria-label="Ajustar el objetivo">
      <p className="text-[17px] font-semibold">Tu gasto real es {p.real.gasto > p.gastoActual ? 'mayor' : 'menor'} de lo calculado</p>
      <p className="text-[15px]">
        En {plural(p.real.dias, 'día apuntado', 'días apuntados')} de las últimas 4 semanas has comido {formatearNumero(p.real.ingesta)} kcal de media y tu peso va a {formatearCambioKg(p.real.kgSemana)} por semana. Eso da un gasto de unas{' '}
        {formatearNumero(p.real.gasto)} kcal al día; ahora se cuenta con {formatearNumero(p.gastoActual)}.
      </p>
      <p className="text-[15px]">
        Propuesta: <strong className="cifras">{formatearNumero(p.kcalNuevo)} kcal al día</strong> (ahora {formatearNumero(p.kcalActual)}).
      </p>
      {p.real.limitado && <p className="text-[13px] text-zinc-500">La diferencia sale muy grande: puede que falten cosas por apuntar. El ajuste se queda en el límite.</p>}
      <div className="grid grid-cols-2 gap-2 pt-1">
        <button className="boton-secundario h-11 rounded-xl" onClick={() => void decidir(false)}>
          Ahora no
        </button>
        <button className="boton-primario h-11 rounded-xl" onClick={() => void decidir(true)}>
          Ajustar
        </button>
      </div>
    </section>
  )
}

function BarraNutriente({ etiqueta, valor, objetivo, unidad }: { etiqueta: string; valor: number; objetivo: number; unidad: string }) {
  const pasado = valor > objetivo
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between">
        <span className="text-[15px] font-semibold">{etiqueta}</span>
        <span className="cifras text-[15px] text-zinc-600 dark:text-zinc-400">
          <strong className={`text-[20px] ${pasado && unidad === 'kcal' ? 'text-[#FF3B30] dark:text-[#FF453A]' : 'text-zinc-900 dark:text-zinc-100'}`}>{formatearNumero(valor)}</strong> de {formatearNumero(objetivo)} {unidad}
        </span>
      </div>
      <Barra valor={objetivo ? valor / objetivo : 0} />
    </div>
  )
}

/** Una línea con el ayuno, si está activo */
function AvisoAyuno({ db, onVer }: { db: BaseDatos; onVer: () => void }) {
  const ahora = useAhora(30_000, db)
  const e = estadoAyuno(db, ahora)
  if (e.tipo === 'apagado') return null
  const texto =
    e.tipo === 'ayunando'
      ? `Ayunando: ${textoDuracion(ahora - e.inicio)} de ${e.objetivo} h, termina a las ${horaDe(e.finPrevisto)}`
      : e.tipo === 'ventana'
        ? `Ventana de comidas abierta hasta las ${horaDe(e.hasta)}`
        : 'Ayuno sin empezar'
  return (
    <button className="tarjeta mb-4 flex w-full items-center gap-3 py-3 text-left active:opacity-70" onClick={onVer}>
      <Timer className="size-5 shrink-0 text-marca-700 dark:text-marca-500" />
      <span className="min-w-0 flex-1 truncate text-[15px]">{texto}</span>
      <ChevronRight className="size-5 shrink-0 text-zinc-300 dark:text-zinc-600" />
    </button>
  )
}

/* ---------- Añadir ---------- */

type Lista = 'recientes' | 'favoritos' | 'habituales' | 'todos'

/** Lo escrito en el apunte rápido, tal cual */
interface Rapido {
  nombre: string
  kcal: string
  prot: string
}
const RAPIDO_VACIO: Rapido = { nombre: '', kcal: '', prot: '' }

/** Cantidad válida (más de 0 y hasta 5.000) o null */
function cantidadValida(texto: string): number | null {
  const c = leerNumero(texto)
  return c !== null && c > 0 && c <= 5000 ? c : null
}

/** Apunte rápido válido (nombre y calorías; la proteína es opcional) o null */
function rapidoValido(r: Rapido): { nombre: string; kcal: number; proteinas: number } | null {
  const k = leerNumero(r.kcal)
  const pr = r.prot.trim() ? leerNumero(r.prot) : 0
  if (!r.nombre.trim() || k === null || k < 0 || k > 5000 || pr === null || pr < 0 || pr > 300) return null
  return { nombre: r.nombre.trim(), kcal: Math.round(k), proteinas: Math.round(pr * 10) / 10 }
}

function HojaAnadir({ db, fecha, hoy, momento, inicial, onCerrar }: { db: BaseDatos; fecha: string; hoy: string; momento: Momento | null; inicial: ApuntePendiente | null; onCerrar: () => void }) {
  const { avisar } = useInterfaz()
  const navegar = useNavigate()
  const [lista, setLista] = useState<Lista>('recientes')
  const [buscar, setBuscar] = useState('')
  const [elegido, setElegido] = useState<Producto | null>(null)
  const [cantidad, setCantidad] = useState('')
  // null: no se está escribiendo un apunte rápido
  const [rapido, setRapido] = useState<Rapido | null>(null)
  // Lo apuntado desde que se abrió la hoja (v0.9.1): se enseña arriba y cuenta en el título; lo deshecho desaparece solo
  const [hechos, setHechos] = useState<string[]>([])
  const [escanear, setEscanear] = useState(false)
  // Siempre el último momento pedido (al cerrar, la hoja sigue mostrando el suyo mientras sale)
  const [m, setM] = useState<Momento>('desayuno')
  if (momento && momento !== m) setM(momento)
  const horaInicial = fecha === hoy ? horaLocal() : HORA_MOMENTO[m]
  const [hora, setHora] = useState(horaInicial)

  const elegir = (p: Producto | null) => {
    setElegido(p)
    setCantidad(p ? redondeo(p.racion?.cantidad ?? 100) : '')
  }

  useEffect(() => {
    if (!momento) return
    setBuscar('')
    elegir(inicial?.producto_id ? (db.productos.find((p) => p.id === inicial.producto_id) ?? null) : null)
    setRapido(null)
    setHechos([])
    setHora(inicial?.hora ?? (fecha === hoy ? horaLocal() : HORA_MOMENTO[momento]))
    const tieneRecientes = recientes(db, 1).length > 0
    setLista(tieneRecientes ? 'recientes' : 'todos')
    // Solo al abrir
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [momento])

  const productos = useMemo(() => {
    if (buscar.trim()) return buscarProductos(db.productos, buscar).slice(0, 60)
    if (lista === 'recientes') return recientes(db)
    if (lista === 'favoritos') return db.productos.filter((p) => p.favorito && !p.archivado)
    if (lista === 'todos') return buscarProductos(db.productos, '').sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
    return []
  }, [db, buscar, lista])
  const apuntadosAhora = useMemo(() => {
    const ids = new Set(hechos)
    return db.apuntes.filter((a) => ids.has(a.id))
  }, [db, hechos])

  const anadir = async (nuevos: Apunte[], texto: string, alCerrar = false) => {
    if (!nuevos.length) return
    // La hoja vuelve a la lista antes de guardar: un segundo toque («Añadir» y después «Listo») no apunta dos veces
    const antes = { elegido, cantidad, rapido }
    setElegido(null)
    setRapido(null)
    setBuscar('')
    const { error, deshacer } = await intentarDeshacible((d) => apuntar(d, nuevos), 'Comida apuntada')
    if (error) {
      setElegido(antes.elegido)
      setCantidad(antes.cantidad)
      setRapido(antes.rapido)
      return avisar(error)
    }
    registrar('info', 'Comida apuntada', { apuntes: nuevos.length, ...(alCerrar ? { al_cerrar: true } : {}) })
    setHechos((h) => [...h, ...nuevos.map((a) => a.id)])
    avisar(texto, { texto: 'Deshacer', fn: () => void deshacer() })
  }

  /** Lo que está en pantalla listo para apuntar, «incompleto» si falta algo o null si no hay nada a medias */
  const enPantalla = (): { apuntes: Apunte[]; texto: string } | 'incompleto' | null => {
    if (elegido) {
      const c = cantidadValida(cantidad)
      if (c === null) return 'incompleto'
      const a = apunteDe(elegido, c, { id: nuevoId(), fecha, hora, momento: m })
      return { apuntes: [a], texto: `${elegido.nombre}: ${formatearNumero(a.kcal)} kcal` }
    }
    if (rapido) {
      const r = rapidoValido(rapido)
      if (!r) return rapido.nombre.trim() || rapido.kcal.trim() ? 'incompleto' : null
      const a: Apunte = { id: nuevoId(), fecha, hora, momento: m, producto_id: null, nombre: r.nombre, cantidad: 1, unidad: 'g', kcal: r.kcal, proteinas: r.proteinas, hidratos: 0, grasas: 0, rompe_ayuno: r.kcal > 0 }
      return { apuntes: [a], texto: `${r.nombre}: ${formatearNumero(r.kcal)} kcal` }
    }
    return null
  }

  // «Listo», arrastrar la hoja o tocar fuera (v0.9.1): lo que está en pantalla se apunta, con «Deshacer».
  // Antes se perdía: con el teclado abierto, «Añadir» quedaba debajo y lo único a la vista era «Listo»
  const cerrar = () => {
    const p = enPantalla()
    if (p === 'incompleto') {
      registrar('info', 'Hoja de añadir cerrada con algo incompleto')
      avisar(elegido ? `${elegido.nombre} no se ha apuntado: falta la cantidad` : 'El apunte rápido no se ha apuntado: falta el nombre o las calorías')
    } else if (p) void anadir(p.apuntes, p.texto, true)
    onCerrar()
  }

  // Código leído: si el producto ya está, a la cantidad; si no, a darlo de alta y se vuelve aquí
  const codigoLeido = (codigo: string) => {
    setEscanear(false)
    const p = productoPorCodigo(db.productos, codigo)
    registrar('info', 'Código escaneado al apuntar', { conocido: !!p })
    if (p) {
      setBuscar('')
      setRapido(null)
      return elegir(p)
    }
    dejarPendiente({ fecha, momento: m, hora })
    onCerrar()
    navegar(`/comida/producto/nuevo?codigo=${codigo}`)
  }

  const pendiente = elegido || rapido ? enPantalla() : null
  // «Añadir» va al pie de la hoja: con el teclado abierto sigue a la vista
  const acciones =
    elegido || rapido ? (
      <button
        className="boton-primario h-12 flex-1 rounded-xl text-[17px]"
        disabled={!pendiente || pendiente === 'incompleto'}
        onClick={() => {
          if (pendiente && pendiente !== 'incompleto') void anadir(pendiente.apuntes, pendiente.texto)
        }}
      >
        Añadir
      </button>
    ) : undefined

  const titulo = `Añadir a ${NOMBRE_MOMENTO[m].toLowerCase()}${apuntadosAhora.length ? ` (${apuntadosAhora.length})` : ''}`
  return (
    <>
      <Hoja abierta={!!momento} titulo={titulo} onCerrar={cerrar} listo="Listo" acciones={acciones}>
        {elegido ? (
          <PasoCantidad producto={elegido} cantidad={cantidad} setCantidad={setCantidad} hora={hora} setHora={setHora} onVolver={() => elegir(null)} />
        ) : rapido ? (
          <PasoRapido valor={rapido} cambiar={(c) => setRapido((r) => ({ ...(r ?? RAPIDO_VACIO), ...c }))} hora={hora} setHora={setHora} onVolver={() => setRapido(null)} />
        ) : (
          <div className="space-y-3">
            {apuntadosAhora.length > 0 && (
              <Grupo className="!mb-0" titulo={`Ya apuntado en ${NOMBRE_MOMENTO[m].toLowerCase()}`}>
                {apuntadosAhora.map((a) => (
                  <div key={a.id} className="fila">
                    <Check className="size-5 shrink-0 text-[#248A3D] dark:text-[#30D158]" strokeWidth={2.5} />
                    <span className="min-w-0 flex-1 truncate text-[15px]">{a.nombre}</span>
                    <span className="cifras shrink-0 text-[15px] text-zinc-500">
                      {a.producto_id ? `${textoCantidad(a.cantidad, a.unidad)}, ` : ''}
                      {formatearNumero(a.kcal)} kcal
                    </span>
                  </div>
                ))}
              </Grupo>
            )}
            <div className="flex gap-2">
              <input type="search" value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar producto, marca o supermercado" className="campo h-11 min-w-0 flex-1 text-[17px]" aria-label="Buscar producto" />
              <button aria-label="Escanear código de barras" className="boton-icono size-11 shrink-0" onClick={() => setEscanear(true)}>
                <ScanBarcode className="size-6" />
              </button>
            </div>
            {!buscar.trim() && (
              <Segmentado
                etiqueta="Lista"
                valor={lista}
                onCambio={setLista}
                opciones={[
                  ['recientes', 'Recientes'],
                  ['favoritos', 'Favoritos'],
                  ['habituales', 'Habituales'],
                  ['todos', 'Todos'],
                ]}
              />
            )}
            {lista === 'habituales' && !buscar.trim() ? (
              <ListaHabituales
                db={db}
                onElegir={(h) => {
                  const porId = new Map(db.productos.map((p) => [p.id, p]))
                  const nuevos = h.items.flatMap((i) => {
                    const p = porId.get(i.producto_id)
                    return p ? [apunteDe(p, i.cantidad, { id: nuevoId(), fecha, hora, momento: m })] : []
                  })
                  if (!nuevos.length) return avisar('Los productos de esa comida habitual ya no están en la lista')
                  void anadir(nuevos, `${h.nombre}: ${formatearNumero(sumar(nuevos).kcal)} kcal`)
                }}
              />
            ) : (
              <div className="lista divide-y divide-zinc-200/80 dark:divide-zinc-800">
                {productos.map((p) => (
                  <FilaProducto key={p.id} p={p} onClick={() => elegir(p)} />
                ))}
                {!productos.length && (
                  <p className="px-4 py-3 text-[15px] text-zinc-500">
                    {buscar.trim() ? 'Nada con ese nombre.' : lista === 'favoritos' ? 'Marca favoritos con la estrella en la ficha del producto.' : 'Aún no has apuntado nada: busca o mira Todos.'}
                  </p>
                )}
              </div>
            )}
            <div className="lista divide-y divide-zinc-200/80 dark:divide-zinc-800">
              <button className="fila active:bg-zinc-100 dark:active:bg-zinc-800" onClick={() => setRapido(RAPIDO_VACIO)}>
                <Zap className="size-5 shrink-0 text-marca-700 dark:text-marca-500" />
                <span className="flex-1 text-[17px]">Apunte rápido (solo calorías)</span>
              </button>
              <button
                className="fila active:bg-zinc-100 dark:active:bg-zinc-800"
                onClick={() => {
                  onCerrar()
                  navegar('/comida/producto/nuevo')
                }}
              >
                <Plus className="size-5 shrink-0 text-marca-700 dark:text-marca-500" />
                <span className="flex-1 text-[17px]">Producto nuevo</span>
              </button>
            </div>
          </div>
        )}
      </Hoja>
      {/* Fuera de la hoja: los eventos de un portal suben por el árbol de React y la hoja los tomaría */}
      <Escaner abierto={escanear} onCodigo={codigoLeido} onCerrar={() => setEscanear(false)} />
    </>
  )
}

export function FilaProducto({ p, onClick, derecha }: { p: Producto; onClick: () => void; derecha?: ReactNode }) {
  const kcal = p.racion ? valoresDe(p, p.racion.cantidad).kcal : p.por100.kcal
  return (
    <button className="fila active:bg-zinc-100 dark:active:bg-zinc-800" onClick={onClick}>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-[17px]">
          <span className="truncate">{p.nombre}</span>
          {p.favorito && <Star className="size-3.5 shrink-0 fill-current text-amber-500" />}
        </span>
        <span className="block truncate text-[13px] text-zinc-500">{[p.marca, p.supermercado, p.racion ? p.racion.nombre : `100 ${p.unidad}`].filter(Boolean).join(', ')}</span>
      </span>
      {derecha ?? <span className="cifras shrink-0 text-[15px] text-zinc-500">{formatearNumero(kcal)} kcal</span>}
    </button>
  )
}

function ListaHabituales({ db, onElegir }: { db: BaseDatos; onElegir: (h: BaseDatos['habituales'][number]) => void }) {
  const porId = new Map(db.productos.map((p) => [p.id, p]))
  if (!db.habituales.length)
    return <p className="lista px-4 py-3 text-[15px] text-zinc-500">Guarda lo que sueles comer junto con el marcador de cada momento del día, o desde Comidas habituales.</p>
  return (
    <div className="lista divide-y divide-zinc-200/80 dark:divide-zinc-800">
      {db.habituales.map((h) => {
        const kcal = h.items.reduce((s, i) => {
          const p = porId.get(i.producto_id)
          return s + (p ? valoresDe(p, i.cantidad).kcal : 0)
        }, 0)
        return (
          <button key={h.id} className="fila active:bg-zinc-100 dark:active:bg-zinc-800" onClick={() => onElegir(h)}>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[17px]">{h.nombre}</span>
              <span className="block truncate text-[13px] text-zinc-500">{h.items.map((i) => porId.get(i.producto_id)?.nombre ?? '').filter(Boolean).join(', ')}</span>
            </span>
            <span className="cifras shrink-0 text-[15px] text-zinc-500">{formatearNumero(kcal)} kcal</span>
          </button>
        )
      })}
    </div>
  )
}

const redondeo = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10).replace('.', ','))

function PasoCantidad({ producto: p, cantidad: texto, setCantidad: setTexto, hora, setHora, onVolver }: { producto: Producto; cantidad: string; setCantidad: (t: string) => void; hora: string; setHora: (h: string) => void; onVolver: () => void }) {
  const cantidad = cantidadValida(texto)
  const v = cantidad !== null ? valoresDe(p, cantidad) : null
  const veces = p.racion ? [0.5, 1, 1.5, 2] : []
  return (
    <div className="space-y-4">
      <button className="boton-texto -ml-1 flex min-h-9 items-center text-[15px]" onClick={onVolver}>
        <ChevronLeft className="size-5" /> Otro producto
      </button>
      <div>
        <p className="text-[20px] font-semibold">{p.nombre}</p>
        <p className="text-[13px] text-zinc-500">{[p.marca, p.supermercado, `${formatearNumero(p.por100.kcal)} kcal por 100 ${p.unidad}`].filter(Boolean).join(', ')}</p>
      </div>
      {veces.length > 0 && p.racion && (
        <div className="flex flex-wrap gap-2">
          {veces.map((x) => (
            <Chip key={x} activo={cantidad === Math.round(p.racion!.cantidad * x * 10) / 10} onClick={() => setTexto(redondeo(p.racion!.cantidad * x))}>
              {x === 1 ? p.racion!.nombre : x === 0.5 ? 'Media ración' : x === 1.5 ? 'Ración y media' : 'Doble ración'}
            </Chip>
          ))}
        </div>
      )}
      <div className="lista divide-y divide-zinc-200/80 dark:divide-zinc-800">
        <label className="fila">
          <span className="flex-1 text-[17px]">Cantidad</span>
          <input inputMode="decimal" value={texto} onChange={(e) => setTexto(e.target.value)} className="cifras w-24 bg-transparent text-right text-[17px] outline-none" aria-label={`Cantidad en ${p.unidad}`} />
          <span className="text-[17px] text-zinc-500">{p.unidad}</span>
        </label>
        <label className="fila">
          <span className="flex-1 text-[17px]">Hora</span>
          <input type="time" value={hora} onChange={(e) => e.target.value && setHora(e.target.value)} className="bg-transparent text-right text-[17px] outline-none" aria-label="Hora" />
        </label>
      </div>
      {v && (
        <div className="grid grid-cols-4 gap-2 text-center">
          <Cifra valor={formatearNumero(v.kcal)} etiqueta="kcal" />
          <Cifra valor={redondeo(v.proteinas)} etiqueta="proteína" />
          <Cifra valor={redondeo(v.hidratos)} etiqueta="hidratos" />
          <Cifra valor={redondeo(v.grasas)} etiqueta="grasas" />
        </div>
      )}
      {p.no_rompe_ayuno && <p className="text-[13px] text-zinc-500">No rompe el ayuno.</p>}
    </div>
  )
}

function Cifra({ valor, etiqueta }: { valor: string; etiqueta: string }) {
  return (
    <div className="rounded-xl bg-white px-1 py-2 dark:bg-zinc-900">
      <p className="cifras text-[20px] font-semibold">{valor}</p>
      <p className="text-[12px] text-zinc-500">{etiqueta}</p>
    </div>
  )
}

function PasoRapido({ valor, cambiar, hora, setHora, onVolver }: { valor: Rapido; cambiar: (c: Partial<Rapido>) => void; hora: string; setHora: (h: string) => void; onVolver: () => void }) {
  const { nombre, kcal, prot } = valor
  return (
    <div className="space-y-4">
      <button className="boton-texto -ml-1 flex min-h-9 items-center text-[15px]" onClick={onVolver}>
        <ChevronLeft className="size-5" /> Volver
      </button>
      <p className="text-[15px] text-zinc-600 dark:text-zinc-400">Para comer fuera o algo que no vas a repetir: solo el nombre y las calorías.</p>
      <div className="lista divide-y divide-zinc-200/80 dark:divide-zinc-800">
        <label className="fila">
          <span className="w-24 text-[17px]">Qué</span>
          <input value={nombre} onChange={(e) => cambiar({ nombre: e.target.value })} placeholder="Menú del día" className="min-w-0 flex-1 bg-transparent text-right text-[17px] outline-none" maxLength={60} />
        </label>
        <label className="fila">
          <span className="flex-1 text-[17px]">Calorías</span>
          <input inputMode="numeric" value={kcal} onChange={(e) => cambiar({ kcal: e.target.value })} placeholder="kcal" className="cifras w-24 bg-transparent text-right text-[17px] outline-none" aria-label="Calorías" />
        </label>
        <label className="fila">
          <span className="flex-1 text-[17px]">Proteína (opcional)</span>
          <input inputMode="decimal" value={prot} onChange={(e) => cambiar({ prot: e.target.value })} placeholder="g" className="cifras w-24 bg-transparent text-right text-[17px] outline-none" aria-label="Proteína en gramos" />
        </label>
        <label className="fila">
          <span className="flex-1 text-[17px]">Hora</span>
          <input type="time" value={hora} onChange={(e) => e.target.value && setHora(e.target.value)} className="bg-transparent text-right text-[17px] outline-none" aria-label="Hora" />
        </label>
      </div>
    </div>
  )
}

/* ---------- Cambiar lo apuntado ---------- */

function HojaApunte({ db, apunte: abierto, onCerrar }: { db: BaseDatos; apunte: Apunte | null; onCerrar: () => void }) {
  const { avisar } = useInterfaz()
  const navegar = useNavigate()
  const [cantidad, setCantidad] = useState('')
  const [hora, setHora] = useState('')
  const [momento, setMomento] = useState<Momento>('desayuno')
  // Mientras se cierra, la hoja sigue enseñando el último apunte
  const [ultimo, setUltimo] = useState<Apunte | null>(null)
  if (abierto && abierto !== ultimo) {
    setUltimo(abierto)
    setCantidad(redondeo(abierto.cantidad))
    setHora(abierto.hora)
    setMomento(abierto.momento)
  }
  const apunte = abierto ?? ultimo
  if (!apunte) return null
  const producto = apunte.producto_id ? db.productos.find((p) => p.id === apunte.producto_id) : undefined
  const c = leerNumero(cantidad)
  const valido = c !== null && c > 0 && c <= 5000
  const guardar = async () => {
    if (!valido) return
    const error = await intentar((d) => cambiarApunte(d, apunte.id, { cantidad: c, hora, momento }), 'Apunte cambiado')
    if (error) return avisar(error)
    onCerrar()
  }
  const borrar = async () => {
    const { error, deshacer } = await intentarDeshacible((d) => borrarApuntes(d, [apunte.id]), 'Apunte borrado')
    if (error) return avisar(error)
    onCerrar()
    avisar(`${apunte.nombre} borrado`, { texto: 'Deshacer', fn: () => void deshacer() })
  }
  return (
    <Hoja
      abierta={!!abierto}
      titulo={apunte.nombre}
      onCerrar={onCerrar}
      acciones={
        <div className="flex gap-2">
          <button aria-label="Borrar" className="boton-secundario h-12 w-14 rounded-xl text-[#FF3B30] dark:text-[#FF453A]" onClick={() => void borrar()}>
            <Trash2 className="size-5" />
          </button>
          <button className="boton-primario h-12 flex-1 rounded-xl text-[17px]" disabled={!valido} onClick={() => void guardar()}>
            Guardar
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="lista divide-y divide-zinc-200/80 dark:divide-zinc-800">
          <label className="fila">
            <span className="flex-1 text-[17px]">{apunte.producto_id ? 'Cantidad' : 'Veces'}</span>
            <input inputMode="decimal" value={cantidad} onChange={(e) => setCantidad(e.target.value)} className="cifras w-24 bg-transparent text-right text-[17px] outline-none" aria-label="Cantidad" />
            {apunte.producto_id && <span className="text-[17px] text-zinc-500">{apunte.unidad}</span>}
          </label>
          <label className="fila">
            <span className="flex-1 text-[17px]">Hora</span>
            <input type="time" value={hora} onChange={(e) => e.target.value && setHora(e.target.value)} className="bg-transparent text-right text-[17px] outline-none" aria-label="Hora" />
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          {MOMENTOS.map((x) => (
            <Chip key={x} activo={momento === x} onClick={() => setMomento(x)}>
              {NOMBRE_MOMENTO[x]}
            </Chip>
          ))}
        </div>
        <p className="text-[13px] text-zinc-500">
          {formatearNumero(apunte.kcal)} kcal y {redondeo(apunte.proteinas)} g de proteína con lo apuntado ahora. {producto ? '' : apunte.producto_id ? 'El producto ya no está en la lista.' : 'Apunte rápido.'}
        </p>
        {producto && (
          <button
            className="boton-texto min-h-9 text-[15px]"
            onClick={() => {
              onCerrar()
              navegar(`/comida/producto/${producto.id}`)
            }}
          >
            Ver el producto
          </button>
        )}
      </div>
    </Hoja>
  )
}

/* ---------- Detalle del día ---------- */

function HojaDetalle({ abierta, onCerrar, apuntes, objetivo }: { abierta: boolean; onCerrar: () => void; apuntes: Apunte[]; objetivo: ObjetivoComida | null }) {
  const t = sumar(apuntes)
  const kcalMacros = t.proteinas * 4 + t.hidratos * 4 + t.grasas * 9
  const pct = (g: number, f: number) => (kcalMacros ? `${Math.round(((g * f) / kcalMacros) * 100)} %` : '')
  return (
    <Hoja abierta={abierta} titulo="Detalle del día" onCerrar={onCerrar}>
      <div className="space-y-4">
        <div className="lista divide-y divide-zinc-200/80 dark:divide-zinc-800">
          <FilaDato texto="Calorías" valor={`${formatearNumero(t.kcal)} kcal`} />
          <FilaDato texto="Proteína" valor={`${formatearNumero(t.proteinas)} g`} nota={pct(t.proteinas, 4)} />
          <FilaDato texto="Hidratos" valor={`${formatearNumero(t.hidratos)} g`} nota={pct(t.hidratos, 4)} />
          <FilaDato texto="Grasas" valor={`${formatearNumero(t.grasas)} g`} nota={pct(t.grasas, 9)} />
        </div>
        {objetivo && <ComoSeCalcula objetivo={objetivo} />}
      </div>
    </Hoja>
  )
}

function FilaDato({ texto, valor, nota }: { texto: string; valor: string; nota?: string }) {
  return (
    <div className="fila">
      <span className="flex-1 text-[17px]">{texto}</span>
      {nota && <span className="text-[13px] text-zinc-500">{nota}</span>}
      <span className="cifras w-24 text-right text-[17px]">{valor}</span>
    </div>
  )
}

function ComoSeCalcula({ objetivo: o }: { objetivo: ObjetivoComida }) {
  return (
    <div className="space-y-1.5 text-[13px] text-zinc-600 dark:text-zinc-400">
      <p className="font-semibold text-zinc-900 dark:text-zinc-100">Cómo se calcula</p>
      {o.manual ? (
        <p>Objetivo escrito a mano: {formatearNumero(o.kcal)} kcal. El calculado serían unas {formatearNumero(Math.round((o.total - (o.fase === 'bajar' ? o.deficit : 0)) / 10) * 10)} kcal.</p>
      ) : (
        <>
          <p>
            Gasto en reposo (fórmula de Mifflin-St Jeor, con {o.edad} años y {formatearKg(o.peso)}): {formatearNumero(o.reposo)} kcal. Con tu actividad del día a día y los entrenos: {formatearNumero(o.formula)} kcal.
          </p>
          {o.factor !== null && (
            <p>
              Ajustado con tus datos (lo que comes y cómo cambia tu peso): tu gasto real es un {formatearNumero(Math.round(Math.abs(o.factor - 1) * 100))} % {o.factor >= 1 ? 'mayor' : 'menor'} que el de la fórmula, {formatearNumero(o.total)} kcal.
            </p>
          )}
          <p>
            {o.fase === 'bajar' ? `Para bajar al ritmo elegido se restan ${formatearNumero(o.deficit)} kcal al día.` : 'Para mantener el peso, sin déficit.'}
            {o.limitado === 'deficit' && ' El déficit se queda en el 25 % del gasto para no pasarse.'}
            {o.limitado === 'minimo' && ' El objetivo no baja del mínimo de seguridad.'}
          </p>
        </>
      )}
      <p>Proteína: {formatearNumero(o.proteinas)} g al día por tu peso. Las calorías del ejercicio no se suman: ya cuentan en la actividad.</p>
      <p>{o.factor !== null ? 'Se revisa cada semana con lo que apuntas.' : 'Es una estimación. Con dos semanas de comida y peso apuntados, la app propone ajustarlo a tu caso.'}</p>
    </div>
  )
}

/* ---------- Objetivo: primera vez y Ajustes ---------- */

function PrimeraVez() {
  return (
    <>
      <section className="tarjeta mb-4 space-y-2">
        <p className="flex items-center gap-2 text-[17px] font-semibold">
          <Utensils className="size-5 text-marca-700 dark:text-marca-500" /> Lleva la cuenta de lo que comes
        </p>
        <p className="text-[15px] text-zinc-600 dark:text-zinc-400">
          Calcula tu objetivo de calorías y de proteína con tus datos, que se guardan solo en este iPhone. Después apuntas lo que comes con productos guardados, lo de ayer o tus comidas habituales.
        </p>
      </section>
      <FormObjetivo />
    </>
  )
}

const textoRitmo = (r: number) => (r === 0 ? 'Mantener' : `${String(r).replace('.', ',')} kg`)

/** Datos para el objetivo de calorías: primera vez en Comida y en Ajustes, Comida */
export function FormObjetivo() {
  const db = useDatos()
  const hoy = useHoy()
  const { avisar } = useInterfaz()
  const c = db.comida
  const peso = pesoActual(db)
  const propuesta = actividadPropuesta((db.perfil?.sesiones_pesas ?? 0) + (db.perfil?.sesiones_bici ?? 0))
  const [sexo, setSexo] = useState<Sexo | ''>(c?.sexo ?? '')
  const [edad, setEdad] = useState(c ? String(edadDe(c.nacimiento, hoy)) : '')
  const [altura, setAltura] = useState(c ? String(c.altura_cm) : '')
  const [kg, setKg] = useState('')
  const [objetivoKg, setObjetivoKg] = useState(db.perfil?.objetivo_kg ? redondeo(db.perfil.objetivo_kg) : '')
  const [ritmo, setRitmo] = useState(c?.ritmo_kg ?? 0.5)
  const [actividad, setActividad] = useState<Actividad>(c?.actividad ?? propuesta)
  const [proteina, setProteina] = useState(c?.proteina_g_kg ?? 1.6)
  const [supers, setSupers] = useState<string[]>(c?.supermercados ?? [])
  const [manual, setManual] = useState(c?.kcal_manual ? String(c.kcal_manual) : '')

  const e = leerNumero(edad)
  const a = leerNumero(altura)
  const k = peso ?? leerNumero(kg)
  const o = objetivoKg.trim() ? leerNumero(objetivoKg) : null
  const km = manual.trim() ? leerNumero(manual) : null
  const nacimiento = e !== null ? Number(hoy.slice(0, 4)) - Math.round(e) : null
  const valido = sexo !== '' && e !== null && e >= 14 && e <= 100 && a !== null && a >= 120 && a <= 230 && k !== null && k >= 30 && k <= 300 && (o === null || (o >= 30 && o <= 300)) && (km === null || (km >= 1000 && km <= 5000))
  const datos = valido && nacimiento !== null ? { sexo: sexo as Sexo, nacimiento, altura_cm: Math.round(a!), actividad, ritmo_kg: ritmo, proteina_g_kg: proteina, kcal_manual: km !== null ? Math.round(km) : null, supermercados: supers } : null
  // El ajuste con datos reales se conserva si no cambia lo que forma la fórmula (como al guardar)
  const ajuste = c && datos && c.sexo === datos.sexo && c.nacimiento === datos.nacimiento && c.altura_cm === datos.altura_cm && c.actividad === datos.actividad ? c.ajuste : null
  const vista = datos && k !== null ? calcularObjetivo({ ...datos, ajuste, creado: '' }, k, o, hoy) : null

  const guardar = async () => {
    if (!datos || k === null) return
    const error = await intentar((d) => {
      let x = d
      if (peso === null) x = apuntarPeso(x, { fecha: hoy, kg: k, cintura: null })
      if (x.perfil && (x.perfil.objetivo_kg ?? null) !== o) x = actualizarPerfil(x, { objetivo_kg: o })
      return configurarComida(x, datos)
    }, c ? 'Objetivo de comida cambiado' : 'Comida configurada')
    if (error) return avisar(error)
    avisar(c ? 'Objetivo guardado' : 'Listo: ya puedes apuntar lo que comes')
  }

  const fila = (texto: string, valor: string, set: (v: string) => void, unidad: string, etiqueta: string, modo: 'numeric' | 'decimal' = 'numeric') => (
    <label className="fila">
      <span className="flex-1 text-[17px]">{texto}</span>
      <input inputMode={modo} value={valor} onChange={(ev) => set(ev.target.value)} className="cifras w-20 bg-transparent text-right text-[17px] outline-none placeholder:text-zinc-400" placeholder="0" aria-label={etiqueta} />
      <span className="w-8 text-[17px] text-zinc-500">{unidad}</span>
    </label>
  )

  return (
    <div>
      <Grupo titulo="Tus datos" pie="Solo para la fórmula del gasto en reposo. Se quedan en este iPhone.">
        <div className="fila">
          <span className="flex-1 text-[17px]">Sexo</span>
          <div className="w-48">
            <Segmentado<Sexo | ''>
              etiqueta="Sexo"
              valor={sexo}
              onCambio={setSexo}
              opciones={[
                ['hombre', 'Hombre'],
                ['mujer', 'Mujer'],
              ]}
            />
          </div>
        </div>
        {fila('Edad', edad, setEdad, 'años', 'Edad en años')}
        {fila('Altura', altura, setAltura, 'cm', 'Altura en cm')}
        {peso !== null ? (
          <div className="fila">
            <span className="flex-1 text-[17px]">Peso</span>
            <span className="cifras text-[17px] text-zinc-500">{formatearKg(peso)}, de Peso</span>
          </div>
        ) : (
          fila('Peso de hoy', kg, setKg, 'kg', 'Peso de hoy en kg', 'decimal')
        )}
        {fila('Peso objetivo', objetivoKg, setObjetivoKg, 'kg', 'Peso objetivo en kg', 'decimal')}
      </Grupo>

      <Grupo titulo="Ritmo a la semana" pie="Medio kilo a la semana son unas 550 kcal menos al día. Al llegar al peso objetivo, el objetivo pasa a mantener.">
        <div className="flex flex-wrap gap-2 p-3">
          {RITMOS.map((r) => (
            <Chip key={r} activo={ritmo === r} onClick={() => setRitmo(r)}>
              {textoRitmo(r)}
            </Chip>
          ))}
        </div>
      </Grupo>

      <Grupo titulo="Actividad del día a día" pie="Con los entrenos incluidos: las calorías del ejercicio no se suman aparte.">
        {(Object.keys(NOMBRE_ACTIVIDAD) as Actividad[]).map((x) => (
          <button key={x} className="fila active:bg-zinc-100 dark:active:bg-zinc-800" onClick={() => setActividad(x)} aria-pressed={actividad === x}>
            <span className="min-w-0 flex-1">
              <span className="block text-[17px]">
                {NOMBRE_ACTIVIDAD[x].nombre}
                {x === propuesta && <span className="ml-2 text-[13px] text-zinc-500">por tus entrenos</span>}
              </span>
              <span className="block text-[13px] text-zinc-500">{NOMBRE_ACTIVIDAD[x].nota}</span>
            </span>
            {actividad === x && <span className="text-[17px] font-semibold text-marca-700 dark:text-marca-500">✓</span>}
          </button>
        ))}
      </Grupo>

      <Grupo titulo="Proteína" pie="Gramos por kilo de peso al día. Ayuda a no perder músculo al bajar de peso.">
        <div className="flex flex-wrap gap-2 p-3">
          {PROTEINA_G_KG.map((g) => (
            <Chip key={g} activo={proteina === g} onClick={() => setProteina(g)}>
              {redondeo(g)} g por kg
            </Chip>
          ))}
        </div>
      </Grupo>

      <Grupo titulo="Dónde compras" pie="Ordena los productos y se lo dice a Claude al pedirle los tuyos.">
        <div className="flex flex-wrap gap-2 p-3">
          {SUPERMERCADOS.map((s) => (
            <Chip key={s} activo={supers.includes(s)} onClick={() => setSupers((l) => (l.includes(s) ? l.filter((x) => x !== s) : [...l, s]))}>
              {s}
            </Chip>
          ))}
        </div>
      </Grupo>

      {c && (
        <Grupo titulo="Objetivo a mano" pie="Si un profesional te ha dado una cifra, escríbela aquí. Vacío, se usa el calculado.">
          {fila('Calorías al día', manual, setManual, 'kcal', 'Objetivo de calorías a mano')}
        </Grupo>
      )}

      {vista && (
        <section className="tarjeta mb-4 space-y-2">
          <p className="text-[17px]">
            Tu objetivo: <strong className="cifras">{formatearNumero(vista.kcal)} kcal</strong> y <strong className="cifras">{formatearNumero(vista.proteinas)} g</strong> de proteína al día.
          </p>
          <ComoSeCalcula objetivo={vista} />
          {vista.limitado === 'minimo' && <p className="text-[13px] text-zinc-500">Mínimo de seguridad: {formatearNumero(MINIMO_KCAL[vista.kcal ? (sexo as Sexo) : 'hombre'])} kcal al día.</p>}
        </section>
      )}
      <p className="mb-4 px-4 text-[13px] text-zinc-500">No sustituye el consejo de un profesional. Si tienes alguna enfermedad o tomas medicación, consulta antes de hacer dieta.</p>
      <button className="boton-primario mb-6 h-12 w-full rounded-xl text-[17px]" disabled={!valido} onClick={() => void guardar()}>
        {c ? 'Guardar' : 'Calcular y empezar'}
      </button>
    </div>
  )
}
