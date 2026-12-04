import { test, expect } from '@playwright/test';

test('renders race results, qualifying, and prediction against fixture data', async ({ page }) => {
  const response = await page.goto('/races/1');
  expect(response?.status()).toBe(200);

  await expect(page.getByText('Italian Grand Prix').first()).toBeVisible();
  await expect(page.getByText('Monza', { exact: false }).first()).toBeVisible();
  await expect(page.getByText('Max Verstappen').first()).toBeVisible();

  const results = page.getByRole('table', { name: 'Race results' });
  await expect(results.getByRole('columnheader', { name: 'Pos' })).toBeVisible();
  await expect(results.getByRole('rowheader').first()).toBeVisible();

  await page.getByRole('tab', { name: 'Qualifying' }).click();
  await expect(page.getByRole('table', { name: 'Qualifying results' }).getByRole('columnheader', { name: 'Grid' })).toBeVisible();

  await expect(page.getByText(/failed to load/i)).toHaveCount(0);
});

test('renders the long runs tab with the practice long-run ranking', async ({ page }) => {
  await page.goto('/races/1');
  await page.getByRole('tab', { name: 'Long Runs' }).click();

  const table = page.locator('#panel-long-runs').getByRole('table', { name: 'Practice long runs' });
  await expect(table.getByRole('row', { name: /LEC.*MEDIUM.*1:24\.120/ })).toBeVisible();
  await expect(table.getByRole('row', { name: /VER.*HARD.*\+0\.230/ })).toBeVisible();
});

test('a sprint weekend shows FP1 long runs instead of an empty FP2 table', async ({ page }) => {
  await page.goto('/races/2');
  await page.getByRole('tab', { name: 'Long Runs' }).click();

  const table = page.locator('#panel-long-runs').getByRole('table', { name: 'Practice long runs' });
  await expect(table.getByRole('row', { name: /LEC.*MEDIUM.*FP1/ })).toBeVisible();
  await expect(table.getByRole('row', { name: /VER.*SOFT.*FP1/ })).toBeVisible();
});

test('a cancelled race explains the state and has no results', async ({ page }) => {
  const response = await page.goto('/races/42');
  expect(response?.status()).toBe(200);

  await expect(page.getByRole('status')).toContainText('This event was cancelled');
  await expect(page.getByText('cancelled', { exact: true }).first()).toBeVisible();
  await expect(page.getByRole('table', { name: 'Race results' })).toHaveCount(0);
});

test('renders the incidents tab with race control messages', async ({ page }) => {
  await page.goto('/races/1');

  await page.getByRole('tab', { name: 'Incidents' }).click();
  await expect(page.getByText('SAFETY CAR DEPLOYED')).toBeVisible();
  await expect(page.getByText('YELLOW IN TRACK SECTOR 4')).toBeVisible();
});

test('renders the overtakes tab with driver codes and before/after positions', async ({ page }) => {
  await page.goto('/races/1');

  await page.getByRole('tab', { name: 'Overtakes' }).click();
  const panel = page.locator('#panel-overtakes');
  await expect(panel.getByText('VER', { exact: true })).toBeVisible();
  await expect(panel.getByText('LEC', { exact: true })).toBeVisible();
  await expect(panel.getByText('passed')).toBeVisible();
  await expect(panel.getByText('VER → P2')).toBeVisible();
  await expect(panel.getByText('LEC → P3')).toBeVisible();
});

test('renders the team radio tab with a custom player', async ({ page }) => {
  await page.goto('/races/1');

  await page.getByRole('tab', { name: 'Team Radio' }).click();
  const panel = page.locator('#panel-team-radio');
  await expect(panel.getByText('VER', { exact: true })).toBeVisible();
  await expect(panel.locator('audio source')).toHaveAttribute('src', 'https://example.com/clip-ver.mp3');

  const playBtn = panel.locator('.radio-play-btn');
  await expect(playBtn.locator('.radio-icon-play')).toBeVisible();
  await expect(playBtn.locator('.radio-icon-pause')).toBeHidden();
  await expect(panel.locator('.radio-progress')).toBeVisible();
});

test('the team radio progress bar is a labelled slider with keyboard seeking', async ({ page }) => {
  await page.goto('/races/1');
  await page.getByRole('tab', { name: 'Team Radio' }).click();
  const panel = page.locator('#panel-team-radio');

  const slider = panel.getByRole('slider', { name: 'Seek VER radio at 13:45:52' });
  await expect(slider).toBeVisible();
  await expect(slider).toHaveAttribute('aria-valuetext', '0:00 of 0:00');

  await slider.focus();
  await page.keyboard.press('ArrowRight');

  await expect(slider).toHaveValue('1');
  await expect(panel.getByRole('button', { name: 'Play VER radio at 13:45:52' })).toBeVisible();
});

test('renders the strategy tab with stints per compound and the pit stops', async ({ page }) => {
  await page.goto('/races/1');
  await page.getByRole('tab', { name: 'Strategy' }).click();

  const panel = page.locator('#panel-strategy');
  await expect(panel.getByRole('img', { name: 'VER: MEDIUM, laps 1–20' })).toBeVisible();
  await expect(panel.getByRole('img', { name: 'LEC: HARD (used), laps 1–53' })).toBeVisible();
  await expect(panel.getByRole('row', { name: /VER.*20.*2\.30 s/ })).toBeVisible();
});

test('lists pit-window battles, keeping stops under a Safety Car apart', async ({ page }) => {
  await page.goto('/races/1');
  await page.getByRole('tab', { name: 'Strategy' }).click();

  const section = page.locator('#panel-strategy').getByRole('region', { name: 'Pit-window battles' });
  await expect(section).toContainText('1 undercut worked; 1 under a Safety Car or VSC');
  await expect(section.getByRole('listitem').filter({ hasText: /VER\s*undercut\s*LEC/ })).toContainText('1.4 s behind → 2.1 s ahead');
  await expect(section.getByRole('listitem').filter({ hasText: /LEC\s*pitted before\s*VER/ })).toContainText('SC / VSC');
});

test("shows each team's tyre degradation as a chart per compound and a table", async ({ page }) => {
  await page.goto('/races/1');
  await page.getByRole('tab', { name: 'Strategy' }).click();

  const section = page.locator('#panel-strategy').getByRole('region', { name: 'Tyre degradation' });
  await expect(section.getByRole('img', { name: 'MEDIUM tyre degradation: seconds lost by tyre age, per team' })).toBeVisible();
  await expect(section.getByRole('img', { name: 'HARD tyre degradation: seconds lost by tyre age, per team' })).toBeVisible();
  await expect(section.getByRole('row', { name: /Red Bull Racing.*84 ms.*61 ms/ })).toBeVisible();
  await expect(section.getByRole('row', { name: /Ferrari.*–.*73 ms/ })).toBeVisible();
});

test('explains an empty team radio list for 2026+ races', async ({ page }) => {
  await page.goto('/races/3');
  await page.getByRole('tab', { name: 'Team Radio' }).click();

  await expect(page.locator('#panel-team-radio')).toContainText('far fewer team radio clips since 2026');
});

test('flags drivers who started behind their qualifying position', async ({ page }) => {
  await page.goto('/races/3');

  await expect(page.locator('#panel-results')).toContainText('LEC qualified P2, started P12 (−10)');
});

test('the race tab row never scrolls vertically and its indicator follows the selected tab', async ({ page }) => {
  await page.goto('/races/1');

  // The scrolling row holds the tablist plus the analysis links (a tablist may only hold tabs).
  const row = page.getByRole('tablist').first().locator('..');
  const overflowY = await row.evaluate((el) => el.scrollHeight - el.clientHeight);
  expect(overflowY).toBe(0);

  const strategy = page.getByRole('tab', { name: 'Strategy' });
  await strategy.click();
  const indicator = row.locator('[data-tab-indicator]');
  await expect(async () => {
    const [tabBox, barBox] = [await strategy.boundingBox(), await indicator.boundingBox()];
    expect(Math.abs(tabBox!.x - barBox!.x)).toBeLessThan(1);
    expect(Math.abs(tabBox!.width - barBox!.width)).toBeLessThan(1);
  }).toPass();
});

test('a tab deep link renders that tab on first paint', async ({ page }) => {
  const response = await page.goto('/races/1?tab=laps');
  expect(response?.status()).toBe(200);

  await expect(page.getByRole('tab', { name: 'Lap Chart' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#panel-laps')).toBeVisible();
  await expect(page.locator('#panel-results')).toBeHidden();
});

test('clicking a tab updates the URL, and back returns to the previous tab', async ({ page }) => {
  await page.goto('/races/1');

  await page.getByRole('tab', { name: 'Lap Chart' }).click();
  await expect(page).toHaveURL(/[?&]tab=laps/);
  await expect(page.locator('#panel-laps')).toBeVisible();

  await page.goBack();
  await expect(page).not.toHaveURL(/[?&]tab=/);
  await expect(page.locator('#panel-results')).toBeVisible();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('tabs are real links and the requested panel is server-rendered', async ({ page }) => {
    await page.goto('/races/1?tab=laps');
    await expect(page.locator('#panel-laps')).toBeVisible();
    await expect(page.locator('#panel-results')).toBeHidden();

    await page.getByRole('tab', { name: 'Circuit' }).click();
    await expect(page).toHaveURL(/[?&]tab=circuit/);
    await expect(page.locator('#panel-circuit')).toBeVisible();
  });
});

test('shows the stored weekend schedule in local time', async ({ page }) => {
  await page.goto('/races/1');

  const schedule = page.getByRole('list', { name: 'Weekend schedule' });
  await expect(schedule.getByText('Qualifying', { exact: true })).toBeVisible();
  await expect(schedule.getByText('Race', { exact: true })).toBeVisible();
  await expect(schedule.locator('time').nth(0)).toHaveAttribute('datetime', '2025-09-06T14:00:00.000Z');
  await expect(schedule.locator('time').nth(1)).toHaveAttribute('datetime', '2025-09-07T13:00:00.000Z');
});

test('a sprint weekend schedule lists sprint qualifying and the sprint', async ({ page }) => {
  await page.goto('/races/2');

  const schedule = page.getByRole('list', { name: 'Weekend schedule' });
  await expect(schedule.getByText('Sprint Qualifying', { exact: true })).toBeVisible();
  await expect(schedule.getByText('Sprint', { exact: true })).toBeVisible();
  await expect(schedule.getByText('Race', { exact: true })).toBeVisible();
  await expect(schedule.getByText('Practice', { exact: false })).toHaveCount(0);
});
