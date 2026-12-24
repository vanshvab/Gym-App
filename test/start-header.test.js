/* OVERHUMAN — a start shows no header before there is a page.

   24 Dec, the check for jumps: at every start an «OVERHUMAN / —» header stood on an empty page for 1.3–2.3 s and then went
   away (Health, More) or became another one. It was in the page's markup; the screens that have a header
   show it themselves (app.js render). Read frame by frame in the running app after a real reload. */
const { boot } = require('./probe.js');
let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++; } catch (e) { console.log('FAIL ' + n + ': ' + (e && e.message)); fail++; } }
const is = (a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error('got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)); };
(async () => {
  const P = await boot({ lang: 'en', seed: 'lifter' }), pg = P.page;
  await pg.addInitScript(() => {
    window.__F = { empty: 0, early: 0 };
    const f = () => { const b = document.querySelector('.appbar'), v = document.querySelector('#view');
      if (b && v && !v.children.length) { __F.empty++; if (b.getBoundingClientRect().height) __F.early++; }
      if (!v || !v.children.length) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  });
  for (const [tab, bar] of [['health', false], ['train', true], ['food', true], ['prog', true], ['me', false]])
    await t(tab + ': nothing stands on the page before it is drawn, and its own header is ' + (bar ? 'there' : 'not there') + ' after', async () => {
      await pg.evaluate(k => { TAB = k; NAV = []; render(); save(); saveUI(); }, tab);
      await pg.reload({ waitUntil: 'load' }); await pg.waitForFunction(() => document.querySelector('#view').children.length > 0);
      const r = await pg.evaluate(() => [TAB, __F.empty > 0, __F.early, document.querySelector('.appbar').getBoundingClientRect().height > 0]);
      is(r, [tab, true, 0, bar]);
    });
  await P.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
