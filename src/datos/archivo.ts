/**
 * Archivo de datos (JSON): exportar e importar todo, para la copia fuera del iPhone o pasar a otro.
 * Importar deja el dispositivo exactamente igual que el archivo. Si cambia el modelo, migrar() adapta los
 * archivos antiguos para que se sigan pudiendo importar.
 */
import { programa, programaDeNivel } from '../lib/programas'
import { VERSION_ESQUEMA, type BaseDatos, type Perfil } from '../lib/tipos'
import { APP_VERSION } from '../lib/version'
import { datosIniciales } from './operaciones'

export const FORMATO_ARCHIVO = 1

export interface ArchivoPuchiGym {
  app: 'PuchiGym'
  formato: number
  esquema: number
  version_app: string
  exportado: string
  datos: BaseDatos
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
  return { app: 'PuchiGym', formato: a.formato ?? FORMATO_ARCHIVO, esquema: VERSION_ESQUEMA, version_app: a.version_app ?? '?', exportado: a.exportado ?? '', datos }
}

/** Adapta datos de cualquier esquema anterior al actual y rellena lo que falte */
export function migrar(d: Partial<BaseDatos>): BaseDatos {
  const base = datosIniciales()
  let perfil = (d.perfil ?? null) as Perfil | null
  if (perfil) {
    // Un programa que ya no existe pasa al de su nivel
    // Esquema 2: material, descansos, molestias y progresión por ejercicio
    const conPesa = perfil.con_pesa ?? true
    if (!programa(perfil.programa_id)) perfil = { ...perfil, programa_id: programaDeNivel(perfil.nivel, conPesa ? 'pesa' : 'cuerpo').id }
    perfil = {
      ...perfil,
      con_pesa: conPesa,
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
