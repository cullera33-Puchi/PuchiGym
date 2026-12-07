import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ProveedorActualizacion } from './componentes/Actualizacion'
import { ErrorPantalla } from './componentes/ErrorPantalla'
import { Estructura } from './componentes/Estructura'
import { ProveedorInterfaz } from './componentes/Interfaz'
import { ProveedorDatos, useDatos } from './datos/ProveedorDatos'
import { ApartadoAjustes, Ajustes } from './paginas/Ajustes'
import { BiciApuntar, BiciGuiadaPagina } from './paginas/Bici'
import { EjercicioDetalle, Ejercicios, Entrenar, Habilidades, ProgramaDetalle, Programas } from './paginas/Entrenar'
import { Entreno } from './paginas/Entreno'
import { Comida } from './paginas/Comida'
import { Hoy } from './paginas/Hoy'
import { PrevisionDetalle } from './componentes/Prevision'
import { Peso, PesoFotos, PesoHitos, PesoMedidas, PesoPesadas, PesoSemanas } from './paginas/Peso'
import { PrimerUso } from './paginas/PrimerUso'
import { HabitualFicha, Habituales, PegarClaude, ProductoFicha, Productos } from './paginas/Productos'
import { RevisarClaude } from './paginas/Revisar'
import { Logros, Progreso, ProgresoCalorias, ProgresoHistorial, ProgresoMarcas, ProgresoSemanas } from './paginas/Progreso'

function Rutas() {
  const db = useDatos()
  if (!db.perfil) return <PrimerUso />
  return (
    <Routes>
      {/* Pantalla completa, sin barra de pestañas */}
      <Route path="entreno/:id" element={<Entreno />} />
      <Route path="bici/:id" element={<BiciGuiadaPagina />} />
      <Route element={<Estructura />}>
        <Route index element={<Hoy />} />
        <Route path="entrenar" element={<Entrenar />} />
        <Route path="entrenar/programas" element={<Programas />} />
        <Route path="entrenar/programa/:id" element={<ProgramaDetalle />} />
        <Route path="entrenar/ejercicios" element={<Ejercicios />} />
        <Route path="entrenar/ejercicio/:id" element={<EjercicioDetalle />} />
        <Route path="entrenar/habilidades" element={<Habilidades />} />
        <Route path="bici-apuntar" element={<BiciApuntar />} />
        <Route path="comida" element={<Comida />} />
        <Route path="comida/productos" element={<Productos />} />
        <Route path="comida/productos/pegar" element={<PegarClaude />} />
        <Route path="comida/productos/revisar" element={<RevisarClaude />} />
        <Route path="comida/producto/:id" element={<ProductoFicha />} />
        <Route path="comida/habituales" element={<Habituales />} />
        <Route path="comida/habitual/:id" element={<HabitualFicha />} />
        <Route path="peso" element={<Peso />} />
        <Route path="peso/prevision" element={<PrevisionDetalle />} />
        <Route path="peso/hitos" element={<PesoHitos />} />
        <Route path="peso/medidas" element={<PesoMedidas />} />
        <Route path="peso/fotos" element={<PesoFotos />} />
        <Route path="peso/semanas" element={<PesoSemanas />} />
        <Route path="peso/pesadas" element={<PesoPesadas />} />
        <Route path="progreso" element={<Progreso />} />
        <Route path="progreso/prevision" element={<PrevisionDetalle />} />
        <Route path="progreso/calorias" element={<ProgresoCalorias />} />
        <Route path="progreso/semanas" element={<ProgresoSemanas />} />
        <Route path="progreso/historial" element={<ProgresoHistorial />} />
        <Route path="progreso/marcas" element={<ProgresoMarcas />} />
        <Route path="progreso/ejercicio/:id" element={<EjercicioDetalle />} />
        <Route path="progreso/logros" element={<Logros />} />
        <Route path="ajustes" element={<Ajustes />} />
        <Route path="ajustes/:apartado" element={<ApartadoAjustes />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

export function App() {
  return (
    <ErrorPantalla>
      <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || '/'}>
        <ProveedorInterfaz>
          <ProveedorActualizacion>
            <ProveedorDatos>
              <Rutas />
            </ProveedorDatos>
          </ProveedorActualizacion>
        </ProveedorInterfaz>
      </BrowserRouter>
    </ErrorPantalla>
  )
}
