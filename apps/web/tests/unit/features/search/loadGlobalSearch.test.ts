// @vitest-environment jsdom
import { act, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createGlobalSearchLoader } from '@/features/search/loadGlobalSearch';

describe('global search loader', () => {
  let unbinds: Array<() => void> = [];

  beforeEach(() => {
    document.body.innerHTML = '<div id="global-search-root"></div>';
  });

  afterEach(() => {
    unbinds.forEach((unbind) => unbind());
    unbinds = [];
  });

  it('mounts the palette on the keyboard shortcut instead of on page load', async () => {
    const loader = createGlobalSearchLoader();
    unbinds.push(loader.bind());
    expect(document.getElementById('global-search-root')?.childElementCount).toBe(0);

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }));
    });

    await waitFor(() => expect(screen.getByPlaceholderText(/search drivers/i)).toBeInTheDocument());
    expect(loader.isMounted()).toBe(true);
  });

  it('opens from the sidebar trigger', async () => {
    const loader = createGlobalSearchLoader();
    unbinds.push(loader.bind());

    await act(async () => {
      window.dispatchEvent(new Event('open-global-search'));
    });

    await waitFor(() => expect(loader.isMounted()).toBe(true));
  });

  it('mounts one palette whatever triggers it and keeps it open', async () => {
    const loader = createGlobalSearchLoader();
    unbinds.push(loader.bind());

    await act(async () => {
      window.dispatchEvent(new Event('open-global-search'));
      await loader.open();
    });

    await waitFor(() => expect(screen.getByPlaceholderText(/search drivers/i)).toBeInTheDocument());
    expect(document.querySelectorAll('#global-search-root')).toHaveLength(1);
  });
});
