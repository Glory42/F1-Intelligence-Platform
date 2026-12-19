import { showRadioToast } from './radio';

const CLICKS_NEEDED = 7;
const MAX_GAP_MS = 1500;
const PIT_ANIM_MS = 2300;

export function initLogoPitStop(): void {
  if (window.pitStopBound) return;
  window.pitStopBound = true;
  let clicks = 0;
  let last = 0;
  // Capture phase: the 7th click must beat the link's navigation.
  document.addEventListener('click', (event) => {
    const target = event.target;
    const link = target instanceof Element ? target.closest<HTMLElement>('[data-site-logo-link]') : null;
    if (!link) return;
    const now = Date.now();
    clicks = now - last <= MAX_GAP_MS ? clicks + 1 : 1;
    last = now;
    if (clicks < CLICKS_NEEDED) return;
    clicks = 0;
    event.preventDefault();
    event.stopPropagation();
    if (link.classList.contains('is-pitting')) return;
    link.classList.add('is-pitting');
    showRadioToast('Box box! 2.3s stop — new record for the pit crew.', { sender: 'PIT CREW' });
    window.setTimeout(() => link.classList.remove('is-pitting'), PIT_ANIM_MS);
  }, true);
}

declare global {
  interface Window {
    pitStopBound?: boolean;
  }
}
