import { BicepsFlexed, Bike, Check, ChevronRight, Flame, Lock, MessageSquareText, Settings, Share, Trash2, Trophy } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BarraNavegacion, Dato, Encabezado, Grupo } from '../componentes/comunes'
import { GraficoBarras } from '../componentes/graficos'
import { iconoFuerza, IconoPesa } from '../componentes/iconos'
import { HojaClaude } from '../componentes/HojaClaude'
import { FilaInterruptor, Hoja, Segmentado, useInterfaz } from '../componentes/Interfaz'
import { useHoy } from '../componentes/useHoy'
import { intentar, intentarDeshacible, useDatos } from '../datos/ProveedorDatos'
import { borrarSesion, cambiarEsfuerzo } from '../datos/operaciones'
import { semanasComida, textoAlimentacion } from '../lib/alimentacion'
import { compartirArchivo } from '../lib/compartir'
import { ejercicio, existeEjercicio, nombreConVariante } from '../lib/ejercicios'
import { comparativaPruebas, resumenMes, textoAnalisis, textoValor } from '../lib/evolucion'
import { diaLargo, fechaCorta, hora, sumarMeses } from '../lib/fechas'
import { formatearCambioKg, formatearDuracion, formatearKg, formatearNumero, formatearPesa } from '../lib/formato'
import { cifrasImagen, imagenResumenMes } from '../lib/imagenMes'
import { calcularLogros, type Logro } from '../lib/logros'
import { nombreFuerza } from '../lib/plan'
import { esPrueba, materialDePlantilla, plantilla } from '../lib/programas'
import { registrar } from '../lib/registro'
import { fraseSemana, kgMovidos, racha, semanas, type ResumenSemana } from '../lib/semana'
import type { Esfuerzo, Sesion } from '../lib/tipos'

const ESFUERZO: Record<Esfuerzo, string> = { facil: 'Fácil', bien: 'Bien', duro: 'Duro' }

/** Los tres últimos logros y el acceso a todos (v0.6.0) */
function ResumenLogros({ logros, onVer }: { logros: Logro[]; onVer: () => void }) {
  const hechos = logros.filter((l) => l.fecha).sort((a, b) => b.fecha!.localeCompare(a.fecha!))
  return (
    <Grupo titulo="Logros">
      {hechos.slice(0, 3).map((l) => (
        <FilaLogro key={l.id} logro={l} />
      ))}
      <button className="fila active:bg-zinc-100 dark:active:bg-zinc-800" onClick={onVer}>
        <span className="flex-1 text-left text-[17px] text-marca-700 dark:text-marca-500">Ver todos</span>
        <span className="text-[17px] text-zinc-500">
          {hechos.length} de {logros.length}
        </span>
        <ChevronRight className="size-5 shrink-0 text-zinc-300 dark:text-zinc-600" strokeWidth={2.25} />
      </button>
    </Grupo>
  )
}

function FilaLogro({ logro: l }: { logro: Logro }) {
  return (
    <div className="fila">
      <span className={`grid size-[30px] shrink-0 place-items-center rounded-[8px] ${l.fecha ? 'bg-[#FF9500] text-white' : 'bg-zinc-200 text-zinc-400 dark:bg-zinc-800 dark:text-zinc-500'}`}>
        {l.fecha ? <Trophy className="size-[18px]" strokeWidth={2} /> : <Lock className="size-4" strokeWidth={2} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block text-[17px] ${l.fecha ? '' : 'text-zinc-500'}`}>{l.titulo}</span>
        <span className="block text-[13px] text-zinc-500">{l.fecha ? diaLargo(l.fecha) : l.como}</span>
      </span>
    </div>
  )
}

/** Todos los logros: los conseguidos, del más reciente al más antiguo, y los que faltan */
export function Logros() {
  const db = useDatos()
  const hoy = useHoy()
  const logros = useMemo(() => calcularLogros(db, hoy), [db, hoy])
  const hechos = logros.filter((l) => l.fecha).sort((a, b) => b.fecha!.localeCompare(a.fecha!))
  const faltan = logros.filter((l) => !l.fecha)
  return (
    <div className="mx-auto max-w-lg">
      <BarraNavegacion titulo="Logros" atras="Progreso" inicio="/progreso" />
      {hechos.length > 0 && (
        <Grupo titulo={`Conseguidos, ${hechos.length} de ${logros.length}`}>
          {hechos.map((l) => (
            <FilaLogro key={l.id} logro={l} />
          ))}
        </Grupo>
      )}
      {faltan.length > 0 && (
        <Grupo titulo="Por conseguir" pie="Se calculan con lo que tienes guardado: si borras una sesión o una pesada, el logro puede volver a faltar.">
          {faltan.map((l) => (
            <FilaLogro key={l.id} logro={l} />
          ))}
        </Grupo>
      )}
    </div>
  )
}

export function Progreso() {
  const db = useDatos()
  const hoy = useHoy()
  const navegar = useNavigate()
  const [medida, setMedida] = useState<'kcal' | 'minutos'>('kcal')
  const [semanaAbierta, setSemanaAbierta] = useState<ResumenSemana | null>(null)
  const [sesionAbierta, setSesionAbierta] = useState<string | null>(null)
  const [claude, setClaude] = useState(false)
  const lista = useMemo(() => semanas(db, hoy, 12), [db, hoy])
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
  const pruebas = db.sesiones.filter((s) => esPrueba(s.plantilla)).sort((a, b) => b.inicio.localeCompare(a.inicio))
  const avance = useMemo(() => comparativaPruebas(db.sesiones), [db.sesiones])
  const logros = useMemo(() => calcularLogros(db, hoy), [db, hoy])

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

      {total > 0 && <ResumenLogros logros={logros} onVer={() => navegar('/progreso/logros')} />}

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
                { nombre: { pesa: 'Pesa y cuerpo', mancuerna: 'Mancuerna y cuerpo', cuerpo: 'Fuerza' }[db.perfil?.material ?? 'pesa'], color: 'var(--serie-pesas)' },
                { nombre: 'Bici', color: 'var(--serie-bici)' },
              ]}
            />
          </section>

          <TarjetaMes hoy={hoy} />

          <Grupo>
            <button className="fila active:bg-zinc-100 dark:active:bg-zinc-800" onClick={() => setClaude(true)}>
              <MessageSquareText className="size-6 shrink-0 text-marca-600 dark:text-marca-500" strokeWidth={1.75} />
              <span className="min-w-0 flex-1 text-left">
                <span className="block text-[17px]">Analizar con Claude</span>
                <span className="block text-[13px] text-zinc-500">Tus últimas 8 semanas en texto, para pedir consejo</span>
              </span>
            </button>
          </Grupo>

          <ComidaSemanas hoy={hoy} />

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
              {avance.length > 0 && (
                <div className="px-4 py-3">
                  <p className="mb-1 text-[13px] text-zinc-500">De la primera prueba a la última</p>
                  {avance.map((a) => (
                    <p key={a.ejercicio} className="flex justify-between text-[15px]">
                      <span>{ejercicio(a.ejercicio).nombre}</span>
                      <span className={`cifras font-semibold ${a.ultima > a.primera ? 'text-[#248a3d] dark:text-[#30d158]' : ''}`}>
                        {textoValor(a.primera, a.segundos)} a {textoValor(a.ultima, a.segundos)}
                      </span>
                    </p>
                  ))}
                </div>
              )}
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
                  {r.kg ? <IconoPesa className="size-5 shrink-0 text-[var(--serie-pesas)]" /> : <BicepsFlexed className="size-5 shrink-0 text-[var(--serie-pesas)]" />}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px]">{nombreConVariante(ejercicio(r.ejercicio), r.variante)}</span>
                    <span className="block text-[13px] text-zinc-500">{fechaCorta(r.fecha)}</span>
                  </span>
                  <span className="cifras text-[17px] font-semibold">
                    {r.segundos ? `${r.valor} s` : r.valor}
                    {r.kg ? ` × ${formatearPesa(r.kg)} kg` : ''}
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
        <>
          <div className="tarjeta mb-5 text-center text-[15px] text-zinc-500">Aquí verás tus semanas, tus marcas y el historial cuando hagas la primera sesión.</div>
          <ComidaSemanas hoy={hoy} />
        </>
      )}

      <Hoja abierta={!!semanaAbierta} titulo={semanaAbierta ? `Semana del ${fechaCorta(semanaAbierta.lunes)}` : ''} onCerrar={() => setSemanaAbierta(null)} listo="Listo">
        {semanaAbierta && (
          <div className="space-y-4">
            <p className="text-[15px]">{fraseSemana(semanaAbierta)}.</p>
            <div className="tarjeta grid grid-cols-3 gap-3 bg-zinc-100 dark:bg-zinc-800">
              <Dato valor={`${semanaAbierta.pesas} de ${semanaAbierta.objetivoPesas}`} etiqueta={nombreFuerza(db.perfil)} />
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
      <HojaAnalisis abierta={claude} hoy={hoy} onCerrar={() => setClaude(false)} />
    </div>
  )
}

/** Comida y ayuno por semanas (v0.9.0): medias de los días apuntados enteros y ayunos cumplidos */
function ComidaSemanas({ hoy }: { hoy: string }) {
  const db = useDatos()
  const [claude, setClaude] = useState(false)
  const lista = useMemo(() => semanasComida(db, hoy, 4), [db, hoy])
  if (!lista.length) return null
  return (
    <>
      <Grupo titulo="Comida y ayuno" pie="Medias de los días apuntados enteros: los días a medias no cuentan.">
        {lista.map((s) => {
          const partes = [
            s.proteinas !== null ? `${formatearNumero(s.proteinas)}${s.objetivoProteinas ? ` de ${formatearNumero(s.objetivoProteinas)}` : ''} g de proteína` : null,
            s.dias ? `${s.dias} ${s.dias === 1 ? 'día apuntado' : 'días apuntados'}` : 'sin días apuntados enteros',
            s.ayunos && s.ayunos.programados ? `ayunos: ${s.ayunos.cumplidos} de ${s.ayunos.programados}` : null,
          ].filter(Boolean)
          return (
            <div key={s.lunes} className="fila">
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-medium">Semana del {fechaCorta(s.lunes)}</span>
                <span className="block text-[13px] text-zinc-500">{partes.join(', ')}</span>
              </span>
              {s.kcal !== null && (
                <span className="cifras shrink-0 text-right">
                  <span className="block text-[17px] font-semibold">{formatearNumero(s.kcal)} kcal</span>
                  {s.objetivoKcal !== null && <span className="block text-[12px] text-zinc-500">de {formatearNumero(s.objetivoKcal)}</span>}
                </span>
              )}
            </div>
          )
        })}
        <button className="fila active:bg-zinc-100 dark:active:bg-zinc-800" onClick={() => setClaude(true)}>
          <MessageSquareText className="size-6 shrink-0 text-marca-600 dark:text-marca-500" strokeWidth={1.75} />
          <span className="min-w-0 flex-1 text-left">
            <span className="block text-[17px]">Analizar mi alimentación con Claude</span>
            <span className="block text-[13px] text-zinc-500">2 o 4 semanas: medias, lo que más repites, ayuno, entrenos y peso</span>
          </span>
        </button>
      </Grupo>
      <HojaAlimentacion abierta={claude} hoy={hoy} onCerrar={() => setClaude(false)} />
    </>
  )
}

function HojaAlimentacion({ abierta, hoy, onCerrar }: { abierta: boolean; hoy: string; onCerrar: () => void }) {
  const db = useDatos()
  const [semanas, setSemanas] = useState<2 | 4>(2)
  const [conPeso, setConPeso] = useState(true)
  const texto = useMemo(() => (abierta ? textoAlimentacion(db, semanas, hoy, conPeso) : ''), [abierta, db, semanas, hoy, conPeso])
  return (
    <HojaClaude
      abierta={abierta}
      titulo="Analizar mi alimentación"
      texto={texto}
      nota="Este es el texto que se envía: lo que comes, el ayuno y los entrenos. No lleva tu nombre, edad, altura ni sexo; el peso, solo si lo dejas activado."
      opciones={
        <>
          <div className="p-3">
            <Segmentado
              etiqueta="Semanas"
              valor={String(semanas) as '2' | '4'}
              onCambio={(v) => setSemanas(v === '4' ? 4 : 2)}
              opciones={[
                ['2', '2 semanas'],
                ['4', '4 semanas'],
              ]}
            />
          </div>
          <FilaInterruptor texto="Incluir el peso" activo={conPeso} onCambio={setConPeso} />
        </>
      }
      tituloCompartir="Mi alimentación"
      evento="Analizar alimentación con Claude"
      onCerrar={onCerrar}
    />
  )
}

/** Resumen del mes en curso o del anterior, con imagen para compartir */
function TarjetaMes({ hoy }: { hoy: string }) {
  const db = useDatos()
  const { avisar } = useInterfaz()
  const [cual, setCual] = useState<'este' | 'pasado'>(() => (Number(hoy.slice(8, 10)) <= 5 ? 'pasado' : 'este'))
  const [conPeso, setConPeso] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const mes = (cual === 'este' ? hoy : sumarMeses(hoy, -1)).slice(0, 7)
  const r = useMemo(() => resumenMes(db, mes, hoy), [db, mes, hoy])
  const nf = nombreFuerza(db.perfil)
  // La imagen se prepara antes del toque: Safari solo abre la hoja de compartir justo después de tocar, y
  // generarla en el toque podía hacer que acabara en una descarga (v0.5.1)
  const [lista, setLista] = useState<{ r: typeof r; conPeso: boolean; blob: Blob } | null>(null)
  // Un segundo después de entrar, para que la pantalla aparezca sin esperar al dibujo (v0.7.1)
  useEffect(() => {
    let vigente = true
    const t = window.setTimeout(() => {
      imagenResumenMes(r, { conPeso, nombreFuerza: nf }).then(
        (blob) => vigente && setLista({ r, conPeso, blob }),
        () => undefined,
      )
    }, 1000)
    return () => {
      vigente = false
      window.clearTimeout(t)
    }
  }, [r, conPeso, nf])
  const compartir = async () => {
    setOcupado(true)
    try {
      const blob = lista?.r === r && lista.conPeso === conPeso ? lista.blob : await imagenResumenMes(r, { conPeso, nombreFuerza: nf })
      const res = await compartirArchivo(blob, `PuchiGym ${mes}.png`, `Resumen de ${r.nombre}`)
      registrar('info', `Resumen del mes: ${res}`, { sesiones: r.sesiones })
    } catch (e) {
      registrar('error', 'No se ha podido crear la imagen del mes', String(e))
      avisar('No se ha podido crear la imagen')
    } finally {
      setOcupado(false)
    }
  }
  return (
    <section className="tarjeta mb-5 space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[17px] font-semibold">Resumen del mes</h2>
        <p className="text-[13px] text-zinc-500">{r.nombre.charAt(0).toUpperCase() + r.nombre.slice(1)}</p>
      </div>
      <Segmentado
        etiqueta="Mes"
        valor={cual}
        onCambio={setCual}
        opciones={[
          ['este', 'Este mes'],
          ['pasado', 'Mes pasado'],
        ]}
      />
      <div className="grid grid-cols-2 gap-x-3 gap-y-2">
        {cifrasImagen(r, nf).map((c) => (
          <div key={c.texto}>
            <p className="cifras text-[20px] font-semibold">{c.valor}</p>
            <p className="text-[13px] text-zinc-500">{c.texto}</p>
          </div>
        ))}
      </div>
      {r.mejoras.length > 0 && (
        <div className="text-[15px]">
          <p className="text-[13px] text-zinc-500">Mejoras del mes</p>
          {r.mejoras.slice(0, 3).map((m) => (
            <p key={m.ejercicio}>
              {ejercicio(m.ejercicio).nombre}: de {textoValor(m.antes, m.segundos)} a {textoValor(m.ahora, m.segundos)}
            </p>
          ))}
        </div>
      )}
      {r.pesoInicio !== null && r.pesoFin !== null && (
        <p className="text-[15px]">
          Peso medio: {formatearKg(r.pesoInicio)} a {formatearKg(r.pesoFin)}, {formatearCambioKg(r.pesoFin - r.pesoInicio)}
        </p>
      )}
      <div className="-mx-4 border-t border-zinc-200 dark:border-zinc-800">
        <FilaInterruptor texto="Incluir el peso en la imagen" activo={conPeso} onCambio={setConPeso} />
      </div>
      <button className="boton-secundario flex h-11 w-full items-center justify-center gap-2 rounded-xl" disabled={ocupado || r.sesiones === 0} onClick={() => void compartir()}>
        <Share className="size-5" /> Compartir imagen
      </button>
    </section>
  )
}

/** Largo máximo del texto que se manda en el enlace de claude.ai; si pasa, se copia y se abre Claude vacío */
function HojaAnalisis({ abierta, hoy, onCerrar }: { abierta: boolean; hoy: string; onCerrar: () => void }) {
  const db = useDatos()
  const [conPeso, setConPeso] = useState(true)
  const texto = useMemo(() => (abierta ? textoAnalisis(db, hoy, conPeso) : ''), [abierta, db, hoy, conPeso])
  return (
    <HojaClaude
      abierta={abierta}
      titulo="Analizar con Claude"
      texto={texto}
      nota="Este es el texto que se envía. No lleva tu nombre ni fechas de nacimiento; el peso, solo si lo dejas activado."
      opciones={<FilaInterruptor texto="Incluir el peso" activo={conPeso} onCambio={setConPeso} />}
      tituloCompartir="Mi progreso en PuchiGym"
      evento="Analizar con Claude"
      onCerrar={onCerrar}
    />
  )
}

/** Pesa rusa o mancuerna si la sesión la usó; si no, el brazo */
function IconoSesion({ s }: { s: Sesion }) {
  const p = plantilla(s.plantilla)
  const grupos = new Set(s.series.map((x) => (existeEjercicio(x.ejercicio) ? ejercicio(x.ejercicio).grupo : 'cuerpo')))
  const I = iconoFuerza(grupos.has('pesa') ? 'pesa' : grupos.has('mancuerna') ? 'mancuerna' : p ? materialDePlantilla(p) : 'pesa')
  return <I className="size-5" />
}

function FilaSesion({ s, onClick }: { s: Sesion; onClick: () => void }) {
  return (
    <button className="fila active:bg-zinc-100 dark:active:bg-zinc-800" onClick={onClick}>
      <span className={`grid size-9 shrink-0 place-items-center rounded-[10px] text-white ${s.tipo === 'bici' ? 'bg-[var(--serie-bici)]' : 'bg-[var(--serie-pesas)]'}`}>
        {s.tipo === 'bici' ? <Bike className="size-5" /> : <IconoSesion s={s} />}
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
                      {x.objetivo && !esPrueba(s.plantilla) ? ` de ${x.objetivo}` : ''}
                      {x.kg ? `, ${formatearPesa(x.kg)} kg` : ''}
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
