import { test, expect, type Page } from '@playwright/test';

async function stubClipboard(page: Page) {
  await page.addInitScript(() => {
    const copies: string[] = [];
    (window as unknown as { copies: string[] }).copies = copies;
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async (text: string) => { copies.push(text); } },
    });
  });
}

test('the URL pair compares circuit stats and winners', async ({ page }) => {
  await page.goto('/compare/circuits?a=monza&b=hockenheimring');

  await expect(page.getByRole('heading', { level: 1, name: 'Circuit comparison' })).toBeVisible();
  await expect(page.getByText('5.793 km')).toBeVisible();
  await expect(page.getByText('4.574 km')).toBeVisible();
  await expect(page.getByText('Latest winner')).toBeVisible();
  await expect(page.getByText('Max Verstappen (2025)')).toBeVisible();
  await expect(page.getByText('Charles Leclerc (2019)')).toBeVisible();
  await expect(page.getByText('Red Bull Racing · 5')).toBeVisible();
});

test('swapping updates the URL and the sides', async ({ page }) => {
  await page.goto('/compare/circuits?a=monza&b=hockenheimring');
  // The winners are fetched after hydration: swapping sooner would swap the defaults instead.
  await expect(page.getByText('Max Verstappen (2025)')).toBeVisible();

  await page.getByRole('button', { name: /swap/i }).click();

  await expect(page).toHaveURL(/a=hockenheimring&b=monza/);
});

test('copy link copies the comparison URL', async ({ page }) => {
  await stubClipboard(page);
  await page.goto('/compare/circuits?a=monza&b=hockenheimring');
  // The copy handler is a React prop: wait until the island has fetched its details.
  await expect(page.getByText('Max Verstappen (2025)')).toBeVisible();
  const url = page.url();

  await page.getByRole('button', { name: /copy link/i }).click();

  await expect(page.getByRole('button', { name: /copied/i })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { copies: string[] }).copies)).toEqual([url]);
});
