/** Perfil de ejemplo para las pruebas (no lo usa la app) */
import { AYUNO_INICIAL } from './ayuno'
import type { BaseDatos, Perfil, Sesion } from './tipos'
import { VERSION_ESQUEMA } from './tipos'

export function perfilPrueba(cambios: Partial<Perfil> = {}): Perfil {
  return {
    nivel: 'principiante',
    material: 'pesa',
    pesas: [16],
    mancuerna: [],
    kg_mancuerna: {},
    mezclar_mancuerna: false,
    minutos_semana: 150,
    musica: { fuerza: null, bici: null, movilidad: null },
    descargas: [],
    ftp: null,
    sesiones_pesas: 3,
    sesiones_bici: 2,
    dias_pesas: [0, 2, 4],
    dias_bici: [1, 5],
    programa_id: 'primeras-4-semanas',
    programa_desde: '2026-01-01T00:00:00.000Z',
    vatios_comodos: 80,
    objetivo_kg: null,
    objetivo_fecha: null,
    variantes: {},
    descansos: {},
    molestias: [],
    progresion: {},
    sonido: true,
    voz: true,
    creado: '2026-01-01T00:00:00.000Z',
    ...cambios,
  }
}

let n = 0
/** Una prueba de nivel de ejemplo lleva algo medido, como una de verdad (una vacía no cuenta como hecha) */
const SERIE_PRUEBA = { ejercicio: 'flexiones', variante: null, kg: null, reps: 5, segundos: null, objetivo: 0 }

export function sesionPrueba(fecha: string, tipo: 'pesas' | 'bici', cambios: Partial<Sesion> = {}): Sesion {
  n++
  const esPruebaNivel = cambios.plantilla === 'prueba' || cambios.plantilla === 'prueba-cuerpo' || cambios.plantilla === 'prueba-mancuerna'
  return {
    id: `s${n}`,
    fecha,
    inicio: `${fecha}T18:00:00.000Z`,
    duracion_s: 1800,
    tipo,
    programa_id: null,
    plantilla: tipo === 'bici' ? 'bici-continua-20' : 'expres-10',
    titulo: 'Sesión',
    series: esPruebaNivel ? [SERIE_PRUEBA] : [],
    tiempos: null,
    bici: null,
    kcal: 200,
    esfuerzo: null,
    incompleta: false,
    ...cambios,
  }
}

export function basePrueba(cambios: Partial<BaseDatos> = {}): BaseDatos {
  return { esquema: VERSION_ESQUEMA, perfil: perfilPrueba(), sesiones: [], pesadas: [], cambios_plan: [], comida: null, productos: [], apuntes: [], habituales: [], ayuno: AYUNO_INICIAL, marcas_ayuno: [], ...cambios }
}
