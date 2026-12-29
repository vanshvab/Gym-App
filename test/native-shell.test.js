/* The iPhone and Android apps are public/ inside a native shell (native/, docs/native.md).
   Held here: the website is not changed by it, and the pages in the shell reach
   the server, keep the data, step Back and open the site's own pages. The phone
   is a stand-in for Capacitor's bridge; the real ones run in .github/workflows/native.yml.

     node test/native-shell.test.js                                          */
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http');
const { build, SITE, SKIP } = require('../native/build-www.js');
const ROOT = path.join(__dirname, '..'), PUB = path.join(ROOT, 'public'), WWW = fs.mkdtempSync(path.join(os.tmpdir(), 'oh-www-'));
let pass = 0, fail = 0; const T = [], t = (n, f) => T.push([n, f]);
function ok(c, m) { if (!c) throw new Error(m || 'not true') }
function is(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)) }
const files = d => { const o = []; (function w(x) { for (const f of fs.readdirSync(x)) { const p = path.join(x, f); if (fs.statSync(p).isDirectory()) w(p); else if (f !== '.DS_Store') o.push(path.relative(d, p)) } })(d); return o.sort() };
const skipped = f => [...SKIP].some(s => f === s || f.startsWith(s + '/'));
let browser, srv, base;

/* One file may ask which shell this is (core/store-app.js, Sign in with Apple); every screen reads storeApp(). */
const ASKS = path.join('js', 'core', 'store-app.js');
t('the website knows nothing of the apps: no file of public/ but the one that asks mentions the shell', () => {
  const bad = files(PUB).filter(f => /\.(js|html)$/.test(f) && !f.includes('vendor') && f !== ASKS).filter(f => /OH_NATIVE|phone\.js|Capacitor/.test(fs.readFileSync(path.join(PUB, f), 'utf8')));
  is(bad, []);
});
t('the app carries every file of the website but the website-only ones, each the same byte for byte', () => {
  const want = files(PUB).filter(f => !skipped(f)), got = files(WWW).filter(f => f !== 'phone.js' && f !== 'phone-ble.js');
  is(got, want);
  const diff = want.filter(f => !fs.readFileSync(path.join(PUB, f)).equals(fs.readFileSync(path.join(WWW, f))));
  is(diff, ['index.html', 'js/ui/crew-look.js', 'js/ui/program-send.js', 'js/ui/screen-crew.js', 'js/ui/screen-family.js'], 'files that differ');
});
t('no page of the app builds a shared link from the phone\'s own address', () => {
  const bad = files(WWW).filter(f => f.startsWith('js/') && f.endsWith('.js') && !f.includes('vendor')).filter(f => /location\.origin/.test(fs.readFileSync(path.join(WWW, f), 'utf8')));
  is(bad, []);
});
t('the same id in the config, in both projects and in Android\'s package; portrait phone only; no signing kept', () => {
  const r = f => fs.readFileSync(path.join(ROOT, 'native', f), 'utf8'), id = JSON.parse(r('capacitor.config.json')).appId;
  ok(/^[a-z]+(\.[a-z]+)+$/.test(id), id);
  is([...new Set(r('ios/App/App.xcodeproj/project.pbxproj').match(/PRODUCT_BUNDLE_IDENTIFIER = [^;]+/g))], ['PRODUCT_BUNDLE_IDENTIFIER = ' + id]);
  ok(r('android/app/build.gradle').includes('applicationId "' + id + '"') && r('android/app/build.gradle').includes('namespace = "' + id + '"'), 'gradle');
  ok(!/DEVELOPMENT_TEAM|PROVISIONING_PROFILE/.test(r('ios/App/App.xcodeproj/project.pbxproj')) && !/signingConfig/.test(r('android/app/build.gradle')), 'signing');
  const list = require('child_process').execSync('git ls-files native', { cwd: ROOT }).toString();
  ok(!/\.(jks|keystore|p8|p12|mobileprovision|cer)$|google-services|GoogleService/m.test(list), 'a signing file in the repository');
});
t('every permission the app\'s pages can ask for has its reason on iPhone, in both languages (without one iOS stops the app)', () => {
  const plist = fs.readFileSync(path.join(ROOT, 'native/ios/App/App/Info.plist'), 'utf8'), cat = JSON.parse(fs.readFileSync(path.join(ROOT, 'native/ios/App/App/InfoPlist.xcstrings'), 'utf8')).strings;
  for (const k of ['NSBluetoothAlwaysUsageDescription', 'NSCameraUsageDescription', 'NSLocationWhenInUseUsageDescription', 'NSMicrophoneUsageDescription', 'NSPhotoLibraryAddUsageDescription']) {
    const en = cat[k].localizations.en.stringUnit.value;
    ok(plist.includes('<key>' + k + '</key>') && plist.includes('<string>' + en + '</string>'), k);
    ok(/[а-яіїє]/i.test(cat[k].localizations.uk.stringUnit.value), k + ' uk');
  }
  // The microphone of food and workouts by voice (ui/voice-mic.js): without its reason iOS stops the app the moment it asks.
  const man = fs.readFileSync(path.join(ROOT, 'native/android/app/src/main/AndroidManifest.xml'), 'utf8');
  ok(man.includes('android.permission.RECORD_AUDIO'), 'Android RECORD_AUDIO');
  ok(/android\.hardware\.microphone" android:required="false"/.test(man), 'a phone without a microphone can still install it');
  // The location text names what location really does: an outdoor workout's track and the weather too.
  ok(/workout/.test(cat.NSLocationWhenInUseUsageDescription.localizations.en.stringUnit.value), 'location names the workout');
});

t('TestFlight: only by hand and from main, keys only from GitHub\'s own store, the log keeps names covered, and the build is for our testers only', () => {
  const y = fs.readFileSync(path.join(ROOT, '.github/workflows/testflight.yml'), 'utf8'), sh = fs.readFileSync(path.join(ROOT, 'native/ios/send.sh'), 'utf8');
  is(y.slice(y.indexOf('\non:'), y.indexOf('\npermissions:')).trim(), 'on:\n  workflow_dispatch:');
  ok(/if: github\.ref == 'refs\/heads\/main'/.test(y) && /environment: testflight/.test(y) && !/upload-artifact/.test(y), 'when and where');
  is([...new Set(y.match(/secrets\.\w+/g))].sort(), ['secrets.APPLE_TEAM_ID', 'secrets.ASC_ISSUER_ID', 'secrets.ASC_KEY_ID', 'secrets.ASC_KEY_P8']);
  ok(/<key>testFlightInternalTestingOnly<\/key><true\/>/.test(sh) && /> "\$dir\/log" 2>&1/.test(sh) && /trap 'rm -rf "\$dir"' EXIT/.test(sh), 'send.sh');
});
t('the app carries Apple\'s privacy manifest, with the reason for reading file dates', () => {
  const m = fs.readFileSync(path.join(ROOT, 'native/ios/App/App/PrivacyInfo.xcprivacy'), 'utf8');
  ok(/PrivacyInfo\.xcprivacy in Resources \*\/,/.test(fs.readFileSync(path.join(ROOT, 'native/ios/App/App.xcodeproj/project.pbxproj'), 'utf8')), 'not in the build');
  ok(/NSPrivacyAccessedAPICategoryFileTimestamp[\s\S]*C617\.1/.test(m) && /<key>NSPrivacyTracking<\/key>\s*<false\/>/.test(m));
});

/* ---------- the pages, in a page with a stand-in for the bridge ---------- */
const CALLS = [];                 // what the app asked the phone for
const DISK = {};                  // the app's own files: outlive the web view's storage
async function open(o = {}) {
  CALLS.length = 0;
  const ctx = o.ctx || await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'dark' }), page = await ctx.newPage();
  const err = []; page.on('pageerror', e => err.push(e.message)); page.on('console', m => { if (m.type() === 'error' && /Content Security Policy/i.test(m.text())) err.push('CSP ' + m.text()) });
  const asked = [];
  await page.route(SITE + '/**', r => { asked.push(r.request().url()); return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, contentType: 'application/json', body: '{}' }) });
  await page.exposeFunction('__phone', (p, m, a) => {
    CALLS.push([p, m, a]);
    if (m === 'writeFile') { if (!a.recursive && !Object.keys(DISK).length) return { __no: 'Parent directory does not exist' }; DISK[a.directory + '/' + a.path] = a.data; return {} }
    if (m === 'readFile') { const d = DISK[a.directory + '/' + a.path]; return d === undefined ? { __no: 'File does not exist' } : { data: d } }
    return {};
  });
  await page.addInitScript(() => {
    const L = window.__on = {}, call = (p, m) => async a => { const r = await window.__phone(p, m, a || {}); if (r && r.__no) throw new Error(r.__no); return r };
    const plug = (p, ms) => Object.assign({ addListener: (e, f) => { L[p + '.' + e] = f } }, Object.fromEntries(ms.map(m => [m, call(p, m)])));
    window.Capacitor = { Plugins: { App: plug('App', ['minimizeApp']), Filesystem: plug('Filesystem', ['writeFile', 'readFile']), Browser: plug('Browser', ['open']), SplashScreen: plug('SplashScreen', ['hide']), SystemBars: plug('SystemBars', ['setStyle']), BarPaint: plug('BarPaint', ['set']) } };
  });
  await page.goto(base + '/index.html', { waitUntil: 'load' }); await page.waitForTimeout(600);
  return { ctx, page, err, asked, close: () => ctx.close() };
}
const newest = () => Object.values(DISK).map(x => { try { return JSON.parse(x) } catch (e) { return null } }).filter(Boolean).sort((a, b) => b.n - a.n)[0];
const lines = p => p.evaluate(() => document.querySelector('.signin') ? 'signin' : 'other');

t('the first screen is drawn with no page error, the splash goes, and the version is the app\'s own', async () => {
  const s = await open();
  is(s.err, []);
  ok(CALLS.some(c => c[0] === 'SplashScreen' && c[1] === 'hide'), 'the splash stays');
  is(await s.page.evaluate(() => APPVER), await s.page.evaluate(() => OH_NATIVE.version));
  ok(!CALLS.some(c => c[1] === 'open'), 'nothing opens by itself');
  await s.close();
});
t('a request of the app goes to overhuman.app, not to the phone', async () => {
  const s = await open(); s.asked.length = 0;
  await s.page.evaluate(() => api('me').catch(() => {}));
  is(s.asked, [SITE + '/api/me']);
  is(await s.page.evaluate(() => fetch('data/cities.json', { method: 'HEAD' }).then(r => r.url.startsWith(location.origin))), true, 'the app\'s own files stay on the phone');
  await s.close();
});
t('iOS emptied the web view\'s storage: the next start has everything back', async () => {
  for (const k of Object.keys(DISK)) delete DISK[k];
  const s = await open();
  await s.page.evaluate(() => { ST.settings.lang = 'en'; ST.bw = [{ id: 'w1', date: '2026-12-20', kg: 81.4 }]; save(); localStorage.setItem('oh.other', 'kept') });
  await s.page.evaluate(() => window.__on['App.pause']()); await s.page.waitForTimeout(200);
  is(newest().keys['oh.other'], 'kept');
  await s.page.goto('about:blank'); await s.close();
  const b = await open(); await b.page.waitForTimeout(900);         // a new web view, empty; it starts, puts the copy back and starts again
  is(await b.page.evaluate(() => [ST.bw.length, ST.bw[0] && ST.bw[0].kg, localStorage.getItem('oh.other')]), [1, 81.4, 'kept']);
  is(b.err, []);
  await b.close();
});
t('the newest copy was cut short: the one before it is used', async () => {
  const keys = Object.keys(DISK), last = keys.find(k => { try { return JSON.parse(DISK[k]).n === newest().n } catch (e) { return false } });
  ok(keys.length === 2, 'two files take turns, got ' + keys.length);
  DISK[last] = DISK[last].slice(0, 400);
  const b = await open(); await b.page.waitForTimeout(900);
  is(await b.page.evaluate(() => (ST.bw[0] || {}).kg), 81.4);
  await b.close();
});
t('what the person erased stays erased: the copy follows, it does not bring it back', async () => {
  const s = await open(); await s.page.waitForTimeout(900);
  await s.page.evaluate(() => { localStorage.removeItem('oh.other'); return window.__on['App.pause']() }); await s.page.waitForTimeout(200);
  is(newest().keys['oh.other'], undefined);
  await s.close();
});
t('Android\'s Back: one step in the app, and out of it only from a tab\'s own page', async () => {
  const s = await open();
  await s.page.evaluate(() => { ST.onboard = { done: true, auth: true, imp: true, you: true }; authKeep({ token: 'x'.repeat(64), user: { id: 'u1', handle: 'marta', name: 'Marta' } }); VISASKED = true; NAV = []; go('settings') });
  await s.page.waitForTimeout(200);
  is(await s.page.evaluate(() => NAV.length), 1, 'a screen is open');
  CALLS.length = 0;
  await s.page.evaluate(() => window.__on['App.backButton']()); await s.page.waitForTimeout(200);
  is([await s.page.evaluate(() => NAV.length), CALLS.some(c => c[1] === 'minimizeApp')], [0, false]);
  await s.page.evaluate(() => window.__on['App.backButton']());
  is(CALLS.filter(c => c[1] === 'minimizeApp').length, 1);
  await s.close();
});
t('signed out: the code by letter, no Google button that Google would refuse; privacy opens on the site', async () => {
  for (const k of Object.keys(DISK)) delete DISK[k];
  const s = await open();
  await s.page.evaluate(() => { ST.onboard = { done: true, auth: true, imp: true, you: true }; save(); render() });
  is(await lines(s.page), 'signin');
  is(await s.page.evaluate(() => [...document.querySelectorAll('.signin button')].filter(b => /authGoogle/.test(b.getAttribute('onclick') || '')).map(b => b.offsetParent !== null)), [false]);
  ok(await s.page.locator('#au_go').isVisible(), 'the letter');
  CALLS.length = 0;
  await s.page.click('.signin a[href="/privacy.html"]');
  is(CALLS.filter(c => c[1] === 'open').map(c => c[2].url), [SITE + '/privacy.html']);
  await s.close();
});
t('light theme: the status bar turns dark-on-light, and the strips behind the bars are the page\'s colour', async () => {
  const s = await open(); CALLS.length = 0;
  await s.page.evaluate(() => { document.documentElement.setAttribute('data-theme', 'light') }); await s.page.waitForTimeout(100);
  is(CALLS.filter(c => c[1] === 'setStyle').pop()[2], { style: 'LIGHT' });
  /* the grey strips above and below the page on an Android with an old web view (first start on an emulator, 24 Dec) */
  const paint = () => CALLS.filter(c => c[0] === 'BarPaint').pop()[2].color, page = () => s.page.evaluate(() => { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(); return c.fillStyle });
  const day = await page(); is(paint(), day);
  await s.page.evaluate(() => { document.documentElement.setAttribute('data-theme', 'dark') }); await s.page.waitForTimeout(100);
  const night = await page(); is(paint(), night); ok(day !== night, 'two themes, two colours');
  await s.close();
});

(async () => {
  let chromium; try { ({ chromium } = require('playwright')) } catch (e) { console.log('SKIP playwright is not installed'); process.exit(1) }
  await build(WWW);
  const TYPE = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.wasm': 'application/wasm' };
  srv = http.createServer((q, r) => fs.readFile(path.join(WWW, q.url.split('?')[0]), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(q.url.split('?')[0])] || 'text/plain' }); r.end(d) }));
  await new Promise(r => srv.listen(0, r)); base = 'http://localhost:' + srv.address().port;
  browser = await chromium.launch();
  for (const [n, f] of T) { try { await f(); console.log('PASS ' + n); pass++ } catch (e) { console.log('FAIL ' + n + ': ' + e.message); fail++ } }
  await browser.close(); srv.close(); fs.rmSync(WWW, { recursive: true, force: true });
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
