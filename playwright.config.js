import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests',
  workers: 1,
  timeout: 45000,
  use: {
    baseURL: 'http://127.0.0.1:4175',
    reducedMotion: 'reduce',
    launchOptions: { executablePath: process.env.CHROME_PATH },
  },
  webServer: { command: 'node scripts/serve.mjs', port: 4175, env: { PORT: '4175' } },
})
