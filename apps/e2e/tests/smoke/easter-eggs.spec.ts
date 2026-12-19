import { test, expect } from '@playwright/test';

test('the hidden radio corners render, toast on arrival and replay', async ({ page }) => {
  await page.goto('/boxbox');
  await expect(page.getByRole('heading', { level: 1, name: 'Box box, box box.' })).toBeVisible();
  await expect(page.locator('[data-radio-toast]')).toHaveClass(/is-visible/);
  await expect(page.locator('[data-radio-toast]')).toContainText('Pit crew standing by');
  await page.getByRole('button', { name: 'Replay radio' }).click();
  await expect(page.locator('[data-radio-toast]')).toContainText('Pit crew standing by');

  await page.goto('/undercut');
  await expect(page.getByRole('heading', { level: 1, name: 'Undercut engaged.' })).toBeVisible();
  await page.goto('/drs');
  await expect(page.getByRole('heading', { level: 1, name: 'DRS enabled.' })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
});

test('the Konami code sends the theme car on a lap', async ({ page }) => {
  await page.goto('/a-page-that-never-existed');
  for (const key of ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']) {
    await page.keyboard.press(key);
  }
  await expect(page.locator('[data-theme-car]')).toHaveClass(/is-lapping/);
  await expect(page.locator('[data-radio-toast]')).toContainText('where did you learn that');
});

test('clicking the 404 car spins it out and cycles DNF lines', async ({ page }) => {
  await page.goto('/a-page-that-never-existed');
  await page.locator('[data-error-car]').click();
  await expect(page.locator('[data-error-scene]')).toHaveClass(/is-spinning/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('DNF — Did Not Find');
});
