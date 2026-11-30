import { defineConfig, devices } from '@playwright/test'

/**
 * End-to-end tests: a real browser against the real backend with its demo data.
 *
 * Start the backend first (in the homehelp repo):
 *   docker compose up -d && HOMEHELP_DEMO_DATA=true ./mvnw spring-boot:run
 * then `npm run e2e`. The frontend dev server is started here (or reused if running).
 *
 * Elsewhere: E2E_BASE_URL is the frontend to test (then no dev server is started) and
 * VITE_API_URL its backend, e.g. a second stack on a clean database.
 */
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:5173'

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  // The journeys share one database; run them one after another.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL,
    locale: 'en-GB',
    timezoneId: 'Europe/London',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: 'npm run dev', url: baseURL, reuseExistingServer: true, timeout: 60_000 },
})
