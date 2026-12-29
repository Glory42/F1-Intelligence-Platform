import type { Context, MiddlewareHandler } from 'hono';
import type { Bindings, SitemapResponse } from './types';
import { CACHE_ACTIVE, CACHE_NOT_FOUND } from './cache';
import { cacheVersion, decodePathSegment } from './query-params';
import { SNAPSHOT_SKIP_HEADER, type SnapshotBucket } from './snapshot-store';

type NumericTable = 'races' | 'drivers' | 'teams';
type SlugTable = 'circuits' | 'historyDrivers' | 'historyConstructors';

export type IdTarget =
  | { kind: 'numeric'; table: NumericTable; id: number; message: string; session?: 'race' | 'qualifying' }
  | { kind: 'slug'; table: SlugTable; slug: string; message: string; missing?: 'not-found' | 'empty' };

const RACE_SESSION_PATHS = new Set(['page', 'race-story', 'race-control', 'overtakes', 'team-radio', 'strategy', 'strategy-insights']);
const QUALIFYING_SESSION_PATHS = new Set(['telemetry']);

export interface IdManifest {
  numeric: Record<NumericTable, { ids: Set<number>; max: number }>;
  circuits: Set<string>;
  historyDrivers: Set<string>;
  historyConstructors: Set<string>;
}

type Ctx = Context<{ Bindings: Bindings }>;
export type ManifestLoader = (c: Ctx, now: number) => Promise<IdManifest | null>;

const INT4_MAX = 2_147_483_647;
const NEW_ID_HEADROOM = 100;
const MANIFEST_TTL_MS = 60_000;

function numericId(raw: string | undefined): number | null {
  const id = raw && /^(0|[1-9]\d*)$/.test(raw) ? Number(raw) : NaN;
  return Number.isSafeInteger(id) && id <= INT4_MAX ? id : null;
}

function numericTarget(table: NumericTable, label: string, raw: string | undefined): IdTarget | null {
  const id = numericId(raw);
  return id === null ? null : { kind: 'numeric', table, id, message: `${label} ${id} not found` };
}

function raceSession(subroute: string | undefined): 'race' | 'qualifying' | undefined {
  if (subroute && RACE_SESSION_PATHS.has(subroute)) return 'race';
  return subroute && QUALIFYING_SESSION_PATHS.has(subroute) ? 'qualifying' : undefined;
}

export function matchIdTarget(pathname: string): IdTarget | null {
  const segments = pathname.split('/').slice(1).map(decodePathSegment);
  if (segments[0] !== 'api') return null;
  const [, area, first, second, extra] = segments;
  if (area === 'races' && first === 'circuit' && segments.length >= 4 && (segments.length === 4 || (segments.length === 5 && extra === 'telemetry'))) {
    if (!second) return null;
    return {
      kind: 'slug',
      table: 'circuits',
      slug: second,
      message: `Circuit ${second} not found`,
      missing: segments.length === 5 ? 'empty' : 'not-found',
    };
  }
  if (area === 'races') {
    const target = numericTarget('races', 'Race', first);
    if (target?.kind === 'numeric') {
      const session = raceSession(second);
      if (session) target.session = session;
    }
    return target;
  }
  if (area === 'drivers' || area === 'teams') {
    const target = numericTarget(area, area === 'drivers' ? 'Driver' : 'Team', first);
    if (target?.kind === 'numeric' && second === 'history' && segments.length === 4) {
      target.message = `No history for ${area === 'drivers' ? 'driver' : 'team'} ${target.id}`;
    }
    return target;
  }
  if (area === 'predictions' && first === 'race' && segments.length === 4) return numericTarget('races', 'Race', second);
  if (area === 'sprint' && first === 'race' && (segments.length === 4 || (segments.length === 5 && extra === 'detail'))) {
    return numericTarget('races', 'Race', second);
  }
  if (area === 'history' && (first === 'drivers' || first === 'constructors') && segments.length === 4 && second) {
    if (second.length > 100) return null;
    return first === 'drivers'
      ? { kind: 'slug', table: 'historyDrivers', slug: second, message: `No driver ${second}` }
      : { kind: 'slug', table: 'historyConstructors', slug: second, message: `No constructor ${second}` };
  }
  return null;
}

function numericIndex(values: { id: number }[]): { ids: Set<number>; max: number } {
  const ids = new Set<number>();
  let max = 0;
  for (const { id } of values) {
    ids.add(id);
    if (id > max) max = id;
  }
  return { ids, max };
}

function slugIndex(values: Array<{ [key: string]: string }>, key: string): Set<string> {
  return new Set(values.map((row) => row[key]));
}

export function buildIdManifest(data: SitemapResponse): IdManifest {
  return {
    numeric: { races: numericIndex(data.races), drivers: numericIndex(data.drivers), teams: numericIndex(data.teams) },
    circuits: slugIndex(data.circuits, 'circuitKey'),
    historyDrivers: slugIndex(data.historyDrivers, 'f1dbId'),
    historyConstructors: slugIndex(data.historyConstructors, 'f1dbId'),
  };
}

export function isKnownTarget(manifest: IdManifest, target: IdTarget): boolean {
  if (target.kind === 'numeric') {
    const { ids, max } = manifest.numeric[target.table];
    if (ids.has(target.id)) return true;
    return target.id > max && target.id <= max + NEW_ID_HEADROOM;
  }
  return manifest[target.table].has(target.slug);
}

const manifestCache = new WeakMap<SnapshotBucket, { version: string; expiresAt: number; manifest: IdManifest }>();

async function loadManifestFromBucket(c: Ctx, now: number): Promise<IdManifest | null> {
  const bucket = c.env.SNAPSHOTS;
  if (!bucket || c.env.ENVIRONMENT === 'development') return null;
  const version = cacheVersion(c);
  const cached = manifestCache.get(bucket);
  if (cached && cached.version === version && now < cached.expiresAt) return cached.manifest;
  const object = await bucket.get(`v${version}/api/sitemap`);
  if (!object) return null;
  const parsed = JSON.parse(await object.text()) as { data?: SitemapResponse | null };
  if (!parsed.data) return null;
  const manifest = buildIdManifest(parsed.data);
  manifestCache.set(bucket, { version, manifest, expiresAt: now + MANIFEST_TTL_MS });
  return manifest;
}

// Valid ids come from the warmed sitemap snapshot: invalid ids answer 404 without touching Neon.
export function idGuard(options: { loadManifest?: ManifestLoader; clock?: () => number } = {}): MiddlewareHandler<{
  Bindings: Bindings;
}> {
  const clock = options.clock ?? Date.now;
  const loader = options.loadManifest ?? loadManifestFromBucket;
  return async (c, next) => {
    if (c.req.method !== 'GET' && c.req.method !== 'HEAD') return next();
    const target = matchIdTarget(new URL(c.req.url).pathname);
    if (!target) return next();
    const manifest = await loader(c, clock()).catch(() => null);
    if (!manifest) {
      await next();
      c.res.headers.set(SNAPSHOT_SKIP_HEADER, '1');
      return;
    }
    if (isKnownTarget(manifest, target)) return next();
    if (target.kind === 'numeric' && target.table === 'races' && target.session) {
      const session = c.req.query('session');
      const allowed = target.session === 'race' ? ['race', 'sprint'] : ['Q', 'SQ'];
      if (session !== undefined && !allowed.includes(session)) return next();
    }
    c.header(SNAPSHOT_SKIP_HEADER, '1');
    if (target.kind === 'slug' && target.missing === 'empty') {
      c.header('Cache-Control', CACHE_ACTIVE); return c.json({ data: null, error: null });
    }
    c.header('Cache-Control', CACHE_NOT_FOUND);
    return c.json({ data: null, error: { code: 'NOT_FOUND', message: target.message } }, 404);
  };
}
