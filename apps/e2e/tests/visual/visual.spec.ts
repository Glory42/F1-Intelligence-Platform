import { test, expect, type Page } from '@playwright/test';

// Baselines are Chromium-only: WebKit/Firefox run the behavioural smoke suite, not pixel diffs.
const PAGES = [
  { path: '/', name: 'home' },
  { path: '/races/1', name: 'race' },
  { path: '/drivers/10?year=2026&tab=teammate', name: 'driver' },
  { path: '/prediction/1', name: 'prediction' },
  { path: '/circuits/monza', name: 'circuit' },
];

async function stabilize(page: Page, path: string): Promise<void> {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(path);
  await page.waitForLoadState('networkidle');
  await page.evaluate(async () => { await document.fonts.ready; });
}

function masks(page: Page) {
  return [
    page.locator('#home-countdown, #race-countdown'),
    page.locator('time[data-local-time]'),
  ];
}

for (const viewport of [
  { label: 'desktop', width: 1280, height: 800 },
  { label: 'phone', width: 375, height: 800 },
]) {
  for (const target of PAGES) {
    test(`${target.name} at ${viewport.label}`, async ({ page, browserName }) => {
      test.skip(browserName !== 'chromium', 'Chromium baselines');
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await stabilize(page, target.path);

      await expect(page).toHaveScreenshot(`${target.name}-${viewport.label}.png`, {
        fullPage: true,
        animations: 'disabled',
        mask: masks(page),
        maxDiffPixelRatio: 0.01,
      });
    });
  }
}
