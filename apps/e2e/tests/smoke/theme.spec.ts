import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const PAGES = [
  '/', '/races/1', '/races/1/race-story', '/drivers?year=2025', '/teams?year=2025', '/prediction', '/circuits/monza',
];

test('the theme toggle persists across navigation and reloads', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  await page.getByRole('button', { name: /switch to light theme/i }).first().click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  await page.getByRole('link', { name: 'Drivers' }).first().click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  await page.getByRole('button', { name: /switch to dark theme/i }).first().click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

for (const path of PAGES) {
  test(`${path} has no serious accessibility violations in light mode`, async ({ page, baseURL }) => {
    await page.context().addCookies([{ name: 'theme', value: 'light', url: baseURL! }]);
    await page.goto(path);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    const { violations } = await new AxeBuilder({ page }).analyze();
    const blocking = violations
      .filter((violation) => ['serious', 'critical'].includes(violation.impact ?? ''))
      .map((violation) => `${violation.id}: ${violation.nodes.map((node) => `${node.target.join(' ')} => ${node.failureSummary}`).join(' | ')}`);
    expect(blocking).toEqual([]);
  });
}
