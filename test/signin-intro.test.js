/* The introduction before the first sign-in (ui/screen-intro.js; Ivan, 24 Dec: «До входу 3–4 екрани знайомства, що дає додаток,
   потім вхід»), and the sketch of a phone whose workouts belong to no account. Both are switched off until Ivan's yes: the
   first check holds that; the rest switch them on in the running app (test/probe.js).

     node test/signin-intro.test.js                                                                            */
const { boot } = require('./probe.js');
let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++; } catch (e) { console.log('FAIL ' + n + ': ' + (e && e.message)); fail++; } }
function ok(c, m) { if (!c) throw new Error(m || 'not true'); }
function is(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)); }
const wire = p => p.route('**/api/**', r => r.fulfill({ status: 503, contentType: 'application/json', body: '{}' }));
const open = async (lang, w, h, o) => { const P = await boot(Object.assign({ lang, seed: 'none', session: false, onboarded: false, wire, page: { viewport: { width: w, height: h }, isMobile: true, hasTouch: true } }, o));
  if (!P) { console.log('SKIP: playwright is not installed here'); process.exit(1); } return P; };
const at = p => p.evaluate(() => document.querySelector('.intro') ? introAt() : document.querySelector('#au_mail') ? 'signin' : SCREEN);
const show = (p, n) => p.evaluate(n => { INTRO_ON = true; CL().intro = n; render(); }, n);

(async () => {
  for (const [lang, w, h] of [['uk', 375, 667], ['en', 390, 844]]) {
    const P = await open(lang, w, h), p = P.page;
    if (lang === 'uk') await t('switched off: a new phone sees the sign-in screen, as today', async () => { is(await p.evaluate(() => [INTRO_ON, SIGN_WAITS]), [false, false]); is(await at(p), 'signin'); });
    await t(lang + ' ' + w + ': Next goes through all four and the last one opens the sign-in; a reload stays where it was', async () => {
      await show(p, 0); const seen = []; for (let i = 0; i < 4; i++) { seen.push(await at(p)); await p.click('.intro .k-btn.primary'); } is(seen, [0, 1, 2, 3]); is(await at(p), 'signin');
      await show(p, 0); for (let i = 0; i < 2; i++) await p.click('.intro .k-btn.primary'); await p.reload({ waitUntil: 'load' }); await p.evaluate(() => { INTRO_ON = true; render(); }); is(await at(p), 2); });
    await t(lang + ' ' + w + ': "Sign in" in the corner leaves from any of them, and they do not come back', async () => {
      for (let i = 0; i < 4; i++) { await show(p, i); await p.click('.intro-skip'); is(await at(p), 'signin', i); } await p.evaluate(() => render()); is(await at(p), 'signin'); });
    await t(lang + ' ' + w + ': a swipe left goes on, right goes back, never before the first; a finger moving down does nothing', async () => {
      const swipe = (dx, dy) => p.evaluate(([dx, dy]) => { const el = document.querySelector('.intro'), ev = (n, x, y) => el.dispatchEvent(Object.assign(new Event(n, { bubbles: true }), { changedTouches: [{ clientX: x, clientY: y }] })); ev('touchstart', 200, 300); ev('touchend', 200 + dx, 300 + dy); }, [dx, dy]);
      await show(p, 0); await swipe(120, 0); is(await at(p), 0); await swipe(-120, 10); is(await at(p), 1); await swipe(-60, 200); is(await at(p), 1); await swipe(-20, 0); is(await at(p), 1); await swipe(120, 0); is(await at(p), 0); });
    await t(lang + ' ' + w + ': the picture and the line stay inside the page’s margins, whole, and no animal comes twice', async () => {
      const pics = [];
      for (let i = 0; i < 4; i++) { await show(p, i); await p.waitForFunction(() => { const m = document.querySelector('.intro img'); return m.complete && m.naturalWidth > 0; });
        const r = await p.evaluate(() => { const B = q => { const r = document.querySelector(q).getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, h: r.height, w: r.width }; }, g = document.querySelector('.intro');
          return { im: B('.intro img'), h: B('.intro h1'), go: B('.intro .k-btn.primary'), top: B('.intro-top'), skip: B('.intro-skip'), scroll: [g.scrollWidth - g.clientWidth, g.scrollHeight - g.clientHeight], W: innerWidth, src: document.querySelector('.intro img').getAttribute('src') }; });
        pics.push(r.src.replace(/.*\//, '')); is(r.scroll, [0, 0], i + ' scrolls');
        for (const k of ['im', 'h', 'go', 'top']) ok(r[k].l >= 24 && r[k].r <= r.W - 24, i + ' ' + k + ' past the margin ' + JSON.stringify(r[k]));
        ok(r.im.t >= r.top.b && r.h.t >= r.im.b && r.go.t >= r.h.b, i + ' one over another'); ok(r.im.h >= 220, i + ' the picture is lost: ' + r.im.h); ok(r.skip.h >= 44 && r.skip.w >= 44, 'small target'); }
      is(new Set(pics).size, 4); });
    await t(lang + ' ' + w + ': with reduced motion nothing moves', async () => {
      await p.emulateMedia({ reducedMotion: 'reduce' }); await show(p, 0); await p.click('.intro .k-btn.primary'); is(await p.evaluate(() => document.querySelector('.intro').getAnimations({ subtree: true }).length), 0); });
    if (lang === 'uk') await t('whoever has been here before goes straight to the sign-in: an email, an account’s phone, an invitation, a record', async () => {
      const each = [['CL().email="a@example.no"', 'CL().email=""'], ['CL().owner="u1"', 'CL().owner=""'], ['ST.profile.bw=[{kg:80,date:today()}]', 'ST.profile.bw=[]']];
      for (const [on, off] of each) { await show(p, 0); is(await at(p), 0, on + ' before'); await p.evaluate(x => { eval(x); render(); }, on); is(await at(p), 'signin', on); await p.evaluate(x => eval(x), off); }
      await show(p, 0); await p.evaluate(() => { ST.invite = { k: 'add', v: 'marta', at: Date.now(), go: true }; render(); }); is(await at(p), 'signin'); });
    is(P.errors, []); await P.close();
  }
  const P = await open('uk', 375, 667, { seed: 'lifter', onboarded: true }), p = P.page;
  await t('the sketch of waiting workouts: how many, a button that saves them, and nothing changed on the phone', async () => {
    const n = await p.evaluate(() => { CL().owner = ''; CL().ownerName = ''; SIGN_WAITS = true; INTRO_ON = true; render(); return ST.sessions.length; }); is(await at(p), 'signin'); ok((await p.textContent('.signin h1')).startsWith(n + ' '));
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('#au_save')]); is(JSON.parse(require('fs').readFileSync(await d.path(), 'utf8')).sessions.length, n); is(await p.evaluate(() => ST.sessions.length), n);
    await p.evaluate(() => { CL().owner = 'u1'; render(); }); ok(!(await p.$('#au_save')), 'shown on an account’s phone'); is(P.errors, []); });
  await P.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
