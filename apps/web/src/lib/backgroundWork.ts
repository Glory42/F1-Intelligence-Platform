export type RunInBackground = (work: Promise<unknown>) => void;

// api.ts also runs in browser islands, so the server plugs its per-render ctx.waitUntil in here
// (renderHealth.ts) rather than apiCache.ts reaching for Cloudflare's runtime.
let handler: RunInBackground = (work) => void work;

export function onBackgroundWork(next: RunInBackground): void {
  handler = next;
}

export function deferToBackground(work: Promise<unknown>): void {
  handler(work);
}
