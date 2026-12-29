/* OVERHUMAN service worker.
   Network-first for the page so a new deploy lands immediately;
   cache is the fallback when the gym has no signal. */
const CACHE = 'overhuman-v492';
/* The map's library (1.9 MB before compression, fetched the first time a map is opened) lives in a cache of its own that a
   new version of the app does not empty: its files never change under one name (js/vendor/maplibre-<version>). A new
   version of the library is a new name here too. */
const MAPLIB = 'overhuman-maplib-6.23.1';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.png',
  './icon-180.png',
  './js/core/dates.js',
  './js/core/store.js',
  './js/core/lang.js',
  './js/data/strings/ai.js',
  './js/data/strings/body.js',
  './js/data/strings/coach.js',
  './js/data/strings/crew.js',
  './js/data/strings/day.js',
  './js/data/strings/food.js',
  './js/data/strings/imp.js',
  './js/data/strings/learn.js',
  './js/data/strings/mus.js',
  './js/data/strings/prog.js',
  './js/data/strings/stats.js',
  './js/data/strings/supp.js',
  './js/data/strings/time.js',
  './js/data/strings/train.js',
  './js/data/strings/weekly.js',
  './js/core/private.js',
  './js/domain/muscles.js',
  './js/domain/body-map.js',
  './js/domain/catalog.js',
  './js/domain/exercise-names.js',
  './js/domain/exercise-search.js',
  './js/domain/exercise-detail.js',
  './js/domain/load.js',
  './js/domain/stimulus.js',
  './js/domain/meso.js',
  './js/domain/plan-list.js',
  './js/domain/week-flow.js',
  './js/domain/plan-edit.js',
  './js/domain/session.js',
  './js/domain/validate.js',
  './js/domain/records.js',
  './js/domain/training.js',
  './js/domain/bodyfat.js',
  './js/domain/photofat.js',
  './js/domain/food.js',
  './js/domain/food-kind.js',
  './js/domain/food-junk.js',
  './js/data/foods.js',
  './js/domain/food-base.js',
  './js/domain/food-label.js',
  './js/domain/nutrients.js',
  './js/domain/food-sources.js',
  './js/data/food-icons.js',
  './js/data/eq-icons.js',
  './js/ui/muscle-icon.js',
  './js/domain/diet.js',
  './js/domain/nutrition.js',
  './js/domain/water.js',
  './js/domain/meal-windows.js',
  './js/domain/day.js',
  './js/domain/activities.js',
  './js/domain/fit.js',
  './js/domain/garmin.js',
  './js/domain/garmin-link.js',
  './js/domain/stations.js',
  './js/domain/week-build.js',
  './js/domain/avoid.js',
  './js/domain/programs.js',
  './js/domain/rebuild.js',
  './js/domain/coach.js',
  './js/domain/explain.js',
  './js/domain/swap.js',
  './js/domain/weekly.js',
  './js/domain/stats.js',
  './js/domain/draft.js',
  './js/domain/recovery.js',
  './js/domain/deload.js',
  './js/domain/learn.js',
  './js/domain/learn-obs.js',
  './js/domain/muscle-rest.js',
  './js/domain/import-formats.js',
  './js/domain/imports.js',
  './js/domain/ocr-columns.js',
  './js/domain/set-spec.js',
  './js/domain/import-structure.js',
  './js/domain/program-text.js',
  './js/domain/supplements.js',
  './js/data/i18n.js',
  './js/data/api.js',
  './js/data/pulse.js',
  './js/data/research.js',
  './js/data/sync.js',
  './js/data/zip.js',
  './js/data/import.js',
  './js/data/garmin.js',
  './js/data/import-ai.js',
  './js/data/ai-coach.js',
  './js/data/hevy.js',
  './js/data/photos.js',
  './js/data/avatars.js',
  './js/data/ex-match.js',
  './js/data/new-exercise.js',
  './js/data/garmin-link.js',
  './js/data/workout-import.js',
  './js/data/program-import.js',
  './js/ui/camera.js',
  './js/ui/shell.js',
  './js/data/ex-images.js',
  './js/ui/drag-sort.js',
  './js/ui/wheel.js',
  './js/ui/picker.js',
  './js/ui/kit.js',
  './js/data/body-male.js',
  './js/data/body-female.js',
  './js/ui/charts.js',
  './js/ui/body.js',
  './js/ui/icons.js',
  './js/ui/tabs.js',
  './js/ui/swipe-row.js',
  './js/ui/workout-bar.js',
  './js/ui/screen-train.js',
  './js/ui/screen-finish.js',
  './js/ui/screen-search.js',
  './js/ui/screen-exercise.js',
  './js/ui/screen-meso.js',
  './js/ui/screen-mbquick.js',
  './js/ui/screen-onboard.js',
  './js/ui/plan-sheet.js',
  './js/ui/screen-food.js',
  './js/ui/screen-checkin.js',
  './js/ui/screen-strategy.js',
  './js/ui/screen-water.js',
  './js/ui/screen-supps.js',
  './js/ui/screen-meals.js',
  './js/ui/screen-day.js',
  './js/ui/screen-cycle.js',
  './js/ui/screen-wizard.js',
  './js/ui/screen-activities.js',
  './js/ui/screen-learn.js',
  './js/ui/volchart.js',
  './js/ui/screen-progress.js',
  './js/ui/screen-swap.js',
  './js/ui/screen-weekly.js',
  './js/ui/screen-stats.js',
  './js/ui/screen-bphoto.js',
  './js/ui/screen-bfai.js',
  './js/ui/screen-draft.js',
  './js/ui/screen-profile.js',
  './js/ui/screen-body.js',
  './js/ui/screen-import.js',
  './js/ui/screen-progimport.js',
  './js/app.js',
  './fonts/onest-cyrillic-400.woff2',
  './fonts/onest-cyrillic-500.woff2',
  './fonts/onest-cyrillic-600.woff2',
  './fonts/onest-cyrillic-700.woff2',
  './fonts/onest-latin-400.woff2',
  './fonts/onest-latin-500.woff2',
  './fonts/onest-latin-600.woff2',
  './fonts/onest-latin-700.woff2',
  './fonts/unbounded-cyrillic-700.woff2',
  './fonts/unbounded-cyrillic-800.woff2',
  './fonts/unbounded-latin-700.woff2',
  './fonts/unbounded-latin-800.woff2'];

/* The scripts are read off index.html as it is served (scriptsOf), so
   index.html is the one list of them: whatever it loads is what the phone has
   offline. The './js/' lines still in SHELL above are no longer used — they
   are the old second copy, being retired (CLAUDE.md, "A new script goes into
   public/index.html"); only SHELL's static files count. */
/* Loaded by code rather than by a <script> tag, so not in index.html's
   list: the barcode reader's worker and its engine. Scanning a barcode needs
   no network (the lookup asks this phone first), so they are kept offline. */
const LAZY = ['./js/data/foods-more.js', './js/vendor/qrcode-generator-2.0.4.js', './js/scan-worker.js', './js/vendor/zxing-wasm-3.1.8/zxing-reader.js', './js/vendor/zxing-wasm-3.1.8/zxing_reader.wasm'];
const STATIC = SHELL.filter(u => !u.startsWith('./js/')).concat(LAZY);
const scriptsOf = html => (String(html).match(/<script src="[^"]+"/g) || [])
  .map(m => /"([^"]+)"/.exec(m)[1]).filter(u => !/^(?:[a-z]+:)?\/\//i.test(u)).map(u => './' + u.replace(/^\.?\//, ''));

/* One version, whole, or none of it (15 Dec: Ivan's logger, mid-workout,
   «Can't find variable: uiStep» — a new screen-train.js had loaded beside an
   old kit.js, and the crash screen offered to throw the workout away). On a
   deploy scripts/stamp-sw.js writes the build id into CACHE, onto every
   script address in index.html (kit.js?v=<id>) and as the last line of every
   script ("overhuman-build <id>"). The address keeps any cache from answering
   a new page with an old file; the last line catches a file that arrives
   stale under the new address anyway (an edge still holding the previous
   deploy). Unstamped (a session's checkout, the tests) nothing is checked. */
/* The body figures, the chat's backgrounds, the sports and the cardio machines have a store of their own that a new version keeps: a deploy a day would otherwise fetch three
   megabytes again, and a gym with no signal would open on empty tiles. A redrawn figure comes under a new name. */
const PICS = 'overhuman-pics';
const BUILD = (/^overhuman-v\d+-([0-9a-f]+)$/.exec(CACHE) || [])[1] || '';
const buildOf = u => { const m = /\.js\?(?:[^#]*&)?v=([0-9a-z]+)/.exec(String(u)); return m ? m[1] : ''; };
const buildOk = (text, v) => { const m = /\/\* overhuman-build ([0-9a-z]+) \*\/\s*$/.exec(String(text)); return !!m && m[1] === v; };

const inCache = (c, u) => c.match(u).then(r => !r ? false : buildOf(u) ? r.text().then(t => buildOk(t, buildOf(u))) : true);
const ofBuild = html => { const s = scriptsOf(html); return s.length > 0 && s.every(u => buildOf(u) === BUILD); };

/* One build, whole. cache:'reload' — straight from the network: plain addAll may take the browser's HTTP-cached
   copies, and a new version would install old files. Then every stamped script is read back: one from another build
   and the install fails, what it brought is dropped and the worker already running stays — a phone keeps the whole
   old version rather than half of each.
   The same build may be installed again: Safari does it when the certificate or the network changed, not only the
   code (24 Dec). Its cache is then the one the app on screen runs from, so only what is missing in it is fetched,
   mostly nothing, and a failure never empties it. */
async function installBuild() {
  const lived = (await caches.keys()).includes(CACHE);
  const c = await caches.open(CACHE);
  let missing = [];
  try {
    const kept = lived && BUILD ? await c.match('./index.html') : null;
    let html = kept ? await kept.text() : '';
    if (!html || !ofBuild(html)) {
      const r = await fetch('./index.html', { cache: 'reload' });
      if (!r.ok) throw new Error('index.html ' + r.status);
      html = await r.text();
      if (BUILD && !ofBuild(html)) throw new Error('not build ' + BUILD + ': ' + scriptsOf(html)[0]);
    }
    const urls = STATIC.concat(scriptsOf(html));
    const ok = await Promise.all(urls.map(u => lived && BUILD ? inCache(c, u) : false));
    missing = urls.filter((u, i) => !ok[i]);
    if (missing.length) await c.addAll(missing.map(u => new Request(u, { cache: 'reload' })));
    await Promise.all(missing.filter(buildOf).map(async u => {
      if (!await inCache(c, u)) throw new Error('stale file under build ' + buildOf(u) + ': ' + u);
    }));
  } catch (err) {
    try { if (lived) await Promise.all(missing.filter(buildOf).map(u => c.delete(u))); else await caches.delete(CACHE); } catch (x) {}
    throw err;
  }
}
self.addEventListener('install', e => { e.waitUntil(installBuild().then(() => self.skipWaiting())); });

/* A stamped script missing from every cache: from the network, read, and
   kept only if it is the build its address names. A stale copy is asked for
   once more past every cache; still stale, the page gets a network error
   rather than code from another version. */
function fetchBuild(req, v, again) {
  return fetch(new Request(req, { cache: again ? 'reload' : 'no-cache' })).then(res => {
    if (!res.ok) return res;
    return res.text().then(t => {
      if (!buildOk(t, v)) return again ? Response.error() : fetchBuild(req, v, true);
      const h = new Headers(res.headers); h.delete('content-encoding'); h.delete('content-length');
      const out = new Response(t, { status: res.status, statusText: res.statusText, headers: h });
      const copy = out.clone();
      caches.open(CACHE).then(store => store.put(req, copy)).catch(() => {});
      return out;
    });
  });
}

/* A page load may not be answered with a response that followed a redirect (see the fetch handler), so it is rebuilt
   from its own bytes. The flag survives being stored, and the host sends /index.html on to "/": the copy the install
   keeps carries it, and the app opened from its icon with no signal was the browser's error page (24 Dec). */
const unhopped = hit => !hit || !hit.redirected ? hit
  : hit.blob().then(b => new Response(b, { status: hit.status, statusText: hit.statusText, headers: hit.headers }));
/* The page this phone keeps: the address asked for, else the app itself. */
const keptPage = req => caches.match(req).then(hit => hit || caches.match('./index.html')).then(unhopped);

/* The page can ask which version it is running. */
self.addEventListener('message', e => {
  if (e.data !== 'version') return;
  const to = (e.ports && e.ports[0]) || e.source;
  if (to) to.postMessage({ version: CACHE });
});

const isMapLib = p => p.startsWith('/js/vendor/maplibre-') || p.startsWith('/js/vendor/pmtiles-');
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== MAPLIB && k !== PICS).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  /* Exercise photos live at one pinned commit of a public-domain set and so
     never change: cache first, fetched with CORS so the cache holds the real
     bytes and not an opaque, quota-padded copy. */
  if (url.hostname === 'cdn.jsdelivr.net' && url.pathname.startsWith('/gh/yuhonas/free-exercise-db@')) {
    e.respondWith(caches.match(req.url).then(hit => hit || fetch(req.url, { mode: 'cors' }).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(store => store.put(req.url, copy)).catch(() => {}); }
      return res;
    }).catch(() => fetch(req))));
    return;
  }
  // Open Food Facts and fonts go straight to the network, never cached here.
  if (url.origin !== self.location.origin) return;
  // Neither does anything that depends on who is signed in.
  if (url.pathname.startsWith('/api/') || url.pathname === '/login') return;
  /* The connector's addresses (worker/mcp.js) are the Worker's, never the app's page: the browser goes to them itself.
     /oauth/authorize answers with a redirect to /?claude=<id>; followed in here, the app came back under /oauth/,
     found none of its scripts and stayed a dark screen, and Claude never connected (Ivan, 27 Dec). */
  if (/^\/(mcp|oauth|\.well-known)(\/|$)/.test(url.pathname)) return;

  if (isMapLib(url.pathname)) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(MAPLIB).then(store => store.put(req, copy)).catch(() => {}); }
      return res;
    })));
    return;
  }
  /* Equipment icons, the sports' and the gyms' pictures and the body figures never change
     under the same name: cache first, so a list of thirty thumbnails costs
     nothing after the first look. */
  if (url.pathname.startsWith('/img/eq/') || url.pathname.startsWith('/img/gear/') || url.pathname.startsWith('/img/bring/') || url.pathname.startsWith('/img/chatbg/') || url.pathname.startsWith('/img/recipes/') || url.pathname.startsWith('/img/sport/') || url.pathname.startsWith('/img/sport-big/') || url.pathname.startsWith('/img/ava-big/') || url.pathname.startsWith('/img/body/') || url.pathname.startsWith('/img/gyms/') || url.pathname.startsWith('/img/places/') || url.pathname.startsWith('/img/plans/') || url.pathname.startsWith('/img/ava/') || url.pathname.startsWith('/img/more/') || url.pathname.startsWith('/img/today/') || url.pathname.startsWith('/img/import/') || url.pathname.startsWith('/img/pro/')) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(/^\/img\/(body|bring|chatbg|sport|eq\/cardio)\//.test(url.pathname) ? PICS : CACHE).then(store => store.put(req, copy)).catch(() => {}); }
      return res;
    })));
    return;
  }

  /* A script whose address names its build never changes under it: from
     the cache when any cache has exactly that address, else fetchBuild. */
  const v = buildOf(req.url);
  if (v) {
    e.respondWith(caches.match(req).then(hit => hit || fetchBuild(req, v)));
    return;
  }

  /* Asked of the server every time ('no-cache' revalidates, a 304 costs
     nothing). Without it Safari may answer from its own HTTP cache by
     heuristic freshness, and the app kept running yesterday's scripts even
     though this worker fetched "from the network". Navigations are re-made
     from the URL: a navigate-mode Request cannot be copied with new options. */
  const fresh = req.mode === 'navigate'
    ? fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' })
    : fetch(new Request(req, { cache: 'no-cache' }));
  e.respondWith(
    fresh
      .then(res => {
        /* A navigation may not be answered with a response that followed a
           redirect: the browser has no way to tell the page which address it
           ended up at, so the spec forbids it outright and Safari refuses the
           whole page — "Response served by service worker has redirections",
           on a domain that opens perfectly well without a worker. Any hop
           does it: apex to www, http to https, a path to a path with a
           slash. None of that is this app's to control, and a worker that
           cannot survive one is broken wherever it is hosted.

           So the response is rebuilt from its own body and headers. The copy
           that comes out carries the same bytes and is not marked as
           redirected, which is exactly what the page needs. Read as a blob
           rather than piped as a stream: the page is small, and this works
           on every browser the app supports.

           It is rebuilt BEFORE the copy goes into the cache, not after. The
           flag survives being stored, so caching the original would answer
           the next load from the cache with the same forbidden response —
           offline, where there is nothing to fall back to. */
        const clean = (req.mode === 'navigate' && res.redirected)
          ? res.blob().then(b => new Response(b, {
              status: res.status, statusText: res.statusText, headers: res.headers
            }))
          : Promise.resolve(res);
        /* An error page is not the app: it is never kept, and a page load the
           server failed (5xx) opens the copy on this phone, as with no signal —
           the app, with everything written in it, stays usable while the site is down. */
        if (req.mode === 'navigate' && res.status >= 500) return keptPage(req).then(hit => hit || res);
        return clean.then(r => {
          if (!r.ok) return r;
          const copy = r.clone();
          caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
          return r;
        });
      })
      /* Offline: what is cached, and index.html only for a page load. A
         script, a worker or a data file that is not cached gets an honest
         network error — answered with index.html it ran HTML as code
         ("Unexpected token '<'", the scanner's worker offline). */
      .catch(() => req.mode === 'navigate' ? keptPage(req) : caches.match(req).then(r => r || Response.error()))
  );
});

/* ---------- push ----------
   Every push is shown: Safari withdraws the subscription from a page that
   receives pushes and shows nothing, and Chrome would draw its own generic
   notice instead. Open pages are told too, so their badges move at once. */
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil((async () => {
    const cl = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    cl.forEach(c => c.postMessage({ pulse: true }));
    /* The end of a rest, with the app on screen: the timer in the Island has
       already said it. The push still has to be shown (Safari), so it comes
       silent and is taken away at once instead of doubling the signal. */
    const seen = (d.kind === 'rest' && cl.some(c => c.visibilityState === 'visible')) || !!d.quiet;
    await self.registration.showNotification(d.title || 'OVERHUMAN', {
      body: d.body || '', tag: d.tag || undefined, renotify: !!d.tag && !seen, silent: seen,
      icon: '/icon-180.png?v=3', badge: '/icon-180.png?v=3',
      data: { url: d.url || '/' },
    });
    /* Quiet hours: silent, but left on the lock screen to read in the morning. */
    if (seen && !d.quiet) (await self.registration.getNotifications({ tag: d.tag })).forEach(n => n.close());
  })());
});

/* A tap opens the app on the thing itself — a message on its thread (Ivan,
   15 Dec: «якщо вилітає сповіщення, я натисну на нього, я відразу в чаті з
   людиною»). An open window is told where to go FIRST and brought forward
   after: focus() may be refused (it was awaited before the message, and one
   refusal left the app wherever it was, the thread never opened). With no
   window a new one starts there; if that cannot be done or the system starts
   the app at its own address, the page asks on boot (noticeAsk below). */
let NOTICE = null;                     // { url, at } — a tap no page has been told about yet
async function noticeOpen(url) {
  const cl = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const c = cl.find(x => x.focused) || cl.find(x => x.visibilityState === 'visible') || cl[0];
  if (c) {
    NOTICE = null;
    c.postMessage({ open: url });
    try { if ('focus' in c) await c.focus(); } catch (x) {}
    return;
  }
  NOTICE = { url, at: Date.now() };
  try { if (self.clients.openWindow && await self.clients.openWindow(url)) NOTICE = null; } catch (x) {}
}
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(noticeOpen((e.notification.data && e.notification.data.url) || '/'));
});
/* A page that has just started asks whether a tap is waiting for it. Only a
   fresh one: a minute later it is not what the person is reaching for. */
self.addEventListener('message', e => {
  if (!e.data || e.data.notice !== 'ask' || !e.source) return;
  const n = NOTICE; NOTICE = null;
  if (n && Date.now() - n.at < 60e3) e.source.postMessage({ open: n.url, cold: true });
});
