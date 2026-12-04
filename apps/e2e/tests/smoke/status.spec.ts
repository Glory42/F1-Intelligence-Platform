import { test, expect } from '@playwright/test';

test('the public status page reports freshness, coverage and gaps', async ({ page }) => {
  const response = await page.goto('/status');
  expect(response?.status()).toBe(200);

  await expect(page.getByRole('heading', { level: 1, name: 'Data status' })).toBeVisible();
  await expect(page.getByText('standings as of')).toBeVisible();
  await expect(page.locator('time[data-local-time]').first()).toBeVisible();
  const coverage = page.getByRole('table', { name: 'Season coverage' });
  await expect(coverage.getByRole('rowheader', { name: '2025' })).toBeVisible();
  await expect(coverage.getByRole('row', { name: /2025/ })).toContainText('16/17');
  await expect(page.getByText('No known gaps.')).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
});

test('the sidebar offers the status page', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('link', { name: 'status' }).first()).toBeVisible();
});

test('standings say when their numbers were computed', async ({ page }) => {
  await page.goto('/drivers?year=2025');
  await expect(page.getByText('data as of')).toBeVisible();

  await page.goto('/teams?year=2025');
  await expect(page.getByText('data as of')).toBeVisible();
});
