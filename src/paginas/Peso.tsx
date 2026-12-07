import { AlertTriangle, CalendarDays, Check, ChevronRight, Flag, Images, ListOrdered, Plus, Ruler, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Baldosa, BarraNavegacion, Encabezado, Fila, Grupo, Tarjeta } from '../componentes/comunes'
import { GrupoFotos, useNumeroFotos } from '../componentes/Fotos'
import { GraficoPeso } from '../componentes/graficos'
import { HojaPeso } from '../componentes/HojaPeso'
import { Segmentado, useInterfaz } from '../componentes/Interfaz'
import { fechaTexto, HojaObjetivo, HojaYSi, titularPrevision, usePrevision } from '../componentes/Prevision'
import { useHoy } from '../componentes/useHoy'
import { intentarDeshacible, useDatos } from '../datos/ProveedorDatos'
import { borrarPesada } from '../datos/operaciones'
import { diaLargo, fechaCorta, sumarDias } from '../lib/fechas'
import { formatearCambioKg, formatearCm, formatearDecimal, formatearKg, plural } from '../lib/formato'
import { HITO_KG, HITO_PCT, hitosPeso } from '../lib/hitos'
import { avisosPeso, evolucionMedidas, mediaMovil, mediasSemanales, tendencia } from '../lib/peso'
import { fechaParaPeso, seriePrevision, textoCambio } from '../lib/prevision'

type Rango = 'mes' | 'tres' | 'objetivo'

const dias = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000)

/**
 * Peso (rediseño de la v0.10.0): la media con su ritmo, el gráfico con la previsión hasta el objetivo, la previsión
 * en una tarjeta con «¿Y si…?», el siguiente hito en una fila y el resto en pantallas propias
 */
export function Peso() {
  const db = useDatos()
  const hoy = useHoy()
  const [apuntar, setApuntar] = useState(false)
  const [editarObjetivo, setEditarObjetivo] = useState(false)
  const [ysi, setYsi] = useState(false)
  const [rango, setRango] = useState<Rango>('tres')
  const objetivo = db.perfil?.objetivo_kg ?? null
  const p = usePrevision()
  const fotos = useNumeroFotos()

  const serie = useMemo(() => mediaMovil(db.pesadas), [db.pesadas])
  const t = useMemo(() => tendencia(db.pesadas, hoy), [db.pesadas, hoy])
  const avisos = useMemo(() => avisosPeso(db.pesadas, objetivo, hoy), [db.pesadas, objetivo, hoy])
  const hitos = useMemo(() => hitosPeso(db.pesadas, objetivo, hoy), [db.pesadas, objetivo, hoy])
  const medidas = useMemo(() => evolucionMedidas(db.pesadas), [db.pesadas])
  const media = serie.length ? serie[serie.length - 1].media : null
  const llegada = p?.estado === 'llega' ? p.llegada : null

  // Lo que se ve: el pasado según el periodo y la previsión por delante (hasta el objetivo, en «Hasta el objetivo»)
  const desde = rango === 'mes' ? sumarDias(hoy, -30) : rango === 'tres' ? sumarDias(hoy, -91) : '0000'
  const visibles = serie.filter((x) => x.fecha >= desde)
  let hasta = sumarDias(hoy, rango === 'mes' ? 14 : 28)
  if (rango === 'objetivo' && llegada) {
    const falta = Math.max(7, dias(hoy, llegada.fecha))
    hasta = llegada.tarde && dias(hoy, llegada.tarde) <= falta * 1.5 ? llegada.tarde : sumarDias(llegada.fecha, Math.ceil(falta * 0.25))
  }
  const futuro = useMemo(() => (p && p.estado !== 'en objetivo' ? seriePrevision(p, hoy, hasta) : []), [p, hoy, hasta])
  const titular = p ? titularPrevision(p, hoy) : null
  const haciaObjetivo = t && objetivo !== null && media !== null && Math.sign(objetivo - media) === Math.sign(t.kgSemana) && Math.abs(t.kgSemana) >= 0.05

  const siguiente = hitos?.siguiente ?? null
  const fechaHito = siguiente ? (p ? fechaParaPeso(p, siguiente.kg, hoy) : hitos?.prevista ?? null) : null
  const m0 = medidas[0]
  const cambio0 = m0 && m0.veces > 1 ? Math.round((m0.ultima.cm - m0.primera.cm) * 10) / 10 : null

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
        <div className="tarjeta mb-5 space-y-3 text-center">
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
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="cifras text-[38px] leading-none font-bold tracking-tight">
                  {media !== null ? formatearKg(media).replace(' kg', '') : '—'}
                  <span className="ml-1 text-[22px] font-semibold">kg</span>
                </p>
                <p className="mt-1 text-[13px] text-zinc-500">media de 7 días</p>
              </div>
              <div className="text-right">
                <p className={`cifras text-[17px] font-semibold ${haciaObjetivo ? 'text-[#248a3d] dark:text-[#30d158]' : ''}`}>{t ? textoCambio(t.kgSemana) : '—'}</p>
                <p className="text-[13px] text-zinc-500">{t ? `por semana, ${formatearDecimal(Math.abs(t.pctSemana))} % del peso` : 'falta poco para la tendencia'}</p>
              </div>
            </div>
            <div className="mt-4">
              <Segmentado
                etiqueta="Periodo del gráfico"
                valor={rango}
                onCambio={setRango}
                opciones={[
                  ['mes', '1 mes'],
                  ['tres', '3 meses'],
                  ['objetivo', llegada ? 'Objetivo' : 'Todo'],
                ]}
              />
            </div>
            <div className="mt-3">
              {visibles.length || futuro.length ? (
                <GraficoPeso puntos={visibles} objetivo={objetivo} prevision={futuro.length ? { puntos: futuro, llegada: llegada?.fecha ?? null } : null} />
              ) : (
                <p className="py-8 text-center text-[15px] text-zinc-500">Sin pesadas en este periodo</p>
              )}
            </div>
          </section>

          <Tarjeta titulo="Previsión" a="/peso/prevision">
            {p && titular ? (
              <>
                <p className="text-[22px] leading-tight font-bold">{titular.grande}</p>
                <p className="mt-1 text-[15px] text-zinc-600 dark:text-zinc-400">{titular.texto}</p>
              </>
            ) : (
              <p className="text-[15px] text-zinc-600 dark:text-zinc-400">Con dos semanas de pesadas, o apuntando lo que comes, verás hacia dónde vas.</p>
            )}
            {objetivo === null ? (
              <button className="boton-secundario mt-4 h-12 w-full rounded-xl text-[17px] font-semibold" onClick={() => setEditarObjetivo(true)}>
                Ponerme un objetivo
              </button>
            ) : (
              p && (
                <button className="boton-secundario mt-4 h-12 w-full rounded-xl text-[17px] font-semibold" onClick={() => setYsi(true)}>
                  ¿Y si…?
                </button>
              )
            )}
          </Tarjeta>

          {hitos && (siguiente || hitos.conseguidos.length > 0) && (
            <Link to="/peso/hitos" className="tarjeta mb-4 flex items-center gap-3 active:opacity-70">
              <Baldosa color="#16a06e" icono={Flag} grande />
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] font-semibold">{siguiente ? `Siguiente hito: ${formatearKg(siguiente.kg)}` : 'Todos tus hitos conseguidos'}</span>
                <span className="block text-[13px] text-zinc-500">
                  {fechaHito ? `Hacia el ${fechaTexto(fechaHito, hoy)}. ` : ''}
                  Llevas {hitos.conseguidos.length} de {plural(hitos.todos.length, 'hito', 'hitos')}.
                </span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-zinc-300 dark:text-zinc-600" strokeWidth={2.25} />
            </Link>
          )}
        </>
      )}

      <Grupo>
        {db.pesadas.length > 0 && (
          <Fila
            a="/peso/medidas"
            icono={<Baldosa color="#2a78d6" icono={Ruler} />}
            texto="Medidas"
            detalle={m0 ? `${m0.nombre} ${formatearCm(m0.ultima.cm)}${cambio0 ? `, ${formatearCm(Math.abs(cambio0))} ${cambio0 < 0 ? 'menos' : 'más'} desde el ${fechaCorta(m0.primera.fecha)}` : ''}` : 'Cintura, cadera y pecho, cada dos semanas'}
          />
        )}
        <Fila a="/peso/fotos" icono={<Baldosa color="#AF52DE" icono={Images} />} texto="Fotos de progreso" valor={fotos ? String(fotos) : undefined} />
        {db.pesadas.length > 0 && <Fila a="/peso/semanas" icono={<Baldosa color="#16a06e" icono={CalendarDays} />} texto="Medias por semana" />}
        {db.pesadas.length > 0 && <Fila a="/peso/pesadas" icono={<Baldosa color="#71717a" icono={ListOrdered} />} texto="Todas las pesadas" valor={String(db.pesadas.length)} />}
      </Grupo>

      <HojaPeso abierta={apuntar} onCerrar={() => setApuntar(false)} />
      <HojaObjetivo abierta={editarObjetivo} onCerrar={() => setEditarObjetivo(false)} />
      {p && <HojaYSi abierta={ysi} p={p} onCerrar={() => setYsi(false)} />}
    </div>
  )
}

/** Botón «+» de las pantallas de Peso */
function BotonApuntar({ onClick }: { onClick: () => void }) {
  return (
    <button aria-label="Apuntar peso" className="boton-icono size-11" onClick={onClick}>
      <Plus className="size-7" strokeWidth={2} />
    </button>
  )
}

/** Todos los hitos: los conseguidos con su día y los que faltan con su fecha prevista */
export function PesoHitos() {
  const db = useDatos()
  const hoy = useHoy()
  const p = usePrevision()
  const objetivo = db.perfil?.objetivo_kg ?? null
  const hitos = useMemo(() => hitosPeso(db.pesadas, objetivo, hoy), [db.pesadas, objetivo, hoy])
  return (
    <div className="mx-auto max-w-lg">
      <BarraNavegacion titulo="Hitos" atras="Peso" inicio="/peso" />
      {hitos ? (
        <Grupo
          titulo={`${hitos.conseguidos.length} de ${plural(hitos.todos.length, 'hito', 'hitos')}`}
          pie={`Cada ${HITO_KG} kg y cada ${HITO_PCT} % menos desde tu peso de partida, ${formatearKg(hitos.inicio)} de media en la primera semana. Cuentan con la media de 7 días, no con una pesada suelta.`}
        >
          {hitos.todos.map((h) => {
            const prevista = !h.fecha && p ? fechaParaPeso(p, h.kg, hoy) : null
            return (
              <div key={h.texto} className="fila">
                {h.fecha ? <Check className="size-5 shrink-0 text-[#1baf7a]" strokeWidth={2.5} /> : <Flag className="size-5 shrink-0 text-zinc-400" />}
                <span className="min-w-0 flex-1">
                  <span className={`block text-[17px] ${h.fecha ? '' : 'text-zinc-600 dark:text-zinc-400'}`}>{h.texto}</span>
                  <span className="block text-[13px] text-zinc-500">
                    Con la media en {formatearKg(h.kg)}
                    {prevista ? `. Hacia el ${fechaTexto(prevista, hoy)}` : ''}
                  </span>
                </span>
                {h.fecha && <span className="text-[15px] text-zinc-500">{fechaCorta(h.fecha)}</span>}
              </div>
            )
          })}
        </Grupo>
      ) : (
        <div className="tarjeta text-center text-[15px] text-zinc-500">Ponte un objetivo por debajo de tu peso de partida para ver los hitos del camino.</div>
      )}
    </div>
  )
}

/** Medidas: la última de cada una y lo que han cambiado desde la primera */
export function PesoMedidas() {
  const db = useDatos()
  const [apuntar, setApuntar] = useState(false)
  const medidas = useMemo(() => evolucionMedidas(db.pesadas), [db.pesadas])
  return (
    <div className="mx-auto max-w-lg">
      <BarraNavegacion titulo="Medidas" atras="Peso" inicio="/peso" accion={<BotonApuntar onClick={() => setApuntar(true)} />} />
      {medidas.length ? (
        <Grupo pie="Se apuntan con el peso, cada dos semanas. Bajar de cintura con el mismo peso también es progreso.">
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
      ) : (
        <div className="tarjeta text-center text-[15px] text-zinc-500">Apunta tus medidas con el peso (botón «+»): cintura, cadera y pecho, cada dos semanas.</div>
      )}
      <HojaPeso abierta={apuntar} onCerrar={() => setApuntar(false)} />
    </div>
  )
}

export function PesoFotos() {
  return (
    <div className="mx-auto max-w-lg">
      <BarraNavegacion titulo="Fotos" atras="Peso" inicio="/peso" />
      <GrupoFotos />
    </div>
  )
}

/** Media de cada semana y lo que cambia frente a la anterior */
export function PesoSemanas() {
  const db = useDatos()
  const semanales = mediasSemanales(db.pesadas)
  return (
    <div className="mx-auto max-w-lg">
      <BarraNavegacion titulo="Medias por semana" atras="Peso" inicio="/peso" />
      <Grupo pie="La media de las pesadas de cada semana, de lunes a domingo.">
        {[...semanales].reverse().map((s, i, l) => {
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
    </div>
  )
}

/** Todas las pesadas, con borrar y deshacer */
export function PesoPesadas() {
  const db = useDatos()
  const { avisar } = useInterfaz()
  const [apuntar, setApuntar] = useState(false)
  const lista = useMemo(() => [...db.pesadas].sort((a, b) => b.fecha.localeCompare(a.fecha)), [db.pesadas])
  const borrar = async (id: string, kg: number) => {
    const { error, deshacer } = await intentarDeshacible((d) => borrarPesada(d, id), 'Pesada borrada')
    if (error) return avisar(error)
    avisar(`${formatearKg(kg)} borrados`, { texto: 'Deshacer', fn: () => void deshacer() })
  }
  return (
    <div className="mx-auto max-w-lg">
      <BarraNavegacion titulo="Pesadas" atras="Peso" inicio="/peso" accion={<BotonApuntar onClick={() => setApuntar(true)} />} />
      {lista.length ? (
        <Grupo titulo={plural(lista.length, 'pesada', 'pesadas')}>
          {lista.map((x) => (
            <div key={x.id} className="fila">
              <span className="flex-1 text-[15px]">{diaLargo(x.fecha)}</span>
              {x.cintura !== null && <span className="text-[13px] text-zinc-500">{formatearCm(x.cintura)}</span>}
              <span className="cifras w-20 text-right text-[17px] font-semibold">{formatearKg(x.kg)}</span>
              <button aria-label={`Borrar la pesada del ${fechaCorta(x.fecha)}`} className="-mr-2 grid size-11 place-items-center text-zinc-400" onClick={() => void borrar(x.id, x.kg)}>
                <Trash2 className="size-5" />
              </button>
            </div>
          ))}
        </Grupo>
      ) : (
        <div className="tarjeta text-center text-[15px] text-zinc-500">Aún no hay pesadas.</div>
      )}
      <HojaPeso abierta={apuntar} onCerrar={() => setApuntar(false)} />
    </div>
  )
}
