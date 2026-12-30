/* OVERHUMAN — Admin › Give access (ui/screen-give.js) in the running app, against the real Worker.

   Ivan, 28 Dec: «хочу мати можливість обрати період і надавати Pro або Max. Людям, яким я хочу. Або на якийсь обмежений
   період, або на весь час»; of the first look: «періоди маю вибирати слайдером». Every tap is the screen's own; what is checked is the row in the real schema and the words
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
  const owner = W.owner('ivan', 'Ivan'), olena = W.user('olena_k', 'Олена К.'), marko = W.user('marko.run', 'Марко Р.'), nadia = W.user('nadia_h', 'Надія Г.'), danylo = W.user('danylo_p', 'Данило П.');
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
  const P = await probe({ lang: 'uk', seed: 'none', wire, page: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } }); if (!P) { console.log('SKIP: playwright is not installed here'); process.exit(1) }
  const pg = P.page, on = s => pg.waitForFunction(x => NAV.length && NAV[NAV.length - 1].screen === x, s, { timeout: 8000 });
  const signIn = who => pg.evaluate(w => { CL().token = w.token; CL().user = { id: w.id, handle: w.handle } }, who);
  const row = id => { const r = W.DB.db.prepare("SELECT plan, period_end, ended_at, note FROM billing_subs WHERE user_id = ? AND source = 'grant' ORDER BY rowid DESC").get(id); return r && Object.assign({}, r) };
  const text = s => pg.evaluate(x => { const e = document.querySelector(x); return e ? e.innerText : '' }, s), stored = () => pg.evaluate(() => JSON.stringify(Object.assign({}, localStorage)));
  /* the slider as a keyboard or a screen reader moves it */
  const slide = v => pg.evaluate(x => { const r = document.querySelector('#give_r'); r.value = x; r.dispatchEvent(new Event('input', { bubbles: true })) }, v === 'good' ? 13 : v);
  const goShown = () => pg.evaluate(() => getComputedStyle(document.querySelector('#give_go')).visibility === 'visible');
  const find = async q => { await pg.evaluate(() => { if (SHEET) closeSheet(); GIVEQ = ''; GIVEHITS = null; NAV = [{ screen: 'admin' }]; go('adminGive') }); await pg.waitForFunction(() => ADMC['pro/given'] && ADMC['pro/given'].data && document.querySelector('#give_q')); await pg.fill('#give_q', q) };
  const pick = async q => { await find(q); await pg.waitForFunction(() => GIVEHITS && document.querySelectorAll('#give_list .gv-tile').length === 1); await pg.click('#give_list .gv-tile'); await on('adminGiveTo'); await pg.waitForSelector('#give_r') };
  /* one tap on the button, and the page is left: what the button said, and the toast */
  const send = async () => { const said = await text('#give_go'); await pg.click('#give_go'); await pg.waitForFunction(() => !document.querySelector('#give_to') && document.querySelector('#island'), null, { timeout: 8000 }); return said + ' / ' + await text('#island') };

  await signIn(owner);
  await pg.evaluate(() => { NAV = []; TAB = 'me'; go('settings') }); await pg.waitForFunction(() => ADM_OWNER, null, { timeout: 15000 });

  await t('found by the exact email, given Max for three months at one tap: the page says who, what and until when, the row is written, the list shows it', async () => {
    await pick('olena_k@example.no'); const s = await text('#give_to'); ok(/Олена К\./.test(s) && /@olena_k/.test(s) && /Безкоштовний план/.test(s), s);
    await slide(3); is([await text('#give_big'), await text('#give_go')], ['3 місяці', 'Дати Max на 3 місяці']);
    const end = after(Date.now(), 3).split('-').map(Number); ok((await text('.gv-day')).includes('до ' + end[2] + ' ') && (await text('.gv-day')).includes(String(end[0])), await text('.gv-day'));
    await pg.click('#give_noteb'); await pg.fill('#give_note', 'слово для себе');
    const said = await send(); ok(said.includes('Олена К.: Max до '), said);
    const r = row(olena.id); is([r.plan, ymd(r.period_end), r.note], ['max', after(Date.now(), 3), 'слово для себе']);
    await on('adminGive'); await pg.waitForFunction(() => /@olena_k[^]*Max[^]*ще 3 місяці/.test(document.querySelector('#give_list').innerText));
    ok(!(await stored()).includes('слово для себе'), 'the note reached localStorage');
    await pg.evaluate(() => navBack()); await on('admin');
  });
  await t('changed, the months count from today, as the day on the page says; Undo puts back exactly what was; it stays one row', async () => {
    const was = row(olena.id); await pick('olena'); ok(!(await goShown()), 'a button with nothing changed'); await slide(6); await pg.click('.gv-plan[data-tier=pro]'); ok(await goShown()); await send();
    is([row(olena.id).plan, ymd(row(olena.id).period_end)], ['pro', after(Date.now(), 6)]);
    await pg.click('#island .iact'); await pg.waitForFunction(() => /Усе як було/.test((document.querySelector('#island') || {}).innerText), null, { timeout: 8000 });
    is([row(olena.id), W.DB.db.prepare('SELECT COUNT(*) n FROM billing_subs WHERE user_id = ?').get(olena.id).n], [was, 1]);
  });
  await t('given by mistake, Undo takes the whole gift back', async () => {
    await pick('nadia'); await slide(12); await send(); is(row(nadia.id).ended_at, null);
    await pg.click('#island .iact'); for (let i = 0; i < 100 && !row(nadia.id).ended_at; i++) await pg.waitForTimeout(50); ok(row(nadia.id).ended_at, 'still given');
    await pg.waitForFunction(() => !/@nadia_h/.test(document.querySelector('#give_list').innerText));
  });
  await t('a finger drags the slider: whole months, then for good; the page does not move, nothing opens or closes', async () => {
    await pick('olena'); await pg.waitForFunction(() => Math.abs(document.querySelector('#give_r').getBoundingClientRect().left - 18) < 1 && !document.getAnimations().some(a => a.playState === 'running'));   // the page has slid in
    const c = await pg.context().newCDPSession(pg), at = () => pg.evaluate(() => { const r = document.querySelector('#give_r').getBoundingClientRect(); return { l: r.left, w: r.width, y: r.top + r.height / 2, h: r.height, big: document.querySelector('.gv-big').getBoundingClientRect().top, s: scrollY, x: scrollX, nav: NAV.length, sheet: !!SHEET } });
    const a = await at(), X = v => a.l + 12 + (a.w - 24) * (v - 1) / 12, touch = (type, x, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }), seen = [];
    ok(a.h >= 44, 'the finger has ' + a.h + ' px');
    await touch('touchStart', X(3), a.y);
    for (let k = 1; k <= 40; k++) { await touch('touchMove', X(3 + k / 4), a.y + (k % 2) * 6); if (k % 4 === 0) { seen.push(await text('#give_big')); const b = await at(); is([b.s, b.x, b.nav, b.sheet, b.big], [a.s, a.x, a.nav, a.sheet, a.big], 'moved at step ' + k) } }
    await touch('touchEnd'); is([await text('#give_big'), await text('#give_go')], ['Назавжди', 'Дати Max назавжди']);
    is([seen[0], seen[1], seen[8]], ['4 місяці', '5 місяців', '12 місяців']); is(await pg.evaluate(() => document.querySelector('#give_r').getAttribute('aria-valuetext')), 'Назавжди, доки не забереш');
    await pg.focus('#give_r'); await pg.keyboard.press('ArrowLeft'); is(await text('#give_big'), '12 місяців', 'the keyboard');
  });
  await t('a day of one\'s own behind the date; then for good; and the plan alone can be changed', async () => {
    await pick('olena'); await slide(1); await pg.click('.gv-day'); await pg.waitForSelector('#dtw_give_day .whitem, #dtw_give_day .dtcols'); await pg.waitForTimeout(400);
    const day = ymd(new Date(new Date().setHours(12)).setDate(new Date().getDate() + 40)); await pg.evaluate(d => { const p = d.split('-'); /* the wheel starts at tomorrow's year: next year already on 31 December */ const tm = new Date(); tm.setDate(tm.getDate() + 1); wheelSet('dty_give_day', +p[0] - tm.getFullYear()); wheelSet('dtm_give_day', +p[1] - 1); wheelSet('dtd_give_day', +p[2] - 1) }, day);
    await pg.waitForTimeout(500); await pg.click('#dtw_give_day .btn.primary'); await pg.waitForFunction(() => !SHEET); is(await text('#give_big'), 'Своя дата'); await send(); is(ymd(row(olena.id).period_end), day);
    await pick('olena'); await slide('good'); ok((await send()).includes('Олена К.: Max назавжди')); is(row(olena.id).period_end, null);
    await pick('olena'); ok(!(await goShown()), 'nothing changed'); await pg.click('.gv-plan[data-tier=pro]'); await send(); is([row(olena.id).plan, row(olena.id).period_end], ['pro', null]);
  });
  await t('the person sees the gift on their own plan page', async () => {
    await signIn(olena); await pg.evaluate(() => { NAV = []; TAB = 'me'; return proLoad().then(() => proOpen()) }); await pg.waitForTimeout(600);
    const s = await pg.evaluate(() => document.body.innerText); ok(/подарунок/i.test(s) && /назавжди/i.test(s), s.slice(0, 300)); ok(!s.includes('слово для себе'), 'the note');
    await signIn(owner); await pg.evaluate(() => { Object.keys(ADMC).forEach(k => delete ADMC[k]) });
  });
  await t('taking it back asks first; a tap past the question takes nothing', async () => {
    await pick('olena'); await pg.click('.gv-row.bad'); await pg.waitForSelector('#scrim .danger, #scrim .k-btn');
    await pg.evaluate(() => closeSheet()); await pg.waitForTimeout(300); is(row(olena.id).ended_at, null, 'taken back unasked');
    await pg.click('.gv-row.bad'); await pg.waitForTimeout(300);
    await pg.evaluate(() => [...document.querySelectorAll('#scrim button')].find(b => /Забрати/.test(b.innerText)).click());
    for (let i = 0; i < 100 && !row(olena.id).ended_at; i++) await pg.waitForTimeout(50); ok(row(olena.id).ended_at, 'not taken back');
    await on('adminGive'); await pg.waitForFunction(() => !/@olena_k/.test(document.querySelector('.k-screen').innerText));
  });
  await t('someone who pays: said on the page, and the subscription stays as it was', async () => {
    const was = JSON.stringify(W.DB.db.prepare("SELECT * FROM billing_subs WHERE id = 'p'").get());
    await pick('marko'); ok(/платить/i.test(await text('#give_mind')), 'not said on the page'); await slide(1); await send();
    is(JSON.stringify(W.DB.db.prepare("SELECT * FROM billing_subs WHERE id = 'p'").get()), was);
  });
  await t('nobody found is said in words, and an address with no account says to sign up first and offers nothing', async () => {
    await find('nova@example.no'); await pg.waitForFunction(() => /Спершу людина має зареєструватися/.test(document.querySelector('#give_list').innerText), null, { timeout: 8000 });
    is(await pg.evaluate(() => document.querySelectorAll('#give_list button, #give_list .k-row').length), 0);
    await pg.fill('#give_q', 'zzzz'); await pg.waitForFunction(() => /Нікого не знайдено/.test(document.querySelector('#give_list').innerText), null, { timeout: 8000 });
  });
  await t('the search says the plan of each person now, and the name is drawn clean, with no marks of the page around it', async () => {
    await find('marko'); await pg.waitForFunction(() => GIVEHITS && /@marko/.test(document.querySelector('#give_list').innerText)); is((await text('#give_list .gv-tile')).replace(/\s+/g, ' ').trim(), 'Марко Р. @marko.run Max');
    ok(!(await pg.evaluate(() => /[\u0001\u0002]/.test(document.querySelector('#give_list').innerHTML))), 'marks in the text');
  });
  await t('those whose gift ends within two weeks stand first and are marked, the ones for good last', async () => {
    const g = (u, until) => W.call('POST', 'admin/pro/grant', { user_id: u.id, tier: 'pro', until }, owner); await g(nadia, Date.now() + 60 * DAY); await g(danylo, Date.now() + 9 * DAY); await g(marko, null);
    await pg.evaluate(() => { Object.keys(ADMC).forEach(k => delete ADMC[k]) }); await find(''); await pg.waitForFunction(() => document.querySelectorAll('.gv-tile').length === 3);
    is(await pg.evaluate(() => [...document.querySelectorAll('.gv-tile')].map(e => [e.querySelector('small').innerText, e.querySelector('.left em').innerText, e.classList.contains('soon')])), [['@danylo_p', 'ще 9 днів', true], ['@nadia_h', 'ще 2 місяці', false], ['@marko.run', 'назавжди', false]]);
  });
  /* The panel's own search handed its rows to the status line, which draws text: a person saw "<div class=…". */
  await t('the people search of the panel draws rows, not their code', async () => {
    await pg.evaluate(() => { NAV = [{ screen: 'adminPeople' }]; openSearch('admin') }); await pg.waitForSelector('#sq'); await pg.fill('#sq', 'olena'); await pg.waitForSelector('#slive .k-row', { timeout: 8000 });
    ok(!(await pg.evaluate(() => /<div|class="/.test(document.body.innerText))), 'code of the page in its text');
  });
  await t('with waiting on, access is left for the address: held on the page only, listed without it, and it can be removed', async () => {
    W.env.PRO_WAIT_KEY = 'k'.repeat(32); await pg.evaluate(() => { Object.keys(ADMC).forEach(k => delete ADMC[k]) });
    await find('nova@example.no'); await pg.waitForSelector('#give_list .k-row[onclick^="giveMail"]'); await pg.click('#give_list .k-row[onclick^="giveMail"]'); await on('adminGiveTo'); await pg.waitForSelector('#give_r');
    ok(!(await pg.evaluate(() => JSON.stringify(NAV))).includes('nova@') || (await pg.evaluate(() => NAV[NAV.length - 1].params.id)) === 'mail', 'the address is in the params');
    ok((await text('.gv-who')).includes('nova@example.no'), 'the page does not name the address'); await slide(6); ok((await text('.gv-day')).includes('від першого входу')); await send();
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
