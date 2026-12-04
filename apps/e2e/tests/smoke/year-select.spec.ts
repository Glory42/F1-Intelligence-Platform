import { test, expect, type Page } from '@playwright/test';

const seasonButton = (page: Page) => page.getByRole('button', { name: /^Season \d{4}: choose another$/ });

// The site navigates with Astro's client router: the menu must keep working on pages it swaps in,
// including one already seen this session (a cached copy of it used to come back with a dead menu).
test('the season menu opens on every page the client router swaps in', async ({ page }) => {
  await page.goto('/drivers?year=2025');
  await seasonButton(page).click();
  await expect(page.getByRole('link', { name: '2024', exact: true })).toBeVisible();

  await page.getByRole('link', { name: '2024', exact: true }).click();
  await expect(page).toHaveURL(/year=2024/);
  await seasonButton(page).click();
  await expect(page.getByRole('link', { name: '2025', exact: true })).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/year=2025/);
  await seasonButton(page).click();
  await expect(page.getByRole('link', { name: '2024', exact: true })).toBeVisible();
});

test('an invalid year falls back to the active season', async ({ page }) => {
  await page.goto('/drivers?year=abc');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('2026 Drivers');
  await expect(seasonButton(page)).toHaveAccessibleName(/Season 2026/);

  await page.goto('/prediction?tab=scorecard&year=9999');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('2026 Scorecard');
});

test('a click outside closes the season menu', async ({ page }) => {
  await page.goto('/drivers?year=2025');
  await seasonButton(page).click();
  await expect(seasonButton(page)).toHaveAttribute('aria-expanded', 'true');

  await page.locator('main').click({ position: { x: 5, y: 5 } });

  await expect(seasonButton(page)).toHaveAttribute('aria-expanded', 'false');
});

test('the season menu is keyboard-driven and Escape returns focus to its button', async ({ page }) => {
  await page.goto('/drivers?year=2025');
  const button = seasonButton(page);
  await button.focus();

  await page.keyboard.press('Enter');
  const links = page.locator('[data-year-select-panel] a');
  await expect(links.first()).toBeFocused();

  await page.keyboard.press('End');
  await expect(links.last()).toBeFocused();
  await page.keyboard.press('Home');
  await expect(links.first()).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(button).toBeFocused();
  await expect(button).toHaveAttribute('aria-expanded', 'false');
});
