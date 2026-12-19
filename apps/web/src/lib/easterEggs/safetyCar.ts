export const SAFETY_CAR_CHANCE = 0.01;
const RUN_MS = 8000;

const CAR_SVG = `<svg viewBox="0 0 120 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <rect x="6" y="14" width="22" height="18" rx="4" fill="#09090b"/>
  <rect x="2" y="12" width="6" height="22" rx="1.5" fill="#f59e0b"/>
  <rect x="86" y="15" width="26" height="16" rx="4" fill="#09090b"/>
  <rect x="112" y="13" width="6" height="20" rx="1.5" fill="#fbbf24"/>
  <path d="M16 22h88l14 6-14 8H16l-8-6z" fill="#f59e0b"/>
  <ellipse cx="56" cy="21" rx="13" ry="5" fill="#111114"/>
  <path d="M46 21a10 7 0 0 1 20 0" fill="none" stroke="#fde68a" stroke-width="2" stroke-linecap="round"/>
  <rect x="34" y="10" width="28" height="7" rx="3" fill="#111114"/>
  <rect class="beacon" x="39" y="11.5" width="5" height="4" rx="1" fill="#fde047"/>
  <rect class="beacon" x="47" y="11.5" width="5" height="4" rx="1" fill="#fde047"/>
  <text x="52" y="33" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="6" font-weight="700" fill="#111114">SC</text>
</svg>`;

export function shouldDeploySafetyCar(roll: number): boolean {
  return roll < SAFETY_CAR_CHANCE;
}

export function maybeDeploySafetyCar(random: () => number = Math.random): void {
  if (typeof document === 'undefined' || !shouldDeploySafetyCar(random())) return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false) return;
  if (document.querySelector('[data-safety-car]')) return;
  const car = document.createElement('div');
  car.className = 'egg-safety-car';
  car.dataset.safetyCar = '';
  car.setAttribute('aria-hidden', 'true');
  const label = document.createElement('span');
  label.className = 'egg-safety-car-label';
  label.textContent = 'Safety car';
  car.innerHTML = CAR_SVG;
  car.prepend(label);
  document.body.append(car);
  window.setTimeout(() => car.remove(), RUN_MS);
}
