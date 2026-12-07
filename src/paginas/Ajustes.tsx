import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useNavigate } from 'react-router-dom'
import { useActualizacion } from '../componentes/Actualizacion'
import { BarraNavegacion, Chip, Contador, Fila, Grupo } from '../componentes/comunes'
import { FilaInterruptor, Segmentado, useInterfaz } from '../componentes/Interfaz'
import { useHoy } from '../componentes/useHoy'
import { intentar, intentarDeshacible, useDatos } from '../datos/ProveedorDatos'
import { actualizarPerfil, borrarDatosPrueba, empezarDeCero, hayDatosPrueba } from '../datos/operaciones'
import { resumenArchivo } from '../datos/archivo'
import { copiarTexto } from '../lib/compartir'
import { exportarArchivo, hacerCopia, leerArchivoDeUsuario, leerCopia, listarCopias, restaurar, suscribirCopias, ultimaExportacion, type MetaCopia } from '../lib/copias'
import { crearDatosPrueba } from '../lib/datosPrueba'
import { diaLargo, hora, INICIALES } from '../lib/fechas'
import { plural } from '../lib/formato'
import { NOMBRE_NIVEL } from '../lib/ejercicios'
import { diasDobles, progresoPrograma, sesionesQueCaben } from '../lib/plan'
import { borrarRegistro, entradasRegistro, registrar, suscribirRegistro, textoRegistro } from '../lib/registro'
import { decir, pitar, prepararAudio } from '../lib/sonido'
import { aplicarTema, guardarTema, leerTema, type Tema } from '../lib/tema'
import type { DiaSemana, Nivel, Perfil } from '../lib/tipos'
import { APP_VERSION } from '../lib/version'

const PESAS = [4, 6, 8, 10, 12, 14, 16, 20, 24, 28, 32]

export function Ajustes() {
  const db = useDatos()
  const { avisar } = useInterfaz()
  const perfil = db.perfil
  if (!perfil) return null
  const cambiar = async (c: Partial<Perfil>, descripcion: string) => {
    const error = await intentar((d) => actualizarPerfil(d, c), descripcion)
    if (error) avisar(error)
  }
  return (
    <div className="mx-auto max-w-lg">
      <BarraNavegacion titulo="Ajustes" atras="Progreso" inicio="/progreso" />
      <Perfil_ perfil={perfil} cambiar={cambiar} />
      <Semana perfil={perfil} cambiar={cambiar} />
      <Guiado perfil={perfil} cambiar={cambiar} />
      <Apariencia />
      <Datos />
      <Pruebas />
      <Registro />
      <Version />
    </div>
  )
}

type Cambiar = (c: Partial<Perfil>, descripcion: string) => Promise<void>

function Perfil_({ perfil, cambiar }: { perfil: Perfil; cambiar: Cambiar }) {
  const db = useDatos()
  const progreso = progresoPrograma(perfil, db.sesiones)
  const alternar = (kg: number) => {
    const pesas = perfil.pesas.includes(kg) ? perfil.pesas.filter((p) => p !== kg) : [...perfil.pesas, kg]
    if (!pesas.length) return
    void cambiar({ pesas }, 'Pesas')
  }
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
      <Grupo titulo="Tus pesas rusas" pie="Con una sola pesa se usa siempre esa. Con varias, la más ligera para hombros y brazos, y la más pesada para piernas y cadera.">
        <div className="flex flex-wrap gap-2 px-4 py-3">
          {PESAS.map((kg) => (
            <Chip key={kg} activo={perfil.pesas.includes(kg)} onClick={() => alternar(kg)}>
              {kg} kg
            </Chip>
          ))}
        </div>
      </Grupo>
    </>
  )
}

function Dias({ valor, onCambio, otros, etiqueta }: { valor: DiaSemana[]; onCambio: (d: DiaSemana[]) => void; otros: DiaSemana[]; etiqueta: string }) {
  return (
    <div className="flex justify-between gap-1 px-4 pb-3" role="group" aria-label={etiqueta}>
      {INICIALES.map((l, i) => {
        const d = i as DiaSemana
        const activo = valor.includes(d)
        return (
          <button
            key={l}
            aria-pressed={activo}
            aria-label={`${etiqueta}: ${l}`}
            onClick={() => onCambio(activo ? valor.filter((x) => x !== d) : [...valor, d].sort())}
            className={`grid size-10 place-items-center rounded-full text-[15px] font-semibold ${activo ? 'bg-marca-600 text-white dark:bg-marca-500' : otros.includes(d) ? 'bg-zinc-200/80 ring-2 ring-marca-300 ring-inset dark:bg-zinc-800 dark:ring-marca-900' : 'bg-zinc-200/80 dark:bg-zinc-800'}`}
          >
            {l}
          </button>
        )
      })}
    </div>
  )
}

function Semana({ perfil, cambiar }: { perfil: Perfil; cambiar: Cambiar }) {
  const total = perfil.sesiones_pesas + perfil.sesiones_bici
  const dobles = diasDobles(perfil)
  const caben = sesionesQueCaben(perfil)
  const pie = [
    `${plural(total, 'sesión', 'sesiones')} por semana.`,
    dobles ? `${dobles === 1 ? 'Un día marcado en los dos es' : `${dobles} días marcados en los dos son`} de pesa y bici: primero la pesa y después la bici.` : 'Marca un día en los dos para hacer pesa y bici ese día.',
    'Los días son preferencias: si un día no puedes, el resto de la semana se recoloca sola.',
    total > 6 && total - dobles > 6 ? 'Deja al menos un día de descanso.' : '',
  ]
  return (
    <Grupo titulo="Tu semana" pie={pie.filter(Boolean).join(' ')}>
      <div className="px-4 pt-3 pb-2">
        <p className="mb-2 text-[15px]">Pesa y cuerpo</p>
        <Contador valor={perfil.sesiones_pesas} onCambio={(v) => void cambiar({ sesiones_pesas: v }, 'Sesiones de pesas')} min={0} max={Math.min(6, caben - perfil.sesiones_bici)} etiqueta="sesiones de pesas por semana" />
      </div>
      <Dias etiqueta="Días de pesas" valor={perfil.dias_pesas} otros={perfil.dias_bici} onCambio={(d) => void cambiar({ dias_pesas: d }, 'Días de pesas')} />
      <div className="px-4 pt-3 pb-2">
        <p className="mb-2 text-[15px]">Bici</p>
        <Contador valor={perfil.sesiones_bici} onCambio={(v) => void cambiar({ sesiones_bici: v }, 'Sesiones de bici')} min={0} max={Math.min(7, caben - perfil.sesiones_pesas)} etiqueta="sesiones de bici por semana" />
      </div>
      <Dias etiqueta="Días de bici" valor={perfil.dias_bici} otros={perfil.dias_pesas} onCambio={(d) => void cambiar({ dias_bici: d }, 'Días de bici')} />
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
  return (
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
  )
}

function useCopias(): MetaCopia[] {
  const [lista, setLista] = useState<MetaCopia[]>([])
  useEffect(() => {
    let vivo = true
    const cargar = () => void listarCopias().then((l) => vivo && setLista(l))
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
}

function Datos() {
  const db = useDatos()
  const { avisar, confirmar } = useInterfaz()
  const copias = useCopias()
  const entrada = useRef<HTMLInputElement>(null)
  const exportada = ultimaExportacion()

  const exportar = async () => {
    try {
      const r = await exportarArchivo()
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
        texto: `Sustituye todo lo de este iPhone por ${plural(r.sesiones, 'sesión', 'sesiones')} y ${plural(r.pesadas, 'pesada', 'pesadas')} del archivo. Antes se guarda una copia de lo actual.`,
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
    const archivo = await leerCopia(m.clave)
    if (!archivo) return avisar('No se encuentra la copia')
    try {
      await restaurar(archivo, 'antes de restaurar')
      avisar('Copia restaurada')
    } catch (e) {
      avisar((e as Error).message)
    }
  }

  return (
    <>
      <Grupo
        titulo="Tus datos"
        pie={`Todo se guarda solo en este iPhone. Exporta el archivo de vez en cuando a Archivos o iCloud Drive: es tu copia fuera del móvil y sirve para pasar los datos a otro iPhone.${exportada ? ` Última exportación: ${diaLargo(exportada.slice(0, 10))}.` : ''}`}
      >
        <Fila texto="Exportar archivo" detalle={`${plural(db.sesiones.length, 'sesión', 'sesiones')} y ${plural(db.pesadas.length, 'pesada', 'pesadas')}`} onClick={() => void exportar()} />
        <Fila texto="Importar archivo" detalle="Sustituye todo lo de este iPhone" onClick={() => entrada.current?.click()} />
        <input ref={entrada} type="file" accept="application/json,.json" className="hidden" onChange={(e) => void importar(e.target.files?.[0])} />
      </Grupo>
      <Grupo titulo="Copias en el iPhone" pie="Una al día al abrir la app, y antes de importar, restaurar o borrar. Se guardan las 3 más recientes.">
        {copias.map((m) => (
          <Fila key={m.clave} texto={`${TEXTO_COPIA[m.tipo]}, ${diaLargo(m.dia)} a las ${hora(m.creada)}`} detalle={`${plural(m.sesiones, 'sesión', 'sesiones')} y ${plural(m.pesadas, 'pesada', 'pesadas')}. Versión ${m.version}`} onClick={() => void volverA(m)} />
        ))}
        <Fila
          texto="Hacer copia ahora"
          onClick={() =>
            void hacerCopia('manual').then((m) => {
              if (m) avisar('Copia guardada')
            })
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
    const ok = await confirmar({ titulo: 'Empezar de cero', texto: 'Borra todas las sesiones, pesadas y cambios del plan. Se conservan tu perfil y tus ajustes. Antes se guarda una copia.', aceptar: 'Borrar todo', peligro: true })
    if (!ok) return
    await hacerCopia('antes de borrar')
    const { error, deshacer } = await intentarDeshacible(empezarDeCero, 'Empezar de cero')
    if (error) return avisar(error)
    avisar('Datos borrados', { texto: 'Deshacer', fn: () => void deshacer() })
    navegar('/')
  }
  return (
    <Grupo titulo="Pruebas" pie="Los datos de prueba son 4 semanas inventadas de sesiones y pesadas para ver la app llena. Se borran de una vez sin tocar lo tuyo.">
      {hay ? <Fila texto="Borrar los datos de prueba" onClick={() => void quitar()} /> : <Fila texto="Cargar datos de prueba" onClick={() => void cargar()} />}
      <Fila texto="Empezar de cero" peligro onClick={() => void deCero()} />
    </Grupo>
  )
}

function Registro() {
  const { avisar } = useInterfaz()
  const entradas = useSyncExternalStore(suscribirRegistro, entradasRegistro)
  const errores = entradas.filter((e) => e.l === 'error').length
  return (
    <Grupo titulo="Registro" pie="Errores y operaciones de la app, sin pesos ni datos personales. Cópialo y pégalo en el chat si algo falla.">
      <Fila
        texto="Copiar el registro"
        detalle={`${plural(entradas.length, 'entrada', 'entradas')}${errores ? `, ${plural(errores, 'error', 'errores')}` : ''}`}
        onClick={() => void copiarTexto(textoRegistro()).then((ok) => avisar(ok ? 'Registro copiado' : 'No se ha podido copiar'))}
      />
      <Fila
        texto="Borrar el registro"
        onClick={() => {
          borrarRegistro()
          avisar('Registro borrado')
        }}
      />
    </Grupo>
  )
}

function Version() {
  const { pendiente, actualizar, verNovedades, buscar } = useActualizacion()
  return (
    <Grupo titulo="Versión" pie="Las actualizaciones llegan solas al abrir la app con conexión.">
      <Fila texto="Novedades" valor={APP_VERSION} onClick={() => void verNovedades()} />
      {pendiente ? <Fila texto="Actualizar ahora" detalle="Hay una versión nueva" onClick={actualizar} /> : <Fila texto="Buscar actualización" onClick={() => void buscar()} />}
    </Grupo>
  )
}
