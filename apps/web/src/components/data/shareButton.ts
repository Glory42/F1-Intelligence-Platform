import { SITE_NAME } from '@/lib/site';

export interface ShareIntent {
  title: string;
  url: string;
}

export interface ShareNavigator {
  share?: (data: ShareIntent) => Promise<void>;
  clipboard?: { writeText: (text: string) => Promise<void> };
}

export type ShareResult = 'native' | 'clipboard' | 'cancelled' | 'failed';

// The visitor closing the sheet is a no-op, not a reason to copy behind their back.
export async function sharePage(intent: ShareIntent, nav: ShareNavigator): Promise<ShareResult> {
  if (nav.share) {
    try {
      await nav.share(intent);
      return 'native';
    } catch (error) {
      if ((error as { name?: string }).name === 'AbortError') return 'cancelled';
    }
  }
  if (!nav.clipboard) return 'failed';
  try {
    await nav.clipboard.writeText(intent.url);
    return 'clipboard';
  } catch {
    return 'failed';
  }
}

const RESET_MS = 2000;
const LABEL = 'Share';
const COPIED = 'Copied';

declare global {
  interface Window {
    shareButtonsBound?: boolean;
  }
}

function flashCopied(button: HTMLButtonElement, label: HTMLElement, status: HTMLElement | null): void {
  button.dataset.state = 'copied';
  label.textContent = COPIED;
  if (status) status.textContent = 'Link copied to clipboard';
  window.setTimeout(() => {
    delete button.dataset.state;
    label.textContent = LABEL;
    if (status) status.textContent = '';
  }, RESET_MS);
}

// One delegated listener: the router swaps the button on every navigation, the document stays.
export function initShareButtons(): void {
  if (window.shareButtonsBound) return;
  window.shareButtonsBound = true;

  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const button = target.closest<HTMLButtonElement>('[data-share-url]');
    if (!button) return;
    const label = button.querySelector<HTMLElement>('[data-share-label]');
    const status = button.closest('[data-share]')?.querySelector<HTMLElement>('[data-share-status]') ?? null;
    const intent = {
      title: button.dataset.shareTitle ?? `${document.title} | ${SITE_NAME}`,
      url: button.dataset.shareUrl ?? location.href,
    };
    void sharePage(intent, navigator).then((result) => {
      if (!label) return;
      if (result === 'clipboard') flashCopied(button, label, status);
      else if (result === 'native' && status) status.textContent = 'Share sheet opened';
      else if (result === 'failed' && status) status.textContent = 'Could not copy the link';
    });
  });
}
