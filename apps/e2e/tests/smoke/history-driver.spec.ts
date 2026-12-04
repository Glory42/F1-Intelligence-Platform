import { test, expect } from '@playwright/test';

test('an all-time driver page shows career totals, firsts and core-season links', async ({ page }) => {
  const response = await page.goto('/history/drivers/max-verstappen');
  expect(response?.status()).toBe(200);

  await expect(page.getByRole('heading', { level: 1, name: 'Max Verstappen' })).toBeVisible();
  await expect(page.getByText('Titles').locator('..')).toContainText('4');
  await expect(page.getByText('Wins', { exact: true }).locator('..')).toContainText('72');

  const current = page.getByRole('link', { name: /2025 driver page/ });
  await expect(current).toHaveAttribute('href', '/drivers/10?year=2025');

  const seasons = page.getByRole('table', { name: 'Max Verstappen seasons' });
  await expect(seasons.getByRole('link', { name: '2025' })).toHaveAttribute('href', '/drivers/10?year=2025');
  await expect(seasons.getByRole('link', { name: 'Red Bull Racing' })).toHaveAttribute('href', '/teams/1?year=2025');
  await expect(page.getByText('Spanish GP')).toBeVisible();
});

test('a pre-1980 career still renders without core-season rows', async ({ page }) => {
  const response = await page.goto('/history/drivers/one-race-wonder');
  expect(response?.status()).toBe(200);

  await expect(page.getByRole('heading', { level: 1, name: 'One Race Wonder' })).toBeVisible();
  await expect(page.getByText(/predates them/i)).toBeVisible();
  await expect(page.getByRole('link', { name: /driver page/ })).toHaveCount(0);
});

test('history leaderboards link into the all-time driver pages', async ({ page }) => {
  await page.goto('/history?tab=records');

  const link = page.getByRole('link', { name: 'Max Verstappen' }).first();
  await expect(link).toHaveAttribute('href', /^\/history\/drivers\//);
});
