/**
 * Imagen del resumen del mes (1080 × 1350, formato vertical de redes) para compartir con la hoja de
 * compartir del iPhone. Se dibuja en un canvas en el propio iPhone: nada sale de él salvo lo que se comparte.
 */
import { ejercicio } from './ejercicios'
import { textoValor, type ResumenMes } from './evolucion'
import { formatearCambioKg, formatearKg, formatearNumero } from './formato'

const ANCHO = 1080
const ALTO = 1350
const MARCA = '#ea580c'
const TEXTO = '#18181b'
const GRIS = '#71717a'
const FUENTE = '-apple-system, BlinkMacSystemFont, "SF Pro Display", system-ui, sans-serif'

function redondeado(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** Cifras del mes que van en la imagen, en el orden en que se ven */
export function cifrasImagen(r: ResumenMes, nombreFuerza: string): { valor: string; texto: string }[] {
  const c = [
    { valor: formatearNumero(r.sesiones), texto: `sesiones: ${r.fuerza} de ${nombreFuerza} y ${r.bici} de bici` },
    { valor: formatearNumero(r.minutos), texto: 'minutos entrenando' },
    { valor: formatearNumero(r.kcal), texto: 'kcal del ejercicio' },
  ]
  if (r.semanas > 0) c.push({ valor: `${r.semanasCumplidas} de ${r.semanas}`, texto: 'semanas cumplidas' })
  if (r.kgMovidos > 0) c.push({ valor: formatearNumero(r.kgMovidos), texto: 'kg movidos con la pesa' })
  else c.push({ valor: formatearNumero(r.series), texto: 'series hechas' })
  if (r.vatiosMedios !== null) c.push({ valor: `${r.vatiosMedios} W`, texto: 'de media en la bici' })
  return c
}

/** La última imagen hecha, por su contenido: volver a Progreso no la dibuja otra vez (v0.7.1) */
let ultima: { clave: string; blob: Promise<Blob> } | null = null

export function imagenResumenMes(r: ResumenMes, opciones: { conPeso: boolean; nombreFuerza: string }): Promise<Blob> {
  const clave = JSON.stringify([r, opciones])
  if (ultima?.clave === clave) return ultima.blob
  const blob = dibujarResumenMes(r, opciones)
  ultima = { clave, blob }
  blob.catch(() => {
    if (ultima?.blob === blob) ultima = null
  })
  return blob
}

async function dibujarResumenMes(r: ResumenMes, opciones: { conPeso: boolean; nombreFuerza: string }): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = ANCHO
  canvas.height = ALTO
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Sin canvas')
  ctx.fillStyle = '#F2F2F7'
  ctx.fillRect(0, 0, ANCHO, ALTO)

  // Cabecera
  ctx.fillStyle = MARCA
  ctx.font = `600 40px ${FUENTE}`
  ctx.fillText('PuchiGym', 80, 130)
  ctx.fillStyle = TEXTO
  ctx.font = `700 84px ${FUENTE}`
  ctx.fillText(r.nombre.charAt(0).toUpperCase() + r.nombre.slice(1), 80, 225)

  // Cifras en baldosas de dos columnas
  const cifras = cifrasImagen(r, opciones.nombreFuerza)
  const w = (ANCHO - 160 - 32) / 2
  const h = 190
  cifras.forEach((c, i) => {
    const x = 80 + (i % 2) * (w + 32)
    const y = 290 + Math.floor(i / 2) * (h + 28)
    ctx.fillStyle = '#ffffff'
    redondeado(ctx, x, y, w, h, 36)
    ctx.fill()
    ctx.fillStyle = TEXTO
    ctx.font = `700 72px ${FUENTE}`
    ctx.fillText(c.valor, x + 36, y + 100)
    ctx.fillStyle = GRIS
    ctx.font = `400 30px ${FUENTE}`
    ctx.fillText(c.texto, x + 36, y + 152, w - 60)
  })

  // Mejoras y peso
  let y = 290 + Math.ceil(cifras.length / 2) * (h + 28) + 40
  const lineas: string[] = r.mejoras.slice(0, 3).map((m) => `${ejercicio(m.ejercicio).nombre}: de ${textoValor(m.antes, m.segundos)} a ${textoValor(m.ahora, m.segundos)}`)
  if (opciones.conPeso && r.pesoInicio !== null && r.pesoFin !== null) lineas.push(`Peso medio: ${formatearKg(r.pesoInicio)} a ${formatearKg(r.pesoFin)} (${formatearCambioKg(r.pesoFin - r.pesoInicio)})`)
  if (lineas.length) {
    ctx.fillStyle = MARCA
    ctx.font = `600 34px ${FUENTE}`
    ctx.fillText(r.mejoras.length ? 'Mejoras del mes' : 'El mes', 80, y)
    y += 58
    ctx.fillStyle = TEXTO
    ctx.font = `400 38px ${FUENTE}`
    for (const l of lineas) {
      if (y > ALTO - 110) break
      ctx.fillText(l, 80, y, ANCHO - 160)
      y += 56
    }
  }

  ctx.fillStyle = GRIS
  ctx.font = `400 26px ${FUENTE}`
  ctx.fillText('Entreno en casa, sin saltos. Calorías estimadas del ejercicio.', 80, ALTO - 70, ANCHO - 160)

  return new Promise((resolver, rechazar) =>
    canvas.toBlob((b) => {
      // En iOS, un canvas cuenta para el límite de memoria hasta que se libera
      canvas.width = 0
      canvas.height = 0
      if (b) resolver(b)
      else rechazar(new Error('No se ha podido crear la imagen'))
    }, 'image/png'),
  )
}
