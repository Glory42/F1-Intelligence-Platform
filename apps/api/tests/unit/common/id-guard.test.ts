import { describe, expect, test } from 'bun:test';
import { Hono } from 'hono';
import { CACHE_NOT_FOUND } from '../../../src/common/cache';
import { buildIdManifest, idGuard, isKnownTarget, matchIdTarget } from '../../../src/common/id-guard';
import { readsQuery } from '../../../src/common/query-params';
import { SNAPSHOT_SKIP_HEADER, snapshotStore } from '../../../src/common/snapshot-store';
import type { Bindings, SitemapResponse } from '../../../src/common/types';
import { FakeSnapshotBucket } from '../../support/cache/fake-snapshot-bucket';

const SITEMAP: SitemapResponse = {
  races: [
    { id: 10, raceDate: '2026-03-01', hasSprint: false, status: 'completed' },
    { id: 42, raceDate: '2026-04-01', hasSprint: true, status: 'completed' },
  ],
  drivers: [{ id: 7 }, { id: 99 }],
  teams: [{ id: 5 }],
  circuits: [{ circuitKey: 'monza' }],
  predictions: [{ raceId: 10 }],
  sprintPredictions: [{ raceId: 42 }],
  historyDrivers: [{ f1dbId: 'max-verstappen' }],
  historyConstructors: [{ f1dbId: 'mclaren' }],
};

const ENV: Bindings = { DATABASE_URL: '', ENVIRONMENT: 'production', SNAPSHOT_VERSION: '7' };

function appWith(manifest = buildIdManifest(SITEMAP), seen?: string[]) {
  const app = new Hono<{ Bindings: Bindings }>();
  app.use('*', idGuard({ loadManifest: async () => manifest }));
  app.get('/api/*', readsQuery([], (c) => {
    seen?.push(new URL(c.req.url).pathname);
    return c.json({ data: 'miss', error: null });
  }));
  return app;
}

describe('matchIdTarget', () => {
  test.each([
    ['/api/races/12', { kind: 'numeric', table: 'races', id: 12 }],
    ['/api/races/12/telemetry', { kind: 'numeric', table: 'races', id: 12 }],
    ['/api/races/%31%32%33%34%35', { kind: 'numeric', table: 'races', id: 12345 }],
    ['/api/drivers/7/career', { kind: 'numeric', table: 'drivers', id: 7 }],
    ['/api/drivers/%37/career', { kind: 'numeric', table: 'drivers', id: 7 }],
    ['/api/teams/5/pit-stops', { kind: 'numeric', table: 'teams', id: 5 }],
    ['/api/predictions/race/10', { kind: 'numeric', table: 'races', id: 10 }],
    ['/api/sprint/race/42/detail', { kind: 'numeric', table: 'races', id: 42 }],
    ['/api/history/drivers/max-verstappen', { kind: 'slug', table: 'historyDrivers', slug: 'max-verstappen' }],
    ['/api/history/constructors/mclaren', { kind: 'slug', table: 'historyConstructors', slug: 'mclaren' }],
    ['/api/history/drivers/%', { kind: 'slug', table: 'historyDrivers', slug: '%' }],
    ['/api/races/circuit/monza/telemetry', { kind: 'slug', table: 'circuits', slug: 'monza', missing: 'empty' }],
    ['/api/races/circuit/%E0%A4%A', { kind: 'slug', table: 'circuits', slug: '%E0%A4%A', missing: 'not-found' }],
  ])('maps %s', (path, expected) => {
    expect(matchIdTarget(path)).toMatchObject(expected);
  });

  test.each([
    '/api/races/circuits',
    '/api/drivers/standings',
    '/api/teams/standings',
    '/api/drivers/007',
    '/api/races/99999999999',
    '/api/history/records',
    '/api/health',
    `/api/history/drivers/${'a'.repeat(101)}`,
  ])('leaves %s to the routes', (path) => {
    expect(matchIdTarget(path)).toBeNull();
  });
});

describe('isKnownTarget', () => {
  const manifest = buildIdManifest(SITEMAP);

  test('accepts sitemap ids and a small serial-id headroom for rows created since the snapshot', () => {
    expect(isKnownTarget(manifest, { kind: 'numeric', table: 'races', id: 10, message: '' })).toBe(true);
    expect(isKnownTarget(manifest, { kind: 'numeric', table: 'races', id: 62, message: '' })).toBe(true);
    expect(isKnownTarget(manifest, { kind: 'numeric', table: 'races', id: 143, message: '' })).toBe(false);
    expect(isKnownTarget(manifest, { kind: 'numeric', table: 'drivers', id: 12, message: '' })).toBe(false);
  });

  test('checks slug tables', () => {
    expect(isKnownTarget(manifest, { kind: 'slug', table: 'circuits', slug: 'monza', message: '' })).toBe(true);
    expect(isKnownTarget(manifest, { kind: 'slug', table: 'circuits', slug: 'nowhere', message: '' })).toBe(false);
  });
});

describe('idGuard middleware', () => {
  test('lets known ids reach the route', async () => {
    const seen: string[] = [];
    const res = await appWith(undefined, seen).request('/api/drivers/7/career', undefined, ENV);

    expect(res.status).toBe(200);
    expect(seen).toEqual(['/api/drivers/7/career']);
  });

  test('answers an unknown id with the route-shaped cached 404 without calling the handler', async () => {
    const seen: string[] = [];
    const app = appWith(undefined, seen);
    const res = await app.request('/api/drivers/12345', undefined, ENV);
    const encoded = await app.request('/api/drivers/%31%32%33%34%35', undefined, ENV);

    expect(seen).toEqual([]);
    expect(encoded.status).toBe(404);
    expect(res.status).toBe(404);
    expect(res.headers.get('Cache-Control')).toBe(CACHE_NOT_FOUND);
    expect(await res.json()).toEqual({ data: null, error: { code: 'NOT_FOUND', message: 'Driver 12345 not found' } });
  });

  test('lets percent-encoded valid ids and overlong history slugs reach the route', async () => {
    const seen: string[] = [];
    const app = appWith(undefined, seen);

    expect((await app.request('/api/drivers/%37', undefined, ENV)).status).toBe(200);
    expect((await app.request(`/api/history/drivers/${'a'.repeat(101)}`, undefined, ENV)).status).toBe(200);
    expect(seen).toEqual(['/api/drivers/%37', `/api/history/drivers/${'a'.repeat(101)}`]);
  });

  test('blocks unknown ids and slugs on HEAD too', async () => {
    const seen: string[] = [];
    const app = appWith(undefined, seen);

    const driver = await app.request('/api/drivers/12345', { method: 'HEAD' }, ENV);
    const circuit = await app.request('/api/races/circuit/%E0%A4%A', { method: 'HEAD' }, ENV);

    expect([driver.status, circuit.status]).toEqual([404, 404]);
    expect(seen).toEqual([]);
  });

  test('rejects unknown history and circuit slugs with the route-shaped messages', async () => {
    const app = appWith();

    const driver = await app.request('/api/history/drivers/nobody', undefined, ENV);
    const driverHistory = await app.request('/api/drivers/12345/history', undefined, ENV);
    const teamHistory = await app.request('/api/teams/12345/history', undefined, ENV);

    expect(await driver.json()).toEqual({ data: null, error: { code: 'NOT_FOUND', message: 'No driver nobody' } });
    expect(await driverHistory.json()).toEqual({
      data: null, error: { code: 'NOT_FOUND', message: 'No history for driver 12345' },
    });
    expect(await teamHistory.json()).toEqual({
      data: null, error: { code: 'NOT_FOUND', message: 'No history for team 12345' },
    });
    expect((await app.request('/api/races/circuit/nowhere', undefined, ENV)).status).toBe(404);
  });

  test('keeps the null telemetry contract while skipping the DB and R2', async () => {
    const bucket = new FakeSnapshotBucket();
    await bucket.put('v7/api/sitemap', JSON.stringify({ data: SITEMAP, error: null }), { customMetadata: {} });
    const env: Bindings = { ...ENV, SNAPSHOTS: bucket };
    const seen: string[] = [];
    const app = new Hono<{ Bindings: Bindings }>();
    app.use('*', snapshotStore(() => bucket, () => Date.parse('2026-06-16T12:00:00Z')));
    app.use('*', idGuard());
    app.get('/api/*', readsQuery([], (c) => {
      seen.push(new URL(c.req.url).pathname);
      return c.json({ data: 'ok', error: null });
    }));

    const res = await app.request('/api/races/circuit/nowhere/telemetry', undefined, env);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ data: null, error: null });
    expect(res.headers.get(SNAPSHOT_SKIP_HEADER)).toBeNull();
    expect(seen).toEqual([]);
    expect(bucket.objects.has('v7/api/races/circuit/nowhere/telemetry')).toBe(false);
  });

  test('rejects malformed percent-encoded slugs and skips R2 storage', async () => {
    const bucket = new FakeSnapshotBucket();
    await bucket.put('v7/api/sitemap', JSON.stringify({ data: SITEMAP, error: null }), { customMetadata: {} });
    const env: Bindings = { ...ENV, SNAPSHOTS: bucket };
    const seen: string[] = [];
    const app = new Hono<{ Bindings: Bindings }>();
    app.use('*', snapshotStore(() => bucket, () => Date.parse('2026-06-16T12:00:00Z')));
    app.use('*', idGuard());
    app.get('/api/*', readsQuery([], (c) => {
      seen.push(new URL(c.req.url).pathname);
      return c.json({ data: 'ok', error: null });
    }));

    const history = await app.request('/api/history/drivers/%', undefined, env);
    const circuit = await app.request('/api/races/circuit/%E0%A4%A', undefined, env);
    const telemetry = await app.request('/api/races/circuit/%E0%A4%A/telemetry', undefined, env);

    expect([history.status, circuit.status, telemetry.status]).toEqual([404, 404, 200]);
    expect(await telemetry.json()).toEqual({ data: null, error: null });
    expect(history.headers.get(SNAPSHOT_SKIP_HEADER)).toBeNull();
    expect(seen).toEqual([]);
    expect([...bucket.objects.keys()]).toEqual(['v7/api/sitemap']);
  });

  test('lets an invalid session reach the route for its 400 before the id check', async () => {
    const seen: string[] = [];
    const app = appWith(undefined, seen);
    const res = await app.request('/api/races/999999/telemetry?session=R', undefined, ENV);

    expect(res.status).toBe(200);
    expect(seen).toEqual(['/api/races/999999/telemetry']);
  });

  test('does not store any public response for guarded paths while the manifest is unavailable', async () => {
    const bucket = new FakeSnapshotBucket();
    const env: Bindings = { ...ENV, SNAPSHOTS: bucket };
    const app = new Hono<{ Bindings: Bindings }>();
    app.use('*', snapshotStore(() => bucket, () => Date.parse('2026-06-16T12:00:00Z')));
    app.use('*', idGuard());
    app.get('/api/drivers/:id', readsQuery([], () => Response.json(
      { data: null, error: { code: 'NOT_FOUND', message: 'Driver not found' } },
      { status: 404, headers: { 'Cache-Control': CACHE_NOT_FOUND } },
    )));
    app.get('/api/races/circuit/:key/telemetry', readsQuery([], () => Response.json(
      { data: null, error: null },
      { headers: { 'Cache-Control': 'public, max-age=1800' } },
    )));

    const missing = await app.request('/api/drivers/12345', undefined, env);
    const telemetry = await app.request('/api/races/circuit/nowhere/telemetry', undefined, env);

    expect([missing.status, telemetry.status]).toEqual([404, 200]);
    expect(missing.headers.get(SNAPSHOT_SKIP_HEADER)).toBeNull();
    expect(telemetry.headers.get(SNAPSHOT_SKIP_HEADER)).toBeNull();
    expect(bucket.objects.size).toBe(0);
  });

  test('passes through when no manifest is available, keeping DB behaviour intact', async () => {
    const app = new Hono<{ Bindings: Bindings }>();
    app.use('*', idGuard({ loadManifest: async () => null }));
    app.get('/api/drivers/:id', readsQuery([], () => new Response('ok')));
    const res = await app.request('/api/drivers/12345', undefined, ENV);

    expect(res.status).toBe(200);
  });

  test('skips the guard when the sitemap snapshot is absent and uses it after it is stored', async () => {
    const bucket = new FakeSnapshotBucket();
    const env: Bindings = { ...ENV, SNAPSHOTS: bucket };
    const app = new Hono<{ Bindings: Bindings }>();
    app.use('*', snapshotStore(() => bucket, () => Date.parse('2026-06-16T12:00:00Z')));
    app.use('*', idGuard());
    app.get('/api/drivers/:id', readsQuery([], () => Response.json({ data: 'ok', error: null })));

    const first = await app.request('/api/drivers/12345', undefined, env);
    expect(first.status).toBe(200);

    await bucket.put('v7/api/sitemap', JSON.stringify({ data: SITEMAP, error: null }), { customMetadata: {} });
    const blocked = await app.request('/api/drivers/12345', undefined, env);
    expect(blocked.status).toBe(404);
    expect(blocked.headers.get(SNAPSHOT_SKIP_HEADER)).toBeNull();
    expect(bucket.objects.has('v7/api/drivers/12345')).toBe(false);
  });

  test('bumping SNAPSHOT_VERSION ignores the old manifest', async () => {
    const bucket = new FakeSnapshotBucket();
    await bucket.put('v7/api/sitemap', JSON.stringify({ data: SITEMAP, error: null }), { customMetadata: {} });
    const app = new Hono<{ Bindings: Bindings }>();
    app.use('*', idGuard());
    app.get('/api/drivers/:id', readsQuery([], () => new Response('ok')));

    const res = await app.request('/api/drivers/12345', undefined, { ...ENV, SNAPSHOTS: bucket, SNAPSHOT_VERSION: '8' });

    expect(res.status).toBe(200);
  });
});
