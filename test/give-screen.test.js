/* OVERHUMAN — Admin › Give access (ui/screen-give.js) in the running app, against the real Worker.

   Ivan, 28 Dec: «хочу мати можливість обрати період і надавати Pro або Max. Людям, яким я хочу. Або на якийсь обмежений
   період, або на весь час». Every tap is the screen's own; what is checked is the row in the real schema and the words
   on the screen. Days are counted here with their own arithmetic, never read off the screen.

     node test/give-screen.test.js */
const { boot: probe } = require('./probe.js'), { boot: worker } = require('./worker-harness.js');
let pass = 0, fail = 0;
async function t(n, f) { try { await f(); pass++; console.log('PASS ' + n) } catch (e) { fail++; console.log('FAIL ' + n + ': ' + e.message) } }
function is(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b)) }
function ok(c, m) { if (!c) throw new Error(m || 'not true') }
const DAY = 864e5, two = n => String(n).padStart(2, '0'), ymd = ms => { const d = new Date(ms); return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()) };
/* n months on from a day, the last day of a shorter month where there is no such day */
const after = (ms, n) => { const d = new Date(ms), y = d.getFullYear(), m = d.getMonth() + n; return ymd(new Date(y, m, Math.min(d.getDate(), new Date(y, m + 1, 0).getDate())).getTime()) };

(async () => {
  const W = await worker({ env: { PRO_LAUNCH: '2026-01-01', PRO_SPLIT: '1' } });
  for (let i = 1; i <= 30; i++) W.DB.db.prepare('INSERT INTO users (id, email, handle, created_at) VALUES (?,?,?,?)').run('seat' + i, 'seat' + i + '@example.no', 'seat' + i, 0);
  const owner = W.owner('ivan', 'Ivan'), olena = W.user('olena_k', 'Олена К.'), marko = W.user('marko.run', 'Марко Р.');
  W.DB.db.prepare('UPDATE users SET created_at = ? WHERE id NOT LIKE ?').run(Date.parse('2026-06-01'), 'seat%');
  W.DB.db.prepare('UPDATE sessions SET created_at = ?').run(Date.now());
  const paidTo = Date.now() + 20 * DAY;
  W.DB.db.prepare("INSERT INTO billing_subs (id, user_id, source, ext_id, status, plan, renews, started_at, period_end, price_minor, currency, updated_at) VALUES ('p', ?, 'stripe', 'sub_1', 'active', 'month', 1, ?, ?, 8900, 'nok', ?)").run(marko.id, Date.now() - 10 * DAY, paidTo, Date.now());
  const wire = page => page.route('**/api/**', async route => {
    const rq = route.request(), u = new URL(rq.url()), init = { method: rq.method(), headers: Object.fromEntries(Object.entries(rq.headers()).filter(([k]) => /^(authorization|content-type)$/i.test(k))) };
    if (!/^(GET|HEAD)$/.test(init.method)) init.body = rq.postData() || undefined;
    const r = await W.fetchRaw(new Request('https://overhuman.app' + u.pathname + u.search, init));
    await route.fulfill({ status: r.status, headers: Object.fromEntries(r.headers.entries()), body: Buffer.from(await r.arrayBuffer()) });
  });
  const P = await probe({ lang: 'uk', seed: 'none', wire }); if (!P) { console.log('SKIP: playwright is not installed here'); process.exit(1) }
  const pg = P.page, on = s => pg.waitForFunction(x => NAV.length && NAV[NAV.length - 1].screen === x, s, { timeout: 8000 });
  const signIn = who => pg.evaluate(w => { CL().token = w.token; CL().user = { id: w.id, handle: w.handle } }, who);
  const row = id => { const r = W.DB.db.prepare("SELECT plan, period_end, ended_at, note FROM billing_subs WHERE user_id = ? AND source = 'grant' ORDER BY rowid DESC").get(id); return r && Object.assign({}, r) };
  const text = s => pg.evaluate(x => { const e = document.querySelector(x); return e ? e.innerText : '' }, s), stored = () => pg.evaluate(() => JSON.stringify(Object.assign({}, localStorage)));
  const chip = v => pg.evaluate(x => { const c = [...document.querySelectorAll('.k-screen .k-chip')]; c[{ 1: 0, 3: 1, 6: 2, 12: 3, date: 4, good: 5 }[x]].click() }, v);
  const nextShown = () => pg.evaluate(() => getComputedStyle(document.querySelector('#give_go')).visibility === 'visible');
  const find = async q => { await pg.evaluate(() => { NAV = [{ screen: 'admin' }]; delete SEARCHQ.adminGive; go('adminGive') }); await pg.waitForFunction(() => ADMC['pro/given'] && ADMC['pro/given'].data); await pg.evaluate(() => openSearch('adminGive')); await pg.waitForSelector('#sq'); await pg.fill('#sq', q) };
  const pick = async q => { await find(q); await pg.waitForSelector('#slive .k-row'); await pg.click('#slive .k-row'); await on('adminGiveTo'); await pg.waitForSelector('#give_note') };
  const send = async () => { await pg.click('#give_go'); await pg.waitForSelector('#give_yes'); const said = await text('#scrim'); await pg.click('#give_yes'); await pg.waitForFunction(() => !document.querySelector('#give_yes'), null, { timeout: 8000 }); return said };

  await signIn(owner);
  await pg.evaluate(() => { NAV = []; TAB = 'me'; go('settings') }); await pg.waitForFunction(() => ADM_OWNER, null, { timeout: 15000 });

  await t('found by the exact email, given Max for three months: asked once more, written, and the list shows it', async () => {
    await pick('olena_k@example.no');
    ok(!(await nextShown()), '"Next" is there before anything is chosen');
    await chip(3); await pg.fill('#give_note', 'слово для себе'); ok(await nextShown(), 'no "Next" after a choice');
    const said = await send(); for (const w of ['Олена К.', 'Max', 'до ']) ok(said.includes(w), 'the question does not say ' + w + ': ' + said);
    const r = row(olena.id); is([r.plan, ymd(r.period_end), r.note], ['max', after(Date.now(), 3), 'слово для себе']);
    await on('adminGive'); await pg.waitForFunction(() => /@olena_k/.test(document.querySelector('.k-screen').innerText));
    ok(!(await stored()).includes('слово для себе'), 'the note reached localStorage');
    await pg.evaluate(() => navBack()); await on('admin');
  });
  await t('extended, the months are added to the end of the gift, not to today', async () => {
    const was = row(olena.id).period_end; await pick('olena'); await chip(6); await send();
    is([ymd(row(olena.id).period_end), W.DB.db.prepare("SELECT COUNT(*) n FROM billing_subs WHERE user_id = ?").get(olena.id).n], [after(was, 6), 1]);
  });
  await t('an own date taken with the wheel still open; then for good; and the plan alone can be changed', async () => {
    await pick('olena'); await chip('date'); await pg.click('#dtb_give_day'); await pg.waitForTimeout(300); await send();
    is(ymd(row(olena.id).period_end), ymd(new Date(new Date().setHours(12)).setDate(new Date().getDate() + 30)));
    await pick('olena'); await chip('good'); ok((await send()).includes('назавжди'), 'the question does not say for good'); is(row(olena.id).period_end, null);
    await pick('olena'); ok(!(await nextShown()), 'nothing changed'); await pg.evaluate(() => document.querySelectorAll('#seg-give_tier button')[0].click()); await send(); is([row(olena.id).plan, row(olena.id).period_end], ['pro', null]);
  });
  await t('the person sees the gift on their own plan page', async () => {
    await signIn(olena); await pg.evaluate(() => { NAV = []; TAB = 'me'; return proLoad().then(() => proOpen()) }); await pg.waitForTimeout(600);
    const s = await pg.evaluate(() => document.body.innerText); ok(/подарунок/i.test(s) && /назавжди/i.test(s), s.slice(0, 300)); ok(!s.includes('слово для себе'), 'the note');
    await signIn(owner); await pg.evaluate(() => { Object.keys(ADMC).forEach(k => delete ADMC[k]) });
  });
  await t('taking it back asks first; a tap past the question takes nothing', async () => {
    await pick('olena'); await pg.evaluate(() => giveBack(NAV[NAV.length - 1].params.id)); await pg.waitForSelector('#scrim .danger, #scrim .k-btn');
    await pg.evaluate(() => closeSheet()); await pg.waitForTimeout(300); is(row(olena.id).ended_at, null, 'taken back unasked');
    await pg.evaluate(() => [...document.querySelectorAll('.k-screen .st-bad')].pop().click()); await pg.waitForTimeout(300);
    await pg.evaluate(() => [...document.querySelectorAll('#scrim button')].find(b => /Забрати/.test(b.innerText)).click());
    for (let i = 0; i < 100 && !row(olena.id).ended_at; i++) await pg.waitForTimeout(50); ok(row(olena.id).ended_at, 'not taken back');
    await on('adminGive'); await pg.waitForFunction(() => !/@olena_k/.test(document.querySelector('.k-screen').innerText));
  });
  await t('someone who pays: said on the page and in the question, and the subscription stays as it was', async () => {
    const was = JSON.stringify(W.DB.db.prepare("SELECT * FROM billing_subs WHERE id = 'p'").get());
    await pick('marko'); ok(/платить/i.test(await text('#give_mind')), 'not said on the page'); await chip(1); ok(/платить/i.test(await send()), 'not said in the question');
    is(JSON.stringify(W.DB.db.prepare("SELECT * FROM billing_subs WHERE id = 'p'").get()), was);
  });
  await t('nobody found is said in words, and an address offers nothing while waiting is off', async () => {
    await find('nova@example.no'); await pg.waitForFunction(() => /ще не було жодного входу/.test(document.body.innerText), null, { timeout: 8000 });
    is(await pg.evaluate(() => document.querySelectorAll('#slive .k-row').length), 0);
    await pg.fill('#sq', 'zzzz'); await pg.waitForFunction(() => /Нікого не знайдено/.test(document.body.innerText), null, { timeout: 8000 });
    ok(!(await pg.evaluate(() => /<p|<div/.test(document.body.innerText))), 'code of the page in its text');
  });
  /* The panel's own search handed its rows to the status line, which draws text: a person saw "<div class=…". */
  await t('the people search of the panel draws rows, not their code', async () => {
    await pg.evaluate(() => { NAV = [{ screen: 'adminPeople' }]; openSearch('admin') }); await pg.waitForSelector('#sq'); await pg.fill('#sq', 'olena'); await pg.waitForSelector('#slive .k-row', { timeout: 8000 });
    ok(!(await pg.evaluate(() => /<div|class="/.test(document.body.innerText))), 'code of the page in its text');
  });
  await t('with waiting on, access is left for the address: held on the page only, listed without it, and it can be removed', async () => {
    W.env.PRO_WAIT_KEY = 'k'.repeat(32); await pg.evaluate(() => { Object.keys(ADMC).forEach(k => delete ADMC[k]) });
    await find('nova@example.no'); await pg.waitForSelector('#slive .k-row'); await pg.click('#slive .k-row'); await on('adminGiveTo');
    ok(!(await pg.evaluate(() => JSON.stringify(NAV))).includes('nova@') || (await pg.evaluate(() => NAV[NAV.length - 1].params.id)) === 'mail', 'the address is in the params');
    await chip(6); ok((await send()).includes('nova@example.no'), 'the question does not name the address');
    is(W.DB.db.prepare('SELECT plan, months FROM pro_wait').all().map(r => Object.values(r)), [['max', 6]]);
    await on('adminGive'); await pg.waitForTimeout(300); const s = await text('.k-screen'); ok(/Чекають на вхід/.test(s) && !s.includes('nova@'), s); ok(!(await stored()).includes('nova@example.no'), 'the address reached localStorage');
    await pg.evaluate(() => document.querySelector('[onclick^="giveBackWait"]').click()); await pg.waitForTimeout(300);
    await pg.evaluate(() => [...document.querySelectorAll('#scrim button')].find(b => /Забрати/.test(b.innerText)).click());
    for (let i = 0; i < 100 && W.DB.db.prepare('SELECT 1 FROM pro_wait').get(); i++) await pg.waitForTimeout(50); is(W.DB.db.prepare('SELECT * FROM pro_wait').all().length, 0);
  });
  await t('the log says what was given in words', async () => {
    await pg.evaluate(() => { Object.keys(ADMC).forEach(k => delete ADMC[k]); NAV = [{ screen: 'admin' }]; go('adminLog') }); await pg.waitForFunction(() => /Дано доступ/.test(document.body.innerText));
    const s = await text('.k-screen'); ok(/Max · до /.test(s) && /Забрано доступ/.test(s) && !/max:|pro:|pro\/grant/.test(s), s.slice(0, 500));
  });
  is(P.errors, [], 'page errors');
  await P.close(); console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1) });
