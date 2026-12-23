/* OVERHUMAN — the USDA food search and the key it is asked with (worker/index.js fdcGet)

   23 Dec 2026: FDC_API_KEY was saved in Cloudflare, USDA refused it, and every generic food
   search answered 502, although the search had worked with no key at all. A refused key must
   not be worse than none, and a key pasted with a line break is still the key.

   USDA stands in as api.data.gov behaves: 403 for a key it does not know, 429 over the limit.

     node test/usda-key.test.js
*/
const { boot } = require('./worker-harness.js');
let pass = 0, fail = 0;
const t = async (n, f) => { try { await f(); pass++; console.log('PASS ' + n) } catch (e) { fail++; console.log('FAIL ' + n + ': ' + e.message) } };
const is = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)) };
const GOOD = 'made-up-good-key';
async function ask(key, demo = 200) {
  const used = [], log = [], real = console.log;
  const W = await boot({ env: key == null ? {} : { FDC_API_KEY: key }, net: async url => {
    const u = new URL(String(url)); if (u.hostname !== 'api.nal.usda.gov') throw new Error('network unavailable in tests');
    const k = u.searchParams.get('api_key'); used.push(k);
    const st = k === GOOD ? 200 : k === 'DEMO_KEY' ? demo : 403;
    return new Response(JSON.stringify(st === 200 ? { foods: [{ fdcId: 1, description: 'Rice', dataType: 'SR Legacy', foodNutrients: [] }] } : { error: { code: 'x' } }), { status: st });
  } });
  console.log = (...a) => log.push(a.join(' '));
  let r; try { r = await W.call('GET', 'food/usda?q=rice') } finally { console.log = real }
  return { status: r.status, n: r.data && r.data.foods ? r.data.foods.length : null, used, log: log.join('\n') };
}
(async () => {
  await t('our key is the one asked with, once', async () => { const r = await ask(GOOD); is([r.status, r.n, r.used], [200, 1, [GOOD]]) });
  await t('a key pasted with a line break, spaces or quotes still works', async () => {
    for (const k of [GOOD + '\n', '  ' + GOOD + ' ', '"' + GOOD + '"']) { const r = await ask(k); is([r.status, r.used], [200, [GOOD]], JSON.stringify(k)) }
  });
  await t('a key USDA refuses does not switch the search off: the shared key answers, the log says so without the key', async () => {
    const r = await ask('mistyped-key'); is([r.status, r.n, r.used], [200, 1, ['mistyped-key', 'DEMO_KEY']]);
    if (!/refuses FDC_API_KEY 403/.test(r.log) || /mistyped-key/.test(r.log)) throw new Error('log: ' + r.log);
  });
  await t('no key: the shared one, as before; over its limit the answer is 429', async () => {
    is((await ask(null)).used, ['DEMO_KEY']); const r = await ask(null, 429); is([r.status, r.used], [429, ['DEMO_KEY']]);
  });
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
