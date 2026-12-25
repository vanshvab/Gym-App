/* Signing in only fills what is empty (Ivan, 24 Dec: «Якщо вже дані заповнені, і людина входить іншим методом, вони не
   мають змінюватись, лише доповнюватись»). The code from the letter, Apple and Google, in all six orders, into a profile
   that is full, half full with fields cleared on purpose, or empty, on one phone and on two. The running app
   (test/probe.js), the real Worker (test/worker-harness.js), a stood-in Apple and Google.

   What is expected is written here from the rule, not read off the app: a filled field stays, a field cleared on purpose
   stays cleared, an empty one takes the first answer offered, and it is one account all along.

     node test/signin-fills-only.test.js                                                                          */
const { boot } = require('./probe.js'), H = require('./worker-harness.js'), { apple, WEB_SECRETS, ISS } = require('./apple-stand.js');
let pass = 0, fail = 0;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), MAIL = 'ola@example.no', SITE = 'https://overhuman.app';
const PIC = require('fs').readFileSync(__dirname + '/fixtures/avatar-256.jpg'), GPIC = 'data:image/jpeg;base64,' + PIC.toString('base64'), OWN = 'data:image/jpeg;base64,AAAA';
const ORDERS = [['letter', 'apple', 'google'], ['letter', 'google', 'apple'], ['apple', 'letter', 'google'], ['apple', 'google', 'letter'], ['google', 'letter', 'apple'], ['google', 'apple', 'letter']];
/* What the account holds before the first sign-in here. The defaults (kg, dark) are answers too once a person lives with them. */
const HAS = {
  full: { name: 'Olli', avatar: OWN, height: 180, lang: 'uk', unit: 'kg', theme: 'dark', kcal: 2400, sports: ['run'], plan: ['Old plan'], bw: [80] },
  part: { name: 'Olli', avatar: '', height: null, lang: 'uk', unit: 'kg', theme: 'dark', kcal: 0, sports: [], plan: [], bw: [80] },      // photo, height, target and sports cleared on purpose
  none: null };
/* What a new phone was told before anybody signed in on it. */
const PHONE = { name: 'Typed Here', height: 199, lang: 'en', unit: 'lb', theme: 'light', kcal: 1111, sports: ['swim'], plan: ['Phone plan'], bw: [99] };
const FIELDS = `[ST.profile.name||'',ST.profile.avatar||'',ST.profile.height||null,ST.settings.lang,ST.settings.unit,ST.settings.theme,(ST.food.goals||{}).kcal||0,ST.profile.sports||[],ST.mesos.map(m=>m.name).sort(),(ST.profile.bw||[]).map(x=>x.kg).sort()]`;
const row = h => [h.name, h.avatar || '', h.height, h.lang, h.unit, h.theme, h.kcal, h.sports, h.plan, h.bw];
const tell = h => { ST.profile.name = h.name; ST.profile.height = h.height; if (h.avatar) ST.profile.avatar = h.avatar; ST.settings.lang = h.lang; ST.settings.unit = h.unit; ST.settings.theme = h.theme;
  ST.food.goals.kcal = h.kcal; ST.profile.sports = h.sports; h.plan.forEach(n => ST.mesos.push({ id: 'm-' + n, name: n, weeks: 4, days: [], active: false, start: '2026-01-05' })); h.bw.forEach(k => ST.profile.bw.push({ id: 'b' + k, d: '2026-01-0' + (k % 9 + 1), kg: k })); save(); };

async function world() {
  const A = apple(), mail = {}, codes = {}, b = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const net = async (u, i) => { u = String(u);
    if (u.includes('api.resend.com')) { const m = JSON.parse(i.body); mail.last = (m.text || m.html).match(/\b\d{6}\b/)[0]; return new Response('{"id":"1"}'); }
    if (u === 'https://oauth2.googleapis.com/token') return new Response(JSON.stringify({ id_token: 'e30.' + b({ iss: 'https://accounts.google.com', aud: 'gid', exp: Date.now() / 1000 + 3600, sub: 'g1', email: MAIL, email_verified: true, name: 'Ola Google', picture: 'https://lh3.googleusercontent.com/a/x=s96-c' }) + '.x' }));
    if (u.startsWith('https://lh3.')) return new Response(PIC);
    return A.net(u, i); };
  const W = await H.boot({ net, env: Object.assign({}, WEB_SECRETS, { GOOGLE_CLIENT_ID: 'gid', GOOGLE_CLIENT_SECRET: 'gs', RESEND_API_KEY: 're', MAIL_FROM: 'x@y.no' }) });
  const raw = (p, o) => W.fetchRaw(new Request(SITE + p, o)), back = r => new URL(r.headers.get('location')).searchParams.get('signin'), pin = r => r.headers.getSetCookie().map(c => c.split(';')[0]).join('; ');
  W.door = { letter: async () => { await W.call('POST', 'auth/request', { email: MAIL }); return ['auth/verify', { email: MAIL, code: mail.last }]; },
    google: async () => { const r = await raw('/api/auth/google/start'), to = new URL(r.headers.get('location')); return ['auth/exchange', { code: back(await raw('/api/auth/google/callback?code=c&state=' + to.searchParams.get('state'), { headers: { cookie: pin(r) } })) }]; },
    apple: async () => { const r = await raw('/api/auth/apple/start'), f = A.page(r.headers.get('location'), 'a1', { email: MAIL }, { form: { user: JSON.stringify({ name: { firstName: 'Ola', lastName: 'Apple' }, email: MAIL }) } });
      return ['auth/exchange', { code: back(await raw('/api/auth/apple/callback', { method: 'POST', body: String(f), headers: { 'content-type': 'application/x-www-form-urlencoded', origin: ISS, cookie: pin(r) } })) }]; } };
  W.phone = async () => { const P = await boot({ lang: 'en', seed: 'none', session: false, wire: pg => pg.route('**/api/**', async r => { const q = r.request(), u = new URL(q.url()), init = { method: q.method(), headers: q.headers() }, d = q.postDataBuffer(); if (d != null && init.method !== 'GET') init.body = d;
      const s = await raw(u.pathname + u.search, init), h = {}; s.headers.forEach((v, k) => { h[k] = v; }); await r.fulfill({ status: s.status, headers: h, body: Buffer.from(await s.arrayBuffer()) }); }) });
    if (!P) { console.log('SKIP: playwright is not installed here'); process.exit(1); }
    await P.page.evaluate(() => { photoCheck = async () => ({ verdict: 'skip' }); });
    P.enter = async way => { const [path, body] = await W.door[way]();
      await P.page.evaluate(async ([path, body]) => { const r = await api(path, { method: 'POST', body }); await api('consents', { method: 'POST', body: { sync: true } }).catch(() => {}); authLanded(r); }, [path, body]);
      await P.page.waitForFunction(() => CL().rev > 0 && !SYNCING && !LANDING && !CL().named && !CL().photoIn, null, { timeout: 15000 }); await P.page.waitForTimeout(250); await P.page.evaluate(() => syncNow(true)); };
    P.has = () => P.page.evaluate(FIELDS); W.open.push(P); return P; };
  W.open = [];
  return W;
}

/* The rule, field by field: what was there wins; what was cleared on purpose stays so; otherwise what is offered. */
const LEN = ['name', 'photo', 'height', 'language', 'units', 'theme', 'target', 'sports', 'programmes', 'weigh-ins'];
const diff = (got, want) => LEN.map((n, i) => same(got[i], want[i]) ? '' : n + ' ' + JSON.stringify(got[i]).slice(0, 60) + ' not ' + JSON.stringify(want[i]).slice(0, 60)).filter(Boolean).join('; ');
/* Records are added to, never taken away: a phone's own programme and weigh-ins join the account's. */
const joined = (h, p) => row(Object.assign({}, h, { plan: h.plan.concat(p.plan).sort(), bw: h.bw.concat(p.bw).sort() }));

async function run(order, fill, phones) { const W = await world(); try { return await steps(W, order, fill, phones); } finally { await Promise.all(W.open.map(P => P.close())); } }
async function steps(W, order, fill, phones) {
  const u = W.user('ola'), bad = []; W.DB.db.prepare('UPDATE users SET name = NULL').run();
  const say = (step, d) => { if (d) bad.push(step + ': ' + d); };
  const open = W.open, A = await W.phone(); let has = HAS[fill];
  /* The account's life before: another phone of theirs, by letter, and what it cleared on purpose. */
  if (has) { const O = await W.phone(); await O.enter('letter'); await O.page.evaluate(tell, HAS.full); await O.page.evaluate(() => syncNow(false));
    if (fill === 'part') { await O.page.evaluate(() => { ST.profile.avatar = null; ST.profile.height = null; ST.food.goals.kcal = 0; ST.profile.sports = []; save(); dropRec('meso', 'm-Old plan'); ST.mesos = []; save(); }); await O.page.evaluate(() => syncNow(false)); }
    say('before', diff(await O.has(), row(has))); }
  let want = null;
  for (let i = 0; i < 3; i++) {
    let P = A;
    if (phones === 2 && i === 1) { P = await W.phone(); await P.page.evaluate(tell, PHONE); }
    await P.enter(order[i]); const got = await P.has();
    if (!want) want = has ? row(has) : got;                                     // an empty account takes what the first door offers
    if (P !== A && i === 1) want = has ? joined(has, PHONE) : [want[0] || 'Typed Here', want[1], ...row(PHONE).slice(2, 5), want[5], ...row(PHONE).slice(6)];     // the first phone said its theme (test/probe.js)
    if (!has && i === 0) say('first door', order[0] === 'letter' ? (got[0] || got[1] ? 'filled from nowhere' : '') : got[0] !== (order[0] === 'apple' ? 'Ola Apple' : 'Ola Google') || (order[0] === 'google') !== (got[1] === GPIC) ? 'name ' + got[0] + ', photo ' + got[1].length : '');
    if (!has) { if (!want[0]) want[0] = got[0]; if (!want[1] && order[i] === 'google') want[1] = GPIC; }      // the rest of the profile fills as doors offer it
    if (!has && i === 1 && P !== A) want[3] = got[3];                          // the language of an untouched account: either phone's
    say(order[i] + (P === A ? '' : ' (second phone)'), diff(got, want));
    /* The session ends by itself; what is on the phone stays. */
    if (phones === 1) await P.page.evaluate(() => { CL().token = null; save(); });
  }
  if (phones === 2) { await A.page.evaluate(() => syncNow(true)); const B = open[open.length - 1]; await B.page.evaluate(() => syncNow(true)); await A.page.evaluate(() => syncNow(true)); say('both phones agree', diff(await A.has(), await B.has())); }
  const n = W.DB.db.prepare('SELECT (SELECT COUNT(*) FROM users) u, (SELECT COUNT(*) FROM identities) i, (SELECT email FROM users) e').get(); say('accounts', same([n.u, n.i, n.e], [1, 2, MAIL]) ? '' : JSON.stringify(n));
  for (const P of open) if (P.errors.length) say('errors', P.errors.join('; '));
  return bad;
}
const NAME = { full: 'a full profile', part: 'half of it, the rest cleared on purpose', none: 'an empty account' };
(async () => {
  const jobs = []; for (const phones of [1, 2]) for (const fill of ['full', 'part', 'none']) for (const o of ORDERS) jobs.push([o, fill, phones]);
  const arg = process.argv[2] || '', part = arg.match(/^#(\d)$/), WAYS = 4;
  if (!arg) {                  // the stood-in network is one a process (test/worker-harness.js), so the cases run in a few
    const { spawn } = require('child_process'), out = await Promise.all(Array.from({ length: WAYS }, (_, k) => new Promise(f => { let o = ''; const c = spawn(process.execPath, [__filename, '#' + k]); c.stdout.on('data', d => { o += d; }); c.stderr.on('data', d => { o += d; }); c.on('close', () => f(o)); })));
    const lines = out.join('\n').split('\n').filter(l => /^(PASS|FAIL|SKIP)/.test(l)); console.log(lines.join('\n')); pass = lines.filter(l => /^PASS/.test(l)).length; fail = jobs.length - pass;
    if (lines.length !== jobs.length) console.log(out.join('\n').slice(-1500));
  } else for (const j of jobs.filter((x, i) => part ? i % WAYS === +part[1] : (x[0].join('-') + ' ' + x[1] + ' ' + x[2]).includes(arg))) {
    let bad; try { bad = await run(...j); } catch (e) { bad = [String(e && e.message).split('\n')[0]]; }
    const n = j[0].join(', then ') + ': ' + NAME[j[1]] + ', ' + (j[2] === 1 ? 'one phone' : 'two phones');
    if (bad.length) { fail++; console.log('FAIL ' + n + ': ' + bad.join(' | ')); } else { pass++; console.log('PASS ' + n); } }
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
