import { test, expect } from '@playwright/test';

test('opens via keyboard shortcut, shows fixture results, and closes on Escape', async ({ page }) => {
  await page.goto('/');

  const searchInput = page.getByPlaceholder(/search drivers, teams, and circuits/i);
  await expect(searchInput).not.toBeVisible();

  // The palette mounts on first use, so the first press starts a chunk load; retry until it shows.
  await expect(async () => {
    await page.keyboard.press('Control+k');
    await expect(searchInput).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 20_000 });

  await expect(page.getByText('Max Verstappen').first()).toBeVisible();
  await expect(page.getByText('Ferrari').first()).toBeVisible();
  await expect(page.getByText('Autodromo Nazionale Monza').first()).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(searchInput).not.toBeVisible();
});

test('loads the palette code only when it is opened', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');

  // Dev serves the component module; a build serves the hashed palette chunk.
  const paletteRequests = () => page.evaluate(() =>
    performance.getEntriesByType('resource')
      .map((entry) => entry.name)
      .filter((url) => /components\/GlobalSearch\.tsx|GlobalSearch\.[\w-]+\.js/.test(url)));

  expect(await paletteRequests()).toEqual([]);

  await page.keyboard.press('Control+k');
  await expect(page.getByPlaceholder(/search drivers, teams, and circuits/i)).toBeVisible();

  await expect.poll(paletteRequests).not.toEqual([]);
});
