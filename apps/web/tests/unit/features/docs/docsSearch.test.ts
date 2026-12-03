// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initDocsSearch } from '@/features/docs/docsSearch';

const ENTRIES = [
  { slug: 'data-pipeline', docTitle: 'Data Pipeline', heading: 'Idempotency', anchor: 'idempotency', depth: 2 },
  { slug: 'frontend', docTitle: 'Frontend', heading: 'Data fetching', anchor: 'data-fetching', depth: 2 },
];

function renderSearch() {
  document.body.innerHTML = `
    <div data-docs-search>
      <input data-docs-search-input />
      <ul data-docs-search-results></ul>
      <p data-docs-search-status></p>
    </div>`;
  initDocsSearch();
  return {
    input: document.querySelector<HTMLInputElement>('[data-docs-search-input]')!,
    list: document.querySelector<HTMLElement>('[data-docs-search-results]')!,
    status: document.querySelector<HTMLElement>('[data-docs-search-status]')!,
  };
}

function type(input: HTMLInputElement, value: string) {
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(ENTRIES), { status: 200 })));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('docsSearch', () => {
  it('filters headings and links to their anchor', async () => {
    const { input, list, status } = renderSearch();

    type(input, 'idem');

    await vi.waitFor(() => expect(list.querySelectorAll('a')).toHaveLength(1));
    expect(list.querySelector('a')?.getAttribute('href')).toBe('/docs/data-pipeline#idempotency');
    expect(status.textContent).toBe('1 matching docs');
  });

  it('matches every query term against the heading and doc title', async () => {
    const { input, list } = renderSearch();

    type(input, 'frontend data');

    await vi.waitFor(() => expect(list.querySelectorAll('a')).toHaveLength(1));
    expect(list.querySelector('a')?.getAttribute('href')).toBe('/docs/frontend#data-fetching');
  });

  it('shows nothing for a one-character query', async () => {
    const { input, list } = renderSearch();

    type(input, 'i');

    expect(list.classList.contains('hidden')).toBe(true);
    expect(list.querySelectorAll('a')).toHaveLength(0);
  });

  it('closes on Escape and on an outside click', async () => {
    const { input, list } = renderSearch();
    type(input, 'idem');
    await vi.waitFor(() => expect(list.querySelectorAll('a')).toHaveLength(1));

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(list.classList.contains('hidden')).toBe(true);

    type(input, 'idem');
    await vi.waitFor(() => expect(list.querySelectorAll('a')).toHaveLength(1));
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    expect(list.classList.contains('hidden')).toBe(true);
  });
});
