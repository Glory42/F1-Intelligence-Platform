export interface DocsEntry {
  slug: string;
  docTitle: string;
  heading: string;
  anchor: string;
  depth: number;
}

const MAX_RESULTS = 10;

let indexPromise: Promise<DocsEntry[]> | null = null;

function loadIndex(): Promise<DocsEntry[]> {
  indexPromise ??= fetch('/docs-index.json')
    .then((response) => (response.ok ? response.json() : []))
    .catch(() => []);
  return indexPromise;
}

function matches(entry: DocsEntry, query: string): boolean {
  const haystack = `${entry.heading} ${entry.docTitle}`.toLowerCase();
  return query.split(/\s+/).every((term) => haystack.includes(term));
}

function hrefFor(entry: DocsEntry): string {
  return `/docs/${entry.slug}${entry.anchor ? `#${entry.anchor}` : ''}`;
}

function renderResults(list: HTMLElement, entries: DocsEntry[], status: HTMLElement | null): void {
  list.replaceChildren();
  for (const entry of entries) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = hrefFor(entry);
    link.className = 'flex items-baseline justify-between gap-3 px-3 py-2 hover:bg-white/[0.04] transition-colors';
    const label = document.createElement('span');
    label.className = 'text-[12px] truncate';
    label.textContent = entry.heading;
    const doc = document.createElement('span');
    doc.className = 'font-mono text-[8px] uppercase tracking-widest text-muted-foreground shrink-0';
    doc.textContent = entry.docTitle;
    link.append(label, doc);
    item.append(link);
    list.append(item);
  }
  list.classList.toggle('hidden', entries.length === 0);
  if (status) status.textContent = entries.length === 0 ? 'No matching docs' : `${entries.length} matching docs`;
}

export function bindDocsSearch(root: HTMLElement): void {
  if (root.dataset.bound === 'true') return;
  root.dataset.bound = 'true';
  const input = root.querySelector<HTMLInputElement>('[data-docs-search-input]');
  const list = root.querySelector<HTMLElement>('[data-docs-search-results]');
  const status = root.querySelector<HTMLElement>('[data-docs-search-status]');
  if (!input || !list) return;

  let entries: DocsEntry[] = [];

  const search = async () => {
    const query = input.value.trim().toLowerCase();
    if (query.length < 2) {
      renderResults(list, [], status);
      return;
    }
    entries = await loadIndex();
    renderResults(list, entries.filter((entry) => matches(entry, query)).slice(0, MAX_RESULTS), status);
  };

  input.addEventListener('input', () => { void search(); });
  input.addEventListener('focus', () => { void search(); });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      renderResults(list, [], status);
      input.blur();
    } else if (event.key === 'Enter') {
      const first = list.querySelector<HTMLAnchorElement>('a');
      if (first) window.location.assign(first.href);
    }
  });
  document.addEventListener('mousedown', (event) => {
    if (!root.contains(event.target as Node)) renderResults(list, [], status);
  });
}

export function initDocsSearch(): void {
  document.querySelectorAll<HTMLElement>('[data-docs-search]').forEach(bindDocsSearch);
}

document.addEventListener('astro:page-load', initDocsSearch);
