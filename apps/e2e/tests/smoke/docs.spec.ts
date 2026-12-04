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

test('docs search finds a heading and navigates to it', async ({ page }) => {
  await page.goto('/docs');

  const search = page.getByRole('searchbox', { name: 'Search docs' });
  await search.fill('idempotency');

  const results = page.locator('[data-docs-search-results]');
  const link = results.getByRole('link', { name: /idempotency/i });
  await expect(link).toBeVisible({ timeout: 15_000 });
  await link.click();

  await expect(page).toHaveURL(/\/docs\/data-pipeline#idempotency$/);
  await expect(page.getByRole('heading', { level: 2, name: 'Idempotency' })).toBeVisible();
});

test('code blocks copy with a visible confirmation', async ({ page }) => {
  await stubClipboard(page);
  await page.goto('/docs/data-pipeline');

  const button = page.locator('.docs-copy-button').first();
  await expect(button).toBeVisible();
  await button.click();

  await expect(button).toHaveText('Copied');
  await expect(page.locator('[data-docs-copy-status]')).toHaveText('Code copied');
  expect(await page.evaluate(() => (window as unknown as { copies: string[] }).copies[0].length)).toBeGreaterThan(0);
});

test('the docs navigation announces the current doc and section', async ({ page }) => {
  await page.goto('/docs/frontend');

  const docsNav = page.getByRole('navigation', { name: 'All docs' });
  await expect(docsNav.getByRole('link', { name: 'Frontend' })).toHaveAttribute('aria-current', 'page');

  // Attribute locator: the rail is hidden below xl, and getByRole skips hidden elements.
  await expect(page.locator('[aria-label="On this page"] [aria-current="location"]')).toHaveCount(1);
});

test('search also works from inside a doc', async ({ page }) => {
  await page.goto('/docs/frontend');

  const search = page.getByRole('searchbox', { name: 'Search docs' });
  await search.fill('idempotency');
  await expect(page.locator('[data-docs-search-results]').getByRole('link', { name: /idempotency/i })).toBeVisible({ timeout: 15_000 });
});

test('the docs index points at this repo and renders its markdown copy', async ({ page }) => {
  await page.goto('/docs');

  await expect(page.getByRole('link', { name: /check on github/i }))
    .toHaveAttribute('href', 'https://github.com/Glory42/F1-Intelligence-Platform');
  expect(await page.locator('main').innerText()).not.toContain('**');
  await expect(page.getByText(/sprint-v3/).first()).toBeVisible();
  await expect(page.getByText(/8-feature/)).toHaveCount(0);
});

test('a docs detail page uses its frontmatter description', async ({ page }) => {
  await page.goto('/docs/frontend');

  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content',
    'Astro SSR app, routing, the server-only data-fetch rule, component layout, and styling');
});
