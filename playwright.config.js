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
    { name: 'firefox', use: { browserName: 'firefox' } },
    {
      name: 'webkit',
      use: { browserName: 'webkit' },
      // Concurrent native drag tests intermittently lose drops on macOS WebKit.
      workers: process.platform === 'darwin' ? 1 : undefined,
    },
  ],
  webServer: { command: 'node scripts/serve.mjs', port: 4175, env: { PORT: '4175' } },
})
