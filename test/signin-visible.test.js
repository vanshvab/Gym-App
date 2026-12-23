/* OVERHUMAN — signed out, the way to sign in is in plain sight.

   What Ivan saw, 21 Dec: he signed out and could not find how to sign in again — the only way was
   Settings › Profile («Your name») › «Sign in by email»: «Ти повинен винести це іншою кнопкою, зробити
   це зрозуміліше і доступніше», and «підсвічувати червоним… червоним маячком, що не введено».
   Since 22 Dec he went further: «щоб ти завжди мав бути залогінений», nothing opens without an account and the
   «Sign in by email» row leaves Profile. So the old dot and buttons on More and Settings have nobody left to show
   themselves to, and what is asked here is stronger: signed out, wherever the person was, the way in is what is on screen:
   - over More, Settings and Settings > Profile alike the email field, Send code and Google stand in the first screen;
   - no way through to a place without them (test/signin-gate.test.js tries every one);
   and signed in, none of it is drawn, no dot either. Nothing of it writes the state (a read never writes).

     node test/signin-visible.test.js                                                            */
const { boot, SIGNBACK } = require('./probe.js');

let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++; } catch (e) { console.log('FAIL ' + n + ': ' + (e && e.message)); fail++; } }
function ok(c, m) { if (!c) throw new Error(m || 'not true'); }

(async () => {
  for (const lang of ['en', 'uk']) {
    const P = await boot({ lang, seed: 'lifter' });
    if (!P) { console.log('SKIP: playwright is not installed here'); process.exit(1); }
    const pg = P.page;
    const draw = async js => { await pg.evaluate(new Function(js + ';render()')); await pg.waitForTimeout(120); };
    const signBtn = () => pg.evaluate(() => { const b = document.querySelector('#view .k-btn.primary[onclick="authSheet()"]'); return b ? b.getBoundingClientRect().top : null; });
    const kept = () => pg.evaluate(() => localStorage.getItem(KEY));
    const places = [['More', "NAV=[];TAB='me'"], ['Settings', "NAV=[{screen:'settings'}]"], ['Settings > Profile', "NAV=[{screen:'settings'},{screen:'setId'}]"]];

    await t(lang + ': signed in, no dot and no Sign in button, in Profile neither', async () => {
      for (const [n, js] of places) {
        await draw(js);
        ok(await signBtn() == null, n + ': Sign in drawn while signed in');
        ok(!(await pg.evaluate(() => document.querySelector('.tdot,.signin,#view [onclick*="authSheet()"]'))), n + ': a dot or a way to sign in while signed in');
      }
    });

    await t(lang + ': signed out over More, Settings or Profile, the email, Send code and Google are in the first screen', async () => {
      await pg.evaluate(() => { CL().token = null; CL().user = null; save(); });
      const before = await kept();
      for (const [n, js] of places) {
        await draw(js);
        const r = await pg.evaluate(() => ['#au_mail', '#au_go', '.signin [onclick="authGoogle()"]'].map(q => { const e = document.querySelector(q), b = e && e.getBoundingClientRect(); return !!b && b.height >= 44 && b.top >= 0 && b.bottom <= innerHeight; }));
        ok(r.every(Boolean), n + ': ' + JSON.stringify(r));
        ok(await pg.evaluate(() => getComputedStyle(document.getElementById('tabbar')).display === 'none'), n + ': the tab bar is there');
      }
      ok(before === await kept(), 'drawing it signed out wrote the state');
    });

    await t(lang + ': signing in again brings the place back', async () => {
      await pg.evaluate(SIGNBACK); await draw("NAV=[{screen:'settings'}]");
      ok(await pg.evaluate(() => !document.querySelector('.signin') && !!document.querySelector('#view .idsum')), 'Settings did not come back');
    });
    await P.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
