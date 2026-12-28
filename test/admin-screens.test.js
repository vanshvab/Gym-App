/* OVERHUMAN — the owner's admin panel, drawn in the running app against the
   real Worker (ui/screen-admin.js ↔ worker/admin.js).

   Ivan, 14 Dec: «мені в профілі треба окрема адмін панель де я бачу все та всіх»;
   the pictures he approved on 21 Dec: «Все гарно, мені все подобається».

   The page boots through test/probe.js; every request it makes to /api/ is
   answered by worker/index.js over the real schema.sql (test/worker-harness.js),
   so the screens read the answers the server really gives, and the gate is the
   real one. What is held:
   - an ordinary account never sees the Admin row, even signed in;
   - the owner does, and every admin screen draws on the kit with nothing
     wider than the phone and no page error;
   - a session too old for the panel shows "sign in again", not a blank;
   - the note on the reason screen survives a tap on a reason (a redraw);
   - nothing of a health read or its note reaches storage: after a reload the
     summary is gone and the note is nowhere in localStorage;
   - Back from a person returns to People. */
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const { boot: probe } = require('./probe.js');
const { boot: worker, ROOT } = require('./worker-harness.js');
const crypto = require('crypto');

let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++; } catch (e) { console.log('FAIL ' + n + ': ' + (e && e.message)); fail++; } }
function ok(c, m) { if (!c) throw new Error(m || 'not true'); }
function is(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)); }

/* A synced copy made of the owner's real exports (as test/worker-admin-gate.test.js). */
function realState() {
  const csv = fs.readFileSync(path.join(ROOT, 'test', 'fixtures', 'real', 'hevy-ivan-anon.csv'), 'utf8').trim().split('\n').slice(1);
  const cells = l => { const o = []; let c = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { o.push(c); c = ''; } else c += ch; } o.push(c); return o; };
  const MON = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };
  const by = {};
  csv.forEach(l => { const c = cells(l); const k = c[1]; const [dd, mm, yy] = c[1].split(',')[0].split(' ');
    const s = by[k] || (by[k] = { id: 'h' + Object.keys(by).length, date: yy + '-' + MON[mm] + '-' + dd.padStart(2, '0'), dayName: c[0], entries: [] });
    let e = s.entries.find(x => x.exId === c[4]); if (!e) s.entries.push(e = { exId: c[4], sets: [] });
    e.sets.push({ w: +c[9] || 0, reps: +c[10] || 0 }); });
  const tape = JSON.parse(fs.readFileSync(path.join(ROOT, 'test', 'fixtures', 'real', 'tape-ivan.json'), 'utf8'));
  return { sessions: Object.values(by), profile: { ms: tape.ms, bw: [] }, food: { log: [] }, water: { log: {} } };
}

(async () => {
  /* Letters leave through the harness's network: the sign-in code is read off the subject, as Ivan reads it
     off the notification (worker/index.js sendLetter → Resend). Nothing else is reachable. */
  const letters = [];
  const W = await worker({ env: { RESEND_API_KEY: 're_test', MAIL_FROM: 'OVERHUMAN <no-reply@overhuman.app>' }, net: async (url, init) => {
    if (String(url) !== 'https://api.resend.com/emails') throw new Error('network unavailable in tests');
    letters.push(JSON.parse(init.body));
    return new Response(JSON.stringify({ id: 'm' + letters.length }), { status: 200, headers: { 'content-type': 'application/json' } });
  } });
  const owner = W.owner('ivan', 'Ivan');
  W.DB.db.prepare('UPDATE sessions SET created_at = ? WHERE user_id = ?').run(Date.now(), owner.id);
  const pia = W.user('pia', 'Pia');
  const plain = W.user('ola', 'Ola');
  W.DB.db.prepare('UPDATE users SET created_at = ?, last_seen = ?').run(Date.now() - 3 * 864e5, Date.now() - 36e5);
  const st = realState(), gz = zlib.gzipSync(Buffer.from(JSON.stringify(st))).toString('base64');
  W.DB.db.prepare("INSERT INTO user_state (user_id, rev, enc, parts, bytes, updated_at) VALUES (?, 3, 'gzip64', 1, ?, ?)").run(pia.id, gz.length, Date.now());
  W.DB.db.prepare('INSERT INTO user_state_parts (user_id, part, data) VALUES (?, 0, ?)').run(pia.id, gz);
  const sessions = Object.keys(st.sessions).length;

  /* Every /api/ request of the page is answered by the real Worker, wired before the page opens (test/probe.js o.wire). */
  const wire = page => page.route('**/api/**', async route => {
    const rq = route.request(), u = new URL(rq.url());
    const init = { method: rq.method(), headers: Object.fromEntries(Object.entries(rq.headers()).filter(([k]) => /^(authorization|content-type)$/i.test(k))) };
    if (!/^(GET|HEAD)$/.test(init.method)) init.body = rq.postData() || undefined;
    const res = await W.fetchRaw(new Request('https://overhuman.app' + u.pathname + u.search, init));
    await route.fulfill({ status: res.status, headers: Object.fromEntries(res.headers.entries()), body: Buffer.from(await res.arrayBuffer()) });
  });
  const P = await probe({ lang: 'uk', seed: 'none', wire });
  if (!P) { console.log('SKIP: playwright is not installed here'); process.exit(1); }
  const pg = P.page;
  const signIn = who => pg.evaluate(w => { CL().token = w.token; CL().user = { id: w.id, handle: w.handle }; }, who);
  const open = async (js) => { await pg.evaluate(new Function(js)); await pg.waitForTimeout(600); await pg.evaluate(() => render()); await pg.waitForTimeout(150); };
  const adminRowThere = () => pg.evaluate(() => !!document.querySelector('.k-row[onclick="go(\'admin\')"]'));
  const adminRows = () => pg.evaluate(() => document.querySelectorAll('[onclick="go(\'admin\')"]').length);
  /* The server's answer to "is this the owner", however long it takes: Settings starts the probe. */
  const asked = async () => { await pg.waitForFunction(() => ADM_OWNER !== null, null, { timeout: 15000 }); await pg.evaluate(() => render()); };
  const wide = () => pg.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 0.5);

  await t('an ordinary account signed in never sees the Admin row', async () => {
    await signIn(plain);
    await open("NAV=[];TAB='me';go('settings')"); await asked();
    ok(await pg.evaluate(() => ADM_OWNER === false), 'the server was not asked, or said owner');
    is(await adminRows(), 0, 'Admin in Settings for an ordinary account');
    await open("NAV=[];TAB='me'");
    is(await adminRows(), 0, 'Admin on More for an ordinary account');
    await open("NAV=[];TAB='me';go('setId')");
    is(await adminRows(), 0, 'Admin in Settings › Profile for an ordinary account');
    /* and typing the screen by hand shows no data: the server answers 404 */
    await open("go('admin')");
    ok(await pg.evaluate(() => !!document.querySelector('.k-screen button[onclick="signOutAsk()"]')), 'no "sign in again" on a refused panel');
    ok(!(await pg.evaluate(() => document.querySelector('.k-tgrid'))), 'tiles drawn for a non-owner');
  });

  await pg.reload({ waitUntil: 'load' });
  await pg.waitForFunction(() => typeof render === 'function');

  await t('the owner sees the row in Settings', async () => {
    await signIn(owner);
    await open("NAV=[];TAB='me';go('settings')"); await asked();
    ok(await adminRowThere(), 'no Admin row for the owner');
  });
  await t('only the owner has a separate Admin card between Profile and Training', async () => {
    const between = () => pg.evaluate(() => {
      const profile = document.querySelector('#p_me').closest('.k-group');
      const training = document.querySelector('#p_train').closest('.k-group');
      const next = profile.nextElementSibling;
      return [next === training, next.querySelectorAll('.st-admin').length, next.nextElementSibling === training];
    });
    is(await between(), [false, 1, true]);
    await signIn(plain);
    await open("NAV=[];TAB='me';go('settings')"); await asked();
    is(await between(), [true, 0, false]);
    is(await adminRows(), 0);
    await signIn(owner);
    await open("NAV=[];TAB='me';go('settings')"); await asked();
  });
  await t('every admin screen draws on the kit, nothing wider than the phone, no page error', async () => {
    const screens = [
      ["go('admin')", '.k-tgrid'], ["go('adminPeople')", '.k-chips'], ["go('adminPerson',{id:'" + pia.id + "'})", '.k-tgrid'],
      ["go('adminWhy',{id:'" + pia.id + "',m:'health'})", '#adm_note'], ["go('adminLog')", '.k-list'], ["go('adminPro')", '.swrow'], ["go('adminVoice')", '#vt_go'],
      ["go('adminSec',{s:'sync'})", '.k-list'], ["go('adminSec',{s:'ai'})", '.k-list'], ["go('adminSec',{s:'garmin'})", '.k-list'],
      ["go('adminSec',{s:'push'})", '.k-list'], ["go('adminSec',{s:'locations'})", '.k-list'],
    ];
    for (const [js, sel] of screens) {
      await open(js);
      ok(await pg.evaluate(s => !!document.querySelector('.k-screen ' + s), sel), js + ': ' + sel + ' not drawn');
      ok(!(await wide()), js + ': wider than the phone');
    }
    is(P.errors, [], 'page errors');
    /* The overview's numbers are the server's: three accounts. */
    await open("go('admin')");
    is(await pg.evaluate(() => document.querySelector('[data-metric="adm-acc"] .k-tlv').dataset.value), '3', 'accounts tile');
  });

  await t('Back from a person returns to People', async () => {
    await open("NAV=[];go('admin');go('adminPeople')");
    await open("go('adminPerson',{id:'" + pia.id + "'})");
    await pg.evaluate(() => navBack()); await pg.waitForTimeout(300);
    is(await pg.evaluate(() => NAV[NAV.length - 1].screen), 'adminPeople');
  });

  await t('the note survives a tap on a reason; a health read opens with legal, and nothing of it is stored', async () => {
    await open("NAV=[];go('adminPerson',{id:'" + pia.id + "'});go('adminWhy',{id:'" + pia.id + "',m:'health'})");
    await pg.fill('#adm_note', 'лист 21.12 тест');
    await pg.evaluate(() => document.querySelectorAll('.k-screen .k-list')[0].querySelectorAll('.k-row')[1].click());   // Required by law
    await pg.waitForTimeout(200);
    is(await pg.evaluate(() => document.querySelector('#adm_note').value), 'лист 21.12 тест', 'the typed note after the redraw');
    await pg.evaluate(() => document.querySelector('.k-bar button').click());
    await pg.waitForFunction(() => NAV[NAV.length - 1].screen === 'adminData', null, { timeout: 5000 });
    await pg.evaluate(() => render());
    const n = await pg.evaluate(() => ADMH.data.lists.sessions.n);
    is(n, sessions, 'workouts counted from the real copy');
    const row = W.DB.db.prepare("SELECT scope, reason, note, target_id FROM admin_access WHERE scope = 'health'").get();
    is({ ...row }, { scope: 'health', reason: 'legal', note: 'лист 21.12 тест', target_id: pia.id }, 'the log row');
    const stored = await pg.evaluate(() => JSON.stringify(Object.assign({}, localStorage)));
    ok(stored.indexOf('лист 21.12') < 0, 'the note reached localStorage');
    ok(!/"lists":\{"sessions"/.test(stored), 'the summary reached localStorage');
    await pg.reload({ waitUntil: 'load' });
    await pg.waitForFunction(() => typeof render === 'function');
    is(await pg.evaluate(() => ADMH), null, 'the summary outlived a reload');
    ok(!(await pg.evaluate(() => JSON.stringify(Object.assign({}, localStorage)))).includes('лист 21.12'), 'the note after a reload');
  });

  /* Ivan, 22 Dec: «Я буду бачити весь список, що входить в Pro, і якщо щось що не входить, я виключу звідти» */
  await t('What Pro contains: every item of the server has its own words and a switch; a tap is stored, and a refusal puts it back', async () => {
    await open("NAV=[];go('admin');go('adminPro')");
    await pg.waitForSelector('.swrow');
    const view = () => pg.evaluate(() => [...document.querySelectorAll('.swrow')].map(b => [b.querySelector('.swl').innerText, b.querySelector('.swsub').innerText, b.getAttribute('aria-checked')]));
    const items = (await W.call('GET', 'admin/pro/items', undefined, owner)).data.items, v = await view();
    is(v.length, items.length, 'rows'); is(v.filter(x => x[2] !== 'true').length, 0);
    ok(!v.some(x => items.some(i => i.k === x[0])), 'an item is shown by its code: ' + JSON.stringify(v));
    is(v.filter(x => /\d/.test(x[1])).map(x => x[1].match(/\d/)[0]), ['1', '5', '5', '5', '2', '5', '3', '2'], 'the numbers');
    const at = items.findIndex(i => i.k === 'label'), tap = () => pg.evaluate(n => document.querySelectorAll('.swrow')[n].click(), at);
    await tap(); await pg.waitForFunction(n => document.querySelectorAll('.swrow')[n].getAttribute('aria-checked') === 'false', at);
    for (let i = 0; i < 100 && !W.DB.db.prepare("SELECT 1 FROM pro_switch WHERE k='label' AND pro=0").get(); i++) await pg.waitForTimeout(50);
    is({ ...W.DB.db.prepare("SELECT k, pro FROM pro_switch").get() }, { k: 'label', pro: 0 });
    W.DB.db.exec("CREATE TRIGGER no_switch BEFORE UPDATE ON pro_switch BEGIN SELECT RAISE(ABORT,'down'); END");
    await pg.waitForTimeout(300); await tap();
    await pg.waitForFunction(() => document.querySelector('#toast, .toast'), null, { timeout: 5000 }).catch(() => {});
    await pg.waitForFunction(n => document.querySelectorAll('.swrow')[n].getAttribute('aria-checked') === 'false', at, { timeout: 5000 });
    W.DB.db.exec('DROP TRIGGER no_switch');
    await pg.evaluate(() => { delete ADMC['pro/items'] }); await open("NAV=[];go('admin');go('adminPro')"); await pg.waitForSelector('.swrow');
    is((await view()).map(x => x[2]).indexOf('false'), at, 'read back from the server');
    await pg.reload({ waitUntil: 'load' }); await pg.waitForFunction(() => typeof render === 'function');   // the next cases start with nothing held
  });

  const old = () => W.DB.db.prepare('UPDATE sessions SET created_at = ? WHERE user_id = ?').run(Date.now() - 13 * 36e5, owner.id);
  const tiles = () => pg.evaluate(() => !!document.querySelector('.k-screen .k-tgrid'));
  const asksCode = () => pg.evaluate(() => !!document.querySelector('.k-screen button[onclick="admCodeSend(this)"]'));

  await t('a session older than 12 hours asks for a code, not a sign-out', async () => {
    await signIn(owner);
    old();
    await open("NAV=[];go('admin')");
    ok(await asksCode(), 'no "Send code" on a stale session');
    ok(!(await tiles()), 'tiles drawn on a stale session');
    ok(!(await pg.evaluate(() => document.querySelector('.k-screen button[onclick="signOutAsk()"]'))), 'the owner is sent to a sign-out');
  });

  /* What Ivan saw, 21 Dec: «пише sign in again… sign out… sign in again. Це та сама інформація». The 404
     of the old session was cached on the page, and so was "asked already": a new sign-in on the same page
     still drew "sign in again". Put the cache back (no admAccount) and this fails. */
  await t('after signing in again the admin panel opens instead of asking to sign in again', async () => {
    old();
    await open("NAV=[];go('admin')");
    ok(await asksCode(), 'the stale state was not drawn first');
    /* signed in again on the same page: a new session of the same account, made now */
    const token = crypto.randomBytes(32).toString('hex');
    W.DB.db.prepare('INSERT INTO sessions (token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)')
      .run(crypto.createHash('sha256').update(token).digest('hex'), owner.id, Date.now(), Date.now() + 1e10);
    await signIn({ token, id: owner.id, handle: owner.handle });
    await open("NAV=[];go('admin')");
    ok(await tiles(), 'the panel still asks to sign in again after a new sign-in');
    ok(await pg.evaluate(() => ADM_OWNER && ADM_OWNER.until > Date.now()), 'the owner flag of the old session was kept');
  });

  await t('the code to his own address opens the panel in one step, on the same account, and ends the old session', async () => {
    await signIn(owner);
    old();
    await open("NAV=[];go('admin')");
    const before = await pg.evaluate(() => ({ tok: CL().token, id: CL().user.id }));
    await pg.evaluate(() => document.querySelector('.k-screen button[onclick="admCodeSend(this)"]').click());
    await pg.waitForFunction(() => NAV[NAV.length - 1].screen === 'adminCode', null, { timeout: 5000 });
    is(letters.length && letters[letters.length - 1].to, [owner.handle + '@example.no'], 'the letter went to');
    const code = String(letters[letters.length - 1].subject).match(/\d{6}/)[0];
    await pg.fill('#adm_code', code);
    await pg.evaluate(() => document.querySelector('.k-bar button').click());
    await pg.waitForFunction(() => NAV[NAV.length - 1].screen === 'admin', null, { timeout: 5000 });
    await pg.waitForTimeout(600); await pg.evaluate(() => render()); await pg.waitForTimeout(150);
    ok(await tiles(), 'the panel did not open after the code');
    const after = await pg.evaluate(() => ({ tok: CL().token, id: CL().user.id }));
    is(after.id, before.id, 'the account');
    ok(after.tok !== before.tok, 'the session was not replaced');
    await W.settle();
    const me = await W.fetchRaw(new Request('https://overhuman.app/api/me', { headers: { authorization: 'Bearer ' + before.tok } }));
    is(me.status, 401, 'the old session still works');
    /* and the row says how long it opens for */
    await open("NAV=[];TAB='me';go('settings')");
    ok(await pg.evaluate(() => /11|12/.test(document.querySelector('.k-row[onclick="go(\'admin\')"] .k-sub').textContent)), 'no hours on the row');
  });

  /* Ivan, 22 Dec: «з профайлу тоді його треба прибрати, щоб в якомусь одному місці воно було. Навіщо воно в двох
     місцях?» · «адмін лише в мене повинен бути». */
  await t('the owner sees Admin once in Settings and Back from it returns to Settings', async () => {
    await open("NAV=[];TAB='me'");
    is(await adminRows(), 0, 'Admin rows on More');
    await open("go('settings')");
    is(await adminRows(), 1, 'Admin rows in Settings');
    await open("NAV=[];TAB='me';go('settings');go('setId')");
    ok(await pg.evaluate(() => !!document.querySelector('.setpage #p_n')), 'Settings › Profile was not drawn');
    is(await adminRows(), 0, 'Admin rows in Settings › Profile');
    await open("NAV=[];TAB='me';go('settings')");
    await pg.evaluate(() => document.querySelector('[onclick="go(\'admin\')"]').click());
    await pg.waitForTimeout(300);
    is(await pg.evaluate(() => NAV[NAV.length - 1].screen), 'admin', 'the row opens');
    await pg.evaluate(() => navBack()); await pg.waitForTimeout(300);
    is(await pg.evaluate(() => [NAV.map(x=>x.screen), TAB, !!document.querySelector('#p_me')]), [['settings'], 'me', true], 'Back from Admin');
  });

  /* CI, 22 Dec (account-one-place, after #320): the session ended while the panel was open, the panel was
     drawn again signed out, and its "Sign in again" was a Sign out — for someone no longer signed in, and a
     second Sign out besides Profile's (Ivan, 21 Dec: «sign out … повинен бути лише в кабінеті в профайлі»). */
  await t('the session ends on the panel: the sign-in screen, no panel and nothing that signs out', async () => {
    await open("NAV=[];go('admin')");
    await pg.evaluate(() => { CL().token = null; CL().user = null; });
    await open("render()");
    ok(!(await tiles()), 'tiles drawn signed out');
    ok(!(await pg.evaluate(() => document.querySelector('.k-screen button[onclick="signOutAsk()"]'))), 'a Sign out on the panel for someone signed out');
    ok(await pg.evaluate(() => !!document.querySelector('.signin #au_mail')), 'no way to sign in from the panel');
  });

  await t('a signed-out person never sees the Admin row, on More or in Settings › Profile', async () => {
    await pg.evaluate(() => { CL().token = null; CL().user = null; });
    await open("NAV=[];TAB='me'");
    ok(await pg.evaluate(() => !!document.querySelector('.signin')), 'the sign-in screen was not drawn');
    is(await adminRows(), 0, 'Admin on More signed out');
    await open("NAV=[];TAB='me';go('setId')");
    is(await adminRows(), 0, 'Admin in Settings › Profile signed out');
    is((await W.fetchRaw(new Request('https://overhuman.app/api/admin/overview'))).status, 404, 'the panel answers someone signed out');
    is((await W.fetchRaw(new Request('https://overhuman.app/api/admin/overview', { headers: { authorization: 'Bearer ' + plain.token } }))).status, 404, 'the panel answers another account');
  });

  await P.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
