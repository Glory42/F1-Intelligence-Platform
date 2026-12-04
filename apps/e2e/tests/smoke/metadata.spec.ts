import { test, expect } from '@playwright/test';

const PAGES = [
  '/',
  '/races?year=2026',
  '/races/1',
  '/races/1/race-story',
  '/races/1/telemetry',
  '/drivers?year=2025',
  '/drivers/10?year=2025',
  '/teams?year=2026',
  '/teams/1?year=2026',
  '/circuits/monza',
  '/prediction',
  '/prediction/1',
  '/history',
  '/docs/frontend',
];

test('every main page has a unique description and image alt text', async ({ page }) => {
  const descriptions = new Map<string, string>();

  for (const path of PAGES) {
    await page.goto(path);

    const description = await page.locator('meta[name="description"]').getAttribute('content');
    expect(description, `${path} description`).toBeTruthy();
    expect(description!.length, `${path} description length`).toBeLessThanOrEqual(160);
    if (path !== '/') {
      expect(description, `${path} still uses the generic description`).not.toBe('F1 race prediction and analytics platform');
    }
    await expect(page.locator('meta[property="og:image:alt"]'), `${path} og:image:alt`).toHaveAttribute('content', /.+/);
    await expect(page.locator('meta[name="twitter:image:alt"]'), `${path} twitter:image:alt`).toHaveAttribute('content', /.+/);
    expect((await page.title()).length, `${path} title length`).toBeLessThanOrEqual(70);

    descriptions.set(path, description!);
  }

  expect(new Set(descriptions.values()).size, 'descriptions are unique').toBe(PAGES.length);
});

test('descriptions name the entity and use live data where there is some', async ({ page }) => {
  await page.goto('/races/1');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /Italian Grand Prix 2025:.*won/);

  await page.goto('/drivers/10?year=2025');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /Max Verstappen/);

  await page.goto('/circuits/monza');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /Monza/);
});
