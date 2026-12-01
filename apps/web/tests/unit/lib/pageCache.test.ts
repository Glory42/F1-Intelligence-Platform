import { beforeEach, describe, expect, it } from 'vitest';
import { pageCacheKey, servePageCached, type PageCache } from '@/lib/pageCache';

class FakePageCache implements PageCache {
  readonly entries = new Map<string, Response>();

  async match(request: Request): Promise<Response | undefined> {
    return this.entries.get(request.url)?.clone();
  }

  async put(request: Request, response: Response): Promise<void> {
    this.entries.set(request.url, response.clone());
  }
}

describe('page cache', () => {
  let cache: FakePageCache;
  let renders: number;
  let pending: Promise<unknown>[];

  const page = (headers: Record<string, string> = {}, status = 200) => async () => {
    renders += 1;
    return new Response(`render ${renders}`, { status, headers: { 'Content-Type': 'text/html', ...headers } });
  };
  const runInBackground = (work: Promise<unknown>) => {
    pending.push(work);
  };
  const visit = async (render = page(), init: RequestInit = {}, path = '/drivers', degraded = () => false) => {
    const res = await servePageCached(new Request(`https://f1.example${path}`, init), render, cache, {
      runInBackground,
      degraded,
    });
    await Promise.all(pending);
    return res;
  };

  beforeEach(() => {
    cache = new FakePageCache();
    renders = 0;
    pending = [];
  });

  it('serves a repeat visit from the edge instead of rendering again', async () => {
    await visit();
    const res = await visit();

    expect(await res.text()).toBe('render 1');
    expect(renders).toBe(1);
  });

  it('keeps the cache instructions off the copy sent to the browser', async () => {
    const first = await visit();
    const repeat = await visit();

    expect(first.headers.get('Cache-Control')).toBeNull();
    expect(repeat.headers.get('Cache-Control')).toBeNull();
  });

  it('serves one copy whatever sidebar state the visitor has saved', async () => {
    await visit(page(), { headers: { Cookie: 'sidebar=collapsed' } });
    const res = await visit(page(), { headers: { Cookie: 'theme=dark; sidebar=expanded' } });

    expect(await res.text()).toBe('render 1');
  });

  it('keeps a not-found page: it is the same on every render', async () => {
    await visit(page({}, 404));
    const res = await visit(page({}, 404));

    expect(res.status).toBe(404);
    expect(renders).toBe(1);
  });

  it('never keeps a render that showed a fallback for an API outage', async () => {
    const first = await visit(page(), {}, '/drivers', () => true);
    await visit();

    expect(await first.text()).toBe('render 1');
    expect(renders).toBe(2);
  });

  it('answers while the page is still streaming and fills the edge copy behind it', async () => {
    let body!: ReadableStreamDefaultController<Uint8Array>;
    const stream = new ReadableStream<Uint8Array>({ start: (controller) => { body = controller; } });
    const streamed = async () => new Response(stream, { headers: { 'Content-Type': 'text/html' } });

    const res = await Promise.race([
      servePageCached(new Request('https://f1.example/drivers'), streamed, cache, { runInBackground }),
      new Promise<'buffered'>((resolve) => setTimeout(() => resolve('buffered'), 200)),
    ]);

    expect(res).not.toBe('buffered');
    expect(cache.entries.size).toBe(0);

    body.enqueue(new TextEncoder().encode('render 1'));
    body.close();
    await Promise.all(pending);

    expect(cache.entries.size).toBe(1);
  });

  it('never keeps a render whose body degraded while streaming', async () => {
    let down = false;
    let body!: ReadableStreamDefaultController<Uint8Array>;
    const stream = new ReadableStream<Uint8Array>({ start: (controller) => { body = controller; } });
    const res = await servePageCached(
      new Request('https://f1.example/drivers'),
      async () => new Response(stream, { headers: { 'Content-Type': 'text/html' } }),
      cache,
      { runInBackground, degraded: () => down },
    );
    expect(res).toBeInstanceOf(Response);

    body.enqueue(new TextEncoder().encode('fallback'));
    down = true;
    body.close();
    await Promise.all(pending);

    expect(cache.entries.size).toBe(0);
  });

  it('starts a fresh set of copies with every build', () => {
    const url = new URL('https://f1.example/drivers');

    expect(pageCacheKey(url, 'build-a').url).not.toBe(pageCacheKey(url, 'build-b').url);
  });

  it('keys each tab and season variant as its own page', () => {
    const tab = pageCacheKey(new URL('https://f1.example/drivers?tab=racecraft')).url;
    const season = pageCacheKey(new URL('https://f1.example/drivers?year=2024')).url;

    expect(tab).not.toBe(season);
  });

  it('keys the same tab and season in either param order as one page', () => {
    const one = pageCacheKey(new URL('https://f1.example/drivers?year=2024&tab=racecraft')).url;
    const other = pageCacheKey(new URL('https://f1.example/drivers?tab=racecraft&year=2024')).url;

    expect(one).toBe(other);
  });

  it.each([
    ['a server error page', page({}, 503)],
    ['a page that sets a cookie', page({ 'Set-Cookie': 'a=b' })],
    ['a page with its own cache rules', page({ 'Cache-Control': 'private' })],
    ['a JSON response', page({ 'Content-Type': 'application/json' })],
  ])('never stores %s', async (_label, render) => {
    await visit(render);
    await visit(render);

    expect(renders).toBe(2);
  });

  it.each([
    ['the dynamic sitemap', 'application/xml; charset=utf-8'],
    ['the race calendar', 'text/calendar; charset=utf-8'],
  ])('stores %s like a page', async (_label, type) => {
    await visit(page({ 'Content-Type': type }));
    await visit(page({ 'Content-Type': type }));

    expect(renders).toBe(1);
  });

  it('stores the edge copy with the hold for the moment it was rendered', async () => {
    const tuesday = new Date('2026-06-16T22:00:00Z');
    await servePageCached(new Request('https://f1.example/drivers'), page(), cache, { runInBackground, now: tuesday });
    await Promise.all(pending);

    const [stored] = cache.entries.values();

    expect(stored.headers.get('Cache-Control')).toBe('public, max-age=7200');
  });

  it('always renders when no edge cache is available (astro dev, *.pages.dev)', async () => {
    const res = await servePageCached(new Request('https://f1.example/'), page(), undefined, { runInBackground });

    expect(await res.text()).toBe('render 1');
  });
});
