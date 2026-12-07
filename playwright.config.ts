/**
 * Pruebas de navegador (npm run e2e): la app compilada en un iPhone 17 simulado con Chromium. En GitHub
 * se ejecutan antes de publicar. Los archivos van en tests/e2e/*.e2e.ts para no mezclarse con Vitest.
 */
import { defineConfig } from '@playwright/test'

/** iPhone 17: 402 por 874 puntos, pantalla @3x, Safari de iOS 26 */
export const IPHONE_17 = {
  viewport: { width: 402, height: 874 },
  screen: { width: 402, height: 874 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1',
}

export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: '**/*.e2e.ts',
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    ...IPHONE_17,
    browserName: 'chromium',
    baseURL: 'http://localhost:4173',
    locale: 'es-ES',
    timezoneId: 'Europe/Madrid',
    trace: 'off',
  },
  webServer: {
    command: 'npx vite preview --port 4173 --strictPort',
    port: 4173,
    reuseExistingServer: !process.env.CI,
  },
})
