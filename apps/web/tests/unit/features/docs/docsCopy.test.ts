// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { initDocsCopy } from '@/features/docs/docsCopy';

let copies: string[];

beforeEach(() => {
  document.body.innerHTML = `
    <article class="doc-prose"><pre><code>SELECT 1</code></pre></article>
    <span data-docs-copy-status></span>`;
  copies = [];
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: async (text: string) => { copies.push(text); } },
  });
});

describe('docsCopy', () => {
  it('wraps a pre block once and copies its code with a confirmation', async () => {
    initDocsCopy();
    initDocsCopy();

    expect(document.querySelectorAll('.docs-pre-wrapper')).toHaveLength(1);
    const button = document.querySelector<HTMLButtonElement>('.docs-copy-button')!;
    expect(button).toBeTruthy();

    button.click();

    await vi.waitFor(() => expect(button.textContent).toBe('Copied'));
    expect(copies).toEqual(['SELECT 1']);
    expect(document.querySelector('[data-docs-copy-status]')?.textContent).toBe('Code copied');
  });
});
