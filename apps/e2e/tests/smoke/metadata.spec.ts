import { test, expect } from '@playwright/test';

const PAGES = [
  '/',
  '/races?year=2026',
  '/races/1',
  '/races/1/race-story',
  '/races/1/telemetry',
  '/drivers?year=2025',
  '/drivers/10?year=2025',
  '/teams?year=2026',
  '/teams/1?year=2026',
  '/circuits/monza',
  '/prediction',
  '/prediction/1',
  '/history',
  '/docs/frontend',
];

test('every main page has a unique description and image alt text', async ({ page }) => {
  const descriptions = new Map<string, string>();

  for (const path of PAGES) {
    await page.goto(path);

    const description = await page.locator('meta[name="description"]').getAttribute('content');
    expect(description, `${path} description`).toBeTruthy();
    expect(description!.length, `${path} description length`).toBeLessThanOrEqual(160);
    if (path !== '/') {
      expect(description, `${path} still uses the generic description`).not.toBe('F1 race prediction and analytics platform');
    }
    await expect(page.locator('meta[property="og:image:alt"]'), `${path} og:image:alt`).toHaveAttribute('content', /.+/);
    await expect(page.locator('meta[name="twitter:image:alt"]'), `${path} twitter:image:alt`).toHaveAttribute('content', /.+/);
    expect((await page.title()).length, `${path} title length`).toBeLessThanOrEqual(70);

    descriptions.set(path, description!);
  }

  expect(new Set(descriptions.values()).size, 'descriptions are unique').toBe(PAGES.length);
});

test('descriptions name the entity and use live data where there is some', async ({ page }) => {
  await page.goto('/races/1');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /Italian Grand Prix 2025:.*won/);

  await page.goto('/drivers/10?year=2025');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /Max Verstappen/);

  await page.goto('/circuits/monza');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /Monza/);
});

test('structured data describes the race, driver, team and docs breadcrumbs', async ({ page }) => {
  const blocks = async () => (await page.locator('script[type="application/ld+json"]').allTextContents())
    .map((raw) => JSON.parse(raw) as Record<string, unknown>);

  await page.goto('/races/1');
  const raceBlocks = await blocks();
  const event = raceBlocks.find((block) => block['@type'] === 'SportsEvent');
  expect(event).toMatchObject({
    '@type': 'SportsEvent',
    name: 'Italian Grand Prix 2025',
    startDate: '2025-09-07',
    location: { '@type': 'Place', name: 'Autodromo Nazionale Monza' },
  });
  const crumbs = raceBlocks.find((block) => block['@type'] === 'BreadcrumbList') as {
    itemListElement: Array<{ position: number; name: string }>;
  };
  expect(crumbs.itemListElement.map((item) => [item.position, item.name])).toEqual([
    [1, 'Home'], [2, 'Races'], [3, 'Italian Grand Prix'],
  ]);
  const ids = raceBlocks.map((block) => block['@id']);
  expect(new Set(ids).size).toBe(ids.length);

  await page.goto('/drivers/10?year=2025');
  const person = (await blocks()).find((block) => block['@type'] === 'Person');
  expect(person).toMatchObject({ name: 'Max Verstappen', jobTitle: 'Formula 1 driver' });

  await page.goto('/teams/1?year=2026');
  const team = (await blocks()).find((block) => block['@type'] === 'SportsTeam');
  expect(team).toMatchObject({ name: 'Red Bull Racing', sport: 'Formula 1' });

  await page.goto('/docs/frontend');
  const docsCrumbs = (await blocks()).find((block) => block['@type'] === 'BreadcrumbList') as {
    itemListElement: Array<{ name: string }>;
  };
  expect(docsCrumbs.itemListElement.map((item) => item.name)).toEqual(['Home', 'Docs', 'Frontend']);
});

test('canonical links drop query strings and utility pages are noindex', async ({ page }) => {
  await page.goto('/races/1?tab=strategy');
  await expect(page.locator('link[rel="canonical"]'))
    .toHaveAttribute('href', 'https://f1.gorkemkaryol.dev/races/1');

  for (const path of ['/compare/drivers', '/compare/teams', '/compare/circuits', '/health-quality']) {
    await page.goto(path);
    await expect(page.locator('meta[name="robots"]'), path).toHaveAttribute('content', 'noindex');
    await expect(page.locator('link[rel="canonical"]'), path).not.toHaveAttribute('href', /\?/);
  }
});
