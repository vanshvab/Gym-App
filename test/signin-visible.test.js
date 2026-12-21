/* OVERHUMAN — signed out, the way to sign in is in plain sight.

   What Ivan saw, 21 Dec: he signed out and could not find how to sign in again — the only way was
   Settings › Profile («Your name») › «Sign in by email»: «Ти повинен винести це іншою кнопкою, зробити
   це зрозуміліше і доступніше», and «підсвічувати червоним… червоним маячком, що не введено».
   So, signed out:
   - More and Settings each open with one Sign in button, and it goes straight to the email code;
   - the More tab and the Profile row in Settings carry a red dot named "Not signed in";
   - the old way in (Settings › Profile › Sign in with email) is still there;
   and signed in, none of it is drawn. Nothing of it writes the state (a read never writes).

     node test/signin-visible.test.js                                                            */
const { boot } = require('./probe.js');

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
    const word = lang === 'en' ? 'Not signed in' : 'Не в акаунті';

    await t(lang + ': signed out, More opens with Sign in near the top, and it goes straight to the email code', async () => {
      ok(await pg.evaluate(() => !signedIn()), 'the page is signed in');
      const before = await pg.evaluate(() => localStorage.getItem(Object.keys(localStorage).find(k => /state|overhuman/i.test(k)) || ''));
      await draw("NAV=[];TAB='me'");
      const top = await signBtn();
      ok(top != null, 'no Sign in button on More');
      ok(top < (await pg.evaluate(() => innerHeight)), 'Sign in is below the first screen');
      const after = await pg.evaluate(() => localStorage.getItem(Object.keys(localStorage).find(k => /state|overhuman/i.test(k)) || ''));
      ok(before === after, 'drawing More signed out wrote the state');
      await pg.evaluate(() => document.querySelector('#view .k-btn.primary[onclick="authSheet()"]').click());
      await pg.waitForTimeout(250);
      ok(await pg.evaluate(() => !!document.querySelector('#scrim #au_mail')), 'the email field did not open');
      await pg.evaluate(() => closeSheet()); await pg.waitForTimeout(250);
    });

    await t(lang + ': the More tab carries a red dot named "' + word + '"', async () => {
      await draw("NAV=[];TAB='me'");
      const d = await pg.evaluate(() => { const e = document.querySelector('#tabbar button[data-tab="me"] .tdot'); return e && { name: e.getAttribute('aria-label'), bg: getComputedStyle(e).backgroundColor,
        bad: (() => { const x = document.createElement('i'); x.style.color = 'var(--bad)'; document.body.appendChild(x); const c = getComputedStyle(x).color; x.remove(); return c; })() }; });
      ok(d, 'no dot on the More tab');
      ok(d.name === word, 'the dot is named ' + JSON.stringify(d.name));
      ok(d.bg === d.bad, 'the dot is ' + d.bg + ', not the bad colour ' + d.bad);
    });

    await t(lang + ': Settings opens with Sign in, its Profile row has the dot, and the old way in stays', async () => {
      await draw("NAV=[{screen:'settings'}]");
      ok(await signBtn() != null, 'no Sign in button on Settings');
      ok(await pg.evaluate(() => !!document.querySelector('#view .idsum .tdot[role="img"]')), 'no dot on the Profile row');
      await draw("NAV=[{screen:'settings'},{screen:'setId'}]");
      ok(await pg.evaluate(() => !!document.querySelector('#view button[onclick="closeSheet();authSheet()"]')), 'Settings › Profile lost its Sign in with email');
    });

    await t(lang + ': signed in, no dot and no Sign in button', async () => {
      await pg.evaluate(() => { CL().token = 'tok'; CL().user = { id: 'u1', handle: 'ivan' }; });
      await draw("NAV=[];TAB='me'");
      ok(await signBtn() == null, 'Sign in drawn while signed in');
      ok(!(await pg.evaluate(() => document.querySelector('.tdot'))), 'a dot while signed in');
      await draw("NAV=[{screen:'settings'}]");
      ok(!(await pg.evaluate(() => document.querySelector('.tdot'))), 'a dot on Settings while signed in');
      await pg.evaluate(() => { CL().token = null; CL().user = null; });
      await draw("NAV=[];TAB='me'");
      ok(await pg.evaluate(() => !!document.querySelector('#tabbar button[data-tab="me"] .tdot')), 'the dot did not come back on signing out');
    });
    await P.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
