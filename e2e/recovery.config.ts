import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './recovery',
  timeout: 240_000,
  expect: { timeout: 60_000 },
  workers: 1,
  use: {
    navigationTimeout: 90_000,
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE },
  },
})
