import { test, expect } from '@playwright/test';

test('renders both drivers season comparison from URL params against fixture data', async ({ page }) => {
  const response = await page.goto('/compare/drivers?year=2025&a=10&b=11');
  expect(response?.status()).toBe(200);

  await expect(page.getByText('Max Verstappen').first()).toBeVisible();
  await expect(page.getByText('Charles Leclerc').first()).toBeVisible();
  await expect(page.getByText('Championship Points').first()).toBeVisible();

  await expect(page.getByText(/failed to load/i)).toHaveCount(0);
});

test('compare switches between drivers, teams and circuits from one place', async ({ page }) => {
  await page.goto('/compare/drivers');

  const views = page.getByRole('navigation', { name: 'Compare views' });
  await expect(views.getByRole('link')).toHaveText(['Drivers', 'Teams', 'Circuits']);
  await expect(views.getByRole('link', { name: 'Drivers' })).toHaveAttribute('aria-current', 'page');

  await views.getByRole('link', { name: 'Teams' }).click();
  // Once hydrated, the compare tool writes its default picks into the query string.
  await expect(page).toHaveURL(/\/compare\/teams(\?.*)?$/);
  await expect(page.getByRole('navigation', { name: 'Compare views' }).getByRole('link', { name: 'Teams' })).toHaveAttribute('aria-current', 'page');
});

test('drivers can be swapped and the comparison shared', async ({ page }) => {
  await page.goto('/compare/drivers?year=2025&a=10&b=11');
  await expect(page.getByText('Championship Points').first()).toBeVisible();

  await page.getByRole('button', { name: 'Swap A and B' }).click();
  await expect(page).toHaveURL(/a=11/);
  await expect(page).toHaveURL(/b=10/);

  await page.getByRole('button', { name: 'Share this comparison' }).click();
  await expect(page.getByRole('dialog', { name: 'Share this page' })).toBeVisible();
});

test('a compare picker can be driven by keyboard alone', async ({ page }) => {
  await page.goto('/compare/drivers?year=2025&a=10&b=11');
  await expect(page.getByText('Championship Points').first()).toBeVisible();

  const trigger = page.locator('[role="button"][aria-haspopup="listbox"]').first();
  await trigger.focus();
  await page.keyboard.press('Enter');

  const input = page.getByRole('combobox', { name: 'Search Driver A' });
  await expect(input).toBeFocused();
  await expect(input).toHaveAttribute('aria-expanded', 'true');

  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await expect(input).not.toBeVisible();

  await page.keyboard.press('Enter');
  await page.getByRole('combobox', { name: 'Search Driver A' }).fill('leclerc');
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL(/a=11/);
  await expect(trigger).toBeFocused();
});
