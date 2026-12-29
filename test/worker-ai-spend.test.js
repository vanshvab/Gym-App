/* What an AI call costs us is counted, whatever the call ended in — through
   the real Worker over the real schema.sql (test/worker-harness.js).

   - Every attempt a provider answered was paid for, so it is on the ledger
     (ai_calls), even when nothing usable came back; the account's month
     (AI_MONTH_USD) then stops the account.
   - A call cut at our deadline was sent, and is billed as a rule: it is
     counted at its estimate, never released.
   - The body-fat estimate reads the account's own consent records, not only
     the request's word.
   - New accounts share one pool (AI_NEW_DAY_USD) and do not count toward the
     breaker (AI_DAY_USD_MAX), so fresh sign-ups cannot switch AI off for
     everyone; the breaker still stops everyone on older accounts' spending.
   - A provider's error message never reaches a response or a log line.

   The providers are stood in with their own envelopes (Anthropic Messages,
   Resend's error object). Costs are worked by hand from the published prices
   per 1M tokens: Sonnet $2 in / $10 out, Opus $4 / $20, Haiku $0.10 / $0.50.

     node test/worker-ai-spend.test.js                                      */
const fs = require('fs'), path = require('path');
const { boot } = require('./worker-harness');
let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++ } catch (e) { console.log('FAIL ' + n + ': ' + (e && e.message)); fail++ } }
function ok(c, m) { if (!c) throw new Error(m || 'not true') }
function is(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)) }
const near = (a, b, m) => ok(Math.abs(a - b) < 1e-9, (m || '') + ' got ' + a + ' want ' + b);

const JPG = fs.readFileSync(path.join(__dirname, 'fixtures', 'avatar-256.jpg')).toString('base64');
const photo = () => ({ consent: true, sex: 'm', born: 1990, height: 180, now: { front: JPG } });
const explain = (W, who, code) => W.call('POST', 'ai/explain', { brief: { code, title: 'Volume', line: 'Within range' }, lang: 'en' }, who);
const ledger = (W, id) => W.DB.db.prepare('SELECT COUNT(*) n, COALESCE(SUM(usd),0) usd FROM ai_calls WHERE user_id = ?').get(id);

/* The Messages API as it answers; `reply` is the text, or 'timeout' for a
   call our deadline cut (the fetch rejects with an AbortError). */
function claude(reply, usage, log) {
  return async (url, init) => {
    url = String(url);
    if (/api\.resend\.com/.test(url)) { if (log) log.mail.push(JSON.parse(init.body)); return new Response('{"id":"x"}', { status: 200 }) }
    if (!/api\.anthropic\.com/.test(url)) throw new Error('unexpected host ' + url);
    if (log) log.ai++;
    if (reply === 'timeout') { const e = new Error('The operation was aborted'); e.name = 'AbortError'; throw e }
    return new Response(JSON.stringify({ id: 'msg_01', type: 'message', role: 'assistant', model: JSON.parse(init.body).model,
      content: [{ type: 'text', text: reply }], stop_reason: 'end_turn', stop_sequence: null, usage }), { status: 200, headers: { 'content-type': 'application/json' } });
  };
}

(async () => {
  /* One request is three paid attempts (Sonnet, Sonnet again, Opus), each
     10 000 tokens in and 1 000 out:
       Sonnet 0.01 × 2 + 0.001 × 10 = 0.02 + 0.01 = 0.03
       Opus   0.01 × 4 + 0.001 × 20 = 0.04 + 0.02 = 0.06
       a request: 0.03 × 2 + 0.06 = $0.12
     The cap is $1 a month at Claude. A request is reserved at the most its
     plan can cost, between $0.04 (its answers alone) and $0.12: after seven
     ($0.84) the eighth still fits, after eight ($0.96) no further one does,
     and it is refused before Claude is asked, with 4 % of the month left.
     The pace guards are set out of reach so the money is what stops it. */
  await t('fifteen body-fat requests with unusable answers: every paid attempt is on the ledger, and the account\'s month then stops them', async () => {
    const log = { ai: 0, mail: [] };
    const W = await boot({ env: { AI_IMPORT_KEY: 'sk-test', AI_BURST_MIN: '1000', AI_BURST_HOUR: '1000', AI_MONTH_MAX_USD: '1' },
      net: claude('I cannot help with that', { input_tokens: 10000, output_tokens: 1000 }, log) });
    const me = W.user('eve');
    const out = [];
    for (let i = 0; i < 15; i++) out.push(await W.call('POST', 'ai/bodyfat-photo', photo(), me));
    is(out.slice(0, 8).map(r => r.data.reason), Array(8).fill('bodyai.unclear'), 'the first eight');
    is(out.slice(8).map(r => [r.status, r.data.error, r.data.limit, r.data.left]), Array(7).fill([429, 'bodyai.limit', 'month', 4]), 'the last seven');
    is(log.ai, 24, 'provider calls');
    const l = ledger(W, me.id);
    is(l.n, 8, 'ledger rows'); near(l.usd, 0.96, 'ledger cost');
    is(W.DB.db.prepare("SELECT COUNT(*) n FROM ai_calls WHERE provider = 'reserved'").get().n, 0, 'a reservation was left unsettled');
  });

  await t('with AI consent off on the account, a body-fat request never reaches the provider', async () => {
    const log = { ai: 0, mail: [] };
    const W = await boot({ env: { AI_IMPORT_KEY: 'sk-test' }, net: claude('{}', { input_tokens: 1, output_tokens: 1 }, log) });
    const me = W.user('vic', null, { consent: false });
    const r = await W.call('POST', 'ai/bodyfat-photo', photo(), me);
    is([r.status, r.data.error], [403, 'bodyai.consent']); is(log.ai, 0, 'provider calls');
    is(ledger(W, me.id).n, 0, 'ledger rows');
    /* the same with only the AI consent withdrawn, the sync one kept */
    const me2 = W.user('wes');
    await W.call('POST', 'consents', { kind: 'ai', granted: false, v: '1' }, me2);
    is((await W.call('POST', 'ai/bodyfat-photo', photo(), me2)).data.error, 'bodyai.consent'); is(log.ai, 0, 'provider calls');
  });

  await t('the body-photo consent is written down on the first request, and once withdrawn the estimate is refused', async () => {
    const log = { ai: 0, mail: [] };
    const GOOD = JSON.stringify({ refuse: null, range_low: 14, range_high: 18, confidence: 'medium', comparable: null, trend: null, notes: [] });
    const W = await boot({ env: { AI_IMPORT_KEY: 'sk-test' }, net: claude(GOOD, { input_tokens: 2000, output_tokens: 60 }, log) });
    const me = W.user('ann');
    is((await W.call('GET', 'consents', undefined, me)).data.bodyai, null, 'before');
    is((await W.call('POST', 'ai/bodyfat-photo', photo(), me)).status, 200);
    const c = (await W.call('GET', 'consents', undefined, me)).data.bodyai;
    ok(c && c.granted === true && c.at > 0, 'not on record: ' + JSON.stringify(c));
    await W.call('POST', 'consents', { kind: 'bodyai', granted: false, v: '1' }, me);
    const n = log.ai, r = await W.call('POST', 'ai/bodyfat-photo', photo(), me);
    is([r.status, r.data.error], [403, 'bodyai.consent']); is(log.ai, n, 'provider calls');
    is((await W.call('GET', 'consents', undefined, me)).data.bodyai.granted, false, 'the request turned a withdrawal back on');
  });

  /* The reservation is the most the plan can cost. One photo is 2 200 tokens
     in at least and up to 1 000 out per attempt: Sonnet $0.0144, Opus $0.0288,
     the plan (Sonnet, Sonnet, Opus) $0.0576. With $0.05 left under the breaker, the
     first attempt alone would fit; the plan does not, so nothing is sent. */
  await t('a body-fat request is reserved at the most its plan can cost: a breaker it cannot afford refuses it before Claude is asked', async () => {
    const log = { ai: 0, mail: [] };
    const W = await boot({ env: { AI_IMPORT_KEY: 'sk-test', AI_DAY_USD_MAX: '0.05' }, net: claude('{}', { input_tokens: 1, output_tokens: 1 }, log) });
    const r = await W.call('POST', 'ai/bodyfat-photo', photo(), W.user('max'));
    is([r.status, r.data.error, r.data.limit], [429, 'bodyai.limit', 'breaker']); is(log.ai, 0, 'provider calls');
  });

  await t('a label provider whose error type is free text: the phone gets no text at all', async () => {
    const W = await boot({ env: { AI_IMPORT_KEY: 'sk-test', AI_IMPORT_MODEL: 'claude-haiku-5-5', AI_PROVIDERS: 'claude' },
      net: async () => new Response(JSON.stringify({ type: 'error', error: { type: 'Invalid key sk-ant-7f3', message: 'bad' } }), { status: 400, headers: { 'content-type': 'application/json' } }) });
    const r = await W.call('POST', 'food/label', { image: 'data:image/jpeg;base64,' + Buffer.from('a label photo').toString('base64'), step: 1 }, W.user('lab'));
    is([r.data.reason, r.data.status, r.data.why], ['refused', 400, '']);
  });

  /* An explanation asks Haiku for at most 300 tokens and sends at most 8 000
     characters (about 2 000 tokens). Its estimate is therefore between
     300 × 0.50 = $0.00015 and 0.00015 + 2000 × 0.10 / 1M = $0.00035. */
  await t('a text AI call that times out is counted at its estimate, not released', async () => {
    const log = { ai: 0, mail: [] };
    const W = await boot({ env: { AI_IMPORT_KEY: 'sk-test', AI_IMPORT_MODEL: 'claude-haiku-5-5', AI_PROVIDERS: 'claude' }, net: claude('timeout', null, log) });
    const me = W.user('tim');
    const r = await explain(W, me, 'v1');
    is([r.data.off, r.data.reason], [true, 'down']); is(log.ai, 1);
    const row = W.DB.db.prepare('SELECT provider, model, tok_in, tok_out, usd FROM ai_calls WHERE user_id = ?').get(me.id);
    ok(row, 'a timed-out call left no row');
    is([row.provider, row.model, row.tok_in, row.tok_out], ['claude', 'claude-haiku-5-5', 0, 0]);
    ok(row.usd >= 0.00015 && row.usd <= 0.00035, 'counted at ' + row.usd);
  });

  /* The pool and the breaker, on the values the code ships with: new is
     younger than 7 days, the pool is $5 a day, the breaker $25. */
  const REPLY = 'Keep going and rest well between sessions.';
  const stand = async () => {
    const log = { ai: 0, mail: [] };
    const W = await boot({ env: { AI_IMPORT_KEY: 'sk-test', AI_IMPORT_MODEL: 'claude-haiku-5-5', AI_PROVIDERS: 'claude', RESEND_API_KEY: 're-test' },
      net: claude(REPLY, { input_tokens: 1000, output_tokens: 200 }, log) });
    return Object.assign(W, { log });
  };
  const fresh = (W, who, daysOld) => W.DB.db.prepare('UPDATE users SET created_at = ? WHERE id = ?').run(Date.now() - daysOld * 86400e3, who.id);
  /* imports have a pool of their own (worker/ai-guard.js importRoom); the shared new-account pool is the other features' */
  const spent = (W, who, usd, kind) => W.DB.db.prepare("INSERT INTO ai_calls (id,user_id,kind,created_at,provider,model,tok_in,tok_out,usd,tier) VALUES (?,?,?,?,'claude','claude-haiku-5-5',0,0,?,'light')")
    .run('h' + Math.random(), who.id, kind || 'explain', Date.now() - 3600e3, usd);

  await t('new accounts that fill their shared pool are refused, older accounts are still served, and Ivan gets a letter', async () => {
    const W = await stand();
    const a = W.user('new1'), b = W.user('new2'), c = W.user('new3'), old = W.user('old');
    [a, b, c].forEach(x => fresh(W, x, 1));
    spent(W, a, 1.99); spent(W, b, 1.99); spent(W, c, 1.02);          // $5.00 in the pool
    const d = W.user('new4'); fresh(W, d, 0);
    const r = await explain(W, d, 'p1');
    is([r.data.off, r.data.reason, r.data.limit], [true, 'limit', 'breaker'], 'a new account past the pool');
    is(W.log.ai, 0, 'a model was asked');
    ok(W.log.mail.some(m => /new accounts/i.test(m.subject)), 'no letter: ' + JSON.stringify(W.log.mail.map(m => m.subject)));
    const o = await explain(W, old, 'p2');
    ok(o.status === 200 && o.data.text, 'an older account was refused: ' + JSON.stringify(o.data));
    /* a week and a day old is no longer new */
    const e = W.user('week'); fresh(W, e, 8);
    ok((await explain(W, e, 'p3')).data.text, 'an 8-day-old account was treated as new');
  });

  await t('new accounts\' spending never trips the breaker for everyone; older accounts\' spending still does', async () => {
    const W = await stand();
    const old = W.user('old');
    for (let i = 0; i < 15; i++) { const x = W.user('n' + i); fresh(W, x, 2); spent(W, x, 2) }   // $30 by new accounts
    for (let i = 0; i < 15; i++) { const x = W.user('ni' + i); fresh(W, x, 2); spent(W, x, 2, 'import') }   // and $30 of their imports
    ok((await explain(W, old, 'b1')).data.text, 'new accounts switched AI off for an older one');
    ok(!W.log.mail.some(m => /breaker/i.test(m.subject)), 'a breaker letter for spending that does not trip it');
    for (let i = 0; i < 13; i++) { const x = W.user('o' + i); spent(W, x, 2) }                    // $26 by older accounts
    const r = await explain(W, old, 'b2');
    is([r.data.reason, r.data.limit], ['limit', 'breaker'], 'the breaker');
  });

  await t('a sign-in letter Resend refuses: the log has the status and the error name, never Resend\'s message', async () => {
    const W = await boot({ env: { RESEND_API_KEY: 're_test', MAIL_FROM: 'OVERHUMAN <no-reply@overhuman.app>' },
      net: async () => new Response(JSON.stringify({ statusCode: 422, name: 'validation_error', message: 'Invalid `to` field: secret-detail-7f3' }), { status: 422, headers: { 'content-type': 'application/json' } }) });
    const logs = [], keep = { log: console.log, warn: console.warn, error: console.error };
    ['log', 'warn', 'error'].forEach(k => { console[k] = (...a) => logs.push(a.map(String).join(' ')) });
    let r;
    try { r = await W.call('POST', 'auth/request', { email: 'ivan@example.no' }) } finally { Object.assign(console, keep) }
    ok(r.status >= 400, 'status ' + r.status);
    const all = logs.join('\n') + '\n' + JSON.stringify(r.data);
    ok(all.indexOf('secret-detail') < 0, 'Resend\'s message got out: ' + all);
    ok(logs.some(l => /422/.test(l) && /validation_error/.test(l)), 'the status and the name are not logged: ' + logs.join(' | '));
  });

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL harness: ' + (e && e.stack || e)); console.log('\n' + pass + ' passed, ' + (fail + 1) + ' failed'); process.exit(1) });
