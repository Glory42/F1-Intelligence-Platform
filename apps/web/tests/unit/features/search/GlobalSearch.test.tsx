// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { GlobalSearch } from '@/features/search/components/GlobalSearch';
import { server } from '../../../support/msw/server';
import { http, HttpResponse } from 'msw';

// jsdom's storage is unavailable in this setup (Node's experimental localStorage shadows it),
// so give the palette a small in-memory one; the browser path is covered by the e2e spec.
function stubLocalStorage() {
  const items = new Map<string, string>();
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
      removeItem: (key: string) => void items.delete(key),
      clear: () => items.clear(),
    },
  });
}

beforeEach(() => {
  stubLocalStorage();
});

describe('GlobalSearch', () => {
  it('renders nothing until opened, then shows fetched results', async () => {
    render(<GlobalSearch />);

    expect(screen.queryByPlaceholderText(/search drivers/i)).not.toBeInTheDocument();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }));

    await waitFor(() => expect(screen.getByPlaceholderText(/search drivers/i)).toBeInTheDocument());
    await waitFor(() => expect(screen.getByText('Max Verstappen')).toBeInTheDocument());
    expect(screen.getByText('Ferrari')).toBeInTheDocument();
    expect(screen.getByText('Autodromo Nazionale Monza')).toBeInTheDocument();
  });

  it('renders straight into the open state for the lazy loader', async () => {
    render(<GlobalSearch initiallyOpen />);

    expect(screen.getByPlaceholderText(/search drivers/i)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('Max Verstappen')).toBeInTheDocument());
  });
});

describe('GlobalSearch extensions', () => {
  it('finds a race by name and year once the visitor types', async () => {
    render(<GlobalSearch initiallyOpen />);
    await waitFor(() => expect(screen.getByText('Max Verstappen')).toBeInTheDocument());

    fireEvent.change(screen.getByPlaceholderText(/search drivers/i), { target: { value: 'italian 2025' } });

    await waitFor(() => expect(screen.getByText('Italian Grand Prix')).toBeInTheDocument());
    expect(screen.getByText('R16 · Autodromo Nazionale Monza · VER')).toBeInTheDocument();
  });

  it('finds a docs page', async () => {
    render(<GlobalSearch initiallyOpen />);
    await waitFor(() => expect(screen.getByText('Max Verstappen')).toBeInTheDocument());

    fireEvent.change(screen.getByPlaceholderText(/search drivers/i), { target: { value: 'frontend' } });

    await waitFor(() => expect(screen.getByText('Frontend')).toBeInTheDocument());
  });

  it('offers Retry instead of "No results" when the index is down', async () => {
    server.use(http.get('http://localhost:8787/api/search', () =>
      HttpResponse.json({ data: null, error: { code: 'DOWN', message: 'down' } }, { status: 500 })));

    render(<GlobalSearch initiallyOpen />);

    await waitFor(() => expect(screen.getByText('Search is unavailable right now.')).toBeInTheDocument());
    expect(screen.queryByText('No results found.')).not.toBeInTheDocument();

    server.resetHandlers();
    fireEvent.click(screen.getByText('Retry'));

    await waitFor(() => expect(screen.getByText('Max Verstappen')).toBeInTheDocument());
  });
});

describe('GlobalSearch filters and recents', () => {
  it('narrows the groups with the filter pills', async () => {
    render(<GlobalSearch initiallyOpen />);
    await waitFor(() => expect(screen.getByText('Max Verstappen')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: 'teams' }));
    expect(screen.getByText('Ferrari')).toBeInTheDocument();
    expect(screen.queryByText('Autodromo Nazionale Monza')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'circuits' }));
    expect(screen.getByText('Autodromo Nazionale Monza')).toBeInTheDocument();
  });

  it('shows the history views and docs under the pages filter', async () => {
    render(<GlobalSearch initiallyOpen />);
    await waitFor(() => expect(screen.getByText('Max Verstappen')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: 'pages' }));

    expect(screen.getByText('History records')).toBeInTheDocument();
    expect(screen.getByText('History milestones')).toBeInTheDocument();
    expect(screen.getByText('Frontend')).toBeInTheDocument();
  });

  it('offers the last selections as Recent before anything is typed', async () => {
    window.localStorage.setItem('f1-recent-searches', JSON.stringify([
      { href: '/races/1', label: 'Italian Grand Prix', detail: '2025 · Round 16' },
    ]));

    render(<GlobalSearch initiallyOpen />);

    await waitFor(() => expect(screen.getByText('Recent')).toBeInTheDocument());
    expect(screen.getByText('Italian Grand Prix')).toBeInTheDocument();
    expect(screen.getByText('2025 · Round 16')).toBeInTheDocument();
  });
});
