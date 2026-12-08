/**
 * Productos y comidas habituales (v0.8.0): lista con búsqueda, ficha para darlos de alta o corregirlos,
 * «Pegar de Claude» con vista previa antes de aplicar, y comidas habituales para apuntar varias cosas de una vez.
 */
import { Camera, ClipboardPaste, Copy, ExternalLink, Plus, RotateCw, ScanBarcode, Sparkles, Trash2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { BarraNavegacion, Chip, Fila, Grupo } from '../componentes/comunes'
import { Escaner } from '../componentes/Escaner'
import { FilaInterruptor, Hoja, Segmentado, useInterfaz } from '../componentes/Interfaz'
import { useVolver } from '../componentes/navegacion'
import { useEtiquetas } from '../componentes/useEtiquetas'
import { intentar, intentarDeshacible, useDatos } from '../datos/ProveedorDatos'
import { borrarHabitual, crearProducto, guardarHabitual, guardarProducto, importarProductos, nuevoId, quitarProducto } from '../datos/operaciones'
import { compartirArchivos, copiarTexto } from '../lib/compartir'
import { borrarEtiquetas, crearEtiqueta, esDe, etiquetasResueltas, guardarEtiqueta, reducirParaClaude, type Tocado } from '../lib/etiquetas'
import { formatearNumero, leerNumero, plural } from '../lib/formato'
import { buscarProductos, MOMENTOS, NOMBRE_MOMENTO, textoCantidad, valoresDe } from '../lib/nutricion'
import { avisosProducto, instruccionesClaude, leerPegado, leerRacion, problemaProducto, type DatosProducto } from '../lib/pegarProductos'
import { buscarEnOff, productoPorCodigo, type ResultadoOff } from '../lib/openFoodFacts'
import { completarPendiente, hayPendiente } from '../lib/pendiente'
import { registrar } from '../lib/registro'
import { dudosos } from '../lib/revisionProductos'
import { SUPERMERCADOS } from '../lib/supermercados'
import type { Habitual, Momento, OrigenProducto, Producto, Unidad } from '../lib/tipos'
import { FilaProducto } from './Comida'

const ORIGEN: Record<OrigenProducto, string> = {
  frescos: 'Valores de referencia de un fresco',
  openfoodfacts: 'De Open Food Facts',
  etiqueta: 'De la foto de la etiqueta',
  claude: 'De Claude',
  mano: 'Escrito a mano',
}

/* ---------- Lista ---------- */

type Filtro = 'todos' | 'favoritos' | 'mios'

export function Productos() {
  const db = useDatos()
  const navegar = useNavigate()
  const etiquetas = useEtiquetas()
  const [escanear, setEscanear] = useState(false)
  const [buscar, setBuscar] = useState('')
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const lista = useMemo(() => {
    const l = buscarProductos(db.productos, buscar)
    const f = filtro === 'favoritos' ? l.filter((p) => p.favorito) : filtro === 'mios' ? l.filter((p) => p.origen !== 'frescos') : l
    return buscar.trim() ? f : [...f].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  }, [db.productos, buscar, filtro])
  const nDudosos = useMemo(() => dudosos(db.productos).length, [db.productos])
  const nFotos = etiquetas?.length ?? 0
  const codigoLeido = (codigo: string) => {
    setEscanear(false)
    const p = productoPorCodigo(db.productos, codigo)
    registrar('info', 'Código escaneado en Productos', { conocido: !!p })
    navegar(p ? `/comida/producto/${p.id}` : `/comida/producto/nuevo?codigo=${codigo}`)
  }
  return (
    <>
      <BarraNavegacion
        titulo="Productos"
        atras="Comida"
        inicio="/comida"
        accion={
          <div className="flex">
            <button aria-label="Escanear código de barras" className="boton-icono size-11" onClick={() => setEscanear(true)}>
              <ScanBarcode className="size-6" />
            </button>
            <button aria-label="Producto nuevo" className="boton-icono size-11" onClick={() => navegar('/comida/producto/nuevo')}>
              <Plus className="size-6" />
            </button>
          </div>
        }
      />
      <Grupo pie="Pide a Claude los valores de lo que compras y pégalos aquí: antes de guardar se ve qué entra y qué cambia. «Revisar con Claude» le manda los productos dudosos y las fotos de etiquetas.">
        <Fila a="/comida/productos/pegar" icono={<ClipboardPaste className="size-5 text-marca-700 dark:text-marca-500" />} texto="Pegar de Claude" />
        <Fila
          a="/comida/productos/revisar"
          icono={<Sparkles className="size-5 text-marca-700 dark:text-marca-500" />}
          texto="Revisar con Claude"
          detalle={nDudosos || nFotos ? [nDudosos ? plural(nDudosos, 'producto dudoso', 'productos dudosos') : '', nFotos ? plural(nFotos, 'foto de etiqueta', 'fotos de etiquetas') : ''].filter(Boolean).join(' y ') : undefined}
        />
      </Grupo>
      <Escaner abierto={escanear} onCodigo={codigoLeido} onCerrar={() => setEscanear(false)} />
      <div className="mb-3 space-y-3">
        <input type="search" value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar producto, marca o supermercado" className="campo h-11 text-[17px]" aria-label="Buscar producto" />
        <Segmentado
          etiqueta="Filtro"
          valor={filtro}
          onCambio={setFiltro}
          opciones={[
            ['todos', 'Todos'],
            ['favoritos', 'Favoritos'],
            ['mios', 'Añadidos'],
          ]}
        />
      </div>
      <div className="lista mb-6 divide-y divide-zinc-200/80 dark:divide-zinc-800">
        {lista.map((p) => (
          <FilaProducto key={p.id} p={p} onClick={() => navegar(`/comida/producto/${p.id}`)} />
        ))}
        {!lista.length && <p className="px-4 py-3 text-[15px] text-zinc-500">{buscar.trim() ? 'Nada con ese nombre.' : filtro === 'favoritos' ? 'Sin favoritos: márcalos con la estrella en la ficha.' : 'Aún no has añadido productos.'}</p>}
      </div>
    </>
  )
}

/* ---------- Ficha ---------- */

const texto = (n: number | null) => (n === null ? '' : String(n).replace('.', ','))

interface Form {
  nombre: string
  marca: string
  supermercado: string
  codigo: string
  unidad: Unidad
  kcal: string
  proteinas: string
  hidratos: string
  azucares: string
  grasas: string
  fibra: string
  sal: string
  racionNombre: string
  racionCantidad: string
  no_rompe_ayuno: boolean
  revisado: boolean
  favorito: boolean
  /** De dónde salen los valores de un producto nuevo (v0.9.0: Open Food Facts o a mano) */
  origen: OrigenProducto
}

function formDe(p: Producto | null): Form {
  return {
    nombre: p?.nombre ?? '',
    marca: p?.marca ?? '',
    supermercado: p?.supermercado ?? '',
    codigo: p?.codigo ?? '',
    unidad: p?.unidad ?? 'g',
    kcal: texto(p?.por100.kcal ?? null),
    proteinas: texto(p?.por100.proteinas ?? null),
    hidratos: texto(p?.por100.hidratos ?? null),
    azucares: texto(p?.por100.azucares ?? null),
    grasas: texto(p?.por100.grasas ?? null),
    fibra: texto(p?.por100.fibra ?? null),
    sal: texto(p?.por100.sal ?? null),
    racionNombre: p?.racion?.nombre ?? '',
    racionCantidad: texto(p?.racion?.cantidad ?? null),
    no_rompe_ayuno: p?.no_rompe_ayuno ?? false,
    revisado: p?.revisado ?? false,
    favorito: p?.favorito ?? false,
    origen: p?.origen ?? 'mano',
  }
}

/** Lee el formulario: los datos o el primer problema */
function leerForm(f: Form): DatosProducto | string {
  const n = (t: string, obligatorio: boolean): number | null | 'error' => {
    if (!t.trim()) return obligatorio ? 'error' : null
    const v = leerNumero(t)
    return v === null ? 'error' : v
  }
  const valores = { kcal: n(f.kcal, true), proteinas: n(f.proteinas, false), hidratos: n(f.hidratos, false), azucares: n(f.azucares, false), grasas: n(f.grasas, false), fibra: n(f.fibra, false), sal: n(f.sal, false) }
  if (valores.kcal === 'error') return 'Faltan las kcal por 100'
  if (Object.values(valores).includes('error')) return 'Revisa los números'
  const v = valores as Record<keyof typeof valores, number | null>
  let racion: DatosProducto['racion'] = null
  if (f.racionNombre.trim() || f.racionCantidad.trim()) {
    const r = leerRacion(`${f.racionNombre.trim() || '1 ración'} = ${f.racionCantidad}`)
    if (r === 'error' || r === null) return 'Revisa la ración: nombre y cantidad'
    racion = r
  }
  const d: DatosProducto = {
    nombre: f.nombre.trim(),
    marca: f.marca.trim() || null,
    supermercado: f.supermercado.trim() || null,
    codigo: f.codigo.replace(/\s/g, '') || null,
    unidad: f.unidad,
    por100: { kcal: v.kcal ?? 0, proteinas: v.proteinas ?? 0, hidratos: v.hidratos ?? 0, azucares: v.azucares, grasas: v.grasas ?? 0, fibra: v.fibra, sal: v.sal },
    racion,
    no_rompe_ayuno: f.no_rompe_ayuno,
  }
  const problema = problemaProducto(d)
  return problema ? problema.charAt(0).toUpperCase() + problema.slice(1) : d
}

const mismosValores = (p: Producto, d: DatosProducto) => p.unidad === d.unidad && JSON.stringify(p.por100) === JSON.stringify(d.por100)

/** Lo que trae Open Food Facts, solo en lo que aún está vacío: nunca pisa lo escrito */
function rellenar(f: Form, d: DatosProducto): Form {
  const de = formDe({ ...d, id: '', origen: 'openfoodfacts', revisado: false, favorito: false, archivado: false, actualizado: '' })
  const vacio = (k: keyof Form) => typeof f[k] === 'string' && !(f[k] as string).trim()
  const r: Form = { ...f }
  for (const k of ['nombre', 'marca', 'kcal', 'proteinas', 'hidratos', 'azucares', 'grasas', 'fibra', 'sal', 'racionNombre', 'racionCantidad'] as const) if (vacio(k)) r[k] = de[k]
  // Los valores son de Open Food Facts si las kcal estaban sin escribir
  if (vacio('kcal')) {
    r.unidad = d.unidad
    r.origen = 'openfoodfacts'
  }
  r.no_rompe_ayuno = f.no_rompe_ayuno || d.no_rompe_ayuno
  return r
}

export function ProductoFicha() {
  const { id = 'nuevo' } = useParams()
  const [params] = useSearchParams()
  const db = useDatos()
  const codigo = id === 'nuevo' ? params.get('codigo') : null
  const valido = codigo && /^\d{8,14}$/.test(codigo) ? codigo : null
  // Al volver a la ficha nueva de un código que ya se ha guardado (por ejemplo, pegando la respuesta de Claude),
  // la ficha enseña el producto guardado. Solo al entrar: guardar desde esta misma ficha no la cambia
  const [yaGuardado] = useState(() => (valido ? productoPorCodigo(db.productos, valido) : null))
  if (yaGuardado) return <FichaProducto key={yaGuardado.id} id={yaGuardado.id} codigoInicial={null} />
  return <FichaProducto key={`${id}-${codigo ?? ''}`} id={id} codigoInicial={valido} />
}

function FichaProducto({ id, codigoInicial }: { id: string; codigoInicial: string | null }) {
  const db = useDatos()
  const volver = useVolver()
  const navegar = useNavigate()
  const { avisar, confirmar } = useInterfaz()
  const etiquetas = useEtiquetas()
  const producto = id === 'nuevo' ? null : (db.productos.find((p) => p.id === id) ?? null)
  const [f, setF] = useState<Form>(() => ({ ...formDe(producto), ...(codigoInicial ? { codigo: codigoInicial } : {}) }))
  const [off, setOff] = useState<'buscando' | ResultadoOff | null>(null)
  const [escanear, setEscanear] = useState(false)
  const [conPendiente] = useState(() => !producto && hayPendiente())
  const inputFoto = useRef<HTMLInputElement>(null)
  const cambiar = (c: Partial<Form>) => setF((x) => ({ ...x, ...c }))
  const usos = producto ? db.apuntes.filter((a) => a.producto_id === producto.id).length : 0

  const buscarOff = async (codigo: string) => {
    setOff('buscando')
    const r = await buscarEnOff(codigo)
    registrar('info', 'Búsqueda en Open Food Facts', { estado: r.estado })
    setOff(r)
    if (r.estado === 'encontrado') setF((x) => rellenar(x, r.datos))
    else if (r.estado === 'sin-valores') setF((x) => ({ ...x, nombre: x.nombre || r.nombre || '', marca: x.marca || r.marca || '' }))
  }
  useEffect(() => {
    if (codigoInicial && id === 'nuevo') void buscarOff(codigoInicial)
    // Solo al abrir la ficha con un código escaneado
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (id !== 'nuevo' && !producto) return <BarraNavegacion titulo="Producto" atras="Productos" inicio="/comida/productos" />
  const leido = leerForm(f)
  const avisos = typeof leido === 'string' ? [] : avisosProducto(leido)
  const tocado: Tocado = { id: producto?.id ?? null, codigo: f.codigo.replace(/\s/g, '') || null, nombre: f.nombre }
  const fotos = (etiquetas ?? []).filter((e) => esDe(e, tocado))

  const codigoLeido = (codigo: string) => {
    setEscanear(false)
    const otro = productoPorCodigo(
      db.productos.filter((p) => p.id !== producto?.id),
      codigo,
    )
    if (otro) return avisar(`Ese código ya es de ${otro.nombre}`, { texto: 'Ver', fn: () => navegar(`/comida/producto/${otro.id}`) })
    cambiar({ codigo })
    if (!producto) void buscarOff(codigo)
  }
  const deFoto = async (archivo: File | undefined) => {
    if (!archivo) return
    try {
      const e = await crearEtiqueta(archivo, { codigo: tocado.codigo, nombre: f.nombre.trim() || null, producto_id: producto?.id ?? null })
      await guardarEtiqueta(e)
      avisar('Foto guardada: mándala a Claude con «Revisar con Claude»', { texto: 'Ir', fn: () => navegar('/comida/productos/revisar') }, 6000)
    } catch (e) {
      registrar('error', `No se pudo guardar la foto de la etiqueta: ${(e as Error)?.message ?? e}`)
      avisar('No se ha podido guardar la foto')
    } finally {
      if (inputFoto.current) inputFoto.current.value = ''
    }
  }

  const guardar = async () => {
    if (typeof leido === 'string') return avisar(leido)
    const ahora = new Date().toISOString()
    let recalcular = false
    if (producto && usos > 0 && !mismosValores(producto, leido))
      recalcular = await confirmar({
        titulo: '¿Corregir también lo ya apuntado?',
        texto: `Hay ${plural(usos, 'apunte', 'apuntes')} con este producto. Si no, se quedan con los valores de antes.`,
        aceptar: 'Corregir también',
      })
    const nuevo: Producto = producto
      ? { ...producto, ...leido, revisado: f.revisado, favorito: f.favorito, archivado: false, actualizado: ahora }
      : { ...crearProducto(leido, f.origen, ahora), revisado: f.revisado, favorito: f.favorito }
    const error = await intentar((d) => guardarProducto(d, nuevo, { recalcular }), producto ? 'Producto corregido' : 'Producto añadido')
    if (error) return avisar(error)
    registrar('info', producto ? 'Producto corregido' : 'Producto añadido', { recalculados: recalcular ? usos : 0, origen: nuevo.origen })
    // Comprobado con la etiqueta: sus fotos ya no hacen falta
    const resueltas = nuevo.revisado ? etiquetasResueltas(etiquetas ?? [], [{ id: nuevo.id, codigo: nuevo.codigo, nombre: nuevo.nombre }]) : []
    if (resueltas.length) void borrarEtiquetas(resueltas).catch((e) => registrar('aviso', `No se pudieron borrar las fotos de etiquetas: ${(e as Error)?.message ?? e}`))
    const borradas = resueltas.length ? `. ${plural(resueltas.length, 'foto de etiqueta borrada', 'fotos de etiquetas borradas')}` : ''
    if (!producto && conPendiente) {
      completarPendiente(nuevo.id)
      // «Guardar y apuntar»: la hoja de Comida se abre con el producto, que ya lo dice. El aviso solo si hay más (v0.11.1)
      if (resueltas.length) avisar(`${nuevo.nombre} añadido${borradas}`)
    } else avisar(producto ? `Producto guardado${borradas}` : `${nuevo.nombre} añadido${borradas}`)
    volver('/comida/productos')
  }
  const quitar = async () => {
    if (!producto) return
    const { error, deshacer } = await intentarDeshacible((d) => quitarProducto(d, producto.id), 'Producto quitado')
    if (error) return avisar(error)
    volver('/comida/productos')
    avisar(`${producto.nombre} quitado`, { texto: 'Deshacer', fn: () => void deshacer() })
  }

  const numero = (etiqueta: string, campo: keyof Form, unidad = 'g') => (
    <label className="fila">
      <span className="flex-1 text-[17px]">{etiqueta}</span>
      <input inputMode="decimal" value={f[campo] as string} onChange={(e) => cambiar({ [campo]: e.target.value })} className="cifras w-24 bg-transparent text-right text-[17px] outline-none placeholder:text-zinc-400" placeholder="–" aria-label={`${etiqueta} por 100 ${f.unidad}`} />
      <span className="w-9 text-[15px] text-zinc-500">{unidad}</span>
    </label>
  )
  const textoFila = (etiqueta: string, campo: keyof Form, props: Record<string, unknown> = {}) => (
    <label className="fila">
      <span className="w-28 shrink-0 text-[17px]">{etiqueta}</span>
      <input value={f[campo] as string} onChange={(e) => cambiar({ [campo]: e.target.value })} className="min-w-0 flex-1 bg-transparent text-right text-[17px] outline-none placeholder:text-zinc-400" aria-label={etiqueta} {...props} />
    </label>
  )

  return (
    <>
      <BarraNavegacion
        titulo={producto ? 'Producto' : 'Producto nuevo'}
        atras="Productos"
        inicio="/comida/productos"
        accion={
          <button className="boton-texto min-h-11 px-2 text-[17px] font-semibold" onClick={() => void guardar()}>
            Guardar
          </button>
        }
      />
      {off && <EstadoOff r={off} onReintentar={() => void buscarOff(f.codigo.replace(/\s/g, ''))} />}
      <Grupo>
        {textoFila('Nombre', 'nombre', { placeholder: 'Yogur natural', maxLength: 80 })}
        {textoFila('Marca', 'marca', { placeholder: 'Opcional', maxLength: 40 })}
        {textoFila('Supermercado', 'supermercado', { placeholder: 'Opcional', list: 'lista-supermercados', maxLength: 40 })}
        <div className="fila">
          <span className="w-28 shrink-0 text-[17px]">Código</span>
          <input value={f.codigo} onChange={(e) => cambiar({ codigo: e.target.value })} className="min-w-0 flex-1 bg-transparent text-right text-[17px] outline-none placeholder:text-zinc-400" aria-label="Código" placeholder="Código de barras" inputMode="numeric" maxLength={14} />
          <button aria-label="Escanear el código" className="boton-icono -mr-2 size-11 shrink-0" onClick={() => setEscanear(true)}>
            <ScanBarcode className="size-5" />
          </button>
        </div>
      </Grupo>
      <datalist id="lista-supermercados">
        {SUPERMERCADOS.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      <Grupo titulo={`Por 100 ${f.unidad}, como en la etiqueta`} pie={avisos[0]}>
        <div className="fila">
          <span className="flex-1 text-[17px]">Se mide en</span>
          <div className="w-36">
            <Segmentado
              etiqueta="Unidad"
              valor={f.unidad}
              onCambio={(unidad) => cambiar({ unidad })}
              opciones={[
                ['g', 'gramos'],
                ['ml', 'mililitros'],
              ]}
            />
          </div>
        </div>
        {numero('Calorías', 'kcal', 'kcal')}
        {numero('Proteínas', 'proteinas')}
        {numero('Hidratos', 'hidratos')}
        {numero('de ellos, azúcares', 'azucares')}
        {numero('Grasas', 'grasas')}
        {numero('Fibra', 'fibra')}
        {numero('Sal', 'sal')}
      </Grupo>
      <Grupo
        pie={
          fotos.length
            ? `${plural(fotos.length, 'foto pendiente', 'fotos pendientes')} de mandar a Claude. Se borra${fotos.length > 1 ? 'n' : ''} al marcar el producto como comprobado o al pegar la respuesta de Claude.`
            : 'Sin los valores a mano, haz una foto de la tabla de la etiqueta: se manda a Claude con «Revisar con Claude».'
        }
      >
        <Fila onClick={() => inputFoto.current?.click()} icono={<Camera className="size-5 text-marca-700 dark:text-marca-500" />} texto="Foto de la etiqueta" valor={fotos.length ? formatearNumero(fotos.length) : undefined} />
        {fotos.length > 0 && <Fila a="/comida/productos/revisar" icono={<Sparkles className="size-5 text-marca-700 dark:text-marca-500" />} texto="Revisar con Claude" />}
      </Grupo>
      <input ref={inputFoto} type="file" accept="image/*" capture="environment" className="hidden" data-foto-etiqueta="" onChange={(e) => void deFoto(e.target.files?.[0])} />
      <Grupo titulo="Ración habitual" pie="Para apuntar más rápido: «1 yogur» de 125 g.">
        {textoFila('Nombre', 'racionNombre', { placeholder: '1 yogur', maxLength: 40, 'aria-label': 'Nombre de la ración' })}
        <label className="fila">
          <span className="flex-1 text-[17px]">Cantidad</span>
          <input inputMode="decimal" value={f.racionCantidad} onChange={(e) => cambiar({ racionCantidad: e.target.value })} className="cifras w-24 bg-transparent text-right text-[17px] outline-none placeholder:text-zinc-400" placeholder="–" aria-label="Cantidad de la ración" />
          <span className="w-9 text-[15px] text-zinc-500">{f.unidad}</span>
        </label>
      </Grupo>
      <Grupo pie={producto ? `${ORIGEN[producto.origen]}.${usos ? ` Apuntado ${plural(usos, 'vez', 'veces')}.` : ''}` : undefined}>
        <FilaInterruptor texto="Favorito" activo={f.favorito} onCambio={(favorito) => cambiar({ favorito })} />
        <FilaInterruptor texto="Comprobado con la etiqueta" activo={f.revisado} onCambio={(revisado) => cambiar({ revisado })} />
        <FilaInterruptor texto="No rompe el ayuno" nota="Agua, café solo, té o infusiones" activo={f.no_rompe_ayuno} onCambio={(no_rompe_ayuno) => cambiar({ no_rompe_ayuno })} />
      </Grupo>
      <button className="boton-primario mb-4 h-12 w-full rounded-xl text-[17px]" onClick={() => void guardar()}>
        {conPendiente ? 'Guardar y apuntar' : 'Guardar'}
      </button>
      <Escaner abierto={escanear} onCodigo={codigoLeido} onCerrar={() => setEscanear(false)} />
      {producto && (
        <Grupo pie={usos ? 'Lo ya apuntado se conserva: el producto sale de las listas.' : undefined}>
          <Fila onClick={() => void quitar()} icono={<Trash2 className="size-5 text-[#FF3B30] dark:text-[#FF453A]" />} texto="Quitar el producto" peligro />
        </Grupo>
      )}
    </>
  )
}

function EstadoOff({ r, onReintentar }: { r: 'buscando' | ResultadoOff; onReintentar: () => void }) {
  const textos: Record<ResultadoOff['estado'] | 'buscando', string> = {
    buscando: 'Buscando el código en Open Food Facts…',
    encontrado: 'Datos de Open Food Facts: revísalos con la etiqueta antes de guardar.',
    'sin-valores': 'Open Food Facts conoce el producto, pero no sus valores: escríbelos o haz una foto de la etiqueta.',
    'no-esta': 'No está en Open Food Facts: escribe los valores o haz una foto de la etiqueta para Claude.',
    'sin-conexion': 'Sin conexión: escribe los valores o haz una foto de la etiqueta.',
    error: 'Open Food Facts no responde ahora: escribe los valores o haz una foto de la etiqueta.',
  }
  const estado = r === 'buscando' ? 'buscando' : r.estado
  const faltan = r !== 'buscando' && r.estado === 'encontrado' && r.faltan.length ? ` Faltan ${r.faltan.join(', ').replace(/, ([^,]*)$/, ' y $1')}.` : ''
  return (
    <div className="tarjeta mb-4 flex items-start gap-3" role="status">
      <ScanBarcode className={`mt-0.5 size-5 shrink-0 ${estado === 'encontrado' ? 'text-marca-700 dark:text-marca-500' : 'text-zinc-500'}`} />
      <p className="flex-1 text-[15px]">
        {textos[estado]}
        {faltan}
      </p>
      {(estado === 'sin-conexion' || estado === 'error') && (
        <button aria-label="Buscar otra vez" className="boton-icono -my-2 -mr-2 size-11 shrink-0" onClick={onReintentar}>
          <RotateCw className="size-5" />
        </button>
      )}
    </div>
  )
}

/* ---------- Pegar de Claude ---------- */

export function PegarClaude() {
  const db = useDatos()
  const volver = useVolver()
  const { avisar } = useInterfaz()
  const etiquetas = useEtiquetas()
  const inputTicket = useRef<HTMLInputElement>(null)
  // La foto del ticket o de la lista va a Claude y no se guarda: solo vive en esta pantalla
  const [ticket, setTicket] = useState<{ blob: Blob; url: string } | null>(null)
  useEffect(() => () => void (ticket && URL.revokeObjectURL(ticket.url)), [ticket])
  const [texto, setTexto] = useState('')
  const [recalcular, setRecalcular] = useState(false)
  const r = useMemo(() => (texto.trim() ? leerPegado(texto, db.productos) : null), [texto, db.productos])
  const conApuntes = r ? r.cambios.filter((c) => db.apuntes.some((a) => a.producto_id === c.producto.id)).length : 0

  const copiar = async () => {
    const ok = await copiarTexto(instruccionesClaude(db.comida?.supermercados ?? []))
    avisar(ok ? 'Copiado: pégalo en Claude y añade tu lista de productos' : 'No se ha podido copiar')
  }
  const pegar = async () => {
    try {
      setTexto(await navigator.clipboard.readText())
    } catch {
      avisar('No se ha podido leer lo copiado. Mantén pulsado el cuadro y elige Pegar')
    }
  }
  const aplicar = async () => {
    if (!r || (!r.nuevos.length && !r.cambios.length && !r.iguales)) return
    // Las fotos de etiquetas de lo que vuelve de Claude ya no hacen falta
    const lista = etiquetas ?? []
    const deEtiqueta = (d: DatosProducto, id: string | null) => lista.some((e) => esDe(e, { id, codigo: d.codigo, nombre: d.nombre }))
    const porId = new Map(db.productos.map((p) => [p.id, p]))
    const tocados: Tocado[] = [
      ...r.nuevos.map((n) => ({ codigo: n.datos.codigo, nombre: n.datos.nombre })),
      ...r.cambios.map((c) => ({ id: c.producto.id, codigo: c.datos.codigo, nombre: c.datos.nombre })),
      ...r.igualesIds.flatMap((id) => {
        const p = porId.get(id)
        return p ? [{ id, codigo: p.codigo, nombre: p.nombre }] : []
      }),
    ]
    const resueltas = etiquetasResueltas(lista, tocados)
    let borrar: number | undefined
    if (r.nuevos.length || r.cambios.length) {
      const { error, deshacer } = await intentarDeshacible((d) => importarProductos(d, r, new Date().toISOString(), { recalcular, deEtiqueta }), 'Productos de Claude')
      if (error) return avisar(error)
      // Se borran cuando ya no se puede deshacer
      if (resueltas.length) borrar = window.setTimeout(() => void borrarEtiquetas(resueltas).catch(() => undefined), 6500)
      registrar('info', 'Productos pegados de Claude', { nuevos: r.nuevos.length, cambios: r.cambios.length, errores: r.errores.length, recalcular, fotos: resueltas.length })
      volver('/comida/productos')
      const fotos = resueltas.length ? `. ${plural(resueltas.length, 'foto de etiqueta se borra', 'fotos de etiquetas se borran')}` : ''
      return avisar(
        `${plural(r.nuevos.length, 'producto nuevo', 'productos nuevos')} y ${plural(r.cambios.length, 'corregido', 'corregidos')}${fotos}`,
        {
          texto: 'Deshacer',
          fn: () => {
            window.clearTimeout(borrar)
            void deshacer()
          },
        },
        6000,
      )
    }
    // Todo estaba ya igual: solo quedan las fotos que confirman los valores
    if (resueltas.length) await borrarEtiquetas(resueltas).catch(() => undefined)
    registrar('info', 'Productos pegados de Claude sin cambios', { iguales: r.iguales, fotos: resueltas.length })
    volver('/comida/productos')
    avisar(`Nada que cambiar${resueltas.length ? `: ${plural(resueltas.length, 'foto de etiqueta borrada', 'fotos de etiquetas borradas')}` : ''}`)
  }
  const deTicket = async (archivo: File | undefined) => {
    if (!archivo) return
    try {
      const blob = await reducirParaClaude(archivo)
      setTicket({ blob, url: URL.createObjectURL(blob) })
    } catch (e) {
      registrar('aviso', `No se pudo preparar la foto del ticket: ${(e as Error)?.message ?? e}`)
      avisar('No se ha podido leer la foto')
    } finally {
      if (inputTicket.current) inputTicket.current.value = ''
    }
  }
  const mandarTicket = async () => {
    if (!ticket) return
    const r = await compartirArchivos([{ blob: ticket.blob, nombre: 'lista-de-la-compra.jpg' }], 'Lista de la compra')
    registrar('info', 'Foto del ticket mandada a Claude', { resultado: r })
    if (r === 'descargado') avisar('Foto descargada: adjúntala en Claude con las instrucciones')
  }

  return (
    <>
      <BarraNavegacion titulo="Pegar de Claude" atras="Productos" inicio="/comida/productos" />
      <Grupo
        titulo="1. Pide los productos"
        pie="Copia las instrucciones, pégalas en Claude y escribe debajo lo que compras, o adjunta la foto del ticket o de la lista. La foto no se guarda en la app. Claude responde con una línea por producto."
      >
        <Fila onClick={() => void copiar()} icono={<Copy className="size-5 text-marca-700 dark:text-marca-500" />} texto="Copiar las instrucciones" />
        {ticket ? (
          <div className="fila">
            <img src={ticket.url} alt="Foto del ticket o de la lista" className="size-14 shrink-0 rounded-lg object-cover" />
            <button className="boton-texto min-h-11 flex-1 text-left text-[17px]" onClick={() => void mandarTicket()}>
              Mandar la foto a Claude
            </button>
            <button aria-label="Quitar la foto" className="boton-icono -mr-2 size-11 shrink-0" onClick={() => setTicket(null)}>
              <X className="size-5" />
            </button>
          </div>
        ) : (
          <Fila onClick={() => inputTicket.current?.click()} icono={<Camera className="size-5 text-marca-700 dark:text-marca-500" />} texto="Foto del ticket o de la lista" />
        )}
        <a href="https://claude.ai/new" target="_blank" rel="noreferrer" className="fila active:bg-zinc-100 dark:active:bg-zinc-800">
          <ExternalLink className="size-5 text-marca-700 dark:text-marca-500" />
          <span className="flex-1 text-[17px]">Abrir Claude</span>
        </a>
      </Grupo>
      <input ref={inputTicket} type="file" accept="image/*" className="hidden" data-foto-ticket="" onChange={(e) => void deTicket(e.target.files?.[0])} />
      <Grupo titulo="2. Pega la respuesta">
        <div className="p-3">
          <textarea
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            rows={6}
            placeholder="Yogur natural | Marca | Supermercado |  | g | 61 | 3,5 | 4,7 | …"
            className="w-full resize-y bg-transparent font-mono text-[13px] outline-none placeholder:text-zinc-400"
            aria-label="Respuesta de Claude"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
          />
        </div>
        <div className="flex">
          <button className="fila flex-1 text-marca-700 active:bg-zinc-100 dark:text-marca-500 dark:active:bg-zinc-800" onClick={() => void pegar()}>
            <ClipboardPaste className="size-5" /> <span className="text-[17px]">Pegar</span>
          </button>
          {texto && (
            <button className="boton-texto mr-3 min-h-11 text-[15px]" onClick={() => setTexto('')}>
              Borrar
            </button>
          )}
        </div>
      </Grupo>

      {r && (
        <>
          {r.nuevos.length > 0 && (
            <Grupo titulo={`Nuevos (${r.nuevos.length})`}>
              {r.nuevos.map((n) => (
                <div key={n.linea} className="fila">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[17px]">{n.datos.nombre}</span>
                    <span className="block truncate text-[13px] text-zinc-500">{[n.datos.marca, n.datos.supermercado, `${formatearNumero(n.datos.por100.kcal)} kcal y ${texto100(n.datos.por100.proteinas)} g de proteína por 100 ${n.datos.unidad}`].filter(Boolean).join(', ')}</span>
                    {n.avisos.map((a) => (
                      <span key={a} className="block text-[13px] text-[#FF9500]">
                        {a}
                      </span>
                    ))}
                  </span>
                </div>
              ))}
            </Grupo>
          )}
          {r.cambios.length > 0 && (
            <Grupo titulo={`Cambian (${r.cambios.length})`}>
              {r.cambios.map((c) => (
                <div key={c.linea} className="fila items-start">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[17px]">{c.producto.nombre}</span>
                    {c.campos.map((x) => (
                      <span key={x.campo} className="block text-[13px] text-zinc-500">
                        {x.campo}: <span className="line-through">{x.antes || 'vacío'}</span> <span className="font-semibold text-zinc-900 dark:text-zinc-100">{x.despues || 'vacío'}</span>
                      </span>
                    ))}
                    {c.avisos.map((a) => (
                      <span key={a} className="block text-[13px] text-[#FF9500]">
                        {a}
                      </span>
                    ))}
                  </span>
                </div>
              ))}
              {conApuntes > 0 && <FilaInterruptor texto="Corregir también lo ya apuntado" nota={`${plural(conApuntes, 'producto tiene', 'productos tienen')} apuntes`} activo={recalcular} onCambio={setRecalcular} />}
            </Grupo>
          )}
          {r.errores.length > 0 && (
            <Grupo titulo={`No se pueden leer (${r.errores.length})`} pie="Corrígelas aquí mismo o pide a Claude que las repita con el formato.">
              {r.errores.map((e) => (
                <div key={e.linea} className="fila">
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] text-[#FF3B30] dark:text-[#FF453A]">
                      Línea {e.linea}: {e.error}
                    </span>
                    <span className="block truncate font-mono text-[12px] text-zinc-500">{e.texto}</span>
                  </span>
                </div>
              ))}
            </Grupo>
          )}
          {r.iguales > 0 && <p className="mb-4 px-4 text-[13px] text-zinc-500">{plural(r.iguales, 'producto ya está igual', 'productos ya están iguales')}.</p>}
          <button className="boton-primario mb-6 h-12 w-full rounded-xl text-[17px]" disabled={!r.nuevos.length && !r.cambios.length && !r.iguales} onClick={() => void aplicar()}>
            {r.nuevos.length || r.cambios.length ? `Guardar ${plural(r.nuevos.length + r.cambios.length, 'producto', 'productos')}` : r.iguales ? 'Dar por revisados' : 'Nada que guardar'}
          </button>
        </>
      )}
    </>
  )
}

const texto100 = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',')

/* ---------- Comidas habituales ---------- */

function kcalHabitual(h: Habitual, porId: Map<string, Producto>): number {
  return h.items.reduce((s, i) => {
    const p = porId.get(i.producto_id)
    return s + (p ? valoresDe(p, i.cantidad).kcal : 0)
  }, 0)
}

export function Habituales() {
  const db = useDatos()
  const navegar = useNavigate()
  const porId = new Map(db.productos.map((p) => [p.id, p]))
  return (
    <>
      <BarraNavegacion
        titulo="Comidas habituales"
        atras="Comida"
        inicio="/comida"
        accion={
          <button aria-label="Comida habitual nueva" className="boton-icono size-11" onClick={() => navegar('/comida/habitual/nueva')}>
            <Plus className="size-6" />
          </button>
        }
      />
      {db.habituales.length ? (
        <Grupo pie="Se apuntan de una vez desde «Añadir», en Habituales.">
          {db.habituales.map((h) => (
            <Fila
              key={h.id}
              a={`/comida/habitual/${h.id}`}
              texto={h.nombre}
              detalle={`${h.momento ? `${NOMBRE_MOMENTO[h.momento]}, ` : ''}${h.items.map((i) => porId.get(i.producto_id)?.nombre ?? '').filter(Boolean).join(', ')}`}
              valor={`${formatearNumero(kcalHabitual(h, porId))} kcal`}
            />
          ))}
        </Grupo>
      ) : (
        <section className="tarjeta mb-4">
          <p className="text-[15px] text-zinc-600 dark:text-zinc-400">
            Guarda lo que sueles comer (el desayuno de cada día, tu cena de siempre) para apuntarlo con un toque. También se guarda desde el registro, con el marcador de cada momento.
          </p>
        </section>
      )}
    </>
  )
}

export function HabitualFicha() {
  const { id = 'nueva' } = useParams()
  return <FichaHabitual key={id} id={id} />
}

function FichaHabitual({ id }: { id: string }) {
  const db = useDatos()
  const volver = useVolver()
  const { avisar } = useInterfaz()
  const existente = id === 'nueva' ? null : (db.habituales.find((h) => h.id === id) ?? null)
  const [nombre, setNombre] = useState(existente?.nombre ?? '')
  const [momento, setMomento] = useState<Momento | null>(existente?.momento ?? null)
  const [items, setItems] = useState(() => (existente?.items ?? []).map((i) => ({ ...i, texto: texto(i.cantidad) })))
  const [elegir, setElegir] = useState(false)
  const porId = new Map(db.productos.map((p) => [p.id, p]))
  if (id !== 'nueva' && !existente) return <BarraNavegacion titulo="Comida habitual" atras="Habituales" inicio="/comida/habituales" />
  const cantidades = items.map((i) => leerNumero(i.texto))
  const total = items.reduce((s, i, k) => {
    const p = porId.get(i.producto_id)
    const c = cantidades[k]
    return s + (p && c ? valoresDe(p, c).kcal : 0)
  }, 0)

  const guardar = async () => {
    if (cantidades.some((c) => c === null)) return avisar('Revisa las cantidades')
    const h: Habitual = { id: existente?.id ?? nuevoId(), nombre, momento, items: items.map((i, k) => ({ producto_id: i.producto_id, cantidad: cantidades[k] as number })) }
    const error = await intentar((d) => guardarHabitual(d, h), existente ? 'Comida habitual cambiada' : 'Comida habitual guardada')
    if (error) return avisar(error)
    volver('/comida/habituales')
  }
  const borrar = async () => {
    if (!existente) return
    const { error, deshacer } = await intentarDeshacible((d) => borrarHabitual(d, existente.id), 'Comida habitual borrada')
    if (error) return avisar(error)
    volver('/comida/habituales')
    avisar(`${existente.nombre} borrada`, { texto: 'Deshacer', fn: () => void deshacer() })
  }

  return (
    <>
      <BarraNavegacion
        titulo={existente ? 'Comida habitual' : 'Comida habitual nueva'}
        atras="Habituales"
        inicio="/comida/habituales"
        accion={
          <button className="boton-texto min-h-11 px-2 text-[17px] font-semibold" onClick={() => void guardar()}>
            Guardar
          </button>
        }
      />
      <Grupo>
        <label className="fila">
          <span className="w-24 shrink-0 text-[17px]">Nombre</span>
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Desayuno de siempre" maxLength={60} className="min-w-0 flex-1 bg-transparent text-right text-[17px] outline-none placeholder:text-zinc-400" aria-label="Nombre" />
        </label>
      </Grupo>
      <Grupo titulo="Momento del día">
        <div className="flex flex-wrap gap-2 p-3">
          <Chip activo={momento === null} onClick={() => setMomento(null)}>
            Cualquiera
          </Chip>
          {MOMENTOS.map((m) => (
            <Chip key={m} activo={momento === m} onClick={() => setMomento(m)}>
              {NOMBRE_MOMENTO[m]}
            </Chip>
          ))}
        </div>
      </Grupo>
      <Grupo titulo={`Productos${total ? `, ${formatearNumero(total)} kcal` : ''}`}>
        {items.map((i, k) => {
          const p = porId.get(i.producto_id)
          return (
            <div key={i.producto_id} className="fila">
              <span className="min-w-0 flex-1 truncate text-[17px]">{p?.nombre ?? 'Producto quitado'}</span>
              <input
                inputMode="decimal"
                value={i.texto}
                onChange={(e) => setItems((l) => l.map((x, j) => (j === k ? { ...x, texto: e.target.value } : x)))}
                className="cifras w-16 bg-transparent text-right text-[17px] outline-none"
                aria-label={`Cantidad de ${p?.nombre ?? 'producto'}`}
              />
              <span className="w-6 text-[15px] text-zinc-500">{p?.unidad ?? 'g'}</span>
              <button aria-label={`Quitar ${p?.nombre ?? 'producto'}`} className="boton-icono size-9 text-[#FF3B30] dark:text-[#FF453A]" onClick={() => setItems((l) => l.filter((_, j) => j !== k))}>
                <Trash2 className="size-4" />
              </button>
            </div>
          )
        })}
        <button className="fila text-marca-700 active:bg-zinc-100 dark:text-marca-500 dark:active:bg-zinc-800" onClick={() => setElegir(true)}>
          <Plus className="size-5" strokeWidth={2.25} /> <span className="text-[17px]">Añadir producto</span>
        </button>
      </Grupo>
      {existente && (
        <Grupo>
          <Fila onClick={() => void borrar()} icono={<Trash2 className="size-5 text-[#FF3B30] dark:text-[#FF453A]" />} texto="Borrar la comida habitual" peligro />
        </Grupo>
      )}
      <HojaElegirProducto
        abierta={elegir}
        excluir={items.map((i) => i.producto_id)}
        onCerrar={() => setElegir(false)}
        onElegir={(p) => {
          const c = p.racion?.cantidad ?? 100
          setItems((l) => [...l, { producto_id: p.id, cantidad: c, texto: texto(c) }])
          setElegir(false)
        }}
      />
    </>
  )
}

function HojaElegirProducto({ abierta, excluir, onCerrar, onElegir }: { abierta: boolean; excluir: string[]; onCerrar: () => void; onElegir: (p: Producto) => void }) {
  const db = useDatos()
  const [buscar, setBuscar] = useState('')
  const lista = useMemo(() => {
    const fuera = new Set(excluir)
    const l = buscarProductos(db.productos, buscar).filter((p) => !fuera.has(p.id))
    return (buscar.trim() ? l : [...l].sort((a, b) => Number(b.favorito) - Number(a.favorito) || a.nombre.localeCompare(b.nombre, 'es'))).slice(0, 80)
  }, [db.productos, buscar, excluir])
  return (
    <Hoja abierta={abierta} titulo="Añadir producto" onCerrar={onCerrar}>
      <div className="space-y-3">
        <input type="search" value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar" className="campo h-11 text-[17px]" aria-label="Buscar producto" />
        <div className="lista divide-y divide-zinc-200/80 dark:divide-zinc-800">
          {lista.map((p) => (
            <FilaProducto
              key={p.id}
              p={p}
              onClick={() => onElegir(p)}
              derecha={<span className="cifras shrink-0 text-[13px] text-zinc-500">{textoCantidad(p.racion?.cantidad ?? 100, p.unidad, p.racion)}</span>}
            />
          ))}
          {!lista.length && <p className="px-4 py-3 text-[15px] text-zinc-500">Nada con ese nombre.</p>}
        </div>
      </div>
    </Hoja>
  )
}
