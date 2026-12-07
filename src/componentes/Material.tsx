/**
 * Material de fuerza (v0.6.0): pesa rusa, mancuerna regulable o sin pesa. Editor de la mancuerna (mínimo, máximo
 * y escalón) y cambio de material con su confirmación, compartidos por Entrenar, Ajustes y el primer uso.
 */
import { useState } from 'react'
import { intentar } from '../datos/ProveedorDatos'
import { cambiarMaterial } from '../datos/operaciones'
import { formatearPesa } from '../lib/formato'
import { MANCUERNA_MAX, MANCUERNA_POR_DEFECTO, PASOS_MANCUERNA, pesosMancuerna, rangoMancuerna, textoMancuerna as textoPesos } from '../lib/pesas'
import { programaDeNivel } from '../lib/programas'
import type { Material, Perfil } from '../lib/tipos'
import { Chip, Contador } from './comunes'
import { Hoja, useInterfaz } from './Interfaz'

export const NOMBRE_MATERIAL: Record<Material, string> = { cuerpo: 'Sin pesa', mancuerna: 'Mancuerna', pesa: 'Pesa rusa' }

/** Opciones del control segmentado, de menos a más material */
export const OPCIONES_MATERIAL: [Material, string][] = [
  ['cuerpo', NOMBRE_MATERIAL.cuerpo],
  ['mancuerna', NOMBRE_MATERIAL.mancuerna],
  ['pesa', NOMBRE_MATERIAL.pesa],
]

/** Qué se hace con cada material, en una frase */
export const TEXTO_MATERIAL: Record<Material, string> = {
  cuerpo: 'Calistenia: ejercicios con tu peso, sin saltos.',
  mancuerna: 'Mancuerna regulable alternando con ejercicios sin pesa. Cada ejercicio usa su peso y sube cuando te sale con margen.',
  pesa: 'Pesa rusa alternando con ejercicios sin pesa.',
}

/** «De 10 a 15 kg, de 2,5 en 2,5» */
export function textoMancuerna(pesos: number[]): string {
  const t = textoPesos(pesos)
  return t.charAt(0).toUpperCase() + t.slice(1)
}

/** Mínimo, máximo y escalón de la mancuerna, con los pesos que salen */
export function EditorMancuerna({ pesos, onCambio }: { pesos: number[]; onCambio: (p: number[]) => void }) {
  const r = pesos.length ? rangoMancuerna(pesos) : MANCUERNA_POR_DEFECTO
  const poner = (c: Partial<typeof r>) => {
    const n = { ...r, ...c }
    if (c.min !== undefined && n.max < n.min) n.max = n.min
    if (c.max !== undefined && n.min > n.max) n.min = n.max
    const lista = pesosMancuerna(n.min, n.max, n.paso)
    if (lista.length) onCambio(lista)
  }
  const lista = pesos.length ? pesos : pesosMancuerna(r.min, r.max, r.paso)
  return (
    <div className="space-y-4">
      <div>
        <p className="mb-1 text-[15px]">Lo más ligero</p>
        <Contador valor={r.min} onCambio={(v) => poner({ min: v })} min={0.5} max={MANCUERNA_MAX} paso={0.5} etiqueta="kilos mínimos de la mancuerna" unidad="kg" />
      </div>
      <div>
        <p className="mb-1 text-[15px]">Lo más pesado</p>
        <Contador valor={r.max} onCambio={(v) => poner({ max: v })} min={0.5} max={MANCUERNA_MAX} paso={0.5} etiqueta="kilos máximos de la mancuerna" unidad="kg" />
      </div>
      <div>
        <p className="mb-2 text-[15px]">De cuánto en cuánto sube</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Escalón de la mancuerna">
          {PASOS_MANCUERNA.map((k) => (
            <Chip key={k} activo={Math.abs(r.paso - k) < 1e-9} onClick={() => poner({ paso: k })}>
              {formatearPesa(k)} kg
            </Chip>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-1.5 text-[13px] text-zinc-500">Pesos que usará la app</p>
        <div className="flex flex-wrap gap-1.5">
          {lista.map((k) => (
            <span key={k} className="cifras rounded-lg bg-zinc-100 px-2 py-1 text-[15px] dark:bg-zinc-800">
              {formatearPesa(k)}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

/** Hoja para indicar o cambiar la mancuerna */
export function HojaMancuerna({ abierta, inicial, boton = 'Guardar', onCerrar, onGuardar }: { abierta: boolean; inicial: number[]; boton?: string; onCerrar: () => void; onGuardar: (pesos: number[]) => void }) {
  const deInicio = () => (inicial.length ? inicial : pesosMancuerna(MANCUERNA_POR_DEFECTO.min, MANCUERNA_POR_DEFECTO.max, MANCUERNA_POR_DEFECTO.paso))
  const [pesos, setPesos] = useState<number[]>(deInicio)
  // Cada vez que se abre, empieza por lo guardado (lo cambiado sin guardar no se queda)
  const [abiertaAntes, setAbiertaAntes] = useState(abierta)
  if (abierta !== abiertaAntes) {
    setAbiertaAntes(abierta)
    if (abierta) setPesos(deInicio())
  }
  return (
    <Hoja abierta={abierta} titulo="Tu mancuerna" onCerrar={onCerrar}>
      <div className="space-y-5">
        <p className="text-[15px] text-zinc-500">Mancuerna regulable: indica lo más ligero y lo más pesado que puedes montar y de cuánto en cuánto cambia.</p>
        <EditorMancuerna pesos={pesos} onCambio={setPesos} />
        <button className="boton-primario h-12 w-full rounded-xl text-[17px]" disabled={!pesos.length} onClick={() => onGuardar(pesos)}>
          {boton}
        </button>
      </div>
    </Hoja>
  )
}

/** Cambio de material con confirmación: el programa pasa al del nivel con ese material, desde el principio */
export function useCambiarMaterial(perfil: Perfil) {
  const { avisar, confirmar } = useInterfaz()
  return async (m: Material, kilos: { pesas?: number[]; mancuerna?: number[] } = {}): Promise<boolean> => {
    if (m === perfil.material) {
      const error = await intentar((d) => cambiarMaterial(d, m, undefined, kilos), 'Kilos del material')
      if (error) avisar(error)
      return !error
    }
    const prog = programaDeNivel(perfil.nivel, m)
    const ok = await confirmar({
      titulo: { pesa: 'Entrenar con pesa rusa', mancuerna: 'Entrenar con mancuerna', cuerpo: 'Entrenar sin pesa' }[m],
      texto: `Tu programa pasa a «${prog.nombre}», desde la primera sesión. Lo ya hecho se queda en el historial.`,
      aceptar: 'Cambiar',
    })
    if (!ok) return false
    const error = await intentar((d) => cambiarMaterial(d, m, undefined, kilos), `Material: ${NOMBRE_MATERIAL[m].toLowerCase()}`)
    if (error) {
      avisar(error)
      return false
    }
    avisar(`Programa: ${prog.nombre}`)
    return true
  }
}
