const CACHE_NAME = 'circuit-breaker-v14-3';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './icon-512-maskable.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      // Cache individually so one missing optional icon never breaks full offline install
      const results = await Promise.allSettled(
        CORE_ASSETS.map((asset) => cache.add(new Request(asset, { cache: 'reload' })))
      );
      const criticalFailed = results.slice(0, 2).some((r) => r.status === 'rejected');
      if (criticalFailed) throw new Error('Core app shell failed to precache');
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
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

  // Network-first for HTML navigations with awaited cache write & query-safe offline fallback
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok && res.type === 'basic') {
            const copy = res.clone();
            event.waitUntil(
              caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy))
            );
          }
          return res;
        })
        .catch(() =>
          caches.match('./index.html', { ignoreSearch: true })
            .then((hit) => hit || caches.match('./', { ignoreSearch: true }))
            .then((hit) => hit || new Response('Offline — open once while connected.', {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' }
            }))
        )
    );
    return;
  }

  // Stale-while-revalidate for static icons/manifest; never resolve undefined
  if (/\.(png|svg|json|ico|webp)$/i.test(url.pathname)) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(req, { ignoreSearch: true }).then((hit) => {
          const refresh = fetch(req)
            .then((res) => {
              if (res && res.ok && res.type === 'basic') {
                const copy = res.clone();
                event.waitUntil(cache.put(req, copy));
              }
              return res;
            })
            .catch(() => hit || Response.error());
          if (hit) {
            event.waitUntil(refresh);
            return hit;
          }
          return refresh;
        })
      )
    );
    return;
  }

  // Network-first for any remaining same-origin GET assets
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          event.waitUntil(
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy))
          );
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || Response.error()))
  );
});
