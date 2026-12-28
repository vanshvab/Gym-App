/* OVERHUMAN — the layer between the app's pages and the phone, inside the
   iPhone and Android apps only (build-www.js puts it first in the page; the
   website never has it). docs/native.md says what each part is for.

   It holds: the way to the server, the lasting copy of the data, Android's
   Back, the status bar, links to the website, the splash. It draws nothing. */
(function () {
  const N = window.OH_NATIVE, P = (window.Capacitor && window.Capacitor.Plugins) || {};
  const quiet = p => { if (p && p.catch) p.catch(function () {}) };

  /* ---------- the server ----------
     The pages ask for '/api/…' of their own origin; here that origin is the phone itself. */
  const webFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    return webFetch(typeof input === 'string' && input.startsWith('/api/') ? N.site + input : input, init);
  };
  /* An installed app, for the code that asks whether the site is on the home screen (data/pulse.js, ui/kit.js). */
  try { Object.defineProperty(navigator, 'standalone', { value: true, configurable: true }) } catch (e) {}

  /* ---------- the data, kept for good ----------
     The app keeps everything in localStorage, and iOS may empty a web view's
     storage when the phone runs out of room. So all of it is also written to
     the app's own files, and put back if it is ever found empty at a start.
     Two files take turns: a write cut short spoils one, never both. */
  const DIR = 'LIBRARY_NO_CLOUD', FILES = ['state-a.json', 'state-b.json'], WAIT = 1500;
  const LS = window.localStorage, proto = Storage.prototype;
  const set = proto.setItem, remove = proto.removeItem, clear = proto.clear;
  let ready = false, dirty = false, timer = 0, turn = 0, n = 0, closed = false, writing = Promise.resolve();
  const all = () => { const o = {}; for (let i = 0; i < LS.length; i++) { const k = LS.key(i); o[k] = LS.getItem(k) } return o };
  function flush() {
    clearTimeout(timer); timer = 0;
    if (!ready || !dirty || !P.Filesystem) return writing;
    dirty = false;
    const path = FILES[turn], data = JSON.stringify({ n: ++n, keys: all() });
    turn = 1 - turn;
    writing = writing.then(() => P.Filesystem.writeFile({ path, data, directory: DIR, encoding: 'utf8', recursive: true }))   // the folder is not there on a new iPhone
      .catch(function (e) { dirty = true; console.error('the copy of the data was not written', e && e.message) });   // tried again with the next change or the next pause
    return writing;
  }
  function touched() { dirty = true; if (ready && !timer) timer = setTimeout(flush, WAIT) }
  const watch = f => function () {
    if (this !== LS) return f.apply(this, arguments);
    if (closed) return undefined;                                  // the copy has been put back: the page on its way out writes nothing over it
    const r = f.apply(this, arguments); touched(); return r;
  };
  proto.setItem = watch(set); proto.removeItem = watch(remove); proto.clear = watch(clear);

  const empty = LS.length === 0;
  async function readBack() {
    const got = [];
    for (const path of FILES) {
      try {
        const r = await P.Filesystem.readFile({ path, directory: DIR, encoding: 'utf8' }), d = JSON.parse(r.data);
        if (d && d.keys && isFinite(d.n)) got.push(Object.assign(d, { turn: FILES.indexOf(path) }));
      } catch (e) {}                                              // not there yet, or cut short
    }
    return got.sort((a, b) => b.n - a.n)[0] || null;
  }
  const settled = (async function () {
    if (!P.Filesystem) return false;
    const last = await readBack();
    if (last) { n = last.n; turn = 1 - last.turn }
    if (empty && last && Object.keys(last.keys).length) {
      closed = true; clear.call(LS);
      for (const k of Object.keys(last.keys)) set.call(LS, k, last.keys[k]);
      location.reload();
      return true;
    }
    ready = true;
    touched();                                                    // the first start writes the first copy
    return false;
  })();
  if (navigator.storage && navigator.storage.persist) quiet(navigator.storage.persist());   // photos (IndexedDB) stay too, where the phone allows it

  document.addEventListener('visibilitychange', function () { if (document.hidden) flush() });

  /* ---------- the phone's own controls ---------- */
  if (P.App) {
    /* Android's Back: one step inside the app, and at a tab's own page the app steps aside, as every Android app does. */
    P.App.addListener('backButton', function () {
      if (!(typeof navStepBack === 'function' && navStepBack())) quiet(P.App.minimizeApp());
    });
    P.App.addListener('pause', flush);
  }

  /* The clock and the battery stay readable on both themes. */
  const light = window.matchMedia('(prefers-color-scheme: light)');
  function bars() {
    const t = document.documentElement.getAttribute('data-theme') || (light.matches ? 'light' : 'dark');
    if (P.SystemBars) quiet(P.SystemBars.setStyle({ style: t === 'light' ? 'LIGHT' : 'DARK' }));
    /* Android's own strips behind the clock and the gesture bar, where its web view is too old to draw there (BarPaint.java) */
    const c = document.body && getComputedStyle(document.body).backgroundColor.match(/^rgb\((\d+), (\d+), (\d+)\)$/);
    if (c && P.BarPaint) quiet(P.BarPaint.set({ color: '#' + c.slice(1).map(x => (+x).toString(16).padStart(2, '0')).join('') }));
  }
  new MutationObserver(bars).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  light.addEventListener('change', bars);

  /* The site's own pages (privacy, terms) open over the app and close back into it. */
  document.addEventListener('click', function (e) {
    const a = e.target.closest && e.target.closest('a[target="_blank"]');
    if (!a || !P.Browser) return;
    const u = new URL(a.getAttribute('href'), N.site + '/');
    if (u.origin !== N.site) return;                              // another site: the phone's browser, as it does by itself
    e.preventDefault(); quiet(P.Browser.open({ url: u.href }));
  }, true);

  /* Signing in here is by the code from the letter. Google refuses its page inside an app, and Apple asks for its own
     sign-in beside it: both come together in the next step (docs/native.md). */
  const css = document.createElement('style');
  css.textContent = '.signin [onclick="authGoogle()"]{display:none}';
  document.head.appendChild(css);

  /* What only this shell can do for the pages (docs/team/specs/store-shell.md). The watch: iOS 17 and later. */
  if (P.WatchWorkouts) window.OverhumanShell = Object.assign(window.OverhumanShell || {}, { watch: { sync: o => P.WatchWorkouts.sync(o) } });

  window.addEventListener('load', function () {
    if (typeof APPVER !== 'undefined') { APPVER = N.version; const el = document.getElementById('appver'); if (el) el.textContent = N.version }
    bars();
    settled.then(function (again) { if (!again && P.SplashScreen) quiet(P.SplashScreen.hide({ fadeOutDuration: 200 })) },
      function () { if (P.SplashScreen) quiet(P.SplashScreen.hide()) });
  });
})();
