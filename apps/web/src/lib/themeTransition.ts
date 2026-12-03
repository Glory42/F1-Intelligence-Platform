const DURATION = 640;
const EASING = 'cubic-bezier(0.2, 0.7, 0.3, 1)';
const CLIP_SLANT = 104;

let running = false;

function pseudoElementOf(animation: Animation): string | null {
  return (animation.effect as KeyframeEffect | null)?.pseudoElement ?? null;
}

function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

function cleanup(): void {
  const root = document.documentElement;
  const car = document.querySelector<HTMLElement>('[data-theme-car]');
  root.classList.remove('theme-vt');
  root.style.removeProperty('--theme-clip-start');
  root.style.removeProperty('--theme-clip-end');
  if (car) car.style.transform = '';
  running = false;
}

async function animate(transition: ViewTransition, startX: number, endX: number): Promise<void> {
  try {
    await transition.ready;
    const root = document.documentElement;
    const startClip = `polygon(0 0, ${startX}px 0, ${startX - CLIP_SLANT}px 100%, 0 100%)`;
    const endClip = `polygon(0 0, ${endX}px 0, ${endX - CLIP_SLANT}px 100%, 0 100%)`;
    const clip = root.animate(
      { clipPath: [startClip, endClip] },
      { duration: DURATION, easing: EASING, pseudoElement: '::view-transition-new(root)', fill: 'both' }
    );
    if (pseudoElementOf(clip) !== '::view-transition-new(root)') clip.cancel();

    const group = document.getAnimations().find(
      (animation) => pseudoElementOf(animation) === '::view-transition-group(theme-car)'
    );
    const groupEffect = group?.effect as KeyframeEffect | null;
    if (groupEffect) {
      const keyframes = groupEffect.getKeyframes().map((keyframe) => ({ ...keyframe, easing: 'linear' }));
      const car = root.animate(
        keyframes,
        { duration: DURATION, easing: EASING, pseudoElement: '::view-transition-group(theme-car)', fill: 'both' }
      );
      if (pseudoElementOf(car) !== '::view-transition-group(theme-car)') car.cancel();
    }

    await transition.finished;
  } catch {
    /* A skipped transition still lands on the new theme. */
  } finally {
    cleanup();
  }
}

export function runThemeTransition(source: HTMLElement, apply: () => void): void {
  if (running) return;
  const car = document.querySelector<HTMLElement>('[data-theme-car]');
  if (!car || typeof document.startViewTransition !== 'function' || prefersReducedMotion()) {
    apply();
    return;
  }

  running = true;
  const root = document.documentElement;
  const width = car.getBoundingClientRect().width;
  const startX = window.innerWidth <= 960 ? 12 : Math.max(16, source.getBoundingClientRect().right - 4);
  const endX = window.innerWidth + 308;
  const clipEnd = window.innerWidth + 300;

  car.style.transform = `translate3d(${startX - width}px, 0, 0)`;
  root.style.setProperty('--theme-clip-start', `${startX}px`);
  root.style.setProperty('--theme-clip-end', `${clipEnd}px`);
  root.classList.add('theme-vt');
  void car.offsetWidth;

  let transition: ViewTransition;
  try {
    transition = document.startViewTransition(() => {
      apply();
      car.style.transform = `translate3d(${endX - width}px, 0, 0)`;
    });
  } catch {
    cleanup();
    apply();
    return;
  }

  void animate(transition, startX, clipEnd);
}
