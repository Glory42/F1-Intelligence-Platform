import { test, expect } from '@playwright/test';

test('the dashboard title carries the platform brand exactly once', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveTitle('Dashboard | F1 Intelligence Platform');
});

test('the footer credits the data and offers a data-issue link', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByText('Unofficial fan project')).toBeVisible();
  await expect(page.getByRole('link', { name: 'report a data issue' })).toHaveAttribute('href', /issues\/new\/choose$/);
  await expect(page.getByText(/0\.024g/)).toHaveCount(0);
});
