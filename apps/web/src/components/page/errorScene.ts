const STATUS_MS = 1600;

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

function bindKeys(): void {
  if (document.documentElement.dataset.errorKeys === 'true') return;
  document.documentElement.dataset.errorKeys = 'true';
  document.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key.toLowerCase() !== 'r' || isTyping(event.target)) return;
    document.querySelector<HTMLButtonElement>('[data-error-scene] [data-error-rev]')?.click();
  });
}

export function initErrorScene(): void {
  bindKeys();
  const scene = document.querySelector<HTMLElement>('[data-error-scene]');
  if (!scene || scene.dataset.bound === 'true') return;
  scene.dataset.bound = 'true';

  const rig = scene.querySelector<HTMLElement>('[data-error-car]');
  const rev = scene.querySelector<HTMLButtonElement>('[data-error-rev]');
  const status = scene.querySelector<HTMLElement>('[data-error-status]');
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

  const play = () => {
    if (scene.classList.contains('is-revving')) return;
    if (!reduce) scene.classList.add('is-revving');
    if (status) {
      status.textContent = scene.dataset.code === '404'
        ? 'Back on the racing line. Pit exit is clear.'
        : 'Recovery mode engaged. The crew is on it.';
    }
    window.setTimeout(() => {
      scene.classList.remove('is-revving');
      if (status) status.textContent = '';
    }, STATUS_MS);
  };

  rev?.addEventListener('click', play);
  rig.addEventListener('click', play);
}
