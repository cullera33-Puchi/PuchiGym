/**
 * Archivo de datos (JSON): exportar e importar todo, para la copia fuera del iPhone o pasar a otro.
 * Importar deja el dispositivo exactamente igual que el archivo. Si cambia el modelo, migrar() adapta los
 * archivos antiguos para que se sigan pudiendo importar.
 */
import { pesoCercano } from '../lib/pesas'
import { programa, programaDeNivel } from '../lib/programas'
import { VERSION_ESQUEMA, type BaseDatos, type Material, type Perfil } from '../lib/tipos'
import { APP_VERSION } from '../lib/version'
import { limpiarMusica } from '../lib/musica'
import { datosIniciales } from './operaciones'
import { validarFotos, type Foto } from '../lib/fotos'

export const FORMATO_ARCHIVO = 1

/** Minutos de actividad a la semana por defecto: los 150 que recomienda la OMS */
export const MINUTOS_SEMANA = 150

export interface ArchivoPuchiGym {
  app: 'PuchiGym'
  formato: number
  esquema: number
  version_app: string
  exportado: string
  datos: BaseDatos
  /** Fotos de progreso (v0.7.0): solo si se eligió «Incluir las fotos» al exportar */
  fotos?: Foto[]
}

export function crearArchivo(datos: BaseDatos, exportado = new Date().toISOString()): ArchivoPuchiGym {
  return { app: 'PuchiGym', formato: FORMATO_ARCHIVO, esquema: VERSION_ESQUEMA, version_app: APP_VERSION, exportado, datos }
}

export function serializar(datos: BaseDatos): string {
  return JSON.stringify(crearArchivo(datos), null, 1)
}

export class ErrorArchivo extends Error {}

export function leerArchivo(texto: string): ArchivoPuchiGym {
  let json: unknown
  try {
    json = JSON.parse(texto)
  } catch {
    throw new ErrorArchivo('El archivo no es un JSON válido')
  }
  return validarArchivo(json)
}

export function validarArchivo(json: unknown): ArchivoPuchiGym {
  const a = json as Partial<ArchivoPuchiGym> | null
  if (!a || typeof a !== 'object' || a.app !== 'PuchiGym') throw new ErrorArchivo('No es un archivo de PuchiGym')
  if (typeof a.esquema !== 'number' || a.esquema > VERSION_ESQUEMA) throw new ErrorArchivo('El archivo es de una versión más nueva de la app: actualízala antes de importarlo')
  if (!a.datos || typeof a.datos !== 'object') throw new ErrorArchivo('El archivo no tiene datos')
  const datos = migrar(a.datos)
  const archivo: ArchivoPuchiGym = { app: 'PuchiGym', formato: a.formato ?? FORMATO_ARCHIVO, esquema: VERSION_ESQUEMA, version_app: a.version_app ?? '?', exportado: a.exportado ?? '', datos }
  if (a.fotos === undefined) return archivo
  const fotos = validarFotos(a.fotos)
  if (!fotos) throw new ErrorArchivo('Las fotos del archivo no se pueden leer')
  return { ...archivo, fotos }
}

/** Adapta datos de cualquier esquema anterior al actual y rellena lo que falte */
export function migrar(d: Partial<BaseDatos>): BaseDatos {
  const base = datosIniciales()
  // Perfil de cualquier esquema: el 1 y el 2 tenían `con_pesa` en lugar de `material`
  const leido = (d.perfil ?? null) as (Perfil & { con_pesa?: boolean }) | null
  let perfil: Perfil | null = null
  if (leido) {
    // Esquema 2: descansos, molestias y progresión por ejercicio. Esquema 3: material (antes, con o sin pesa),
    // mancuerna, kilos por ejercicio, mezcla con calistenia, minutos a la semana y música
    const { con_pesa: conPesa, ...resto } = leido
    const material: Material = resto.material ?? (conPesa === false ? 'cuerpo' : 'pesa')
    const mancuerna = Array.isArray(resto.mancuerna) ? resto.mancuerna.filter((k) => typeof k === 'number' && k > 0).sort((a, b) => a - b) : []
    const kg = Object.fromEntries(Object.entries(resto.kg_mancuerna ?? {}).filter(([, k]) => typeof k === 'number' && mancuerna.length).map(([ej, k]) => [ej, pesoCercano(k, mancuerna)]))
    perfil = resto as Perfil
    // Un programa que ya no existe, o de otro material, pasa al de su nivel
    const prog = programa(perfil.programa_id)
    if (!prog || prog.material !== material) perfil = { ...perfil, programa_id: programaDeNivel(perfil.nivel, material).id }
    perfil = {
      ...perfil,
      material,
      mancuerna,
      kg_mancuerna: kg,
      mezclar_mancuerna: resto.mezclar_mancuerna ?? false,
      minutos_semana: resto.minutos_semana ?? MINUTOS_SEMANA,
      musica: limpiarMusica(resto.musica),
      // Esquema 4: semanas de descarga y FTP de la bici
      descargas: Array.isArray(resto.descargas) ? resto.descargas.filter((l) => typeof l === 'string').sort() : [],
      ftp: typeof resto.ftp === 'number' && resto.ftp > 0 ? resto.ftp : null,
      variantes: perfil.variantes ?? {},
      descansos: perfil.descansos ?? {},
      molestias: Array.isArray(perfil.molestias) ? perfil.molestias : [],
      progresion: perfil.progresion ?? {},
      sonido: perfil.sonido ?? true,
      voz: perfil.voz ?? true,
    }
  }
  return {
    esquema: VERSION_ESQUEMA,
    perfil,
    sesiones: Array.isArray(d.sesiones) ? d.sesiones : base.sesiones,
    pesadas: Array.isArray(d.pesadas) ? d.pesadas : base.pesadas,
    cambios_plan: Array.isArray(d.cambios_plan) ? d.cambios_plan : base.cambios_plan,
  }
}

export function resumenArchivo(a: ArchivoPuchiGym): { sesiones: number; pesadas: number } {
  return { sesiones: a.datos.sesiones.length, pesadas: a.datos.pesadas.length }
}
