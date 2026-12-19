const CLICKS_NEEDED = 5;
const FLIP_MS = 900;

export function initLegendAvatars(): void {
  if (window.legendAvatarsBound) return;
  window.legendAvatarsBound = true;
  const counts = new WeakMap<Element, number>();
  document.addEventListener('click', (event) => {
    const target = event.target;
    const avatar = target instanceof Element ? target.closest<HTMLElement>('[data-legend-avatar]') : null;
    if (!avatar) return;
    const next = (counts.get(avatar) ?? 0) + 1;
    counts.set(avatar, next);
    if (next < CLICKS_NEEDED) return;
    counts.set(avatar, 0);
    avatar.classList.add('is-flipped');
    const scope = avatar.closest('[data-legend]') ?? avatar.parentElement;
    scope?.querySelector('[data-legend-quote]')?.classList.add('is-revealed');
    window.setTimeout(() => avatar.classList.remove('is-flipped'), FLIP_MS);
  });
}

declare global {
  interface Window {
    legendAvatarsBound?: boolean;
  }
}
