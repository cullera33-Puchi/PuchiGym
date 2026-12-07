import { useEffect, useState } from 'react'
import { intentarDeshacible, useDatos } from '../datos/ProveedorDatos'
import { apuntarPeso } from '../datos/operaciones'
import { hoyIso, sumarDias } from '../lib/fechas'
import { formatearKg, leerNumero } from '../lib/formato'
import { ultimoPeso } from '../lib/peso'
import { Segmentado, Hoja, useInterfaz } from './Interfaz'

/** Apuntar el peso de hoy (o de ayer), con la cintura opcional */
export function HojaPeso({ abierta, onCerrar }: { abierta: boolean; onCerrar: () => void }) {
  const db = useDatos()
  const { avisar } = useInterfaz()
  const [dia, setDia] = useState<'hoy' | 'ayer'>('hoy')
  const [kg, setKg] = useState('')
  const [cintura, setCintura] = useState('')
  useEffect(() => {
    if (!abierta) return
    const u = ultimoPeso(db.pesadas)
    setKg(u ? String(u.kg).replace('.', ',') : '')
    setCintura('')
    setDia('hoy')
    // Solo al abrir
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [abierta])
  const valor = leerNumero(kg)
  const valorCintura = cintura.trim() ? leerNumero(cintura) : null
  const valido = valor !== null && valor >= 30 && valor <= 300 && (!cintura.trim() || valorCintura !== null)
  const guardar = async () => {
    if (!valido || valor === null) return
    const fecha = dia === 'hoy' ? hoyIso() : sumarDias(hoyIso(), -1)
    const { error, deshacer } = await intentarDeshacible((d) => apuntarPeso(d, { fecha, kg: valor, cintura: valorCintura }), 'Peso apuntado')
    if (error) return avisar(error)
    onCerrar()
    avisar(`${formatearKg(valor)} apuntados`, { texto: 'Deshacer', fn: () => void deshacer() })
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
        <label className="fila lista">
          <span className="flex-1">
            <span className="block text-[17px]">Cintura</span>
            <span className="block text-[13px] text-zinc-500">Opcional, cada 2 semanas</span>
          </span>
          <input inputMode="decimal" value={cintura} onChange={(e) => setCintura(e.target.value)} placeholder="cm" className="w-20 bg-transparent text-right text-[17px] outline-none placeholder:text-zinc-400" aria-label="Cintura en cm" />
        </label>
        <p className="text-[13px] text-zinc-500">Mejor por la mañana, en ayunas y siempre en las mismas condiciones. Si ya habías apuntado ese día, se sustituye.</p>
      </div>
    </Hoja>
  )
}
