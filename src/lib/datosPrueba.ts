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
import { apunteDe } from './nutricion'
import type { Apunte, BaseDatos, Momento, Pesada, Perfil, SerieHecha, Sesion, TiemposSesion } from './tipos'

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
  return {
    ...db,
    sesiones: [...db.sesiones, ...sesiones].sort((a, b) => a.inicio.localeCompare(b.inicio)),
    pesadas: [...db.pesadas, ...pesadas].sort((a, b) => a.fecha.localeCompare(b.fecha)),
    apuntes: [...db.apuntes, ...comidaPrueba(db, hoy, azar)],
  }
}

/**
 * Comidas de los 21 días anteriores (7 en la v0.8.0; 21 desde la v0.9.0, para ver las semanas de Progreso, la
 * proyección con lo que se come y la propuesta de ajustar el objetivo), con la cena hacia las 20:30 y la primera
 * comida hacia las 10:45: ayunos de unas 14 horas
 */
const COMIDAS: Record<string, [string, number][][]> = {
  desayuno: [
    [['fresco-cafe-con-leche', 200], ['fresco-pan-integral', 60], ['fresco-aceite-oliva', 10], ['fresco-tomate', 60]],
    [['fresco-cafe-con-leche', 200], ['fresco-yogur-natural', 125], ['fresco-avena', 40], ['fresco-platano', 120]],
  ],
  comida: [
    [['fresco-lentejas', 250], ['fresco-pan', 40], ['fresco-manzana', 180]],
    [['fresco-pasta-cocida', 220], ['fresco-atun-natural', 56], ['fresco-tomate', 100], ['fresco-naranja', 150]],
    [['fresco-pechuga-pollo', 150], ['fresco-patata', 200], ['fresco-lechuga', 80], ['fresco-aceite-oliva', 10]],
  ],
  tentempie: [[['fresco-mandarina', 140]], [['fresco-almendras', 30]]],
  merienda: [[['fresco-yogur-griego', 125], ['fresco-nueces', 20]], [['fresco-skyr', 150], ['fresco-fresas', 150]]],
  cena: [
    [['fresco-merluza', 180], ['fresco-judias-verdes', 200], ['fresco-aceite-oliva', 10]],
    [['fresco-huevo', 110], ['fresco-calabacin', 200], ['fresco-pan-integral', 40]],
    [['fresco-salmon', 150], ['fresco-arroz-cocido', 150], ['fresco-brocoli', 200]],
  ],
}

function comidaPrueba(db: BaseDatos, hoy: string, azar: () => number): Apunte[] {
  if (!db.comida) return []
  const porId = new Map(db.productos.map((p) => [p.id, p]))
  const conReal = new Set(db.apuntes.filter((a) => !a.prueba).map((a) => a.fecha))
  const hora = (h: number, min: number) => `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`
  const lista: Apunte[] = []
  for (let d = 21; d >= 1; d--) {
    const fecha = sumarDias(hoy, -d)
    if (conReal.has(fecha)) continue
    const horas: Record<Momento, string> = {
      desayuno: hora(10, 15 + Math.floor(azar() * 40)),
      tentempie: hora(12, Math.floor(azar() * 20)),
      comida: hora(14, Math.floor(azar() * 50)),
      merienda: hora(17, 30),
      cena: hora(20, Math.floor(azar() * 50)),
      otros: '12:00',
    }
    for (const momento of ['desayuno', 'tentempie', 'comida', 'merienda', 'cena'] as const) {
      if (momento === 'merienda' && d % 3 === 0) continue
      if (momento === 'tentempie' && d % 2 === 1) continue
      const opciones = COMIDAS[momento]
      for (const [id, cantidad] of opciones[d % opciones.length]) {
        const p = porId.get(id)
        if (p) lista.push(apunteDe(p, cantidad, { id: nuevoId(), fecha, hora: horas[momento], momento, prueba: true }))
      }
    }
  }
  return lista
}
