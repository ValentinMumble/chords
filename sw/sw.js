// Keeps Chords on this device, so it opens at once and plays with no network: the page and every built file, and the
// guitar samples, which come from the soundfont CDN the first time each sound plays.
//
// The build writes this file into dist/sw.js with its own id and the list of its files (see vite.config.ts), so each
// deploy is a new service worker: the browser installs it in the background, it keeps the new page and files (those
// that did not change are copied from the build before), then takes over and drops the old ones. The page reloads into
// it (see src/main.tsx). The samples have their own cache, kept across deploys.

const BUILD = '__BUILD__';
const FILES = [
  /* FILES */
];
const CACHE = `chords-${BUILD}`;
const SAMPLES = 'chords-samples';
/** The owner's gear photos, which the page itself keeps and drops (src/gear.ts). */
const GEAR = 'chords-gear';
const SAMPLES_HOST = 'gleitz.github.io';
const PAGE = '/';

/** The /assets/ files a page names: its script and its stylesheet. */
const assetsOf = html => [...html.matchAll(/\/assets\/[^"']+/g)].map(match => match[0]);

/** A file of this build: from the copy an earlier build kept (a file's name changes with its content), else fetched. */
async function keepFile(cache, file) {
  const response = (await caches.match(file)) ?? (await fetch(file));
  if (!response.ok) throw new Error(`${file} answered ${response.status}`);
  await cache.put(file, response);
}

self.addEventListener('install', event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const page = await fetch(PAGE, {cache: 'no-cache'});
      if (!page.ok || page.redirected) throw new Error(`The page answered ${page.status}`);
      // A page of a newer deploy than this file: that deploy's own service worker installs instead.
      if (!assetsOf(await page.clone().text()).every(file => FILES.includes(file))) throw new Error('Another build');
      await cache.put(PAGE, page);
      await Promise.all(FILES.map(file => keepFile(cache, file)));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) if (![CACHE, SAMPLES, GEAR].includes(name)) await caches.delete(name);
      await self.clients.claim();
    })(),
  );
});

/** Every address of the app gets the same page (as vercel.json's rewrite does): the kept one. */
async function openPage(request) {
  return (await (await caches.open(CACHE)).match(PAGE)) ?? fetch(request);
}

/** A file that never changes (a built file, a sample): the kept copy, else the network's, kept for next time. */
async function keptFirst(cacheName, request, key = request) {
  const cache = await caches.open(cacheName);
  const kept = await cache.match(key);
  if (kept) return kept;
  const response = await fetch(request);
  if (response.ok) await cache.put(key, response.clone());
  return response;
}

/** Other files of the app (the icon): the kept copy for speed, refreshed in the background. */
async function keptAndRefreshed(event, request) {
  const cache = await caches.open(CACHE);
  const kept = await cache.match(request);
  const refresh = (async () => {
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  })();
  event.waitUntil(refresh.catch(() => undefined));
  return kept ?? refresh;
}

self.addEventListener('fetch', event => {
  const {request} = event;
  if ('GET' !== request.method) return;
  const url = new URL(request.url);
  if (url.hostname === SAMPLES_HOST) {
    event.respondWith(keptFirst(SAMPLES, request));
    return;
  }
  // The practice log and the gear (/api/) are always the server's own answer.
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  if ('navigate' === request.mode && !/\.\w+$/.test(url.pathname)) event.respondWith(openPage(request));
  else if (url.pathname.startsWith('/assets/')) event.respondWith(keptFirst(CACHE, request, url.pathname));
  else event.respondWith(keptAndRefreshed(event, request));
});
