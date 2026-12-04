import { test, expect } from '@playwright/test';

test('a circuit page reaches its races and drivers within two clicks', async ({ page }) => {
  await page.goto('/circuits/monza?tab=winners');

  await page.locator('a[href^="/races/"]').first().click();
  await expect(page).toHaveURL(/\/races\/\d+/);

  const results = page.getByRole('table', { name: 'Race results' });
  await expect(results.getByRole('link').first()).toHaveAttribute('href', /^\/(drivers|teams)\/\d+/);
});
