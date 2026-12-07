import { AlertTriangle, Check, Flag, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Contador, Encabezado, Grupo } from '../componentes/comunes'
import { GraficoPeso } from '../componentes/graficos'
import { GrupoFotos } from '../componentes/Fotos'
import { HojaPeso } from '../componentes/HojaPeso'
import { Hoja, Segmentado, useInterfaz } from '../componentes/Interfaz'
import { useHoy } from '../componentes/useHoy'
import { intentar, intentarDeshacible, useDatos } from '../datos/ProveedorDatos'
import { actualizarPerfil, borrarPesada } from '../datos/operaciones'
import { proyeccionComida } from '../lib/alimentacion'
import { kcalBici } from '../lib/calorias'
import { diaLargo, fechaCorta, lunesDe, sumarDias } from '../lib/fechas'
import { formatearCambioKg, formatearCm, formatearDecimal, formatearKg, formatearNumero, leerNumero, plural } from '../lib/formato'
import { avisosPeso, estadoObjetivo, evolucionMedidas, kgDeKcal, mediaMovil, mediasSemanales, pendientePorKcalSemana, proyectar, tendencia, ultimoPeso, type Tendencia } from '../lib/peso'
import { sesionesQueCaben } from '../lib/plan'
import { HITO_KG, HITO_PCT, hitosPeso } from '../lib/hitos'
import type { Perfil } from '../lib/tipos'

type Rango = 'mes' | 'tres' | 'todo'

const fechaObjetivo = (iso: string) => diaLargo(iso, iso.slice(0, 4) !== new Date().toISOString().slice(0, 4))

export function Peso() {
  const db = useDatos()
  const hoy = useHoy()
  const { avisar } = useInterfaz()
  const [apuntar, setApuntar] = useState(false)
  const [editarObjetivo, setEditarObjetivo] = useState(false)
  const [rango, setRango] = useState<Rango>('tres')
  const [extra, setExtra] = useState(500)
  const perfil = db.perfil
  const objetivo = perfil?.objetivo_kg ?? null

  const serie = useMemo(() => mediaMovil(db.pesadas), [db.pesadas])
  const t = useMemo(() => tendencia(db.pesadas, hoy), [db.pesadas, hoy])
  const avisos = useMemo(() => avisosPeso(db.pesadas, objetivo, hoy), [db.pesadas, objetivo, hoy])
  const hitos = useMemo(() => hitosPeso(db.pesadas, objetivo, hoy), [db.pesadas, objetivo, hoy])
  const conComida = useMemo(() => proyeccionComida(db, hoy), [db, hoy])
  const ultimo = ultimoPeso(db.pesadas)
  const media = serie.length ? serie[serie.length - 1].media : null
  const semanales = mediasSemanales(db.pesadas)
  const medidas = useMemo(() => evolucionMedidas(db.pesadas), [db.pesadas])
  const desdeInicio = serie.length > 1 ? serie[serie.length - 1].media - serie[0].media : null

  const desde = rango === 'mes' ? sumarDias(hoy, -30) : rango === 'tres' ? sumarDias(hoy, -91) : '0000'
  const visibles = serie.filter((p) => p.fecha >= desde)
  const proy = t && objetivo !== null ? proyectar(t, objetivo, 0, hoy) : null
  // Tendencia dibujada: hasta el objetivo si está a menos de 12 semanas; si no, 4 semanas por delante
  const hastaTendencia = t ? (proy && proy.semanas <= 12 ? proy.fecha : sumarDias(t.fecha, 28)) : null
  const lineaTendencia =
    t && hastaTendencia && visibles.length > 1
      ? {
          desde: { fecha: t.fecha, kg: t.actual },
          hasta: { fecha: hastaTendencia, kg: t.actual + t.pendiente * ((Date.parse(hastaTendencia) - Date.parse(t.fecha)) / 86400000) },
        }
      : null

  // Aporte del ejercicio: calorías de las 4 últimas semanas completas
  const lunes = lunesDe(hoy)
  const inicio4 = sumarDias(lunes, -28)
  const kcal4 = db.sesiones.filter((s) => s.fecha >= inicio4 && s.fecha < lunes).reduce((s, x) => s + x.kcal, 0)
  const kcalSemana = Math.round(kcal4 / 4)
  const proyExtra = t && objetivo !== null ? proyectar(t, objetivo, pendientePorKcalSemana(extra), hoy) : null
  const ref = perfil?.vatios_comodos ?? 80
  const kcalMediaHora = kcalBici(ref, 1800)

  const borrar = async (id: string, kg: number) => {
    const { error, deshacer } = await intentarDeshacible((d) => borrarPesada(d, id), 'Pesada borrada')
    if (error) return avisar(error)
    avisar(`${formatearKg(kg)} borrados`, { texto: 'Deshacer', fn: () => void deshacer() })
  }

  return (
    <div className="mx-auto max-w-lg">
      <Encabezado
        titulo="Peso"
        accion={
          <button aria-label="Apuntar peso" className="boton-icono size-11" onClick={() => setApuntar(true)}>
            <Plus className="size-7" strokeWidth={2} />
          </button>
        }
      />

      {!db.pesadas.length ? (
        <div className="tarjeta space-y-3 text-center">
          <p className="text-[17px]">Apunta tu peso un par de veces por semana, por la mañana y en ayunas. Con dos semanas de datos verás la tendencia y cuándo llegas a tu objetivo.</p>
          <button className="boton-primario h-12 w-full rounded-xl text-[17px]" onClick={() => setApuntar(true)}>
            Apuntar peso
          </button>
        </div>
      ) : (
        <>
          {avisos.map((a) => (
            <div key={a.tipo} className="tarjeta mb-4 flex gap-3">
              <AlertTriangle className="mt-0.5 size-5 shrink-0 text-[#FF9500]" />
              <p className="text-[15px]">
                {a.tipo === 'rapido'
                  ? `Llevas tres semanas bajando más del 1 % del peso por semana (${formatearDecimal(a.pct)} % de media). Es más rápido de lo recomendable: puede costar músculo. Come algo más o baja un poco el ritmo.`
                  : 'Tres semanas sin bajar. Es normal tener mesetas; si sigue así, revisa lo que comes o suma una sesión de bici a la semana.'}
              </p>
            </div>
          ))}

          <section className="tarjeta mb-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="cifras text-[34px] leading-tight font-bold">{media !== null ? formatearKg(media) : '—'}</p>
                <p className="text-[13px] text-zinc-500">media de 7 días</p>
              </div>
              <div>
                <p className="cifras text-[22px] leading-tight font-semibold">{t ? formatearCambioKg(t.kgSemana) : '—'}</p>
                <p className="text-[13px] text-zinc-500">{t ? `por semana (${formatearDecimal(Math.abs(t.pctSemana))} % del peso)` : 'Falta un poco para la tendencia'}</p>
              </div>
            </div>
            {desdeInicio !== null && serie.length > 1 && (
              <p className="mt-2 text-[13px] text-zinc-500">
                Desde el {fechaCorta(serie[0].fecha)}: {formatearCambioKg(desdeInicio)}. Última pesada: {ultimo ? `${formatearKg(ultimo.kg)}, ${ultimo.fecha === hoy ? 'hoy' : fechaCorta(ultimo.fecha)}` : ''}.
              </p>
            )}
            <div className="mt-4">
              <Segmentado
                etiqueta="Periodo del gráfico"
                valor={rango}
                onCambio={setRango}
                opciones={[
                  ['mes', '1 mes'],
                  ['tres', '3 meses'],
                  ['todo', 'Todo'],
                ]}
              />
            </div>
            <div className="mt-3">
              {visibles.length ? <GraficoPeso puntos={visibles} objetivo={objetivo} tendencia={lineaTendencia} /> : <p className="py-8 text-center text-[15px] text-zinc-500">Sin pesadas en este periodo</p>}
            </div>
          </section>

          <Grupo titulo="Objetivo">
            <button className="fila active:bg-zinc-100 dark:active:bg-zinc-800" onClick={() => setEditarObjetivo(true)}>
              <span className="flex-1 text-left text-[17px]">Peso objetivo</span>
              <span className="text-[17px] text-zinc-500">{objetivo !== null ? formatearKg(objetivo) : 'Sin objetivo'}</span>
            </button>
            {objetivo !== null && media !== null && (
              <div className="px-4 py-3 text-[15px]">
                {Math.abs(objetivo - media) < 0.3 ? (
                  <p>Estás en tu objetivo. Ahora toca mantener.</p>
                ) : !t ? (
                  <p className="text-zinc-500">Te faltan {formatearKg(Math.abs(objetivo - media))}. Con dos semanas de pesadas (al menos 4) calculo cuándo llegas.</p>
                ) : proy ? (
                  <>
                    <p>
                      Al ritmo de ahora llegas hacia el <span className="font-semibold">{fechaObjetivo(proy.fecha)}</span>, en unas {plural(proy.semanas, 'semana', 'semanas')}.
                    </p>
                    <p className="mt-1 text-[13px] text-zinc-500">
                      {proy.tarde ? `Entre el ${fechaCorta(proy.pronto)} y el ${fechaCorta(proy.tarde)}, según cómo vayan las próximas semanas.` : 'Con el ritmo de las últimas semanas la fecha es poco segura.'} Faltan {formatearKg(Math.abs(objetivo - t.actual))}.
                    </p>
                  </>
                ) : (
                  <p>Al ritmo de ahora no te acercas al objetivo. Mira el simulador de abajo.</p>
                )}
                {perfil?.objetivo_fecha && t && (
                  <RitmoNecesario actual={t.actual} objetivo={objetivo} fecha={perfil.objetivo_fecha} ritmo={t.kgSemana} hoy={hoy} />
                )}
              </div>
            )}
          </Grupo>

          {conComida && (
            <Grupo
              titulo="Con lo que comes"
              pie={
                conComida.medido
                  ? 'Con tu gasto medido con lo que apuntas y la tendencia del peso. Unas 7.700 kcal por kilo.'
                  : 'Con el gasto que calcula la fórmula; desde la tercera semana se mide con tus datos. Unas 7.700 kcal por kilo.'
              }
            >
              <div className="space-y-1 px-4 py-3 text-[15px]">
                <p>
                  En los últimos 14 días comes de media <span className="font-semibold">{formatearNumero(conComida.ingesta)} kcal</span> ({plural(conComida.dias, 'día apuntado entero', 'días apuntados enteros')}). Con un gasto de unas{' '}
                  {formatearNumero(conComida.gasto)} kcal, son <span className="font-semibold">{formatearCambioKg(conComida.kgSemana)} por semana</span>.
                </p>
                {objetivo !== null && !conComida.enObjetivo && <p>{conComida.llegada ? <>Así llegarías a tu objetivo hacia el <span className="font-semibold">{fechaObjetivo(conComida.llegada)}</span>.</> : 'Así no te acercas a tu objetivo.'}</p>}
                {Math.abs(conComida.objetivoKcal - conComida.ingesta) >= 50 && (
                  <p className="text-[13px] text-zinc-500">
                    Comiendo tu objetivo de {formatearNumero(conComida.objetivoKcal)} kcal: {formatearCambioKg(conComida.kgSemanaObjetivo)} por semana
                    {objetivo !== null && !conComida.enObjetivo && conComida.llegadaObjetivo ? `, hacia el ${fechaObjetivo(conComida.llegadaObjetivo)}` : ''}.
                  </p>
                )}
              </div>
            </Grupo>
          )}

          {hitos && (hitos.conseguidos.length > 0 || hitos.siguiente) && (
            <Grupo titulo="Hitos" pie={`Cada ${HITO_KG} kg y cada ${HITO_PCT} % menos desde tu peso de partida, ${formatearKg(hitos.inicio)} de media en la primera semana. Cuentan con la media de 7 días, no con una pesada suelta.`}>
              {hitos.conseguidos.slice(-3).map((h) => (
                <div key={h.texto} className="fila">
                  <Check className="size-5 shrink-0 text-[#1baf7a]" strokeWidth={2.5} />
                  <span className="flex-1 text-[17px]">{h.texto}</span>
                  <span className="text-[15px] text-zinc-500">{fechaCorta(h.fecha!)}</span>
                </div>
              ))}
              {hitos.siguiente && (
                <div className="fila">
                  <Flag className="size-5 shrink-0 text-zinc-400" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[17px]">Siguiente: {hitos.siguiente.texto}</span>
                    <span className="block text-[13px] text-zinc-500">
                      Con la media en {formatearKg(hitos.siguiente.kg)}
                      {hitos.prevista ? `. Al ritmo de ahora, hacia el ${fechaObjetivo(hitos.prevista)}` : ''}
                    </span>
                  </span>
                </div>
              )}
            </Grupo>
          )}

          {perfil && t && objetivo !== null && objetivo < t.actual && <PlanObjetivo perfil={perfil} t={t} objetivo={objetivo} />}

          <Grupo titulo="Lo que aporta el ejercicio" pie="Estimación: unas 7.700 kcal por kilo de grasa. El peso depende sobre todo de lo que comes; el ejercicio suma y mantiene el músculo.">
            <div className="px-4 py-3 text-[15px]">
              {kcalSemana > 0 ? (
                <p>
                  En las últimas 4 semanas has gastado <span className="font-semibold">{formatearNumero(kcalSemana)} kcal por semana</span> entrenando: unos <span className="font-semibold">{formatearKg(kgDeKcal(kcalSemana * 4.35))} al mes</span>.
                </p>
              ) : (
                <p className="text-zinc-500">Cuando tengas sesiones de las últimas 4 semanas verás aquí lo que aportan.</p>
              )}
            </div>
          </Grupo>

          <Grupo titulo="¿Y si gastara más?" pie={`Media hora de bici a tu ritmo cómodo (${ref} W) son unas ${formatearNumero(kcalMediaHora)} kcal.`}>
            <div className="px-4 py-3">
              <Contador valor={extra} onCambio={setExtra} min={0} max={3500} paso={250} etiqueta="kcal más por semana" unidad="kcal" />
              <p className="mt-1 text-center text-[13px] text-zinc-500">más a la semana, unas {plural(Math.max(0, Math.round(extra / Math.max(1, kcalMediaHora))), 'media hora', 'medias horas')} de bici</p>
            </div>
            <div className="px-4 py-3 text-[15px]">
              <p>Son {formatearKg(kgDeKcal(extra * 4.35))} más al mes.</p>
              {t && objetivo !== null && proyExtra && (
                <p className="mt-1">
                  Llegarías al objetivo hacia el <span className="font-semibold">{fechaObjetivo(proyExtra.fecha)}</span>
                  {proy ? `, ${plural(Math.max(0, Math.round((Date.parse(proy.fecha) - Date.parse(proyExtra.fecha)) / 86400000 / 7)), 'semana', 'semanas')} antes.` : '.'}
                </p>
              )}
            </div>
          </Grupo>

          <Grupo titulo="Medias por semana">
            {semanales
              .slice(-6)
              .reverse()
              .map((s, i, l) => {
                const anterior = l[i + 1]
                return (
                  <div key={s.lunes} className="fila">
                    <span className="flex-1 text-[15px]">Semana del {fechaCorta(s.lunes)}</span>
                    {anterior && Date.parse(s.lunes) - Date.parse(anterior.lunes) === 7 * 86400000 && <span className="text-[13px] text-zinc-500">{formatearCambioKg(s.media - anterior.media)}</span>}
                    <span className="cifras w-20 text-right text-[17px] font-semibold">{formatearKg(s.media)}</span>
                  </div>
                )
              })}
          </Grupo>

          {medidas.length > 0 && (
            <Grupo titulo="Medidas" pie="Se apuntan con el peso, cada dos semanas. Bajar de cintura con el mismo peso también es progreso.">
              {medidas.map((m) => {
                const cambio = Math.round((m.ultima.cm - m.primera.cm) * 10) / 10
                return (
                  <div key={m.medida} className="fila">
                    <span className="min-w-0 flex-1">
                      <span className="block text-[17px]">{m.nombre}</span>
                      <span className="block text-[13px] text-zinc-500">
                        {m.veces > 1 ? `Desde el ${fechaCorta(m.primera.fecha)}: ${cambio === 0 ? 'igual' : `${formatearCm(Math.abs(cambio))} ${cambio < 0 ? 'menos' : 'más'}`}` : `El ${fechaCorta(m.ultima.fecha)}`}
                      </span>
                    </span>
                    <span className="cifras text-[17px] font-semibold">{formatearCm(m.ultima.cm)}</span>
                  </div>
                )
              })}
            </Grupo>
          )}

          <GrupoFotos />

          <Grupo titulo="Pesadas">
            {[...db.pesadas]
              .sort((a, b) => b.fecha.localeCompare(a.fecha))
              .slice(0, 30)
              .map((p) => (
                <div key={p.id} className="fila">
                  <span className="flex-1 text-[15px]">{diaLargo(p.fecha)}</span>
                  {p.cintura !== null && <span className="text-[13px] text-zinc-500">{formatearCm(p.cintura)}</span>}
                  <span className="cifras w-20 text-right text-[17px] font-semibold">{formatearKg(p.kg)}</span>
                  <button aria-label={`Borrar la pesada del ${fechaCorta(p.fecha)}`} className="-mr-2 grid size-11 place-items-center text-zinc-400" onClick={() => void borrar(p.id, p.kg)}>
                    <Trash2 className="size-5" />
                  </button>
                </div>
              ))}
          </Grupo>
        </>
      )}

      {!db.pesadas.length && (
        <div className="mt-5">
          <GrupoFotos />
        </div>
      )}

      <HojaPeso abierta={apuntar} onCerrar={() => setApuntar(false)} />
      <HojaObjetivo abierta={editarObjetivo} onCerrar={() => setEditarObjetivo(false)} />
    </div>
  )
}

function RitmoNecesario({ actual, objetivo, fecha, ritmo, hoy }: { actual: number; objetivo: number; fecha: string; ritmo: number; hoy: string }) {
  const semanas = (Date.parse(fecha) - Date.parse(hoy)) / 86400000 / 7
  if (semanas <= 0) return <p className="mt-2 text-[13px] text-zinc-500">La fecha que te pusiste ({fechaCorta(fecha)}) ya ha pasado.</p>
  const necesario = (objetivo - actual) / semanas
  const pct = Math.abs((necesario * 100) / actual)
  return (
    <p className="mt-2 text-[13px] text-zinc-500">
      Para llegar el {fechaCorta(fecha)} necesitas {formatearCambioKg(necesario)} por semana; ahora vas a {formatearCambioKg(ritmo)}.
      {pct > 1 ? ' Es más del 1 % del peso por semana: mejor una fecha más tardía.' : ''}
    </p>
  )
}

function HojaObjetivo({ abierta, onCerrar }: { abierta: boolean; onCerrar: () => void }) {
  const db = useDatos()
  const { avisar } = useInterfaz()
  const [kg, setKg] = useState('')
  const [fecha, setFecha] = useState('')
  const [abiertaAntes, setAbiertaAntes] = useState(false)
  if (abierta && !abiertaAntes) {
    setAbiertaAntes(true)
    setKg(db.perfil?.objetivo_kg != null ? String(db.perfil.objetivo_kg).replace('.', ',') : '')
    setFecha(db.perfil?.objetivo_fecha ?? '')
  }
  if (!abierta && abiertaAntes) setAbiertaAntes(false)
  const valor = kg.trim() ? leerNumero(kg) : null
  const valido = !kg.trim() || (valor !== null && valor >= 30 && valor <= 300)
  const guardar = async () => {
    if (!valido) return
    const error = await intentar((d) => actualizarPerfil(d, { objetivo_kg: valor, objetivo_fecha: valor !== null && fecha ? fecha : null }), 'Objetivo de peso')
    if (error) return avisar(error)
    onCerrar()
  }
  return (
    <Hoja
      abierta={abierta}
      titulo="Objetivo"
      onCerrar={onCerrar}
      acciones={
        <button className="boton-primario h-12 w-full rounded-xl text-[17px]" disabled={!valido} onClick={() => void guardar()}>
          Guardar
        </button>
      }
    >
      <div className="space-y-4">
        <label className="block text-center">
          <span className="sr-only">Peso objetivo en kg</span>
          <input inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value)} placeholder="0,0" className="cifras w-40 bg-transparent text-center text-6xl font-semibold outline-none" />
          <span className="ml-1 text-2xl text-zinc-500">kg</span>
        </label>
        <label className="fila lista">
          <span className="flex-1">
            <span className="block text-[17px]">Fecha</span>
            <span className="block text-[13px] text-zinc-500">Opcional: calcula el ritmo que hace falta</span>
          </span>
          <input type="date" value={fecha} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setFecha(e.target.value)} className="bg-transparent text-right text-[17px] outline-none" aria-label="Fecha del objetivo" />
        </label>
        <p className="text-[13px] text-zinc-500">Un ritmo sano es bajar entre el 0,5 y el 1 % del peso por semana. Déjalo en blanco para quitar el objetivo.</p>
      </div>
    </Hoja>
  )
}

/** Qué hacer para llegar al objetivo: cómo va y dos cambios concretos en la bici, con lo que aportan */
function PlanObjetivo({ perfil, t, objetivo }: { perfil: Perfil; t: Tendencia; objetivo: number }) {
  const { avisar } = useInterfaz()
  const hoy = useHoy()
  const estado = estadoObjetivo(t, objetivo, perfil.objetivo_fecha, hoy)
  const ref = perfil.vatios_comodos
  const total = perfil.sesiones_pesas + perfil.sesiones_bici
  const cabeOtra = total < sesionesQueCaben(perfil) && perfil.sesiones_bici < 7
  const opciones = [
    { id: 'sesion', titulo: 'Una sesión más de bici a la semana', detalle: '30 minutos a ritmo cómodo', kcal: kcalBici(ref, 1800) },
    ...(perfil.sesiones_bici > 0 ? [{ id: 'minutos', titulo: '10 minutos más en cada sesión de bici', detalle: `${plural(perfil.sesiones_bici, 'sesión', 'sesiones')} a la semana`, kcal: kcalBici(ref, 600) * perfil.sesiones_bici }] : []),
  ]
  const anadir = async () => {
    const error = await intentar((d) => actualizarPerfil(d, { sesiones_bici: perfil.sesiones_bici + 1 }), 'Sesión de bici añadida')
    avisar(error ?? `Ahora son ${perfil.sesiones_bici + 1} sesiones de bici a la semana`)
  }
  const texto = {
    llegado: 'Ya estás en tu objetivo. Ahora toca mantenerlo: sigue con tu semana.',
    'en camino': perfil.objetivo_fecha ? 'Vas en camino: al ritmo de ahora llegas antes de tu fecha.' : 'Vas en camino. Si quieres llegar antes, esto es lo que suma cada cambio.',
    lento: perfil.objetivo_fecha ? 'Al ritmo de ahora llegas después de tu fecha. Esto es lo que suma cada cambio.' : 'Vas bajando, pero despacio. Esto es lo que suma cada cambio.',
    parado: 'Ahora mismo el peso no baja. Esto es lo que sumaría moverte un poco más.',
  }[estado]
  return (
    <Grupo titulo="Para llegar a tu objetivo" pie="Lo que más pesa es la comida: el ejercicio ayuda y mantiene el músculo, pero no compensa comer de más. Cálculo con unas 7.700 kcal por kilo.">
      <div className="px-4 py-3 text-[15px]">
        <p>{texto}</p>
      </div>
      {estado !== 'llegado' &&
        opciones.map((o) => {
          const p = proyectar(t, objetivo, pendientePorKcalSemana(o.kcal), hoy)
          return (
            <div key={o.id} className="px-4 py-3">
              <p className="text-[15px] font-semibold">{o.titulo}</p>
              <p className="text-[13px] text-zinc-500">
                {o.detalle}: {formatearNumero(o.kcal)} kcal a la semana, unos {formatearKg(kgDeKcal(o.kcal * 4.35))} al mes
                {p ? `. Llegarías hacia el ${fechaObjetivo(p.fecha)}` : ''}.
              </p>
              {o.id === 'sesion' &&
                (cabeOtra ? (
                  <button className="boton-secundario mt-2 h-10 w-full rounded-xl text-[15px]" onClick={() => void anadir()}>
                    Añadir a mi semana
                  </button>
                ) : (
                  <p className="mt-1 text-[13px] text-zinc-500">No cabe en tu semana: marca en Ajustes un día de fuerza y bici, o cambia una sesión.</p>
                ))}
            </div>
          )
        })}
    </Grupo>
  )
}
