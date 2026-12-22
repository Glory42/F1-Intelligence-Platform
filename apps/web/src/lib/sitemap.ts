import { api } from '@/lib/api';
import type { SitemapResponse } from '@/types';

export type SitemapEntry = { path: string; lastmod?: string };

const STATIC_PATHS: SitemapEntry[] = [
  { path: '/' },
  { path: '/races' },
  { path: '/drivers' },
  { path: '/teams' },
  { path: '/circuits' },
  { path: '/prediction' },
  { path: '/history' },
  { path: '/docs' },
  { path: '/privacy' },
];

const EMPTY: SitemapResponse = {
  races: [], drivers: [], teams: [], circuits: [], predictions: [], sprintPredictions: [], historyDrivers: [], historyConstructors: [],
};

// Build-time pages are static; every season's detail pages come from one compact API read.
export async function loadSitemapSources(): Promise<SitemapResponse> {
  try {
    return await api.getSitemap();
  } catch {
    return EMPTY;
  }
}

export function sitemapPaths({ races, drivers, teams, circuits, predictions, sprintPredictions, historyDrivers, historyConstructors }: SitemapResponse): SitemapEntry[] {
  const entries = new Map<string, string | undefined>();
  const add = (path: string, lastmod?: string) => {
    if (!entries.has(path)) entries.set(path, lastmod);
  };
  STATIC_PATHS.forEach((entry) => add(entry.path, entry.lastmod));

  const raceDates = new Map(races.map((race) => [race.id, race.raceDate]));
  for (const race of races) {
    add(`/races/${race.id}`, race.raceDate);
    if (race.hasSprint) add(`/races/${race.id}/sprint`, race.raceDate);
    if (race.status === 'completed') {
      add(`/races/${race.id}/race-story`, race.raceDate);
      add(`/races/${race.id}/telemetry`, race.raceDate);
    }
  }
  for (const prediction of predictions) add(`/prediction/${prediction.raceId}`, raceDates.get(prediction.raceId));
  for (const prediction of sprintPredictions) add(`/prediction/sprint/${prediction.raceId}`, raceDates.get(prediction.raceId));
  for (const driver of drivers) add(`/drivers/${driver.id}`);
  for (const team of teams) add(`/teams/${team.id}`);
  for (const circuit of circuits) add(`/circuits/${encodeURIComponent(circuit.circuitKey)}`);
  for (const driver of historyDrivers) add(`/history/drivers/${encodeURIComponent(driver.f1dbId)}`);
  for (const constructor of historyConstructors) add(`/history/constructors/${encodeURIComponent(constructor.f1dbId)}`);

  return Array.from(entries, ([path, lastmod]) => ({ path, lastmod }));
}

const XML_ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };

function escapeXml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => XML_ENTITIES[char]);
}

export function renderUrlset(site: URL, entries: Array<string | SitemapEntry>): string {
  const urls = entries.map((entry) => {
    const { path, lastmod } = typeof entry === 'string' ? { path: entry, lastmod: undefined } : entry;
    const lastmodXml = lastmod ? `<lastmod>${escapeXml(lastmod)}</lastmod>` : '';
    return `<url><loc>${escapeXml(new URL(path, site).href)}</loc>${lastmodXml}</url>`;
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
  ].join('\n');
}
