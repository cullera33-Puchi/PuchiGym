import { Bike, Check, Flame, Settings, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Dato, Encabezado, Grupo } from '../componentes/comunes'
import { GraficoBarras } from '../componentes/graficos'
import { IconoPesa } from '../componentes/iconos'
import { Hoja, Segmentado, useInterfaz } from '../componentes/Interfaz'
import { useHoy } from '../componentes/useHoy'
import { intentar, intentarDeshacible, useDatos } from '../datos/ProveedorDatos'
import { borrarSesion, cambiarEsfuerzo } from '../datos/operaciones'
import { ejercicio, existeEjercicio, nombreConVariante } from '../lib/ejercicios'
import { diaLargo, fechaCorta, hora } from '../lib/fechas'
import { formatearDuracion, formatearKg, formatearNumero } from '../lib/formato'
import { PRUEBA } from '../lib/programas'
import { fraseSemana, kgMovidos, racha, semanas, type ResumenSemana } from '../lib/semana'
import type { Esfuerzo, Sesion } from '../lib/tipos'

const ESFUERZO: Record<Esfuerzo, string> = { facil: 'Fácil', bien: 'Bien', duro: 'Duro' }

export function Progreso() {
  const db = useDatos()
  const hoy = useHoy()
  const navegar = useNavigate()
  const [medida, setMedida] = useState<'kcal' | 'minutos'>('kcal')
  const [semanaAbierta, setSemanaAbierta] = useState<ResumenSemana | null>(null)
  const [sesionAbierta, setSesionAbierta] = useState<string | null>(null)
  const lista = useMemo(() => semanas(db, hoy, 26), [db, hoy])
  const nRacha = useMemo(() => racha(db, hoy), [db, hoy])
  const ultimas12 = lista.slice(0, 12).reverse()
  const total = db.sesiones.length

  const barras = ultimas12.map((s) => {
    const valor = (tipo: 'pesas' | 'bici') => s.sesiones.filter((x) => x.tipo === tipo).reduce((t, x) => t + (medida === 'kcal' ? x.kcal : x.duracion_s / 60), 0)
    return { etiqueta: fechaCorta(s.lunes), detalle: `Semana del ${fechaCorta(s.lunes)}`, valores: [Math.round(valor('pesas')), Math.round(valor('bici'))] }
  })

  const records = useMemo(() => {
    const mejores = new Map<string, { valor: number; kg: number | null; fecha: string; variante: number | null; segundos: boolean }>()
    for (const s of db.sesiones) {
      for (const x of s.series) {
        if (!existeEjercicio(x.ejercicio)) continue
        const valor = x.reps ?? x.segundos ?? 0
        const k = `${x.ejercicio}|${x.variante ?? ''}|${x.kg ?? ''}`
        const actual = mejores.get(k)
        if (!actual || valor > actual.valor) mejores.set(k, { valor, kg: x.kg, fecha: s.fecha, variante: x.variante, segundos: x.reps === null })
      }
    }
    return [...mejores.entries()].map(([k, v]) => ({ ejercicio: k.split('|')[0], ...v })).sort((a, b) => b.fecha.localeCompare(a.fecha))
  }, [db.sesiones])
  const bici = db.sesiones.filter((s) => s.tipo === 'bici' && s.bici)
  const masVatios = bici.reduce<Sesion | null>((m, s) => (!m || (s.bici?.vatios_medios ?? 0) > (m.bici?.vatios_medios ?? 0) ? s : m), null)
  const masLarga = bici.reduce<Sesion | null>((m, s) => (!m || s.duracion_s > m.duracion_s ? s : m), null)
  const pruebas = db.sesiones.filter((s) => s.plantilla === PRUEBA.id).sort((a, b) => b.inicio.localeCompare(a.inicio))

  return (
    <div className="mx-auto max-w-lg">
      <Encabezado
        titulo="Progreso"
        accion={
          <button aria-label="Ajustes" className="boton-icono size-11" onClick={() => navegar('/ajustes', { state: { atras: 'Progreso' } })}>
            <Settings className="size-6" />
          </button>
        }
      />

      <section className="tarjeta mb-4 grid grid-cols-3 gap-3">
        <Dato valor={nRacha} etiqueta={nRacha === 1 ? 'semana cumplida' : 'semanas seguidas'} />
        <Dato valor={total} etiqueta={total === 1 ? 'sesión' : 'sesiones'} />
        <Dato valor={formatearNumero(db.sesiones.reduce((t, s) => t + s.kcal, 0))} etiqueta="kcal en total" />
      </section>

      {total > 0 ? (
        <>
          <section className="tarjeta mb-5">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-[17px] font-semibold">Últimas 12 semanas</h2>
              <div className="w-44">
                <Segmentado
                  etiqueta="Medida"
                  valor={medida}
                  onCambio={setMedida}
                  opciones={[
                    ['kcal', 'kcal'],
                    ['minutos', 'Minutos'],
                  ]}
                />
              </div>
            </div>
            <GraficoBarras
              barras={barras}
              unidad={medida === 'kcal' ? 'kcal' : 'min'}
              series={[
                { nombre: 'Pesa y cuerpo', color: 'var(--serie-pesas)' },
                { nombre: 'Bici', color: 'var(--serie-bici)' },
              ]}
            />
          </section>

          <Grupo titulo="Semanas">
            {lista.slice(0, 12).map((s) => (
              <button key={s.lunes} className="fila active:bg-zinc-100 dark:active:bg-zinc-800" onClick={() => setSemanaAbierta(s)}>
                <span className={`grid size-8 shrink-0 place-items-center rounded-full ${s.cumplida ? 'bg-[#34C759] text-white' : 'bg-zinc-200 text-zinc-500 dark:bg-zinc-800'}`}>
                  {s.cumplida ? <Check className="size-4" strokeWidth={3} /> : <span className="text-[13px] font-semibold">{s.pesas + s.bici}</span>}
                </span>
                <span className="min-w-0 flex-1 text-left">
                  <span className="block text-[15px] font-medium">Semana del {fechaCorta(s.lunes)}</span>
                  <span className="block truncate text-[13px] text-zinc-500">{fraseSemana(s).replace(/^[^:]+: /, '')}</span>
                </span>
              </button>
            ))}
          </Grupo>

          {pruebas.length > 0 && (
            <Grupo titulo="Pruebas de nivel" pie="Repite la prueba al acabar cada programa para ver lo que has avanzado.">
              {pruebas.map((p) => (
                <button key={p.id} className="fila active:bg-zinc-100 dark:active:bg-zinc-800" onClick={() => setSesionAbierta(p.id)}>
                  <span className="w-16 shrink-0 text-left text-[15px] text-zinc-500">{fechaCorta(p.fecha)}</span>
                  <span className="min-w-0 flex-1 truncate text-left text-[15px]">
                    {p.series.map((x) => `${x.reps ?? `${x.segundos} s`}`).join(', ')}
                  </span>
                </button>
              ))}
            </Grupo>
          )}

          {(records.length > 0 || masVatios) && (
            <Grupo titulo="Tus mejores marcas">
              {masVatios?.bici && (
                <div className="fila">
                  <Bike className="size-5 shrink-0 text-[var(--serie-bici)]" />
                  <span className="flex-1 text-[15px]">Bici, más vatios medios</span>
                  <span className="cifras text-[17px] font-semibold">{masVatios.bici.vatios_medios} W</span>
                </div>
              )}
              {masLarga && (
                <div className="fila">
                  <Bike className="size-5 shrink-0 text-[var(--serie-bici)]" />
                  <span className="flex-1 text-[15px]">Bici, la más larga</span>
                  <span className="cifras text-[17px] font-semibold">{formatearDuracion(masLarga.duracion_s)}</span>
                </div>
              )}
              {records.slice(0, 12).map((r) => (
                <div key={`${r.ejercicio}${r.variante}${r.kg}`} className="fila">
                  <IconoPesa className="size-5 shrink-0 text-[var(--serie-pesas)]" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px]">{nombreConVariante(ejercicio(r.ejercicio), r.variante)}</span>
                    <span className="block text-[13px] text-zinc-500">{fechaCorta(r.fecha)}</span>
                  </span>
                  <span className="cifras text-[17px] font-semibold">
                    {r.segundos ? `${r.valor} s` : r.valor}
                    {r.kg ? ` × ${r.kg} kg` : ''}
                  </span>
                </div>
              ))}
            </Grupo>
          )}

          <Grupo titulo="Historial">
            {[...db.sesiones]
              .sort((a, b) => b.inicio.localeCompare(a.inicio))
              .slice(0, 40)
              .map((s) => (
                <FilaSesion key={s.id} s={s} onClick={() => setSesionAbierta(s.id)} />
              ))}
          </Grupo>
        </>
      ) : (
        <div className="tarjeta text-center text-[15px] text-zinc-500">Aquí verás tus semanas, tus marcas y el historial cuando hagas la primera sesión.</div>
      )}

      <Hoja abierta={!!semanaAbierta} titulo={semanaAbierta ? `Semana del ${fechaCorta(semanaAbierta.lunes)}` : ''} onCerrar={() => setSemanaAbierta(null)} listo="Listo">
        {semanaAbierta && (
          <div className="space-y-4">
            <p className="text-[15px]">{fraseSemana(semanaAbierta)}.</p>
            <div className="tarjeta grid grid-cols-3 gap-3 bg-zinc-100 dark:bg-zinc-800">
              <Dato valor={`${semanaAbierta.pesas} de ${semanaAbierta.objetivoPesas}`} etiqueta="pesa y cuerpo" />
              <Dato valor={`${semanaAbierta.bici} de ${semanaAbierta.objetivoBici}`} etiqueta="bici" />
              <Dato valor={formatearNumero(semanaAbierta.minutos)} etiqueta="minutos" />
              <Dato valor={formatearNumero(semanaAbierta.kcal)} etiqueta="kcal" />
              <Dato valor={formatearNumero(semanaAbierta.kgMovidos)} etiqueta="kg movidos" />
              <Dato valor={semanaAbierta.pesoMedio !== null ? formatearKg(semanaAbierta.pesoMedio) : '—'} etiqueta="peso medio" />
            </div>
            <div className="lista divide-y divide-zinc-200/80 dark:divide-zinc-800">
              {semanaAbierta.sesiones.length ? (
                semanaAbierta.sesiones.map((s) => (
                  <FilaSesion
                    key={s.id}
                    s={s}
                    onClick={() => {
                      setSemanaAbierta(null)
                      setSesionAbierta(s.id)
                    }}
                  />
                ))
              ) : (
                <p className="px-4 py-3 text-[15px] text-zinc-500">Sin sesiones</p>
              )}
            </div>
          </div>
        )}
      </Hoja>
      <HojaSesion id={sesionAbierta} onCerrar={() => setSesionAbierta(null)} />
    </div>
  )
}

function FilaSesion({ s, onClick }: { s: Sesion; onClick: () => void }) {
  return (
    <button className="fila active:bg-zinc-100 dark:active:bg-zinc-800" onClick={onClick}>
      <span className={`grid size-9 shrink-0 place-items-center rounded-[10px] text-white ${s.tipo === 'bici' ? 'bg-[var(--serie-bici)]' : 'bg-[var(--serie-pesas)]'}`}>
        {s.tipo === 'bici' ? <Bike className="size-5" /> : <IconoPesa className="size-5" />}
      </span>
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-[15px] font-medium">{s.titulo}</span>
        <span className="block text-[13px] text-zinc-500">
          {diaLargo(s.fecha)}. {formatearDuracion(s.duracion_s)}
          {s.prueba ? '. Datos de prueba' : ''}
        </span>
      </span>
      <span className="cifras flex items-center gap-1 text-[15px] text-zinc-500">
        <Flame className="size-4" />
        {formatearNumero(s.kcal)}
      </span>
    </button>
  )
}

function HojaSesion({ id, onCerrar }: { id: string | null; onCerrar: () => void }) {
  const db = useDatos()
  const { avisar, confirmar } = useInterfaz()
  const s = id ? db.sesiones.find((x) => x.id === id) : undefined
  const borrar = async () => {
    if (!s) return
    const ok = await confirmar({ titulo: 'Borrar la sesión', texto: 'Deja de contar en la semana, las calorías y el programa.', aceptar: 'Borrar', peligro: true })
    if (!ok) return
    const { error, deshacer } = await intentarDeshacible((d) => borrarSesion(d, s.id), 'Sesión borrada')
    if (error) return avisar(error)
    onCerrar()
    avisar('Sesión borrada', { texto: 'Deshacer', fn: () => void deshacer() })
  }
  const esfuerzo = async (e: Esfuerzo) => {
    if (!s) return
    const error = await intentar((d) => cambiarEsfuerzo(d, s.id, s.esfuerzo === e ? null : e), 'Esfuerzo cambiado')
    if (error) avisar(error)
  }
  return (
    <Hoja abierta={!!s} titulo={s?.titulo ?? ''} onCerrar={onCerrar} listo="Listo">
      {s && (
        <div className="space-y-4">
          <p className="text-[15px] text-zinc-500">
            {diaLargo(s.fecha, true)}, a las {hora(s.inicio)}. {formatearDuracion(s.duracion_s)}
            {s.incompleta ? '. Terminada antes' : ''}
          </p>
          <div className="tarjeta grid grid-cols-3 gap-3 bg-zinc-100 dark:bg-zinc-800">
            <Dato valor={formatearNumero(s.kcal)} etiqueta="kcal estimadas" />
            {s.bici ? (
              <>
                <Dato valor={`${s.bici.vatios_medios} W`} etiqueta="vatios medios" />
                <Dato valor={s.bici.kcal_bici !== null ? formatearNumero(s.bici.kcal_bici) : '—'} etiqueta="kcal de la bici" />
              </>
            ) : (
              <>
                <Dato valor={formatearNumero(Math.round(kgMovidos(s)))} etiqueta="kg movidos" />
                <Dato valor={s.series.length} etiqueta={s.series.length === 1 ? 'serie' : 'series'} />
              </>
            )}
          </div>
          <div>
            <p className="mb-1.5 px-1 text-[13px] font-medium text-zinc-500 uppercase">Cómo fue</p>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(ESFUERZO) as Esfuerzo[]).map((e) => (
                <button key={e} aria-pressed={s.esfuerzo === e} onClick={() => void esfuerzo(e)} className={`h-11 rounded-xl text-[15px] font-semibold ${s.esfuerzo === e ? 'bg-marca-600 text-white dark:bg-marca-500' : 'bg-zinc-100 dark:bg-zinc-800'}`}>
                  {ESFUERZO[e]}
                </button>
              ))}
            </div>
          </div>
          {s.series.length > 0 && (
            <div className="lista divide-y divide-zinc-200/80 bg-zinc-100 dark:divide-zinc-700 dark:bg-zinc-800">
              {s.series.map((x, i) => {
                const e = existeEjercicio(x.ejercicio) ? ejercicio(x.ejercicio) : null
                const corta = x.reps !== null ? x.reps < x.objetivo : x.segundos !== null && x.segundos < x.objetivo
                return (
                  <div key={i} className="fila">
                    <span className="min-w-0 flex-1 truncate text-[15px]">{e ? nombreConVariante(e, x.variante) : x.ejercicio}</span>
                    <span className={`cifras text-[15px] ${corta ? 'text-[#FF9500]' : ''}`}>
                      {x.reps !== null ? `${x.reps}` : `${x.segundos} s`}
                      {x.objetivo && s.plantilla !== PRUEBA.id ? ` de ${x.objetivo}` : ''}
                      {x.kg ? `, ${x.kg} kg` : ''}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
          <button className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-zinc-100 text-[17px] text-[#FF3B30] dark:bg-zinc-800 dark:text-[#FF453A]" onClick={() => void borrar()}>
            <Trash2 className="size-5" /> Borrar sesión
          </button>
        </div>
      )}
    </Hoja>
  )
}
