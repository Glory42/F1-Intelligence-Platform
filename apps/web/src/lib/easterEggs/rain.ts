export const RAIN_CHANCE = 0.02;
const SHOW_MS = 12000;

export function shouldRain(roll: number): boolean {
  return roll < RAIN_CHANCE;
}

export function maybeShowRain(random: () => number = Math.random): void {
  if (typeof document === 'undefined' || !shouldRain(random())) return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false) return;
  if (document.querySelector('[data-easter-rain]')) return;
  const chip = document.createElement('div');
  chip.className = 'egg-rain';
  chip.dataset.easterRain = '';
  chip.setAttribute('role', 'status');
  chip.textContent = 'Rain · sector 2 wet · inters advised';
  document.body.append(chip);
  window.setTimeout(() => chip.remove(), SHOW_MS);
}
