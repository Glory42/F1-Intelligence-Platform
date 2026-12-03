import { test, expect } from '@playwright/test';

test('the race page links to a race story with gap, position and battle analysis', async ({ page }) => {
  await page.goto('/races/1');
  await page.getByRole('link', { name: 'Race story' }).click();

  await expect(page).toHaveURL(/\/races\/1\/race-story$/);
  await expect(page.getByRole('img', { name: 'Gap to the leader per lap' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Position per lap' })).toBeVisible();
  const battles = page.getByRole('table', { name: 'Battles' });
  await expect(battles.getByRole('row', { name: /2–4.*Charles Leclerc.*Max Verstappen.*0\.60 s/ })).toBeVisible();
});

test('the race story shows the session weather with the rain spells', async ({ page }) => {
  await page.goto('/races/1/race-story');

  await expect(page.getByRole('img', { name: 'Track temperature over the session' })).toBeVisible();
  await expect(page.getByText('Rain: minutes 2–3')).toBeVisible();
});

test('series toggles hide a line while the text summary keeps it', async ({ page }) => {
  await page.goto('/races/1/race-story');

  const chart = page.locator('[data-line-chart]').first();
  const toggle = chart.getByRole('button', { name: 'VER' });
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await toggle.click();

  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(chart.locator('g[data-series-group="10"]')).toHaveAttribute('visibility', 'hidden');
  await expect(chart.locator('desc')).toContainText('VER');
});

test('the lap slider scrubs both charts and reads out the order', async ({ page }) => {
  await page.goto('/races/1/race-story');

  const slider = page.getByRole('slider', { name: /lap/i });
  await slider.focus();
  await page.keyboard.press('ArrowRight');

  await expect(page.locator('[data-lap-output]')).toHaveText('2');
  await expect(page.locator('[data-lap-summary]')).toContainText('P1');
  await expect(page.locator('[data-playhead]').first()).not.toHaveAttribute('visibility', 'hidden');
});

test('hovering a chart shows the lap and the visible series', async ({ page }) => {
  await page.goto('/races/1/race-story');

  const chart = page.locator('[data-line-chart]').first();
  const box = await chart.locator('svg').boundingBox();
  await page.mouse.move(box!.x + box!.width * 0.5, box!.y + box!.height * 0.4);

  const tooltip = chart.locator('[data-chart-tooltip]');
  await expect(tooltip).toBeVisible();
  await expect(tooltip).toContainText(/Lap \d+/);
  await expect(tooltip).toContainText('VER');
});
