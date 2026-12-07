import { useEffect, useState } from 'react'
import { intentarDeshacible, useDatos } from '../datos/ProveedorDatos'
import { apuntarPeso } from '../datos/operaciones'
import { hoyIso, sumarDias } from '../lib/fechas'
import { formatearKg, leerNumero } from '../lib/formato'
import { novedadPeso } from '../lib/logros'
import { ultimoPeso } from '../lib/peso'
import { Segmentado, Hoja, useInterfaz } from './Interfaz'

type Medida = 'cintura' | 'cadera' | 'pecho'
const MEDIDAS: [Medida, string, number][] = [
  ['cintura', 'Cintura', 40],
  ['cadera', 'Cadera', 50],
  ['pecho', 'Pecho', 50],
]
const VACIAS: Record<Medida, string> = { cintura: '', cadera: '', pecho: '' }

/** Apuntar el peso de hoy (o de ayer), con las medidas opcionales: cintura, cadera y pecho (v0.7.0) */
export function HojaPeso({ abierta, onCerrar }: { abierta: boolean; onCerrar: () => void }) {
  const db = useDatos()
  const { avisar } = useInterfaz()
  const [dia, setDia] = useState<'hoy' | 'ayer'>('hoy')
  const [kg, setKg] = useState('')
  const [medidas, setMedidas] = useState(VACIAS)
  useEffect(() => {
    if (!abierta) return
    const u = ultimoPeso(db.pesadas)
    setKg(u ? String(u.kg).replace('.', ',') : '')
    setMedidas(VACIAS)
    setDia('hoy')
    // Solo al abrir
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [abierta])
  const valor = leerNumero(kg)
  const leer = (m: Medida) => (medidas[m].trim() ? leerNumero(medidas[m]) : null)
  const medidasValidas = MEDIDAS.every(([m, , min]) => !medidas[m].trim() || ((leer(m) ?? 0) >= min && (leer(m) ?? 0) <= 250))
  const valido = valor !== null && valor >= 30 && valor <= 300 && medidasValidas
  const guardar = async () => {
    if (!valido || valor === null) return
    const fecha = dia === 'hoy' ? hoyIso() : sumarDias(hoyIso(), -1)
    const pesada = { fecha, kg: valor, cintura: leer('cintura'), cadera: leer('cadera'), pecho: leer('pecho') }
    // Hito o logro que trae esta pesada (v0.6.0)
    let novedad: string | null = null
    try {
      novedad = novedadPeso(db, apuntarPeso(db, pesada), hoyIso())
    } catch {
      // lo dirá el guardado
    }
    const { error, deshacer } = await intentarDeshacible((d) => apuntarPeso(d, pesada), 'Peso apuntado')
    if (error) return avisar(error)
    onCerrar()
    avisar(novedad ? `${formatearKg(valor)} apuntados. ${novedad}` : `${formatearKg(valor)} apuntados`, { texto: 'Deshacer', fn: () => void deshacer() }, novedad ? 6000 : undefined)
  }
  return (
    <Hoja
      abierta={abierta}
      titulo="Apuntar peso"
      onCerrar={onCerrar}
      acciones={
        <button className="boton-primario h-12 w-full rounded-xl text-[17px]" disabled={!valido} onClick={() => void guardar()}>
          Guardar
        </button>
      }
    >
      <div className="space-y-4">
        <Segmentado
          etiqueta="Día"
          valor={dia}
          onCambio={setDia}
          opciones={[
            ['hoy', 'Hoy'],
            ['ayer', 'Ayer'],
          ]}
        />
        <label className="block text-center">
          <span className="sr-only">Peso en kg</span>
          <input
            inputMode="decimal"
            autoFocus
            value={kg}
            onChange={(e) => setKg(e.target.value)}
            className="cifras w-40 bg-transparent text-center text-6xl font-semibold outline-none"
            placeholder="0,0"
            onKeyDown={(e) => e.key === 'Enter' && void guardar()}
          />
          <span className="ml-1 text-2xl text-zinc-500">kg</span>
        </label>
        <div>
          <div className="lista divide-y divide-zinc-200/80 dark:divide-zinc-800">
            {MEDIDAS.map(([m, nombre]) => (
              <label key={m} className="fila">
                <span className="flex-1 text-[17px]">{nombre}</span>
                <input
                  inputMode="decimal"
                  value={medidas[m]}
                  onChange={(e) => setMedidas((x) => ({ ...x, [m]: e.target.value }))}
                  placeholder="cm"
                  className="w-20 bg-transparent text-right text-[17px] outline-none placeholder:text-zinc-400"
                  aria-label={`${nombre} en cm`}
                />
              </label>
            ))}
          </div>
          <p className="mt-1.5 px-4 text-[13px] text-zinc-500">Medidas opcionales, cada 2 semanas, con la cinta a la altura del ombligo, la parte más ancha de la cadera y la del pecho.</p>
        </div>
        <p className="text-[13px] text-zinc-500">Mejor por la mañana, en ayunas y siempre en las mismas condiciones. Si ya habías apuntado ese día, se sustituye.</p>
      </div>
    </Hoja>
  )
}
