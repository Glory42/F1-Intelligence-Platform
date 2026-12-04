import { Hono } from 'hono';
import type { Bindings } from '../../common/types';
import { purgeSnapshots } from '../../common/snapshot-store';

const cacheModule = new Hono<{ Bindings: Bindings }>();

// Called by the weekly F1DB import (and by hand): drops stale R2 snapshots so the next request
// re-reads Neon. The per-datacenter edge copies are purged separately via Cloudflare's API.
cacheModule.post('/purge', async (c) => {
  c.header('Cache-Control', 'no-store');
  const token = c.env.CACHE_PURGE_TOKEN;
  if (!token) return c.json({ data: null, error: { code: 'PURGE_DISABLED', message: 'CACHE_PURGE_TOKEN is not set' } }, 503);
  if (c.req.header('Authorization') !== `Bearer ${token}`) {
    return c.json({ data: null, error: { code: 'UNAUTHORIZED', message: 'invalid purge token' } }, 401);
  }
  const bucket = c.env.SNAPSHOTS;
  if (!bucket) {
    return c.json({ data: null, error: { code: 'PURGE_DISABLED', message: 'SNAPSHOTS is not bound' } }, 503);
  }
  try {
    const deleted = await purgeSnapshots(bucket, `v${c.env.SNAPSHOT_VERSION ?? '1'}`);
    return c.json({ data: { deleted }, error: null });
  } catch (error) {
    return c.json({ data: null, error: { code: 'PURGE_FAILED', message: error instanceof Error ? error.message : 'purge failed' } }, 500);
  }
});

export default cacheModule;
