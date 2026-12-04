import { describe, expect, test } from 'vitest';
import { server } from '../../support/msw/server';
import { apiError, apiOk, recordApiRequests } from '../../support/msw/routes';
import { loadSitemapSources, renderUrlset, sitemapPaths } from '@/lib/sitemap';
import type { SitemapResponse } from '@/types';

const EMPTY: SitemapResponse = {
  races: [], drivers: [], teams: [], circuits: [], predictions: [], sprintPredictions: [], historyDrivers: [], historyConstructors: [],
};

const sources: SitemapResponse = {
  races: [
    { id: 1, raceDate: '2025-09-07', hasSprint: false, status: 'completed' },
    { id: 2, raceDate: '2025-09-07', hasSprint: true, status: 'completed' },
    { id: 41, raceDate: '2020-03-01', hasSprint: false, status: 'scheduled' },
  ],
  drivers: [{ id: 10 }, { id: 11 }],
  teams: [{ id: 1 }],
  circuits: [{ circuitKey: 'monza' }],
  predictions: [{ raceId: 1 }],
  sprintPredictions: [{ raceId: 2 }],
  historyDrivers: [{ f1dbId: 'max-verstappen' }, { f1dbId: 'juan-manuel-fangio' }],
  historyConstructors: [{ f1dbId: 'red-bull' }, { f1dbId: 'stewart' }],
};

const SITE = new URL('https://f1.example');

describe('loadSitemapSources', () => {
  test('makes one compact read for every season', async () => {
    const seen = recordApiRequests();
    server.use(apiOk('/api/sitemap', sources));

    const result = await loadSitemapSources();

    expect(seen).toEqual(['/api/sitemap']);
    expect(result.races.map((race) => race.id)).toEqual([1, 2, 41]);
  });

  test('still renders the static routes when the read fails', async () => {
    server.use(apiError('/api/sitemap'));

    const result = await loadSitemapSources();

    expect(result).toEqual(EMPTY);
  });
});

describe('sitemapPaths', () => {
  test('expands static, race, sprint, story, telemetry, prediction and entity URLs', () => {
    const entries = sitemapPaths(sources);
    const paths = entries.map((entry) => entry.path);

    expect(paths).toEqual(expect.arrayContaining([
      '/', '/races', '/prediction', '/docs',
      '/races/1', '/races/2', '/races/1/race-story', '/races/1/telemetry',
      '/races/2/sprint', '/races/2/race-story', '/races/2/telemetry',
      '/prediction/1', '/prediction/sprint/2',
      '/drivers/10', '/drivers/11', '/teams/1', '/circuits/monza',
      '/history/drivers/max-verstappen', '/history/drivers/juan-manuel-fangio',
      '/history/constructors/red-bull', '/history/constructors/stewart',
    ]));
    expect(paths).not.toContain('/races/41/race-story');
    expect(paths).not.toContain('/prediction/2');
    expect(new Set(paths).size).toBe(paths.length);
  });

  test('carries the race date as lastmod for race-scoped URLs', () => {
    const entries = sitemapPaths(sources);

    expect(entries.find((entry) => entry.path === '/races/1')?.lastmod).toBe('2025-09-07');
    expect(entries.find((entry) => entry.path === '/races/1/race-story')?.lastmod).toBe('2025-09-07');
    expect(entries.find((entry) => entry.path === '/prediction/1')?.lastmod).toBe('2025-09-07');
    expect(entries.find((entry) => entry.path === '/drivers/10')?.lastmod).toBeUndefined();
  });
});

describe('renderUrlset', () => {
  test('writes absolute, escaped locations and optional lastmod', () => {
    const xml = renderUrlset(SITE, [
      '/races/1',
      { path: '/races/2', lastmod: '2025-09-07' },
      "/circuits/a&b'",
    ]);

    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(xml).toContain('<url><loc>https://f1.example/races/1</loc></url>');
    expect(xml).toContain('<url><loc>https://f1.example/races/2</loc><lastmod>2025-09-07</lastmod></url>');
    expect(xml).toContain('<loc>https://f1.example/circuits/a&amp;b&apos;</loc>');
  });
});
