// Versioned by /sw.js?v=<BUILD_ID>: a deploy registers a new worker and drops the old cache.
const VERSION = new URL(self.location.href).searchParams.get('v') || 'dev';
const CACHE = `f1-pages-${VERSION}`;
const OFFLINE_URL = '/offline';
const LAST_RACE_KEY = '/__last-race';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll([OFFLINE_URL]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

function rememberRace(pathname) {
  if (!/^\/races\/\d+\/?$/.test(pathname)) return;
  return caches.open(CACHE).then((cache) => cache.put(LAST_RACE_KEY, new Response(pathname)));
}

async function navigate(event) {
  const request = event.request;
  try {
    const response = await fetch(request);
    if (response.ok) {
      const copy = response.clone();
      const url = new URL(request.url);
      event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, copy)).then(() => rememberRace(url.pathname)));
    }
    return response;
  } catch {
    return (await caches.match(request)) || (await caches.match(OFFLINE_URL)) || Response.error();
  }
}

function asset(event) {
  const request = event.request;
  const url = new URL(request.url);
  if (!url.pathname.startsWith('/_astro/') && !/\.(?:css|js|woff2?|png|svg|jpe?g|webp)$/.test(url.pathname)) return;
  event.respondWith(
    caches.match(request).then((hit) => hit || fetch(request).then((response) => {
      if (response.ok) {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, copy)));
      }
      return response;
    })),
  );
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // API answers are data, never a cached page shell.
  if (url.pathname.startsWith('/api/')) return;
  if (request.mode === 'navigate') {
    event.respondWith(navigate(event));
    return;
  }
  asset(event);
});
