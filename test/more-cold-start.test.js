/* OVERHUMAN — More stands still at a start: the first frame is as tall as the last.

   Ivan, 24 Dec, a video of More: «Все поламано стрибає, миготить». Admin, the friends and the plan came one after
   another with the server's answers and pushed everything below them. Now the last answers this account had are drawn at
   once (core/last-seen.js) and then checked. The running app against the real Worker over the real schema.sql. */
const { boot: probe } = require('./probe.js');
const { boot: worker } = require('./worker-harness.js');
let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++; } catch (e) { console.log('FAIL ' + n + ': ' + (e && e.message)); fail++; } }
const is = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)); };
const ok = (c, m) => { if (!c) throw new Error(m); };
const dayOf = n => { const d = new Date(Date.now() - n * 864e5); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

(async () => {
  const W = await worker();
  const me = W.owner('ivan', 'Ivan'), masha = W.user('masha', 'Masha'), taras = W.user('taras', 'Taras'), other = W.user('other', 'Other');
  for (const b of [masha, taras]) {
    is((await W.call('POST', 'friends/request', { handle: b.handle }, me)).status, 200); is((await W.call('POST', 'friends/respond', { handle: 'ivan', accept: true }, b)).status, 200);
    is((await W.call('POST', 'workouts', { workouts: [{ id: 'w' + b.handle, date: dayOf(1), title: 'Legs', duration_min: 58, sets: 16, payload: { exercises: [{ id: 'bench', name: 'Bench Press', sets: 4 }] } }] }, b)).status, 200);
  }
  let hold = null, free = null;
  const wire = page => page.route('**/api/**', async route => {
    if (hold) await hold;
    const rq = route.request(), u = new URL(rq.url());
    const init = { method: rq.method(), headers: Object.fromEntries(Object.entries(rq.headers()).filter(([k]) => /^(authorization|content-type)$/i.test(k))) };
    if (!/^(GET|HEAD)$/.test(init.method)) init.body = rq.postData() || undefined;
    const res = await W.fetchRaw(new Request('https://overhuman.app' + u.pathname + u.search, init));
    await route.fulfill({ status: res.status, headers: Object.fromEntries(res.headers.entries()), body: Buffer.from(await res.arrayBuffer()) }).catch(() => {});
  });
  const P = await probe({ lang: 'en', seed: 'lifter', wire });
  if (!P) { console.log('SKIP: playwright is not installed here'); process.exit(1); }
  const pg = P.page;
  const pause = () => { hold = new Promise(r => { free = () => { hold = null; r(); }; }); };
  /* Where every block of More stands. */
  const look = () => pg.evaluate(() => ({ h: document.documentElement.scrollHeight, admin: !!document.querySelector('[onclick="go(\'admin\')"]'), faces: document.querySelectorAll('.frone').length,
    plan: (document.querySelector('#p_plan .k-sub') || {}).textContent || '', tops: [...document.querySelectorAll('.mestats,.frsec,.frcard,.metiles,#p_plan')].map(e => e.className.split(' ')[0] + '@' + Math.round(e.getBoundingClientRect().top + scrollY)) }));
  const settled = async () => { await pg.waitForFunction(() => FRM.at && !FRM.busy && ADM_OWNER !== null && (proState() || proError()), null, { timeout: 20000 }); await pg.waitForTimeout(500); };
  const start = async () => { await pg.reload(); await pg.waitForFunction(() => typeof FRM !== 'undefined' && document.querySelector('.mestats')); };
  const as = async who => { await pg.evaluate(w => { authKeep({ token: w.token, user: { id: w.id, handle: w.handle, name: w.name } }); NAV = []; TAB = 'me'; render(); }, who); await settled(); await pg.evaluate(() => saveUI()); };

  let first;
  await t('the first start of an account holds the place of the friends’ cards and the plan’s line', async () => {
    pause(); await pg.evaluate(w => { authKeep({ token: w.token, user: { id: w.id, handle: w.handle, name: w.name } }); NAV = []; TAB = 'me'; render(); }, me);
    const a = await pg.evaluate(() => [document.querySelector('.frcard').offsetHeight, document.querySelector('#p_plan').offsetHeight]);
    free(); await settled();
    const b = await pg.evaluate(() => [document.querySelector('.frsec').offsetHeight, document.querySelector('#p_plan').offsetHeight]);
    ok(Math.abs(a[0] - b[0]) <= 4, 'friends ' + a[0] + ' → ' + b[0]); is(a[1], b[1], 'plan');
  });
  await t('the second start is the same from the first frame to the last answer', async () => {
    await as(me); pause(); await start();
    first = await look(); free(); await settled(); const last = await look();
    ok(last.admin && last.faces === 2, 'premise: the owner with two friends ' + JSON.stringify(last));
    is(first, last);
  });
  await t('with no signal the last known stands too, block for block', async () => {
    pause(); await start(); is((await look()).tops, first.tops); free(); await settled();
  });
  await t('the token is not written beside the answers', async () => {
    const s = await pg.evaluate(() => localStorage.getItem('overhuman.seen.v1')); ok(s && s.length > 50, 'premise: kept'); ok(!s.includes(me.token), 'the token is there');
  });
  await t('no longer the owner: the row goes with the server’s answer and is not there at the next start', async () => {
    const keep = W.env.OWNER_USER_ID; W.env.OWNER_USER_ID = ''; await start(); await settled(); is((await look()).admin, false);
    pause(); await start(); is((await look()).admin, false); W.env.OWNER_USER_ID = keep; free(); await settled();
  });
  await t('another account signed in sees nothing of the one before, not for one frame', async () => {
    await start(); await settled(); pause();
    await pg.evaluate(w => { authKeep({ token: w.token, user: { id: w.id, handle: w.handle, name: w.name } }); NAV = []; TAB = 'me'; render(); }, other);
    const l = await look(); is([l.admin, l.faces, await pg.evaluate(() => /Masha|Taras/.test(document.body.innerText))], [false, 0, false]);
    await pg.evaluate(() => saveUI()); await start(); is([(await look()).admin, (await look()).faces], [false, 0]); free(); await settled();
  });
  await t('signed out, nothing is kept on the phone', async () => {
    ok(await pg.evaluate(() => localStorage.getItem('overhuman.seen.v1')), 'premise: something is kept');
    await pg.evaluate(() => authForget(false)); is(await pg.evaluate(() => localStorage.getItem('overhuman.seen.v1')), null);
  });
  is(P.errors, [], 'page errors');
  await P.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
