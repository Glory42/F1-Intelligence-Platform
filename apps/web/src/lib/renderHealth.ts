import { AsyncLocalStorage } from 'node:async_hooks';
import { onApiFailure } from '@/lib/apiFailure';
import { onBackgroundWork, type RunInBackground } from '@/lib/backgroundWork';

interface RenderHealth {
  degraded: boolean;
  runInBackground: RunInBackground;
}

const current = new AsyncLocalStorage<RenderHealth>();

onApiFailure(() => {
  const health = current.getStore();
  if (health) health.degraded = true;
});

// Cache writes outlive the response: on the server they ride the request's ctx.waitUntil.
onBackgroundWork((work) => {
  const health = current.getStore();
  if (health) health.runInBackground(work);
  else void work;
});

// A render that saw an API outage shows a fallback; it must not be kept as the page.
export function trackRenderHealth<T>(
  work: (health: RenderHealth) => Promise<T>,
  runInBackground: RunInBackground = (pending) => void pending,
): Promise<T> {
  const health: RenderHealth = { degraded: false, runInBackground };
  return current.run(health, () => work(health));
}

export function isRenderDegraded(): boolean {
  return current.getStore()?.degraded ?? false;
}

// A page whose main record is missing: a real 404, or a 503 when the API couldn't be reached.
export function missingPageStatus(found: boolean): number {
  if (found) return 200;
  return isRenderDegraded() ? 503 : 404;
}

export function errorTitle(fallback: string): string {
  return isRenderDegraded() ? 'Temporarily unavailable' : fallback;
}

export function errorDetail(fallback: string): string {
  return isRenderDegraded() ? 'The data service is unavailable. Try again in a moment.' : fallback;
}
