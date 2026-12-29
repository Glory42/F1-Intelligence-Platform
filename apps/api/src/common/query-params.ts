import type { Context } from 'hono';
import { matchedRoutes } from 'hono/route';

type QueryTagged = { queryParams?: readonly string[] };

// The query params a handler reads. The edge cache keys on these alone, so a URL padded with
// anything else shares the one cached copy instead of waking Neon once per variant.
export function readsQuery<H extends object>(names: readonly string[], handler: H): H {
  return Object.assign(handler, { queryParams: names });
}

export function declaredQueryParams(c: Context): readonly string[] | undefined {
  const route = matchedRoutes(c).find((r) => r.method === 'GET');
  return (route?.handler as QueryTagged | undefined)?.queryParams;
}

export function decodePathSegment(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

// Decode and re-encode each segment so percent-encoding case/escapes share one cache key without
// turning an encoded slash into a path separator.
export function canonicalPathname(pathname: string): string {
  return pathname.split('/').map((segment) => encodeURIComponent(decodePathSegment(segment))).join('/');
}

// Values come from `read` (c.req.query), so two URLs share a key only when the handler sees the
// same input. A route that declares nothing keeps its full URL: never a wrong answer, just no merge.
export function canonicalCacheUrl(
  url: string,
  params: readonly string[] | undefined,
  read: (name: string) => string | undefined,
): string {
  if (!params) return url;
  const { origin, pathname } = new URL(url);
  const key = new URL(canonicalPathname(pathname), origin);
  for (const name of [...params].sort()) {
    const value = read(name);
    if (value !== undefined) key.searchParams.set(name, value);
  }
  return key.toString();
}

export function cacheKeyUrl(c: Context): string {
  return canonicalCacheUrl(c.req.url, declaredQueryParams(c), (name) => c.req.query(name));
}

// SNAPSHOT_VERSION (wrangler.toml) is in every cache key, so one bump empties the edge cache and the R2 store.
export function cacheVersion(c: Context): string {
  return (c.env as { SNAPSHOT_VERSION?: string } | undefined)?.SNAPSHOT_VERSION ?? '1';
}
