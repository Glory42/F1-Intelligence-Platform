import { test, expect, type Page } from '@playwright/test';

async function openRace(page: Page) {
  await page.goto('/races/40');
  await expect(page.locator('[data-countdown-digits]')).toBeVisible();
}

test('the countdown pauses while the tab is hidden and resumes when visible', async ({ page }) => {
  await openRace(page);

  await page.evaluate(() => {
    let hidden = false;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    (window as unknown as { setHidden: (value: boolean) => void }).setHidden = (value: boolean) => {
      hidden = value;
      document.dispatchEvent(new Event('visibilitychange'));
    };
  });

  const seconds = () => page.locator('[data-countdown-digits] .countdown-d').last().textContent();
  await page.evaluate(() => (window as unknown as { setHidden: (value: boolean) => void }).setHidden(true));
  const frozen = await seconds();
  await page.waitForTimeout(1600);
  expect(await seconds()).toBe(frozen);

  await page.evaluate(() => (window as unknown as { setHidden: (value: boolean) => void }).setHidden(false));
  await expect.poll(seconds).not.toBe(frozen);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the race hero renders static countdown digits', async ({ page }) => {
    await page.goto('/races/40');

    const digits = page.locator('[data-countdown-digits] .countdown-d');
    await expect(digits).toHaveCount(4);
    for (const text of await digits.allTextContents()) {
      expect(text.trim()).toMatch(/^\d{2,}$/);
    }
  });

  test('a start in the past shows the live state', async ({ page }) => {
    await page.goto('/races/41');

    await expect(page.getByText('Live'.toUpperCase(), { exact: false })).toBeVisible();
    await expect(page.locator('[data-countdown-digits]')).toBeHidden();
  });

  test('the home hub renders a static countdown', async ({ page }) => {
    await page.goto('/');

    await expect(page.locator('#home-countdown')).not.toHaveText('-');
  });
});
