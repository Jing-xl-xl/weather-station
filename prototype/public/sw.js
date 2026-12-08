const CACHE = 'weather-station-v15';
const THUMB_CACHE = 'weather-station-thumbs-v1';
const ART_CACHE = 'weather-station-art-v1';
const FULL_ART_CACHE = 'weather-station-full-v1';
const ROOT = new URL('./', self.registration.scope).href;
const INDEX = new URL('index.html', self.registration.scope).href;
const PRECACHE_MANIFEST = new URL('precache-manifest.json', self.registration.scope).href;
const ART_LIMIT = 80;

const isFullArt = (url) =>
  url.pathname.includes('/cards/') &&
  !url.pathname.includes('/cards/thumbs/') &&
  url.pathname.endsWith('.webp');

const isThumb = (url) =>
  url.pathname.includes('/cards/thumbs/') &&
  url.pathname.endsWith('.webp');

async function trimArtCache() {
  const cache = await caches.open(ART_CACHE);
  const keys = await cache.keys();
  if (keys.length <= ART_LIMIT) return;
  const remove = keys.slice(0, keys.length - ART_LIMIT);
  await Promise.all(remove.map((key) => cache.delete(key)));
}

async function precacheShell() {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(PRECACHE_MANIFEST, { cache: 'no-store' });
    if (!response.ok) return;
    const manifest = await response.json();
    const urls = Array.isArray(manifest?.urls) ? manifest.urls : [];
    await Promise.allSettled(urls.map(async (url) => {
      if (await cache.match(url)) return;
      const asset = await fetch(url, { cache: 'no-store' });
      if (asset.ok) await cache.put(url, asset);
    }));
  } catch {
    // The app still works online; the next controlled visit will cache runtime assets.
  }
}

async function networkFirstNavigation(request) {
  try {
    const response = await fetch(new Request(request, { cache: 'no-store' }));
    if (response.ok) {
      const cache = await caches.open(CACHE);
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    return (await caches.match(request)) || (await caches.match(ROOT)) || (await caches.match(INDEX)) || Response.error();
  }
}

async function networkFirstArt(request) {
  const cache = await caches.open(ART_CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) {
      try {
        // Touch the entry so the 80-image cap keeps the most recently used art.
        await cache.delete(request);
        await cache.put(request, response.clone());
        await trimArtCache();
      } catch {
        // A full cache should never break image delivery.
      }
    }
    return response;
  } catch {
    return (await cache.match(request))
      || (await caches.open(FULL_ART_CACHE).then((fullCache) => fullCache.match(request)))
      || Response.error();
  }
}

async function staleWhileRevalidateThumb(event) {
  const request = event.request;
  const cache = await caches.open(THUMB_CACHE);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then(async (response) => {
      if (response.ok) {
        try {
          await cache.put(request, response.clone());
        } catch {
          // Ignore cache quota failures.
        }
      }
      return response;
    })
    .catch(() => null);

  if (cached) {
    event.waitUntil(network);
    return cached;
  }
  const fresh = await network;
  return fresh || Response.error();
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    try {
      await cache.put(request, response.clone());
    } catch {
      // Ignore cache quota failures.
    }
  }
  return response;
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    await precacheShell();
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    const keep = new Set([CACHE, THUMB_CACHE, ART_CACHE, FULL_ART_CACHE]);
    await Promise.all(keys.filter((key) => !keep.has(key)).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstNavigation(request));
    return;
  }
  if (request.headers.get('X-Offline-Warm') === '1') {
    // Bulk offline download writes directly to FULL_ART_CACHE; don't duplicate in ART_CACHE.
    event.respondWith(fetch(request));
    return;
  }
  if (isFullArt(url)) {
    event.respondWith(networkFirstArt(request));
    return;
  }
  if (isThumb(url)) {
    event.respondWith(staleWhileRevalidateThumb(event));
    return;
  }
  event.respondWith(cacheFirst(request));
});
