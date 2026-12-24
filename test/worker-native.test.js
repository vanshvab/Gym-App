/* The phone apps ask the Worker from an origin of their own (worker/native.js):
   without the right answer to it every request in the app fails, sign-in first.
   And nobody else's origin may read an answer.

     node test/worker-native.test.js                                         */
const { boot } = require('./worker-harness');
let pass = 0, fail = 0; const T = [], t = (n, f) => T.push([n, f]);
function is(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)) }
const IOS = 'capacitor://localhost', AND = 'https://localhost', API = 'https://overhuman.app/api/';
const ACAO = r => r.headers.get('access-control-allow-origin');
const ask = (W, origin, path = 'state', method = 'GET') => W.fetchRaw(new Request(API + path, { method: 'OPTIONS',
  headers: { origin, 'access-control-request-method': method, 'access-control-request-headers': 'authorization,content-type' } }));

t('an iPhone and an Android app get their yes before the request, with the methods and headers the app sends', async () => {
  const W = await boot();
  for (const o of [IOS, AND]) for (const m of ['GET', 'POST', 'DELETE']) {
    const r = await ask(W, o, 'state', m);
    is([r.status, ACAO(r)], [204, o]);
    is(r.headers.get('access-control-allow-methods').split(', ').includes(m), true, m);
    is(r.headers.get('access-control-allow-headers'), 'authorization, content-type');
  }
});
t('an app signs in by the code from the letter and reads its account, refusals included', async () => {
  const W = await boot(), a = W.user('anna');
  const get = tok => W.fetchRaw(new Request(API + 'me', { headers: Object.assign({ origin: IOS }, tok && { authorization: 'Bearer ' + tok }) }));
  const yes = await get(a.token), no = await get('');
  is([yes.status, ACAO(yes), /Origin/i.test(yes.headers.get('vary') || '')], [200, IOS, true]);
  is([no.status, ACAO(no)], [401, IOS], 'a refusal is read too, or the app says "no connection"');
  const v = await W.fetchRaw(new Request(API + 'auth/verify', { method: 'POST', headers: { origin: AND, 'content-type': 'application/json' }, body: JSON.stringify({ email: 'a@example.no', code: '000000' }) }));
  is([v.status >= 400 && v.status < 500, ACAO(v)], [true, AND]);
});
t('no other origin is let in, and no cookie ever is', async () => {
  const W = await boot(), a = W.user('anna');
  for (const o of ['https://evil.example', 'null', 'http://localhost', 'https://localhost:8443', 'capacitor://localhost.evil', 'ionic://localhost']) {
    const p = await ask(W, o), g = await W.fetchRaw(new Request(API + 'me', { headers: { origin: o, authorization: 'Bearer ' + a.token } }));
    is([ACAO(p), ACAO(g)], [null, null], o);
  }
  for (const r of [await ask(W, IOS), await W.fetchRaw(new Request(API + 'me', { headers: { origin: IOS } }))]) is(r.headers.get('access-control-allow-credentials'), null);
});
t('only /api/ opens to the apps, and the browser sign-in still refuses them', async () => {
  const W = await boot();
  const page = await W.fetchRaw(new Request('https://overhuman.app/login?t=x', { headers: { origin: IOS } }));
  is(ACAO(page), null, '/login');
  const r = await W.fetchRaw(new Request(API + 'auth/browser-login', { method: 'POST', headers: { origin: IOS, 'content-type': 'application/x-www-form-urlencoded' }, body: 't=x' }));
  is(r.status >= 400, true);
});
t('the website gets exactly the answer it got before: no new header', async () => {
  const W = await boot(), a = W.user('anna');
  const r = await W.fetchRaw(new Request(API + 'me', { headers: { authorization: 'Bearer ' + a.token } }));
  is([r.status, ACAO(r), r.headers.get('vary')], [200, null, null]);
});
t('while the database moves, the app reads the pause and does not take it for a lost connection', async () => {
  const W = await boot({ env: { MOVE_PAUSE: '1' } });
  const r = await W.fetchRaw(new Request(API + 'me', { headers: { origin: AND } }));
  is([r.status, ACAO(r)], [503, AND]);
});
(async () => { for (const [n, f] of T) { try { await f(); console.log('PASS ' + n); pass++ } catch (e) { console.log('FAIL ' + n + ': ' + e.message); fail++ } }
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0) })();
