import { test, expect } from '@playwright/test';

test('an all-time constructor page shows totals, seasons and lineage links', async ({ page }) => {
  const response = await page.goto('/history/constructors/red-bull');
  expect(response?.status()).toBe(200);

  await expect(page.getByRole('heading', { level: 1, name: 'Red Bull' })).toBeVisible();
  await expect(page.getByText('Titles', { exact: true }).locator('..')).toContainText('6');
  await expect(page.getByText('Wins', { exact: true }).locator('..')).toContainText('130');

  await expect(page.getByRole('link', { name: /Current team page/ })).toHaveAttribute('href', '/teams/1');

  const seasons = page.getByRole('table', { name: 'Red Bull seasons' });
  await expect(seasons.getByRole('row', { name: /2026.*RB22.*Red Bull Ford/ })).toBeVisible();

  const lineage = page.getByRole('list').filter({ has: page.getByRole('link', { name: 'Jaguar' }) });
  await expect(lineage.getByRole('link', { name: 'Jaguar' })).toHaveAttribute('href', '/history/constructors/jaguar');
  await expect(lineage.getByRole('link', { name: 'Stewart' })).toHaveAttribute('href', '/history/constructors/stewart');
  await expect(lineage.getByRole('link', { name: 'Red Bull' })).toHaveAttribute('aria-current', 'page');
});
