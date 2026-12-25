import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests',
  workers: 3,
  timeout: 45000,
  use: {
    baseURL: 'http://127.0.0.1:4175',
    reducedMotion: 'reduce',
  },
  projects: [
    {
      name: 'chromium',
      use: { browserName: 'chromium', launchOptions: { executablePath: process.env.CHROME_PATH } },
    },
    ...['firefox', 'webkit'].map((browserName) => ({ name: browserName, use: { browserName } })),
  ],
  webServer: { command: 'node scripts/serve.mjs', port: 4175, env: { PORT: '4175' } },
})
