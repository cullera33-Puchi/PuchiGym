import { HeartPulse, Volume2 } from 'lucide-react'
import { useState } from 'react'
import { Chip, Contador } from '../componentes/comunes'
import { IconoPesa } from '../componentes/iconos'
import { Segmentado, useInterfaz } from '../componentes/Interfaz'
import { EditorMancuerna, OPCIONES_MATERIAL } from '../componentes/Material'
import { intentar } from '../datos/ProveedorDatos'
import { apuntarPeso, guardarPerfil } from '../datos/operaciones'
import { MINUTOS_SEMANA } from '../datos/archivo'
import { Figura } from '../figuras/Figura'
import { ejercicio, NOMBRE_NIVEL } from '../lib/ejercicios'
import { hoyIso, INICIALES, NOMBRES_DIA } from '../lib/fechas'
import { leerNumero } from '../lib/formato'
import { MANCUERNA_POR_DEFECTO, pesosMancuerna } from '../lib/pesas'
import { MUSICA_VACIA } from '../lib/musica'
import { registrar } from '../lib/registro'
import { programaDeNivel } from '../lib/programas'
import { diasDobles } from '../lib/plan'
import type { DiaSemana, Material, Nivel, Perfil } from '../lib/tipos'

const PESAS = [4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 28, 32]
const NIVELES: { n: Nivel; texto: string }[] = [
  { n: 'principiante', texto: 'Empiezo o hace tiempo que no entreno' },
  { n: 'intermedio', texto: 'Entreno con pesa rusa y domino los básicos' },
  { n: 'avanzado', texto: 'Llevo tiempo y hago ejercicios a una mano' },
]

/** Primer uso: en cinco pasos cortos, lo necesario para proponer el plan */
export function PrimerUso() {
  const { avisar } = useInterfaz()
  const [paso, setPaso] = useState(0)
  const [nivel, setNivel] = useState<Nivel>('principiante')
  const [pesas, setPesas] = useState<number[]>([])
  const [material, setMaterial] = useState<Material>('pesa')
  const [mancuerna, setMancuerna] = useState<number[]>(() => pesosMancuerna(MANCUERNA_POR_DEFECTO.min, MANCUERNA_POR_DEFECTO.max, MANCUERNA_POR_DEFECTO.paso))
  const [flexiones, setFlexiones] = useState(ejercicio('flexiones').inicial ?? 2)
  const [sesPesas, setSesPesas] = useState(3)
  const [sesBici, setSesBici] = useState(2)
  const [diasPesas, setDiasPesas] = useState<DiaSemana[]>([0, 2, 4])
  const [diasBici, setDiasBici] = useState<DiaSemana[]>([1, 5])
  const [peso, setPeso] = useState('')
  const [objetivo, setObjetivo] = useState('')
  const [vatios, setVatios] = useState(80)
  const [guardando, setGuardando] = useState(false)

  const alternarDia = (lista: DiaSemana[], d: DiaSemana) => (lista.includes(d) ? lista.filter((x) => x !== d) : [...lista, d].sort())
  const kg = leerNumero(peso)
  const kgObjetivo = objetivo.trim() ? leerNumero(objetivo) : null

  const dobles = sesPesas > 0 && sesBici > 0 ? diasDobles({ dias_pesas: diasPesas, dias_bici: diasBici }) : 0
  const caben = sesPesas + sesBici <= 7 + dobles
  const puedeSeguir = [true, material === 'pesa' ? pesas.length > 0 : material === 'mancuerna' ? mancuerna.length > 0 : true, sesPesas + sesBici > 0, kg !== null && kg >= 30 && kg <= 300 && (objetivo.trim() === '' || (kgObjetivo !== null && kgObjetivo >= 30 && kgObjetivo <= 300)), true][paso]

  const terminar = async () => {
    setGuardando(true)
    const ahora = new Date().toISOString()
    const perfil: Perfil = {
      nivel,
      material,
      pesas: material === 'pesa' ? pesas : [],
      mancuerna: material === 'mancuerna' ? mancuerna : [],
      kg_mancuerna: {},
      mezclar_mancuerna: false,
      minutos_semana: MINUTOS_SEMANA,
      musica: { ...MUSICA_VACIA },
      descargas: [],
      ftp: null,
      sesiones_pesas: sesPesas,
      sesiones_bici: sesBici,
      dias_pesas: diasPesas,
      dias_bici: diasBici,
      programa_id: programaDeNivel(nivel, material).id,
      programa_desde: ahora,
      vatios_comodos: vatios,
      objetivo_kg: kgObjetivo,
      objetivo_fecha: null,
      variantes: { flexiones },
      descansos: {},
      molestias: [],
      progresion: {},
      sonido: true,
      voz: true,
      creado: ahora,
    }
    const error = await intentar((db) => apuntarPeso(guardarPerfil(db, perfil), { fecha: hoyIso(), kg: kg ?? 0, cintura: null }))
    setGuardando(false)
    if (error) return avisar(error)
    registrar('info', 'Primer uso completado', { nivel, material, pesas: material === 'pesa' ? pesas.length : 0, sesPesas, sesBici })
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div className="mb-4 flex gap-1.5" aria-label={`Paso ${paso + 1} de 5`}>
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className={`h-1 flex-1 rounded-full ${i <= paso ? 'bg-marca-600 dark:bg-marca-500' : 'bg-zinc-200 dark:bg-zinc-800'}`} />
        ))}
      </div>
      <div className="flex-1">
        {paso === 0 && (
          <div className="space-y-5">
            <div className="grid size-16 place-items-center rounded-[18px] bg-marca-600 text-white">
              <IconoPesa className="size-10" strokeWidth={1.8} />
            </div>
            <h1 className="text-[34px] leading-tight font-bold tracking-tight">Entrena en casa con PuchiGym</h1>
            <ul className="space-y-3 text-[17px] text-zinc-700 dark:text-zinc-300">
              <li>Rutinas con pesa rusa, mancuerna o solo con tu peso, sin saltos ni ruido.</li>
              <li>Sesiones de bici estática por vatios.</li>
              <li>Tu semana, las calorías y la evolución del peso.</li>
            </ul>
            <div className="tarjeta flex gap-3 text-[15px]">
              <HeartPulse className="size-6 shrink-0 text-[#FF3B30]" />
              <p className="text-zinc-700 dark:text-zinc-300">
                Si tienes alguna lesión o problemas de corazón o de tensión, consulta antes con tu médico. Si notas dolor, que no es lo mismo que cansancio, para el ejercicio. La técnica va antes que el peso.
              </p>
            </div>
            <p className="text-[13px] text-zinc-500">Todo se guarda solo en este iPhone. Nada sale de él salvo que exportes una copia.</p>
          </div>
        )}

        {paso === 1 && (
          <div className="space-y-6">
            <h1 className="text-[28px] leading-tight font-bold tracking-tight">Tu nivel y tu material</h1>
            <div className="lista divide-y divide-zinc-200/80 dark:divide-zinc-800" role="radiogroup" aria-label="Nivel">
              {NIVELES.map(({ n, texto }) => (
                <button key={n} role="radio" aria-checked={nivel === n} onClick={() => setNivel(n)} className="fila">
                  <span className="flex-1">
                    <span className="block text-[17px]">{NOMBRE_NIVEL[n]}</span>
                    <span className="block text-[13px] text-zinc-500">{texto}</span>
                  </span>
                  <span className={`grid size-6 place-items-center rounded-full border-2 ${nivel === n ? 'border-marca-600 bg-marca-600 dark:border-marca-500 dark:bg-marca-500' : 'border-zinc-300 dark:border-zinc-600'}`}>
                    {nivel === n && <span className="size-2 rounded-full bg-white" />}
                  </span>
                </button>
              ))}
            </div>
            <div className="space-y-3">
              <p className="text-[17px] font-semibold">¿Con qué vas a entrenar la fuerza?</p>
              <Segmentado<Material> etiqueta="Material" valor={material} onCambio={setMaterial} opciones={OPCIONES_MATERIAL} />
              {material === 'pesa' && (
                <>
                  <p className="text-[15px] text-zinc-500">¿Qué pesas rusas tienes?</p>
                  <div className="flex flex-wrap gap-2">
                    {PESAS.map((k) => (
                      <Chip key={k} activo={pesas.includes(k)} onClick={() => setPesas((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k].sort((a, b) => a - b)))}>
                        {k} kg
                      </Chip>
                    ))}
                  </div>
                </>
              )}
              {material === 'mancuerna' && (
                <>
                  <p className="text-[15px] text-zinc-500">Mancuerna regulable: lo más ligero y lo más pesado que puedes montar y de cuánto en cuánto cambia. Cuando tengas la pesa rusa, la cambias en Ajustes o en Entrenar.</p>
                  <EditorMancuerna pesos={mancuerna} onCambio={setMancuerna} />
                </>
              )}
              {material === 'cuerpo' && <p className="text-[13px] text-zinc-500">Empiezas con calistenia: ejercicios con tu peso, sin saltos. Cuando tengas la pesa, la añades en Ajustes o en Entrenar.</p>}
            </div>
            <div>
              <p className="mb-1 text-[17px] font-semibold">¿Qué flexiones te salen bien, al menos 6 seguidas?</p>
              <p className="mb-2 text-[13px] text-zinc-500">Si dudas, elige la más fácil. Se cambia en cualquier momento.</p>
              <div className="flex items-center gap-3">
                <Figura id="flexiones" className="size-20 shrink-0" />
                <div className="flex flex-wrap gap-2">
                  {(ejercicio('flexiones').variantes ?? []).slice(0, 4).map((v, i) => (
                    <Chip key={v} activo={flexiones === i} onClick={() => setFlexiones(i)}>
                      {v}
                    </Chip>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {paso === 2 && (
          <div className="space-y-6">
            <h1 className="text-[28px] leading-tight font-bold tracking-tight">Tu semana</h1>
            <p className="text-[15px] text-zinc-600 dark:text-zinc-400">Elige cuántas sesiones quieres y qué días te vienen mejor. Si un día no puedes, la app recoloca el resto de la semana.</p>
            <BloqueSemana titulo={{ pesa: 'Pesa y ejercicios sin pesa', mancuerna: 'Mancuerna y ejercicios sin pesa', cuerpo: 'Fuerza sin pesa' }[material]} nota="De 20 a 25 minutos" valor={sesPesas} onValor={setSesPesas} max={5} dias={diasPesas} onDia={(d) => setDiasPesas((l) => alternarDia(l, d))} />
            <BloqueSemana titulo="Bici estática" nota="De 20 a 30 minutos" valor={sesBici} onValor={setSesBici} max={4} dias={diasBici} onDia={(d) => setDiasBici((l) => alternarDia(l, d))} />
            {dobles > 0 && sesPesas > 0 && sesBici > 0 && (
              <p className="text-[13px] text-zinc-500">
                {dobles === 1 ? 'Un día' : `${dobles} días`} de {material === 'pesa' ? 'pesa' : 'fuerza'} y bici, marcado en los dos: primero {material === 'pesa' ? 'la pesa' : 'la fuerza'} y después la bici.
              </p>
            )}
            {!caben && (
              <p className="text-[13px] text-[#FF3B30]">
                Con {sesPesas + sesBici} sesiones no caben en la semana. Marca algún día en los dos para hacer {material === 'pesa' ? 'pesa' : 'fuerza'} y bici ese día, o baja alguna sesión.
              </p>
            )}
          </div>
        )}

        {paso === 3 && (
          <div className="space-y-6">
            <h1 className="text-[28px] leading-tight font-bold tracking-tight">Peso y bici</h1>
            <div className="lista divide-y divide-zinc-200/80 dark:divide-zinc-800">
              <label className="fila">
                <span className="flex-1 text-[17px]">Peso de hoy</span>
                <input inputMode="decimal" placeholder="kg" value={peso} onChange={(e) => setPeso(e.target.value)} className="w-24 bg-transparent text-right text-[17px] outline-none placeholder:text-zinc-400" aria-label="Peso de hoy en kg" />
              </label>
              <label className="fila">
                <span className="flex-1">
                  <span className="block text-[17px]">Peso objetivo</span>
                  <span className="block text-[13px] text-zinc-500">Opcional</span>
                </span>
                <input inputMode="decimal" placeholder="kg" value={objetivo} onChange={(e) => setObjetivo(e.target.value)} className="w-24 bg-transparent text-right text-[17px] outline-none placeholder:text-zinc-400" aria-label="Peso objetivo en kg" />
              </label>
            </div>
            <p className="-mt-3 px-1 text-[13px] text-zinc-500">El peso se usa para calcular las calorías y la proyección. Solo se guarda en el iPhone.</p>
            {sesBici > 0 && (
              <div>
                <p className="mb-1 text-[17px] font-semibold">Vatios a ritmo cómodo en la bici</p>
                <p className="mb-3 text-[13px] text-zinc-500">Los que mueves pedaleando a un ritmo en el que puedes hablar. Si no lo sabes, deja 80 y ajústalo tras la primera sesión.</p>
                <Contador valor={vatios} onCambio={setVatios} min={20} max={400} paso={5} etiqueta="vatios" unidad="W" />
              </div>
            )}
          </div>
        )}

        {paso === 4 && (
          <div className="space-y-5">
            <h1 className="text-[28px] leading-tight font-bold tracking-tight">Antes de empezar</h1>
            <ul className="space-y-3 text-[17px] text-zinc-700 dark:text-zinc-300">
              <li>Usa una esterilla gruesa, de 1 cm o más.</li>
              {material === 'cuerpo' && <li>Para los fondos y la sentadilla búlgara, ten a mano una silla estable, apoyada contra la pared.</li>}
              {material === 'mancuerna' && (
                <>
                  <li>Cada vez que cambies el peso, comprueba que los discos quedan bien apretados. La app te avisa del peso antes de cada ejercicio.</li>
                  <li>Deja la mancuerna siempre apoyada en la esterilla. No la sueltes nunca.</li>
                </>
              )}
              {material === 'pesa' && (
                <>
                  <li>Deja la pesa siempre apoyada en la esterilla. No la sueltes nunca.</li>
                  <li>Para el swing, despeja unos 2 metros alrededor y mira que no haya nada frágil cerca.</li>
                </>
              )}
              <li>La primera sesión es una prueba de 15 minutos para ajustar tu punto de partida.</li>
            </ul>
            <div className="tarjeta flex gap-3 text-[15px] text-zinc-700 dark:text-zinc-300">
              <Volume2 className="size-6 shrink-0 text-marca-600 dark:text-marca-500" />
              <p>Durante el entreno la app avisa con pitidos y voz. Sube el volumen y quita el modo silencio del iPhone.</p>
            </div>
          </div>
        )}
      </div>

      <div className="mt-6 flex gap-3">
        {paso > 0 && (
          <button className="boton-secundario h-13 flex-1 rounded-2xl text-[17px]" onClick={() => setPaso((p) => p - 1)}>
            Atrás
          </button>
        )}
        <button
          className="boton-primario boton-grande h-13 flex-[2] rounded-2xl text-[17px] font-semibold"
          disabled={!puedeSeguir || guardando || (paso === 2 && !caben)}
          onClick={() => (paso < 4 ? setPaso((p) => p + 1) : void terminar())}
        >
          {paso === 0 ? 'Empezar' : paso < 4 ? 'Seguir' : 'Ver mi plan'}
        </button>
      </div>
    </div>
  )
}

function BloqueSemana({ titulo, nota, valor, onValor, max, dias, onDia }: { titulo: string; nota: string; valor: number; onValor: (v: number) => void; max: number; dias: DiaSemana[]; onDia: (d: DiaSemana) => void }) {
  return (
    <div className="tarjeta space-y-3">
      <div>
        <p className="text-[17px] font-semibold">{titulo}</p>
        <p className="text-[13px] text-zinc-500">{nota}</p>
      </div>
      <Contador valor={valor} onCambio={onValor} min={0} max={max} etiqueta={`sesiones de ${titulo.toLowerCase()}`} unidad="a la semana" />
      {valor > 0 && (
        <div>
          <p className="mb-2 text-[13px] text-zinc-500">Días preferidos</p>
          <div className="flex justify-between">
            {INICIALES.map((l, i) => (
              <button
                key={l}
                aria-pressed={dias.includes(i as DiaSemana)}
                aria-label={`${titulo}: ${NOMBRES_DIA[i]}`}
                onClick={() => onDia(i as DiaSemana)}
                className={`grid size-10 place-items-center rounded-full text-[15px] font-semibold ${dias.includes(i as DiaSemana) ? 'bg-marca-600 text-white dark:bg-marca-500' : 'bg-zinc-200/80 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'}`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
