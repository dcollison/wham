/* Wham Service Worker — Offline-First App Shell for Basement / Dead-Zone Gyms */
/* Build-time tokens replaced by Vite plugin during production build */
const BUILD_VERSION = '__WHAM_BUILD_VERSION__';
const PRECACHE_ASSETS = /*__WHAM_PRECACHE_ASSETS__*/ [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png'
];

const SHELL_CACHE = `wham-shell-${BUILD_VERSION}`;
const RUNTIME_CACHE = `wham-runtime-${BUILD_VERSION}`;
const FONT_CACHE = 'wham-fonts-v1';

function isApiOrRealtimeRequest(url) {
  const host = url.hostname.toLowerCase();
  if (host.endsWith('.supabase.co') || host.endsWith('.supabase.in')) {
    return true;
  }
  const path = url.pathname;
  return (
    path.includes('/rest/v1/') ||
    path.includes('/auth/v1/') ||
    path.includes('/realtime/v1/') ||
    path.includes('/storage/v1/')
  );
}

function isGoogleFontRequest(url) {
  return (
    url.hostname === 'fonts.googleapis.com' ||
    url.hostname === 'fonts.gstatic.com'
  );
}

function resolveScopeUrl(relativePath) {
  return new URL(relativePath, self.registration.scope).href;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then(async (cache) => {
      const urls = Array.from(new Set(PRECACHE_ASSETS.map(resolveScopeUrl)));
      await Promise.allSettled(
        urls.map(async (url) => {
          try {
            const response = await fetch(url, { cache: 'reload' });
            if (response && response.ok && !response.redirected) {
              await cache.put(url, response);
            }
          } catch {
            // Individual optional asset miss should not block SW install
          }
        })
      );
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                key.startsWith('wham-') &&
                key !== SHELL_CACHE &&
                key !== RUNTIME_CACHE &&
                key !== FONT_CACHE
            )
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

async function handleNavigationRequest(request) {
  const indexUrl = resolveScopeUrl('./index.html');
  const rootUrl = resolveScopeUrl('./');
  const shellCache = await caches.open(SHELL_CACHE);

  // App-shell cache-first: guarantees instant 0ms startup in basement / dead-zone
  // and lie-fi gyms AND ensures index.html always matches the BUILD_VERSION chunks
  // precached in SHELL_CACHE (never poisoning SHELL_CACHE with mismatched chunk hashes).
  // Atomic upgrades arrive cleanly via normal SW update checks (sw.js byte diff).
  const cachedShell =
    (await shellCache.match(indexUrl)) ||
    (await shellCache.match(rootUrl)) ||
    (await shellCache.match(request, { ignoreSearch: true }));

  if (cachedShell) {
    return cachedShell;
  }

  try {
    const response = await fetch(request);
    if (response && response.ok && response.type === 'basic' && !response.redirected) {
      await shellCache.put(indexUrl, response.clone());
      return response;
    }
    if (response && response.ok) {
      return response;
    }
  } catch {
    // Offline and cache evicted
  }

  return new Response('Offline – Wham cached shell unavailable', {
    status: 503,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
  });
}

async function handleStaticAssetRequest(request) {
  const cached =
    (await caches.match(request, { cacheName: SHELL_CACHE })) ||
    (await caches.match(request, { cacheName: RUNTIME_CACHE }));
  if (cached) {
    return cached;
  }

  try {
    const response = await fetch(request);
    if (response && response.ok && response.type === 'basic') {
      const runtimeCache = await caches.open(RUNTIME_CACHE);
      runtimeCache.put(request, response.clone()).catch(() => undefined);
    }
    return response;
  } catch {
    return new Response('', { status: 504 });
  }
}

async function handleFontRequest(request, event) {
  const fontCache = await caches.open(FONT_CACHE);
  const cached = await fontCache.match(request);
  const networkFetch = fetch(request)
    .then((response) => {
      if (response && (response.ok || response.type === 'opaque')) {
        return fontCache.put(request, response.clone()).then(
          () => response,
          () => response
        );
      }
      return response;
    })
    .catch(() => null);

  if (cached) {
    event.waitUntil(networkFetch);
    return cached;
  }
  const networkRes = await networkFetch;
  return networkRes || new Response('', { status: 504 });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Never intercept or cache Supabase REST, Auth, Realtime, or Storage traffic
  if (isApiOrRealtimeRequest(url)) return;

  // Google Fonts: stale-while-revalidate so typography works offline
  if (isGoogleFontRequest(url)) {
    event.respondWith(handleFontRequest(request, event));
    return;
  }

  // Only handle same-origin requests within SW scope
  if (url.origin !== self.location.origin) return;

  // App navigation: fast network-with-timeout fallback to cached index.html
  if (request.mode === 'navigate') {
    event.respondWith(handleNavigationRequest(request));
    return;
  }

  // Hashed Vite assets & static icons/manifest: cache-first for instant basement startup
  event.respondWith(handleStaticAssetRequest(request));
});
