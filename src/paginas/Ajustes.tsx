import { CalendarDays, DatabaseBackup, FlaskConical, Music, ScrollText, SunMoon, Timer, Utensils, Volume2, X } from 'lucide-react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useActualizacion } from '../componentes/Actualizacion'
import { Baldosa, BarraNavegacion, Chip, Contador, Dias, Fila, Grupo } from '../componentes/comunes'
import { IconoPesa } from '../componentes/iconos'
import { HojaMancuerna, OPCIONES_MATERIAL, textoMancuerna, useCambiarMaterial } from '../componentes/Material'
import { abrirMusica } from '../componentes/Musica'
import { describirEnlace, listaPara, normalizarEnlace, NOMBRE_TIPO_MUSICA, TIPOS_MUSICA, type TipoMusica } from '../lib/musica'
import { FilaInterruptor, Segmentado, useInterfaz } from '../componentes/Interfaz'
import { useNumeroFotos } from '../componentes/Fotos'
import { useHoy } from '../componentes/useHoy'
import { intentar, intentarDeshacible, useDatos } from '../datos/ProveedorDatos'
import { actualizarPerfil, borrarDatosPrueba, empezarDeCero, empezarDescarga, guardarMancuerna, guardarMusica, hayDatosPrueba, quitarDescarga } from '../datos/operaciones'
import { enDescarga } from '../lib/descarga'
import { resumenArchivo } from '../datos/archivo'
import { compartirTexto, copiarTexto } from '../lib/compartir'
import { diaLocal, exportarArchivo, hacerCopia, leerArchivoDeUsuario, leerCopia, listarCopias, restaurar, suscribirCopias, ultimaExportacion, type MetaCopia } from '../lib/copias'
import { crearDatosPrueba } from '../lib/datosPrueba'
import { diaLargo, hora, hoyIso } from '../lib/fechas'
import { formatearNumero, plural } from '../lib/formato'
import { NOMBRE_NIVEL } from '../lib/ejercicios'
import { diasDobles, nombreFuerza, progresoPrograma, sesionesQueCaben } from '../lib/plan'
import { borrarRegistro, entradasRegistro, MAX_ENTRADAS, registrar, restaurarRegistro, suscribirRegistro, textoRegistro } from '../lib/registro'
import { decir, pitar, prepararAudio } from '../lib/sonido'
import { guardarADosMetros, useADosMetros } from '../lib/pantalla'
import { aplicarTema, guardarTema, leerTema, type Tema } from '../lib/tema'
import type { Material, Nivel, Perfil } from '../lib/tipos'
import { APP_VERSION } from '../lib/version'
import { nombreProtocolo, horasObjetivo } from '../lib/ayuno'
import { objetivoComida } from '../lib/nutricion'
import { FormAyuno } from './Ayuno'
import { FormObjetivo } from './Comida'

const PESAS = [4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 28, 32]

/**
 * Ajustes: lista agrupada al estilo del iPhone, con un apartado por pantalla (como en PuchiFin, v0.3.0).
 * Se llega desde el engranaje de Hoy y de Progreso.
 */
export function Ajustes() {
  const db = useDatos()
  const hoy = useHoy()
  const { state } = useLocation()
  const copias = useCopias()
  const entradas = useSyncExternalStore(suscribirRegistro, entradasRegistro)
  const perfil = db.perfil
  if (!perfil) return null
  const errores = entradas.filter((e) => e.l === 'error').length
  const ultima = copias.reduce<MetaCopia | null>((m, c) => (!m || c.creada > m.creada ? c : m), null)
  const total = perfil.sesiones_pesas + perfil.sesiones_bici
  const tema = leerTema()
  const listasMusica = TIPOS_MUSICA.filter((t) => perfil.musica[t]).length
  const objetivo = objetivoComida(db, hoy)
  return (
    <div className="mx-auto max-w-lg">
      <BarraNavegacion titulo="Ajustes" atras={(state as { atras?: string } | null)?.atras ?? 'Progreso'} inicio="/" />
      <Grupo titulo="Tú y tu semana">
        <Fila a="/ajustes/perfil" icono={<Baldosa color="#ea580c" icono={IconoPesa} />} texto="Nivel y material" valor={NOMBRE_NIVEL[perfil.nivel]} />
        <Fila a="/ajustes/semana" icono={<Baldosa color="#FF3B30" icono={CalendarDays} />} texto="Tu semana" valor={plural(total, 'sesión', 'sesiones')} />
      </Grupo>
      <Grupo titulo="Comida y ayuno">
        <Fila a="/ajustes/comida" icono={<Baldosa color="#FF9500" icono={Utensils} />} texto="Objetivo de comida" valor={objetivo ? `${formatearNumero(objetivo.kcal)} kcal` : 'Sin configurar'} />
        <Fila a="/ajustes/ayuno" icono={<Baldosa color="#5AC8FA" icono={Timer} />} texto="Ayuno" valor={db.ayuno.activo ? nombreProtocolo(horasObjetivo(db.ayuno, hoy)) : 'Apagado'} />
      </Grupo>
      <Grupo titulo="App">
        <Fila a="/ajustes/guiado" icono={<Baldosa color="#FF2D55" icono={Volume2} />} texto="Pitidos y voz" valor={perfil.sonido && perfil.voz ? 'Los dos' : perfil.sonido ? 'Pitidos' : perfil.voz ? 'Voz' : 'Sin sonido'} />
        <Fila a="/ajustes/musica" icono={<Baldosa color="#5856D6" icono={Music} />} texto="Música" valor={listasMusica ? plural(listasMusica, 'lista', 'listas') : 'Ninguna'} />
        <Fila a="/ajustes/apariencia" icono={<Baldosa color="#007AFF" icono={SunMoon} />} texto="Apariencia" valor={{ auto: 'Automático', claro: 'Claro', oscuro: 'Oscuro' }[tema]} />
      </Grupo>
      <Grupo titulo="Datos y ayuda">
        <Fila
          a="/ajustes/copias"
          icono={<Baldosa color="#34C759" icono={DatabaseBackup} />}
          texto="Copias de seguridad"
          detalle={ultima ? `Última: ${diaLargo(ultima.dia)} a las ${hora(ultima.creada)}` : 'Aún no hay ninguna'}
        />
        <Fila
          a="/ajustes/registro"
          icono={<Baldosa color="#8E8E93" icono={ScrollText} />}
          texto="Registro e incidencias"
          detalle={`${plural(entradas.length, 'entrada', 'entradas')}${errores ? `, ${plural(errores, 'error', 'errores')}` : ''}`}
        />
        <Fila a="/ajustes/pruebas" icono={<Baldosa color="#AF52DE" icono={FlaskConical} />} texto="Datos de prueba" valor={hayDatosPrueba(db) ? 'Cargados' : undefined} />
      </Grupo>
      <Version />
    </div>
  )
}

const APARTADOS: Record<string, string> = {
  perfil: 'Nivel y material',
  semana: 'Tu semana',
  comida: 'Objetivo de comida',
  ayuno: 'Ayuno',
  guiado: 'Pitidos y voz',
  musica: 'Música',
  apariencia: 'Apariencia',
  copias: 'Copias de seguridad',
  registro: 'Registro e incidencias',
  pruebas: 'Datos de prueba',
}

/** Un apartado de Ajustes en su pantalla */
export function ApartadoAjustes() {
  const { apartado = '' } = useParams()
  const { state } = useLocation()
  const db = useDatos()
  const { avisar } = useInterfaz()
  const perfil = db.perfil
  if (!perfil || !APARTADOS[apartado]) return <Navigate to="/ajustes" replace />
  const cambiar = async (c: Partial<Perfil>, descripcion: string) => {
    const error = await intentar((d) => actualizarPerfil(d, c), descripcion)
    if (error) avisar(error)
  }
  return (
    <div className="mx-auto max-w-lg">
      <BarraNavegacion titulo={APARTADOS[apartado]} atras={(state as { atras?: string } | null)?.atras ?? 'Ajustes'} inicio="/ajustes" />
      {apartado === 'perfil' && <Perfil_ perfil={perfil} cambiar={cambiar} />}
      {apartado === 'semana' && <Semana perfil={perfil} cambiar={cambiar} />}
      {apartado === 'comida' && <FormObjetivo />}
      {apartado === 'ayuno' && <FormAyuno />}
      {apartado === 'guiado' && <Guiado perfil={perfil} cambiar={cambiar} />}
      {apartado === 'musica' && <MusicaAjustes perfil={perfil} />}
      {apartado === 'apariencia' && <Apariencia />}
      {apartado === 'copias' && <Datos />}
      {apartado === 'registro' && <Registro />}
      {apartado === 'pruebas' && <Pruebas />}
    </div>
  )
}

type Cambiar = (c: Partial<Perfil>, descripcion: string) => Promise<void>

function Perfil_({ perfil, cambiar }: { perfil: Perfil; cambiar: Cambiar }) {
  const db = useDatos()
  const { avisar } = useInterfaz()
  const cambiarMaterial = useCambiarMaterial(perfil)
  const [hoja, setHoja] = useState<'mancuerna' | 'mezcla' | 'cambio' | null>(null)
  const progreso = progresoPrograma(perfil, db.sesiones)
  const alternar = (kg: number) => {
    const pesas = perfil.pesas.includes(kg) ? perfil.pesas.filter((p) => p !== kg) : [...perfil.pesas, kg]
    if (!pesas.length && perfil.material === 'pesa') return
    void cambiar({ pesas }, 'Pesas')
  }
  const elegir = (m: Material) => {
    if (m === 'pesa' && !perfil.pesas.length) return void cambiarMaterial('pesa', { pesas: [16] }).then((ok) => ok && avisar('Marca abajo qué pesa tienes'))
    if (m === 'mancuerna' && !perfil.mancuerna.length) return setHoja('cambio')
    void cambiarMaterial(m)
  }
  const guardarPesos = async (pesos: number[]) => {
    const error = await intentar((d) => (hoja === 'mezcla' ? actualizarPerfil(guardarMancuerna(d, pesos), { mezclar_mancuerna: true }) : guardarMancuerna(d, pesos)), 'Mancuerna')
    if (error) return avisar(error)
    setHoja(null)
  }
  const mezclar = (v: boolean) => {
    if (v && !perfil.mancuerna.length) return setHoja('mezcla')
    void cambiar({ mezclar_mancuerna: v }, v ? 'Mancuerna en calistenia: sí' : 'Mancuerna en calistenia: no')
  }
  const pie = {
    pesa: 'Con una sola pesa se usa siempre esa. Con varias, la más ligera para hombros y brazos, y la más pesada para piernas y cadera.',
    mancuerna: 'Cada ejercicio empieza con un peso según el programa y sube un escalón cuando te sale con margen. Antes de cada ejercicio, la app te dice a cuánto ponerla.',
    cuerpo: 'Sin pesa, los programas son de calistenia: ejercicios con tu peso, sin saltos.',
  }[perfil.material]
  return (
    <>
      <Grupo titulo="Tu nivel" pie="El nivel decide las sesiones de bici y el programa que se propone al empezar. Cambiarlo no cambia el programa en curso.">
        <div className="px-4 py-3">
          <Segmentado<Nivel>
            etiqueta="Nivel"
            valor={perfil.nivel}
            onCambio={(n) => void cambiar({ nivel: n }, 'Nivel')}
            opciones={[
              ['principiante', NOMBRE_NIVEL.principiante],
              ['intermedio', NOMBRE_NIVEL.intermedio],
              ['avanzado', NOMBRE_NIVEL.avanzado],
            ]}
          />
        </div>
        <Fila a="/entrenar/programas" texto="Programa" valor={progreso.programa.nombre} />
      </Grupo>
      <Grupo titulo="Material" pie={pie}>
        <div className="px-4 py-3">
          <Segmentado<Material> etiqueta="Material" valor={perfil.material} onCambio={elegir} opciones={OPCIONES_MATERIAL} />
        </div>
        {perfil.material === 'pesa' && (
          <div className="flex flex-wrap gap-2 px-4 py-3">
            {PESAS.map((kg) => (
              <Chip key={kg} activo={perfil.pesas.includes(kg)} onClick={() => alternar(kg)}>
                {kg} kg
              </Chip>
            ))}
          </div>
        )}
        {perfil.material === 'mancuerna' && <Fila texto="Tu mancuerna" detalle={textoMancuerna(perfil.mancuerna)} onClick={() => setHoja('mancuerna')} />}
      </Grupo>
      {perfil.material === 'cuerpo' && (
        <Grupo pie="Añade un bloque de mancuerna al final de cada sesión de calistenia, antes de los estiramientos: remo y peso muerto rumano o sentadilla goblet y press en suelo, por turnos.">
          <FilaInterruptor texto="Añadir ejercicios con mancuerna" activo={perfil.mezclar_mancuerna} onCambio={mezclar} />
          {perfil.mezclar_mancuerna && <Fila texto="Tu mancuerna" detalle={textoMancuerna(perfil.mancuerna)} onClick={() => setHoja('mancuerna')} />}
        </Grupo>
      )}
      <HojaMancuerna abierta={hoja === 'mancuerna' || hoja === 'mezcla'} inicial={perfil.mancuerna} onCerrar={() => setHoja(null)} onGuardar={(p) => void guardarPesos(p)} />
      <HojaMancuerna abierta={hoja === 'cambio'} inicial={perfil.mancuerna} boton="Seguir" onCerrar={() => setHoja(null)} onGuardar={async (mancuerna) => (await cambiarMaterial('mancuerna', { mancuerna })) && setHoja(null)} />
    </>
  )
}

function Semana({ perfil, cambiar }: { perfil: Perfil; cambiar: Cambiar }) {
  const { avisar } = useInterfaz()
  const cambiarDescarga = async (v: boolean) => {
    const error = await intentar((d) => (v ? empezarDescarga(d, hoyIso()) : quitarDescarga(d, hoyIso())), v ? 'Semana de descarga empezada' : 'Semana de descarga quitada')
    if (error) avisar(error)
  }
  const total = perfil.sesiones_pesas + perfil.sesiones_bici
  const dobles = diasDobles(perfil)
  const caben = sesionesQueCaben(perfil)
  const pie = [
    `${plural(total, 'sesión', 'sesiones')} por semana.`,
    dobles
      ? `${dobles === 1 ? 'Un día marcado en los dos es' : `${dobles} días marcados en los dos son`} de ${nombreFuerza(perfil)} y bici: primero la ${nombreFuerza(perfil)} y después la bici.`
      : `Marca un día en los dos para hacer ${nombreFuerza(perfil)} y bici ese día.`,
    'Los días son preferencias: si un día no puedes, el resto de la semana se recoloca sola.',
    total > 6 && total - dobles > 6 ? 'Deja al menos un día de descanso.' : '',
  ]
  return (
    <Grupo titulo="Tu semana" pie={pie.filter(Boolean).join(' ')}>
      <div className="px-4 pt-3 pb-2">
        <p className="mb-2 text-[15px]">{{ pesa: 'Pesa y cuerpo', mancuerna: 'Mancuerna y cuerpo', cuerpo: 'Fuerza sin pesa' }[perfil.material]}</p>
        <Contador valor={perfil.sesiones_pesas} onCambio={(v) => void cambiar({ sesiones_pesas: v }, 'Sesiones de pesas')} min={0} max={Math.min(6, caben - perfil.sesiones_bici)} etiqueta="sesiones de pesas por semana" />
      </div>
      <Dias etiqueta="Días de pesas" valor={perfil.dias_pesas} otros={perfil.dias_bici} onCambio={(d) => void cambiar({ dias_pesas: d }, 'Días de pesas')} />
      <div className="px-4 pt-3 pb-2">
        <p className="mb-2 text-[15px]">Bici</p>
        <Contador valor={perfil.sesiones_bici} onCambio={(v) => void cambiar({ sesiones_bici: v }, 'Sesiones de bici')} min={0} max={Math.min(7, caben - perfil.sesiones_pesas)} etiqueta="sesiones de bici por semana" />
      </div>
      <Dias etiqueta="Días de bici" valor={perfil.dias_bici} otros={perfil.dias_pesas} onCambio={(d) => void cambiar({ dias_bici: d }, 'Días de bici')} />
      <FilaInterruptor
        texto="Semana de descarga"
        nota="Esta semana, menos series y el mismo peso. La app la propone cada 4 a 6 semanas"
        activo={enDescarga(perfil, hoyIso())}
        onCambio={(v) => void cambiarDescarga(v)}
      />
      <div className="px-4 pt-3 pb-3">
        <p className="mb-2 text-[15px]">Minutos de actividad a la semana</p>
        <Contador valor={perfil.minutos_semana} onCambio={(v) => void cambiar({ minutos_semana: v }, 'Minutos a la semana')} min={30} max={600} paso={10} etiqueta="minutos a la semana" unidad="min" />
        <p className="mt-2 text-[13px] text-zinc-500">La OMS recomienda al menos 150 minutos de actividad moderada a la semana. Cuentan la fuerza, la bici y la movilidad.</p>
      </div>
    </Grupo>
  )
}

/** Una lista de Spotify por tipo de sesión (v0.6.0) */
function MusicaAjustes({ perfil }: { perfil: Perfil }) {
  return (
    <>
      <p className="mb-5 px-4 text-[15px] text-zinc-600 dark:text-zinc-400">
        En Spotify, abre la lista, toca Compartir y después Copiar enlace, y pégalo aquí. Al empezar una sesión, «Poner música» abre esa lista en Spotify: dale a reproducir y vuelve a PuchiGym. Los pitidos suenan por encima de la música.
      </p>
      {TIPOS_MUSICA.map((t) => (
        <FilaMusica key={t} perfil={perfil} tipo={t} />
      ))}
      <p className="-mt-2 px-4 text-[13px] text-zinc-500">Un tipo sin lista usa la primera que haya: con una sola, sirve para todo. Nada se conecta con tu cuenta de Spotify: solo se guarda el enlace, en este iPhone.</p>
    </>
  )
}

function FilaMusica({ perfil, tipo }: { perfil: Perfil; tipo: TipoMusica }) {
  const { avisar } = useInterfaz()
  const guardado = perfil.musica[tipo]
  const [texto, setTexto] = useState(guardado ?? '')
  // Lo guardado manda: tras guardar (enlace limpio) o restaurar una copia
  const [antes, setAntes] = useState(guardado)
  if (guardado !== antes) {
    setAntes(guardado)
    setTexto(guardado ?? '')
  }
  const guardar = async (t: string) => {
    // Sin cambios (el mismo enlace, aunque traiga el código de seguimiento): no se guarda otra vez
    const limpio = t.trim() ? normalizarEnlace(t) : null
    if (t.trim() ? limpio !== null && limpio === guardado : guardado === null) {
      setTexto(guardado ?? '')
      return
    }
    const error = await intentar((d) => guardarMusica(d, tipo, t), t.trim() ? 'Lista de música guardada' : 'Lista de música quitada')
    if (error) avisar(error)
  }
  const pegar = async () => {
    try {
      const t = await navigator.clipboard.readText()
      setTexto(t)
      await guardar(t)
    } catch {
      avisar('No se ha podido leer lo copiado. Mantén pulsado el campo y elige Pegar')
    }
  }
  const usa = listaPara(perfil.musica, tipo)
  const otro = !guardado && usa ? TIPOS_MUSICA.find((x) => perfil.musica[x] === usa) : undefined
  return (
    <Grupo titulo={NOMBRE_TIPO_MUSICA[tipo]} pie={otro ? `Ahora usa la de ${NOMBRE_TIPO_MUSICA[otro].toLowerCase()}.` : undefined}>
      <div className="flex min-h-11 items-center gap-2 px-4 py-1.5">
        <input
          type="url"
          inputMode="url"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onBlur={() => void guardar(texto)}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          placeholder="Enlace de Spotify"
          aria-label={`Enlace de Spotify para ${NOMBRE_TIPO_MUSICA[tipo].toLowerCase()}`}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className="min-w-0 flex-1 truncate bg-transparent text-[17px] outline-none placeholder:text-zinc-400"
        />
        {texto ? (
          <button
            aria-label={`Quitar la lista de ${NOMBRE_TIPO_MUSICA[tipo].toLowerCase()}`}
            className="grid size-11 shrink-0 place-items-center text-zinc-400"
            onClick={() => {
              setTexto('')
              void guardar('')
            }}
          >
            <X className="size-5" />
          </button>
        ) : (
          <button className="boton-texto min-h-11 shrink-0 px-1" onClick={() => void pegar()}>
            Pegar
          </button>
        )}
      </div>
      {guardado && <Fila texto={describirEnlace(guardado)} detalle="Abrir en Spotify" onClick={() => abrirMusica(guardado, tipo)} />}
    </Grupo>
  )
}

function Guiado({ perfil, cambiar }: { perfil: Perfil; cambiar: Cambiar }) {
  return (
    <Grupo titulo="Entreno guiado" pie="Pitidos en los últimos segundos y voz que dice el ejercicio. Con el iPhone en silencio no suena: sube el volumen o quita el modo silencio.">
      <FilaInterruptor texto="Pitidos" activo={perfil.sonido} onCambio={(v) => void cambiar({ sonido: v }, 'Sonido')} />
      <FilaInterruptor texto="Voz" activo={perfil.voz} onCambio={(v) => void cambiar({ voz: v }, 'Voz')} />
      <Fila
        texto="Probar"
        onClick={() => {
          prepararAudio()
          pitar('corto')
          window.setTimeout(() => pitar('largo'), 500)
          window.setTimeout(() => decir('Sentadilla goblet. 10 repeticiones'), 1100)
        }}
      />
    </Grupo>
  )
}

function Apariencia() {
  const [tema, setTema] = useState<Tema>(leerTema)
  const aDosMetros = useADosMetros()
  return (
    <>
    <Grupo titulo="Apariencia">
      <div className="px-4 py-3">
        <Segmentado<Tema>
          etiqueta="Tema"
          valor={tema}
          onCambio={(t) => {
            guardarTema(t)
            aplicarTema(t)
            setTema(t)
          }}
          opciones={[
            ['auto', 'Automático'],
            ['claro', 'Claro'],
            ['oscuro', 'Oscuro'],
          ]}
        />
      </div>
    </Grupo>
    <Grupo
      titulo="Entreno y bici"
      pie="Nombre del ejercicio y cifras en grande y con más contraste, para cuando el iPhone está en el suelo o en el manillar. También se cambia durante la sesión con el botón Aa. Las sesiones de bici para ver una serie van siempre en grande, y la bici se pone en horizontal con el botón de girar."
    >
      <FilaInterruptor texto="A dos metros" activo={aDosMetros} onCambio={guardarADosMetros} />
    </Grupo>
    </>
  )
}

function useCopias(): MetaCopia[] {
  const [lista, setLista] = useState<MetaCopia[]>([])
  useEffect(() => {
    let vivo = true
    const cargar = () =>
      void listarCopias()
        .then((l) => vivo && setLista(l))
        .catch((e) => registrar('error', `No se pudieron listar las copias: ${(e as Error)?.message ?? e}`))
    cargar()
    const fuera = suscribirCopias(cargar)
    return () => {
      vivo = false
      fuera()
    }
  }, [])
  return lista
}

const TEXTO_COPIA: Record<MetaCopia['tipo'], string> = {
  diaria: 'Diaria',
  manual: 'Manual',
  'antes de restaurar': 'Antes de restaurar',
  'antes de importar': 'Antes de importar',
  'antes de borrar': 'Antes de borrar',
  'antes de actualizar': 'Antes de actualizar',
}

function Datos() {
  const db = useDatos()
  const { avisar, confirmar } = useInterfaz()
  const copias = useCopias()
  const entrada = useRef<HTMLInputElement>(null)
  const exportada = ultimaExportacion()
  const nFotos = useNumeroFotos() ?? 0
  const [conFotos, setConFotos] = useState(false)

  const exportar = async () => {
    try {
      const r = await exportarArchivo(undefined, conFotos)
      if (r === 'descargado') avisar('Archivo descargado')
    } catch (e) {
      registrar('error', `Exportación fallida: ${(e as Error).message}`)
      avisar('No se ha podido exportar')
    }
  }

  const importar = async (f: File | undefined) => {
    if (!f) return
    try {
      const archivo = await leerArchivoDeUsuario(f)
      const r = resumenArchivo(archivo)
      const ok = await confirmar({
        titulo: 'Importar archivo',
        texto: `Sustituye todo lo de este iPhone por ${plural(r.sesiones, 'sesión', 'sesiones')}, ${plural(r.pesadas, 'pesada', 'pesadas')} y ${plural(r.apuntes, 'apunte', 'apuntes')} de comida del archivo. Antes se guarda una copia de lo actual.${archivo.fotos ? ` Trae ${plural(archivo.fotos.length, 'foto', 'fotos')}, que sustituyen las de este iPhone (las fotos no van en la copia).` : ''}`,
        aceptar: 'Importar',
        peligro: true,
      })
      if (!ok) return
      await restaurar(archivo, 'antes de importar')
      avisar('Archivo importado')
    } catch (e) {
      registrar('error', `Importación fallida: ${(e as Error).message}`)
      avisar((e as Error).message || 'No se ha podido leer el archivo')
    } finally {
      if (entrada.current) entrada.current.value = ''
    }
  }

  const volverA = async (m: MetaCopia) => {
    const ok = await confirmar({
      titulo: 'Restaurar copia',
      texto: `Vuelve a como estaba el ${diaLargo(m.dia)} a las ${hora(m.creada)}: ${plural(m.sesiones, 'sesión', 'sesiones')} y ${plural(m.pesadas, 'pesada', 'pesadas')}. Antes se guarda una copia de lo actual.`,
      aceptar: 'Restaurar',
      peligro: true,
    })
    if (!ok) return
    try {
      const archivo = await leerCopia(m.clave)
      if (!archivo) return avisar('No se encuentra la copia')
      await restaurar(archivo, 'antes de restaurar')
      avisar('Copia restaurada')
    } catch (e) {
      registrar('error', `Restauración fallida: ${(e as Error)?.message ?? e}`)
      avisar((e as Error)?.message || 'No se ha podido restaurar la copia')
    }
  }

  return (
    <>
      <Grupo
        titulo="Tus datos"
        pie={`Todo se guarda solo en este iPhone. Exporta el archivo de vez en cuando a Archivos o iCloud Drive: es tu copia fuera del móvil y sirve para pasar los datos a otro iPhone.${exportada ? ` Última exportación: ${diaLargo(diaLocal(exportada))}.` : ''}`}
      >
        <Fila
          texto="Exportar archivo"
          detalle={`${plural(db.sesiones.length, 'sesión', 'sesiones')} y ${plural(db.pesadas.length, 'pesada', 'pesadas')}${conFotos && nFotos ? `, con ${plural(nFotos, 'foto', 'fotos')}` : ''}`}
          onClick={() => void exportar()}
        />
        {!!nFotos && <FilaInterruptor texto="Incluir las fotos" nota={`${plural(nFotos, 'foto de progreso', 'fotos de progreso')}. El archivo pesa más; sin ellas, las fotos se quedan solo en este iPhone.`} activo={conFotos} onCambio={setConFotos} />}
        <Fila texto="Importar archivo" detalle="Sustituye todo lo de este iPhone" onClick={() => entrada.current?.click()} />
        <input ref={entrada} type="file" accept="application/json,.json" className="hidden" onChange={(e) => void importar(e.target.files?.[0])} />
      </Grupo>
      <Grupo titulo="Copias en el iPhone" pie="Una al día al abrir la app, y antes de importar, restaurar, borrar o adaptar los datos a una versión nueva. Se guardan las de los 3 últimos días y las anteriores se borran solas. Toca una copia para volver a ella.">
        {copias.map((m) => (
          <Fila key={m.clave} texto={`${TEXTO_COPIA[m.tipo]}, ${diaLargo(m.dia)} a las ${hora(m.creada)}`} detalle={`${plural(m.sesiones, 'sesión', 'sesiones')} y ${plural(m.pesadas, 'pesada', 'pesadas')}. Versión ${m.version}`} onClick={() => void volverA(m)} />
        ))}
        <Fila
          texto="Hacer copia ahora"
          onClick={() =>
            void hacerCopia('manual').then(
              (m) => {
                if (m) avisar('Copia guardada')
              },
              (e) => {
                registrar('error', `Copia manual fallida: ${(e as Error)?.message ?? e}`)
                avisar('No se ha podido guardar la copia')
              },
            )
          }
        />
      </Grupo>
    </>
  )
}

function Pruebas() {
  const db = useDatos()
  const hoy = useHoy()
  const { avisar, confirmar } = useInterfaz()
  const navegar = useNavigate()
  const hay = hayDatosPrueba(db)

  const cargar = async () => {
    const { error, deshacer } = await intentarDeshacible((d) => crearDatosPrueba(d, hoy), 'Datos de prueba cargados')
    if (error) return avisar(error)
    registrar('info', 'Datos de prueba cargados')
    avisar('Datos de prueba cargados', { texto: 'Deshacer', fn: () => void deshacer() })
  }
  const quitar = async () => {
    const { error, deshacer } = await intentarDeshacible(borrarDatosPrueba, 'Datos de prueba borrados')
    if (error) return avisar(error)
    avisar('Datos de prueba borrados', { texto: 'Deshacer', fn: () => void deshacer() })
  }
  const deCero = async () => {
    const ok = await confirmar({ titulo: 'Empezar de cero', texto: 'Borra todas las sesiones, pesadas y cambios del plan. Se conservan tu perfil, tus ajustes y las fotos. Antes se guarda una copia.', aceptar: 'Borrar todo', peligro: true })
    if (!ok) return
    await hacerCopia('antes de borrar')
    const { error, deshacer } = await intentarDeshacible(empezarDeCero, 'Empezar de cero')
    if (error) return avisar(error)
    avisar('Datos borrados', { texto: 'Deshacer', fn: () => void deshacer() })
    navegar('/')
  }
  return (
    <Grupo titulo="Pruebas" pie="Los datos de prueba son 4 semanas inventadas de sesiones y pesadas, y tres semanas de comidas si ya has configurado Comida, para ver la app llena. Se borran de una vez sin tocar lo tuyo.">
      {hay ? <Fila texto="Borrar los datos de prueba" onClick={() => void quitar()} /> : <Fila texto="Cargar datos de prueba" onClick={() => void cargar()} />}
      <Fila texto="Empezar de cero" peligro onClick={() => void deCero()} />
    </Grupo>
  )
}

const FORMATO_HORA = new Intl.DateTimeFormat('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

/** Registro e incidencias: contar un problema y pasarlo al chat con el registro técnico, ver las entradas y borrarlas */
function Registro() {
  const db = useDatos()
  const { avisar, confirmar } = useInterfaz()
  const entradas = useSyncExternalStore(suscribirRegistro, entradasRegistro)
  const [incidencia, setIncidencia] = useState('')
  const [soloErrores, setSoloErrores] = useState(false)
  const errores = entradas.filter((e) => e.l === 'error').length
  const resumen = `${db.sesiones.length} sesiones, ${db.pesadas.length} pesadas, esquema ${db.esquema}`
  const lista = [...entradas].reverse().filter((e) => !soloErrores || e.l === 'error').slice(0, 80)

  const copiar = async () => {
    const ok = await copiarTexto(textoRegistro(resumen, incidencia))
    if (!ok) return avisar('No se ha podido copiar')
    if (incidencia.trim()) registrar('info', 'Incidencia copiada')
    setIncidencia('')
    avisar('Copiado. Pégalo en el chat con Claude')
  }
  const compartir = async () => {
    const r = await compartirTexto(textoRegistro(resumen, incidencia), 'Incidencia de PuchiGym')
    if (r === 'fallo') return avisar('No se ha podido compartir')
    if (r === 'cancelado') return
    if (incidencia.trim()) registrar('info', 'Incidencia compartida')
    setIncidencia('')
    if (r === 'copiado') avisar('Copiado. Pégalo en el chat con Claude')
  }
  const borrar = async () => {
    const ok = await confirmar({
      titulo: 'Borrar el registro',
      texto: `Se borran ${plural(entradas.length, 'entrada', 'entradas')}. Si quieres pasarme una incidencia, hazlo antes de borrar.`,
      aceptar: 'Borrar el registro',
      peligro: true,
    })
    if (!ok) return
    const antes = borrarRegistro()
    avisar('Registro borrado', { texto: 'Deshacer', fn: () => restaurarRegistro(antes) })
  }

  return (
    <>
      <Grupo titulo="Contar una incidencia" pie="Se envía tu texto con el registro técnico, que no lleva pesos ni datos personales. Tu texto no se guarda en el iPhone.">
        <div className="px-4 py-3">
          <textarea
            value={incidencia}
            onChange={(e) => setIncidencia(e.target.value)}
            rows={4}
            placeholder="Qué estabas haciendo y qué ha fallado"
            aria-label="Qué ha pasado"
            className="w-full resize-none bg-transparent text-[17px] outline-none placeholder:text-zinc-400"
          />
        </div>
        <Fila texto="Copiar para el chat" detalle="Tu texto y el registro, para pegarlos en el chat con Claude" onClick={() => void copiar()} />
        <Fila texto="Compartir" detalle="Con la hoja de compartir: Claude, Mail, Notas…" onClick={() => void compartir()} />
      </Grupo>

      <Grupo titulo="Registro" pie={`Errores y operaciones de la app. Se guardan las ${MAX_ENTRADAS} más recientes.`}>
        <Fila texto="Copiar solo el registro" detalle={`${plural(entradas.length, 'entrada', 'entradas')}${errores ? `, ${plural(errores, 'error', 'errores')}` : ''}`} onClick={() => void copiarTexto(textoRegistro(resumen)).then((ok) => avisar(ok ? 'Registro copiado' : 'No se ha podido copiar'))} />
        <Fila texto="Borrar el registro" peligro onClick={() => void borrar()} />
      </Grupo>

      {entradas.length > 0 && (
        <section className="mb-5">
          <div className="mb-1.5 flex items-center justify-between px-4">
            <h2 className="text-[13px] font-medium text-zinc-500 uppercase">Últimas entradas</h2>
            {errores > 0 && (
              <button className="boton-texto py-1" onClick={() => setSoloErrores((v) => !v)}>
                {soloErrores ? 'Ver todo' : 'Solo errores'}
              </button>
            )}
          </div>
          <ul className="lista divide-y divide-zinc-200/80 dark:divide-zinc-800">
            {lista.map((e, i) => (
              <li key={`${e.t}-${i}`} className="flex gap-3 px-4 py-2.5">
                <span aria-hidden className={`mt-[7px] size-2 shrink-0 rounded-full ${e.l === 'error' ? 'bg-[#FF3B30]' : e.l === 'aviso' ? 'bg-[#FF9500]' : 'bg-zinc-300 dark:bg-zinc-600'}`} />
                <span className="min-w-0 flex-1">
                  <span className={`block text-[15px] break-words ${e.l === 'error' ? 'text-[#FF3B30] dark:text-[#FF453A]' : ''}`}>
                    {e.m}
                    {e.n ? <span className="text-zinc-500"> ({e.n} veces)</span> : null}
                  </span>
                  <span className="block text-[13px] text-zinc-500">
                    {FORMATO_HORA.format(new Date(e.t))}
                    {e.l === 'error' ? ', error' : e.l === 'aviso' ? ', aviso' : ''}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

function Version() {
  const { pendiente, actualizar, verNovedades, buscar } = useActualizacion()
  return (
    <Grupo titulo="Versión" pie="Las actualizaciones llegan solas al abrir la app con conexión.">
      <Fila texto="Novedades" valor={APP_VERSION} onClick={() => void verNovedades()} />
      {pendiente ? <Fila texto="Actualizar ahora" detalle="Hay una versión nueva" onClick={() => void actualizar()} /> : <Fila texto="Buscar actualización" onClick={() => void buscar()} />}
    </Grupo>
  )
}
