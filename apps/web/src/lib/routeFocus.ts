declare global {
  interface Window {
    routeFocusBound?: boolean;
    routeNavigated?: boolean;
  }
}

function announce(title: string): void {
  const announcer = document.querySelector<HTMLElement>('[data-route-announcer]');
  if (announcer) announcer.textContent = title;
}

function focusHeading(): void {
  // A deep link's own target keeps the focus: the browser is already taking the reader there.
  if (window.location.hash) return;
  const heading = document.querySelector<HTMLElement>('main h1');
  if (!heading) return;
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
}

// The first page load must keep the browser's focus; only router-driven swaps move and announce it.
export function initRouteFocus(): void {
  if (window.routeFocusBound) return;
  window.routeFocusBound = true;
  document.addEventListener('astro:before-swap', () => {
    window.routeNavigated = true;
  });
  document.addEventListener('astro:page-load', () => {
    if (!window.routeNavigated) return;
    window.routeNavigated = false;
    announce(document.title);
    focusHeading();
  });
}
