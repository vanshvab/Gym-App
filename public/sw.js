/* OVERHUMAN service worker.
   Network-first for the page so a new deploy lands immediately;
   cache is the fallback when the gym has no signal. */
const CACHE = 'overhuman-v2';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon.png', './icon-180.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Open Food Facts and fonts go straight to the network, never cached here.
  if (url.origin !== self.location.origin) return;
  // Neither does anything that depends on who is signed in.
  if (url.pathname.startsWith('/api/') || url.pathname === '/login') return;

  e.respondWith(
    fetch(req)
      .then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(req).then(r => r || caches.match('./index.html')))
  );
});
