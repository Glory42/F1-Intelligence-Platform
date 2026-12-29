import type { Context, MiddlewareHandler } from 'hono';
import type { Bindings } from './types';
import { maxAgeSeconds } from './cache';
import { cacheKeyUrl, cacheVersion } from './query-params';

export interface EdgeCache {
  match(request: Request): Promise<Response | undefined>;
  put(request: Request, response: Response): Promise<void>;
}

// Neon Free suspends the database until the 1st once the month's compute is spent: a copy is kept
// this long past its freshness so pages keep answering with the last data instead of erroring.
export const STALE_FOR_SECONDS = 30 * 86400;
const ORIGINAL_CACHE_CONTROL = 'x-edge-cache-control';
const FRESH_UNTIL = 'x-edge-fresh-until';

// Cache-Control alone never caches a Worker's own response; only the Cache API does: and
// only on a custom domain (a no-op on *.workers.dev). Each hit saves a Neon wake + egress.
export function defaultEdgeCache(): EdgeCache | undefined {
  return (globalThis as typeof globalThis & { caches?: { default?: EdgeCache } }).caches?.default;
}

// A public 404 is stable enough to hold briefly: id enumeration must not wake Neon per request.
function isCacheable(res: Response): boolean {
  return (res.status === 200 || res.status === 404) && (res.headers.get('Cache-Control') ?? '').includes('public');
}

// Entries stored before the stale window existed carry no marker: the Cache API already expires them.
function isFresh(stored: Response, now: number): boolean {
  const until = stored.headers.get(FRESH_UNTIL);
  return until === null || now < Number(until);
}

function forStorage(res: Response, now: number): Response {
  const headers = new Headers(res.headers);
  for (const name of [...headers.keys()]) {
    if (name.startsWith('access-control-')) headers.delete(name);
  }
  const cacheControl = headers.get('Cache-Control') ?? '';
  const maxAge = maxAgeSeconds(cacheControl);
  headers.set(ORIGINAL_CACHE_CONTROL, cacheControl);
  headers.set(FRESH_UNTIL, String(now + maxAge * 1000));
  headers.set('Cache-Control', `public, max-age=${maxAge + STALE_FOR_SECONDS}`);
  return new Response(res.body, { status: res.status, headers });
}

function forClient(stored: Response): Response {
  const headers = new Headers(stored.headers);
  const original = headers.get(ORIGINAL_CACHE_CONTROL);
  if (original !== null) headers.set('Cache-Control', original);
  headers.delete(ORIGINAL_CACHE_CONTROL);
  headers.delete(FRESH_UNTIL);
  return new Response(stored.body, { status: stored.status, headers });
}

function isAuthorizedRefresh(c: Context): boolean {
  const token = (c.env as Bindings | undefined)?.CACHE_PURGE_TOKEN;
  return Boolean(token) && c.req.header('Authorization') === `Bearer ${token}`;
}

export function edgeCache(
  getCache: () => EdgeCache | undefined = defaultEdgeCache,
  clock: () => number = Date.now,
): MiddlewareHandler {
  return async (c, next) => {
    const read = c.req.method === 'GET' || c.req.method === 'HEAD';
    const cache = read ? getCache() : undefined;
    if (!cache) return next();

    const url = new URL(cacheKeyUrl(c));
    url.searchParams.set('__v', cacheVersion(c));
    const key = new Request(url.toString(), { method: 'GET' });
    const bypass = isAuthorizedRefresh(c);
    const hit = bypass ? undefined : await cache.match(key);
    if (hit && isFresh(hit, clock())) return forClient(hit);

    await next();
    // A cached 404 is not a data snapshot: a later outage must surface as 5xx, not as "not found".
    if (hit && hit.status === 200 && c.res.status >= 500) {
      c.res = forClient(hit);
      return;
    }
    if (!isCacheable(c.res)) {
      if (bypass) c.header('x-edge-refresh', '1');
      return;
    }
    const put = cache.put(key, forStorage(c.res.clone(), clock()));
    try {
      c.executionCtx.waitUntil(put);
    } catch {
      await put;
    }
    if (bypass) c.header('x-edge-refresh', '1');
  };
}
