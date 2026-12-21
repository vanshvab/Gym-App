/* OVERHUMAN — reading an imported file with AI has allowances of its own, not the other AI features'
   (Ivan, 21 Dec: «на розпізнання повинна йти ШІ. Відповідно зі згодою, але воно не повинно
   лімітуватися Pro чи звичайною версією. Воно завжди повинно бути»).

   What a person saw: a fresh account, moving its history over on its first day, was told
   to wait — its import counted against the pool every account younger than a week shares
   (AI_NEW_DAY_USD, $5 a day) and against its own dollar share (AI_USER_DAY_USD, $2), both
   meant for the app's other AI features. Through the real Worker and the real schema
   (test/worker-harness.js), on the values wrangler.toml deploys.

   What stays for imports: consent and the age rules (aiAsk, before any reservation), the
   bursts (AI_BURST_MIN 10 requests a minute, AI_BURST_HOUR 120 calls an hour), the size caps
   of worker/import-ai.js, the breaker (AI_DAY_USD_MAX, $25, counted on older accounts only),
   and two limits of their own: one account's imports stop at AI_IMPORT_DAY_USD ($1, about 230
   of the dearest reads, a day), and new accounts' imports together at AI_NEW_IMPORT_DAY_USD
   ($15 a day), after which only new accounts' imports wait.
     node test/worker-import-ai-allowance.test.js                                       */
const fs = require('fs'), path = require('path');
const { boot } = require('./worker-harness');
const { PROGRAM } = require('./import-fixtures.js');
let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++ } catch (e) { console.log('FAIL ' + n + ': ' + (e && e.message)); fail++ } }
function ok(c, m) { if (!c) throw new Error(m || 'not true') }
function is(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)) }

const DEPLOYED = {};
(fs.readFileSync(path.join(__dirname, '..', 'wrangler.toml'), 'utf8').match(/\n\[vars\]\n([\s\S]*?)\n\[/) || [, ''])[1]
  .split('\n').forEach(l => { const m = l.trim().match(/^(AI_[A-Z_]+)\s*=\s*"([^"]*)"/); if (m) DEPLOYED[m[1]] = m[2] });

/* Anthropic's envelope: the program as JSON for an import, a sentence for an explanation. */
const P = JSON.stringify(PROGRAM);
/* Anthropic's documented "overloaded" reply (test/fixtures/anthropic-errors.json), for a model in log.down */
const OVER = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'anthropic-errors.json'), 'utf8')).overloaded_529;
async function stand() {
  const log = { ai: 0, mail: [], down: [], asked: [] };
  const W = await boot({ env: Object.assign({}, DEPLOYED, { AI_IMPORT_KEY: 'sk-test', AI_IMPORT_MODEL: 'claude-haiku-5-5', AI_PROVIDERS: 'claude', RESEND_API_KEY: 're-test' }),
    net: async (url, init) => {
      url = String(url);
      if (/api\.resend\.com/.test(url)) { log.mail.push(JSON.parse(init.body)); return new Response('{"id":"x"}', { status: 200 }) }
      if (!/api\.anthropic\.com/.test(url)) throw new Error('unexpected host ' + url);
      log.ai++;
      const model = JSON.parse(init.body).model;
      log.asked.push(model);
      if (log.down.includes(model)) return new Response(JSON.stringify(OVER.body), { status: OVER.status, headers: { 'content-type': 'application/json' } });
      const imp = /PROGRAM/.test(init.body);
      return new Response(JSON.stringify({ id: 'msg_01', type: 'message', role: 'assistant', model: JSON.parse(init.body).model,
        content: [{ type: 'text', text: imp ? P : 'Keep going.' }], stop_reason: 'end_turn', stop_sequence: null,
        usage: { input_tokens: 3000, output_tokens: 1500 } }), { status: 200, headers: { 'content-type': 'application/json' } });
    } });
  return Object.assign(W, { log });
}
const fresh = (W, who, daysOld) => W.DB.db.prepare('UPDATE users SET created_at = ? WHERE id = ?').run(Date.now() - daysOld * 86400e3, who.id);
/* a settled call, as aiReserve writes it: `fresh` is the account's side (new: younger than
   AI_NEW_DAYS, 7 days) at the moment of the call */
const spent = (W, who, usd, kind, agoMs) => W.DB.db.prepare("INSERT INTO ai_calls (id,user_id,kind,created_at,provider,model,tok_in,tok_out,usd,tier,fresh) VALUES (?,?,?,?,'claude','claude-haiku-5-5',0,0,?,'light',(SELECT CASE WHEN created_at > ? THEN 1 ELSE 0 END FROM users WHERE id = ?))")
  .run('h' + Math.random(), who.id, kind, Date.now() - (agoMs == null ? 3600e3 : agoMs), usd, Date.now() - 7 * 86400e3, who.id);
let n = 0;
const read = (W, who) => W.call('POST', 'import/structure', { kind: 'program', text: 'Day 1\nBench press 4x6\nRow 4x8 #' + (++n) }, who);
const explain = (W, who) => W.call('POST', 'ai/explain', { brief: { code: 'e' + (++n), title: 'Volume', line: 'Within range' }, lang: 'en' }, who);

(async () => {
  await t("a new account's import is served by the import allowance, not refused by the new-account pool", async () => {
    const W = await stand();
    const a = W.user('new1'), b = W.user('new2'), c = W.user('new3');
    [a, b, c].forEach(x => fresh(W, x, 1));
    spent(W, a, 1.99, 'explain'); spent(W, b, 1.99, 'explain'); spent(W, c, 1.02, 'explain');   // the pool's $5.00, spent
    const d = W.user('new4'); fresh(W, d, 0);
    const r = await read(W, d);
    is([r.status, r.data.ok, r.data.reason], [200, true, undefined], 'the first-day import: ');
    is(W.log.ai, 1, 'the model was asked once: ');
    /* the pool still holds the other features of a new account */
    const e = await explain(W, d);
    is([e.data.reason, e.data.limit], ['limit', 'breaker'], 'an explanation from the same new account, past the pool: ');
  });

  await t('an import is not held by the account\'s own daily dollar share, and does not use it up', async () => {
    const W = await stand();
    const me = W.user('mover');
    spent(W, me, 2, 'explain');                                                      // the $2 share, spent
    is((await read(W, me)).data.ok, true, 'an import past the share: ');
    is((await explain(W, me)).data.limit, 'share', 'an explanation past the share: ');
    const other = W.user('mover2');
    spent(W, other, 5, 'import');                                                    // $5 of imports in the day
    ok((await explain(W, other)).data.text, 'imports used up the share of the other features');
  });

  await t('imports by new accounts do not fill the pool the other new accounts share', async () => {
    const W = await stand();
    for (let i = 0; i < 6; i++) { const x = W.user('imp' + i); fresh(W, x, 1); spent(W, x, 1, 'import') }   // $6 of imports
    const d = W.user('new'); fresh(W, d, 0);
    ok((await explain(W, d)).data.text, 'a new account\'s explanation was refused because others imported');
  });

  await t('the hour\'s burst still holds for imports: the 121st call in an hour is refused before a model is asked', async () => {
    const W = await stand();
    const me = W.user('loop');
    for (let i = 0; i < 120; i++) spent(W, me, 0.001, 'import', 30 * 60e3 + i * 1000);   // 120 calls 30–32 min ago
    const r = await read(W, me);
    is([r.data.off, r.data.reason, r.data.limit], [true, 'limit', 'burst']);
    is(W.log.ai, 0, 'a model was asked: ');
  });

  await t('the breaker still holds for imports', async () => {
    const W = await stand();
    for (let i = 0; i < 13; i++) spent(W, W.user('o' + i), 2, 'explain');            // $26 by older accounts, breaker $25
    const r = await read(W, W.user('late'));
    is([r.data.reason, r.data.limit], ['limit', 'breaker']);
  });

  /* AI_IMPORT_DAY_USD, $1: about 230 of the dearest reads (worker/ai-guard.js guardLimits) */
  await t('one account\'s imports stop at the import ceiling of $1 a day, with the same neutral limit as the others', async () => {
    const W = await stand();
    const me = W.user('script');
    spent(W, me, 0.99, 'import');
    is((await read(W, me)).data.ok, true, 'under the ceiling: ');
    spent(W, me, 0.01, 'import');                                                     // $1.00 + the read just made
    const r = await read(W, me);
    is([r.data.off, r.data.reason, r.data.limit], [true, 'limit', 'share'], 'past the ceiling: ');
    is(W.log.ai, 1, 'the model was asked past the ceiling: ');
    ok(W.log.mail.some(m => /import limit/i.test(m.subject)), 'no letter to Ivan');
  });

  /* The read being reserved is left out of what the account already spent: a read that
     itself crosses $1 is still served. The read's reservation is about $0.0031 (6 000 tokens
     out at $0.50 per 1M, worker/import-ai.js IMP.maxTokens), so $0.998 + $0.0031 > $1. */
  await t('an import just under the ceiling is served: the read being reserved is not counted as spent already', async () => {
    const W = await stand();
    const me = W.user('close');
    spent(W, me, 0.998, 'import');
    const r = await read(W, me);
    is([r.data.ok, r.data.limit], [true, undefined], 'at $0.998 of imports: ');
  });

  await t("new accounts' imports that fill their own pool wait; older accounts' imports and new accounts' other features are still served, and Ivan gets a letter", async () => {
    const W = await stand();
    for (let i = 0; i < 15; i++) { const x = W.user('mv' + i); fresh(W, x, 1); spent(W, x, 1, 'import') }   // the $15 pool, spent
    const d = W.user('new'); fresh(W, d, 0);
    const r = await read(W, d);
    is([r.data.off, r.data.reason, r.data.limit], [true, 'limit', 'breaker'], 'a new account\'s import past the pool: ');
    is(W.log.ai, 0, 'a model was asked: ');
    ok(W.log.mail.some(m => /new accounts' imports reached the daily pool/.test(m.subject)), 'no letter: ' + JSON.stringify(W.log.mail.map(m => m.subject)));
    ok((await explain(W, d)).data.text, 'a new account\'s explanation was refused by the import pool');
    is((await read(W, W.user('old'))).data.ok, true, 'an older account\'s import: ');
  });

  await t("new accounts' imports just under their pool are served", async () => {
    const W = await stand();
    for (let i = 0; i < 15; i++) { const x = W.user('mv' + i); fresh(W, x, 1); spent(W, x, i ? 1 : 0.99, 'import') }   // $14.99
    const d = W.user('new'); fresh(W, d, 0);
    is((await read(W, d)).data.ok, true, 'at $14.99 of the pool: ');
  });

  /* The breaker and its letter count older accounts' spending of every kind, imports included.
     $24.9995 of imports, then an explanation: reserved at about $0.0002 (300 tokens out) it
     fits under $25; it settles at $0.00105 (3 000 in, 1 500 out at $0.10 / $0.50 per 1M), which
     takes the day past $25: the letter goes, and the next call meets the breaker. */
  await t("older accounts' imports count toward the breaker and its letter", async () => {
    const W = await stand();
    for (let i = 0; i < 25; i++) spent(W, W.user('o' + i), i ? 1 : 0.9995, 'import');
    const u = await explain(W, W.user('last'));
    ok(u.data.text, 'under the breaker: ' + JSON.stringify(u.data));
    ok(W.log.mail.some(m => /breaker/i.test(m.subject)), 'no breaker letter: ' + JSON.stringify(W.log.mail.map(m => m.subject)));
    const r = await read(W, W.user('next'));
    is([r.data.reason, r.data.limit], ['limit', 'breaker'], 'past the breaker: ');
  });

  /* Erasing an account keeps its ledger rows and drops the person (worker/account.js: user_id
     becomes 'erased'). The rows keep the side they were reserved on, so new accounts' spending
     still stays out of the breaker and its letter. $20 by older accounts and $6 by two new ones, then the two
     new ones are erased through the real two-step route: the breaker's sum is still $20 of $25. */
  await t("erasing new accounts does not move their spending into the breaker: an older account is still served", async () => {
    const W = await stand();
    for (let i = 0; i < 10; i++) spent(W, W.user('o' + i), 2, 'explain');                 // $20 by older accounts
    const gone = [W.user('g1'), W.user('g2')];
    gone.forEach(x => { fresh(W, x, 1); spent(W, x, 0.5, 'import'); spent(W, x, 2.5, 'explain') });   // $6 by new accounts
    /* a real reservation stamps the side too */
    is((await read(W, gone[0])).data.ok, true, 'a new account\'s read: ');
    ok((await explain(W, W.user('reader'))).data.text, 'an older account\'s explanation');
    const side = W.DB.db.prepare("SELECT user_id, fresh FROM ai_calls WHERE tok_in > 0").all();
    is([...new Set(side.map(x => (x.user_id === gone[0].id ? 'new:' : 'old:') + x.fresh))].sort(), ['new:1', 'old:0'], 'the stamp written at reservation: ');
    for (const x of gone) {
      is((await W.call('POST', 'account/erase/request', { lang: 'en' }, x)).status, 200, 'erase request: ');
      const code = (JSON.stringify(W.log.mail[W.log.mail.length - 1]).match(/\b\d{6}\b/) || [])[0];
      is((await W.call('POST', 'account/erase', { code }, x)).data.ok, true, 'erase: ');
    }
    is(W.DB.db.prepare("SELECT COUNT(*) AS c FROM ai_calls WHERE user_id = 'erased'").get().c, 5, 'the erased accounts\' ledger rows: ');
    const r = await explain(W, W.user('old'));
    ok(r.data.text, 'an older account after the erasure: ' + JSON.stringify(r.data));
    ok(!W.log.mail.some(m => /breaker/i.test(m.subject)), 'a breaker letter for the erased new accounts\' spending: ' + JSON.stringify(W.log.mail.map(m => m.subject)));
  });

  /* An account can pass AI_NEW_DAYS (7 days) between its calls of the day. What it spent while
     new was stamped new and stays out of the breaker: $23 by older accounts and $2.80 stamped
     new by an account that is 7 days and an hour old now. The breaker's sum is $23 of $25. */
  await t("spending stamped new stays out of the breaker after its account turns a week old the same day", async () => {
    const W = await stand();
    for (let i = 0; i < 23; i++) spent(W, W.user('o' + i), 1, 'explain');                 // $23 by older accounts
    const a = W.user('turning'); fresh(W, a, 6.9);
    spent(W, a, 0.9, 'import', 5 * 3600e3); spent(W, a, 1.9, 'explain', 5 * 3600e3);        // $2.80, five hours ago, while new
    fresh(W, a, 7 + 1 / 24);                                                                 // a week and an hour old now
    is(W.DB.db.prepare('SELECT SUM(fresh) AS n FROM ai_calls WHERE user_id = ?').get(a.id).n, 2, 'both calls stamped new: ');
    const r = await explain(W, W.user('old'));
    ok(r.data.text, 'an older account: ' + JSON.stringify(r.data));
    ok(!W.log.mail.some(m => /breaker/i.test(m.subject)), 'a breaker letter: ' + JSON.stringify(W.log.mail.map(m => m.subject)));
    /* its calls from now on are an older account's */
    const u = await explain(W, a);
    ok(u.data.text, 'the account itself: ' + JSON.stringify(u.data));
    is(W.DB.db.prepare('SELECT fresh FROM ai_calls WHERE user_id = ? AND tok_in > 0').get(a.id).fresh, 0, 'its call today, stamped: ');
  });

  /* The backup model (worker/index.js AI_FALLBACK): when Haiku has a bad minute the same read
     goes once to Sonnet, re-reserved at Sonnet's price. That re-reservation is an import too.
     Estimates from AI_PRICE and IMP.maxTokens (6 000 out), the program text being ~15 tokens in:
       Haiku  ($0.10 in, $0.50 out per 1M): 6000 × 0.5 / 1e6 ≈ $0.003
       Sonnet ($2 in, $10 out per 1M):      6000 × 10 / 1e6  ≈ $0.060
     With $14.95 of new accounts' imports already in the day, Haiku fits under the $15 pool and
     Sonnet does not; the other new-account pool ($5, imports left out) would let Sonnet through. */
  await t("a new account's import moved to the backup model is still held by the new accounts' import pool", async () => {
    const W = await stand();
    const others = W.user('imp-a'); fresh(W, others, 1); spent(W, others, 14.95, 'import');
    const me = W.user('imp-b'); fresh(W, me, 0);
    W.log.down = ['claude-haiku-5-5'];
    const r = await read(W, me);
    is(W.log.asked, ['claude-haiku-5-5'], 'the models asked: ');
    is([r.status, r.data.off, r.data.reason], [200, true, 'down'], 'the answer: ');
  });

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL harness: ' + (e && e.stack || e)); console.log('\n' + pass + ' passed, ' + (fail + 1) + ' failed'); process.exit(1) });
