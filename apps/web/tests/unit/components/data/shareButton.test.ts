// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { initShareButtons, sharePage, type ShareNavigator } from '@/components/data/shareButton';

// One delegated listener per document: bind once, then swap the button markup per test.
beforeAll(() => {
  initShareButtons();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function renderShareButton() {
  document.body.innerHTML = `
    <span data-share>
      <button
        type="button"
        data-share-url="https://f1.gorkemkaryol.dev/races/1"
        data-share-title="Italian Grand Prix | F1 Intelligence Platform"
      >
        <span data-share-label>Share</span>
      </button>
      <span role="status" data-share-status></span>
    </span>`;
  return {
    button: document.querySelector('button')!,
    label: document.querySelector('[data-share-label]')!,
    status: document.querySelector('[data-share-status]')!,
  };
}

async function settle(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
}

const intent = { title: 'Italian Grand Prix | F1 Intelligence Platform', url: 'https://f1.gorkemkaryol.dev/races/1' };

function navigatorOf(overrides: Partial<ShareNavigator> = {}): ShareNavigator & { copied: string[] } {
  const copied: string[] = [];
  return {
    copied,
    clipboard: { writeText: async (text) => void copied.push(text) },
    ...overrides,
  };
}

describe('sharePage', () => {
  test('uses the native sheet when the browser has one', async () => {
    const nav = navigatorOf({ share: async () => undefined });

    await expect(sharePage(intent, nav)).resolves.toBe('native');
    expect(nav.copied).toEqual([]);
  });

  test('copies the canonical URL when there is no native sheet', async () => {
    const nav = navigatorOf();

    await expect(sharePage(intent, nav)).resolves.toBe('clipboard');
    expect(nav.copied).toEqual([intent.url]);
  });

  test('a dismissed sheet copies nothing', async () => {
    const nav = navigatorOf({
      share: async () => { throw Object.assign(new Error('dismissed'), { name: 'AbortError' }); },
    });

    await expect(sharePage(intent, nav)).resolves.toBe('cancelled');
    expect(nav.copied).toEqual([]);
  });

  test('a failed sheet falls back to copying', async () => {
    const nav = navigatorOf({ share: async () => { throw new Error('no handler'); } });

    await expect(sharePage(intent, nav)).resolves.toBe('clipboard');
    expect(nav.copied).toEqual([intent.url]);
  });

  test('reports a failure when neither path is available', async () => {
    await expect(sharePage(intent, {})).resolves.toBe('failed');
    await expect(sharePage(intent, { clipboard: { writeText: async () => { throw new Error('denied'); } } }))
      .resolves.toBe('failed');
  });
});

describe('initShareButtons', () => {
  test('copies the canonical URL, confirms, and restores the label', async () => {
    vi.useFakeTimers();
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    const { button, label, status } = renderShareButton();

    button.click();
    await settle();

    expect(writeText).toHaveBeenCalledWith('https://f1.gorkemkaryol.dev/races/1');
    expect(label.textContent).toBe('Copied');
    expect(status.textContent).toBe('Link copied to clipboard');

    vi.advanceTimersByTime(2000);
    expect(label.textContent).toBe('Share');
    expect(status.textContent).toBe('');
  });

  test('reports the native sheet without touching the clipboard', async () => {
    const share = vi.fn(async () => undefined);
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, 'share', { configurable: true, value: share });
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    const { button, label, status } = renderShareButton();

    button.click();
    await settle();

    expect(share).toHaveBeenCalledWith({
      title: 'Italian Grand Prix | F1 Intelligence Platform',
      url: 'https://f1.gorkemkaryol.dev/races/1',
    });
    expect(writeText).not.toHaveBeenCalled();
    expect(label.textContent).toBe('Share');
    expect(status.textContent).toBe('Share sheet opened');
  });

  test('stays quiet when the visitor dismisses the native sheet', async () => {
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async () => { throw Object.assign(new Error('dismissed'), { name: 'AbortError' }); },
    });
    const { button, label, status } = renderShareButton();

    button.click();
    await settle();

    expect(writeText).not.toHaveBeenCalled();
    expect(label.textContent).toBe('Share');
    expect(status.textContent).toBe('');
  });

  test('announces a failed copy', async () => {
    Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async () => { throw new Error('denied'); } },
    });
    const { button, status } = renderShareButton();

    button.click();
    await settle();

    expect(status.textContent).toBe('Could not copy the link');
  });
});
