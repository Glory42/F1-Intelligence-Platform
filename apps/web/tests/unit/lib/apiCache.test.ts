import { beforeEach, describe, expect, it } from 'vitest';
import { fetchApiCached } from '@/lib/apiCache';
import type { RunInBackground } from '@/lib/backgroundWork';
import type { PageCache } from '@/lib/pageCache';

class FakeCache implements PageCache {
  readonly entries = new Map<string, Response>();

  async match(request: Request): Promise<Response | undefined> {
    return this.entries.get(request.url)?.clone();
  }

  async put(request: Request, response: Response): Promise<void> {
    this.entries.set(request.url, response.clone());
  }
}

const URL_SEASONS = 'https://f1-api.example/api/seasons';
const TUESDAY = new Date('2026-11-17T12:00:00Z');
const SATURDAY = new Date('2026-11-21T12:00:00Z');

describe('API response cache', () => {
  let cache: FakeCache;
  let loads: number;
  let pending: Promise<unknown>[];

  const background: RunInBackground = (work) => { pending.push(work); };
  const settle = () => Promise.all(pending);
  const fetchCached = (cacheControl?: string, status?: number, date = TUESDAY, target: PageCache = cache) =>
    fetchApiCached(URL_SEASONS, target, api(cacheControl, status), date, background);

  const api = (cacheControl = 'public, max-age=86400, immutable', status = 200) => async () => {
    loads += 1;
    return new Response(JSON.stringify({ data: loads, error: null }), {
      status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': cacheControl },
    });
  };

  beforeEach(() => {
    cache = new FakeCache();
    loads = 0;
    pending = [];
  });

  it('answers a repeat read without calling the API Worker again', async () => {
    await fetchCached();
    await settle();
    const repeat = await fetchCached();

    expect(loads).toBe(1);
    expect(await repeat.json()).toEqual({ data: 1, error: null });
  });

  it('hands the caller the same body it stored', async () => {
    const first = await fetchCached();

    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({ data: 1, error: null });
  });

  it('answers without waiting for a slow cache write', async () => {
    const slow: PageCache = {
      match: () => Promise.resolve(undefined),
      put: () => new Promise(() => undefined),
    };

    const res = await Promise.race([
      fetchCached(undefined, undefined, TUESDAY, slow),
      new Promise<'waited'>((resolve) => setTimeout(() => resolve('waited'), 200)),
    ]);

    expect(res).not.toBe('waited');
  });

  const storedFor = () => [...cache.entries.values()][0]?.headers.get('Cache-Control');

  it('holds an answer as long as a page between write windows, whatever its max-age', async () => {
    await fetchCached('public, max-age=600');
    await settle();

    expect(storedFor()).toBe('public, max-age=43200');
  });

  it('holds an answer no longer than a page inside a write window', async () => {
    await fetchCached(undefined, undefined, SATURDAY);
    await settle();

    expect(storedFor()).toBe('public, max-age=1800');
  });

  it("keeps the API's shorter max-age inside a write window", async () => {
    await fetchCached('public, max-age=300', undefined, SATURDAY);
    await settle();

    expect(storedFor()).toBe('public, max-age=300');
  });

  it.each([
    ['an error', 'public, max-age=600', 504],
    ['a not-found', 'public, max-age=600', 404],
    ['an uncacheable answer', 'no-store', 200],
    ['an answer without a max-age', 'public', 200],
  ])('never stores %s', async (_name, cacheControl, status) => {
    await fetchCached(cacheControl, status);
    await fetchCached(cacheControl, status);
    await settle();

    expect(cache.entries.size).toBe(0);
    expect(loads).toBe(2);
  });

  it('calls the API directly when there is no edge cache', async () => {
    await fetchApiCached(URL_SEASONS, undefined, api(), TUESDAY, background);
    await fetchApiCached(URL_SEASONS, undefined, api(), TUESDAY, background);

    expect(loads).toBe(2);
  });

  it('still answers when the cache itself fails', async () => {
    const broken: PageCache = {
      match: () => Promise.reject(new Error('cache down')),
      put: () => Promise.reject(new Error('cache down')),
    };

    const res = await fetchCached(undefined, undefined, TUESDAY, broken);

    expect(await res.json()).toEqual({ data: 1, error: null });
  });
});
