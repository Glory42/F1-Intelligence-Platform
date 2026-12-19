const REV_MS = 1100;

const DNF_LINES = [
  {
    title: 'DNF — Did Not Find',
    message: 'The page retired with a suspected electrical fault in the URL. Try the home page or search.',
  },
  {
    title: 'Box box… wrong garage',
    message: "This address belongs to another team's pit. Head back to the dashboard or search the site.",
  },
  {
    title: 'Spun out at turn three',
    message: 'No damage done. The page you wanted does not exist here.',
  },
] as const;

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

  const is404 = scene.dataset.code === '404';
  const titleEl = scene.querySelector<HTMLElement>('#error-title');
  const messageEl = scene.querySelector<HTMLElement>('.error-message');
  const originalTitle = titleEl?.textContent ?? '';
  const originalMessage = messageEl?.textContent ?? '';
  let dnfIndex = -1;

  const cycleDnf = () => {
    if (!titleEl || !messageEl) return;
    dnfIndex += 1;
    if (dnfIndex >= DNF_LINES.length) {
      dnfIndex = -1;
      titleEl.textContent = originalTitle;
      messageEl.textContent = originalMessage;
      return;
    }
    titleEl.textContent = DNF_LINES[dnfIndex].title;
    messageEl.textContent = DNF_LINES[dnfIndex].message;
  };

  rig.addEventListener('click', () => {
    if (is404) {
      cycleDnf();
      if (reduce || scene.classList.contains('is-revving')) return;
      scene.classList.add('is-revving', 'is-spinning');
      window.setTimeout(() => scene.classList.remove('is-revving', 'is-spinning'), REV_MS);
      return;
    }
    if (reduce || scene.classList.contains('is-revving')) return;
    scene.classList.add('is-revving');
    window.setTimeout(() => scene.classList.remove('is-revving'), REV_MS);
  });
}
