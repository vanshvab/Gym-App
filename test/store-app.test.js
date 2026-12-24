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
console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
