import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './index.css'
import { leerBorrador } from './lib/enCurso'
import { instalarCapturaErrores, registrar } from './lib/registro'
import { aplicarTema, seguirSistema } from './lib/tema'
import { vigilarBloqueos } from './lib/vigilancia'
import { APP_VERSION } from './lib/version'

aplicarTema()
seguirSistema()
// Sin zoom con dos dedos: la app se comporta como nativa. Lo hacen el CSS (touch-action) y este aviso de Safari;
// sin escuchar touchmove en todo el documento, que obligaba a esperar a JavaScript en cada desplazamiento (v0.7.1)
document.addEventListener('gesturestart', (e) => e.preventDefault())

instalarCapturaErrores()
{
  let modo = 'navegador'
  try {
    if ((navigator as Navigator & { standalone?: boolean }).standalone || matchMedia('(display-mode: standalone)').matches) modo = 'instalada'
  } catch {
    // sin matchMedia
  }
  registrar('info', `Inicio v${APP_VERSION} (${modo})`)
  // Si iOS cerró la app con un entreno a medias, queda dicho (v0.14.0): distingue un cierre de la app de un cuelgue
  const b = leerBorrador()
  if (b) registrar('info', 'Al abrir, hay un entreno a medias', { tipo: b.tipo, hace_min: Math.round((Date.now() - b.guardado) / 60000) })
}
// Si la pantalla se congela, el registro dirá cuánto y en qué pantalla (v0.7.2)
vigilarBloqueos(() => window.location.pathname.replace(import.meta.env.BASE_URL, '/'))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
