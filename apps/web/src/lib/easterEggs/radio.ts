const TOAST_MS = 4500;
let hideTimer: number | undefined;

export interface RadioToastOptions {
  sender?: string;
  durationMs?: number;
}

export function showRadioToast(message: string, options: RadioToastOptions = {}): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  let toast = document.querySelector<HTMLElement>('[data-radio-toast]');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'egg-radio';
    toast.dataset.radioToast = '';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    document.body.append(toast);
  }
  const sender = document.createElement('span');
  sender.className = 'egg-radio-sender';
  sender.textContent = options.sender ?? 'PIT WALL';
  const text = document.createElement('span');
  text.className = 'egg-radio-text';
  text.textContent = message;
  toast.replaceChildren(sender, text);
  toast.classList.add('is-visible');
  window.clearTimeout(hideTimer);
  hideTimer = window.setTimeout(() => toast?.classList.remove('is-visible'), options.durationMs ?? TOAST_MS);
  return toast;
}
