/**
 * Datos de prueba: sesiones y pesadas inventadas de las tres semanas anteriores y de esta, para ver la app
 * con contenido. Van marcados con «prueba» y se borran de una vez sin tocar lo real.
 */
import { nuevoId } from '../datos/operaciones'
import { siguienteBici, duracionBici, vatiosMediosObjetivo } from './bici'
import { kcalBici, kcalPesas } from './calorias'
import { lunesDe, sumarDias } from './fechas'
import { materialDe } from './plan'
import { crearPasos, segundosPaso, tipoTiempo } from './pasos'
import { PRUEBAS, programa, programaDeNivel, sesionPara, type Plantilla } from './programas'
import type { BaseDatos, Pesada, Perfil, SerieHecha, Sesion, TiemposSesion } from './tipos'

/** Generador pseudoaleatorio con semilla: los datos de prueba salen siempre iguales */
function aleatorio(semilla: number) {
  let s = semilla
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

function sesionPesas(p: Plantilla, perfil: Perfil, fecha: string, programaId: string | null, peso: number, azar: () => number): Sesion {
  // Con la fecha de la sesión: una molestia ya pasada no cambia los ejercicios (sin fecha, todas seguían activas)
  const pasos = crearPasos(sesionPara(p, perfil), perfil, fecha)
  const tiempos: TiemposSesion = { fuerza: 0, circuito: 0, suave: 0 }
  const series: SerieHecha[] = []
  for (const paso of pasos) {
    tiempos[tipoTiempo(paso.bloqueTipo)] += segundosPaso(paso)
    if (paso.tipo !== 'trabajo' || !paso.registrar) continue
    const maximo = paso.modo === 'maximo' ? 6 + Math.floor(azar() * 10) : null
    series.push({
      ejercicio: paso.ejercicio,
      variante: paso.variante,
      kg: paso.kg,
      reps: paso.modo === 'segundos' || paso.modo === 'cronometro' ? null : (maximo ?? paso.objetivo),
      segundos: paso.modo === 'segundos' ? paso.objetivo : paso.modo === 'cronometro' ? 20 + Math.floor(azar() * 40) : null,
      objetivo: paso.objetivo,
    })
  }
  const inicio = `${fecha}T18:${String(Math.floor(azar() * 50)).padStart(2, '0')}:00.000Z`
  return {
    id: nuevoId(),
    fecha,
    inicio,
    duracion_s: Math.round(tiempos.fuerza + tiempos.circuito + tiempos.suave),
    tipo: 'pesas',
    programa_id: programaId,
    plantilla: p.id,
    titulo: p.titulo,
    series,
    tiempos,
    bici: null,
    kcal: kcalPesas(tiempos, peso),
    esfuerzo: (['facil', 'bien', 'bien', 'duro'] as const)[Math.floor(azar() * 4)],
    incompleta: false,
    prueba: true,
  }
}

export function crearDatosPrueba(db: BaseDatos, hoy: string): BaseDatos {
  const perfil = db.perfil
  if (!perfil) return db
  const azar = aleatorio(42)
  const lunes = lunesDe(hoy)
  const inicio = sumarDias(lunes, -21)
  const sesiones: Sesion[] = []
  const pesadas: Pesada[] = []
  // Los días con pesada real no llevan una inventada: así borrar los datos de prueba no toca lo real (v0.5.1)
  const conPesada = new Set(db.pesadas.map((p) => p.fecha))
  const prueba = PRUEBAS[materialDe(perfil)]
  const prog = programa(perfil.programa_id) ?? programaDeNivel(perfil.nivel, materialDe(perfil))
  // Peso de partida inventado: 86 kg bajando unos 0,4 kg por semana con ruido de agua
  let base = 86
  let enPrograma = 0
  for (let d = 0; d < 28; d++) {
    const fecha = sumarDias(inicio, d)
    if (fecha > hoy) break
    base -= 0.4 / 7
    if ((d % 2 === 0 || azar() < 0.3) && !conPesada.has(fecha)) {
      // Medidas cada dos semanas (v0.7.0), bajando poco a poco como el peso
      const medidas = d % 14 === 0 ? { cintura: Math.round(base + 8 - d / 14), cadera: Math.round(base + 16 - d / 20), pecho: Math.round(base + 18 - d / 28) } : { cintura: null }
      pesadas.push({ id: nuevoId(), fecha, kg: Math.round((base + (azar() - 0.5) * 1.4) * 10) / 10, ...medidas, prueba: true })
    }
    const dia = d % 7
    if (fecha >= hoy) continue
    if ([0, 2, 4].includes(dia)) {
      const plantilla = d === 0 ? prueba : prog.sesiones[enPrograma++ % prog.sesiones.length]
      sesiones.push(sesionPesas(plantilla, perfil, fecha, plantilla === prueba ? null : prog.id, base, azar))
    }
    // Lo habitual, bici los martes y sábados; el segundo viernes, pesa y bici el mismo día
    if ([1, 5].includes(dia) || d === 11) {
      const guiada = siguienteBici(perfil.nivel, [...db.sesiones, ...sesiones])
      const segundos = duracionBici(guiada)
      const vatios = vatiosMediosObjetivo(guiada.fases, perfil.vatios_comodos) + Math.round((azar() - 0.5) * 10)
      sesiones.push({
        id: nuevoId(),
        fecha,
        inicio: `${fecha}T19:10:00.000Z`,
        duracion_s: segundos,
        tipo: 'bici',
        programa_id: null,
        plantilla: guiada.id,
        titulo: guiada.nombre,
        series: [],
        tiempos: null,
        bici: { minutos: Math.round(segundos / 60), vatios_medios: vatios, guiada: guiada.id, kcal_bici: null },
        kcal: kcalBici(vatios, segundos),
        esfuerzo: 'bien',
        incompleta: false,
        prueba: true,
      })
    }
  }
  return { ...db, sesiones: [...db.sesiones, ...sesiones].sort((a, b) => a.inicio.localeCompare(b.inicio)), pesadas: [...db.pesadas, ...pesadas].sort((a, b) => a.fecha.localeCompare(b.fecha)) }
}
