/* Sign out and Delete account live in one place: the Profile screen that
   Settings opens with (viewSetId, ui/screen-profile.js).

   What Ivan saw, 21 Dec: «І sign out і delete аккаунт повинен бути лише в
   одному місці, повинен бути лише в кабінеті в профайлі. От навіщо ти його
   дублюєш всюди?» — Sign out sat at the foot of Settings AND on Profile, and
   Delete account at the foot of Settings.

   The walk is the layout lint's (every screen and sheet, plus the crew
   screens), signed in, in the old design and the new, with Settings and its
   sections drawn signed in as well. A control is found by what it does — the
   function its tap calls — and, so a copy wired another way cannot hide, by
   its visible name in both languages' spelling. Each must be found on exactly
   one screen, and that screen is Profile.

   The one exception, said here so it cannot grow quietly: the under-16 screen
   (ui/screen-age.js viewAgeUnder) replaces the whole app, so Profile cannot be
   reached from it; its own "Delete my account" is the only way such a person
   has to delete (GDPR Art. 17, App Store 5.1.1(v)). It is walked and must hold
   that one control and no Sign out. */
const path = require('path');
const { boot, must } = require('./probe.js');
const { SCREENS, SHEETS, CREW_SCREENS, CREW_SHEETS, LINT_CLOCK, AGE_OFF } = require('./layout-lint.test.js');

let pass = 0, fail = 0;
const T = [];
const t = (n, f) => T.push([n, f]);
function is(a, b, m) { const x = JSON.stringify(a), y = JSON.stringify(b); if (x !== y) throw new Error((m || '') + ' got ' + x + ' want ' + y) }

const SIGN = "CL().token='t';CL().user={handle:'ivan',name:'Ivan'};";
/* Settings and each of its sections, signed in: the lint draws them signed out, where neither control is drawn. */
const SETTINGS = [
  { id: 'settings signed in', go: "NAV=[{screen:'settings'}]" },
  { id: 'setApp signed in', go: "NAV=[{screen:'settings'},{screen:'setApp'}]" },
  { id: 'setNotif signed in', go: "NAV=[{screen:'settings'},{screen:'setNotif'}]" },
  { id: 'setId signed in', go: "NAV=[{screen:'settings'},{screen:'setId'}]" }];
const AGE = { id: 'age under', go: "window.__ab=window.ageBlocked;window.ageBlocked=function(){return true};NAV=[]", after: "window.ageBlocked=window.__ab" };

/* Runs inside the page: which of the two controls this layer shows. */
function FIND(root) {
  const vis = e => { const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false;
    for (let p = e; p && p !== document; p = p.parentElement) { const c = getComputedStyle(p); if (c.display === 'none' || c.visibility === 'hidden') return false } return true };
  const name = e => String(e.getAttribute('aria-label') || e.innerText || e.textContent || '').replace(/\s+/g, ' ').trim();
  const out = { out: 0, del: 0 };
  root.querySelectorAll('button,a,[role=button],[onclick]').forEach(e => {
    if (!vis(e)) return;
    const oc = e.getAttribute('onclick') || '', n = name(e);
    if (/\bsignOut(Ask)?\(/.test(oc) || /^(Sign out|Вийти з акаунта)$/i.test(n)) out.out++;
    if (/\beraseAsk\(/.test(oc) || /^(Delete account|Delete my account|Видалити акаунт|Видалити мій акаунт)$/i.test(n)) out.del++;
  });
  return out;
}

(async () => {
  const P = await boot({ lang: 'en', seed: 'lifter', clock: LINT_CLOCK, page: { viewport: { width: 390, height: 664 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, timezoneId: 'Europe/Oslo' } });
  if (!P) { console.log('FAIL playwright is not installed\n\n0 passed, 1 failed'); process.exit(1) }
  const pg = P.page;
  await pg.addScriptTag({ content: 'window.__FIND=' + FIND.toString() });
  const where = { out: {}, del: {} }, drawn = [];
  const LAYERS = SCREENS.concat(SHEETS, CREW_SCREENS, CREW_SHEETS, SETTINGS, [AGE]);
  for (const nd of [false, true]) {
    for (const S of LAYERS) {
      const sheet = S.id.startsWith('sheet:');
      let got;
      try {
        await pg.evaluate(a => {
          if (typeof closeSearch === 'function' && typeof SEARCH_ID !== 'undefined' && SEARCH_ID) try { closeSearch() } catch (e) { }
          if (SHEET) closeSheet();
          ST.settings.lang = 'en'; ST.settings.newDesign = a.nd; eval(a.off + a.sign + a.go); if (!a.sheet) render();
        }, { go: S.go, sheet, nd, sign: SIGN, off: AGE_OFF });
        if (sheet && !(await pg.$('#scrim .sheet'))) continue;
        await pg.waitForTimeout(sheet ? 80 : 120);
        got = await pg.evaluate(o => Object.assign(window.__FIND(document.querySelector(o) || document.getElementById('view')),
          { screen: NAV.length ? NAV[NAV.length - 1].screen : 'tab ' + TAB }), sheet ? '#scrim' : (S.root || '#view'));
        drawn.push(S.id);
      } catch (e) { got = null }
      if (S.after) await pg.evaluate(a => eval(a), S.after);
      if (sheet) await pg.evaluate(() => { if (SHEET) closeSheet() });
      if (!got) continue;
      /* keyed by the screen drawn, not the lint's name for the walk: two walks of one screen are one place */
      const k = (nd ? 'new ' : 'old ') + (sheet ? S.id : S === AGE || S.id === 'age-stopped' ? 'age under' : got.screen);
      if (got.out) where.out[k] = Math.max(where.out[k] || 0, got.out);
      if (got.del) where.del[k] = Math.max(where.del[k] || 0, got.del);
    }
  }
  /* self-checks: the walk reached Settings and Profile signed in, in both designs */
  must(drawn.filter(x => x === 'setId signed in').length === 2, 'Profile signed in was not drawn in both designs, so nothing below is evidence');
  must(drawn.filter(x => x === 'settings signed in').length === 2, 'Settings signed in was not drawn in both designs');

  t('Sign out is on Profile and nowhere else, old design and new', () => {
    is(where.out, { 'old setId': 1, 'new setId': 1 }, 'Sign out found on:');
  });
  t('Delete account is on Profile and nowhere else, old design and new (the under-16 screen excepted)', () => {
    is(where.del, { 'old setId': 1, 'old age under': 1, 'new setId': 1, 'new age under': 1 }, 'Delete account found on:');
  });

  for (const [n, f] of T) { try { await f(); console.log('PASS ' + n); pass++ } catch (e) { console.log('FAIL ' + n + ': ' + e.message); fail++ } }
  if (P.errors.length) console.log('page errors (not judged here):', P.errors.slice(0, 3).join(' | '));
  await P.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.message + '\n\n0 passed, 1 failed'); process.exit(1) });
