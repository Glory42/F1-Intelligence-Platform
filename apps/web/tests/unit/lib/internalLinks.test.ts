import { describe, expect, test } from 'vitest';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';

const ROOT = join(__dirname, '../../../..', '..');
const PAGES = join(ROOT, 'apps/web/src/pages');
const SRC = join(ROOT, 'apps/web/src');
const PUBLIC = join(ROOT, 'apps/web/public');

function filesUnder(dir: string, extensions: RegExp): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return filesUnder(path, extensions);
    return extensions.test(entry) ? [path] : [];
  });
}

// File-based route -> regex: [id] is one segment, [...rest] is any tail.
function routePattern(file: string): string {
  const path = relative(PAGES, file).replace(/\.(astro|ts)$/, '').replace(/(^|\/)index$/, '');
  return `/${path}`.replace(/\/+/g, '/');
}

function routeRegex(pattern: string): RegExp {
  const body = pattern
    .split('/')
    .map((segment) => {
      if (segment.startsWith('[...')) return '.*';
      if (segment.startsWith('[')) return '[^/]+';
      return segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    })
    .join('/');
  return new RegExp(`^${body}/?$`);
}

const ROUTES = filesUnder(PAGES, /\.(astro|ts)$/).map(routePattern).map((pattern) => ({ pattern, regex: routeRegex(pattern) }));

function internalLinks(file: string): string[] {
  const source = readFileSync(file, 'utf8');
  const links: string[] = [];
  for (const match of source.matchAll(/href=(?:"([^"]*)"|'([^']*)'|\{`([^`$]*)`\})/g)) {
    const value = match[1] ?? match[2] ?? match[3] ?? '';
    if (value.startsWith('/')) links.push(value);
  }
  return links;
}

function resolves(link: string): boolean {
  const path = link.split(/[?#]/)[0];
  if (path === '') return true;
  if (ROUTES.some((route) => route.regex.test(path))) return true;
  return existsSync(join(PUBLIC, path));
}

describe('internal links', () => {
  test('every static href resolves to a page route or public asset', () => {
    const broken: string[] = [];
    for (const file of filesUnder(SRC, /\.(astro|ts|tsx)$/)) {
      for (const link of internalLinks(file)) {
        if (!resolves(link)) broken.push(`${relative(ROOT, file)} -> ${link}`);
      }
    }
    expect(broken).toEqual([]);
  });

  test('the route matcher understands dynamic pages', () => {
    expect(resolves('/races/1')).toBe(true);
    expect(resolves('/races/1/race-story')).toBe(true);
    expect(resolves('/drivers/10')).toBe(true);
    expect(resolves('/docs/frontend')).toBe(true);
    expect(resolves('/races/1/not-a-page')).toBe(false);
  });
});

describe('repo docs', () => {
  test('each relative markdown link points at an existing file', () => {
    const broken: string[] = [];
    for (const file of filesUnder(join(ROOT, 'docs'), /\.md$/)) {
      const source = readFileSync(file, 'utf8');
      for (const match of source.matchAll(/\]\((?!https?:|mailto:|#)([^)\s]+)\)/g)) {
        const target = match[1].split('#')[0];
        if (!target) continue;
        if (!existsSync(join(dirname(file), target))) broken.push(`${basename(file)} -> ${target}`);
      }
    }
    expect(broken).toEqual([]);
  });
});
