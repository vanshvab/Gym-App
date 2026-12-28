/* The one switch that says "this is the App Store / Google Play app" (public/js/core/store-app.js). */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'public/js/core/store-app.js'), 'utf8');
let pass = 0, fail = 0;
function is(n, a, b) { if (a === b) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + ': got ' + JSON.stringify(a)); } }
const run = w => { const c = vm.createContext(w); vm.runInContext(SRC, c); return vm.runInContext('storeApp()', c); };
is('a browser has no shell', run({}), '');
is('an iPhone browser is not the App Store app', run({ navigator: { userAgent: 'iPhone' } }), '');
is('the App Store app', run({ Capacitor: { getPlatform: () => 'ios' } }), 'ios');
is('the Google Play app', run({ Capacitor: { getPlatform: () => 'android' } }), 'android');
is('Capacitor in a browser is the web', run({ Capacitor: { getPlatform: () => 'web' } }), '');
is('a shell that fails to answer is the web', run({ Capacitor: { getPlatform: () => { throw new Error('x'); } } }), '');
/* The words about permissions name the iPhone's Settings only on an iPhone. The user agents are the real ones. */
const UA = { iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  pixel: 'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
  win: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' };
const os = (ua, more, w) => { const c = vm.createContext(Object.assign({ navigator: Object.assign({ userAgent: UA[ua] }, more) }, w)); vm.runInContext(SRC, c); return vm.runInContext('osKind()', c); };
const app = p => ({ Capacitor: { getPlatform: () => p } }), put = { matchMedia: () => ({ matches: true }) };
is('settings: an iPhone, in Safari', os('iphone'), 'iphone');
is('settings: an iPhone, the store app', os('iphone', {}, app('ios')), 'iphone');
is('settings: Android in Chrome is the browser', os('pixel'), 'browser');
is('settings: Android, installed', os('pixel', {}, put), 'dev');
is('settings: Android, the store app', os('pixel', {}, app('android')), 'dev');
is('settings: a Mac is no iPad', os('mac', { platform: 'MacIntel', maxTouchPoints: 0 }), 'browser');
is('settings: an iPad app', os('mac', { platform: 'MacIntel', maxTouchPoints: 5 }, app('ios')), 'dev');
is('settings: a Windows computer, installed', os('win', {}, put), 'browser');
console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
