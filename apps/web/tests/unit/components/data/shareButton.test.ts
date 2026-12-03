import { describe, expect, test } from 'vitest';
import { sharePage, type ShareNavigator } from '@/components/data/shareButton';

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
