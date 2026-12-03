import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Key pages, one per kind of view: hub, lists, a race with its charts, standings with title odds.
// The 500 page is not here: Astro's dev error path skips page CSS, so axe would grade it unstyled.
// It shares ErrorState and BaseLayout with the 404 below, which is a normal route and gets checked.
const PAGES = [
  '/', '/races?year=2026', '/races/1', '/races/2', '/races/1/race-story', '/races/1/telemetry',
  '/drivers?year=2025', '/drivers?year=2025&tab=title-fight', '/drivers/10?year=2026&tab=teammate',
  '/teams?year=2026', '/teams/1?year=2026&tab=pit-crew', '/teams?year=2026&tab=title-odds',
  '/prediction', '/prediction/1', '/prediction/sprint/2', '/prediction?tab=scorecard&year=2025',
  '/history', '/history?tab=milestones', '/circuits', '/circuits/monza',
  '/compare/drivers?year=2025&a=10&b=11', '/compare/teams?year=2025&a=1&b=2',
  '/compare/circuits?a=monza&b=hockenheimring', '/a-page-that-never-existed', '/status',
  '/docs', '/docs/frontend',
];
const BLOCKING = new Set(['serious', 'critical']);

for (const path of PAGES) {
  test(`${path} has no serious accessibility violations`, async ({ page }) => {
    await page.goto(path);
    const { violations } = await new AxeBuilder({ page }).analyze();

    const blocking = violations
      .filter((v) => BLOCKING.has(v.impact ?? ''))
      .map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target.join(' ')} => ${n.failureSummary}`).join(' | ')}`);
    expect(blocking).toEqual([]);
  });
}

test('the skip link is the first tab stop and lands on the content', async ({ page }) => {
  await page.goto('/races/1');

  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: /skip to content/i });
  await expect(skip).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();
});

test('client navigation focuses the new heading and announces the page', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('main h1')).not.toBeFocused();

  await page.getByRole('link', { name: 'drivers' }).first().click();
  await expect(page).toHaveURL(/\/drivers/);
  await expect(page.locator('main h1')).toBeFocused();
  await expect(page.locator('[data-route-announcer]')).toContainText(/driver/i);
});

test('back and forward keep focus on the page heading', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'drivers' }).first().click();
  await expect(page.locator('main h1')).toBeFocused();

  await page.goBack();
  await expect(page.locator('main h1')).toBeFocused();

  await page.goForward();
  await expect(page.locator('main h1')).toBeFocused();
});

test('team-mates on the race story chart are told apart by dash, not only colour', async ({ page }) => {
  await page.goto('/races/1/race-story');

  const chart = page.getByRole('img', { name: 'Position per lap' });
  const dashes = await chart.locator('path').evaluateAll((paths) => paths.map((p) => p.getAttribute('stroke-dasharray')));
  expect(dashes).toContain('6 3');
  await expect(chart.locator('desc')).toHaveText('Last values: VER 1 at lap 4; LEC 2 at lap 4; TSU 3 at lap 4.');
});
