/* When one Claude model has a bad minute, the other one answers — through
   the real Worker over the real schema (test/worker-harness.js).

   Ivan, 21 Dec 2026: «як бекап, якщо один перестає працювати, його
   підхоплює інший», then «роби те, що доступно і не перешкоджає, не ламає
   закон». So the backup is the other model at the same provider (Anthropic),
   never another company: Haiku 5.5 → Sonnet 5.5 and Sonnet 5.5 → Haiku 5.5
   (AI_FALLBACK in worker/index.js), once per call.

   Anthropic answers in its documented error shape (test/fixtures/
   anthropic-errors.json: 529 overloaded_error, 429 rate_limit_error, 400
   invalid_request_error) or with a real Messages reply; a network failure
   is fetch() throwing, our own deadline is fetch() throwing AbortError.

   The money is worked out from AI_PRICE by hand: every good reply here uses
   1000 input and 200 output tokens, so
     Sonnet 5.5 ($2 in, $10 out per 1M): 1000×2/1e6 + 200×10/1e6 = $0.004
     Haiku 5.5  ($0.10 in, $0.50 out):   1000×0.1/1e6 + 200×0.5/1e6 = $0.0002

     node test/worker-ai-fallback.test.js                                   */
const fs = require('fs'), path = require('path');
const H = require('./worker-harness.js');

let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++ } catch (e) { console.log('FAIL ' + n + ': ' + (e && e.message)); fail++ } }
function ok(c, m) { if (!c) throw new Error(m || 'not true') }
function is(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)) }
const near = (a, b, m) => ok(Math.abs(a - b) < 1e-9, (m || '') + ' got ' + a + ' want ' + b);

const ERR = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'anthropic-errors.json'), 'utf8'));
const JPG = fs.readFileSync(path.join(__dirname, 'fixtures', 'avatar-256.jpg')).toString('base64');
const HAIKU = 'claude-haiku-5-5', SONNET = 'claude-sonnet-5-5', OPUS = 'claude-opus-5-5';
const OKREPLY = (model, text) => ({ id: 'msg_01XFDUDYJgAACzvnptvVoYEL', type: 'message', role: 'assistant', model,
  content: [{ type: 'text', text }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 1000, output_tokens: 200 } });
const SAID = 'Volume is within range.';
const LABEL = '{"per100":{"kcal":250,"p":10,"c":30,"f":9}}';
const BODY = '{"refuse":null,"zones":[{"z":"abdomen","v":"soft","c":"medium"}],"range_low":16,"range_high":21,"point":18,"confidence":"medium","comparable":null,"trend":null,"notes":[],"tips":[]}';

/* The stand: REPLY[model] is a fixture name, 'network', 'deadline', or the
   text of a good answer. Every request to Anthropic is kept in SENT. */
let REPLY = {};
async function stand(env, who) {
  const sent = [];
  const W = await H.boot({ gate: !(who && who.born), env: Object.assign({
    AI_IMPORT_KEY: 'sk-ant-api03-test-key', AI_IMPORT_MODEL: HAIKU, AI_PROVIDERS: 'claude',
    AI_STRONG_DAY: '1000', AI_BURST_MIN: '1000', AI_BURST_HOUR: '1000',
  }, env || {}), net: async (url, init) => {
    url = String(url);
    if (/api\.anthropic\.com/.test(url)) {
      const body = JSON.parse(init.body);
      sent.push(body);
      const r = REPLY[body.model];
      if (r === 'network') throw new TypeError('fetch failed');
      if (r === 'deadline') { const e = new Error('The operation was aborted'); e.name = 'AbortError'; throw e }
      const e = ERR[r];
      if (e) return new Response(JSON.stringify(e.body), { status: e.status, headers: { 'content-type': 'application/json' } });
      if (r == null) throw new Error('no reply scripted for ' + body.model);
      return new Response(JSON.stringify(OKREPLY(body.model, r)), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    if (/api\.resend\.com/.test(url)) return new Response('{"id":"x"}', { status: 200 });
    throw new Error('unexpected host ' + url);
  } });
  return Object.assign(W, { sent, me: W.user('ivan', 'Ivan', who) });
}
const explain = (W, code) => W.call('POST', 'ai/explain', { brief: { code, title: 'Volume', line: 'Within range' }, lang: 'en' }, W.me);
const label = (W, n) => W.call('POST', 'food/label', { image: 'data:image/jpeg;base64,' + Buffer.from('label photo ' + n).toString('base64'), step: 1 }, W.me);
const bodyfat = (W) => W.call('POST', 'ai/bodyfat-photo', { consent: true, sex: 'm', born: 1990, height: 181, pose: 'front', now: JPG }, W.me);
const rows = (W) => W.DB.db.prepare('SELECT provider, model, usd, tier FROM ai_calls').all().map(r => Object.assign({}, r));
async function logged(f) {
  const lines = [], log = console.log, warn = console.warn;
  console.log = (...a) => lines.push(a.join(' ')); console.warn = (...a) => lines.push(a.join(' '));
  try { await f() } finally { console.log = log; console.warn = warn }
  return lines;
}

(async () => {
  for (const bad of ['overloaded_529', 'rate_429', 'network']) {
    await t(`Haiku ${bad}: Sonnet answers, once, and the ledger holds ONE row at Sonnet's price`, async () => {
      const W = await stand(); REPLY = { [HAIKU]: bad, [SONNET]: SAID };
      const lines = await logged(async () => {
        const r = await explain(W, 'v-' + bad);
        is([r.status, r.data.text], [200, SAID]);
      });
      is(W.sent.map(b => b.model), [HAIKU, SONNET], 'who was asked, in order');
      const rs = rows(W);
      is(rs.length, 1, 'one call is one row, however many models it took');
      is([rs[0].provider, rs[0].model, rs[0].tier], ['claude', SONNET, 'strong']);
      near(rs[0].usd, 0.004, 'settled at Sonnet 5.5: 1000×$2/1M + 200×$10/1M');
      const why = bad === 'network' ? 'network' : 'busy ' + ERR[bad].status;
      ok(lines.includes('ai.fallback explain ' + HAIKU + ' > ' + SONNET + ' ' + why), 'no fallback line: ' + JSON.stringify(lines));
      ok(!lines.join('\n').includes('Within range') && !lines.join('\n').includes(SAID), 'the question or the answer went into the log');
    });
  }

  await t('a 5xx from Anthropic hands over too (500 api_error)', async () => {
    const W = await stand();
    ERR.api_500 = { status: 500, body: { type: 'error', error: { type: 'api_error', message: 'Internal server error' }, request_id: 'req_011CSHoGx' } };
    REPLY = { [HAIKU]: 'api_500', [SONNET]: SAID };
    is((await explain(W, 'v500')).data.text, SAID);
    is(W.sent.map(b => b.model), [HAIKU, SONNET]);
  });

  await t('Sonnet 529 where Sonnet is configured: Haiku answers, settled at Haiku\'s price, off the strong allowance', async () => {
    const W = await stand({ AI_IMPORT_MODEL: SONNET }); REPLY = { [SONNET]: 'overloaded_529', [HAIKU]: SAID };
    is((await explain(W, 's')).data.text, SAID);
    is(W.sent.map(b => b.model), [SONNET, HAIKU]);
    const rs = rows(W);
    is([rs.length, rs[0].model, rs[0].tier], [1, HAIKU, 'light']);
    near(rs[0].usd, 0.0002, 'settled at Haiku 5.5: 1000×$0.10/1M + 200×$0.50/1M');
  });

  await t('both models busy: the phone hears the generic "did not answer", nothing names the cause, nothing is counted', async () => {
    const W = await stand(); REPLY = { [HAIKU]: 'overloaded_529', [SONNET]: 'overloaded_529' };
    const r = await explain(W, 'b');
    is(r.data, { off: true, reason: 'down', limit: null, retry: null });
    is(W.sent.map(b => b.model), [HAIKU, SONNET], 'each once, no third try');
    is(rows(W), [], 'a call nobody answered was counted');
  });

  await t('a 400 invalid request is not retried on the other model: one call, refused, released', async () => {
    const W = await stand(); REPLY = { [HAIKU]: 'invalid_400', [SONNET]: SAID };
    is((await explain(W, 'i')).data.reason, 'refused');
    is(W.sent.map(b => b.model), [HAIKU], 'the same bad request was paid for twice');
    is(rows(W), []);
  });

  await t('a key or credit fault is not retried either: the account is the fault, not the model', async () => {
    for (const fx of ['credit_400', 'auth_401']) {
      const W = await stand(); REPLY = { [HAIKU]: fx, [SONNET]: SAID };
      is((await explain(W, fx)).data.reason, 'provider', fx);
      is(W.sent.map(b => b.model), [HAIKU], fx);
    }
  });

  /* the account is an early one, so on Max: its month is $2.50 (29 Dec) */
  await t('our own budget spent: refused before anything is sent, and no backup is tried', async () => {
    const W = await stand(); REPLY = { [HAIKU]: SAID, [SONNET]: SAID };
    W.DB.db.prepare("INSERT INTO ai_calls (id,user_id,kind,created_at,provider,model,tok_in,tok_out,usd,tier) VALUES ('old',?,'explain',?,'claude',?,0,0,2.5,'light')").run(W.me.id, Date.now() - 60e3, HAIKU);
    const r = await explain(W, 'l');
    is([r.data.off, r.data.reason, r.data.limit], [true, 'limit', 'month']);
    is(W.sent.length, 0, 'a request left after our own ceiling said no');
  });

  await t('Haiku busy and the strong allowance used up: Sonnet is not asked, the phone hears "did not answer", nothing is counted', async () => {
    const W = await stand({ AI_STRONG_DAY: '0' }); REPLY = { [HAIKU]: 'overloaded_529', [SONNET]: SAID };
    const lines = await logged(async () => is((await explain(W, 'h')).data, { off: true, reason: 'down', limit: null, retry: null }));
    is(W.sent.map(b => b.model), [HAIKU], 'Sonnet was asked past the allowance');
    is(rows(W), [], 'the re-reservation was left behind');
    ok(lines.includes('ai.fallback.held explain ' + SONNET + ' strong'), JSON.stringify(lines));
  });

  await t('the backup is not a second request in the abuse guard\'s minute: one call a minute still gets its backup', async () => {
    const W = await stand({ AI_BURST_MIN: '1' }); REPLY = { [HAIKU]: 'overloaded_529', [SONNET]: SAID };
    is((await explain(W, 'g')).data.text, SAID);
    is(rows(W).length, 1);
  });

  await t('our own deadline: no backup — the call was sent, is usually billed, and kept at Haiku\'s estimate', async () => {
    const W = await stand(); REPLY = { [HAIKU]: 'deadline', [SONNET]: SAID };
    is((await explain(W, 'd')).data.reason, 'down');
    is(W.sent.map(b => b.model), [HAIKU]);
    const rs = rows(W);
    is([rs.length, rs[0].model], [1, HAIKU]);
  });

  await t('the consent and the age rules ride on the backup: a 17-year-old\'s retry carries the child-safety brief', async () => {
    const W = await stand(null, { born: new Date().getUTCFullYear() - 17 }); REPLY = { [HAIKU]: 'overloaded_529', [SONNET]: SAID };
    is((await explain(W, 'm')).data.text, SAID);
    is(W.sent.map(b => b.model), [HAIKU, SONNET]);
    ok(W.sent[0].system && W.sent[1].system === W.sent[0].system, 'the brief did not go with the backup');
    const U = await stand(null, { born: new Date().getUTCFullYear() - 14 }); REPLY = { [HAIKU]: 'overloaded_529', [SONNET]: SAID };
    is((await explain(U, 'u')).data.reason, 'age'); is(U.sent.length, 0, 'under 16, something was sent');
  });

  await t('a label photo: Haiku 529, Sonnet reads it, ONE row at Sonnet\'s price', async () => {
    const W = await stand(); REPLY = { [HAIKU]: 'overloaded_529', [SONNET]: LABEL };
    const r = await label(W, 1);
    is([r.data.text, r.data.model], [LABEL, SONNET]);
    is(W.sent.map(b => b.model), [HAIKU, SONNET]);
    const rs = rows(W);
    is([rs.length, rs[0].model, rs[0].tier], [1, SONNET, 'strong']);
    near(rs[0].usd, 0.004);
    REPLY = { [HAIKU]: 'overloaded_529', [SONNET]: 'overloaded_529' };
    const d = await label(W, 2);
    is([d.data.off, d.data.reason], [true, 'down']);
    is(rows(W).length, 1, 'the failed read was counted');
    REPLY = { [HAIKU]: 'invalid_400', [SONNET]: LABEL }; W.sent.length = 0;
    is((await label(W, 3)).data.reason, 'refused'); is(W.sent.map(b => b.model), [HAIKU]);
  });

  await t('a label photo with the strong allowance used up: Haiku busy, Sonnet not asked, "did not answer", nothing counted', async () => {
    const W = await stand({ AI_STRONG_DAY: '0' }); REPLY = { [HAIKU]: 'overloaded_529', [SONNET]: LABEL };
    const r = await label(W, 4);
    is([r.data.off, r.data.reason], [true, 'down']);
    is(W.sent.map(b => b.model), [HAIKU], 'Sonnet was asked past the allowance');
    is(rows(W), []);
  });

  /* Body fat may not quietly get worse: its plan is Sonnet, Sonnet, Opus
     (worker/body-ai.js) and a weaker model is never asked. When everything
     is busy the person hears "did not answer" and keeps the estimate they had. */
  await t('body fat with Anthropic busy: Haiku is never asked, the answer is bodyai.down, nothing counted', async () => {
    for (const bad of ['overloaded_529', 'rate_429']) {
      const W = await stand(); REPLY = { [SONNET]: bad, [OPUS]: bad, [HAIKU]: BODY };
      const r = await bodyfat(W);
      is(r.data, { off: true, reason: 'bodyai.down' }, bad);
      ok(W.sent.length >= 1 && W.sent.every(b => b.model !== HAIKU), bad + ': a body photo went to Haiku: ' + W.sent.map(b => b.model));
      is(rows(W), [], bad);
    }
  });

  await t('body fat with Sonnet busy once: the stronger plan answers, never a weaker model', async () => {
    const W = await stand();
    let n = 0; REPLY = {}; Object.defineProperty(REPLY, SONNET, { get: () => n++ ? BODY : 'overloaded_529', enumerable: true });
    REPLY[HAIKU] = BODY; REPLY[OPUS] = BODY;
    const r = await bodyfat(W);
    is([r.status, r.data.lo, r.data.hi], [200, 16, 21]);
    is(W.sent.map(b => b.model), [SONNET, SONNET]);
  });

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
