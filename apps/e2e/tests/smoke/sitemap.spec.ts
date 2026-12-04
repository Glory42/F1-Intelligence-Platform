import { test, expect } from '@playwright/test';

test('the dynamic sitemap lists every season, sprint/story pages and docs', async ({ request }) => {
  const response = await request.get('/sitemap-dynamic.xml');
  const xml = await response.text();

  expect(response.headers()['content-type']).toContain('application/xml');
  expect(xml).toContain('/races/30</loc><lastmod>2026-12-06</lastmod>');
  expect(xml).toContain('/races/2/sprint</loc>');
  expect(xml).toContain('/races/1/race-story</loc>');
  expect(xml).toContain('/races/1/telemetry</loc>');
  expect(xml).toContain('/prediction/30</loc>');
  expect(xml).toContain('/prediction/sprint/2</loc>');
  expect(xml).toContain('/drivers/10</loc>');
  expect(xml).toContain('/teams/1</loc>');
  expect(xml).toContain('/circuits/monza</loc>');
  expect(xml).toContain('/history/drivers/max-verstappen</loc>');
  expect(xml).toContain('/history/constructors/red-bull</loc>');
  expect(xml).toContain('/docs/frontend</loc>');
  expect(xml).toContain('/circuits</loc>');
});
