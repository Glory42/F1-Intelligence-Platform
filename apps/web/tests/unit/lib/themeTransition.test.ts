// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { runThemeTransition } from '@/lib/themeTransition';

describe('theme transition', () => {
  afterEach(() => {
    document.documentElement.className = '';
    document.body.innerHTML = '';
  });

  it('applies immediately without the View Transition API', () => {
    const apply = vi.fn();
    const button = document.createElement('button');
    document.body.append(button);

    runThemeTransition(button, apply);

    expect(apply).toHaveBeenCalledOnce();
    expect(document.documentElement.classList.contains('theme-vt')).toBe(false);
  });
});
