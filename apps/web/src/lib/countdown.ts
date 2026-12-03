export interface Countdown {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  live: boolean;
}

// A bare YYYY-MM-DD is a local calendar day, matching the previous countdown scripts.
export function parseCountdownDate(raw: string): Date {
  return new Date(raw.includes('T') ? raw : `${raw}T00:00:00`);
}

export function countdown(target: Date, now: Date = new Date()): Countdown {
  const diff = target.getTime() - now.getTime();
  if (Number.isNaN(diff) || diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, live: true };
  }
  const total = Math.floor(diff / 1000);
  return {
    days: Math.floor(total / 86_400),
    hours: Math.floor((total % 86_400) / 3_600),
    minutes: Math.floor((total % 3_600) / 60),
    seconds: total % 60,
    live: false,
  };
}

const pad = (value: number): string => String(value).padStart(2, '0');

export function countdownLabel(value: Countdown): string {
  if (value.live) return 'under way';
  if (value.days > 0) return `in ${value.days}d ${pad(value.hours)}h ${pad(value.minutes)}m`;
  if (value.hours > 0) return `in ${value.hours}h ${pad(value.minutes)}m`;
  return `in ${value.minutes}m`;
}

export function countdownText(target: Date, now: Date = new Date()): string {
  return countdownLabel(countdown(target, now));
}

// One ticker per countdown: it sleeps while the tab is hidden, stops once live, and repaints on return.
export function runCountdown(target: Date, render: (value: Countdown) => void, intervalMs = 1000): () => void {
  let timer: ReturnType<typeof setInterval> | null = null;
  let live = false;

  const stop = () => {
    if (timer) clearInterval(timer);
    timer = null;
  };

  const tick = () => {
    const value = countdown(target);
    render(value);
    if (value.live) {
      live = true;
      stop();
    }
  };

  const start = () => {
    if (timer || live || document.hidden) return;
    timer = setInterval(tick, intervalMs);
  };

  const onVisibility = () => {
    if (document.hidden) {
      stop();
    } else {
      tick();
      start();
    }
  };

  tick();
  start();
  document.addEventListener('visibilitychange', onVisibility);

  return () => {
    stop();
    document.removeEventListener('visibilitychange', onVisibility);
  };
}
