import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const PAGES = new URL('../../../src/pages/', import.meta.url);

function pageFiles(dir: URL): URL[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const child = new URL(`${entry.name}${entry.isDirectory() ? '/' : ''}`, dir);
    return entry.isDirectory()
      ? pageFiles(child)
      : entry.name.endsWith('.astro') ? [child] : [];
  });
}

describe('prerender policy', () => {
  // Data pages read ?tab= and their data moves on race weekends: a static asset ignores the query
  // and a build-time copy would freeze until the next deploy. Only the docs and the offline
  // fallback (which the service worker caches at install) ship as HTML.
  it('prerenders the docs and the offline fallback only', () => {
    const prerendered = pageFiles(PAGES)
      .filter((file) => readFileSync(file, 'utf8').includes('export const prerender = true'))
      .map((file) => file.pathname.slice(PAGES.pathname.length))
      .sort();

    expect(prerendered).toEqual(['docs/[slug].astro', 'docs/index.astro', 'offline.astro']);
  });
});
