import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4186'
export default defineConfig({
  testDir: './e2e',
  workers: 1,
  forbidOnly: !!process.env.CI,
  timeout: 45000,
  use: {
    baseURL,
    viewport: { width: 1440, height: 940 },
    screenshot: 'only-on-failure',
    launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
  },
  webServer: {
    command: 'node server/start.ts',
    url: baseURL + '/api/health',
    env: { PORT: '4186', BHARAT_MODE: 'demo', DATABASE_PATH: ':memory:', SARVAM_API_KEY: '' },
    reuseExistingServer: false,
  },
})
