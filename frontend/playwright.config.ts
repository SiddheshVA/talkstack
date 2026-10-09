import { defineConfig, devices } from '@playwright/test'

/*
 * End-to-end tests against the real backend (no AI keys needed: endpoints that call the AI are mocked per test)
 * and the Vite dev server. Both are started if they are not already running.
 *
 *   npm run e2e          behaviour tests (e2e/*.e2e.ts)
 *   npm run screenshots  refreshes docs/screenshots (e2e/screenshots.spec.ts)
 *
 * Test accounts are e2e.*@example.com / shots.*@example.com; remove them with the backend's TestAccountCleanupRunner.
 * Browser: the installed Edge on Windows (no download needed), Playwright's Chromium elsewhere
 * (`npx playwright install chromium`). Override with PLAYWRIGHT_CHANNEL.
 */
const channel = process.env.PLAYWRIGHT_CHANNEL ?? (process.platform === 'win32' ? 'msedge' : undefined)
const mvnw = process.platform === 'win32' ? 'mvnw.cmd' : './mvnw'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1, // one backend, one Neon database: keep runs predictable
  retries: 0,
  reporter: [['list']],
  timeout: 60_000,
  expect: { timeout: 8_000 },
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'retain-on-failure',
    ...(channel ? { channel } : {}),
  },
  projects: [
    {
      name: 'e2e',
      testMatch: /.*\.e2e\.ts/,
      use: { ...devices['Desktop Chrome'], ...(channel ? { channel } : {}) },
    },
    { name: 'screenshots', testMatch: /screenshots\.spec\.ts/, use: { ...(channel ? { channel } : {}) } },
  ],
  webServer: [
    {
      command: `${mvnw} -q spring-boot:run`,
      cwd: '../backend',
      // Any answer from the API (401 without a token) means it is up
      url: 'http://localhost:8080/api/users/me',
      reuseExistingServer: true,
      timeout: 180_000,
    },
    {
      command: 'npm run dev',
      url: 'http://localhost:5173',
      reuseExistingServer: true,
      timeout: 60_000,
    },
  ],
})
