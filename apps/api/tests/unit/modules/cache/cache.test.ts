import { describe, expect, test } from 'bun:test';
import { Hono } from 'hono';
import cacheModule from '../../../../src/modules/cache/cache';
import type { Bindings } from '../../../../src/common/types';

const bucket = {
  get: async () => null,
  put: async () => undefined,
  list: async () => ({ objects: [{ key: 'v7/races/1' }], truncated: false }),
  delete: async () => undefined,
};

function app() {
  const app = new Hono<{ Bindings: Bindings }>();
  app.route('/api/cache', cacheModule);
  return app;
}

const env: Bindings = { DATABASE_URL: '', SNAPSHOTS: bucket, SNAPSHOT_VERSION: '7', CACHE_PURGE_TOKEN: 'secret' };

describe('cache purge', () => {
  test('rejects a missing or wrong token', async () => {
    const missing = await app().request('/api/cache/purge', { method: 'POST' }, env);
    const wrong = await app().request('/api/cache/purge', { method: 'POST', headers: { Authorization: 'Bearer nope' } }, env);
    expect(missing.status).toBe(401);
    expect(wrong.status).toBe(401);
  });

  test('purges the current snapshot version and is never cached', async () => {
    const res = await app().request('/api/cache/purge', {
      method: 'POST', headers: { Authorization: 'Bearer secret' },
    }, env);

    expect(res.status).toBe(200);
    expect(await res.json() as { data: { deleted: number }; error: null }).toEqual({ data: { deleted: 1 }, error: null });
    expect(res.headers.get('Cache-Control')).toBe('no-store');
  });

  test('is disabled without a token secret', async () => {
    const res = await app().request('/api/cache/purge', {
      method: 'POST', headers: { Authorization: 'Bearer secret' },
    }, { DATABASE_URL: '', SNAPSHOTS: bucket });
    expect(res.status).toBe(503);
  });
});
