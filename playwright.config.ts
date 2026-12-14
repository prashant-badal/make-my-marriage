import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './e2e',
  testIgnore: '**/recovery/**',
  use: { baseURL: 'http://localhost:3000' },
  webServer: {
    command: process.env.CI ? 'pnpm --filter @mmm/web start' : 'pnpm --filter @mmm/web dev',
    env: { PORT: '3000' },
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
  },
})
