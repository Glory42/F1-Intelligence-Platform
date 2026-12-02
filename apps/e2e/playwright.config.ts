import { defineConfig, devices } from '@playwright/test';

// Overridable so a developer's own `astro dev` on :4321 isn't silently reused against real data.
const FIXTURE_API_PORT = Number(process.env.E2E_API_PORT ?? 4310);
const WEB_PORT = Number(process.env.E2E_WEB_PORT ?? 4321);

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    // Firefox gets the cross-page smoke set; WebKit also covers a phone viewport below.
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
      testMatch: /(home-hub|race-detail|race-calendar|prediction|global-search|security)\.spec\.ts/,
    },
    { name: 'webkit-mobile', use: { ...devices['iPhone 13'] }, testMatch: /mobile\.spec\.ts/ },
  ],
  webServer: [
    {
      command: `bun run fixtures/server.ts`,
      url: `http://localhost:${FIXTURE_API_PORT}/health`,
      reuseExistingServer: !process.env.CI,
      env: { FIXTURE_API_PORT: String(FIXTURE_API_PORT) },
    },
    {
      // @astrojs/cloudflare doesn't support `astro preview`, so tests run via `astro dev`
      // instead: still the real page frontmatter/runtime, just via Vite's dev server.
      command: `bun run dev --port ${WEB_PORT}`,
      cwd: '../web',
      url: `http://localhost:${WEB_PORT}/`,
      reuseExistingServer: !process.env.CI,
      env: {
        PUBLIC_API_URL: `http://localhost:${FIXTURE_API_PORT}`,
        // Unreachable on purpose: the live forecast must not decide a screenshot's pixels.
        WEATHER_API_URL: 'http://127.0.0.1:1',
      },
      timeout: 30_000,
    },
  ],
});
