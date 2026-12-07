// Hoja de comprobación de las figuras: cada ejercicio con su postura inicial, la intermedia y la final.
// Uso: npm run figuras -- [salida.png] [id1,id2,...]
import { createRequire } from 'node:module'
import { FIGURAS } from '../src/figuras/poses.ts'
import { interpolar, svgTexto } from '../src/figuras/dibujo.ts'

const { chromium } = createRequire(import.meta.url)('playwright')
const salida = process.argv[2] ?? 'figuras.png'
const filtro = process.argv[3]?.split(',')
const ids = Object.keys(FIGURAS).filter((id) => !filtro || filtro.includes(id))

const celdas = ids
  .map((id) => {
    const { a, b } = FIGURAS[id]
    const vistas = b ? [a, interpolar(a, b, 0.5), b] : [a]
    return `<div class="ej"><p>${id}</p><div class="fila">${vistas.map((p) => `<div class="c">${svgTexto(p)}</div>`).join('')}</div></div>`
  })
  .join('')
const html = `<html><body style="margin:0;font:12px system-ui;background:#fff"><style>
.ej{display:inline-block;margin:6px;border:1px solid #ddd;border-radius:8px;padding:4px;vertical-align:top}
.fila{display:flex}.c{width:150px;height:150px}.c svg{width:150px;height:150px;background:repeating-linear-gradient(0deg,#f6f6f6 0 1px,transparent 1px 20px),repeating-linear-gradient(90deg,#f6f6f6 0 1px,transparent 1px 20px)}p{margin:2px 4px;font-weight:600}
</style>${celdas}</body></html>`

const navegador = await chromium.launch()
const pagina = await navegador.newPage({ viewport: { width: 1420, height: 400 } })
await pagina.setContent(html)
await pagina.screenshot({ path: salida, fullPage: true })
await navegador.close()
console.log(`${ids.length} figuras en ${salida}`)
