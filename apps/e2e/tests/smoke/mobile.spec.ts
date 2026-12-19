import { test, expect, type Locator, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.use({ viewport: { width: 375, height: 800 } });

const PAGES = [
  '/', '/races?year=2026', '/races/1', '/races/2', '/races/1/race-story', '/races/1/telemetry',
  '/drivers?year=2025', '/drivers?year=2025&tab=title-fight', '/drivers/10?year=2026&tab=teammate',
  '/teams?year=2026', '/teams/1?year=2026&tab=pit-crew', '/prediction', '/prediction/1',
  '/prediction?tab=scorecard&year=2025', '/history?tab=milestones', '/circuits/monza',
  '/compare/drivers?year=2025&a=10&b=11', '/status', '/compare/circuits?a=monza&b=hockenheimring',
];

const pageOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

// Astro's dev-only toolbar sits bottom-center and would intercept taps on the footer/toggle.
async function hideDevToolbar(page: Page) {
  await page.addStyleTag({ content: 'astro-dev-toolbar { display: none !important; }' });
}

// Uses real taps in the touch project, clicks in the desktop projects that also run this file.
async function activate(locator: Locator) {
  if (test.info().project.use.hasTouch) await locator.tap();
  else await locator.click();
}

for (const path of PAGES) {
  test(`${path} fits a 375 px phone without sideways scrolling`, async ({ page }) => {
    await page.goto(path);
    expect(await pageOverflow(page)).toBe(0);
  });
}

test('wide charts scroll inside their panel instead of shrinking their labels', async ({ page }) => {
  await page.goto('/races/1/race-story');

  const chart = page.getByRole('img', { name: 'Position per lap' });
  const box = await chart.boundingBox();
  expect(box!.width).toBeGreaterThanOrEqual(1080 * 0.8);
  expect(await chart.evaluate((svg) => svg.parentElement!.scrollWidth > svg.parentElement!.clientWidth)).toBe(true);
});

test('the scorecard keeps the season column in view while its table scrolls', async ({ page }) => {
  await page.goto('/prediction?tab=scorecard&year=2025');

  const table = page.getByRole('table', { name: 'Forecast scores' });
  const season = table.getByRole('rowheader').first();
  const before = (await season.boundingBox())!.x;
  await table.evaluate((t) => { t.parentElement!.scrollLeft = 200; });
  expect((await season.boundingBox())!.x).toBe(before);
});

test('the qualifying grid fits three sessions on a phone', async ({ page }) => {
  await page.goto('/races/2');
  await page.getByRole('tab', { name: 'Qualifying' }).click();

  const grid = page.getByRole('table').filter({ hasText: 'Q3' }).first();
  expect(await grid.evaluate((t) => t.parentElement!.scrollWidth - t.parentElement!.clientWidth)).toBeLessThanOrEqual(0);
});

for (const path of [
  '/', '/races/1', '/races/1/race-story', '/prediction', '/teams/1?year=2026&tab=pit-crew',
  '/compare/drivers?year=2025&a=10&b=11', '/docs/frontend',
]) {
  test(`${path} has no serious accessibility violations on a phone`, async ({ page }) => {
    await page.goto(path);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
  });
}

test('hidden radio corners fit a phone, toast on arrival and replay on tap', async ({ page }) => {
  await page.goto('/boxbox');

  await expect(page.getByRole('heading', { level: 1, name: 'Box box, box box.' })).toBeVisible();
  const toast = page.locator('[data-radio-toast]');
  await expect(toast).toHaveClass(/is-visible/);
  await expect(toast).toContainText('Pit crew standing by');
  const box = await toast.boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(375);
  expect(await pageOverflow(page)).toBe(0);

  await activate(page.getByRole('button', { name: 'Replay radio' }));
  await expect(toast).toContainText('Pit crew standing by');
  await page.goto('/undercut');
  await expect(page.getByRole('heading', { level: 1, name: 'Undercut engaged.' })).toBeVisible();
  await page.goto('/drs');
  await expect(page.getByRole('heading', { level: 1, name: 'DRS enabled.' })).toBeVisible();
});

test('tapping the 404 car spins it out and cycles DNF lines on a phone', async ({ page }) => {
  await page.goto('/a-page-that-never-existed');
  expect(await pageOverflow(page)).toBe(0);

  await activate(page.locator('[data-error-car]'));
  await expect(page.locator('[data-error-scene]')).toHaveClass(/is-spinning/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('DNF — Did Not Find');
});

test('tap reveals: footer timing tower, fastest-lap PURPLE, legend quote', async ({ page }) => {
  await page.goto('/');
  await hideDevToolbar(page);
  const footer = page.locator('footer');
  await activate(footer);
  await expect(footer).toHaveClass(/is-tower-open/);
  await expect(page.locator('.footer-tower')).toHaveCSS('opacity', '1');

  await page.goto('/races/1');
  await hideDevToolbar(page);
  await activate(page.getByRole('tab', { name: 'Lap Chart' }));
  const fastest = page.locator('.lap-bar-winner').first();
  await fastest.scrollIntoViewIfNeeded();
  await activate(fastest);
  await expect(fastest).toHaveClass(/is-purple/);

  await page.goto('/drivers/10?year=2026');
  await hideDevToolbar(page);
  const avatar = page.locator('[data-legend-avatar]').first();
  for (let i = 0; i < 5; i++) await activate(avatar);
  await expect(page.locator('[data-legend-quote]')).toBeVisible();
  expect(await pageOverflow(page)).toBe(0);
});

test('three fast theme taps on a phone deploy the VSC banner', async ({ page }) => {
  await page.goto('/');
  await hideDevToolbar(page);
  await activate(page.locator('#mobile-menu-toggle'));
  const toggle = page.locator('#mobile-sidebar [data-theme-toggle]');
  await expect(toggle).toBeVisible();

  await activate(toggle);
  await activate(toggle);
  await activate(toggle);

  await expect(page.locator('[data-vsc-banner]')).toHaveClass(/is-visible/);
});

test('palette easter eggs work on a phone, including the hidden-route link', async ({ page }) => {
  await page.goto('/');
  await activate(page.locator('header button[aria-label="Search"]'));
  const input = page.getByPlaceholder(/search drivers, teams, and circuits/i);
  await expect(input).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.search-panel')).toHaveCSS('opacity', '1');

  await input.fill('dotd');
  await expect(page.getByText('Driver of the Day: you')).toBeVisible();
  await expect(page.locator('.egg-confetti')).toHaveCount(1);
  await expect(page.locator('.egg-confetti i')).toHaveCount(56);

  await input.fill('box box');
  const egg = page.getByRole('button', { name: /Box box, box box\./ });
  await expect(egg).toBeVisible();
  await activate(egg);
  await page.waitForURL(/\/boxbox$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Box box, box box.' })).toBeVisible();
});
