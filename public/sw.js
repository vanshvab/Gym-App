/* OVERHUMAN service worker.
   Network-first for the page so a new deploy lands immediately;
   cache is the fallback when the gym has no signal. */
const CACHE = 'overhuman-v12';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon.png', './icon-180.png',
  './js/core/dates.js',
  './js/core/store.js',
  './js/domain/muscles.js',
  './js/domain/catalog.js',
  './js/domain/exercise-names.js',
  './js/domain/exercise-search.js',
  './js/domain/exercise-detail.js',
  './js/domain/stimulus.js',
  './js/domain/meso.js',
  './js/domain/session.js',
  './js/domain/validate.js',
  './js/domain/records.js',
  './js/domain/training.js',
  './js/domain/food.js',
  './js/domain/diet.js',
  './js/domain/nutrition.js',
  './js/domain/activities.js',
  './js/domain/programs.js',
  './js/domain/rebuild.js',
  './js/domain/coach.js',
  './js/domain/import-formats.js',
  './js/domain/imports.js',
  './js/data/i18n.js',
  './js/data/api.js',
  './js/data/import.js',
  './js/data/import-ai.js',
  './js/data/hevy.js',
  './js/data/photos.js',
  './js/ui/shell.js',
  './js/ui/charts.js',
  './js/ui/icons.js',
  './js/ui/tabs.js',
  './js/ui/workout-bar.js',
  './js/ui/screen-train.js',
  './js/ui/screen-finish.js',
  './js/ui/screen-exercise.js',
  './js/ui/screen-meso.js',
  './js/ui/screen-onboard.js',
  './js/ui/screen-food.js',
  './js/ui/screen-checkin.js',
  './js/ui/screen-activities.js',
  './js/ui/screen-progress.js',
  './js/ui/screen-profile.js',
  './js/ui/screen-import.js',
  './js/ui/demo.js',
  './js/app.js',
  './fonts/inter-cyrillic-400.woff2',
  './fonts/inter-cyrillic-500.woff2',
  './fonts/inter-cyrillic-600.woff2',
  './fonts/inter-cyrillic-700.woff2',
  './fonts/inter-latin-400.woff2',
  './fonts/inter-latin-500.woff2',
  './fonts/inter-latin-600.woff2',
  './fonts/inter-latin-700.woff2',
  './fonts/jost-cyrillic-300.woff2',
  './fonts/jost-cyrillic-400.woff2',
  './fonts/jost-cyrillic-500.woff2',
  './fonts/jost-latin-300.woff2',
  './fonts/jost-latin-400.woff2',
'./fonts/montserrat-latin-300.woff2',
  './fonts/montserrat-cyrillic-300.woff2',
  './fonts/montserrat-latin-400.woff2',
  './fonts/montserrat-cyrillic-400.woff2',
  './fonts/montserrat-latin-500.woff2',
  './fonts/montserrat-cyrillic-500.woff2',
  './fonts/montserrat-latin-600.woff2',
  './fonts/montserrat-cyrillic-600.woff2',
  './fonts/montserrat-latin-700.woff2',
  './fonts/montserrat-cyrillic-700.woff2',
  './fonts/jost-latin-500.woff2'];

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
