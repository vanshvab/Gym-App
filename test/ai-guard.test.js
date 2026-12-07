/* The AI abuse guard (worker/ai-guard.js), end to end through the real Worker
   and the real schema (test/worker-harness.js). The light models have no
   allowance per person (Ivan, 7 Dec); what has to remain: a session; no
   bursts a script makes and a person does not; no single account spending
   more than its own daily cap (AI_USER_DAY_USD, an abuse cap that does not
   depend on the day's signal budget); and a letter to Ivan when the day's
   spending crosses half, 80 % and all of the signal.

   Regression (Ivan, 7 Dec, "the table could not be read"): the account cap
   used to be a quarter of AI_DAY_USD — $0.125 of $0.50 — and one table read
   reserves about $0.03, so a person importing a few tables and scanning
   their groceries hit a wall on the cheap models. "A person's day" below
   runs with the values wrangler.toml deploys and is red on that rule.

   Costs are worked from the providers' published prices per 1M tokens
   (the same figures as AI_PRICE in worker/index.js):
     Haiku 5.5      $0.10 in, $0.50 out — 1 000 in + 200 out = $0.0002 (explain)
     deepseek-flash $0.30 in, $1.20 out — a label: 1 700 in + 300 out
                    = $0.00051 + $0.00036 = $0.00087
     deepseek-v4-pro $1.32 in, $3.96 out — a table read: 6 000 in + 4 000 out
                    = $0.00792 + $0.01584 = $0.02376
     Haiku 5.5 as the table read's fallback: 6 000 in + 4 000 out
                    = $0.0006 + $0.002 = $0.0026 */
const { boot } = require('./worker-harness');
let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++ } catch (e) { console.log('FAIL ' + n + ': ' + (e && e.message)); fail++ } }
function ok(c, m) { if (!c) throw new Error(m || 'not true') }

const REPLY = { content: [{ type: 'text', text: 'Keep going and rest well between sessions.' }], usage: { input_tokens: 1000, output_tokens: 200 } };
const fs = require('fs'), path = require('path');
/* The AI values both deployments run with (wrangler.toml [vars]). */
const DEPLOYED = {};
(fs.readFileSync(path.join(__dirname, '..', 'wrangler.toml'), 'utf8').match(/\n\[vars\]\n([\s\S]*?)\n\[/) || [, ''])[1]
  .split('\n').forEach(l => { const m = l.trim().match(/^(AI_[A-Z_]+)\s*=\s*"([^"]*)"/); if (m) DEPLOYED[m[1]] = m[2] });
/* The letters test works its arithmetic on a $0.50 signal; everything else
   runs on what is deployed. */
const ENV = o => Object.assign({}, DEPLOYED, {
  AI_IMPORT_KEY: 'sk-test', AI_IMPORT_MODEL: 'claude-haiku-5-5', AI_PROVIDERS: 'claude',
  RESEND_API_KEY: 're-test', MAIL_FROM: 'OVERHUMAN <no-reply@overhuman.app>',
}, o || {});

const LABEL = JSON.stringify({ basis: 'g', per100: { kcal: 144, fat: 4, carbs: 0, protein: 27 }, name: null, pack: null, confidence: {} });
async function stand(o) {
  const log = { ai: 0, mail: [] , mailFails: false };
  const W = await boot({ env: ENV(o), net: async (url, init) => {
    url = String(url);
    if (/api\.anthropic\.com/.test(url)) { log.ai++; return new Response(JSON.stringify(REPLY), { status: 200 }) }
    /* DeepSeek's OpenAI-style envelope, as test/worker-label.test.js records it. */
    if (/api\.deepseek\.com/.test(url)) { log.ai++; return new Response(JSON.stringify({ choices: [{ message: { role: 'assistant', content: LABEL } }], usage: { prompt_tokens: 1700, completion_tokens: 300 } }), { status: 200 }) }
    if (/api\.resend\.com/.test(url)) {
      if (log.mailFails) throw new Error('resend unreachable');
      log.mail.push(JSON.parse(init.body)); return new Response('{"id":"x"}', { status: 200 })
    }
    throw new Error('unexpected host ' + url);
  } });
  return Object.assign(W, { log });
}
const scan = (W, who, n) => W.call('POST', 'food/label', { image: 'data:image/jpeg;base64,' + Buffer.from('label photo ' + n).toString('base64'), step: 1 }, who);
const explain = (W, who, code) => W.call('POST', 'ai/explain', { brief: { code, title: 'Volume', line: 'Within range' }, lang: 'en' }, who);
/* History written straight into the ledger: n calls by `id`, `agoMs` ago, `usd` each. */
function history(W, id, n, agoMs, usd, kind) {
  const st = W.DB.db.prepare("INSERT INTO ai_calls (id,user_id,kind,created_at,provider,model,tok_in,tok_out,usd) VALUES (?,?,?,?,'claude','claude-haiku-5-5',0,0,?)");
  for (let i = 0; i < n; i++) st.run('h' + id + Math.random(), id, kind || 'explain', Date.now() - agoMs, usd || 0);
}
const DS = { DEEPSEEK_API_KEY: 'sk-ds', DEEPSEEK_MODEL: 'deepseek-flash', AI_PROVIDERS: 'claude,deepseek' };

(async () => {
  await t('without a session nothing reaches a model (401)', async () => {
    const W = await stand();
    const r = await explain(W, null, 'v1');
    ok(r.status === 401, 'status ' + r.status); ok(W.log.ai === 0, 'a model was asked');
  });

  await t('a person\'s pace passes: ten different explanations in a minute are all answered', async () => {
    const W = await stand(); const me = W.user('ivan');
    for (let i = 0; i < 10; i++) { const r = await explain(W, me, 'c' + i); ok(r.status === 200 && r.data.text, 'call ' + (i + 1) + ': ' + JSON.stringify(r.data)) }
    ok(W.log.ai === 10, 'models asked ' + W.log.ai);
  });

  await t('a script\'s pace stops: the eleventh call inside a minute is refused before a model is asked', async () => {
    const W = await stand(); const me = W.user('bot');
    for (let i = 0; i < 10; i++) await explain(W, me, 'c' + i);
    const r = await explain(W, me, 'c10');
    ok(r.data.off && r.data.reason === 'limit' && r.data.limit === 'burst', JSON.stringify(r.data));
    ok(W.log.ai === 10, 'models asked ' + W.log.ai);
    const left = W.DB.db.prepare('SELECT COUNT(*) n FROM ai_calls WHERE user_id=?').get(me.id).n;
    ok(left === 10, 'the refused call left a row: ' + left);
    const other = await explain(W, W.user('anna'), 'c0');
    ok(other.status === 200 && other.data.text, 'another account was refused too');
  });

  await t('asking the same thing again is free and never refused (the cache answers before the guard)', async () => {
    const W = await stand(); const me = W.user('ivan');
    for (let i = 0; i < 30; i++) { const r = await explain(W, me, 'same'); ok(r.data.text, 'call ' + (i + 1) + ' ' + JSON.stringify(r.data)) }
    ok(W.log.ai === 1, 'models asked ' + W.log.ai);
  });

  await t('an hour\'s ceiling: 120 calls in the last hour (none in the last minute) and the next is refused; 119 and it passes', async () => {
    const W = await stand(); const a = W.user('a'), b = W.user('b');
    history(W, a.id, 119, 30 * 60e3); history(W, b.id, 120, 30 * 60e3);
    ok((await explain(W, a, 'x')).data.text, '119 + 1 was refused');
    const r = await explain(W, b, 'z');
    ok(r.data.limit === 'burst', JSON.stringify(r.data));
  });

  await t('the deployed values are read (self-check)', async () => {
    ok(+DEPLOYED.AI_USER_DAY_USD >= 1 && +DEPLOYED.AI_DAY_USD > 0 && +DEPLOYED.AI_BURST_MIN > 0, JSON.stringify(DEPLOYED));
  });

  await t('a person\'s day is never refused: 50 label scans and a dozen table reads, on the deployed values', async () => {
    const W = await stand(DS); const me = W.user('ivan');
    /* Earlier today, spread over the morning and afternoon (none in the last hour). */
    for (let h = 2; h < 11; h++) history(W, me.id, 5, h * 3600e3, 0.00087, 'label');   // 45 scans  = $0.03915
    history(W, me.id, 8, 3 * 3600e3, 0.02376, 'import');                                // 8 reads   = $0.19008
    history(W, me.id, 4, 3 * 3600e3, 0.0026, 'import');                                 // 4 fallbacks = $0.0104
    /* $0.2396 so far — past the old $0.125 wall. Now the evening's shopping: */
    for (let i = 0; i < 5; i++) {
      const r = await scan(W, me, i);
      ok(r.status === 200 && r.data.text && !r.data.off, 'scan ' + (46 + i) + ' refused: ' + JSON.stringify(r.data));
    }
    ok(W.log.ai === 5, 'models asked ' + W.log.ai);
    ok(!W.log.mail.some(m => /cap|share/.test(m.subject)), 'Ivan was told a person is abusing the AI');
  });

  await t('a script firing hundreds of scans is stopped at the eleventh, before a model is asked', async () => {
    const W = await stand(DS); const me = W.user('bot');
    let served = 0, refused = 0;
    for (let i = 0; i < 200; i++) {
      const r = await scan(W, me, i);
      if (r.data.text) served++; else if (r.data.limit === 'burst') refused++;
    }
    ok(served === 10 && refused === 190, 'served ' + served + ', refused ' + refused);
    ok(W.log.ai === 10, 'models asked ' + W.log.ai);
  });

  await t('an account that spends its own cap ($2) is refused, others unaffected, Ivan told once', async () => {
    const W = await stand(); const me = W.user('heavy'), other = W.user('light');
    history(W, me.id, 40, 2 * 3600e3, 0.05);               // 40 × $0.05 = $2.00 = AI_USER_DAY_USD
    const r = await explain(W, me, 'x');
    ok(r.data.limit === 'share', JSON.stringify(r.data)); ok(W.log.ai === 0, 'a model was asked');
    await explain(W, me, 'y');
    const cap = W.log.mail.filter(m => /daily cap/.test(m.subject));
    ok(cap.length === 1, cap.length + ' cap letters');
    ok(cap[0].to[0] === 'hello@overhuman.app' && cap[0].text.includes(me.id), JSON.stringify(cap[0]));
    ok(!/Volume|Within range/.test(cap[0].text), 'what the person sent travelled in the letter');
    ok((await explain(W, other, 'x')).data.text, 'the other account was refused');
  });

  await t('just under its cap an account still passes ($1.999 of $2)', async () => {
    const W = await stand(); const me = W.user('near');
    history(W, me.id, 1, 2 * 3600e3, 1.999);
    ok((await explain(W, me, 'x')).data.text, 'refused below the cap');
  });

  await t('the account cap does not depend on the day\'s signal: with AI_DAY_USD at $0.01, $1.50 spent still passes', async () => {
    const W = await stand({ AI_DAY_USD: '0.01' }); const me = W.user('ivan');
    history(W, me.id, 1, 2 * 3600e3, 1.5);
    const r = await explain(W, me, 'x');
    ok(r.data.text && !r.data.off, JSON.stringify(r.data));
  });

  await t('the cap is never set under $1: AI_USER_DAY_USD="0.1" still serves at $0.90 and stops at $1', async () => {
    const W = await stand({ AI_USER_DAY_USD: '0.1' }); const a = W.user('a'), b = W.user('b');
    history(W, a.id, 1, 2 * 3600e3, 0.9); history(W, b.id, 1, 2 * 3600e3, 1.0);
    ok((await explain(W, a, 'x')).data.text, 'refused under the floor');
    ok((await explain(W, b, 'y')).data.limit === 'share', 'the floor is not a cap at all');
  });

  await t('Ivan gets one letter when the day crosses half its budget, one at 80 %, one at all of it — never twice', async () => {
    const W = await stand({ AI_DAY_USD: '0.50' }); const me = W.user('ivan');
    const others = [W.user('o1'), W.user('o2'), W.user('o3'), W.user('o4')];
    others.forEach(o => history(W, o.id, 1, 3600e3, 0.06225));  // 4 × 0.06225 = $0.2490
    await explain(W, me, 'a');                                   // + $0.0002 = $0.2492: under half
    ok(W.log.mail.length === 0, 'a letter under half: ' + JSON.stringify(W.log.mail.map(m => m.subject)));
    history(W, others[2].id, 1, 3600e3, 0.0010);                // $0.2502
    await explain(W, me, 'b');                                   // $0.2504: past half
    await explain(W, me, 'c');                                   // $0.2506: no second letter
    let subj = W.log.mail.map(m => m.subject);
    ok(subj.length === 1 && /50 %/.test(subj[0]), JSON.stringify(subj));
    history(W, others[0].id, 1, 3600e3, 0.15);                  // $0.4006
    await explain(W, me, 'd');                                   // $0.4008: past 80 % ($0.40)
    history(W, others[1].id, 1, 3600e3, 0.0991);                // $0.4999: room for one more
    await explain(W, me, 'e');                                   // $0.5001: all of it
    subj = W.log.mail.map(m => m.subject);
    ok(subj.length === 3 && /80 %/.test(subj[1]) && /100 %/.test(subj[2]), JSON.stringify(subj));
    /* row 81 (Ivan): the day's budget is a signal, not a refusal — people are
       still served past it; only the breaker (AI_DAY_USD_MAX) stops calls */
    ok(/still served/.test(W.log.mail[2].text), 'the 100 % letter does not say what happens next');
    const after = await explain(W, me, 'f');
    ok(after.data.text && !after.data.off, 'refused past the budget: ' + JSON.stringify(after.data));
    ok(W.log.mail.length === 3, 'a fourth letter');
  });

  await t('a letter that cannot be sent never costs the person their answer', async () => {
    const W = await stand({ AI_DAY_USD: '0.50' }); const me = W.user('ivan');
    W.log.mailFails = true;
    history(W, W.user('o').id, 1, 3600e3, 0.30);
    const r = await explain(W, me, 'a');
    ok(r.status === 200 && r.data.text, JSON.stringify(r.data));
  });

  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
