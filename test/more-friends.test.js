/* OVERHUMAN — Friends and «Bring a friend» on More (ui/more-friends.js).

   Ivan, 22 Dec: «Friends можна виділити якимось певним кольором… Зробити його привабливішим, зрозумілішим, що туди
   треба заходити»; he chose variant 2. The running app against the real Worker over the real schema.sql
   (test/worker-harness.js), so what a friend shares, a block and a request are the server's own answers.
   What is held, each worked out from the accounts this file makes:
   - one card per accepted friend with their latest workout: not one's own, not of someone only followed, not of someone
     blocked; the face leads to the profile, the workout to the post, «Message» to the chat (Ivan, 23 Dec);
   - the workout is drawn on the friend's own mannequin, a woman's for a woman, whatever the reader's sex; it is sent by
     their phone, shown to a friend only, and a change of it reaches the newest posts without a new one;
   - the date stands once: an unnamed workout stored as «Тренування · 21 груд.» is «Training» here;
   - a request is accepted on the card, on the server too, and the red count goes with it;
   - no friends yet: three reasons and one «Bring a friend», which opens the existing invite link;
   - a server that does not answer is quiet, and «Friend requests» stays reachable;
   - the friends arriving never take a weight being typed; another account never sees the last one's friends;
   - three tiles share a row, four form two rows. */
const { boot: probe } = require('./probe.js');
const { boot: worker } = require('./worker-harness.js');

let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++; } catch (e) { console.log('FAIL ' + n + ': ' + (e && e.message)); fail++; } }
function ok(c, m) { if (!c) throw new Error(m || 'not true'); }
function is(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)); }
/* A day of the phone's own calendar, as the app reads it. Counted in UTC it was a day behind from midnight to one
   o'clock in Oslo, and the card said "22 Dec" where this test waited for "Yesterday" (CI, 24 Dec, 00:20). */
const day = n => { const d = new Date(); d.setDate(d.getDate() - n); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, '0')).join('-'); };

(async () => {
  const W = await worker();
  const me = W.user('ivan', 'Ivan'), masha = W.user('masha', 'Masha'), taras = W.user('taras', 'Taras'),
    nazar = W.user('nazar', 'Nazar'), olena = W.user('olena', 'Olena'), stranger = W.user('stranger', 'Stranger'), lone = W.user('lone', 'Lone');
  const befriend = async (a, b) => {
    is((await W.call('POST', 'friends/request', { handle: b.handle }, a)).status, 200, 'request');
    is((await W.call('POST', 'friends/respond', { handle: a.handle, accept: true }, b)).status, 200, 'accept');
  };
  const train = async (who, id, ago, title, payload) => is((await W.call('POST', 'workouts', { workouts: [{ id, date: day(ago), title, duration_min: 58, sets: 16, payload: payload || {} }] }, who)).status, 200, 'workout ' + id);
  await befriend(me, masha); await befriend(me, taras);
  await train(taras, 'wt', 3, 'Legs'); await train(masha, 'wm', 1, 'Upper body', { fig: 'f', exercises: [{ id: 'bench', name: 'Bench Press', sets: 4 }] });
  await train(me, 'wi', 0, 'My own day'); await train(stranger, 'ws', 0, 'Followed only');
  W.DB.db.prepare("INSERT INTO follows (follower_id, followee_id, status, created_at) VALUES (?,?,'accepted',1)").run(me.id, stranger.id);
  for (const p of [nazar, olena]) is((await W.call('POST', 'friends/request', { handle: 'ivan' }, p)).status, 200, 'asks');

  let down = false, hold = null;
  const wire = page => page.route('**/api/**', async route => {
    if (down) return route.abort();
    const rq = route.request(), u = new URL(rq.url());
    if (hold && /\/(friends|feed)$/.test(u.pathname)) await hold;
    const init = { method: rq.method(), headers: Object.fromEntries(Object.entries(rq.headers()).filter(([k]) => /^(authorization|content-type)$/i.test(k))) };
    if (!/^(GET|HEAD)$/.test(init.method)) init.body = rq.postData() || undefined;
    const res = await W.fetchRaw(new Request('https://overhuman.app' + u.pathname + u.search, init));
    await route.fulfill({ status: res.status, headers: Object.fromEntries(res.headers.entries()), body: Buffer.from(await res.arrayBuffer()) });
  });
  const P = await probe({ lang: 'en', seed: 'lifter', wire });
  if (!P) { console.log('SKIP: playwright is not installed here'); process.exit(1); }
  const pg = P.page;
  /* The card is read once its own load has been answered and drawn, not a set time after it was asked: on a busy machine
     700 ms was too soon and the card was not on the page yet (CI, 23 Dec). A load that never ends fails here. */
  const answered = async () => { await pg.waitForFunction(() => !FRM.busy, null, { timeout: 20000 });
    await pg.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); };
  /* A fresh look at More for this account, as after opening the app. */
  const more = async who => {
    await pg.evaluate(w => { closeSheet && closeSheet(); if (w) { CL().token = w.token; CL().user = { id: w.id, handle: w.handle, name: w.name }; } else { CL().token = null; CL().user = null; }
      FRM.at = 0; NAV = []; CHAT = null; TAB = 'me'; render(); }, who);
    if (who) await pg.evaluate(() => pulse());
    await pg.waitForTimeout(700); await answered();
  };
  const card = () => pg.evaluate(() => { const c = document.querySelector('.frsec') || document.querySelector('.frcard'); return { text: c.innerText.replace(/\s+/g, ' '), faces: c.querySelectorAll('.frone .frwho .fava').length,
    bring: document.querySelectorAll('.mehead .mehbring[onclick*="bringOpen()"]').length, need: [...document.querySelectorAll('[data-need="friends"]')].map(e => !!e.closest('.frcard')),
    tab: (document.querySelector('[data-tab="me"] .badge') || {}).textContent || '' }; });

  await t('the card shows the two friends and the latest workout of a friend, not mine and not of someone only followed', async () => {
    await more(me);
    const c = await card();
    is(c.faces, 2, 'faces');
    ok(/ Masha Yesterday Upper body 58 min · 16 sets Message Taras .* Legs 58 min/.test(c.text), c.text);
    ok(!/My own day|Followed only|Stranger/.test(c.text), c.text);
    is(await pg.locator('.k-row[onclick*="bringOpen()"]').count(), 0, 'old invitation row');
    is(c.bring, 1, 'Bring a friend');
    is(P.errors, []);
  });
  await t('the signed-in header opens Bring a friend beside Settings', async () => {
    const button = pg.locator('.mehead .mehbring');
    is(await button.getAttribute('aria-label'), 'Bring a friend');
    const box = await button.boundingBox(), gear = await pg.locator('.mehgear').boundingBox();
    ok(box.width >= 44 && box.height >= 44, 'invitation tap target');
    is(gear.x - box.x - box.width, 8, 'gap');
    await button.click();
    await pg.waitForSelector('.br-qr', { timeout: 5000 });
    await more(me);
  });
  await t('a tap on the workout opens that post, and Back returns to More', async () => {
    await pg.evaluate(() => document.querySelector('.frone .frwk').click());
    is(await pg.evaluate(() => [NAV[NAV.length - 1].screen, NAV[NAV.length - 1].params.id]), ['post', 'wm']);
    await pg.evaluate(() => navBack()); await pg.waitForTimeout(300);
    ok(await pg.evaluate(() => !NAV.length && TAB === 'me' && !!document.querySelector('.frsec')), 'not back on More');
  });
  await t('the face opens the friend\'s profile, Message opens the chat with them, and Back returns to More', async () => {
    await more(me);
    await pg.evaluate(() => document.querySelector('.frone .frwho').click()); await pg.waitForTimeout(200);
    is(await pg.evaluate(() => [NAV[NAV.length - 1].screen, NAV[NAV.length - 1].params.handle]), ['friend', 'masha']);
    await pg.evaluate(() => navBack()); await pg.waitForTimeout(300);
    await pg.evaluate(() => document.querySelector('.frone .frsay').click()); await pg.waitForTimeout(500);
    is(await pg.evaluate(() => [NAV[NAV.length - 1].screen, CHAT && CHAT.handle]), ['chat', 'masha']);
    await pg.evaluate(() => navBack()); await pg.waitForTimeout(300);
    ok(await pg.evaluate(() => !NAV.length && TAB === 'me' && !!document.querySelector('.frsec')), 'not back on More');
  });
  await t('the heart on the card likes that workout on the server, and once more takes it back', async () => {
    await more(me);
    const liked = async () => (await W.call('GET', 'feed', undefined, me)).data.feed.find(w => w.id === 'wm').liked;
    const heart = () => pg.evaluate(() => { const b = document.querySelector('.frone[data-w="wm"] .fact[aria-pressed]'); return [b.getAttribute('aria-pressed'), b.getAttribute('aria-label')]; });
    is([!!(await liked()), await heart()], [false, ['false', 'Liked']]);
    await pg.evaluate(() => document.querySelector('.frone[data-w="wm"] .fact[aria-pressed]').click()); await pg.waitForTimeout(900);
    is([!!(await liked()), (await heart())[0]], [true, 'true']);
    await pg.evaluate(() => document.querySelector('.frone[data-w="wm"] .fact[aria-pressed]').click()); await pg.waitForTimeout(900);
    is([!!(await liked()), (await heart())[0]], [false, 'false']);
  });
  await t('«More» on a friend\'s card compares lifts, saves the workout as a programme and opens the profile', async () => {
    await more(me);
    const open = h => pg.evaluate(h => { frMore(h); return [document.querySelector('.frmoresheet h3').textContent, [...document.querySelectorAll('.frmoresheet .k-row, .frmoresheet [class*="saf"]')].map(e => ['safcompare', 'safsave', 'safprofile'].find(c => e.classList.contains(c))).filter(Boolean)]; }, h);
    is(await pg.evaluate(() => document.querySelector('.frone .frmore').getAttribute('aria-label')), 'More about Masha');
    is(await open('masha'), ['Masha', ['safcompare', 'safsave', 'safprofile']]);
    await pg.evaluate(() => document.querySelector('.frmoresheet .safcompare').click()); await pg.waitForTimeout(300);
    is(await pg.evaluate(() => [NAV[NAV.length - 1].screen, NAV[NAV.length - 1].params.handle]), ['vs', 'masha']);
    await pg.evaluate(() => navBack()); await pg.waitForTimeout(300);
    is(await open('taras'), ['Taras', ['safcompare', 'safprofile']], 'no exercises, nothing to save: ');
    await pg.evaluate(() => document.querySelector('.frmoresheet .safprofile').click()); await pg.waitForTimeout(300);
    is(await pg.evaluate(() => [NAV[NAV.length - 1].screen, NAV[NAV.length - 1].params.handle]), ['friend', 'taras']);
  });
  await t('a woman\'s workout is drawn on the woman\'s mannequin for a man reading it, and only a friend is told whose', async () => {
    await more(me);
    const drawn = () => pg.evaluate(() => { ST.profile.sex = 'm'; const seen = [], real = bplFig; bplFig = function (a, w, s, h) { seen.push(s); return real(a, w, s, h); };
      try { frCard(true, true); } finally { bplFig = real; } return [...new Set(seen)]; });
    is(await drawn(), ['f', ''], 'Masha\'s, then Taras\'s who has not said');
    await train(stranger, 'ws', 0, 'Followed only', { fig: 'f' }); await train(taras, 'wt', 3, 'Legs', { fig: '<b>' });
    const f = {}; (await W.call('GET', 'feed', undefined, me)).data.feed.forEach(w => { f[w.id] = w.fig; });
    is([f.wm, f.ws, f.wt], ['f', null, null], 'fig');
  });
  await t('the phone sends the mannequin with a workout, and once more for the newest ones when it changes', async () => {
    const r = await pg.evaluate(async () => { const keep = [ST.profile.sex, CL().synced, CL().figSent, api, CL().token, CL().user], sent = [];
      api = async (p, o) => { sent.push(o.body.workouts.map(w => w.payload.fig)); return {}; }; CL().token = 't'; CL().user = { handle: 'x' };
      CL().synced = {}; ST.sessions.forEach(s => { CL().synced[s.id] = 1; }); CL().figSent = 'm'; CL().bells = 1; ST.profile.sex = 'f';   // bells: the tonnage of dumbbell pairs has gone again already (the next test)
      try { await cloudPush(); await cloudPush(); ST.profile.sex = ''; await cloudPush(); return [sent, ST.sessions.length >= 5]; }
      finally { [ST.profile.sex, CL().synced, CL().figSent, api, CL().token, CL().user] = keep; } });
    is(r, [[['f', 'f', 'f', 'f', 'f']], true]);
  });
  await t('a workout with a pair of dumbbells goes once more with its tonnage counted for both; the others do not, and only once', async () => {
    const r = await pg.evaluate(async () => { const keep = [ST.sessions, CL().synced, CL().figSent, CL().bells, api, CL().token, CL().user], sent = [];
      api = async (p, o) => { sent.push(o.body.workouts.map(w => w.id)); return {}; }; CL().token = 't'; CL().user = { handle: 'x' };
      const ses = (id, date, exId) => Object.assign({}, keep[0][0], { id, date, entries: [{ exId, sets: [{ w: 20, reps: 10, done: true, warm: false }] }] });
      /* two with a pair (a dumbbell fly, a dumbbell bench press), one with a barbell, one with a single dumbbell held in both hands */
      ST.sessions = [ses('old', '2026-12-01', 's_dumbbell_fly'), ses('bar', '2026-12-02', 's_bench_press'), ses('one', '2026-12-03', 's_goblet_squat'), ses('new', '2026-12-04', 's_dumbbell_bench_press')];
      CL().synced = {}; ST.sessions.forEach(s => { CL().synced[s.id] = 1; }); CL().figSent = SEX(); CL().bells = 0;
      try { await cloudPush(); await cloudPush(); return sent; }
      finally { [ST.sessions, CL().synced, CL().figSent, CL().bells, api, CL().token, CL().user] = keep; } });
    is(r, [['new', 'old']]);
  });
  await t('an unnamed workout says Training once, with no date in another language; a real name with a dot stays', async () => {
    is(await pg.evaluate(() => ['Тренування · 21 груд.', 'Workout · 21 Dec', '', 'Workout · Legs', 'D1 · Upper · W3'].map(x => frTitle({ title: x }))),
      ['Training', 'Training', 'Training', 'Workout · Legs', 'D1 · Upper · W3']);
  });
  await t('two requests wait: the count is on the card, its row leads to Friends, and nothing repeats it below', async () => {
    await more(me);
    const c = await card();
    is([c.tab, c.need], ['2', [true]]);
    await pg.evaluate(() => document.querySelector('.frcard [data-need="friends"]').click());
    is(await pg.evaluate(() => [NAV[NAV.length - 1].screen, crewTab()]), ['crew', 'friends']);
  });
  await t('Accept on the card makes a friend on the server and takes one off the red count', async () => {
    await more(me);
    const who = await pg.evaluate(() => { const b = document.querySelector('.frcard .k-btn.primary'); const h = /frAccept\('([^']+)'/.exec(b.getAttribute('onclick'))[1]; b.click(); return h; });
    await pg.waitForTimeout(900);
    const row = W.DB.db.prepare('SELECT status FROM friends WHERE user_id = ? AND friend_id = ?').get(me.id, { nazar, olena }[who].id);
    is(row.status, 'accepted', who);
    const c = await card();
    is([c.faces, c.tab, c.need], [3, '1', [true]]);
  });
  await t('a blocked friend is gone from the card, face and workout', async () => {
    is((await W.call('POST', 'blocks', { handle: 'masha' }, me)).status, 200);
    await more(me);
    const c = await card();
    is(c.faces, 2, 'faces'); ok(!/Masha/.test(c.text) && /Taras .* Legs/.test(c.text), c.text);
  });
  await t('the friends arriving do not take the weight being typed', async () => {
    let go; hold = new Promise(r => { go = r; });
    await pg.evaluate(() => { CREWDATA = {}; FRM.at = 0; NAV = []; TAB = 'me'; render(); bwSheet(); });
    await pg.click('#bwin'); await pg.keyboard.type('83.4');
    go(); hold = null; await pg.waitForTimeout(700); await answered();
    is(await pg.evaluate(() => [document.activeElement.id, document.querySelector('#bwin').value, !!CREWDATA.friends]), ['bwin', '83.4', true]);
    await pg.evaluate(() => closeSheet());
  });
  await t('another account on the same phone never sees the last one\'s friends; with none: three reasons and one invitation', async () => {
    down = true; await more(lone);
    ok(!/Taras|Legs/.test((await card()).text), 'the last account\'s friends');
    down = false; await more(lone);
    const c = await card();
    is([c.faces, c.bring], [0, 1]);
    is(await pg.evaluate(() => [...document.querySelectorAll('.frpts li')].map(e => e.innerText.trim())), ['See each other\'s workouts', 'Compete week by week', 'Chat and train together']);
    await pg.evaluate(() => document.querySelector('.frcard [onclick="bringOpen()"]').click());
    await pg.waitForSelector('.br-qr', { timeout: 5000 });
    ok(/\/\?inv=\w+/.test(await pg.evaluate(() => clInvUrl(CLINV.token))), 'no invite link');
    ok(!/[€$%]|reward|discount|premium|free/i.test(await pg.evaluate(() => document.querySelector('#view').innerText)), 'a reward is promised');
  });
  await t('no answer from the server: no error, no "No friends yet", and Friend requests stays reachable', async () => {
    down = true;
    await pg.evaluate(() => { closeSheet(); CREWDATA = {}; document.querySelectorAll('.toast').forEach(e => e.remove()); });
    await more(me);
    await pg.evaluate(() => { PULSE = { requests: 1, unread: 0, invites: 0, last: null }; render(); }); await pg.waitForTimeout(400);
    const c = await card();
    is([c.faces, c.bring, c.need], [0, 1, [false]]);
    ok(!/No friends yet/.test(c.text), c.text);
    ok(!(await pg.evaluate(() => !!document.querySelector('.toast'))), 'an error was shown');
    down = false;
  });
  await t('signed out: the sign-in screen stands there, no friends card and nobody to invite', async () => {
    await more(null);
    is(await pg.evaluate(() => [!!document.querySelector('.signin #au_mail'), document.querySelectorAll('.frcard').length, document.querySelectorAll('[onclick*="bringOpen()"]').length]), [true, 0, 0]);
    await more(me);
  });
  await t('gym and body have separate, equal tiles, on the narrowest phone too', async () => {
    for (const sex of ['m','f']) for (const w of [320,375,390,430]) {
      await pg.setViewportSize({ width: w, height: 800 });
      const r = await pg.evaluate(sex => { ST.profile.sex = sex; TAB = 'me'; NAV = []; render();
        return [...document.querySelectorAll('.metiles .metile')].map(e => { const b = e.getBoundingClientRect(); return [Math.round(b.top), Math.round(b.width)]; }); },sex);
      is(r.length, sex==='m'?3:4, 'tiles');
      if(sex==='f')ok(r[2][0]>r[0][0], 'second row');
      ok(r.every((x,i) => x[0] === r[sex==='f'&&i>=2?2:0][0] && Math.abs(x[1] - r[0][1]) <= 1), w + ': ' + JSON.stringify(r));
    }
  });
  is(P.errors, [], 'page errors');
  await P.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
