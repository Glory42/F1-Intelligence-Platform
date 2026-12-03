import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// The palette chunk loads on first open, so the first Ctrl+K can take a moment.
async function openSearch(page: Page) {
  const input = page.getByPlaceholder(/search drivers, teams, and circuits/i);
  // One press: the loader imports the palette and mounts it open. Repeating the shortcut after it
  // mounts toggles it closed, so wait for the lazy chunk instead of pressing again.
  await page.keyboard.press('Control+k');
  await expect(input).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.search-panel.closing')).toHaveCount(0);
  // Axe samples computed colours: let the 180 ms entry fade finish first, especially on WebKit.
  await expect(page.locator('.search-panel')).toHaveCSS('opacity', '1');
  return input;
}

// Selecting a result navigates via window.location.assign, so Playwright's click would keep
// waiting on an element that the navigation removes: click the coordinates instead.
async function clickOption(page: Page, name: RegExp) {
  const option = page.getByRole('option', { name }).first();
  await expect(option).toBeVisible();
  const box = await option.boundingBox();
  if (!box) throw new Error(`No box for ${name}`);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

test('opens via keyboard shortcut, shows fixture results, and closes on Escape', async ({ page }) => {
  await page.goto('/');

  const searchInput = page.getByPlaceholder(/search drivers, teams, and circuits/i);
  await expect(searchInput).not.toBeVisible();

  // The palette mounts on first use, so the first press starts a chunk load; retry until it shows.
  await expect(async () => {
    await page.keyboard.press('Control+k');
    await expect(searchInput).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 20_000 });

  await expect(page.getByText('Max Verstappen').first()).toBeVisible();
  await expect(page.getByText('Ferrari').first()).toBeVisible();
  await expect(page.getByText('Autodromo Nazionale Monza').first()).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(searchInput).not.toBeVisible();
});

test('loads the palette code only when it is opened', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');

  // Dev serves the component module; a build serves the hashed palette chunk.
  const paletteRequests = () => page.evaluate(() =>
    performance.getEntriesByType('resource')
      .map((entry) => entry.name)
      .filter((url) => /components\/GlobalSearch\.tsx|GlobalSearch\.[\w-]+\.js/.test(url)));

  expect(await paletteRequests()).toEqual([]);

  await page.keyboard.press('Control+k');
  await expect(page.getByPlaceholder(/search drivers, teams, and circuits/i)).toBeVisible();

  await expect.poll(paletteRequests).not.toEqual([]);
});

test('finds a race by name and year, then opens it', async ({ page }) => {
  await page.goto('/');
  const input = await openSearch(page);
  await input.fill('italian 2025');

  await clickOption(page, /italian grand prix/i);

  await expect(page).toHaveURL(/\/races\/1$/);
});

test('finds a docs page', async ({ page }) => {
  await page.goto('/');
  const input = await openSearch(page);
  await input.fill('frontend');

  await clickOption(page, /frontend/i);

  await expect(page).toHaveURL(/\/docs\/frontend$/);
});

test('shows Retry instead of no results when the index fails, then recovers', async ({ page }) => {
  await page.route('**/api/search*', (route) => route.abort());
  await page.goto('/');
  const input = await openSearch(page);
  await input.fill('verstappen');

  await expect(page.getByText('Search is unavailable right now.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();

  await page.unroute('**/api/search*');
  await page.getByRole('button', { name: 'Retry' }).click();

  await expect(page.getByRole('option', { name: /max verstappen/i })).toBeVisible();
});

test('a recent search stays one keystroke away', async ({ page }) => {
  await page.goto('/');
  const input = await openSearch(page);
  await input.fill('italian');
  await clickOption(page, /italian grand prix/i);
  await expect(page).toHaveURL(/\/races\/1$/);
  await page.waitForLoadState('load');

  await openSearch(page);
  await expect(page.getByText('Recent')).toBeVisible();
  await expect(page.getByRole('option', { name: /italian grand prix/i })).toBeVisible();
});

test('the palette is a modal dialog that traps Tab and returns focus to its trigger', async ({ page }) => {
  await page.goto('/');
  const trigger = page.locator('[aria-keyshortcuts]');
  await trigger.click();

  const dialog = page.getByRole('dialog', { name: 'Global search' });
  await expect(dialog).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.search-panel')).toHaveCSS('opacity', '1');
  await expect(page.getByPlaceholder(/search drivers, teams, and circuits/i)).toBeFocused();

  for (let i = 0; i < 12; i++) await page.keyboard.press('Tab');
  await expect(dialog.locator(':focus')).toHaveCount(1);

  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
});

test('the open palette has no serious accessibility violations', async ({ page }) => {
  await page.goto('/');
  await openSearch(page);

  const { violations } = await new AxeBuilder({ page }).analyze();
  const blocking = violations
    .filter((violation) => ['serious', 'critical'].includes(violation.impact ?? ''))
    .map((violation) => `${violation.id}: ${violation.nodes.map((node) => `${node.target.join(' ')} => ${node.failureSummary}`).join(' | ')}`);
  expect(blocking).toEqual([]);
});
