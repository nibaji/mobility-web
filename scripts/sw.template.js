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

  const assets = (key) => key.startsWith('mobility-shell-');
  const networkWait = 4000;

  // Online, a reload always shows the published version. The cached shell covers offline and slow connections.
  async function page(request) {
    const shell = () => caches.open(cacheName).then(cache => cache.match('/'));
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), networkWait);
    try {
      const response = await fetch(request.url, { cache: 'no-cache', credentials: 'same-origin', signal: abort.signal });
      if (response.ok) return direct(response);
      return direct(await shell()) ?? direct(response);
    } catch (error) {
      const cached = await shell();
      if (cached) return direct(cached);
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  self.addEventListener('install', (event) => {
    event.waitUntil((async () => {
      const cache = await caches.open(cacheName);
      await cache.addAll(precache.map(path => new Request(path, { cache: 'reload' })));
      await self.skipWaiting();
    })());
  });

  self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
      // Keep one earlier cache so that a tab still running it can load its 3D code.
      const earlier = (await caches.keys()).filter(key => assets(key) && key !== cacheName);
      await Promise.all(earlier.slice(0, -1).map(key => caches.delete(key)));
      await self.clients.claim();
    })());
  });

  // Pages from releases up to 20261214.2 show a "Reload to update" button that sends this message.
  self.addEventListener('message', (event) => {
    if (event.data !== 'activate-update') return;
    event.waitUntil((async () => {
      await self.skipWaiting();
      await self.clients.claim();
      await event.source?.navigate?.(event.source.url);
    })());
  });

  self.addEventListener('fetch', (event) => {
    const request = event.request;
    const url = new URL(request.url);
    if (request.method !== 'GET' || url.origin !== self.location.origin) return;
    if (request.mode === 'navigate') {
      // Navigations to real files, such as the release metadata, go straight to the network.
      if (url.pathname === '/' || url.pathname === '/index.html' || !url.pathname.includes('.')) event.respondWith(page(request));
      return;
    }
    const path = url.pathname === '/index.html' ? '/' : url.pathname;
    if (owned.has(url.pathname)) {
      event.respondWith(caches.open(cacheName).then(cache => cache.match(path)).then(response => direct(response) ?? fetch(request).then(direct)));
    } else if (optional.has(url.pathname)) {
      event.respondWith((async () => {
        const cache = await caches.open(cacheName);
        const cached = await cache.match(url.pathname);
        if (cached) return direct(cached);
        const response = await fetch(request);
        if (response.ok) await cache.put(url.pathname, response.clone()).catch(() => {});
        return direct(response);
      })());
    } else if (url.pathname.startsWith('/assets/')) {
      // Asset names carry a content hash, so any cached copy is the right one.
      event.respondWith(caches.match(url.pathname).then(response => direct(response) ?? fetch(request).then(direct)));
    }
  });
}

makeWorker(inputs);
