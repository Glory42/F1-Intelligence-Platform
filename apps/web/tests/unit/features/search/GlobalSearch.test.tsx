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

  it('shows an easter egg card for a magic query', async () => {
    render(<GlobalSearch initiallyOpen />);
    await waitFor(() => expect(screen.getByText('Max Verstappen')).toBeInTheDocument());

    const input = screen.getByPlaceholderText(/search drivers/i);
    fireEvent.change(input, { target: { value: 'is that glock' } });

    expect(screen.getByText('Is that Glock?!')).toBeInTheDocument();
    expect(screen.getByText(/Yes\. Yes it is\./)).toBeInTheDocument();

    fireEvent.change(input, { target: { value: 'italian 2025' } });
    expect(screen.queryByText('Is that Glock?!')).not.toBeInTheDocument();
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

describe('GlobalSearch dialog semantics', () => {
  it('renders a modal dialog named Global search', async () => {
    render(<GlobalSearch initiallyOpen />);

    const dialog = screen.getByRole('dialog', { name: 'Global search' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    await waitFor(() => expect(screen.getByText('Max Verstappen')).toBeInTheDocument());
  });

  it('makes the page behind inert while open', async () => {
    const outside = document.createElement('button');
    outside.textContent = 'Outside';
    document.body.append(outside);

    try {
      render(<GlobalSearch />);
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }));

      await waitFor(() => expect(screen.getByRole('dialog')).toBeInTheDocument());
      expect(outside).toHaveAttribute('inert');
    } finally {
      outside.remove();
    }
  });

  it('wraps Tab inside the palette', async () => {
    render(<GlobalSearch initiallyOpen />);
    await waitFor(() => expect(screen.getByText('Max Verstappen')).toBeInTheDocument());

    const input = screen.getByPlaceholderText(/search drivers/i);
    const last = screen.getByRole('button', { name: 'pages' });
    last.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(input).toHaveFocus();

    input.focus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(last).toHaveFocus();
  });

  it('returns focus to the trigger when the lazy loader mounts it open', async () => {
    const trigger = document.createElement('button');
    trigger.textContent = 'Open search';
    document.body.append(trigger);
    trigger.focus();

    try {
      render(<GlobalSearch initiallyOpen />);
      await screen.findByRole('dialog');

      fireEvent.keyDown(document, { key: 'Escape' });

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      await waitFor(() => expect(trigger).toHaveFocus());
    } finally {
      trigger.remove();
    }
  });

  it('closes on Escape and returns focus to the trigger', async () => {
    const trigger = document.createElement('button');
    trigger.textContent = 'Open search';
    document.body.append(trigger);
    trigger.focus();

    try {
      render(<GlobalSearch />);
      trigger.click();
      window.dispatchEvent(new Event('open-global-search'));

      const dialog = await screen.findByRole('dialog');
      expect(dialog).toBeInTheDocument();
      expect(trigger).toHaveAttribute('inert');

      fireEvent.keyDown(document, { key: 'Escape' });

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(trigger).not.toHaveAttribute('inert');
      await waitFor(() => expect(trigger).toHaveFocus());
    } finally {
      trigger.remove();
    }
  });
});
