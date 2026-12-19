const WINDOW_MS = 3000;
const CLICKS_NEEDED = 3;
const SHOW_MS = 4200;

export function vscTriggered(times: number[], now: number): boolean {
  const recent = [...times, now].filter((stamp) => now - stamp < WINDOW_MS);
  return recent.length >= CLICKS_NEEDED;
}

export function showVscBanner(): void {
  if (typeof document === 'undefined') return;
  let banner = document.querySelector<HTMLElement>('[data-vsc-banner]');
  if (!banner) {
    banner = document.createElement('div');
    banner.className = 'egg-vsc';
    banner.dataset.vscBanner = '';
    banner.setAttribute('role', 'status');
    banner.textContent = 'Virtual Safety Car deployed — sector 2';
    document.body.append(banner);
  }
  banner.classList.add('is-visible');
  window.setTimeout(() => banner?.classList.remove('is-visible'), SHOW_MS);
}

export function initVscSecret(): void {
  if (window.vscSecretBound) return;
  window.vscSecretBound = true;
  let stamps: number[] = [];
  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element) || !target.closest('[data-theme-toggle]')) return;
    const now = Date.now();
    stamps = [...stamps, now].filter((stamp) => now - stamp < WINDOW_MS);
    if (stamps.length < CLICKS_NEEDED) return;
    stamps = [];
    showVscBanner();
  });
}

declare global {
  interface Window {
    vscSecretBound?: boolean;
  }
}
