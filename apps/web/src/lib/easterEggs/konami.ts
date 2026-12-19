import { showRadioToast } from './radio';

export const KONAMI_SEQUENCE = [
  'ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown',
  'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a',
] as const;

export function advanceKonami(progress: number, key: string): number {
  const normalized = key.length === 1 ? key.toLowerCase() : key;
  if (normalized === KONAMI_SEQUENCE[progress]) return progress + 1;
  return normalized === KONAMI_SEQUENCE[0] ? 1 : 0;
}

function isTypingTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement
    && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
}

function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export function runKonamiLap(): void {
  showRadioToast('Box box, box box! ...where did you learn that?', { sender: 'PIT WALL' });
  if (prefersReducedMotion()) return;
  const rig = document.querySelector<HTMLElement>('[data-theme-car]');
  if (!rig || rig.classList.contains('is-lapping')) return;
  rig.classList.add('is-lapping');
  window.setTimeout(() => rig.classList.remove('is-lapping'), 2100);
}

export function initKonami(): void {
  if (window.konamiBound) return;
  window.konamiBound = true;
  let progress = 0;
  document.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || isTypingTarget(event.target)) return;
    progress = advanceKonami(progress, event.key);
    if (progress < KONAMI_SEQUENCE.length) return;
    progress = 0;
    runKonamiLap();
  });
}

declare global {
  interface Window {
    konamiBound?: boolean;
  }
}
