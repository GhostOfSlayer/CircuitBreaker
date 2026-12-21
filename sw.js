const CACHE_PREFIX = 'circuit-breaker-';
const CACHE_NAME = 'circuit-breaker-v17-6-0';
const NETWORK_TIMEOUT_MS = 3500;

// The page asks for ./js/x.js?v=<version> so a new index.html never runs with an
// older copy of a script from the browser cache. stripKey() drops the query, so
// these plain paths still answer those requests offline.
const CRITICAL_ASSETS = [
  './',
  './index.html',
  './css/style.css',
  './js/core.js',
  './js/data.js',
  './js/characters.js',
  './js/art.js',
  './js/audio.js',
  './js/arena.js',
  './js/match.js',
  './js/ai.js',
  './js/actions.js',
  './js/ui.js',
  './js/campaign.js',
  './js/main.js'
];
const OPTIONAL_ASSETS = [
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './icon-512-maskable.png',
  './apple-touch-icon.png',
  // Painted art (js/art.js falls back to SVG if any of these is missing)
  './assets/art/VEX_CAUTIOUS-calm.webp',
  './assets/art/faces/VEX_CAUTIOUS-calm.webp',
  './assets/art/VEX_CAUTIOUS-smirk.webp',
  './assets/art/faces/VEX_CAUTIOUS-smirk.webp',
  './assets/art/VEX_CAUTIOUS-hurt.webp',
  './assets/art/faces/VEX_CAUTIOUS-hurt.webp',
  './assets/art/VEX_GAMBLER-calm.webp',
  './assets/art/faces/VEX_GAMBLER-calm.webp',
  './assets/art/VEX_GAMBLER-smirk.webp',
  './assets/art/faces/VEX_GAMBLER-smirk.webp',
  './assets/art/VEX_GAMBLER-hurt.webp',
  './assets/art/faces/VEX_GAMBLER-hurt.webp',
  './assets/art/VEX_CALC-calm.webp',
  './assets/art/faces/VEX_CALC-calm.webp',
  './assets/art/VEX_CALC-smirk.webp',
  './assets/art/faces/VEX_CALC-smirk.webp',
  './assets/art/VEX_CALC-hurt.webp',
  './assets/art/faces/VEX_CALC-hurt.webp',
  './assets/art/MIRA-calm.webp',
  './assets/art/faces/MIRA-calm.webp',
  './assets/art/MIRA-smirk.webp',
  './assets/art/faces/MIRA-smirk.webp',
  './assets/art/MIRA-hurt.webp',
  './assets/art/faces/MIRA-hurt.webp',
  './assets/art/KNOX-calm.webp',
  './assets/art/faces/KNOX-calm.webp',
  './assets/art/KNOX-smirk.webp',
  './assets/art/faces/KNOX-smirk.webp',
  './assets/art/KNOX-hurt.webp',
  './assets/art/faces/KNOX-hurt.webp',
  './assets/art/ECHO-calm.webp',
  './assets/art/faces/ECHO-calm.webp',
  './assets/art/ECHO-smirk.webp',
  './assets/art/faces/ECHO-smirk.webp',
  './assets/art/ECHO-hurt.webp',
  './assets/art/faces/ECHO-hurt.webp',
  './assets/art/WARDEN.webp',
  './assets/art/faces/WARDEN.webp',
  './assets/art/MIMIC.webp',
  './assets/art/faces/MIMIC.webp',
  './assets/art/OVERSEER.webp',
  './assets/art/faces/OVERSEER.webp',
  './assets/art/arena.webp',
  './assets/art/shotgun.webp',
  './assets/art/rail.webp'
];

function getScopePath() {
  const p = new URL(self.registration.scope).pathname;
  return p.endsWith('/') ? p : p + '/';
}

function stripKey(url) {
  return `${url.origin}${url.pathname}`;
}

function cleanHeaders(headers) {
  const h = new Headers(headers);
  h.delete('content-encoding');
  h.delete('content-length');
  return h;
}

async function putClean(cache, key, res) {
  const safeRes = res.redirected
    ? new Response(await res.arrayBuffer(), {
        status: res.status,
        statusText: res.statusText,
        headers: cleanHeaders(res.headers)
      })
    : res;
  await cache.put(key, safeRes);
}

async function fetchWithTimeout(req, ms = NETWORK_TIMEOUT_MS) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(req, { signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.all(
        CRITICAL_ASSETS.map((asset) => cache.add(new Request(asset, { cache: 'reload' })))
      );
      await Promise.allSettled(
        OPTIONAL_ASSETS.map((asset) => cache.add(new Request(asset, { cache: 'reload' })))
      );
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME)
            .map((k) => caches.delete(k))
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

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const scopePath = getScopePath();
  if (!url.pathname.startsWith(scopePath)) return;
  if (/\/sw\.js$/i.test(url.pathname)) return;

  const cacheKey = stripKey(url);
  const isAppEntry =
    url.pathname === scopePath ||
    url.pathname === `${scopePath}index.html`;

  let finishBg = () => {};
  const bgPromise = new Promise((resolve) => {
    finishBg = resolve;
  });
  event.waitUntil(bgPromise);

  if (req.mode === 'navigate') {
    event.respondWith(
      fetchWithTimeout(req)
        .then((res) => {
          if (isAppEntry && res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            const init = {
              status: res.status,
              statusText: res.statusText,
              headers: cleanHeaders(res.headers)
            };
            copy.arrayBuffer()
              .then((buf) =>
                caches.open(CACHE_NAME).then((cache) =>
                  Promise.all([
                    cache.put('./index.html', new Response(buf.slice(0), init)),
                    cache.put('./', new Response(buf.slice(0), init))
                  ])
                )
              )
              .catch(() => {})
              .finally(finishBg);
          } else {
            finishBg();
          }
          return res;
        })
        .catch(() => {
          finishBg();
          return caches.match('./index.html', { ignoreSearch: true })
            .then((hit) => hit || caches.match('./', { ignoreSearch: true }))
            .then((hit) => hit || new Response('Offline — open once while connected.', {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' }
            }));
        })
    );
    return;
  }

  if (/\.(png|svg|json|ico|webp)$/i.test(url.pathname)) {
    event.respondWith(
      caches.open(CACHE_NAME)
        .then((cache) =>
          cache.match(cacheKey).then((hit) => {
            const refresh = fetchWithTimeout(req)
              .then((res) => {
                if (res && res.status === 200 && res.type === 'basic') {
                  const copy = res.clone();
                  putClean(cache, cacheKey, copy)
                    .catch(() => {})
                    .finally(finishBg);
                } else {
                  finishBg();
                }
                return res;
              })
              .catch(() => {
                finishBg();
                return hit || Response.error();
              });
            return hit || refresh;
          })
        )
        .catch(() => {
          finishBg();
          return Response.error();
        })
    );
    return;
  }

  event.respondWith(
    fetchWithTimeout(req)
      .then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME)
            .then((cache) => putClean(cache, cacheKey, copy))
            .catch(() => {})
            .finally(finishBg);
        } else {
          finishBg();
        }
        return res;
      })
      .catch(() => {
        finishBg();
        return caches.match(cacheKey).then((hit) => hit || Response.error());
      })
  );
});
