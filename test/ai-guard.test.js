/* The AI abuse guard (worker/ai-guard.js), end to end through the real Worker
   and the real schema (test/worker-harness.js), with the per-person
   allowances lifted the way the AI features lift them on the cheap models
   (AI_USER_DAY / AI_USER_MONTH set far out of reach). What has to remain:
   a session; no bursts a script makes and a person does not; no single
   account spending more than its share of the day's budget; and a letter to
   Ivan when the day's spending crosses half, 80 % and all of the budget.

   The limits are the documented defaults (10 a minute, 120 an hour, a
   quarter of AI_DAY_USD); the costs are worked from the published Haiku 5.5
   price in worker/index.js: 1 000 tokens in at $0.10/M plus 200 out at
   $0.50/M = $0.0001 + $0.0001 = $0.0002 a call. */
const { boot } = require('./worker-harness');
let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++ } catch (e) { console.log('FAIL ' + n + ': ' + (e && e.message)); fail++ } }
function ok(c, m) { if (!c) throw new Error(m || 'not true') }

const REPLY = { content: [{ type: 'text', text: 'Keep going and rest well between sessions.' }], usage: { input_tokens: 1000, output_tokens: 200 } };
const ENV = o => Object.assign({
  AI_IMPORT_KEY: 'sk-test', AI_IMPORT_MODEL: 'claude-haiku-5-5', AI_PROVIDERS: 'claude',
  AI_USER_DAY: '100000', AI_USER_MONTH: '1000000', AI_DAY_USD: '0.50',
  RESEND_API_KEY: 're-test', MAIL_FROM: 'OVERHUMAN <no-reply@overhuman.app>',
}, o || {});

async function stand(o) {
  const log = { ai: 0, mail: [] , mailFails: false };
  const W = await boot({ env: ENV(o), net: async (url, init) => {
    url = String(url);
    if (/api\.anthropic\.com/.test(url)) { log.ai++; return new Response(JSON.stringify(REPLY), { status: 200 }) }
    if (/api\.resend\.com/.test(url)) {
      if (log.mailFails) throw new Error('resend unreachable');
      log.mail.push(JSON.parse(init.body)); return new Response('{"id":"x"}', { status: 200 })
    }
    throw new Error('unexpected host ' + url);
  } });
  return Object.assign(W, { log });
}
const explain = (W, who, code) => W.call('POST', 'ai/explain', { brief: { code, title: 'Volume', line: 'Within range' }, lang: 'en' }, who);
/* History written straight into the ledger: n calls by `id`, `agoMs` ago, `usd` each. */
function history(W, id, n, agoMs, usd) {
  const st = W.DB.db.prepare("INSERT INTO ai_calls (id,user_id,kind,created_at,provider,model,tok_in,tok_out,usd) VALUES (?,?,'explain',?,'claude','claude-haiku-5-5',0,0,?)");
  for (let i = 0; i < n; i++) st.run('h' + id + Math.random(), id, Date.now() - agoMs, usd || 0);
}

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

  await t('one account cannot spend more than a quarter of the day: refused at $0.125 of $0.50, others unaffected, Ivan told once', async () => {
    const W = await stand(); const me = W.user('heavy'), other = W.user('light');
    history(W, me.id, 5, 2 * 3600e3, 0.025);              // 5 × $0.025 = $0.125 = 0.25 × $0.50
    const r = await explain(W, me, 'x');
    ok(r.data.limit === 'share', JSON.stringify(r.data)); ok(W.log.ai === 0, 'a model was asked');
    await explain(W, me, 'y');
    const share = W.log.mail.filter(m => /share/.test(m.subject));
    ok(share.length === 1, share.length + ' share letters');
    ok(share[0].to[0] === 'hello@overhuman.app' && share[0].text.includes(me.id), JSON.stringify(share[0]));
    ok(!/Volume|Within range/.test(share[0].text), 'what the person sent travelled in the letter');
    ok((await explain(W, other, 'x')).data.text, 'the other account was refused');
  });

  await t('just under its share an account still passes ($0.1248 of $0.125)', async () => {
    const W = await stand(); const me = W.user('near');
    history(W, me.id, 1, 2 * 3600e3, 0.1248);
    ok((await explain(W, me, 'x')).data.text, 'refused below the share');
  });

  await t('Ivan gets one letter when the day crosses half its budget, one at 80 %, one at all of it — never twice', async () => {
    const W = await stand(); const me = W.user('ivan');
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
    const W = await stand(); const me = W.user('ivan');
    W.log.mailFails = true;
    history(W, W.user('o').id, 1, 3600e3, 0.30);
    const r = await explain(W, me, 'a');
    ok(r.status === 200 && r.data.text, JSON.stringify(r.data));
  });

  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
