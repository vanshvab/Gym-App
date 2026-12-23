/* OVERHUMAN — a new person sees the dark theme, whatever their phone is set to; nobody else's theme moves.

   Ivan, 23 Dec: «дефолтною завжди є темна тема»; asked whether new people should start in it: «так». Held here, on a phone
   set to light, with a real reload:
   - nothing stored: dark from the first paint, before any script of the app has run, and the browser's bar is dark too;
   - a state that says "as the system" stays light, one that says light stays light;
   - "as the system" chosen by a new person is an answer: it is there after a reload;
   - a new phone signing into an account: the account's theme is taken, "as the system" included, and a new account
     takes the phone's.
     node test/dark-first.test.js */
const { boot } = require('./probe.js');
let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++; } catch (e) { console.log('FAIL ' + n + ': ' + (e && e.message)); fail++; } }
const is = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(m + ': got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)); };

(async () => {
  const P = await boot({ lang: 'en', seed: 'none', page: { viewport: { width: 390, height: 844 }, colorScheme: 'light' } });
  if (!P) { console.log('SKIP no browser'); console.log('\n0 passed, 1 failed'); process.exit(1); }
  const url = P.page.url().split('#')[0];
  /* What is on the glass: is the page dark, and which bar would the browser draw on this light phone. */
  const seen = pg => pg.evaluate(() => {
    const l = c => { const m = c.match(/[\d.]+/g).map(Number); return (m[0] + m[1] + m[2]) / 3 < 128 ? 'dark' : 'light'; };
    const bar = [...document.querySelectorAll('meta[name="theme-color"]')].find(m => matchMedia(m.media).matches).content;
    return { page: l(getComputedStyle(document.body).backgroundColor), bar: parseInt(bar.slice(1, 3), 16) < 128 ? 'dark' : 'light' };
  });
  /* A phone of its own: `stored` is what the app finds there, `bare` keeps every script of the app from loading. */
  const phone = async (stored, bare) => {
    const c = await P.browser.newContext({ colorScheme: 'light', viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }), pg = await c.newPage();
    if (bare) await pg.route('**/js/**', r => r.abort());
    if (stored) await pg.addInitScript(s => { if (!localStorage.getItem('overhuman.v1')) localStorage.setItem('overhuman.v1', s); }, JSON.stringify(stored));
    await pg.goto(url, { waitUntil: 'load' });
    return { pg, close: () => c.close() };
  };
  const state = th => ({ v: 2, profile: { name: 'Olena', lm: {} }, settings: { rest: 150, theme: th, unit: 'kg' }, mesos: [], sessions: [] });

  await t('a new person on a light phone: dark, the browser bar too', async () => {
    const a = await phone(); is(await seen(a.pg), { page: 'dark', bar: 'dark' }, 'first visit'); await a.close();
  });
  await t('dark is there before the app has run', async () => {
    const a = await phone(null, true); is((await seen(a.pg)).page, 'dark', 'new person');
    await a.close();
    const b = await phone(state('light'), true); is((await seen(b.pg)).page, 'light', 'chose light'); await b.close();
    const c = await phone(state(''), true); is((await seen(c.pg)).page, 'light', 'as the system'); await c.close();
    const d = await phone(state('dark'), true); is((await seen(d.pg)).page, 'dark', 'chose dark'); await d.close();
  });
  await t('whoever already uses the app keeps their theme', async () => {
    for (const [th, want] of [['', 'light'], ['light', 'light'], ['dark', 'dark']]) {
      const a = await phone(state(th));
      is(await seen(a.pg), { page: want, bar: want }, 'theme "' + th + '"');
      is(await a.pg.evaluate(() => ST.settings.theme), th, 'the answer itself');
      await a.close();
    }
  });
  await t('"as the system" chosen by a new person is there after a reload', async () => {
    const a = await phone();
    await a.pg.evaluate(() => setTheme('')); is((await seen(a.pg)), { page: 'light', bar: 'light' }, 'chosen');
    await a.pg.reload({ waitUntil: 'load' }); is((await seen(a.pg)), { page: 'light', bar: 'light' }, 'reloaded');
    await a.close();
  });
  await t('a new phone signs in: the account\'s theme is taken and drawn', async () => {
    for (const [th, want] of [['', 'light'], ['light', 'light'], ['dark', 'dark']]) {
      const a = await phone();
      /* the name is typed before signing in, so the phone counts as one with answers and the two states are merged */
      await a.pg.evaluate(s => { ST.profile.name = 'Olena'; save(); syncApply(syncCombine(s)); save(); render(); }, state(th));
      is(await a.pg.evaluate(() => ST.settings.theme), th, 'account "' + th + '"');
      is((await seen(a.pg)).page, want, 'drawn "' + th + '"');
      await a.close();
    }
  });
  await t('a new phone where Light was tapped first keeps it over an account on the system\'s', async () => {
    const a = await phone();
    await a.pg.evaluate(s => { ST.profile.name = 'Olena'; setTheme('light'); syncApply(syncCombine(s)); }, state(''));
    is(await a.pg.evaluate(() => ST.settings.theme), 'light', 'tapped'); await a.close();
  });
  await t('an account with nothing in it takes the new phone\'s dark', async () => {
    const a = await phone();
    is(await a.pg.evaluate(() => { ST.profile.name = 'Olena'; save(); return syncCombine({}).settings.theme; }), 'dark', 'empty account'); await a.close();
  });
  await P.browser.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL ' + (e && e.stack)); console.log('\n' + pass + ' passed, ' + (fail + 1) + ' failed'); process.exit(1); });
