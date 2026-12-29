/* OVERHUMAN — Wahoo, Polar, Hammerhead in the running app: what the person sees in each state, and a real .FIT
   (test/fixtures/rides) arriving from a connected service. The server's answers are stood in; the Worker side is
   test/worker-links.test.js.

     node test/links-screen.test.js
*/
const { boot } = require('./probe.js'), fs = require('fs'), path = require('path'), zlib = require('zlib');
let pass = 0, fail = 0;
async function t(n, f) { try { await f(); pass++; console.log('PASS ' + n); } catch (e) { fail++; console.log('FAIL ' + n + ': ' + e.message); } }
function is(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' expected ' + JSON.stringify(b) + ', got ' + JSON.stringify(a)); }
function ok(c, m) { if (!c) throw new Error(m || 'not true'); }
const FIT = n => zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'fixtures', 'rides', n)));
/* expected.json (another reader, the FIT SDK's): cycling, 2011-11-02 13:32:51 UTC, 2261.85 s, 201 W, 148 bpm. */
const FILES = { ride: FIT('garmin-edge800-indoor.fit.gz'), broken: Buffer.from('not a fit file') };
const SIGNIN = "CL().token='tok';CL().user={handle:'anna',name:'Anna'};";
const svc = (id, name, o) => Object.assign({ id, name, ready: true, on: false, lost: false, since: null, waiting: 0 }, o);

(async () => {
  for (const lang of ['en', 'uk']) {
    let P; try { P = await boot({ lang, seed: 'lifter', state: SIGNIN, page: { viewport: { width: 375, height: 740 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' } }); } catch (e) { console.log('boot failed: ' + e.message); }
    if (!P) { console.log('\n0 passed, 1 failed'); process.exit(1); }
    const pg = P.page, ev = (f, a) => pg.evaluate(f, a); let LINKS = [], WAIT = [], TAKEN = [], asked = [], down = false, slow = 0;
    await pg.route('**/api/links/**', async r => {
      const p = new URL(r.request().url()).pathname.replace('/api/links/', ''), J = (o, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(o) }); asked.push(p);
      if (p === 'status') { const l = LINKS; if (slow) await new Promise(r => setTimeout(r, slow)); return J({ links: l }); }   // what the server knew when it was asked
      if (down) return J({ error: 'links.later' }, 502);
      if (/\/waiting$/.test(p)) return J({ ids: p.startsWith('wahoo') ? WAIT.filter(x => !TAKEN.includes(x)) : [] });
      if (/\/file\//.test(p)) { const b = FILES[p.split('/').pop().replace(/\d+$/, '')]; return b ? r.fulfill({ status: 200, contentType: 'application/octet-stream', body: b }) : J({ error: 'links.nofile' }, 404); }
      if (/\/taken$/.test(p)) { TAKEN.push(...r.request().postDataJSON().ids); return J({ ok: true }); }
      return J({ ok: true });
    });
    const text = () => ev(() => document.querySelector('.k-screen').innerText);
    const rows = async l => { LINKS = l; await ev(() => { NAV = []; TAB = 'me'; connectOpen(); }); await pg.waitForFunction(() => LINKSTAT && GSTAT && CSTAT); await pg.waitForTimeout(150); return ev(() => [...document.querySelectorAll('.k-row')].map(x => x.innerText.replace(/\s+/g, ' ').trim()).filter(x => /^(Wahoo|Polar|Hammerhead)/.test(x))); };
    const open = async l => { await rows(l); await pg.click('.k-row:has-text("Wahoo")'); await pg.waitForTimeout(150); return text(); };
    /* The page syncs by itself too (900 ms after a load, and when it comes back to the front), and a sync asked for while
       one is running is passed over: it returns 0 at once, having asked nothing. So the test's own sync waits for the page's
       to end first, in the page, where nothing can start between the wait and the call. (CI, 28 Dec: "eight days … expected
       the Wahoo workout gone" - the test asked 0.9 s after the reload of the case before it.) */
    const sync = (force, off) => ev(async a => { while (LINKBUSY || LINKLOAD) await new Promise(r => setTimeout(r, 20)); if (a.off) ST.settings.linksOn = false; return linksSync(a.force); }, { force: !!force, off: !!off });
    const rides = () => ev(() => ST.activities.filter(a => a.date === '2011-11-02').map(a => ({ type: a.type, dur: Math.round(a.dur), pw: a.pw, hr: a.hr, imp: !!a.imp })));

    await t(lang + ': without keys no row is there; with a key only that service', async () => {
      is(await rows([svc('wahoo', 'Wahoo', { ready: false }), svc('polar', 'Polar', { ready: false })]), []);
      const r = await rows([svc('wahoo', 'Wahoo'), svc('polar', 'Polar', { ready: false })]); is(r.length, 1); ok(/Not connected|Не підключено/.test(r[0]), r[0]);
    });
    await t(lang + ': not connected, ended and connected each say so, with one next step', async () => {
      const a = await open([svc('wahoo', 'Wahoo')]); ok(/Connect Wahoo|Підключити Wahoo/.test(a), a);
      const b = await open([svc('wahoo', 'Wahoo', { lost: true })]); ok(/no longer lets us in|більше не дає доступу/.test(b), b);
      const c = await open([svc('wahoo', 'Wahoo', { on: true })]); ok(/Disconnect|Відключити/.test(c) && !/Connect Wahoo|Підключити Wahoo/.test(c), c);
      if (lang === 'en') ok(!/[а-яіїєґ]/i.test(a + b + c), 'Cyrillic in English');
    });
    await t(lang + ': a ride arrives with its numbers, is told as taken, survives a reload, and does not come twice', async () => {
      LINKS = [svc('wahoo', 'Wahoo', { on: true })]; WAIT = ['ride1', 'gone1', 'broken1'];
      is(await sync(true), 1);
      const want = [{ type: 'bike', dur: 38, pw: 201, hr: 148, imp: true }];
      const got = await rides(); is(got.map(x => [x.pw, x.hr, x.imp]), want.map(x => [x.pw, x.hr, x.imp])); ok(Math.abs(got[0].dur - 37.7) < 1, 'length ' + got[0].dur);
      is(TAKEN.slice().sort(), ['broken1', 'ride1'], 'one with no file yet is asked for again');
      WAIT = ['ride2']; is(await sync(true), 0, 'the same ride under another id'); is((await rides()).length, 1); ok(TAKEN.includes('ride2'));
      await pg.reload(); await pg.waitForFunction(() => typeof ST === 'object' && ST.activities); is((await rides()).length, 1);
    });
    await t(lang + ': a ride deleted here does not come back', async () => {
      await ev(() => { const a = ST.activities.find(a => a.date === '2011-11-02'); if (typeof actDrop === 'function') actDrop(a.id); else { ST.extGone = (ST.extGone || []).concat(actExts(a)); dropRec('act', a.id); ST.activities = ST.activities.filter(x => x.id !== a.id); save(); } });
      WAIT = ['ride3']; await sync(true); is(await rides(), []);
    });
    await t(lang + ': one that might be a double is not added; the person is asked, and "both" adds it', async () => {
      await ev(() => { ST.extGone = []; ST.activities.push({ id: 'hand', type: 'bike', date: '2011-11-02', dur: 38, source: 'manual' }); save(); });
      WAIT = ['ride4']; TAKEN = []; is(await sync(true), 0); is([(await rides()).length, TAKEN], [1, []]);
      const s = await open([svc('wahoo', 'Wahoo', { on: true })]); ok(/already have: 1|вже є: 1/.test(s), s);
      await pg.click('#ln_held button'); await pg.waitForFunction(() => IMP && document.querySelector('#scrim'));
      await ev(() => { ridesMaybe('add'); importGo(); }); await pg.waitForTimeout(200);
      is([(await rides()).length, TAKEN], [2, ['ride4']]); is(await ev(() => LINKHOLD.wahoo.length), 0);
      await ev(() => { closeSheet(); });
    });
    await t(lang + ': a service that fails takes nothing and breaks nothing', async () => {
      down = true; WAIT = ['ride5']; TAKEN = []; is(await sync(true), 0); is(TAKEN, []); down = false;
    });
    await t(lang + ': nothing is asked of the server while no service is connected and nothing of Wahoo\'s is held', async () => {
      /* A look still on its way: its answer turns linksOn back on, so it ends before the link goes off (CI, 24 Dec). */
      LINKS = [svc('wahoo', 'Wahoo', { on: true })]; slow = 400; await ev(() => { linksSync(true); }); await pg.waitForFunction(() => !LINKBUSY); await ev(() => { ST.settings.linksOn = false; ST.activities = ST.activities.filter(a => a.via !== 'wahoo'); });   /* nothing of Wahoo's held either: what it brought has to be watched */   /* the reload's own look for workouts has ended */ asked = []; await ev(() => linksSync()); is(asked, []); slow = 0;
    });
    await t(lang + ': back from the approval page: said, and on the service\'s screen', async () => {
      LINKS = [svc('wahoo', 'Wahoo', { on: true })]; WAIT = [];
      await ev(() => { history.replaceState(null, '', '/?link=wahoo&s=connected'); linkBack(); }); await pg.waitForTimeout(400);
      is(await ev(() => [NAV.map(n => n.screen), location.search]), [['connect', 'link'], '']); ok(/Wahoo/.test(await text()));
    });
    /* Wahoo's agreement (docs/legal/connection-terms.md): what it brought is deleted when the link ends. */
    const has = () => ev(() => ST.activities.filter(a => ['w1', 'g1', 'p1'].includes(a.id)).map(a => [a.id, a.pw, a.hr, (a.srcs || []).length]));
    const put = () => ev(() => { ST.activities = ST.activities.filter(a => a.date !== '2011-11-02').concat([{ id: 'w1', date: '2026-12-01', type: 'bike', dur: 60, source: 'file', ext: 'file:1', via: 'wahoo' },
      { id: 'g1', date: '2026-12-02', type: 'bike', dur: 50, hr: 140, pw: 210, source: 'garmin', ext: 'garmin:2', srcs: [{ ext: 'file:2', app: 'Wahoo', via: 'wahoo', keys: ['pw'] }] },
      { id: 'p1', date: '2026-12-03', type: 'run', dur: 30, source: 'file', ext: 'file:3', via: 'polar' }].filter(x => !ST.activities.some(a => a.id === x.id))); save(); });
    const FULL = [['w1', null, null, 0], ['g1', 210, 140, 1], ['p1', null, null, 0]], LEFT = [['g1', null, 140, 0], ['p1', null, null, 0]];
    const day = d => Date.now() - d * 86400e3;
    await t(lang + ': a ride from Wahoo is marked as its own, and picked again by hand it becomes the person\'s', async () => {
      await ev(() => { ST.extGone = []; ST.activities = ST.activities.filter(a => a.date !== '2011-11-02'); save(); });
      LINKS = [svc('wahoo', 'Wahoo', { on: true })]; WAIT = ['ride6']; TAKEN = []; is(await sync(true), 1);
      const via = () => ev(() => ST.activities.filter(a => a.date === '2011-11-02').map(a => a.via)); is(await via(), ['wahoo']);
      await ev(b => { importCommit([rideFromBytes('mine.fit', new Uint8Array(b))], {}); }, [...FILES.ride]); is(await via(), [null]);
    });
    await t(lang + ': disconnecting Wahoo says how many workouts go and deletes them after a reload too; Polar\'s stay', async () => {
      await put(); is(await has(), FULL); LINKS = [svc('wahoo', 'Wahoo', { on: true })]; await open(LINKS);
      /* the charts on this phone (data/ride-traces.js), and one of a ride another phone has deleted */
      const charts = () => ev(async () => { const o = []; for (const n of [1, 2, 3, 9]) if (await photoGet(traceKey('file:' + n))) o.push(n); return o });
      await ev(async () => { for (const n of [1, 2, 3, 9]) await photoPut(traceKey('file:' + n), { v: 1 }) }); is(await charts(), [1, 2, 3, 9]);
      await pg.click('button:has-text("' + (lang === 'en' ? 'Disconnect' : 'Відключити') + '")'); await pg.waitForSelector('#scrim'); await pg.waitForTimeout(200);
      const q = await ev(() => document.querySelector('#scrim').innerText); ok(/Wahoo brought \(1\) are deleted|прийшли з Wahoo \(1\), тут видаляться/.test(q), q); is(await has(), FULL, 'asked, not yet done');
      LINKS = [svc('wahoo', 'Wahoo')]; await pg.locator('#scrim button', { hasText: lang === 'en' ? 'Disconnect' : 'Відключити' }).last().click(); await pg.waitForFunction(() => !ST.activities.some(a => a.id === 'w1'));
      is(await has(), LEFT); await pg.waitForTimeout(200); ok(!(await charts()).some(n => n < 3), 'its charts go with it'); await ev(() => traceSweep()); await pg.waitForTimeout(200); is(await charts(), [3], 'Polar\'s chart stays, the orphan goes');
      ok(await ev(() => isGone('act', 'w1') && !(ST.extGone || []).includes('file:1')), 'tombstone, and free to come back');
      await pg.reload(); await pg.waitForFunction(() => typeof ST === 'object' && ST.activities); is(await has(), LEFT);
    });
    await t(lang + ': access ended on Wahoo\'s side: the date is said, and only a week later the workouts go; an error deletes nothing', async () => {
      await ev(() => { ST.activities = ST.activities.filter(a => !['g1', 'p1'].includes(a.id)); save(); }); await put();
      const s = await open([svc('wahoo', 'Wahoo', { lost: true, lostAt: day(6) })]); ok(/Connect again before|Підключи знову до/.test(s), s); is(await has(), FULL, 'six days');
      await ev(() => { LINKSTAT = null; }); await pg.route('**/api/links/status', r => r.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"x"}' })); await ev(() => linksFetch()); is(await has(), FULL, 'an error'); await pg.unroute('**/api/links/status');
      /* the page's own sync is in the air, asked while the server still said six days, when the eighth day's is asked for */
      const n = asked.length; slow = 300; await ev(() => { linksSync(); }); while (asked.slice(n).indexOf('status') < 0) await new Promise(r => setTimeout(r, 5)); slow = 0;
      LINKS = [svc('wahoo', 'Wahoo', { lost: true, lostAt: day(8) })]; ok(await ev(() => LINKBUSY), 'the page was no longer syncing: this case would not show the race');
      await sync(false, true); is(await has(), LEFT, 'eight days, on a phone that no longer asks by itself');
    });
    await t(lang + ': before Wahoo goes the gear says how much each thing loses, by hand and when access ended; nothing while Gear is closed; the ids go', async () => {
      /* The case before leaves the server saying "ended eight days ago", and the page may still be syncing on that answer:
         if it ends after the workouts below are put back, it deletes them, and the question counts (0). So the server says
         connected again, the old answer is forgotten and the page's own sync has ended before anything is set up. (CI, 29 Dec,
         PR 821: "Тренування, які прийшли з Wahoo (0)" under 4 browsers at once; it passed alone.) */
      LINKS = [svc('wahoo', 'Wahoo', { on: true })]; await ev(async () => { while (LINKBUSY || LINKLOAD) await new Promise(r => setTimeout(r, 20)); LINKSTAT = null; });
      await ev(() => { ST.activities = ST.activities.filter(a => !['g1', 'p1'].includes(a.id)); save(); }); await put();
      const id = await ev(() => { delete ST.gone['act:w1']; const w = ST.activities.find(a => a.id === 'w1'), g = ST.activities.find(a => a.id === 'g1'); w.dist = 24.5; g.dist = 10; g.srcs[0].keys = ['pw', 'dist']; ST.gear = {}; save();
        const x = gearAdd({ kind: 'bike', name: 'Gravel' }); gearAdd({ kind: 'bike', name: 'Idle' }); gearAssign(['e:file:1', 'e:garmin:2'], x); return x; });
      const ask = async () => { await open([svc('wahoo', 'Wahoo', { on: true })]); await ev(() => linkOffAsk('wahoo')); await pg.waitForSelector('#scrim h3'); return ev(() => { const s = document.querySelector('#scrim').innerText; closeSheet(); return s; }); };
      const SAY = lang === 'en' ? /Your gear loses what it gathered on them: Gravel 34\.5.km\./ : /Спорядження втратить те, що набрало на них: Gravel 34,5.км\./;
      await ev(() => { GEAR_OPEN = false; }); const shut = await ask(); ok(!/Gravel/.test(shut), shut); await ev(() => { GEAR_OPEN = true; });
      const q = await ask(); ok(SAY.test(q) && !/Idle/.test(q), q);
      const s = await open([svc('wahoo', 'Wahoo', { lost: true, lostAt: day(6) })]); ok(SAY.test(s), s);
      ok(await ev(() => JSON.stringify(ST.gear).includes('file:1')), 'ASSUMPTION BROKEN: no choice to take out'); is(await ev(() => linkPurge('wahoo')), 1);
      await pg.reload(); await pg.waitForFunction(() => typeof ST === 'object' && ST.activities);
      is(await ev(i => [Object.keys(ST.gear.use), Object.keys(CL().dec || {}).filter(k => k.startsWith('gear.use.')), gearUsed(i).km], id), [['e:garmin:2'], ['gear.use.e:garmin:2'], 0]);
    });
    await t(lang + ': no error on the page', async () => is(P.errors, []));
    await P.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
