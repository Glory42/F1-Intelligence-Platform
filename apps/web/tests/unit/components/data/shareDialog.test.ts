// @vitest-environment jsdom
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { openShareDialog, shareLinks } from '@/components/data/shareDialog';

const intent = {
  title: 'Italian Grand Prix | F1 Intelligence Platform',
  url: 'https://f1.gorkemkaryol.dev/races/1',
};

function renderDialog(): HTMLDialogElement {
  document.body.innerHTML = `
    <dialog id="share-dialog">
      <p data-share-dialog-title></p>
      <input data-share-dialog-url>
      <a data-share-link="whatsapp"></a>
      <a data-share-link="x"></a>
      <a data-share-link="email"></a>
      <button data-share-copy></button>
      <p data-share-feedback></p>
    </dialog>`;
  const dialog = document.querySelector<HTMLDialogElement>('dialog')!;
  dialog.showModal = vi.fn(() => {
    Object.defineProperty(dialog, 'open', { configurable: true, value: true });
  });
  return dialog;
}

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('shareLinks', () => {
  test('builds WhatsApp, X and email intents with the title and URL', () => {
    const links = shareLinks(intent);

    expect(links.whatsapp).toContain(encodeURIComponent(`${intent.title} ${intent.url}`));
    expect(links.x).toContain(encodeURIComponent(intent.url));
    expect(links.email).toContain(encodeURIComponent(intent.title));
  });
});

describe('openShareDialog', () => {
  test('fills the dialog, wires its social links and opens it', () => {
    const dialog = renderDialog();

    openShareDialog(intent);

    expect(dialog.querySelector('[data-share-dialog-title]')?.textContent).toBe(intent.title);
    expect(dialog.querySelector<HTMLInputElement>('[data-share-dialog-url]')?.value).toBe(intent.url);
    expect(dialog.querySelector<HTMLAnchorElement>('[data-share-link="whatsapp"]')?.href).toContain('wa.me');
    expect(dialog.querySelector<HTMLAnchorElement>('[data-share-link="x"]')?.href).toContain('twitter.com');
    expect(dialog.querySelector<HTMLAnchorElement>('[data-share-link="email"]')?.href).toContain('mailto:');
    expect(dialog.showModal).toHaveBeenCalledOnce();
  });
});
