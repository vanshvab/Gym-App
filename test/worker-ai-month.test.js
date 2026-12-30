/* One person's AI for a calendar month (Ivan, 24 Dec: «якщо 2 моделі, це $2, це максимум, тотал по моделях»):
   $1 at each provider, $2 in all, every feature and import together, on the values wrangler.toml deploys.
   Through the real Worker over the real schema (test/worker-harness.js), with the clock set by the test.

   Costs by hand from the published prices per 1M tokens: Haiku 5.5 $0.10 in / $0.50 out, Sonnet 5.5 $2 / $10.
   An explanation answered with 1 000 in and 200 out on Haiku costs $0.0001 + $0.0001 = $0.0002; it asks for at
   most 300 out, so it is reserved at $0.00015 for them plus its text.
     node test/worker-ai-month.test.js                                                                      */
const fs = require('fs'), path = require('path');
const { boot, ROOT } = require('./worker-harness');
let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++ } catch (e) { console.log('FAIL ' + n + ': ' + (e && e.message)); fail++ } finally { CLOCK = 0 } }
function ok(c, m) { if (!c) throw new Error(m || 'not true') }
function is(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)) }

/* The clock: a fixed moment while CLOCK is set. */
let CLOCK = 0;
const real = Date.now.bind(Date);
Date.now = () => CLOCK || real();
const MID = Date.UTC(2026, 11, 15, 12), HOUR = 3600e3, DAY = 24 * HOUR;

const DEPLOYED = {};
(fs.readFileSync(path.join(ROOT, 'wrangler.toml'), 'utf8').match(/\n\[vars\]\n([\s\S]*?)\n\[/) || [, ''])[1]
  .split('\n').forEach(l => { const m = l.trim().match(/^(AI_[A-Z_]+)\s*=\s*"([^"]*)"/); if (m) DEPLOYED[m[1]] = m[2] });
const OVER = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'anthropic-errors.json'), 'utf8')).overloaded_529;
const PROGRAM = JSON.stringify(require('./import-fixtures.js').PROGRAM);

async function stand(env) {
  CLOCK = MID;
  const log = { ai: [], mail: [], busy: [], during: null };
  /* the pace guards out of reach: the money is what is tested. The month is $1 for everybody here, so that the sums below
     are read at a glance; the deployed ones have tests of their own */
  const W = await boot({ env: Object.assign({}, DEPLOYED, { AI_IMPORT_KEY: 'sk-test', RESEND_API_KEY: 're-test', AI_BURST_MIN: '1000', AI_BURST_HOUR: '1000', AI_MONTH_USD: '1', AI_MONTH_MAX_USD: '1' }, env),
    net: async (url, init) => {
      url = String(url);
      if (/api\.resend\.com/.test(url)) { log.mail.push(JSON.parse(init.body)); return new Response('{"id":"x"}', { status: 200 }) }
      if (!/api\.anthropic\.com/.test(url)) throw new Error('unexpected host ' + url);
      const b = JSON.parse(init.body); log.ai.push(b);
      if (log.during) await log.during(b);
      if (log.busy.includes(b.model)) return new Response(JSON.stringify(OVER.body), { status: OVER.status, headers: { 'content-type': 'application/json' } });
      return new Response(JSON.stringify({ id: 'msg_01', type: 'message', role: 'assistant', model: b.model,
        content: [{ type: 'text', text: /PROGRAM/.test(init.body) ? PROGRAM : 'Keep going and rest well.' }], stop_reason: 'end_turn', stop_sequence: null,
        usage: { input_tokens: 1000, output_tokens: 200 } }), { status: 200, headers: { 'content-type': 'application/json' } });
    } });
  return Object.assign(W, { log });
}
let n = 0;
const explain = (W, who) => W.call('POST', 'ai/explain', { brief: { code: 'c' + (++n), title: 'Volume', line: 'Within range' }, lang: 'en' }, who);
const read = (W, who) => W.call('POST', 'import/structure', { kind: 'program', text: 'Day 1\nBench press 4x6\nRow 4x8 #' + (++n) }, who);
/* a call already on the ledger, as aiSettle leaves it; vendor null is a row from before the column */
const spent = (W, who, usd, kind, at, vendor) => W.DB.db.prepare("INSERT INTO ai_calls (id,user_id,kind,created_at,provider,model,tok_in,tok_out,usd,tier,fresh,vendor) VALUES (?,?,?,?,'claude','claude-haiku-5-5',0,0,?,'light',0,?)")
  .run('h' + (++n), who.id, kind || 'explain', at || MID - 2 * DAY, usd, vendor === undefined ? 'claude' : vendor);
const sum = (W, who) => W.DB.db.prepare('SELECT COALESCE(SUM(usd),0) AS s FROM ai_calls WHERE user_id = ?').get(who.id).s;
const limited = r => [r.data.off, r.data.reason, r.data.limit];

(async () => {
  await t('the deployed month is $1.50 and $2.50 on Max, with no part of it kept for a provider and no daily cap per account', async () => {
    is([DEPLOYED.AI_MONTH_USD, DEPLOYED.AI_MONTH_MAX_USD, DEPLOYED.AI_MONTH_CLAUDE_USD, DEPLOYED.AI_MONTH_OPENAI_USD, DEPLOYED.AI_USER_DAY_USD, DEPLOYED.AI_IMPORT_DAY_USD], ['1.5', '2.5', undefined, undefined, undefined, undefined]);
  });

  await t('every feature and import count together: $0.60 of explanations and $0.40 of imports use the month up for both', async () => {
    const W = await stand(), me = W.user('ivan'), other = W.user('anna');
    spent(W, me, 0.6, 'explain'); spent(W, me, 0.4, 'import');
    for (const r of [await explain(W, me), await read(W, me)]) {
      is(limited(r), [true, 'limit', 'month']);
      is([r.data.left, r.data.retry], [0, Date.UTC(2027, 0, 1) - MID], 'what is left and when it renews: ');
    }
    is(W.log.ai.length, 0, 'a model was asked: ');
    ok((await explain(W, other)).data.text, 'another account was refused');
    const mails = W.log.mail.filter(m => /used up its month/.test(m.subject));
    is(mails.length, 1, 'letters to Ivan this month: '); ok(mails[0].text.includes(me.id) && !/Volume/.test(mails[0].text), mails[0].text);
  });

  await t('forty requests sent at once cannot pass $1: some are served, the rest are told so, and at no moment is more than $1 promised', async () => {
    const W = await stand(), me = W.user('racer');
    spent(W, me, 0.997);
    let peak = 0;
    W.log.during = async () => { peak = Math.max(peak, sum(W, me)); await new Promise(r => setTimeout(r, 5)); peak = Math.max(peak, sum(W, me)) };
    const out = await Promise.all(Array.from({ length: 40 }, () => explain(W, me)));
    const served = out.filter(r => r.data.text).length, no = out.filter(r => r.data.limit === 'month').length;
    ok(served > 1 && no > 1, 'served ' + served + ', refused ' + no); is(served + no, 40, 'every request had an answer: ');
    ok(peak <= 1 + 1e-9, 'promised at the peak: $' + peak); ok(sum(W, me) <= 1, 'spent: $' + sum(W, me));
    is(W.log.ai.length, served, 'models asked: ');
  });

  await t('too little left for this request: refused with the percent that is left, and a cheaper one is still served', async () => {
    const W = await stand(), me = W.user('close');
    spent(W, me, 0.998);                                          // $0.002 left; a read asks for 6 000 out = $0.003
    const r = await read(W, me);
    is(limited(r), [true, 'limit', 'month']); is(r.data.left, 0, '0.2 % is said as 0: ');
    ok((await explain(W, me)).data.text, 'an explanation ($0.0002) no longer fits');
    const W2 = await stand(), b = W2.user('b'); spent(W2, b, 0.95);
    /* the body-fat plan is reserved at two Sonnet answers and one Opus: at least 0.01 × 2 + 0.02 = $0.04, with its pictures and brief past $0.05 */
    const JPG = fs.readFileSync(path.join(__dirname, 'fixtures', 'avatar-256.jpg')).toString('base64');
    const p = await W2.call('POST', 'ai/bodyfat-photo', { consent: true, sex: 'm', born: 1990, height: 180, now: { front: JPG } }, b);
    is([p.status, p.data.error, p.data.limit, p.data.left], [429, 'bodyai.limit', 'month', 5]);
  });

  await t('the month turns at 00:00 UTC on the first: refused a second before, served a second after; November does not count', async () => {
    const W = await stand(), me = W.user('newyear');
    spent(W, me, 5, 'explain', Date.UTC(2026, 10, 30, 23, 59, 59));
    CLOCK = Date.UTC(2026, 11, 1, 0, 0, 1);
    ok((await explain(W, me)).data.text, 'November\'s spending was counted in December');
    spent(W, me, 1, 'explain', Date.UTC(2026, 11, 2));
    CLOCK = Date.UTC(2026, 11, 31, 23, 59, 59);
    const r = await explain(W, me); is([r.data.limit, r.data.retry], ['month', 1000]);
    CLOCK = Date.UTC(2027, 0, 1, 0, 0, 0);
    ok((await explain(W, me)).data.text, 'the new month did not start');
  });

  await t('a call that began in December and is answered in January stays December\'s', async () => {
    const W = await stand(), me = W.user('midnight');
    CLOCK = Date.UTC(2026, 11, 31, 23, 59, 58);
    W.log.busy = ['claude-haiku-5-5'];                            // the backup is asked after midnight
    W.log.during = async b => { if (/haiku/.test(b.model)) CLOCK = Date.UTC(2027, 0, 1, 0, 0, 3) };
    ok((await explain(W, me)).data.text, 'no answer');
    const rows = W.DB.db.prepare('SELECT created_at, usd FROM ai_calls WHERE user_id = ?').all(me.id);
    is(rows.map(x => x.created_at), [Date.UTC(2026, 11, 31, 23, 59, 58)]);
    /* and its backup was checked against December: with December full it is not asked */
    const b = W.user('full'); CLOCK = Date.UTC(2026, 11, 31, 23, 59, 58); spent(W, b, 0.999);
    const asked = W.log.ai.length; await explain(W, b);
    is(W.log.ai.slice(asked).map(x => x.model), ['claude-haiku-5-5']);
  });

  await t('the backup model has to fit the month too: room for Haiku and not for Sonnet, and Sonnet is not asked', async () => {
    const W = await stand(), me = W.user('backup');
    spent(W, me, 0.998); W.log.busy = ['claude-haiku-5-5'];       // Sonnet asks for 300 out = $0.003 alone
    is((await explain(W, me)).data.reason, 'down');
    is(W.log.ai.map(b => b.model), ['claude-haiku-5-5']); is(sum(W, me), 0.998, 'nothing answered, nothing counted: ');
  });

  await t('the provider down: nothing is billed and nothing is counted', async () => {
    const W = await stand(), me = W.user('down');
    W.log.busy = ['claude-haiku-5-5', 'claude-sonnet-5-5'];
    for (let i = 0; i < 5; i++) is((await explain(W, me)).data.reason, 'down');
    is(sum(W, me), 0);
  });

  await t('the database fails after the answer: the call stays counted at its reservation, and the sweep an hour later does not give it back', async () => {
    const W = await stand(), me = W.user('crash');
    const prepare = W.DB.prepare; let broken = true;
    W.DB.prepare = sql => { if (broken && /^UPDATE ai_calls SET provider/.test(sql)) throw new Error('D1_ERROR: internal error'); return prepare(sql) };
    let held = 0; W.log.during = async () => { held = sum(W, me) };
    const r = await explain(W, me); ok(!r.data.text, 'the failure was not simulated: ' + JSON.stringify(r.data));
    broken = false;
    ok(held > 0.00015, 'reserved for the call: $' + held); is(sum(W, me), held, 'after the failure: ');
    CLOCK = MID + 2 * HOUR;
    const { aiSweep } = await import(path.join(ROOT, 'worker', 'ai-fault.js'));
    is(await aiSweep(W.env), 1); is(sum(W, me), held, 'after the sweep: ');
    is(W.DB.db.prepare("SELECT COUNT(*) AS c FROM ai_calls WHERE provider = 'reserved'").get().c, 0, 'still reserved: ');
  });

  await t('the reservation covers Ukrainian text at one token a byte, more than the bill can be', async () => {
    const W = await stand(), me = W.user('uk');
    const text = 'Жим лежачи 4×6, тяга штанги в нахилі 4×8. '.repeat(100);
    let held = 0; W.log.during = async () => { held = sum(W, me) };
    await W.call('POST', 'import/structure', { kind: 'program', text }, me);
    const floor = Buffer.byteLength(text) * 0.10 / 1e6 + 6000 * 0.50 / 1e6;
    ok(held >= floor, 'reserved $' + held + ', the text and the longest answer are $' + floor);
  });

  await t('all providers share one month: $1.50, and $2.50 on Max, for a call, a dearer second try and speech alike', async () => {
    const { aiSeat, aiSeatMove, aiVoiceSeat, aiMonthOver } = await import(path.join(ROOT, 'worker', 'ai-guard.js'));
    for (const [max, cap] of [[false, 1.5], [true, 2.5]]) {
      const W = await stand({ AI_MONTH_USD: DEPLOYED.AI_MONTH_USD, AI_MONTH_MAX_USD: DEPLOYED.AI_MONTH_MAX_USD }), me = W.user('two'), row = (model, usd) => ({ id: 's' + (++n), user: me.id, kind: 'explain', at: MID, model, usd, tier: 'light', job: null, fresh: 0, max });
      spent(W, me, cap - 0.5, 'explain', 0, null);
      const first = row('claude-haiku-5-5', 0.1);
      is([await aiSeat(W.env, first), await aiSeat(W.env, row('gpt-x', 0.3)), await aiSeat(W.env, row('gpt-x', 0.11))], [true, true, false], cap + ': ');
      is([await aiSeatMove(W.env, Object.assign({}, first, { usd: 0.21 })), await aiSeatMove(W.env, Object.assign({}, first, { usd: 0.2 }))], [false, true], cap + ', the second try: ');
      is(Math.round(sum(W, me) * 1e6) / 1e6, cap);
      is((await aiVoiceSeat(W.env, Object.assign(row('@cf/openai/whisper-large-v3-turbo', 0.001), { kind: 'voice' }))).no, 'month', cap + ', speech: ');
      is((await aiMonthOver(W.env, me.id, MID, 'claude-haiku-5-5', max)).left, 0);
      ok(W.log.mail.some(m => m.text.includes('its cap is $' + cap.toFixed(2))), 'the letter names another cap');
    }
  });

  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
