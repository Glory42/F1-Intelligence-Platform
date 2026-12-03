const REV_MS = 1100;

export function initErrorScene(): void {
  const scene = document.querySelector<HTMLElement>('[data-error-scene]');
  if (!scene || scene.dataset.bound === 'true') return;
  scene.dataset.bound = 'true';

  const rig = scene.querySelector<HTMLElement>('[data-error-car]');
  if (!rig) return;

  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  let frame = 0;
  let pendingX = 0;

  const steer = () => {
    frame = 0;
    const rect = scene.getBoundingClientRect();
    const nx = Math.max(-1, Math.min(1, ((pendingX - rect.left) / rect.width) * 2 - 1));
    rig.style.setProperty('--steer-x', `${(nx * 16).toFixed(1)}px`);
    rig.style.setProperty('--steer-rot', `${(nx * 2.4).toFixed(2)}deg`);
    scene.style.setProperty('--glow-x', `${(50 + nx * 16).toFixed(1)}%`);
  };

  scene.addEventListener('pointermove', (event) => {
    if (reduce) return;
    pendingX = event.clientX;
    if (!frame) frame = requestAnimationFrame(steer);
  });
  scene.addEventListener('pointerleave', () => {
    rig.style.setProperty('--steer-x', '0px');
    rig.style.setProperty('--steer-rot', '0deg');
    scene.style.setProperty('--glow-x', '50%');
  });

  rig.addEventListener('click', () => {
    if (reduce || scene.classList.contains('is-revving')) return;
    scene.classList.add('is-revving');
    window.setTimeout(() => scene.classList.remove('is-revving'), REV_MS);
  });
}
