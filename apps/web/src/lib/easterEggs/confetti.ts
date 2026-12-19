const COLORS = ['#a855f7', '#c084fc', '#f5f3ff', '#f59e0b', '#38bdf8'];
const PIECES = 56;
const DURATION_MS = 2200;

export function fireConfetti(doc: Document = document): void {
  const view = doc.defaultView;
  if (!view || (view.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)) return;
  const host = doc.createElement('div');
  host.className = 'egg-confetti';
  host.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < PIECES; i++) {
    const piece = doc.createElement('i');
    const angle = (Math.PI * 2 * i) / PIECES + Math.random() * 0.5;
    const distance = 90 + Math.random() * 190;
    piece.style.setProperty('--dx', `${(Math.cos(angle) * distance).toFixed(1)}px`);
    piece.style.setProperty('--dy', `${(Math.sin(angle) * distance - 80).toFixed(1)}px`);
    piece.style.setProperty('--rot', `${Math.round(Math.random() * 720 - 360)}deg`);
    piece.style.setProperty('--c', COLORS[i % COLORS.length]);
    piece.style.animationDelay = `${Math.round(Math.random() * 120)}ms`;
    host.append(piece);
  }
  doc.body.append(host);
  view.setTimeout(() => host.remove(), DURATION_MS + 200);
}
