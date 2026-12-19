const FOOTER_HOLD_MS = 2600;
const LAP_HOLD_MS = 1600;

// Touch has no hover: a tap opens the footer timing tower and flashes the PURPLE flag.
export function initTapReveals(): void {
  if (window.tapRevealsBound) return;
  window.tapRevealsBound = true;
  let footerTimer: number | undefined;
  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const footer = target.closest<HTMLElement>('.footer-hover');
    if (footer) {
      footer.classList.add('is-tower-open');
      window.clearTimeout(footerTimer);
      footerTimer = window.setTimeout(() => footer.classList.remove('is-tower-open'), FOOTER_HOLD_MS);
    }

    const bar = target.closest<SVGElement>('.lap-bar-winner');
    if (bar) {
      bar.classList.add('is-purple');
      window.setTimeout(() => bar.classList.remove('is-purple'), LAP_HOLD_MS);
    }
  });
}

declare global {
  interface Window {
    tapRevealsBound?: boolean;
  }
}
