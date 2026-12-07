import { BatteryLow, Bike, Check, CloudUpload, Moon, PenLine, Play, Scale, Settings, Timer, TrendingUp, Tv, Utensils } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Barra, Dato, Encabezado } from '../componentes/comunes'
import { HojaPeso } from '../componentes/HojaPeso'
import { iconoFuerza } from '../componentes/iconos'
import { nombreNivel, useSubirNivel } from '../componentes/Nivel'
import { Hoja, useInterfaz } from '../componentes/Interfaz'
import { useAhora } from '../componentes/useAhora'
import { useHoy } from '../componentes/useHoy'
import { cuandoEsteEnDisco } from '../datos/almacen'
import { AVISO_SIN_DISCO, intentarDeshacible, intentarGuardar, useDatos } from '../datos/ProveedorDatos'
import { empezarDescarga, fijarDiaPlan, hayDatosPrueba, quitarDescarga, terminarSesion } from '../datos/operaciones'
import { Figura } from '../figuras/Figura'
import { BICI_LIBRE, BICI_SERIES, siguienteBici, duracionBici, vatiosMediosObjetivo } from '../lib/bici'
import { avisoExportarPospuesto, exportarArchivo, posponerAvisoExportar, suscribirCopias, tocaAvisoExportar, ultimaExportacion } from '../lib/copias'
import { aplazarDescarga, descargaAplazada, enDescarga, estadoDescarga } from '../lib/descarga'
import { ejercicio } from '../lib/ejercicios'
import { borrarBorrador, borrarBorradorSiEs, idSesionDe, leerBorrador, sesionDeBorrador, seriesDe } from '../lib/enCurso'
import { fechaLarga, INICIALES, NOMBRES_DIA, sumarDias } from '../lib/fechas'
import { formatearCambioKg, formatearDuracion, formatearKg, formatearNumero, plural } from '../lib/formato'
import { crearPasos, estimarMinutos } from '../lib/pasos'
import { descartarSubida, evaluarMarcas, subidaDescartada, ultimaPrueba } from '../lib/nivel'
import { mediaMovil, tendencia, ultimoPeso } from '../lib/peso'
import { hitoReciente, hitosPeso } from '../lib/hitos'
import { cuentaEnPlan, diaDe, materialDe, nombreFuerza, PLANTILLA_MOVILIDAD, planSemana, siguientePesas, type DiaPlan } from '../lib/plan'
import { ejerciciosDe, esPrueba, materialDePlantilla, MINUTOS_PARA_CORTA, programaDeNivel, PRUEBAS, sesionPara, sueltasDe, type Plantilla } from '../lib/programas'
import { registrar } from '../lib/registro'
import { diaDe as diaDeMs, estadoAyuno, horaDe, textoDuracion } from '../lib/ayuno'
import { objetivoComida, totalesDia } from '../lib/nutricion'
import { fraseSemana, racha, resumenSemana } from '../lib/semana'
import { prepararAudio } from '../lib/sonido'
import type { BaseDatos, Material, Perfil, TipoDia } from '../lib/tipos'

export function Hoy() {
  const db = useDatos()
  const perfil = db.perfil as Perfil
  const hoy = useHoy()
  const navegar = useNavigate()
  const { avisar } = useInterfaz()
  const [diaElegido, setDiaElegido] = useState<DiaPlan | null>(null)
  const [otro, setOtro] = useState(false)
  const [otraBici, setOtraBici] = useState(false)
  const [peso, setPeso] = useState(false)

  const plan = useMemo(() => planSemana(perfil, db.sesiones, db.cambios_plan, hoy), [perfil, db.sesiones, db.cambios_plan, hoy])
  const deHoy = plan.dias.find((d) => d.fecha === hoy) as DiaPlan
  const siguiente = siguientePesas(perfil, db.sesiones)
  const bici = siguienteBici(perfil.nivel, db.sesiones, hoy)
  const semana = useMemo(() => resumenSemana(db, plan.lunes), [db, plan.lunes])
  const anterior = useMemo(() => resumenSemana(db, sumarDias(plan.lunes, -7)), [db, plan.lunes])
  const nRacha = useMemo(() => racha(db, hoy), [db, hoy])
  const nf = nombreFuerza(perfil)
  const laFuerza = nf === 'pesa' ? 'la pesa' : 'la fuerza'
  const movilidadHoy = db.sesiones.some((s) => s.fecha === hoy && !cuentaEnPlan(s))

  const cambiarDia = async (fecha: string, tipo: TipoDia | null) => {
    const { error, deshacer } = await intentarDeshacible((d) => fijarDiaPlan(d, fecha, tipo, hoy), 'Plan de un día cambiado')
    if (error) return avisar(error)
    setDiaElegido(null)
    avisar(tipo === 'descanso' && fecha === hoy ? 'Hoy descansas. El resto de la semana se ha recolocado' : 'Semana recolocada', { texto: 'Deshacer', fn: () => void deshacer() })
  }

  const empezarPesas = (p: Plantilla, corta = false) => navegar(`/entreno/${p.id}${corta ? '?corta=1' : ''}`)

  return (
    <>
      <Encabezado
        titulo="Hoy"
        subtitulo={fechaLarga(hoy)}
        accion={
          <button aria-label="Ajustes" className="boton-icono size-11" onClick={() => navegar('/ajustes', { state: { atras: 'Hoy' } })}>
            <Settings className="size-6" />
          </button>
        }
      />
      {hayDatosPrueba(db) && <p className="mb-3 rounded-xl bg-amber-100 px-3 py-2 text-[13px] text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">Hay datos de prueba. Se borran en Ajustes, Pruebas.</p>}
      <AvisoEnCurso />
      <AvisoExportar db={db} hoy={hoy} />
      <AvisoSubida db={db} perfil={perfil} />
      <AvisoDescarga db={db} perfil={perfil} hoy={hoy} />

      {/* Lo que toca hoy */}
      <section className="tarjeta mb-4 space-y-4">
        {deHoy.estado === 'hecho' ? (
          <Hecho db={db} dia={deHoy} onOtro={() => setOtro(true)} />
        ) : deHoy.falta.length === 0 ? (
          <div className="space-y-3">
            <Etiqueta icono={<Moon className="size-4" />}>Descanso</Etiqueta>
            <h2 className="text-[22px] font-bold">Hoy descansas</h2>
            {movilidadHoy ? (
              <p className="flex items-center gap-1.5 text-[15px] text-zinc-600 dark:text-zinc-400">
                <Check className="size-4 shrink-0 text-marca-600 dark:text-marca-500" strokeWidth={3} />
                Movilidad hecha. Descansar también es parte del plan.
              </p>
            ) : (
              <>
                <p className="text-[15px] text-zinc-600 dark:text-zinc-400">Descansar también es parte del plan. Si te apetece moverte, 10 minutos de movilidad sueltan el cuerpo sin cansarlo y suman a tus minutos de la semana.</p>
                <BotonEmpezar onClick={() => navegar(`/entreno/${PLANTILLA_MOVILIDAD}`)}>Movilidad, 10 minutos</BotonEmpezar>
              </>
            )}
            <button className="boton-secundario h-11 w-full rounded-xl" onClick={() => setOtro(true)}>
              Entrenar igualmente
            </button>
          </div>
        ) : (
          <>
            {deHoy.hechas.length > 0 ? (
              <p className="flex items-center gap-1.5 text-[15px] text-zinc-600 dark:text-zinc-400">
                <Check className="size-4 shrink-0 text-marca-600 dark:text-marca-500" strokeWidth={3} />
                Ya has hecho {deHoy.hechas.map((x) => x.titulo).join(' y ')}. Te falta {deHoy.falta[0] === 'bici' ? 'la bici' : laFuerza}.
              </p>
            ) : (
              deHoy.falta.length > 1 && (
                <p className="text-[15px] font-medium">
                  Hoy toca {nf} y bici. Primero {laFuerza} y después la bici.
                </p>
              )
            )}
            {deHoy.falta.map((a, i) => (
              <div key={a} className={i ? 'border-t border-zinc-200 pt-4 dark:border-zinc-800' : ''}>
                {a === 'pesas' ? (
                  siguiente.tipo === 'fin' ? (
                    <div className="space-y-3">
                      <Etiqueta>Programa terminado</Etiqueta>
                      <h2 className="text-[22px] font-bold">Has completado {siguiente.progreso.programa.nombre}</h2>
                      <p className="text-[15px] text-zinc-600 dark:text-zinc-400">Haz la prueba de nivel para ver lo que has mejorado y si ya toca subir de nivel.</p>
                      <BotonEmpezar onClick={() => empezarPesas(PRUEBAS[materialDe(perfil)])}>Prueba de nivel</BotonEmpezar>
                      <button className="boton-secundario h-11 w-full rounded-xl" onClick={() => navegar('/entrenar/programas')}>
                        Elegir programa
                      </button>
                    </div>
                  ) : (
                    <SesionPesas
                      plantilla={siguiente.plantilla}
                      perfil={perfil}
                      hoy={hoy}
                      nota={siguiente.tipo === 'prueba' ? 'Primera sesión: prueba para ajustar tu punto de partida' : `Sesión ${siguiente.progreso.hechas + 1} de ${siguiente.progreso.total} de ${siguiente.progreso.programa.nombre}`}
                      onEmpezar={(corta) => empezarPesas(siguiente.plantilla, corta)}
                    />
                  )
                ) : (
                  <div className="space-y-3">
                    <Etiqueta icono={<Bike className="size-4" />}>Bici estática</Etiqueta>
                    <h2 className="text-[22px] font-bold">{bici.nombre}</h2>
                    <p className="text-[15px] text-zinc-600 dark:text-zinc-400">{bici.descripcion}</p>
                    <p className="text-[15px]">
                      Media prevista de <span className="cifras font-semibold">{vatiosMediosObjetivo(bici.fases, perfil.vatios_comodos)} W</span> en {formatearDuracion(duracionBici(bici))}
                    </p>
                    <BotonEmpezar onClick={() => navegar(`/bici/${bici.id}`)}>{deHoy.falta.length > 1 ? 'Empezar la bici' : 'Empezar'}</BotonEmpezar>
                    <button className="boton-texto w-full py-1" onClick={() => setOtraBici(true)}>
                      Para ver una serie, libre o apuntarla
                    </button>
                  </div>
                )}
              </div>
            ))}
          </>
        )}
        {deHoy.estado === 'hoy' && deHoy.falta.length > 0 && (
          <div className="flex justify-between border-t border-zinc-200 pt-3 dark:border-zinc-800">
            <button className="boton-texto py-1" onClick={() => void cambiarDia(hoy, 'descanso')}>
              Hoy no puedo
            </button>
            <button className="boton-texto py-1" onClick={() => setOtro(true)}>
              Hacer otra cosa
            </button>
          </div>
        )}
      </section>

      {/* La semana */}
      <section className="mb-4">
        <div className="mb-1.5 flex items-baseline justify-between px-4">
          <h2 className="text-[13px] font-medium text-zinc-500 uppercase">Tu semana</h2>
          {nRacha > 0 && <span className="text-[13px] font-medium text-marca-700 dark:text-marca-500">{plural(nRacha, 'semana cumplida', 'semanas cumplidas')} seguidas</span>}
        </div>
        <div className="tarjeta space-y-4">
          <div className="flex justify-between">
            {plan.dias.map((d) => (
              <BotonDia key={d.fecha} d={d} hoy={hoy} nf={nf} material={perfil.material} onClick={() => (d.fecha >= hoy && d.estado !== 'hecho' ? setDiaElegido(d) : undefined)} />
            ))}
          </div>
          {plan.juntadas.length > 0 && (
            <p className="text-[13px] text-zinc-500">
              Como no quedan días libres, {unir(plan.juntadas.map((f) => (f === hoy ? 'hoy' : `el ${NOMBRES_DIA[diaDe(f, plan.lunes)]}`)))} {plan.juntadas.length === 1 ? 'toca' : 'tocan'} {nf} y bici: la bici va detrás de {laFuerza}.
            </p>
          )}
          {(plan.noCaben.pesas > 0 || plan.noCaben.bici > 0) && (
            <p className="text-[13px] text-zinc-500">
              Esta semana ya no {plan.noCaben.pesas + plan.noCaben.bici === 1 ? 'cabe' : 'caben'} {[plan.noCaben.pesas ? plural(plan.noCaben.pesas, `sesión de ${nf}`, `sesiones de ${nf}`) : '', plan.noCaben.bici ? plural(plan.noCaben.bici, 'sesión de bici', 'sesiones de bici') : ''].filter(Boolean).join(' y ')}. No pasa nada: el programa sigue donde lo dejaste.
            </p>
          )}
          <div className={`grid ${perfil.material !== 'cuerpo' || semana.kgMovidos > 0 ? 'grid-cols-4' : 'grid-cols-3'} gap-2 border-t border-zinc-200 pt-3 dark:border-zinc-800`}>
            <Dato valor={`${semana.pesas + semana.bici}/${semana.objetivoPesas + semana.objetivoBici}`} etiqueta="sesiones" />
            <Dato valor={formatearNumero(semana.minutos)} etiqueta="minutos" />
            <Dato valor={formatearNumero(semana.kcal)} etiqueta="kcal" />
            {(perfil.material !== 'cuerpo' || semana.kgMovidos > 0) && <Dato valor={formatearNumero(semana.kgMovidos)} etiqueta="kg movidos" />}
          </div>
          <div className="space-y-2">
            <BarraObjetivo etiqueta="Sesiones" valor={semana.pesas + semana.bici} objetivo={semana.objetivoPesas + semana.objetivoBici} />
            <BarraObjetivo etiqueta="Minutos de actividad" valor={semana.minutos} objetivo={semana.objetivoMinutos} />
          </div>
          <p className="text-[13px] text-zinc-500">Toca un día para cambiarlo. Si uno se queda sin hacer, el resto de la semana se recoloca sola.</p>
        </div>
      </section>

      {anterior.sesiones.length > 0 && hoy <= sumarDias(plan.lunes, 2) && (
        <section className="tarjeta mb-4">
          <p className="text-[13px] font-medium text-zinc-500 uppercase">La semana pasada</p>
          <p className="mt-1 text-[17px]">{fraseSemana(anterior)}.</p>
        </section>
      )}

      <TarjetaPeso db={db} hoy={hoy} onApuntar={() => setPeso(true)} onVer={() => navegar('/peso')} />
      <TarjetaComida db={db} hoy={hoy} onVer={() => navegar('/comida')} />
      <TarjetaAyuno db={db} onVer={() => navegar('/comida?vista=ayuno')} />

      <HojaDia d={diaElegido} hoy={hoy} nf={nf} onCerrar={() => setDiaElegido(null)} onCambiar={(t) => diaElegido && void cambiarDia(diaElegido.fecha, t)} />
      <HojaOtro
        abierta={otro}
        onCerrar={() => setOtro(false)}
        pesas={siguiente.tipo === 'fin' ? null : siguiente.plantilla}
        sueltas={sueltasDe(materialDe(perfil))}
        biciNombre={bici.nombre}
        biciId={bici.id}
        onElegir={(ruta) => {
          setOtro(false)
          navegar(ruta)
        }}
      />
      <HojaOtraBici
        abierta={otraBici}
        onCerrar={() => setOtraBici(false)}
        onElegir={(ruta) => {
          setOtraBici(false)
          navegar(ruta)
        }}
      />
      <HojaPeso abierta={peso} onCerrar={() => setPeso(false)} />
    </>
  )
}

/** «el martes», «el martes y el jueves», «hoy, el jueves y el sábado» */
function unir(l: string[]): string {
  return l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}` : (l[0] ?? '')
}

function Etiqueta({ children, icono }: { children: ReactNode; icono?: ReactNode }) {
  return (
    <p className="flex items-center gap-1.5 text-[13px] font-semibold text-marca-700 uppercase dark:text-marca-500">
      {icono}
      {children}
    </p>
  )
}

function BotonEmpezar({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button className="boton-primario boton-grande h-14 w-full rounded-2xl text-[19px] font-semibold" onClick={onClick}>
      <Play className="size-5 fill-current" />
      {children}
    </button>
  )
}

function SesionPesas({ plantilla: base, perfil, hoy, nota, onEmpezar }: { plantilla: Plantilla; perfil: Perfil; hoy: string; nota: string; onEmpezar: (corta: boolean) => void }) {
  // Con la mancuerna en la calistenia, la sesión lleva su bloque (v0.6.0)
  const plantilla = sesionPara(base, perfil)
  const minutos = estimarMinutos(crearPasos(plantilla, perfil, hoy))
  const ids = ejerciciosDe(plantilla)
  const IconoF = iconoFuerza(materialDePlantilla(plantilla))
  return (
    <div className="space-y-3">
      <Etiqueta icono={<IconoF className="size-4" strokeWidth={2.2} />}>{nota}</Etiqueta>
      <div>
        <h2 className="text-[22px] font-bold">
          {plantilla.titulo}: {plantilla.subtitulo.charAt(0).toLowerCase() + plantilla.subtitulo.slice(1)}
        </h2>
        <p className="text-[15px] text-zinc-500">Unos {minutos} minutos, con calentamiento y estiramientos</p>
      </div>
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {ids.map((id) => (
          <div key={id} className="w-[76px] shrink-0 text-center">
            <div className="rounded-xl bg-zinc-100 dark:bg-zinc-800">
              <Figura id={id} className="size-[76px]" />
            </div>
            <p className="mt-1 line-clamp-2 text-[11px] leading-tight text-zinc-600 dark:text-zinc-400">{ejercicio(id).nombre}</p>
          </div>
        ))}
      </div>
      <BotonEmpezar onClick={() => onEmpezar(false)}>Empezar</BotonEmpezar>
      {minutos >= MINUTOS_PARA_CORTA && !esPrueba(plantilla.id) && (
        <button className="boton-texto flex w-full items-center justify-center gap-1.5 py-1" onClick={() => onEmpezar(true)}>
          <Timer className="size-[18px]" /> Tengo 15 minutos
        </button>
      )}
    </div>
  )
}

function Hecho({ db, dia, onOtro }: { db: BaseDatos; dia: DiaPlan; onOtro: () => void }) {
  const kcal = dia.hechas.reduce((s, x) => s + x.kcal, 0)
  const segundos = dia.hechas.reduce((s, x) => s + x.duracion_s, 0)
  return (
    <div className="space-y-3">
      <Etiqueta icono={<Check className="size-4" strokeWidth={3} />}>Hecho</Etiqueta>
      <h2 className="text-[22px] font-bold">{dia.hechas.map((s) => s.titulo).join(' y ')}</h2>
      <div className="grid grid-cols-3 gap-2">
        <Dato valor={formatearDuracion(segundos)} etiqueta="tiempo" />
        <Dato valor={formatearNumero(kcal)} etiqueta="kcal" />
        <Dato valor={db.sesiones.length} etiqueta="sesiones en total" />
      </div>
      <button className="boton-texto py-1" onClick={onOtro}>
        Hacer algo más
      </button>
    </div>
  )
}

/** Barra de lo hecho frente al objetivo de la semana, con el texto encima */
function BarraObjetivo({ etiqueta, valor, objetivo }: { etiqueta: string; valor: number; objetivo: number }) {
  const hecho = objetivo > 0 && valor >= objetivo
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between text-[13px]">
        <span className="text-zinc-500">{etiqueta}</span>
        <span className={`cifras font-medium ${hecho ? 'text-marca-700 dark:text-marca-500' : 'text-zinc-600 dark:text-zinc-400'}`}>
          {formatearNumero(valor)} de {formatearNumero(objetivo)}
          {hecho && <Check className="ml-1 inline size-3.5 align-[-2px]" strokeWidth={3} />}
        </span>
      </div>
      <Barra valor={objetivo > 0 ? valor / objetivo : 0} />
    </div>
  )
}

function BotonDia({ d, hoy, nf, material, onClick }: { d: DiaPlan; hoy: string; nf: string; material: Material; onClick: () => void }) {
  const IconoF = iconoFuerza(material)
  const esHoy = d.fecha === hoy
  const nombre = { pesas: nf, bici: 'bici', doble: `${nf} y bici`, descanso: 'descanso' }[d.tipo]
  const estilo =
    d.estado === 'hecho'
      ? 'bg-marca-600 text-white dark:bg-marca-500'
      : d.estado === 'sin hacer'
        ? 'border-2 border-dashed border-zinc-300 text-zinc-400 dark:border-zinc-600'
        : d.tipo === 'descanso'
          ? 'bg-zinc-100 text-zinc-400 dark:bg-zinc-800 dark:text-zinc-500'
          : 'bg-marca-50 text-marca-700 dark:bg-marca-900/50 dark:text-marca-300'
  return (
    <button onClick={onClick} className="flex w-11 flex-col items-center gap-1" aria-label={`${NOMBRES_DIA[d.dia]}: ${d.estado === 'hecho' ? `hecho, ${nombre}` : nombre}${d.estado === 'sin hacer' ? ', sin hacer' : ''}`}>
      <span className={`text-[12px] font-semibold ${esHoy ? 'text-marca-700 dark:text-marca-500' : 'text-zinc-500'}`}>{INICIALES[d.dia]}</span>
      <span className={`grid size-10 place-items-center rounded-full ${estilo} ${esHoy ? 'ring-2 ring-marca-600 ring-offset-2 ring-offset-white dark:ring-marca-500 dark:ring-offset-zinc-900' : ''}`}>
        {d.estado === 'hecho' ? (
          <Check className="size-5" strokeWidth={3} />
        ) : d.tipo === 'doble' ? (
          <span className="flex items-center -space-x-0.5">
            <IconoF className="size-[15px]" strokeWidth={2.2} />
            <Bike className="size-[15px]" strokeWidth={2.2} />
          </span>
        ) : d.tipo === 'pesas' ? (
          <IconoF className="size-5" strokeWidth={2} />
        ) : d.tipo === 'bici' ? (
          <Bike className="size-5" strokeWidth={2} />
        ) : (
          <span className="size-1.5 rounded-full bg-current" />
        )}
      </span>
    </button>
  )
}

function HojaDia({ d, hoy, nf, onCerrar, onCambiar }: { d: DiaPlan | null; hoy: string; nf: string; onCerrar: () => void; onCambiar: (t: TipoDia | null) => void }) {
  const Nf = nf.charAt(0).toUpperCase() + nf.slice(1)
  const opciones: [TipoDia | null, string, string][] = [
    [null, 'Automático', 'Lo decide la app según tu semana'],
    ['pesas', Nf, `Fijar una sesión de ${nf} este día`],
    ['bici', 'Bici', 'Fijar una sesión de bici este día'],
    ['doble', `${Nf} y bici`, `Las dos el mismo día: primero la ${nf} y después la bici`],
    ['descanso', d?.fecha === hoy ? 'Hoy no puedo' : 'Descanso', 'Las sesiones pasan a otros días'],
  ]
  return (
    <Hoja abierta={!!d} titulo={d ? `${NOMBRES_DIA[d.dia].charAt(0).toUpperCase()}${NOMBRES_DIA[d.dia].slice(1)}` : ''} onCerrar={onCerrar}>
      <div className="lista divide-y divide-zinc-200/80 dark:divide-zinc-800">
        {opciones.map(([t, texto, nota]) => {
          const marcado = d ? (t === null ? !d.fijado : d.fijado && d.tipo === t) : false
          return (
            <button key={texto} className="fila" onClick={() => onCambiar(t)}>
              <span className="flex-1">
                <span className="block text-[17px]">{texto}</span>
                <span className="block text-[13px] text-zinc-500">{nota}</span>
              </span>
              {marcado && <Check className="size-5 text-marca-600 dark:text-marca-500" strokeWidth={2.5} />}
            </button>
          )
        })}
      </div>
      {d && !d.fijado && <p className="mt-3 text-[13px] text-zinc-500">Ahora mismo: {{ pesas: nf, bici: 'bici', doble: `${nf} y bici`, descanso: 'descanso' }[d.tipo]}.</p>}
    </Hoja>
  )
}

function HojaOtro({ abierta, onCerrar, pesas, sueltas, biciNombre, biciId, onElegir }: { abierta: boolean; onCerrar: () => void; pesas: Plantilla | null; sueltas: Plantilla[]; biciNombre: string; biciId: string; onElegir: (ruta: string) => void }) {
  const IconoF = iconoFuerza(pesas ? materialDePlantilla(pesas) : 'cuerpo')
  return (
    <Hoja abierta={abierta} titulo="¿Qué te apetece?" onCerrar={onCerrar}>
      <div className="lista divide-y divide-zinc-200/80 dark:divide-zinc-800">
        {pesas && (
          <button className="fila" onClick={() => onElegir(`/entreno/${pesas.id}`)}>
            <IconoF className="size-6 text-marca-600 dark:text-marca-500" />
            <span className="flex-1 text-[17px]">
              {pesas.titulo}: {pesas.subtitulo.toLowerCase()}
            </span>
          </button>
        )}
        <button className="fila" onClick={() => onElegir(`/bici/${biciId}`)}>
          <Bike className="size-6 text-[#2a78d6]" />
          <span className="flex-1 text-[17px]">Bici: {biciNombre.toLowerCase()}</span>
        </button>
        {sueltas.map((s) => (
          <button key={s.id} className="fila" onClick={() => onElegir(`/entreno/${s.id}`)}>
            <Play className="size-6 text-zinc-400" />
            <span className="flex-1">
              <span className="block text-[17px]">{s.titulo}</span>
              <span className="block text-[13px] text-zinc-500">{s.subtitulo}</span>
            </span>
          </button>
        ))}
      </div>
      <p className="mt-3 text-[13px] text-zinc-500">Lo que hagas cuenta para la semana y el resto se recoloca.</p>
    </Hoja>
  )
}

/** Otra bici en lugar de la guiada (v0.11.0): para ver una serie, libre con cronómetro o apuntar una ya hecha */
function HojaOtraBici({ abierta, onCerrar, onElegir }: { abierta: boolean; onCerrar: () => void; onElegir: (ruta: string) => void }) {
  return (
    <Hoja abierta={abierta} titulo="Otra bici" onCerrar={onCerrar}>
      <div className="lista divide-y divide-zinc-200/80 dark:divide-zinc-800">
        {BICI_SERIES.map((b) => (
          <button key={b.id} className="fila" onClick={() => onElegir(`/bici/${b.id}`)}>
            <Tv className="size-6 text-[#5856D6]" />
            <span className="flex-1">
              <span className="block text-[17px]">{b.nombre}</span>
              <span className="block text-[13px] text-zinc-500">Para ver una serie, sin voz</span>
            </span>
          </button>
        ))}
        <button className="fila" onClick={() => onElegir(`/bici/${BICI_LIBRE.id}`)}>
          <Timer className="size-6 text-[#5856D6]" />
          <span className="flex-1">
            <span className="block text-[17px]">{BICI_LIBRE.nombre}</span>
            <span className="block text-[13px] text-zinc-500">A tu ritmo; al terminar apuntas los vatios</span>
          </span>
        </button>
        <button className="fila" onClick={() => onElegir('/bici-apuntar')}>
          <PenLine className="size-6 text-zinc-400" />
          <span className="flex-1 text-[17px]">Apuntar una que ya has hecho</span>
        </button>
      </div>
      <p className="mt-3 text-[13px] text-zinc-500">Cuenta como la bici de hoy.</p>
    </Hoja>
  )
}

function TarjetaPeso({ db, hoy, onApuntar, onVer }: { db: BaseDatos; hoy: string; onApuntar: () => void; onVer: () => void }) {
  // Solo cambia con las pesadas, el objetivo o el día (v0.7.1: antes, en cada render de Hoy)
  const objetivo = db.perfil?.objetivo_kg ?? null
  const { ultimo, t, media, hito } = useMemo(() => {
    const serie = mediaMovil(db.pesadas)
    return {
      ultimo: ultimoPeso(db.pesadas),
      t: tendencia(db.pesadas, hoy),
      media: serie.length ? serie[serie.length - 1].media : null,
      hito: hitoReciente(hitosPeso(db.pesadas, objetivo, hoy), hoy),
    }
  }, [db.pesadas, objetivo, hoy])
  return (
    <section className="tarjeta mb-4 flex items-center gap-3">
      <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={onVer}>
        <span className="grid size-10 shrink-0 place-items-center rounded-[11px] bg-[#1baf7a] text-white">
          <Scale className="size-[22px]" />
        </span>
        <span className="min-w-0">
          <span className="block text-[17px] font-semibold">{media !== null ? `${formatearKg(media)} de media` : 'Sin pesadas'}</span>
          <span className="block truncate text-[13px] text-zinc-500">
            {t ? `${formatearCambioKg(t.kgSemana)} por semana` : ultimo ? `Última: ${formatearKg(ultimo.kg)}` : 'Apunta tu peso para ver la tendencia'}
            {ultimo && ultimo.fecha !== hoy ? '. Hoy aún no te has pesado' : ''}
          </span>
          {hito && <span className="block truncate text-[13px] font-medium text-[#1baf7a]">Hito conseguido: {hito.texto}</span>}
        </span>
      </button>
      <button className="boton-secundario h-10 shrink-0 rounded-full px-4" onClick={onApuntar}>
        Apuntar
      </button>
    </section>
  )
}

/** Comida de hoy frente al objetivo (v0.8.0), solo con la comida configurada */
function TarjetaComida({ db, hoy, onVer }: { db: BaseDatos; hoy: string; onVer: () => void }) {
  const objetivo = useMemo(() => objetivoComida(db, hoy), [db, hoy])
  if (!db.comida) return null
  const t = totalesDia(db, hoy)
  return (
    <section className="tarjeta mb-4">
      <button className="flex w-full min-w-0 items-center gap-3 text-left" onClick={onVer}>
        <span className="grid size-10 shrink-0 place-items-center rounded-[11px] bg-[#FF9500] text-white">
          <Utensils className="size-[22px]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-semibold">{objetivo ? `${formatearNumero(t.kcal)} de ${formatearNumero(objetivo.kcal)} kcal` : `${formatearNumero(t.kcal)} kcal`}</span>
          <span className="block truncate text-[13px] text-zinc-500">
            {!t.apuntes
              ? 'Aún no has apuntado nada hoy'
              : objetivo
                ? `${t.kcal <= objetivo.kcal ? `Te quedan ${formatearNumero(objetivo.kcal - t.kcal)} kcal` : `${formatearNumero(t.kcal - objetivo.kcal)} kcal de más`}. Proteína: ${formatearNumero(t.proteinas)} de ${formatearNumero(objetivo.proteinas)} g`
                : `Proteína: ${formatearNumero(t.proteinas)} g`}
          </span>
        </span>
      </button>
      {objetivo && <Barra valor={t.kcal / objetivo.kcal} className="mt-3" />}
    </section>
  )
}

/** Ayuno en curso o ventana de comidas (v0.8.0), solo con el ayuno activo o empezado a mano */
function TarjetaAyuno({ db, onVer }: { db: BaseDatos; onVer: () => void }) {
  const ahora = useAhora(30_000, db)
  const e = estadoAyuno(db, ahora)
  if (e.tipo === 'apagado') return null
  const [titulo, detalle] =
    e.tipo === 'ayunando'
      ? ahora >= e.finPrevisto
        ? [`${textoDuracion(ahora - e.inicio)} de ayuno`, `Objetivo de ${e.objetivo} horas cumplido`]
        : [`Ayunando: ${textoDuracion(ahora - e.inicio)}`, `Termina ${diaDeMs(e.finPrevisto) !== diaDeMs(ahora) ? 'mañana ' : ''}a las ${horaDe(e.finPrevisto)}, faltan ${textoDuracion(e.finPrevisto - ahora)}`]
      : e.tipo === 'ventana'
        ? ['Ventana de comidas', `Abierta hasta las ${horaDe(e.hasta)}`]
        : ['Ayuno sin empezar', 'Apunta la última comida o empiézalo a mano']
  return (
    <section className="tarjeta mb-4">
      <button className="flex w-full min-w-0 items-center gap-3 text-left" onClick={onVer}>
        <span className="grid size-10 shrink-0 place-items-center rounded-[11px] bg-[#5AC8FA] text-white">
          <Timer className="size-[22px]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-semibold">{titulo}</span>
          <span className="block truncate text-[13px] text-zinc-500">{detalle}</span>
        </span>
      </button>
      {e.tipo === 'ayunando' && <Barra valor={(ahora - e.inicio) / (e.objetivo * 3600000)} className="mt-3" />}
    </section>
  )
}

/**
 * Entreno a medias (v0.5.1): iOS cerró la app en mitad de un entreno. Seguir donde se quedó, guardar lo hecho
 * (solo fuerza) o descartarlo
 */
function AvisoEnCurso() {
  const navegar = useNavigate()
  const { avisar, confirmar } = useInterfaz()
  const [b, setB] = useState(() => leerBorrador())
  const db = useDatos()
  // La sesión ya está guardada en la app, aunque iOS aún no la haya escrito en el iPhone: no se ofrece seguirla
  // (se duplicaría). El borrador se borra cuando llegue al disco (v0.7.2)
  const id = b ? idSesionDe(b) : null
  const yaGuardada = !!id && db.sesiones.some((s) => s.id === id)
  useEffect(() => {
    if (yaGuardada && id) cuandoEsteEnDisco(() => borrarBorradorSiEs(id))
  }, [yaGuardada, id])
  if (!b || yaGuardada) return null
  const seguir = () => {
    // Dentro del toque: iOS solo deja sonar tras un toque. La pantalla encendida la pide el entreno al seguir
    // (v0.7.1: si se pedía aquí y el entreno no llegaba a abrirse, nadie la soltaba)
    prepararAudio()
    registrar('info', 'Entreno recuperado', { tipo: b.tipo })
    navegar(b.tipo === 'pesas' ? `/entreno/${b.plantilla}?seguir=1` : `/bici/${b.bici}?seguir=1`)
  }
  const guardarLoHecho = async () => {
    if (b.tipo !== 'pesas') return
    const { error, enDisco } = await intentarGuardar((d) => terminarSesion(d, sesionDeBorrador(b), b.ajustes), 'Entreno a medias guardado')
    if (error) return avisar(error)
    setB(null)
    if (!enDisco) {
      cuandoEsteEnDisco(() => borrarBorradorSiEs(b.sesion.id))
      return avisar(AVISO_SIN_DISCO, undefined, 6000)
    }
    borrarBorrador()
    avisar(`Guardado: ${plural(b.series.length, 'serie', 'series')}`)
  }
  const descartar = async () => {
    const ok = await confirmar({ titulo: 'Descartar el entreno', texto: 'Lo hecho en ese entreno no se guardará.', aceptar: 'Descartar', peligro: true })
    if (!ok) return
    borrarBorrador()
    setB(null)
    registrar('info', 'Entreno a medias descartado', { tipo: b.tipo })
  }
  const detalle =
    b.tipo === 'pesas'
      ? b.fin
        ? `${b.sesion.titulo}. Terminado, falta guardarlo.`
        : `${b.sesion.titulo}. Llevas ${plural(b.series.length, 'serie', 'series')} de ${seriesDe(b.pasos)}.`
      : b.hecho !== null
        ? `${b.nombre}. Terminada, faltan los vatios.`
        : `${b.nombre}. Empezaste a las ${horaLocal(b.inicioIso)}; el tiempo sigue contando desde entonces.`
  return (
    <section className="tarjeta mb-4 space-y-2">
      <p className="flex items-center gap-2 text-[15px] font-semibold">
        <Timer className="size-5 shrink-0 text-marca-600 dark:text-marca-500" /> {b.tipo === 'pesas' ? 'Tienes un entreno a medias' : 'Tienes una bici a medias'}
      </p>
      <p className="text-[13px] text-zinc-500">{detalle}</p>
      <div className="flex gap-2">
        <button className="boton-primario h-10 flex-1 rounded-xl text-[15px]" onClick={seguir}>
          Seguir
        </button>
        {b.tipo === 'pesas' && b.series.length > 0 && (
          <button className="boton-secundario h-10 flex-1 rounded-xl text-[15px]" onClick={() => void guardarLoHecho()}>
            Guardar
          </button>
        )}
        <button className="boton-secundario h-10 flex-1 rounded-xl text-[15px]" onClick={() => void descartar()}>
          Descartar
        </button>
      </div>
    </section>
  )
}

const horaLocal = (iso: string) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** La última prueba de nivel llega a las marcas del nivel siguiente: propone subir */
function AvisoSubida({ db, perfil }: { db: BaseDatos; perfil: Perfil }) {
  const subir = useSubirNivel()
  const [descartada, setDescartada] = useState(subidaDescartada)
  const material = materialDe(perfil)
  const prueba = useMemo(() => ultimaPrueba(db.sesiones, material), [db.sesiones, material])
  const subida = prueba ? evaluarMarcas(prueba.series, material, perfil.nivel) : null
  if (!prueba || !subida?.lista || descartada === prueba.id) return null
  return (
    <section className="tarjeta mb-4 space-y-3">
      <Etiqueta icono={<TrendingUp className="size-4" />}>Subir de nivel</Etiqueta>
      <h2 className="text-[22px] font-bold">Ya puedes pasar a {nombreNivel(subida.a)}</h2>
      <p className="text-[15px] text-zinc-600 dark:text-zinc-400">
        Tu prueba de nivel llega a todas las marcas: {subida.marcas.map((m) => m.marca.texto.charAt(0).toLowerCase() + m.marca.texto.slice(1)).join(', ')}. Pasarías a «{programaDeNivel(subida.a, material).nombre}», desde la primera sesión, y a la bici de ese nivel.
      </p>
      <div className="flex gap-2">
        <button className="boton-primario h-11 flex-1 rounded-xl text-[15px] font-semibold" onClick={() => void subir(perfil)}>
          Subir a {nombreNivel(subida.a)}
        </button>
        <button
          className="boton-secundario h-11 flex-1 rounded-xl text-[15px]"
          onClick={() => {
            descartarSubida(prueba.id)
            setDescartada(prueba.id)
          }}
        >
          Ahora no
        </button>
      </div>
    </section>
  )
}

/**
 * Semana de descarga (v0.7.0): la propone cada 4 a 6 semanas seguidas de fuerza, o antes con sesiones duras; durante
 * la semana, lo recuerda con la opción de quitarla
 */
function AvisoDescarga({ db, perfil, hoy }: { db: BaseDatos; perfil: Perfil; hoy: string }) {
  const { avisar } = useInterfaz()
  const [aplazada, setAplazada] = useState(() => descargaAplazada(hoy))
  const estado = useMemo(() => estadoDescarga(db, hoy), [db, hoy])
  const cambiar = async (op: (d: BaseDatos) => BaseDatos, texto: string) => {
    const { error, deshacer } = await intentarDeshacible(op, texto)
    if (error) return avisar(error)
    registrar('info', texto)
    avisar(texto, { texto: 'Deshacer', fn: () => void deshacer() })
  }
  if (enDescarga(perfil, hoy)) {
    return (
      <section className="tarjeta mb-4 space-y-2">
        <p className="flex items-center gap-2 text-[15px] font-semibold">
          <BatteryLow className="size-5 shrink-0 text-marca-600 dark:text-marca-500" /> Semana de descarga
        </p>
        <p className="text-[15px] text-zinc-600 dark:text-zinc-400">Hasta el domingo, las sesiones de fuerza llevan menos series y el mismo peso. La bici no cambia.</p>
        <button className="boton-texto min-h-11" onClick={() => void cambiar((d) => quitarDescarga(d, hoy), 'Semana de descarga quitada')}>
          Quitar la descarga
        </button>
      </section>
    )
  }
  if (!estado.toca || aplazada) return null
  return (
    <section className="tarjeta mb-4 space-y-3">
      <Etiqueta icono={<BatteryLow className="size-4" />}>Descarga</Etiqueta>
      <h2 className="text-[22px] font-bold">Toca una semana más suave</h2>
      <p className="text-[15px] text-zinc-600 dark:text-zinc-400">{estado.motivo} Una semana con menos series y el mismo peso ayuda a recuperar y a seguir progresando. Las sesiones cuentan para el programa.</p>
      <div className="flex gap-2">
        <button className="boton-primario h-11 flex-1 rounded-xl text-[15px] font-semibold" onClick={() => void cambiar((d) => empezarDescarga(d, hoy), 'Semana de descarga empezada')}>
          Empezar esta semana
        </button>
        <button
          className="boton-secundario h-11 flex-1 rounded-xl text-[15px]"
          onClick={() => {
            aplazarDescarga(hoy)
            setAplazada(true)
          }}
        >
          Ahora no
        </button>
      </div>
    </section>
  )
}

/** Recuerda guardar una copia fuera del iPhone si hace tiempo que no se exporta (y hay datos reales) */
function AvisoExportar({ db, hoy }: { db: BaseDatos; hoy: string }) {
  const [, setVersion] = useState(0)
  useEffect(() => suscribirCopias(() => setVersion((v) => v + 1)), [])
  const primero = useMemo(() => {
    const fechas = [...db.sesiones.filter((s) => !s.prueba).map((s) => s.fecha), ...db.pesadas.filter((p) => !p.prueba).map((p) => p.fecha), ...db.apuntes.filter((a) => !a.prueba).map((a) => a.fecha)]
    return fechas.length ? fechas.reduce((a, b) => (a < b ? a : b)) : null
  }, [db.sesiones, db.pesadas, db.apuntes])
  if (!tocaAvisoExportar(primero, ultimaExportacion(), avisoExportarPospuesto(), hoy)) return null
  return (
    <section className="tarjeta mb-4 space-y-2">
      <p className="flex items-center gap-2 text-[15px] font-semibold">
        <CloudUpload className="size-5 shrink-0 text-marca-600 dark:text-marca-500" /> Guarda una copia fuera del iPhone
      </p>
      <p className="text-[13px] text-zinc-500">Tus datos solo están en este iPhone. Exporta el archivo a Archivos o a iCloud Drive por si cambias de móvil o borras la app.</p>
      <div className="flex gap-2">
        <button className="boton-primario h-10 flex-1 rounded-xl text-[15px]" onClick={() => void exportarArchivo()}>
          Exportar
        </button>
        <button className="boton-secundario h-10 flex-1 rounded-xl text-[15px]" onClick={() => posponerAvisoExportar(hoy)}>
          Más tarde
        </button>
      </div>
    </section>
  )
}
