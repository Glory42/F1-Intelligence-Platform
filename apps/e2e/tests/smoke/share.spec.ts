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

test('opens the share dialog with the canonical URL and useful destinations', async ({ page }) => {
  await page.goto('/races/1');

  await page.getByRole('button', { name: 'Share Italian Grand Prix' }).click();

  const dialog = page.getByRole('dialog', { name: 'Share this page' });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('[data-share-dialog-title]')).toHaveText('Italian Grand Prix | F1 Intelligence Platform');
  await expect(dialog.locator('[data-share-dialog-url]')).toHaveValue('https://f1.gorkemkaryol.dev/races/1');
  await expect(dialog.locator('[data-share-link="whatsapp"]')).toHaveAttribute('href', /wa\.me/);
  await expect(dialog.locator('[data-share-link="x"]')).toHaveAttribute('href', /twitter\.com\/intent\/tweet/);
  await expect(dialog.locator('[data-share-link="email"]')).toHaveAttribute('href', /^mailto:/);

  await dialog.getByRole('button', { name: 'Close share dialog' }).click();
  await expect(dialog).toBeHidden();
});

test('copies the canonical URL from the dialog', async ({ page }) => {
  await page.goto('/races/1');

  await page.getByRole('button', { name: 'Share Italian Grand Prix' }).click();
  const dialog = page.getByRole('dialog', { name: 'Share this page' });
  await dialog.getByRole('button', { name: 'Copy link' }).click();

  await expect(dialog.locator('[data-share-feedback]')).toHaveText('Link copied to clipboard');
  expect(await page.evaluate(() => (window as unknown as { copies: string[] }).copies)).toEqual(['https://f1.gorkemkaryol.dev/races/1']);
});

test('opens from the keyboard and focuses the dialog', async ({ page }) => {
  await page.goto('/teams/1');

  await page.getByRole('button', { name: 'Share Red Bull Racing' }).focus();
  await page.keyboard.press('Enter');

  await expect(page.getByRole('dialog', { name: 'Share this page' })).toBeVisible();
});
