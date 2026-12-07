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

async function primerUso(p: Page) {
  await p.clock.install({ time: LUNES })
  await p.goto('/')
  await expect(p.getByRole('heading', { name: 'Entrena en casa con PuchiGym' })).toBeVisible()
  await p.getByRole('button', { name: 'Empezar', exact: true }).tap()
  await expect(p.getByRole('heading', { name: 'Tu nivel y tu material' })).toBeVisible()
  await p.getByRole('button', { name: '16 kg' }).tap()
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
  // La técnica se ve sin salir del entreno
  await page.getByRole('button', { name: 'Saltar descanso' }).tap()
  await page.getByRole('button', { name: 'Ver técnica' }).tap()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('button', { name: 'Listo' }).tap()
  await page.getByRole('button', { name: 'Terminar', exact: true }).tap()
  await page.getByRole('button', { name: 'Terminar y guardar' }).tap()
  await expect(page.getByRole('heading', { name: 'Sesión terminada' })).toBeVisible()
  await page.getByRole('button', { name: 'Bien', exact: true }).tap()
  await page.getByRole('button', { name: 'Guardar', exact: true }).tap()
  await expect(page.getByRole('heading', { name: 'Guardada' })).toBeVisible()
  await page.getByRole('button', { name: 'Listo' }).tap()
  await expect(page.getByLabel('lunes: hecho, pesa')).toBeVisible()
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
  // Peso: gráfico, objetivo y simulador
  await page.getByRole('link', { name: 'Peso' }).tap()
  await expect(page.getByRole('img', { name: 'Evolución del peso' })).toBeVisible()
  await expect(page.getByText('media de 7 días', { exact: true })).toBeVisible()
  await expect(page.getByText('¿Y si gastara más?')).toBeVisible()
  // Apuntar peso desde la hoja
  await page.getByRole('button', { name: 'Apuntar peso' }).first().tap()
  await page.getByRole('dialog').getByRole('textbox', { name: 'Peso en kg' }).fill('84,9')
  await page.getByRole('dialog').getByRole('button', { name: 'Guardar' }).tap()
  await expect(page.getByText('84,9 kg apuntados')).toBeVisible()
  // Progreso: semanas y gráfico
  await page.getByRole('link', { name: 'Progreso' }).tap()
  await expect(page.getByRole('img', { name: /Barras por semana/ })).toBeVisible()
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
  await page.getByRole('link', { name: /^Flexiones/ }).tap()
  await expect(page.getByText('Variantes, de más fácil a más difícil')).toBeVisible()
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  // Borrar los datos de prueba deja lo real
  await page.goto('/ajustes/pruebas')
  await page.getByRole('button', { name: 'Borrar los datos de prueba' }).tap()
  await expect(page.getByText('Datos de prueba borrados')).toBeVisible()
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
