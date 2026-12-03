import { test, expect } from '@playwright/test';

test('the manifest and icons are installable', async ({ request }) => {
  const response = await request.get('/manifest.webmanifest');
  expect(response.status()).toBe(200);
  const manifest = await response.json() as { name: string; display: string; icons: Array<{ src: string; sizes: string }> };

  expect(manifest.name).toBe('F1 Intelligence Platform');
  expect(manifest.display).toBe('standalone');
  expect(manifest.icons.map((icon) => icon.sizes)).toEqual(['192x192', '512x512']);
  for (const icon of ['/icon-192.png', '/icon-512.png', '/apple-touch-icon.png']) {
    const asset = await request.get(icon);
    expect(asset.status()).toBe(200);
    expect(asset.headers()['content-type']).toContain('image/png');
  }
});

test('the offline page is branded and noindex', async ({ page }) => {
  const response = await page.goto('/offline');
  expect(response?.status()).toBe(200);
  await expect(page.getByRole('heading', { name: /offline/i })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
});

test('the offline page links the last cached race', async ({ page, browserName }) => {
  // The Cache API isn't exposed in WebKit automation; the page's cache read is covered here.
  test.skip(browserName !== 'chromium');
  await page.addInitScript(() => {
    Object.defineProperty(window, 'caches', {
      configurable: true,
      value: { match: async () => new Response('/races/1') },
    });
  });

  await page.goto('/offline');

  const link = page.getByRole('link', { name: /last cached race/i });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('href', '/races/1');
});

test('the service worker is served with a versioned cache', async ({ request }) => {
  const response = await request.get('/sw.js');
  expect(response.status()).toBe(200);
  const body = await response.text();

  expect(body).toContain("searchParams.get('v')");
  expect(body).toContain('/offline');
  expect(body).toContain("url.pathname.startsWith('/api/')");
});
