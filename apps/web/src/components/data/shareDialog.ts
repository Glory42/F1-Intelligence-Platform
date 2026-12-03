import { openDialog } from '@/components/ui/dialog';

export interface ShareIntent {
  title: string;
  url: string;
}

export interface ShareLinks {
  whatsapp: string;
  x: string;
  email: string;
}

export function shareLinks({ title, url }: ShareIntent): ShareLinks {
  const text = `${title} ${url}`;
  return {
    whatsapp: `https://wa.me/?text=${encodeURIComponent(text)}`,
    x: `https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`,
    email: `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(url)}`,
  };
}

const FEEDBACK_MS = 2500;

function setFeedback(dialog: HTMLDialogElement, message: string): void {
  const feedback = dialog.querySelector<HTMLElement>('[data-share-feedback]');
  if (!feedback) return;
  feedback.textContent = message;
  window.setTimeout(() => {
    if (feedback.textContent === message) feedback.textContent = '';
  }, FEEDBACK_MS);
}

async function copyUrl(dialog: HTMLDialogElement, url: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(url);
    setFeedback(dialog, 'Link copied to clipboard');
  } catch {
    setFeedback(dialog, 'Could not copy the link');
  }
}

export function openShareDialog(intent: ShareIntent): void {
  const dialog = document.getElementById('share-dialog');
  if (!(dialog instanceof HTMLDialogElement)) return;

  const title = dialog.querySelector<HTMLElement>('[data-share-dialog-title]');
  const input = dialog.querySelector<HTMLInputElement>('[data-share-dialog-url]');
  const links = shareLinks(intent);
  if (title) title.textContent = intent.title;
  if (input) input.value = intent.url;
  const whatsapp = dialog.querySelector<HTMLAnchorElement>('[data-share-link="whatsapp"]');
  const x = dialog.querySelector<HTMLAnchorElement>('[data-share-link="x"]');
  const email = dialog.querySelector<HTMLAnchorElement>('[data-share-link="email"]');
  if (whatsapp) whatsapp.href = links.whatsapp;
  if (x) x.href = links.x;
  if (email) email.href = links.email;
  setFeedback(dialog, '');

  openDialog('share-dialog');
  dialog.querySelector<HTMLButtonElement>('[data-share-copy]')?.focus();
}

declare global {
  interface Window {
    shareDialogBound?: boolean;
  }
}

export function initShareDialog(): void {
  if (window.shareDialogBound) return;
  window.shareDialogBound = true;

  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const shareButton = target.closest<HTMLElement>('[data-share-url]');
    if (shareButton) {
      openShareDialog({
        title: shareButton.dataset.shareTitle ?? document.title,
        url: shareButton.dataset.shareUrl ?? window.location.href,
      });
      return;
    }

    const copyButton = target.closest<HTMLElement>('[data-share-copy]');
    if (copyButton) {
      const dialog = copyButton.closest('dialog');
      const url = dialog?.querySelector<HTMLInputElement>('[data-share-dialog-url]')?.value;
      if (dialog instanceof HTMLDialogElement && url) void copyUrl(dialog, url);
      return;
    }

    const social = target.closest<HTMLElement>('[data-share-link]');
    if (social) {
      const dialog = social.closest('dialog');
      window.setTimeout(() => dialog?.close(), 0);
    }
  });
}
