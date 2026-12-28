/* OVERHUMAN — the app is for people 18 and over (Ivan, 28 Dec 2026).

   What is expected follows from his decision and the calendar, never from the code:
     - no account without a date of birth; under 18 none is made and nothing about the person stays on the server;
     - the person turns 18 on the birthday itself, wherever they live; born on 29 February, on 1 March of a year without one;
     - an account that is under 18 after all keeps everything it has, can take it away and be deleted, and nothing else;
     - one with no date is asked for it before anything goes on; a phone with no account at all is left as it was;
     - an app from before this is told in words what to do.
   The real Worker (test/worker-harness.js) and the running app (test/probe.js).

     node test/adults-only.test.js                                                                             */
const { boot } = require('./probe.js'), H = require('./worker-harness.js'), { apple, SECRETS } = require('./apple-stand.js');
const { routeTable } = require('./worker-route-table.js');
let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++; } catch (e) { console.log('FAIL ' + n + ': ' + (e && e.message)); fail++; } }
function ok(c, m) { if (!c) throw new Error(m || 'not true'); }
function is(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)); }
/* `n` years ago to the day, `d` days later. */
const ago = (n, d) => { const x = new Date(); x.setUTCHours(12, 0, 0, 0); x.setUTCFullYear(x.getUTCFullYear() - n); x.setUTCDate(x.getUTCDate() + (d || 0)); return x.toISOString().slice(0, 10); };
const KID = ago(16), ADULT = '1990-05-01', MAIL = 'new.person@example.no';

async function world(env) {
  const A = apple(), mail = {};
  const net = async (u, i) => { if (String(u).includes('api.resend.com')) { const m = JSON.parse(i.body), x = m.text || m.html; mail.last = x.match(/\b\d{6}\b/)[0]; mail.token = (JSON.stringify(m).match(/login\?t=([0-9a-f]+)/) || [])[1]; return new Response('{"id":"1"}'); } return A.net(u, i); };
  const W = await H.boot({ net, env: Object.assign({}, SECRETS, { RESEND_API_KEY: 're', MAIL_FROM: 'x@y.no' }, env) });
  Object.assign(W, { A, mail, n: x => W.DB.db.prepare('SELECT COUNT(*) n FROM ' + x).get().n });
  /* Every row of every table that mentions this text. */
  W.traces = x => W.DB.db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(r => r.name).filter(n => W.DB.db.prepare('SELECT * FROM "' + n + '"').all().some(r => JSON.stringify(r).includes(x)));
  W.letter = async more => { await W.call('POST', 'auth/request', { email: MAIL }); return W.call('POST', 'auth/verify', Object.assign({ email: MAIL, code: mail.last, date: 1 }, more)); };
  return W;
}
const code = r => [r.status, r.data && r.data.error && (r.data.error.code || r.data.error)];
/* Time stands where a test needs it, for the Worker in this process. */
async function at(iso, f) { const D = Date.now, t0 = Date.parse(iso); Date.now = () => t0; try { return await f(); } finally { Date.now = D; } }

(async () => {
  /* ---------- a new account ---------- */
  await t('a new address: the code proves it, and no account is made until the date of birth', async () => {
    const W = await world(), r = await W.letter(); is([r.status, r.data.fresh], [200, 'email']); is([W.n('users'), W.n('sessions')], [0, 0]);
    is(code(await W.call('POST', 'auth/new', { key: r.data.key })), [403, 'age.ask'], 'no date');
    for (const bad of ['', '2026-02-30', '1990-5-1', 'yesterday', 1990, null]) is(code(await W.call('POST', 'auth/new', { key: r.data.key, bday: bad })), [403, 'age.ask'], String(bad));
    const a = await W.call('POST', 'auth/new', { key: r.data.key, bday: ADULT }); is([a.status, a.data.email, W.n('users')], [200, MAIL, 1], 'the key still waited');
    is(W.DB.db.prepare('SELECT born, bday FROM account_age').all().map(x => [x.born, x.bday]), [[1990, ADULT]]); is((await W.call('GET', 'feed', undefined, a.data)).status, 200);
    is((await W.call('POST', 'auth/new', { key: r.data.key, bday: ADULT })).status, 409, 'the key twice'); });
  await t('under 18: no account, and nothing about the person is left in any table — by a letter, by Apple, and gone back from', async () => {
    const W = await world(), r = await W.letter(); is(code(await W.call('POST', 'auth/new', { key: r.data.key, bday: KID })), [403, 'age.under18']);
    is([W.n('users'), W.n('account_age'), W.traces(MAIL), W.traces(KID)], [0, 0, [], []]); is((await W.call('POST', 'auth/new', { key: r.data.key, bday: ADULT })).status, 409, 'a second date with the same key');
    const N = (await W.call('POST', 'auth/apple/nonce', { ask: 1 })).data; W.A.codes.c = 'apple-kid';
    const a = await W.call('POST', 'auth/apple', { id: N.id, token: W.A.jwt(W.A.id('apple-kid', N.nonce, { email: MAIL })), code: 'c', given: 'Nora' }); is(a.data.fresh, 'apple');
    is(code(await W.call('POST', 'auth/new', { key: a.data.key, bday: KID })), [403, 'age.under18']); is([W.traces(MAIL), W.traces('Nora'), W.traces('apple-kid')], [[], [], []]);
    const { appleSweep } = await import('../worker/apple.js'); await appleSweep(W.env); is([W.A.revoked.length, W.n('apple_tokens')], [1, 0], 'the access is given back to Apple');
    const b = await W.letter(); await W.call('POST', 'auth/new', { key: b.data.key, no: true }); is([W.traces(MAIL), W.n('users')], [[], 0], 'gone back'); });
  await t('the link in the letter leads to the same question, with the key in a cookie no script reads', async () => {
    const W = await world(); await W.call('POST', 'auth/request', { email: MAIL });
    const r = await W.fetchRaw(new Request('https://overhuman.app/api/auth/browser-login', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 't=' + W.mail.token }));
    is([r.status, r.headers.get('location'), W.n('users')], [303, '/?signin_new=email', 0]); const c = r.headers.get('set-cookie'); ok(/^__Secure-oh_new=[0-9a-f]{64}; .*HttpOnly; Secure/.test(c), c);
    is((await W.call('POST', 'auth/new', { bday: ADULT }, null, { cookie: c.split(';')[0] })).status, 200); is(W.n('users'), 1); });
  await t('an app from before this: a new address gets words to act on and no account; an account that exists signs in as always', async () => {
    const W = await world(), r = await W.letter({ date: undefined }); is(code(r), [403, 'age.ask']); ok(/Close the app and open it again/.test(r.data.error.message) && /відкрий його знову/.test(r.data.error.message)); is([W.n('users'), W.n('oauth_new')], [0, 0]);
    W.DB.db.prepare("INSERT INTO users (id,email,handle,created_at) VALUES ('u','" + MAIL + "','old_one',1)").run(); is((await W.letter({ date: undefined })).data.user.handle, 'old_one'); });

  /* ---------- the birthday ---------- */
  await t('18 on the birthday itself, from midnight where the person lives; 17 the day before everywhere', async () => {
    const { ageNew } = await import('../worker/age.js'), on = (iso, b) => at(iso, async () => ageNew(b)), B = '2008-06-15';
    is(await on('2026-06-15T12:00:00Z', B), '', 'the day'); is(await on('2026-06-16T00:00:00Z', B), '');
    is(await on('2026-06-14T22:05:00Z', B), '', 'five past midnight in Oslo'); is(await on('2026-06-14T10:05:00Z', B), '', 'five past midnight on Kiritimati, the first place on Earth');
    is(await on('2026-06-14T09:55:00Z', B), 'age.under18', 'the 14th on the whole Earth'); is(await on('2026-06-13T12:00:00Z', B), 'age.under18'); });
  await t('born on 29 February: 18 on 1 March of a year without one', async () => {
    const { ageNew } = await import('../worker/age.js'), on = (iso, b) => at(iso, async () => ageNew(b));
    is(await on('2026-02-28T09:00:00Z', '2008-02-29'), 'age.under18'); is(await on('2026-03-01T00:00:00Z', '2008-02-29'), ''); is(await on('2026-03-01T00:00:00Z', '2007-02-29'), 'age.ask', 'a day that never was'); });

  /* ---------- an account ---------- */
  await t('every route with a session is closed under 18 and with no date, but the named ones; the row says why', async () => {
    const W = await H.boot(), kid = W.user('kid', 'Kid', { bday: KID }), who = W.user('who', 'Who', { age: false }), grown = W.user('grown', 'Grown', { bday: ago(18) }), eve = W.user('eve', 'Eve', { bday: ago(18, 2) });
    const paths = { '/^avatar\\/.+$/': 'avatar/kid' }; let n = 0;
    for (const r of routeTable().filter(r => r.auth === 'user')) for (const m of r.methods) {
      const p = typeof r.path === 'string' ? r.path : paths[r.path] || String(r.path).replace(/^\/\^|\$\/$/g, '').replace(/\\\//g, '/').replace(/\(([a-z]+)\|[^)]*\)/, '$1').replace(/\(\[[^\]]*\]\{[^}]*\}\)/, 'x').replace(/\(\?:[^)]*\)\?/, '').replace(/\(\\d[^)]*\)/, '1');
      const open = r.ageOpen === true || (r.ageOpen || []).includes(m); if (open) continue;
      for (const [u, want] of [[kid, 'age.under18'], [who, 'age.ask'], [eve, 'age.under18']]) is(code(await W.call(m, p, m === 'GET' ? undefined : {}, u)), [403, want], m + ' ' + p); n++; }
    ok(n > 80, 'only ' + n + ' closed routes were asked'); is((await W.call('GET', 'feed', undefined, grown)).status, 200, '18 today');
    is(W.n, undefined); });
  await t('an account that turns out to be under 18: nothing is deleted, the copy can be taken, the account can be deleted; the date is not moved older by hand', async () => {
    const W = await H.boot(), u = W.user('kid', 'Kid'), st = { base: 0, enc: 'json', data: JSON.stringify({ profile: { name: 'Kid' } }) }; is((await W.call('POST', 'state', st, u)).status, 200);
    W.DB.db.prepare('UPDATE account_age SET born = ?, bday = ?').run(+KID.slice(0, 4), KID);
    is(code(await W.call('POST', 'state', Object.assign({}, st, { base: 1 }), u)), [403, 'age.under18']); is(JSON.parse((await W.call('GET', 'state', undefined, u)).data.data).profile.name, 'Kid', 'the copy');
    const r = (await W.call('POST', 'age', { decl: true, bday: ADULT }, u)).data; is([r.locked, r.bday, r.gate], [true, KID, 'age.under18']); is((await W.call('GET', 'age', undefined, u)).data.gate, 'age.under18');
    for (const [m, p] of [['GET', 'me'], ['GET', 'consents'], ['POST', 'auth/logout']]) is((await W.call(m, p, m === 'GET' ? undefined : {}, u)).status, 200, p);
    W.DB.db.prepare('UPDATE account_age SET born = 1990, bday = ?').run(ADULT); const v = W.user('b'); is((await W.call('GET', 'feed', undefined, v)).status, 200, 'corrected by us, it opens'); });
  await t('a year with no day: 19 this year is enough, 18 this year may still be 17 and the day is asked', async () => {
    const W = await H.boot(), y = new Date().getUTCFullYear(); for (const [n, want] of [[17, [403, 'age.under18']], [18, [403, 'age.ask']], [19, [200, undefined]]]) is(code(await W.call('GET', 'feed', undefined, W.user('y' + n, '', { born: y - n }))), want, String(n)); });
  await t('a stopped account is not called: no push goes to it, and a watch writes nothing into it', async () => {
    const got = [], W = await H.boot({ net: async u => { got.push(String(u)); return new Response('', { status: 201 }); }, env: {} }), { notify } = await import('../worker/push.js');
    const { garminProcess, garminTables } = await import('../worker/garmin.js'); await garminTables(W.env);
    for (const [h, o] of [['kid', { bday: KID }], ['grown', {}]]) { const u = W.user(h, h, o);
      W.DB.db.prepare("INSERT INTO garmin_connections (user_id, garmin_user_id, status, permissions, created_at, updated_at) VALUES (?, ?, 'active', '[\"HEALTH_EXPORT\",\"ACTIVITY_EXPORT\"]', 1, 1)").run(u.id, 'g-' + h);
      W.DB.db.prepare("INSERT INTO garmin_events (id, garmin_user_id, kind, ext_id, payload_hash, payload, received_at) VALUES (?, ?, 'daily', 'd', ?, ?, 1)").run('e-' + h, 'g-' + h, h, JSON.stringify({ calendarDate: '2026-12-01', steps: 4000 })); }
    await garminProcess(W.env, 'https://overhuman.app'); is(W.DB.db.prepare('SELECT u.handle FROM garmin_records r JOIN users u ON u.id = r.user_id').all().map(r => r.handle), ['grown']);
    /* A phone as a browser subscribes it: a real P-256 key, or nothing would be sent to anyone. */
    const k = require('crypto').generateKeyPairSync('ec', { namedCurve: 'P-256' }).publicKey.export({ format: 'jwk' }), key = Buffer.concat([Buffer.from([4]), Buffer.from(k.x, 'base64url'), Buffer.from(k.y, 'base64url')]).toString('base64url'), adult = W.user('later');
    is((await W.call('POST', 'push/sub', { sub: { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', expirationTime: null, keys: { p256dh: key, auth: require('crypto').randomBytes(16).toString('base64url') } } }, adult)).status, 200);
    const push = async () => { got.length = 0; await notify(W.env, adult.id, { kind: 'msg', title: 'A', body: 'b' }, 'https://overhuman.app'); return got.length; };
    is(await push(), 1, 'an adult is called'); W.DB.db.prepare('UPDATE account_age SET born = ?, bday = ? WHERE user_id = ?').run(+KID.slice(0, 4), KID, adult.id); is(await push(), 0, 'a stopped account is called'); });
  await t('the owner sees two bare numbers: accounts under 18 and accounts with no date, and nobody\'s name', async () => {
    const W = await H.boot(), me = W.owner('boss'), y = new Date().getUTCFullYear(); W.DB.db.prepare('UPDATE sessions SET created_at = ?').run(Date.now());      // the panel wants a recent sign-in
    W.user('kid_a', '', { bday: KID }); W.user('kid_b', '', { bday: ago(18, 1) }); W.user('kid_c', '', { born: y - 17 }); W.user('today_18', '', { bday: ago(18) }); W.user('year_18', '', { born: y - 18 }); W.user('who_a', '', { age: false }); W.user('who_b', '', { age: false });
    const r = await W.call('GET', 'admin/growth', undefined, me); is([r.status, r.data.ages], [200, { under18: 3, nodate: 2 }]); ok(!/kid_|who_/.test(JSON.stringify(r.data))); });

  /* ---------- the app ---------- */
  async function phone(W, o) {
    const sent = [], P = await boot(Object.assign({ lang: 'uk', seed: 'none', session: false, page: { viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true }, wire: pg => pg.route('**/api/**', async r => { const q = r.request(), u = new URL(q.url()), init = { method: q.method(), headers: q.headers() }, d = q.postData(); if (d != null && init.method !== 'GET') init.body = d; sent.push([init.method + ' ' + u.pathname.slice(5), d || '']);
      const s = await W.fetchRaw(new Request('https://overhuman.app' + u.pathname + u.search, init)), h = {}; s.headers.forEach((v, k) => { h[k] = v; }); await r.fulfill({ status: s.status, headers: h, body: Buffer.from(await s.arrayBuffer()) }); }) }, o));
    if (!P) { console.log('SKIP: playwright is not installed here'); process.exit(1); }
    P.sent = sent; P.sees = () => P.page.evaluate(() => { const e = document.querySelector('.signin'), a = document.querySelector('[data-age]'); return { at: a ? a.dataset.age : e ? 'signin' : 'app', fits: !e || e.scrollHeight <= innerHeight + 1, tabs: getComputedStyle(document.getElementById('tabbar')).display !== 'none', words: (e || document.body).innerText }; });
    P.code = async () => { await P.page.fill('#au_mail', MAIL); await P.page.click('#au_go'); await P.page.waitForSelector('#au_code'); await P.page.fill('#au_code', W.mail.last); };
    return P; }
  for (const lang of ['uk', 'en']) await t(lang + ': a new person, 18 and over: the date is asked in neutral words, read back, and becomes the profile\'s; the app opens', async () => {
    const W = await world(), P = await phone(W, { lang }), p = P.page; await P.code(); await p.waitForSelector('[data-age="ask"]');
    const s = await P.sees(); ok(!/1[2-9]|16|18|21/.test(s.words), 'the question says what it is compared with: ' + s.words); is([s.fits, s.tabs], [true, false]);
    await p.click('#age_next'); ok((await p.innerText('#au_msg')).length > 5, 'nothing chosen and nothing said'); await p.reload(); await p.waitForSelector('[data-age="ask"]', { timeout: 8000 });
    /* the real wheels, once: opened, one row turned, Done */
    await p.click('#dtb_age_bd'); is(await p.isVisible('#age_next'), false, 'two main buttons at a time'); await p.click('.dtw .k-btn, .dtw .btn'); ok(/^\d{4}-\d\d-\d\d$/.test(await p.inputValue('#age_bd')));
    await p.evaluate(() => { document.querySelector('#age_bd').value = '1990-05-01'; }); await p.click('#age_next'); ok(/1990/.test(await p.innerText('.signin h1'))); await p.click('.signin .k-btn:not(.primary)'); is(await p.inputValue('#age_bd'), '1990-05-01', 'Change keeps the date');
    await p.click('#age_next'); await p.click('#age_ok'); await p.waitForFunction(() => signedIn()); await p.waitForFunction(() => BDAY() === '1990-05-01', null, { timeout: 8000 }); is([(await P.sees()).at, W.n('users')], ['app', 1]); if (lang === 'en') ok(!/[А-Яа-яІіЇїЄєҐґ]/.test(s.words), s.words); is(P.errors, []); await P.close(); });
  for (const lang of ['uk', 'en']) await t(lang + ': under 18: the friendly stop; the date never leaves the phone, going back and reloading do not ask again, our letter does', async () => {
    const W = await world(), P = await phone(W, { lang }), p = P.page; await P.code(); await P.birthday(KID); await p.waitForSelector('[data-age="under"]'); await p.waitForTimeout(300);
    const s = await P.sees(); is([s.fits, s.tabs, W.n('users'), W.traces(MAIL)], [true, false, 0, []]); ok(!P.sent.some(x => x[1].includes(KID)), 'the date was sent'); if (lang === 'en') ok(!/[А-Яа-яІіЇїЄєҐґ]/.test(s.words), s.words);
    ok(!(await p.evaluate(() => JSON.stringify(ST))).includes(KID), 'the date is kept on the phone'); is(await p.evaluate(() => CL().email), '');
    await p.evaluate(() => { TAB = 'food'; NAV = []; render(); }); is((await P.sees()).at, 'under', 'a tab'); await p.reload(); await p.waitForTimeout(900); is((await P.sees()).at, 'under', 'a reload');
    /* somebody else's account on the same phone still opens; a second new one does not */
    await p.click('.signin-data'); await p.waitForFunction(() => !document.querySelector('[data-age]')); is((await P.sees()).at, 'signin'); await P.code(); await p.waitForSelector('[data-age="under"]'); await p.waitForTimeout(300); is([W.n('users'), W.traces(MAIL)], [0, []]);
    await p.evaluate(() => { const x = new URL(location.href); x.searchParams.set('dob', 'again'); location.href = x; }); await p.waitForFunction(() => document.querySelector('.signin #au_mail') && !location.search, null, { timeout: 15000 }); is([(await P.sees()).at, await p.evaluate(() => location.search)], ['signin', '']); is(P.errors, []); await P.close(); });
  await t('the stop ends by itself on the 18th birthday', async () => {
    const W = await world(), P = await phone(W), p = P.page; is(await p.evaluate(() => [ageAdultOn('2008-02-29'), ageAdultOn('2010-12-31')]), ['2026-02-29', '2028-12-31']);
    const see = d => p.evaluate(d => { CL().adultOn = d; render(); return !!document.querySelector('[data-age="under"]'); }, d), day = await p.evaluate(() => [today(), addDays(today(), 1)]); is([await see(day[1]), await see(day[0])], [true, false]); await P.close(); });
  await t('an account under 18: its data comes down whole, the account\'s copy joined with the phone\'s, and it is still there', async () => {
    const W = await H.boot(), u = W.user('kid', 'Kid'); await W.call('POST', 'state', { base: 0, enc: 'json', data: JSON.stringify({ v: 2, profile: { name: 'Kid' }, sessions: [{ id: 's-on-server', date: '2026-12-01', done: true, entries: [] }] }) }, u);
    W.DB.db.prepare('UPDATE account_age SET born = ?, bday = ?').run(+KID.slice(0, 4), KID);
    const P = await phone(W, { session: true, state: `CL().token=${JSON.stringify(u.token)};CL().user={id:'${u.id}',handle:'kid',name:'Kid'};CL().age={decl:true,born:1990,bday:'1990-05-01',at:1,store:null};` }), p = P.page;
    await p.reload(); await p.waitForSelector('[data-age="under"]', { timeout: 8000 }); const s = await P.sees(); is([s.fits, s.tabs], [true, false]);
    const [d] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }), p.click('#age_data')]); const file = JSON.parse(require('fs').readFileSync(await d.path(), 'utf8')); ok(file.sessions.some(x => x.id === 's-on-server'), 'the account\'s copy is not in the file'); ok(!file.cloud);
    await p.click('.signin-data'); await p.waitForSelector('#er_ask'); is(W.DB.db.prepare('SELECT COUNT(*) n FROM user_state').get().n, 1); is(P.errors, []); await P.close(); });
  await t('an account with no date of birth: asked before anything, then in; one with the date already in the profile is not asked', async () => {
    const W = await H.boot(), S = u => `CL().token=${JSON.stringify(u.token)};CL().user={id:'${u.id}',handle:'x',name:'X'};delete CL().age;`;
    const a = W.user('a', 'A', { age: false }), P = await phone(W, { session: true, state: S(a) }); await P.page.reload(); await P.page.waitForSelector('[data-age="ask"]', { timeout: 8000 }); is((await P.sees()).tabs, false);
    await P.birthday(ADULT); await P.page.waitForFunction(() => !document.querySelector('[data-age]') && BDAY() === '1990-05-01', null, { timeout: 8000 }); is((await W.call('GET', 'feed', undefined, a)).status, 200); await P.close();
    const b = W.user('b', 'B', { age: false }), Q = await phone(W, { session: true, state: S(b) + `ST.profile.born=1990;ST.profile.bday='${ADULT}';` }); await Q.page.reload(); await Q.page.waitForFunction(() => CL().age, null, { timeout: 8000 }); await Q.page.waitForTimeout(300); is((await Q.sees()).at, 'app'); is((await W.call('GET', 'feed', undefined, b)).status, 200); await Q.close(); });
  await t('what was logged before the date was asked is not lost: it waits on the phone while the question is open and reaches the account once it is answered', async () => {
    const W = await H.boot(), u = W.user('a', 'A', { age: false }), P = await phone(W, { session: true, seed: 'lifter', state: `CL().token=${JSON.stringify(u.token)};CL().user={id:'${u.id}',handle:'a',name:'A'};delete CL().age;CL().rev=0;CL().consent={sync:{granted:true,at:Date.now(),v:CONSENT_V.sync},ai:{granted:false,at:Date.now(),v:'1'}};ST.profile.bday='';ST.profile.born=null;` }), p = P.page;
    await p.reload(); await p.waitForSelector('[data-age="ask"]', { timeout: 8000 }); await p.evaluate(() => { ST.sessions.push(Object.assign({}, ST.sessions[0], { id: 'logged-while-asked', date: today() })); save(); return syncNow(true); });
    const rows = () => W.DB.db.prepare('SELECT COUNT(*) n FROM user_state').get().n, n = await p.evaluate(() => ST.sessions.length); is([rows(), n > 1], [0, true], 'the copy went without a date');
    await P.birthday(ADULT); const copy = async () => { const r = (await W.call('GET', 'state', undefined, u)).data; return r && r.data ? JSON.parse(r.enc === 'gzip64' ? require('zlib').gunzipSync(Buffer.from(r.data, 'base64')).toString() : r.data) : {}; };
    let st = {}; for (let i = 0; i < 60 && !(st.profile && st.profile.bday); i++) { await p.waitForTimeout(250); st = await copy(); }
    is([st.sessions.length, st.sessions.some(x => x.id === 'logged-while-asked'), st.profile.bday], [n, true, ADULT]); await P.close(); });
  await t('a phone with records and no account is left as it was: 17 in the profile, and the sign-in screen as always', async () => {
    const W = await world(), P = await phone(W, { seed: 'lifter', state: `ST.profile.born=${+ago(17).slice(0, 4)};ST.profile.bday='${ago(17)}';` }), n = await P.page.evaluate(() => ST.sessions.length); is((await P.sees()).at, 'signin'); ok(n > 0); is(await P.page.evaluate(() => ST.sessions.length), n); await P.close(); });

  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
