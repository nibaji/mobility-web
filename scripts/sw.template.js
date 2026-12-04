const inputs = /* BUILD_INPUTS */ null;

function makeWorker({ cacheName, files, lazyFiles = [] }) {
  const owned = new Set(files);
  const optional = new Set(lazyFiles);
  // Cloudflare answers /index.html with a redirect to /. Safari rejects a service-worker response that followed a redirect.
  const precache = files.map((path) => (path === '/index.html' ? '/' : path));

  function direct(response) {
    if (!response || !response.redirected) return response;
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    });
  }

  self.addEventListener('install', (event) => {
    event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(precache.map(path => new Request(path, { cache: 'reload' })))));
  });

  self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
      const versions = await caches.keys();
      await Promise.all(versions.filter(key => key.startsWith('mobility-shell-') && key !== cacheName)
        .map(key => caches.delete(key)));
      await self.clients.claim();
    })());
  });

  self.addEventListener('message', (event) => {
    if (event.data === 'activate-update') event.waitUntil(self.skipWaiting());
  });

  self.addEventListener('fetch', (event) => {
    const request = event.request;
    const url = new URL(request.url);
    if (request.method !== 'GET' || url.origin !== self.location.origin) return;
    if (request.mode === 'navigate') {
      event.respondWith(caches.open(cacheName).then(cache => cache.match('/')).then(shell => direct(shell) ?? fetch(request).then(direct)));
      return;
    }
    if (owned.has(url.pathname)) {
      event.respondWith(caches.open(cacheName).then(cache => cache.match(url.pathname)).then(response => direct(response) ?? fetch(request).then(direct)));
    } else if (optional.has(url.pathname)) {
      event.respondWith((async () => {
        const cache = await caches.open(cacheName);
        const cached = await cache.match(url.pathname);
        if (cached) return direct(cached);
        const response = await fetch(request);
        if (response.ok) await cache.put(url.pathname, response.clone()).catch(() => {});
        return direct(response);
      })());
    }
  });
}

makeWorker(inputs);
