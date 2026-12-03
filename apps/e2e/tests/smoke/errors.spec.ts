import { test, expect } from '@playwright/test';

test('an unknown URL gets the branded 404 with a way out', async ({ page }) => {
  const response = await page.goto('/a-page-that-never-existed');

  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1, name: /wrong turn/i })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Back to the dashboard' })).toHaveAttribute('href', '/');
  await expect(page.getByRole('navigation', { name: 'Popular pages' })).toBeVisible();
});

test('the 404 page opens the search palette', async ({ page }) => {
  await page.goto('/a-page-that-never-existed');

  await page.getByRole('button', { name: 'Search the site' }).click();
  await expect(page.getByPlaceholder(/search drivers, teams, and circuits/i)).toBeVisible();
});

test('the 404 car can be sent back out', async ({ page }) => {
  await page.goto('/a-page-that-never-existed');

  await page.getByRole('button', { name: 'Rejoin the track' }).click();
  await expect(page.locator('[data-error-status]')).toHaveText('Back on the racing line. Pit exit is clear.');
});

test('the 404 page is noindex and keeps the security headers', async ({ page }) => {
  const response = await page.goto('/a-page-that-never-existed');

  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  const headers = response?.headers() ?? {};
  expect(headers['x-frame-options']).toBe('DENY');
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
});

test('a thrown render returns the branded 500 with ways to recover', async ({ page }) => {
  const response = await page.goto('/error-probe');

  expect(response?.status()).toBe(500);
  await expect(page.getByRole('heading', { level: 1, name: /something went wrong/i })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Report a problem' })).toHaveAttribute(
    'href',
    'https://github.com/Glory42/F1-Intelligence-Platform/issues/new/choose',
  );
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  expect(response?.headers()['x-frame-options']).toBe('DENY');
});
