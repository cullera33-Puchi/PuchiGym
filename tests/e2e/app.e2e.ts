/**
 * Recorridos principales en un iPhone 17 simulado: primer uso, plan de la semana que se recoloca,
 * entreno guiado, bici apuntada, peso, progreso y ajustes, sin errores de JavaScript.
 */
import { expect, test, type Page } from '@playwright/test'

const errores = (p: Page) => {
  const lista: string[] = []
  p.on('pageerror', (e) => lista.push(e.message))
  return lista
}

// Un lunes por la mañana: con los días por defecto, hoy toca pesa
const LUNES = new Date('2026-12-07T10:00:00')

async function primerUso(p: Page, material: 'pesa' | 'cuerpo' | 'mancuerna' = 'pesa') {
  await p.clock.install({ time: LUNES })
  await p.goto('/')
  await expect(p.getByRole('heading', { name: 'Entrena en casa con PuchiGym' })).toBeVisible()
  await p.getByRole('button', { name: 'Empezar', exact: true }).tap()
  await expect(p.getByRole('heading', { name: 'Tu nivel y tu material' })).toBeVisible()
  if (material === 'pesa') await p.getByRole('button', { name: '16 kg' }).tap()
  else await p.getByRole('radio', { name: material === 'cuerpo' ? 'Sin pesa' : 'Mancuerna' }).tap()
  await p.getByRole('button', { name: 'Seguir' }).tap()
  await expect(p.getByRole('heading', { name: 'Tu semana' })).toBeVisible()
  await p.getByRole('button', { name: 'Seguir' }).tap()
  await p.getByLabel('Peso de hoy en kg').fill('86,4')
  await p.getByLabel('Peso objetivo en kg').fill('79')
  await p.getByRole('button', { name: 'Seguir' }).tap()
  await expect(p.getByRole('heading', { name: 'Antes de empezar' })).toBeVisible()
  await p.getByRole('button', { name: 'Ver mi plan' }).tap()
  await expect(p.getByRole('heading', { name: 'Hoy', exact: true })).toBeVisible()
}

test('primer uso, plan de hoy y «hoy no puedo» que recoloca la semana', async ({ page }) => {
  const e = errores(page)
  await primerUso(page)
  // La primera sesión de pesa es la prueba de nivel
  await expect(page.getByText(/Primera sesión: prueba/)).toBeVisible()
  await expect(page.getByLabel('lunes: pesa', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Hoy no puedo' }).tap()
  await expect(page.getByText('Hoy descansas', { exact: true })).toBeVisible()
  await expect(page.getByLabel('lunes: descanso')).toBeVisible()
  // Siguen cabiendo las 3 de pesa: una pasa al domingo
  await expect(page.getByLabel(/domingo: pesa/)).toBeVisible()
  await page.getByRole('button', { name: 'Deshacer' }).tap()
  await expect(page.getByLabel('lunes: pesa', { exact: true })).toBeVisible()
  // Pesa y bici el mismo día: hoy salen las dos, primero la pesa
  await page.getByLabel('lunes: pesa', { exact: true }).tap()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.waitForTimeout(500)
  await page.getByRole('button', { name: /^Pesa y bici/ }).tap()
  await expect(page.getByLabel('lunes: pesa y bici')).toBeVisible()
  await expect(page.getByText('Hoy toca pesa y bici. Primero la pesa y después la bici.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Empezar la bici' })).toBeVisible()
  expect(e).toEqual([])
})

test('entreno guiado: empezar, apuntar, terminar y guardar', async ({ page }) => {
  const e = errores(page)
  await primerUso(page)
  await page.getByRole('button', { name: 'Empezar', exact: true }).first().tap()
  await expect(page.getByRole('heading', { name: 'Prueba de nivel' })).toBeVisible()
  await page.getByRole('button', { name: 'Empezar', exact: true }).tap()
  // El calentamiento va por tiempo: se salta hasta la prueba de flexiones
  for (let i = 0; i < 12 && !(await page.getByRole('button', { name: 'Hecho', exact: true }).isVisible()); i++) {
    await page.getByRole('button', { name: 'Saltar este paso' }).tap()
  }
  await expect(page.getByRole('group', { name: 'repeticiones' })).toBeVisible()
  await page.getByRole('button', { name: 'Más repeticiones' }).tap()
  await page.getByRole('button', { name: 'Hecho', exact: true }).tap()
  await expect(page.getByText('Descanso', { exact: true })).toBeVisible()
  // Un segundo toque en el mismo sitio justo después de «Hecho» no salta el descanso (v0.7.1)
  await page.getByRole('button', { name: 'Saltar descanso' }).tap()
  await expect(page.getByText('Descanso', { exact: true })).toBeVisible()
  await page.waitForTimeout(450)
  // La técnica se ve sin salir del entreno
  await page.getByRole('button', { name: 'Saltar descanso' }).tap()
  await page.getByRole('button', { name: 'Ver técnica' }).tap()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('button', { name: 'Listo' }).tap()
  await page.getByRole('button', { name: 'Terminar', exact: true }).tap()
  await page.getByRole('button', { name: 'Terminar y guardar' }).tap()
  await expect(page.getByRole('heading', { name: 'Sesión terminada' })).toBeVisible()
  // La prueba de nivel enseña las marcas para subir
  await expect(page.getByText('Para pasar a intermedio')).toBeVisible()
  await page.getByRole('button', { name: 'Bien', exact: true }).tap()
  await page.getByRole('button', { name: 'Guardar', exact: true }).tap()
  await expect(page.getByRole('heading', { name: 'Guardada' })).toBeVisible()
  // La primera sesión es un logro
  await expect(page.getByText('Logro conseguido')).toBeVisible()
  await expect(page.getByText('Primera sesión', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Listo' }).tap()
  await expect(page.getByLabel('lunes: hecho, pesa')).toBeVisible()
  expect(e).toEqual([])
})

test('entreno a medias: si iOS cierra la app, Hoy deja seguir donde se quedó', async ({ page }) => {
  const e = errores(page)
  await primerUso(page)
  await page.getByRole('button', { name: 'Empezar', exact: true }).first().tap()
  await page.getByRole('button', { name: 'Empezar', exact: true }).tap()
  for (let i = 0; i < 12 && !(await page.getByRole('button', { name: 'Hecho', exact: true }).isVisible()); i++) {
    await page.getByRole('button', { name: 'Saltar este paso' }).tap()
  }
  await page.getByRole('button', { name: 'Hecho', exact: true }).tap()
  await expect(page.getByText('Descanso', { exact: true })).toBeVisible()
  // iOS cierra la app en el descanso: al abrirla otra vez, arranca en Hoy con el entreno a medias
  await page.goto('/')
  await expect(page.getByText('Tienes un entreno a medias')).toBeVisible()
  await expect(page.getByText(/Llevas 1 serie de \d+/)).toBeVisible()
  await page.getByRole('button', { name: 'Seguir', exact: true }).tap()
  // Sigue en el descanso, en pausa hasta tocar «Seguir»
  await expect(page.getByText('Descanso', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Seguir', exact: true }).tap()
  await expect(page.getByRole('button', { name: 'Pausa', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Terminar', exact: true }).tap()
  await page.getByRole('button', { name: 'Terminar y guardar' }).tap()
  await page.getByRole('button', { name: 'Guardar', exact: true }).tap()
  await expect(page.getByRole('heading', { name: 'Guardada' })).toBeVisible()
  await page.getByRole('button', { name: 'Listo' }).tap()
  await expect(page.getByLabel('lunes: hecho, pesa')).toBeVisible()
  await expect(page.getByText('Tienes un entreno a medias')).toHaveCount(0)
  expect(e).toEqual([])
})

test('entreno a medias: entrar por «Empezar» avisa y deja seguir; «Cerrar» sin historial vuelve a Hoy (v0.7.1)', async ({ page }) => {
  const e = errores(page)
  await primerUso(page)
  await page.getByRole('button', { name: 'Empezar', exact: true }).first().tap()
  const ruta = new URL(page.url()).pathname
  await page.getByRole('button', { name: 'Empezar', exact: true }).tap()
  for (let i = 0; i < 12 && !(await page.getByRole('button', { name: 'Hecho', exact: true }).isVisible()); i++) {
    await page.getByRole('button', { name: 'Saltar este paso' }).tap()
  }
  await page.getByRole('button', { name: 'Hecho', exact: true }).tap()
  await expect(page.getByText('Descanso', { exact: true })).toBeVisible()
  // iOS recarga la app en la misma pantalla: se ve la de inicio con el aviso
  await page.goto(ruta)
  await expect(page.getByText(/Tienes esta sesión a medias/)).toBeVisible()
  await page.getByRole('button', { name: 'Seguir donde lo dejé' }).first().tap()
  await expect(page.getByText('Descanso', { exact: true })).toBeVisible()
  await expect(page.getByText('En pausa')).toBeVisible()
  // Empezar de nuevo pide confirmación y dice lo que se pierde (v0.14.0: «Seguir» es el botón principal)
  await page.goto(ruta)
  await expect(page.getByRole('button', { name: 'Empezar', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Empezar de nuevo' }).tap()
  await expect(page.getByRole('alertdialog').or(page.getByRole('dialog'))).toBeVisible()
  await expect(page.getByText(/se pierde: llevas 1 serie de \d+( y \d+ min)?\./)).toBeVisible()
  await page.getByRole('button', { name: 'Cancelar' }).tap()
  // Sin historial (recién recargada), «Cerrar» lleva a Hoy
  await page.getByRole('button', { name: 'Cerrar' }).tap()
  await expect(page.getByText('Tienes un entreno a medias')).toBeVisible()
  expect(e).toEqual([])
})

test('bici apuntada, peso, progreso y ajustes con datos de prueba', async ({ page }) => {
  const e = errores(page)
  await primerUso(page)
  // Bici sin guía
  await page.goto('/bici-apuntar')
  await expect(page.getByRole('heading', { name: 'Apuntar bici' })).toBeVisible()
  await page.getByRole('button', { name: 'Más minutos' }).tap()
  await page.getByRole('button', { name: 'Guardar' }).tap()
  await expect(page.getByRole('heading', { name: 'Bici a mi aire' })).toBeVisible()
  await expect(page.getByText('35 min', { exact: true })).toBeVisible()
  // Datos de prueba para ver las pantallas llenas
  await page.goto('/ajustes/pruebas')
  await page.getByRole('button', { name: 'Cargar datos de prueba' }).tap()
  await expect(page.getByText('Datos de prueba cargados')).toBeVisible()
  // Peso: gráfico con la previsión, «¿Y si…?» y las pantallas de la lista (v0.10.0)
  await page.getByRole('link', { name: 'Peso' }).tap()
  await expect(page.getByRole('img', { name: 'Evolución del peso y previsión' })).toBeVisible()
  await expect(page.getByText('media de 7 días', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '¿Y si…?' }).tap()
  const ysi = page.getByRole('dialog')
  await ysi.getByRole('button', { name: 'Más: Bici' }).tap()
  await expect(ysi.getByText('1 sesión más a la semana')).toBeVisible()
  await expect(ysi.getByText(/Cada semana, [\d,]+ kg menos\.$/)).toBeVisible()
  await ysi.getByRole('button', { name: 'Listo' }).tap()
  await page.getByRole('link', { name: /^Todas las pesadas/ }).tap()
  await expect(page.getByRole('heading', { name: 'Pesadas', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Peso', exact: true }).tap()
  // Apuntar peso desde la hoja
  await page.getByRole('button', { name: 'Apuntar peso' }).first().tap()
  await page.getByRole('dialog').getByRole('textbox', { name: 'Peso en kg' }).fill('84,9')
  await page.getByRole('dialog').getByRole('button', { name: 'Guardar' }).tap()
  await expect(page.getByText('84,9 kg apuntados')).toBeVisible()
  // Progreso: tarjetas y semanas (v0.10.0)
  await page.getByRole('navigation').getByRole('link', { name: 'Progreso' }).tap()
  await expect(page.getByRole('img', { name: /Barras por semana/ })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Previsión' })).toBeVisible()
  await page.getByRole('link', { name: 'Semanas', exact: true }).tap()
  await page.getByRole('button', { name: /^Semana del/ }).first().tap()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('button', { name: 'Listo' }).tap()
  // Entrenar: catálogo y un ejercicio
  await page.getByRole('link', { name: 'Entrenar' }).tap()
  await page.getByRole('link', { name: /^Ejercicios/ }).tap()
  // Un ejercicio del final de la lista se abre arriba del todo y, al volver, la lista sigue donde estaba
  await page.locator('a[href*="/entrenar/ejercicio/"]').last().tap()
  await expect(page.getByText('Cómo se hace', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  await page.goBack()
  await expect(page.locator('a[href*="/entrenar/ejercicio/"]').last()).toBeInViewport()
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(300)
  await page.getByRole('link', { name: /^Flexiones Pecho/ }).tap()
  await expect(page.getByText('Variantes, de más fácil a más difícil')).toBeVisible()
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  // Borrar los datos de prueba deja lo real
  await page.goto('/ajustes/pruebas')
  await page.getByRole('button', { name: 'Borrar los datos de prueba' }).tap()
  await expect(page.getByText('Datos de prueba borrados')).toBeVisible()
  expect(e).toEqual([])
})

test('sin pesa: calistenia, sesión corta, «me molesta», resumen del mes, Claude y paso a la pesa', async ({ page }) => {
  const e = errores(page)
  await primerUso(page, 'cuerpo')
  await expect(page.getByLabel('lunes: fuerza', { exact: true })).toBeVisible()
  await expect(page.getByText(/Primera sesión: prueba/)).toBeVisible()
  // La prueba de nivel sin pesa
  await page.getByRole('button', { name: 'Empezar', exact: true }).first().tap()
  await expect(page.getByRole('heading', { name: 'Prueba de nivel' })).toBeVisible()
  await expect(page.getByText(/sin pesa/)).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar' }).tap()
  await expect(page.getByRole('heading', { name: 'Hoy', exact: true })).toBeVisible()
  // Una sesión del programa de calistenia, en corto
  await page.goto('/entreno/cal-b?corta=1')
  await expect(page.getByRole('radio', { name: /^Corta, \d+ min/ })).toBeChecked()
  await expect(page.getByText('Cuenta como la sesión del programa.', { exact: false })).toBeVisible()
  await page.getByRole('radio', { name: /^Completa/ }).tap()
  await expect(page.getByText('Cuenta como la sesión del programa.', { exact: false })).toBeHidden()
  await page.getByRole('button', { name: 'Cerrar' }).tap()
  await expect(page.getByRole('heading', { name: 'Hoy', exact: true })).toBeVisible()
  // Me molesta: el ejercicio se cambia durante 14 días
  await page.goto('/entrenar/ejercicio/flexiones')
  await page.getByRole('button', { name: 'Me molesta' }).tap()
  await expect(page.getByRole('button', { name: 'Ya no me molesta' })).toBeVisible()
  await expect(page.getByText(/Hasta el .* se cambia por una variante más fácil/)).toBeVisible()
  await page.getByRole('button', { name: 'Ya no me molesta' }).tap()
  await expect(page.getByRole('button', { name: 'Me molesta' })).toBeVisible()
  // Progreso con datos: resumen del mes y Analizar con Claude
  await page.goto('/ajustes/pruebas')
  await page.getByRole('button', { name: 'Cargar datos de prueba' }).tap()
  await expect(page.getByText('Datos de prueba cargados')).toBeVisible()
  await page.getByRole('link', { name: 'Progreso' }).tap()
  await page.getByRole('button', { name: 'Resumen del mes' }).tap()
  await expect(page.getByRole('heading', { name: 'Resumen del mes' })).toBeVisible()
  await page.getByRole('radio', { name: 'Mes pasado' }).tap()
  await expect(page.getByText('Noviembre de 2026', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Compartir imagen' })).toBeEnabled()
  await page.getByRole('dialog').getByRole('button', { name: 'Listo' }).tap()
  await page.getByRole('button', { name: /^Analizar con Claude/ }).tap()
  const hoja = page.getByRole('dialog')
  await hoja.getByRole('radio', { name: 'Entrenos' }).tap()
  await expect(hoja.getByText(/calistenia sin barra, sin pesa/)).toBeVisible()
  await expect(hoja.getByRole('button', { name: 'Abrir Claude' })).toBeVisible()
  await page.waitForTimeout(500)
  await hoja.getByRole('button', { name: 'Listo' }).tap()
  // Ya tengo la pesa: se cambia en Entrenar
  await page.getByRole('link', { name: 'Entrenar' }).tap()
  await expect(page.getByRole('radio', { name: 'Sin pesa' })).toBeChecked()
  await page.getByRole('radio', { name: 'Pesa rusa' }).tap()
  // La de 16 kg viene propuesta
  await expect(page.getByRole('dialog').getByRole('heading', { name: '¿Qué pesa tienes?' })).toBeVisible()
  await page.waitForTimeout(500)
  await page.getByRole('dialog').getByRole('button', { name: 'Seguir' }).tap()
  await expect(page.getByRole('alertdialog')).toBeVisible()
  await page.waitForTimeout(500)
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cambiar' }).tap()
  await expect(page.getByText('Programa: Primeras 4 semanas')).toBeVisible()
  await expect(page.getByRole('radio', { name: 'Pesa rusa' })).toBeChecked()
  // Y en Ajustes se ve como «Nivel y material»
  await page.goto('/ajustes/perfil')
  await expect(page.getByRole('heading', { name: 'Nivel y material' })).toBeVisible()
  await expect(page.getByRole('radio', { name: 'Pesa rusa' })).toBeChecked()
  expect(e).toEqual([])
})

test('mancuerna, música de Spotify, movilidad en el descanso y logros', async ({ page }) => {
  const e = errores(page)
  await primerUso(page, 'mancuerna')
  await expect(page.getByText(/Primera sesión: prueba/)).toBeVisible()
  // El peso de un ejercicio se elige en su ficha
  await page.goto('/entrenar/ejercicio/mancuerna-goblet')
  await expect(page.getByRole('heading', { name: 'Peso de la mancuerna' })).toBeVisible()
  await page.getByRole('button', { name: '12,5 kg' }).tap()
  await expect(page.getByText(/12,5 kg$/)).toBeVisible()
  // Música: una lista sirve para todo
  await page.goto('/ajustes/musica')
  const campo = page.getByLabel('Enlace de Spotify para fuerza')
  await campo.fill('Escucha esto https://open.spotify.com/intl-es/playlist/37i9dQZF1DX76Wlfdnj7AP?si=abc123')
  await campo.press('Enter')
  await expect(campo).toHaveValue('https://open.spotify.com/playlist/37i9dQZF1DX76Wlfdnj7AP')
  await expect(page.getByText('Ahora usa la de fuerza.')).toHaveCount(2)
  const bici = page.getByLabel('Enlace de Spotify para bici')
  await bici.fill('https://www.google.com')
  await bici.press('Enter')
  await expect(page.getByText(/Ese enlace no es de Spotify/)).toBeVisible()
  // Hoy no toca: descanso con movilidad, que ofrece la música
  await page.getByRole('link', { name: 'Hoy' }).tap()
  await page.getByRole('button', { name: 'Hoy no puedo' }).tap()
  await expect(page.getByText('Hoy descansas', { exact: true })).toBeVisible()
  await expect(page.getByText('Minutos de actividad')).toBeVisible()
  await page.getByRole('button', { name: 'Movilidad, 10 minutos' }).tap()
  await expect(page.getByRole('heading', { name: 'Movilidad', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Poner música' })).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar' }).tap()
  // Logros: todos por conseguir
  await page.goto('/progreso/logros')
  await expect(page.getByRole('heading', { name: 'Logros', exact: true })).toBeVisible()
  await expect(page.getByText('Primera sesión', { exact: true })).toBeVisible()
  await expect(page.getByText('Haz tu primera sesión')).toBeVisible()
  expect(e).toEqual([])
})

test('subir de nivel: aviso en Hoy con «Deshacer» y «Ahora no», y marcas en Entrenar', async ({ page }) => {
  const e = errores(page)
  await primerUso(page, true)
  // Una prueba de nivel que llega a las marcas de intermedio, importada en un archivo
  const serie = (ejercicio: string, variante: number, reps: number | null, segundos: number | null = null) => ({ ejercicio, variante, kg: null, reps, segundos, objetivo: 0 })
  const archivo = {
    app: 'PuchiGym',
    formato: 1,
    esquema: 2,
    version_app: '0.5.0',
    exportado: '2026-12-06T10:00:00.000Z',
    datos: {
      esquema: 2,
      perfil: {
        nivel: 'principiante', con_pesa: false, pesas: [], sesiones_pesas: 3, sesiones_bici: 2, dias_pesas: [0, 2, 4], dias_bici: [1, 5],
        programa_id: 'calistenia-inicio', programa_desde: '2026-11-01T00:00:00.000Z', vatios_comodos: 80, objetivo_kg: null, objetivo_fecha: null,
        variantes: { flexiones: 3 }, descansos: {}, molestias: [], progresion: {}, sonido: true, voz: true, creado: '2026-11-01T00:00:00.000Z',
      },
      sesiones: [
        {
          id: 'p1', fecha: '2026-12-05', inicio: '2026-12-05T18:00:00.000Z', duracion_s: 1000, tipo: 'pesas', programa_id: null, plantilla: 'prueba-cuerpo', titulo: 'Prueba de nivel',
          series: [serie('flexiones', 3, 12), serie('sentadilla', 1, 30), serie('plancha', 1, null, 50)], tiempos: null, bici: null, kcal: 80, esfuerzo: 'bien', incompleta: false,
        },
      ],
      pesadas: [],
      cambios_plan: [],
    },
  }
  await page.goto('/ajustes/copias')
  await page.locator('input[type=file]').setInputFiles({ name: 'puchigym.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(archivo)) })
  await expect(page.getByRole('alertdialog')).toBeVisible()
  await page.waitForTimeout(500)
  await page.getByRole('alertdialog').getByRole('button', { name: 'Importar' }).tap()
  await expect(page.getByText('Archivo importado')).toBeVisible()
  // Hoy propone subir; se puede deshacer
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Ya puedes pasar a intermedio' })).toBeVisible()
  await page.getByRole('button', { name: 'Subir a intermedio' }).tap()
  await expect(page.getByText('Nivel intermedio: Calistenia: fuerza y fondo')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Ya puedes pasar a intermedio' })).toBeHidden()
  await page.getByRole('button', { name: 'Deshacer' }).tap()
  await expect(page.getByRole('heading', { name: 'Ya puedes pasar a intermedio' })).toBeVisible()
  // «Ahora no» lo quita de Hoy; en Entrenar siguen las marcas y el botón
  await page.getByRole('button', { name: 'Ahora no' }).tap()
  await expect(page.getByRole('heading', { name: 'Ya puedes pasar a intermedio' })).toBeHidden()
  await page.getByRole('link', { name: 'Entrenar' }).tap()
  await expect(page.getByText('Para subir a intermedio')).toBeVisible()
  await expect(page.getByText('10 flexiones completas')).toBeVisible()
  await expect(page.getByText('Llegas a todas las marcas.')).toBeVisible()
  await page.getByRole('button', { name: 'Subir a intermedio' }).tap()
  await expect(page.getByRole('heading', { name: 'Calistenia: fuerza y fondo' })).toBeVisible()
  await expect(page.getByText('Para subir a avanzado')).toBeVisible()
  await expect(page.getByText('20 flexiones completas')).toBeVisible()
  expect(e).toEqual([])
})

test('ajustes por apartados: registro con incidencia, borrar y deshacer, y copia manual', async ({ page, context }) => {
  const e = errores(page)
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await primerUso(page)
  // Ajustes desde el engranaje de Hoy
  await page.getByRole('button', { name: 'Ajustes' }).tap()
  await expect(page.getByRole('heading', { name: 'Ajustes' })).toBeVisible()
  await page.getByRole('link', { name: /^Registro e incidencias/ }).tap()
  await expect(page.getByRole('heading', { name: 'Registro e incidencias' })).toBeVisible()
  await page.getByRole('textbox', { name: 'Qué ha pasado' }).fill('El ejercicio se abre por la mitad')
  await page.getByRole('button', { name: /^Copiar para el chat/ }).tap()
  await expect(page.getByText('Copiado. Pégalo en el chat con Claude')).toBeVisible()
  const copiado = await page.evaluate(() => navigator.clipboard.readText())
  expect(copiado).toContain('Incidencia: El ejercicio se abre por la mitad')
  expect(copiado).toContain('Primer uso completado')
  await expect(page.getByRole('textbox', { name: 'Qué ha pasado' })).toHaveValue('')
  // Borrar el registro con confirmación y deshacer
  await page.getByRole('button', { name: 'Borrar el registro' }).tap()
  await expect(page.getByRole('alertdialog')).toBeVisible()
  await page.waitForTimeout(500)
  await page.getByRole('alertdialog').getByRole('button', { name: 'Borrar el registro' }).tap()
  await expect(page.getByText('Registro borrado')).toBeVisible()
  await expect(page.getByText('Últimas entradas')).toBeHidden()
  await page.getByRole('button', { name: 'Deshacer' }).tap()
  await expect(page.getByText('Últimas entradas')).toBeVisible()
  // Copias de seguridad: copia manual
  await page.getByRole('button', { name: 'Ajustes' }).tap()
  await page.getByRole('link', { name: /^Copias de seguridad/ }).tap()
  await page.getByRole('button', { name: 'Hacer copia ahora' }).tap()
  await expect(page.getByText('Copia guardada')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Manual, / })).toBeVisible()
  await expect(page.getByText(/Se guardan las de los 3 últimos días/)).toBeVisible()
  expect(e).toEqual([])
})

// PNG de 1 por 1 píxel, para probar las fotos de progreso
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')

test('chequeo antes de empezar, semana de descarga, habilidades, medidas y fotos', async ({ page }) => {
  const e = errores(page)
  await primerUso(page, 'cuerpo')
  // Chequeo: con poca energía propone la sesión suave; con molestias, cambiar el ejercicio que molesta
  await page.goto('/entreno/cal-a')
  await expect(page.getByText('¿Cómo llegas hoy?')).toBeVisible()
  const suave = page.getByRole('switch', { name: 'Hoy, más suave' })
  await expect(suave).toHaveAttribute('aria-checked', 'false')
  await page.getByRole('radiogroup', { name: 'Energía' }).getByRole('radio', { name: 'Poca' }).tap()
  await expect(suave).toHaveAttribute('aria-checked', 'true')
  await page.getByRole('radiogroup', { name: 'Molestias' }).getByRole('radio', { name: 'Sí' }).tap()
  await expect(page.getByRole('button', { name: /^Me molesta: / }).first()).toBeVisible()
  // Mal sueño y poca energía: mejor movilidad
  await page.getByRole('radiogroup', { name: 'Sueño' }).getByRole('radio', { name: 'Mal' }).tap()
  await page.getByRole('button', { name: 'Hacer movilidad en su lugar' }).tap()
  await expect(page.getByRole('heading', { name: 'Movilidad', exact: true })).toBeVisible()
  // Semana de descarga desde Ajustes: Hoy la enseña y se quita desde allí
  await page.goto('/ajustes/semana')
  await page.getByRole('switch', { name: 'Semana de descarga' }).tap()
  await expect(page.getByRole('switch', { name: 'Semana de descarga' })).toHaveAttribute('aria-checked', 'true')
  await page.getByRole('link', { name: 'Hoy' }).tap()
  await expect(page.getByText('Semana de descarga', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Quitar la descarga' }).tap()
  await expect(page.getByRole('button', { name: 'Quitar la descarga' })).toHaveCount(0)
  // Habilidades sin barra: seis ramas, cada una con su siguiente paso
  await page.getByRole('link', { name: 'Entrenar' }).tap()
  await page.getByRole('link', { name: /^Habilidades sin barra/ }).tap()
  await expect(page.getByRole('heading', { name: 'Habilidades', exact: true })).toBeVisible()
  await expect(page.getByText('Tu siguiente paso')).toHaveCount(6)
  await expect(page.getByText(/^Espalda sin barra, 0 de/)).toBeVisible()
  // Medidas con el peso
  await page.getByRole('link', { name: 'Peso' }).tap()
  await page.getByRole('button', { name: 'Apuntar peso' }).first().tap()
  const hoja = page.getByRole('dialog')
  await hoja.getByRole('textbox', { name: 'Peso en kg' }).fill('85,8')
  await hoja.getByRole('textbox', { name: 'Cintura en cm' }).fill('96')
  await hoja.getByRole('textbox', { name: 'Cadera en cm' }).fill('104,5')
  await hoja.getByRole('textbox', { name: 'Pecho en cm' }).fill('108')
  await hoja.getByRole('button', { name: 'Guardar' }).tap()
  await expect(page.getByText('85,8 kg apuntados')).toBeVisible()
  await page.getByRole('link', { name: /^Medidas/ }).tap()
  await expect(page.getByText('104,5 cm')).toBeVisible()
  // Fotos de progreso: añadir, ver, borrar y deshacer
  await page.goto('/peso/fotos')
  await page.getByLabel('Elegir foto').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: PNG })
  await expect(page.getByText('Foto guardada en este iPhone')).toBeVisible()
  await page.getByRole('button', { name: 'Foto del 7 de diciembre' }).tap()
  await page.getByRole('dialog').getByRole('button', { name: 'Borrar la foto' }).tap()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Borrar' }).tap()
  await expect(page.getByRole('button', { name: 'Foto del 7 de diciembre' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Deshacer' }).tap()
  await expect(page.getByRole('button', { name: 'Foto del 7 de diciembre' })).toBeVisible()
  // Al exportar se elige si van las fotos
  await page.goto('/ajustes/copias')
  await expect(page.getByRole('switch', { name: 'Incluir las fotos' })).toHaveAttribute('aria-checked', 'false')
  expect(e).toEqual([])
})

test('prueba FTP de 20 minutos: FTP, zonas y ritmo cómodo', async ({ page }) => {
  const e = errores(page)
  await primerUso(page)
  await page.goto('/entrenar')
  await page.getByRole('radio', { name: 'Bici' }).tap()
  await page.getByRole('link', { name: /^Prueba FTP, 35 minutos/ }).tap()
  await expect(page.getByRole('heading', { name: 'Prueba FTP, 35 minutos' })).toBeVisible()
  await page.getByRole('button', { name: 'Empezar', exact: true }).tap()
  // Los 35 minutos pasan de golpe
  await page.clock.fastForward('36:00')
  await expect(page.getByRole('heading', { name: 'Bici terminada' })).toBeVisible()
  await expect(page.getByText(/^Tu FTP: \d+ W$/)).toBeVisible()
  const usar = page.getByRole('switch', { name: /^Usar \d+ W como ritmo cómodo$/ })
  await expect(usar).toHaveAttribute('aria-checked', 'true')
  await page.getByRole('button', { name: 'Guardar' }).tap()
  await expect(page.getByRole('heading', { name: 'Guardada' })).toBeVisible()
  // Las zonas quedan en Entrenar, Bici
  await page.goto('/entrenar')
  await page.getByRole('radio', { name: 'Bici' }).tap()
  await expect(page.getByText('Tus zonas de potencia')).toBeVisible()
  await expect(page.getByText('Resistencia').first()).toBeVisible()
  expect(e).toEqual([])
})

test('bici: si iOS no deja guardar al volver a la app, no se queda colgada y se guarda sola después (v0.7.2)', async ({ page }) => {
  const e = errores(page)
  // Fallo de iOS en apps de la pantalla de inicio: la escritura no avisa nunca de que ha terminado
  await page.addInitScript(() => {
    const w = window as unknown as { __colgar: number }
    w.__colgar = 0
    const original = IDBDatabase.prototype.transaction
    IDBDatabase.prototype.transaction = function (this: IDBDatabase, ...args: Parameters<IDBDatabase['transaction']>) {
      const tx = original.apply(this, args)
      const tiendas = Array.isArray(args[0]) ? args[0] : [args[0]]
      if (w.__colgar > 0 && args[1] === 'readwrite' && tiendas.includes('estado')) {
        w.__colgar--
        for (const ev of ['oncomplete', 'onerror', 'onabort']) Object.defineProperty(tx, ev, { set() {}, get: () => null, configurable: true })
      }
      return tx
    } as IDBDatabase['transaction']
  })
  await primerUso(page)
  await page.goto('/entrenar')
  await page.getByRole('radio', { name: 'Bici' }).tap()
  await page.getByRole('link', { name: /^Continua, 20 minutos/ }).tap()
  await page.getByRole('button', { name: 'Empezar', exact: true }).tap()
  await page.clock.fastForward('21:00')
  await expect(page.getByRole('heading', { name: 'Bici terminada' })).toBeVisible()
  await page.evaluate(() => ((window as unknown as { __colgar: number }).__colgar = 2))
  await page.getByRole('button', { name: 'Guardar', exact: true }).tap()
  await expect(page.getByRole('button', { name: 'Guardando…' })).toBeVisible()
  // Tras el tiempo máximo y un reintento, la sesión queda guardada en la app y la pantalla no se bloquea
  await expect(page.getByRole('heading', { name: 'Guardada' })).toBeVisible({ timeout: 15000 })
  await expect(page.getByText(/^Guardada en la app\. iOS no ha dejado escribir/)).toBeVisible()
  const borrador = () => page.evaluate(() => localStorage.getItem('puchigym-entreno-en-curso'))
  expect(await borrador()).not.toBeNull()
  await page.getByRole('button', { name: 'Listo' }).tap()
  // En Hoy no se ofrece seguir una bici que ya está guardada
  await expect(page.getByRole('heading', { name: 'Hoy', exact: true })).toBeVisible()
  await expect(page.getByText('Tienes una bici a medias')).toHaveCount(0)
  // El reintento solo la escribe en el iPhone y el borrador desaparece
  await page.clock.fastForward('00:20')
  await expect.poll(borrador, { timeout: 10000 }).toBeNull()
  // Y sigue guardada al abrir la app otra vez
  await page.goto('/progreso/historial')
  await expect(page.getByText(/Bici: continua, 20 minutos/).first()).toBeVisible()
  expect(e).toEqual([])
})

test('pestañas: cada una recuerda dónde se quedó y «Atrás» vuelve dentro de la pestaña (v0.8.0)', async ({ page }) => {
  const e = errores(page)
  await primerUso(page)
  const barra = page.getByRole('navigation')
  await barra.getByRole('link', { name: 'Entrenar' }).tap()
  await page.getByRole('link', { name: /^Ejercicios/ }).tap()
  await page.getByRole('link', { name: /^Flexiones Pecho/ }).tap()
  await expect(page.getByText('Variantes, de más fácil a más difícil')).toBeVisible()
  // Otra pestaña y vuelta: sigue en el ejercicio
  await barra.getByRole('link', { name: 'Peso' }).tap()
  await expect(page.getByRole('heading', { name: 'Peso' })).toBeVisible()
  await barra.getByRole('link', { name: 'Entrenar' }).tap()
  await expect(page.getByText('Variantes, de más fácil a más difícil')).toBeVisible()
  // «Atrás» vuelve a la lista de ejercicios, no a Peso
  await page.locator('[data-volver]').tap()
  await expect(page.getByRole('link', { name: /^Flexiones Pecho/ })).toBeVisible()
  // Tocar la pestaña activa en una pantalla interior vuelve a su raíz
  await barra.getByRole('link', { name: 'Entrenar' }).tap()
  await expect(page.getByRole('heading', { name: 'Entrenar' })).toBeVisible()
  // Ajustes desde Hoy vuelve a Hoy
  await barra.getByRole('link', { name: 'Hoy' }).tap()
  await page.getByRole('button', { name: 'Ajustes' }).tap()
  await page.getByRole('link', { name: /^Tu semana/ }).tap()
  await page.locator('[data-volver]').tap()
  await expect(page.getByRole('heading', { name: 'Ajustes' })).toBeVisible()
  await page.locator('[data-volver]').tap()
  await expect(page.getByRole('heading', { name: 'Hoy', exact: true })).toBeVisible()
  expect(e).toEqual([])
})

test('comida: objetivo, apuntar, igual que ayer, apunte rápido y tarjeta en Hoy (v0.8.0)', async ({ page }) => {
  const e = errores(page)
  await primerUso(page)
  await page.getByRole('navigation').getByRole('link', { name: 'Comida' }).tap()
  await expect(page.getByText('Lleva la cuenta de lo que comes')).toBeVisible()
  // Sin sexo no se puede calcular
  await page.getByLabel('Edad en años').fill('40')
  await page.getByLabel('Altura en cm').fill('175')
  await expect(page.getByRole('button', { name: 'Calcular y empezar' })).toBeDisabled()
  await page.getByRole('radio', { name: 'Mujer' }).tap()
  await expect(page.getByText(/^Tu objetivo:/)).toBeVisible()
  await page.getByRole('button', { name: 'Calcular y empezar' }).tap()
  await expect(page.getByText('Listo: ya puedes apuntar lo que comes')).toBeVisible()
  await expect(page.getByText(/^Te quedan/)).toBeVisible()
  // Ayer: un plátano en el desayuno
  await page.getByRole('button', { name: 'Día anterior' }).tap()
  await expect(page.getByRole('button', { name: 'Ayer' })).toBeVisible()
  await page.getByRole('button', { name: 'Añadir a Desayuno' }).tap()
  const hoja = page.getByRole('dialog')
  await hoja.getByRole('searchbox', { name: 'Buscar producto' }).fill('platano')
  await hoja.getByRole('button', { name: /^Plátano/ }).tap()
  await expect(hoja.getByLabel('Cantidad en g')).toHaveValue('120')
  await hoja.getByRole('button', { name: 'Añadir', exact: true }).tap()
  await expect(page.getByText('Plátano: 107 kcal')).toBeVisible()
  await hoja.getByRole('button', { name: 'Listo' }).tap()
  await expect(page.getByRole('button', { name: /^Plátano 120 g/ })).toBeVisible()
  // Hoy: «Igual que ayer» lo repite con Deshacer
  await page.getByRole('button', { name: 'Día siguiente' }).tap()
  await page.getByRole('button', { name: /^Igual que ayer/ }).tap()
  await expect(page.getByText(/como el día anterior: 1 producto apuntados/)).toBeVisible()
  await expect(page.getByRole('button', { name: /^Plátano 120 g/ })).toBeVisible()
  // Apunte rápido en la comida
  await page.getByRole('button', { name: 'Añadir a Comida' }).tap()
  await hoja.getByRole('button', { name: /^Apunte rápido/ }).tap()
  await hoja.getByRole('textbox').first().fill('Menú del día')
  await hoja.getByLabel('Calorías').fill('850')
  await hoja.getByRole('button', { name: 'Añadir', exact: true }).tap()
  await expect(page.getByText('Menú del día: 850 kcal')).toBeVisible()
  await hoja.getByRole('button', { name: 'Listo' }).tap()
  // Cambiar y borrar con Deshacer
  await page.getByRole('button', { name: /^Menú del día/ }).tap()
  await page.waitForTimeout(500)
  await page.getByRole('dialog').getByRole('button', { name: 'Borrar' }).tap()
  await expect(page.getByText('Menú del día borrado')).toBeVisible()
  await page.getByRole('button', { name: 'Deshacer' }).tap()
  await expect(page.getByRole('button', { name: /^Menú del día/ })).toBeVisible()
  // Hoy enseña lo comido frente al objetivo
  await page.getByRole('navigation').getByRole('link', { name: 'Hoy' }).tap()
  await expect(page.getByText(/^957 de [\d.]+ kcal$/)).toBeVisible()
  expect(e).toEqual([])
})

test('tentempié entre el desayuno y la comida (v0.12.0)', async ({ page }) => {
  const e = errores(page)
  await primerUso(page)
  await configurarComida(page)
  // En el orden del día: desayuno, tentempié, comida, merienda, cena y otros
  const momentos = await page.getByRole('button', { name: /^Añadir a / }).evaluateAll((l) => l.map((b) => b.getAttribute('aria-label')))
  expect(momentos).toEqual(['Añadir a Desayuno', 'Añadir a Tentempié', 'Añadir a Comida', 'Añadir a Merienda', 'Añadir a Cena', 'Añadir a Otros'])
  await page.getByRole('button', { name: 'Añadir a Tentempié' }).tap()
  const hoja = page.getByRole('dialog', { name: /Añadir a tentempié/ })
  await hoja.getByRole('searchbox', { name: 'Buscar producto' }).fill('mandarina')
  await hoja.getByRole('button', { name: /^Mandarina/ }).tap()
  await expect(hoja.getByLabel('Cantidad en g')).toHaveValue('70')
  await hoja.getByRole('button', { name: 'Añadir', exact: true }).tap()
  await expect(page.getByText('Mandarina: 37 kcal')).toBeVisible()
  await hoja.getByRole('button', { name: 'Listo' }).tap()
  // Queda en su sitio, entre el desayuno y la comida
  const y = async (nombre: string | RegExp) => (await page.getByRole('button', { name: nombre }).boundingBox())!.y
  const fila = await y(/^Mandarina 70 g/)
  expect(fila).toBeGreaterThan(await y('Añadir a Desayuno'))
  expect(fila).toBeLessThan(await y('Añadir a Tentempié'))
  // Al cambiar el apunte, el tentempié es uno de los momentos
  await page.getByRole('button', { name: /^Mandarina 70 g/ }).tap()
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Tentempié' })).toBeVisible()
  expect(e).toEqual([])
})

test('ayuno: activar 14:10, empezar a mano, cumplirlo y terminar (v0.8.0)', async ({ page }) => {
  const e = errores(page)
  await primerUso(page)
  await page.getByRole('navigation').getByRole('link', { name: 'Comida' }).tap()
  await page.getByRole('radio', { name: 'Ayuno' }).tap()
  await expect(page.getByText(/14:10 las dos primeras semanas/)).toBeVisible()
  await expect(page.getByRole('switch', { name: 'Pasar a 16:8 en dos semanas' })).toBeChecked()
  await page.getByRole('button', { name: 'Empezar el ayuno' }).tap()
  await expect(page.getByText('Ayuno 14:10 guardado')).toBeVisible()
  // Lunes a las 10:00 sin comidas: ventana abierta
  await expect(page.getByText('Ventana de comidas')).toBeVisible()
  await page.getByRole('button', { name: /empezar ahora/ }).tap()
  await expect(page.getByText('Ayunando')).toBeVisible()
  await page.clock.fastForward('14:30:00')
  await expect(page.getByText('Objetivo cumplido')).toBeVisible()
  await page.getByRole('button', { name: 'Terminar' }).tap()
  await expect(page.getByText(/^Ayuno terminado: 14 h 3\d min/)).toBeVisible()
  await expect(page.getByText('Últimos ayunos')).toBeVisible()
  await expect(page.getByLabel('lunes 7: cumplido')).toBeVisible()
  // Hoy enseña el ayuno
  await page.getByRole('navigation').getByRole('link', { name: 'Hoy' }).tap()
  await expect(page.getByText(/^Ventana de comidas|^Ayuno sin empezar|^Ayunando/)).toBeVisible()
  expect(e).toEqual([])
})

test('productos: pegar de Claude con vista previa y errores por línea, y ficha (v0.8.0)', async ({ page }) => {
  const e = errores(page)
  await primerUso(page)
  await page.getByRole('navigation').getByRole('link', { name: 'Comida' }).tap()
  await page.getByRole('button', { name: 'Productos' }).tap()
  await page.getByRole('link', { name: /^Pegar de Claude/ }).tap()
  await page.getByLabel('Respuesta de Claude').fill(['Yogur griego natural | Marca Prueba | Mercadona |  | g | 97 | 6 | 4 | 4 | 7 |  | 0,1 | 1 yogur = 125', 'Pan raro | | | | g | mucho | 3'].join('\n'))
  await expect(page.getByText('Nuevos (1)')).toBeVisible()
  await expect(page.getByText(/^Línea 2: kcal no es un número/)).toBeVisible()
  await page.getByRole('button', { name: 'Guardar 1 producto' }).tap()
  await expect(page.getByText('1 producto nuevo y 0 corregidos')).toBeVisible()
  await page.getByRole('searchbox', { name: 'Buscar producto' }).fill('griego')
  await page.getByRole('button', { name: /^Yogur griego natural/ }).tap()
  await expect(page.getByLabel('Calorías por 100 g')).toHaveValue('97')
  await expect(page.getByText('De Claude.')).toBeVisible()
  expect(e).toEqual([])
})

/* ---------- v0.9.0: escáner, Open Food Facts, etiquetas, Revisar con Claude y alimentación ---------- */

const YOGUR_OFF = {
  status: 1,
  product: {
    product_name_es: 'Yogur natural',
    brands: 'Marca Prueba',
    nutriments: { 'energy-kcal_100g': 61, proteins_100g: 3.6, carbohydrates_100g: 4.7, sugars_100g: 4.7, fat_100g: 3.1, fiber_100g: 0, salt_100g: 0.13 },
    serving_size: '1 yogur (125 g)',
    serving_quantity: 125,
  },
}

/** Open Food Facts simulado: solo conoce el yogur; anota las direcciones pedidas para ver que solo sale el código */
async function offSimulado(p: Page): Promise<string[]> {
  const pedidas: string[] = []
  await p.route('https://world.openfoodfacts.org/**', (r) => {
    pedidas.push(r.request().url())
    const conocido = r.request().url().includes('/product/4006381333931.json')
    return r.fulfill({ status: conocido ? 200 : 404, contentType: 'application/json', body: JSON.stringify(conocido ? YOGUR_OFF : { status: 0 }) })
  })
  return pedidas
}

/**
 * Espera a que un apartado de los datos esté escrito en el iPhone. La app enseña cada cambio antes de terminar de
 * guardarlo; si la prueba recarga la página a mitad, se pierde (fallaba a veces en GitHub, v0.12.0)
 */
async function enDisco(p: Page, campo: string) {
  const leer = () =>
    p.evaluate(
      (c) =>
        new Promise<boolean>((ok) => {
          const r = indexedDB.open('puchigym')
          r.onerror = () => ok(false)
          r.onsuccess = () => {
            const g = r.result.transaction('estado').objectStore('estado').get('datos')
            g.onerror = () => ok(false)
            g.onsuccess = () => {
              r.result.close()
              const v = (g.result as Record<string, unknown> | undefined)?.[c]
              ok(Array.isArray(v) ? v.length > 0 : v !== null && v !== undefined)
            }
          }
        }),
      campo,
    )
  await expect.poll(leer).toBe(true)
}

async function configurarComida(p: Page) {
  await p.getByRole('navigation').getByRole('link', { name: 'Comida' }).tap()
  await p.getByLabel('Edad en años').fill('40')
  await p.getByLabel('Altura en cm').fill('175')
  await p.getByRole('radio', { name: 'Mujer' }).tap()
  await p.getByRole('button', { name: 'Calcular y empezar' }).tap()
  await expect(p.getByText(/^Te quedan/)).toBeVisible()
  // Las pruebas siguen a menudo recargando la página (page.goto): antes, la comida tiene que estar en el disco
  await enDisco(p, 'comida')
}

/** Un EAN-13 dibujado en el navegador, como lo haría la cámara: PNG en un Buffer */
async function fotoCodigo(p: Page, codigo: string): Promise<Buffer> {
  const url = await p.evaluate((c) => {
    const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011']
    const G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111']
    const R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100']
    const PARIDAD = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL']
    const d = c.split('').map(Number)
    let bits = '101'
    for (let i = 1; i <= 6; i++) bits += (PARIDAD[d[0]][i - 1] === 'L' ? L : G)[d[i]]
    bits += '01010'
    for (let i = 7; i <= 12; i++) bits += R[d[i]]
    bits += '101'
    const m = 4
    const canvas = document.createElement('canvas')
    canvas.width = bits.length * m + 120
    canvas.height = 260
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = '#000'
    for (let i = 0; i < bits.length; i++) if (bits[i] === '1') ctx.fillRect(60 + i * m, 30, m, 200)
    return canvas.toDataURL('image/png')
  }, codigo)
  return Buffer.from(url.split(',')[1], 'base64')
}

test('escáner: código escrito, Open Food Facts y vuelta a apuntarlo; el ya guardado se apunta directo (v0.9.0)', async ({ page }) => {
  const e = errores(page)
  const pedidas = await offSimulado(page)
  await primerUso(page)
  await configurarComida(page)
  await page.getByRole('button', { name: 'Añadir a Desayuno' }).tap()
  await page.getByRole('dialog').getByRole('button', { name: 'Escanear código de barras' }).tap()
  const escaner = page.getByRole('dialog', { name: 'Escanear código de barras' })
  await expect(escaner).toBeVisible()
  // Sin cámara en la prueba: se escribe el código. Un dígito de control erróneo no deja buscar
  await escaner.getByRole('button', { name: 'Escribirlo' }).tap()
  await escaner.getByLabel('Código de barras').fill('4006381333932')
  await expect(escaner.getByText('Revisa el código: alguna cifra no cuadra.')).toBeVisible()
  await escaner.getByLabel('Código de barras').fill('4006381333931')
  await escaner.getByRole('button', { name: 'Buscar' }).tap()
  // No está en la lista: ficha nueva con lo que trae Open Food Facts
  await expect(page.getByText('Datos de Open Food Facts: revísalos con la etiqueta antes de guardar.')).toBeVisible()
  await expect(page.getByLabel('Nombre', { exact: true })).toHaveValue('Yogur natural')
  await expect(page.getByLabel('Calorías por 100 g')).toHaveValue('61')
  expect(pedidas).toHaveLength(1)
  expect(new URL(pedidas[0]).pathname).toBe('/api/v2/product/4006381333931.json')
  await page.getByRole('button', { name: 'Guardar y apuntar' }).tap()
  // De vuelta en Comida, con el yogur listo para apuntar en el desayuno. Sin aviso de «añadido» encima del pie (v0.11.1)
  const hoja = page.getByRole('dialog', { name: /Añadir a desayuno/ })
  await expect(hoja.getByLabel('Cantidad en g')).toHaveValue('125')
  await expect(page.getByRole('status')).toHaveCount(0)
  // La hora abre su selector, no el teclado: la hoja no sube (v0.11.1)
  await hoja.getByLabel('Hora').focus()
  await page.waitForTimeout(1500)
  expect((await hoja.boundingBox())!.y).toBeGreaterThan(200)
  await hoja.getByLabel('Hora').blur()
  await hoja.getByRole('button', { name: 'Añadir', exact: true }).tap()
  await expect(page.getByText('Yogur natural: 76 kcal')).toBeVisible()
  // Con la hoja abierta, el aviso va arriba, sin tapar la hoja (v0.11.1)
  const aviso = (await page.getByRole('status').boundingBox())!
  expect(aviso.y + aviso.height).toBeLessThanOrEqual((await hoja.boundingBox())!.y)
  // Escanear otra vez el mismo: ya está en la lista y va directo a la cantidad, sin consultar fuera
  await hoja.getByRole('button', { name: 'Escanear código de barras' }).tap()
  await escaner.getByRole('button', { name: 'Escribirlo' }).tap()
  await escaner.getByLabel('Código de barras').fill('4006381333931')
  await escaner.getByRole('button', { name: 'Buscar' }).tap()
  await expect(hoja.getByLabel('Cantidad en g')).toHaveValue('125')
  expect(pedidas).toHaveLength(1)
  expect(e).toEqual([])
})

test('escáner con foto: el lector lee un EAN-13 de verdad (v0.9.0)', async ({ page }) => {
  const e = errores(page)
  await offSimulado(page)
  await primerUso(page)
  await configurarComida(page)
  await page.getByRole('button', { name: 'Productos' }).tap()
  await page.getByRole('button', { name: 'Escanear código de barras' }).tap()
  await page.locator('input[aria-label="Foto del código de barras"]').setInputFiles({ name: 'codigo.png', mimeType: 'image/png', buffer: await fotoCodigo(page, '4006381333931') })
  await expect(page.getByText('Datos de Open Food Facts: revísalos con la etiqueta antes de guardar.')).toBeVisible({ timeout: 15000 })
  await expect(page.getByLabel('Código', { exact: true })).toHaveValue('4006381333931')
  expect(e).toEqual([])
})

test('etiquetas: producto que no está, foto, Revisar con Claude y pegar la respuesta las borra (v0.9.0)', async ({ page }) => {
  const e = errores(page)
  await offSimulado(page)
  await primerUso(page)
  await configurarComida(page)
  await page.getByRole('button', { name: 'Productos' }).tap()
  await page.getByRole('button', { name: 'Escanear código de barras' }).tap()
  const escaner = page.getByRole('dialog', { name: 'Escanear código de barras' })
  await escaner.getByRole('button', { name: 'Escribirlo' }).tap()
  await escaner.getByLabel('Código de barras').fill('96385074')
  await escaner.getByRole('button', { name: 'Buscar' }).tap()
  await expect(page.getByText(/^No está en Open Food Facts/)).toBeVisible()
  await page.getByLabel('Nombre', { exact: true }).fill('Galletas de avena')
  await page.locator('[data-foto-etiqueta]').setInputFiles({ name: 'etiqueta.png', mimeType: 'image/png', buffer: PNG })
  await expect(page.getByText('Foto guardada: mándala a Claude con «Revisar con Claude»')).toBeVisible()
  await expect(page.getByText(/^1 foto pendiente de mandar a Claude/)).toBeVisible()
  // Revisar con Claude: la foto con lo que se sabía del producto y el texto que se manda
  await page.getByRole('link', { name: /^Revisar con Claude/ }).tap()
  await expect(page.getByText('Fotos de etiquetas (1)')).toBeVisible()
  await expect(page.getByText('Etiqueta 1: Galletas de avena, código 96385074')).toBeVisible()
  await expect(page.getByRole('button', { name: '1. Copiar el texto' })).toBeVisible()
  await page.getByRole('button', { name: 'Ver el texto que se manda' }).tap()
  await expect(page.getByLabel('Texto para Claude')).toContainText('Fotos de etiquetas (van adjuntas, en este orden)')
  // La respuesta de Claude con el código de la foto: el producto entra como sacado de la etiqueta
  await page.getByRole('button', { name: /^Pegar de Claude/ }).tap()
  await page.getByLabel('Respuesta de Claude').fill('Galletas de avena | Marca | Mercadona | 96385074 | g | 450 | 8 | 65 | 20 | 17 | 6 | 0,5 | 1 galleta = 12')
  await page.getByRole('button', { name: 'Guardar 1 producto' }).tap()
  await expect(page.getByText('1 producto nuevo y 0 corregidos. 1 foto de etiqueta se borra')).toBeVisible()
  // Vuelve a Revisar con Claude y, pasado el aviso con Deshacer, la foto ya no está
  await expect(page.getByRole('heading', { name: 'Revisar con Claude' })).toBeVisible()
  await page.clock.fastForward(7000)
  await expect(page.getByText('Fotos de etiquetas (0)')).toBeVisible()
  // Al volver, la ficha nueva de ese código abre el producto ya guardado, no una ficha vacía
  await page.locator('[data-volver]').tap()
  await expect(page.getByLabel('Nombre', { exact: true })).toHaveValue('Galletas de avena')
  await expect(page.getByText('De la foto de la etiqueta.')).toBeVisible()
  await page.locator('[data-volver]').tap()
  await page.getByRole('searchbox', { name: 'Buscar producto' }).fill('avena')
  await expect(page.getByRole('button', { name: /^Galletas de avena/ })).toBeVisible()
  expect(e).toEqual([])
})

test('alimentación: datos de prueba, semanas en Progreso, proyección en Peso y análisis con Claude (v0.9.0)', async ({ page }) => {
  const e = errores(page)
  await primerUso(page)
  await configurarComida(page)
  await page.goto('/ajustes/pruebas')
  await page.getByRole('button', { name: 'Cargar datos de prueba' }).tap()
  await expect(page.getByText('Datos de prueba cargados')).toBeVisible()
  // Peso: la previsión con lo que se come y lo que se entrena (v0.10.0)
  await page.getByRole('navigation').getByRole('link', { name: 'Peso' }).tap()
  await expect(page.getByText(/con lo que comes y lo que entrenas\.$/)).toBeVisible()
  await page.getByRole('link', { name: 'Previsión' }).tap()
  await expect(page.getByText('De dónde sale')).toBeVisible()
  await expect(page.getByText(/^Media de \d+ días apuntados enteros en 2 semanas$/)).toBeVisible()
  await expect(page.getByText(/^Tu báscula marca/)).toBeVisible()
  await page.getByRole('button', { name: 'Peso', exact: true }).tap()
  // Progreso: calorías, semanas de comida y el análisis para Claude
  await page.getByRole('navigation').getByRole('link', { name: 'Progreso' }).tap()
  await expect(page.getByRole('img', { name: /comido frente a gasto/ })).toBeVisible()
  await expect(page.getByText('Proteína', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Semanas', exact: true }).tap()
  await expect(page.getByText('Comida y ayuno')).toBeVisible()
  await page.getByRole('button', { name: 'Progreso', exact: true }).tap()
  await page.getByRole('button', { name: /^Analizar con Claude/ }).tap()
  const hoja = page.getByRole('dialog')
  await expect(hoja.getByLabel('Texto para Claude')).toContainText('PREVISIÓN DEL PESO')
  await hoja.getByRole('radio', { name: 'Comida' }).tap()
  await expect(hoja.getByLabel('Texto para Claude')).toContainText('Analiza mi alimentación de las últimas 2 semanas')
  await hoja.getByRole('radio', { name: '4 semanas' }).tap()
  await expect(hoja.getByLabel('Texto para Claude')).toContainText('últimas 4 semanas')
  await hoja.getByRole('switch', { name: 'Incluir el peso' }).tap()
  await expect(hoja.getByLabel('Texto para Claude')).not.toContainText('Peso (media de 7 días)')
  await hoja.getByRole('button', { name: 'Listo' }).tap()
  // Comida: con tres semanas de datos, la app propone ajustar el objetivo o no hay nada que ajustar
  await page.getByRole('navigation').getByRole('link', { name: 'Comida' }).tap()
  await expect(page.getByText(/^Te quedan|^Te has pasado/)).toBeVisible()
  expect(e).toEqual([])
})

test('previsión del peso, «¿Y si…?», calorías, marcas e hitos (v0.10.0)', async ({ page }) => {
  const e = errores(page)
  await primerUso(page)
  await configurarComida(page)
  await page.goto('/ajustes/pruebas')
  await page.getByRole('button', { name: 'Cargar datos de prueba' }).tap()
  await expect(page.getByText('Datos de prueba cargados')).toBeVisible()
  await page.getByRole('navigation').getByRole('link', { name: 'Progreso' }).tap()
  // Previsión: fecha sin el año (queda cerca), reparto entre comida y entrenos y contraste con la báscula
  await expect(page.getByText(/^79 kg hacia el \d+ de [a-z]+$/)).toBeVisible()
  await expect(page.getByText(/^Comida: [\d,]+ kg$/)).toBeVisible()
  await expect(page.getByText(/^Entrenos: [\d,]+ kg$/)).toBeVisible()
  await page.getByRole('link', { name: 'Previsión' }).tap()
  await expect(page.getByRole('heading', { name: 'Previsión' })).toBeVisible()
  // ¿Y si…?: comer 100 kcal menos adelanta la fecha; una bici más se añade a la semana
  await page.getByRole('button', { name: '¿Y si…?' }).tap()
  const hoja = page.getByRole('dialog')
  await hoja.getByRole('button', { name: 'Menos: Comida al día' }).tap()
  await expect(hoja.getByText('100 kcal menos')).toBeVisible()
  await expect(hoja.getByText(/^Llegarías hacia el/)).toBeVisible()
  await expect(hoja.getByText(/antes\. Cada semana, [\d,]+ kg menos: [\d,]+ kg por lo que comes y [\d,]+ kg por lo que entrenas\.$/)).toBeVisible()
  await hoja.getByRole('button', { name: 'Más: Bici' }).tap()
  await hoja.getByRole('button', { name: 'Añadir a mi semana' }).tap()
  await expect(page.getByText('Tu semana: 3 sesiones de fuerza y 3 de bici')).toBeVisible()
  await hoja.getByRole('button', { name: 'Listo' }).tap()
  // Calorías por semana
  await page.getByRole('button', { name: 'Progreso', exact: true }).tap()
  await page.getByRole('link', { name: 'Calorías, media al día' }).tap()
  await expect(page.getByRole('heading', { name: 'Calorías' })).toBeVisible()
  await expect(page.getByText(/^Semana del/).first()).toBeVisible()
  // Marcas: un ejercicio abre su evolución y «‹ Marcas» vuelve sin cambiar de pestaña
  await page.getByRole('button', { name: 'Progreso', exact: true }).tap()
  await page.getByRole('link', { name: 'Fuerza', exact: true }).tap()
  await expect(page.getByText('nueva', { exact: true }).first()).toBeVisible()
  await page.getByRole('link', { name: /^Sentadilla goblet/ }).first().tap()
  await expect(page.getByText('Cómo se hace', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Marcas' }).tap()
  await expect(page.getByRole('heading', { name: 'Marcas' })).toBeVisible()
  // Peso: el siguiente hito lleva a todos, con su fecha prevista
  await page.getByRole('navigation').getByRole('link', { name: 'Peso' }).tap()
  await page.getByRole('link', { name: /^Siguiente hito/ }).tap()
  await expect(page.getByText(/^Con la media en 84,0 kg\. Hacia el/)).toBeVisible()
  expect(e).toEqual([])
})

test('añadir comida: «Listo» o cerrar apuntan lo que está en pantalla y la hoja enseña lo ya apuntado (v0.9.1)', async ({ page }) => {
  const e = errores(page)
  await primerUso(page)
  await configurarComida(page)
  await page.getByRole('button', { name: 'Añadir a Cena' }).tap()
  const hoja = page.getByRole('dialog', { name: /^Añadir a cena/ })
  await hoja.getByRole('searchbox', { name: 'Buscar producto' }).fill('platano')
  await hoja.getByRole('button', { name: /^Plátano/ }).tap()
  await hoja.getByRole('button', { name: 'Añadir', exact: true }).tap()
  // Lo apuntado se ve en la propia hoja y cuenta en el título
  await expect(hoja.getByText('Ya apuntado en cena')).toBeVisible()
  await expect(hoja.getByText('120 g, 107 kcal')).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Añadir a cena (1)' })).toBeVisible()
  // Otro producto con su cantidad y «Listo», sin tocar «Añadir»: se apunta igual (antes se perdía)
  await hoja.getByRole('searchbox', { name: 'Buscar producto' }).fill('yogur natural')
  await hoja.getByRole('button', { name: /^Yogur natural/ }).first().tap()
  await hoja.getByLabel('Cantidad en g').fill('200')
  await hoja.getByRole('button', { name: 'Listo' }).tap()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText(/^Yogur natural: \d+ kcal$/)).toBeVisible()
  await expect(page.getByRole('button', { name: /^Yogur natural 200 g/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Plátano 120 g/ })).toBeVisible()
  // Apunte rápido cerrado de otra forma (aquí, con Escape): también se apunta
  await page.getByRole('button', { name: 'Añadir a Comida' }).tap()
  const hoja2 = page.getByRole('dialog', { name: /^Añadir a comida/ })
  await hoja2.getByRole('button', { name: /^Apunte rápido/ }).tap()
  await hoja2.getByRole('textbox').first().fill('Menú del día')
  await hoja2.getByLabel('Calorías').fill('850')
  await page.keyboard.press('Escape')
  await expect(page.getByText('Menú del día: 850 kcal')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Menú del día/ })).toBeVisible()
  // Sin cantidad no se apunta, y se dice
  await page.getByRole('button', { name: 'Añadir a Merienda' }).tap()
  const hoja3 = page.getByRole('dialog', { name: /^Añadir a merienda/ })
  await hoja3.getByRole('searchbox', { name: 'Buscar producto' }).fill('platano')
  await hoja3.getByRole('button', { name: /^Plátano/ }).tap()
  await hoja3.getByLabel('Cantidad en g').fill('')
  await expect(hoja3.getByRole('button', { name: 'Añadir', exact: true })).toBeDisabled()
  await hoja3.getByRole('button', { name: 'Listo' }).tap()
  await expect(page.getByText('Plátano no se ha apuntado: falta la cantidad')).toBeVisible()
  await expect(page.getByRole('heading', { name: /^Merienda/ })).toHaveText('Merienda')
  expect(e).toEqual([])
})

test('bici para ver una serie en grande y en horizontal, y libre con cronómetro (v0.11.0)', async ({ page }) => {
  const e = errores(page)
  await primerUso(page)
  await page.goto('/entrenar')
  await page.getByRole('radio', { name: 'Bici' }).tap()
  await page.getByRole('link', { name: /^Capítulo de 25 minutos/ }).tap()
  await expect(page.getByRole('heading', { name: 'Capítulo de 25 minutos' })).toBeVisible()
  await expect(page.getByText(/^Sin voz, para no tapar la serie/)).toBeVisible()
  await page.getByRole('button', { name: 'Empezar', exact: true }).tap()
  // Al volver de la serie, en grande: en qué fase va, cuánto queda y qué viene después
  await page.clock.fastForward('07:00')
  await expect(page.getByText(/^Fase 2 de 4\. Quedan 1[78]:\d\d en total$/)).toBeVisible()
  await expect(page.getByText('Moderado', { exact: true })).toBeVisible()
  await expect(page.getByText(/^Después: fuerte, \d+ W$/)).toBeVisible()
  await expect(page.locator('.a-dos-metros')).toBeVisible()
  // En horizontal con la rotación bloqueada: se gira la pantalla a un lado, al otro y vuelve a vertical
  await page.getByRole('button', { name: 'Poner en horizontal' }).tap()
  await expect(page.locator('[data-giro="90"]')).toBeVisible()
  await expect(page.getByText('Cambia en')).toBeVisible()
  await page.getByRole('button', { name: 'Dar la vuelta' }).tap()
  await expect(page.locator('[data-giro="-90"]')).toBeVisible()
  await page.getByRole('button', { name: 'Poner en vertical' }).tap()
  await expect(page.locator('[data-giro]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Terminar', exact: true }).tap()
  await page.waitForTimeout(500)
  await page.getByRole('alertdialog').getByRole('button', { name: 'Terminar' }).tap()
  await expect(page.getByRole('heading', { name: 'Bici terminada' })).toBeVisible()
  await page.getByRole('button', { name: 'Guardar', exact: true }).tap()
  await expect(page.getByRole('heading', { name: 'Guardada' })).toBeVisible()
  // Libre con cronómetro: se pedalea a su ritmo y al terminar se apuntan los vatios medios
  await page.goto('/entrenar')
  await page.getByRole('radio', { name: 'Bici' }).tap()
  await page.getByRole('link', { name: /^Libre con cronómetro/ }).tap()
  await expect(page.getByRole('heading', { name: 'Libre con cronómetro' })).toBeVisible()
  await page.getByRole('button', { name: 'Empezar', exact: true }).tap()
  await page.clock.fastForward('32:00')
  await expect(page.getByText(/^32:0\d$/)).toBeVisible()
  await page.getByRole('button', { name: 'Terminar', exact: true }).tap()
  await page.waitForTimeout(500)
  await page.getByRole('alertdialog').getByRole('button', { name: 'Terminar' }).tap()
  await expect(page.getByRole('heading', { name: 'Bici terminada' })).toBeVisible()
  await expect(page.getByText('Apunta los vatios medios que marca la pantalla de la bici.')).toBeVisible()
  await expect(page.getByText('32 min', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Más vatios medios' }).tap()
  // Otro tiempo que el del cronómetro y las calorías del reloj, que cuentan (v0.13.0)
  await page.getByRole('textbox', { name: 'Minutos' }).fill('35')
  await page.getByRole('textbox', { name: 'Calorías quemadas' }).fill('300')
  await expect(page.getByText('35 min', { exact: true })).toBeVisible()
  await expect(page.getByText('300 kcal', { exact: true })).toBeVisible()
  await expect(page.getByText('las que has apuntado')).toBeVisible()
  await page.getByRole('button', { name: 'Guardar', exact: true }).tap()
  await expect(page.getByRole('heading', { name: 'Guardada' })).toBeVisible()
  await page.goto('/progreso/historial')
  await expect(page.getByText(/Bici: capítulo de 25 minutos/).first()).toBeVisible()
  await expect(page.getByText('Bici a mi aire').first()).toBeVisible()
  expect(e).toEqual([])
})

test('prueba de nivel: 3 segundos para colocarse antes del cronómetro y «A dos metros» (v0.11.0)', async ({ page }) => {
  const e = errores(page)
  await primerUso(page, 'cuerpo')
  await page.goto('/entreno/prueba-cuerpo')
  await page.getByRole('button', { name: 'Empezar', exact: true }).tap()
  // «A dos metros» desde el propio entreno: se queda para las próximas sesiones
  await page.getByRole('button', { name: 'A dos metros' }).tap()
  await expect(page.getByRole('button', { name: 'A dos metros' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.a-dos-metros')).toBeVisible()
  // Hasta la plancha, que va con cronómetro: su botón «Empezar» es el único de la pantalla
  const empezarCrono = page.getByRole('button', { name: 'Empezar', exact: true })
  for (let i = 0; i < 20 && !(await empezarCrono.isVisible()); i++) {
    await page.getByRole('button', { name: 'Saltar este paso' }).tap()
  }
  await expect(page.getByText('Lo que aguantes')).toBeVisible()
  await empezarCrono.tap()
  await expect(page.getByText('Prepárate')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Guardar', exact: true })).toBeDisabled()
  await page.clock.fastForward('00:05')
  await expect(page.getByText('Prepárate')).toBeHidden()
  await expect(page.getByText(/^0:0[1-3]$/)).toBeVisible()
  await page.getByRole('button', { name: 'Parar' }).tap()
  await expect(page.getByRole('button', { name: 'Guardar', exact: true })).toBeEnabled()
  await page.getByRole('button', { name: 'Guardar', exact: true }).tap()
  const terminar = page.getByRole('button', { name: 'Terminar', exact: true })
  if (await terminar.isVisible()) {
    await terminar.tap()
    await page.getByRole('button', { name: 'Terminar y guardar' }).tap()
  }
  await expect(page.getByRole('heading', { name: 'Sesión terminada' })).toBeVisible()
  // Cuenta lo aguantado desde que arrancó el cronómetro, no la cuenta atrás
  await expect(page.getByText(/^[1-3] s$/)).toBeVisible()
  await page.goto('/ajustes/apariencia')
  await expect(page.getByRole('switch', { name: 'A dos metros' })).toHaveAttribute('aria-checked', 'true')
  expect(e).toEqual([])
})

test('bici: tiempo, vatios y calorías como se quiera, también en una sesión ya guardada (v0.13.0)', async ({ page }) => {
  const e = errores(page)
  await primerUso(page)
  await page.goto('/bici-apuntar')
  const minutos = page.getByRole('textbox', { name: 'Minutos' })
  await minutos.fill('47')
  // Los botones van al múltiplo de 5 más cercano
  await page.getByRole('button', { name: 'Más minutos' }).tap()
  await expect(minutos).toHaveValue('50')
  await page.getByRole('button', { name: 'Menos minutos' }).tap()
  await expect(minutos).toHaveValue('45')
  await minutos.fill('47')
  await page.getByRole('textbox', { name: 'Vatios medios' }).fill('137')
  // Sin calorías, las estimadas con los vatios: 137 W durante 47 minutos
  await expect(page.getByText('386 kcal', { exact: true })).toBeVisible()
  await page.getByRole('textbox', { name: 'Calorías quemadas' }).fill('412')
  await expect(page.getByText('412 kcal', { exact: true })).toBeVisible()
  await expect(page.getByText('Las que has apuntado')).toBeVisible()
  await page.getByRole('button', { name: 'Guardar' }).tap()
  await expect(page.getByText(/^Bici apuntada: 47 min y 412 kcal/)).toBeVisible()
  // En el historial se cambia lo ya guardado, con Deshacer
  await page.goto('/progreso/historial')
  await page.getByRole('button', { name: /^Bici a mi aire/ }).first().tap()
  const hoja = page.getByRole('dialog')
  await expect(hoja.getByText('kcal apuntadas')).toBeVisible()
  await expect(hoja.getByText('137 W')).toBeVisible()
  await hoja.getByRole('button', { name: 'Cambiar tiempo, vatios o calorías' }).tap()
  await hoja.getByRole('textbox', { name: 'Minutos' }).fill('52')
  await hoja.getByRole('textbox', { name: 'Calorías quemadas' }).fill('')
  await hoja.getByRole('button', { name: 'Guardar cambios' }).tap()
  await expect(page.getByRole('status').getByText('Bici cambiada')).toBeVisible()
  await expect(hoja.getByText('kcal estimadas')).toBeVisible()
  await expect(hoja.getByText('427', { exact: true })).toBeVisible()
  await expect(hoja.getByText(/\. 52 min$/)).toBeVisible()
  await page.getByRole('button', { name: 'Deshacer' }).tap()
  await expect(hoja.getByText('kcal apuntadas')).toBeVisible()
  await expect(hoja.getByText('412', { exact: true })).toBeVisible()
  expect(e).toEqual([])
})

test('entreno a medias tras un cuelgue: al volver, lo principal es seguir; y una sesión se marca como completa (v0.14.0)', async ({ page }) => {
  const e = errores(page)
  await primerUso(page)
  // Dentro de la app, desde el programa: el gesto de volver de iOS va a la pantalla anterior sin recargar
  await page.goto('/entrenar/programa/primeras-4-semanas')
  await page.getByRole('link', { name: /^1 Semana 1, día a/ }).tap()
  await expect(page).toHaveURL(/\/entreno\/ini-a$/)
  await page.getByRole('button', { name: 'Empezar', exact: true }).tap()
  for (let i = 0; i < 12 && !(await page.getByRole('button', { name: 'Hecho', exact: true }).isVisible()); i++) {
    await page.getByRole('button', { name: 'Saltar este paso' }).tap()
  }
  await page.getByRole('button', { name: 'Hecho', exact: true }).tap()
  await expect(page.getByText('Descanso', { exact: true })).toBeVisible()
  // El gesto de volver de iOS saca de la pantalla del entreno sin «Salir sin guardar»: queda en el registro
  await page.goBack()
  await expect(page).toHaveURL(/\/entrenar\/programa\//)
  const registro = () => page.evaluate(() => localStorage.getItem('puchigym-registro') ?? '')
  expect(await registro()).toContain('Pantalla del entreno cerrada a medias')
  // Al entrar otra vez en la sesión, el botón grande es seguir, con lo que se lleva hecho
  await page.goto('/entreno/ini-a')
  await expect(page.getByText(/Tienes esta sesión a medias: llevas 1 serie de \d+/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Empezar', exact: true })).toHaveCount(0)
  // Arriba, nada más entrar, y abajo en lugar de «Empezar»
  await expect(page.getByRole('button', { name: 'Seguir donde lo dejé' })).toHaveCount(2)
  await page.getByRole('button', { name: 'Seguir donde lo dejé' }).first().tap()
  await expect(page.getByText('En pausa')).toBeVisible()
  await page.getByRole('button', { name: 'Seguir', exact: true }).tap()
  await page.getByRole('button', { name: 'Terminar', exact: true }).tap()
  await page.getByRole('button', { name: 'Terminar y guardar' }).tap()
  await page.getByRole('button', { name: 'Guardar', exact: true }).tap()
  await expect(page.getByRole('heading', { name: 'Guardada' })).toBeVisible()
  // Después, en el historial: lo que faltaba, con su objetivo y las calorías de la sesión entera
  await page.goto('/progreso/historial')
  await page.getByRole('button', { name: /^Día A: cadera y empuje/ }).first().tap()
  const hoja = page.getByRole('dialog')
  await expect(hoja.getByText('1', { exact: true })).toBeVisible()
  await hoja.getByRole('button', { name: 'Marcar como completa' }).tap()
  const aviso = page.getByRole('alertdialog')
  const texto = (await aviso.getByText(/^Se apuntan \d+ series que faltan/).textContent()) ?? ''
  const kcal = /y ([\d.]+) kcal estimadas/.exec(texto)?.[1]
  expect(kcal).toBeTruthy()
  await aviso.getByRole('button', { name: 'Marcar como completa' }).tap()
  await expect(page.getByRole('status').getByText('Sesión completa')).toBeVisible()
  await expect(hoja.getByText(kcal!, { exact: true })).toBeVisible()
  await expect(hoja.getByText('apuntada después').first()).toBeVisible()
  await expect(hoja.getByRole('button', { name: 'Marcar como completa' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Deshacer' }).tap()
  await expect(hoja.getByRole('button', { name: 'Marcar como completa' })).toBeVisible()
  expect(e).toEqual([])
})

test('un bloqueo de la app queda en el registro, medido desde otro hilo (v0.14.0)', async ({ page }) => {
  const e = errores(page)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Entrena en casa con PuchiGym' })).toBeVisible()
  await page.waitForTimeout(1500)
  // La app, bloqueada 6,5 segundos
  await page.evaluate(() => {
    const t = Date.now()
    while (Date.now() - t < 6500) {
      // bloqueo
    }
  })
  await expect.poll(() => page.evaluate(() => localStorage.getItem('puchigym-registro') ?? ''), { timeout: 8000 }).toContain('La app ha estado bloqueada')
  expect(e).toEqual([])
})
