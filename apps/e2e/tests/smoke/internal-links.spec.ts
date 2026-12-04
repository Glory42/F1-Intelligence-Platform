import { test, expect } from '@playwright/test';

test('a circuit page reaches its races and drivers within two clicks', async ({ page }) => {
  await page.goto('/circuits/monza?tab=winners');

  await page.locator('a[href^="/races/"]').first().click();
  await expect(page).toHaveURL(/\/races\/\d+/);

  const results = page.getByRole('table', { name: 'Race results' });
  await expect(results.getByRole('link').first()).toHaveAttribute('href', /^\/(drivers|teams)\/\d+/);
});

test('history pages cross-link the all-time driver and constructor pages', async ({ page }) => {
  await page.goto('/history?tab=records');
  const records = page.getByRole('table', { name: 'Most race wins' });
  await expect(records.getByRole('link').first()).toHaveAttribute('href', /^\/history\/drivers\//);

  await page.goto('/history?tab=lineage');
  await expect(page.getByRole('list', { name: 'Red Bull lineage' }).getByRole('link').first())
    .toHaveAttribute('href', /^\/history\/constructors\//);
});
