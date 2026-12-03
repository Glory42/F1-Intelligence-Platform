import { test, expect } from '@playwright/test';

// WebKit rejects Playwright's clipboard-write permission, so stub the clipboard in every browser:
// the spec is about the control's copy path, not the platform clipboard.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const copies: string[] = [];
    (window as unknown as { copies: string[] }).copies = copies;
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async (text: string) => { copies.push(text); } },
    });
  });
});

const PAGES = ['/races/1', '/races/2/sprint', '/prediction/1', '/drivers/10', '/teams/1'];

for (const path of PAGES) {
  test(`${path} offers a share button`, async ({ page }) => {
    await page.goto(path);

    await expect(page.getByRole('button', { name: /^share /i })).toBeVisible();
  });
}

test('copies the canonical URL and confirms without moving the layout', async ({ page }) => {
  await page.goto('/races/1');
  const button = page.getByRole('button', { name: 'Share Italian Grand Prix' });
  const before = await button.boundingBox();

  await button.click();

  await expect(page.locator('[data-share-label]')).toHaveText('Copied');
  await expect(page.getByRole('status')).toHaveText('Link copied to clipboard');
  expect(await page.evaluate(() => (window as unknown as { copies: string[] }).copies)).toEqual(['https://f1.gorkemkaryol.dev/races/1']);

  const after = await button.boundingBox();
  expect(after?.width).toBe(before?.width);
  expect(after?.x).toBe(before?.x);
});

test('works from the keyboard too', async ({ page }) => {
  await page.goto('/teams/1');

  await page.getByRole('button', { name: 'Share Red Bull Racing' }).focus();
  await page.keyboard.press('Enter');

  await expect(page.locator('[data-share-label]')).toHaveText('Copied');
  expect(await page.evaluate(() => (window as unknown as { copies: string[] }).copies)).toEqual(['https://f1.gorkemkaryol.dev/teams/1']);
});

test('opens the native share sheet when the browser has one', async ({ page }) => {
  await page.addInitScript(() => {
    const calls: Array<{ title: string; url: string }> = [];
    (window as unknown as { shareCalls: typeof calls }).shareCalls = calls;
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async (data: { title: string; url: string }) => { calls.push(data); },
    });
  });
  await page.goto('/prediction/1');

  await page.getByRole('button', { name: /^share /i }).click();

  await expect(page.getByRole('status')).toHaveText('Share sheet opened');
  expect(await page.evaluate(() => (window as unknown as { shareCalls: unknown }).shareCalls)).toEqual([
    { title: 'Italian Grand Prix Prediction | F1 Intelligence Platform', url: 'https://f1.gorkemkaryol.dev/prediction/1' },
  ]);
});

test('a dismissed native sheet does not copy behind the visitor', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async () => { throw Object.assign(new Error('dismissed'), { name: 'AbortError' }); },
    });
  });
  await page.goto('/races/1');

  await page.getByRole('button', { name: /^share /i }).click();

  await expect(page.getByRole('button', { name: /^share /i })).toContainText('Share');
  expect(await page.evaluate(() => (window as unknown as { copies: string[] }).copies)).toEqual([]);
});
