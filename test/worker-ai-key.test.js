/* A failing Claude key is named, the owner is told, and no reservation is
   left behind — through the real Worker over the real schema
   (test/worker-harness.js).

   What Ivan saw (15 Dec 2026): his body-fat photo estimate said «The
   estimate service did not answer», and on overhuman.app every Claude call
   since 9 Dec 11:22 UTC (swap, draft, weekly, label) sat in ai_calls as
   provider='reserved' and was never settled. The Worker took any 4xx from Anthropic for "our request was
   bad": it said nothing to anyone, and aiAsk / aiAskImage returned without
   releasing the reservation, which then counted against the ceilings.

   Anthropic's replies are the documented error shape, one per case, in
   test/fixtures/anthropic-errors.json: 401 authentication_error, 400
   invalid_request_error about the credit balance, 429 rate_limit_error,
   529 overloaded_error.

   What must hold:
     401 and credit   the app hears 'provider' (body fat: 'bodyai.provider'),
                      the owner gets ONE letter a day naming the type, the
                      status and since when, and wrangler tail gets one line
     429 and 529      the app hears 'down', no letter
     every failure    nothing is left in ai_calls — no 'reserved' row
     the cron         releases a reservation still 'reserved' after an hour

     node test/worker-ai-key.test.js                                        */
const fs = require('fs'), path = require('path');
const H = require('./worker-harness.js');

let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++ } catch (e) { console.log('FAIL ' + n + ': ' + (e && e.message)); fail++ } }
function ok(c, m) { if (!c) throw new Error(m || 'not true') }
function is(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)) }

const ERR = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'anthropic-errors.json'), 'utf8'));
const JPG = fs.readFileSync(path.join(__dirname, 'fixtures', 'avatar-256.jpg')).toString('base64');
const KEY = 'sk-ant-api03-test-key-never-logged';
const OKREPLY = (text) => ({ id: 'msg_01XFDUDYJgAACzvnptvVoYEL', type: 'message', role: 'assistant', model: 'claude-haiku-5-5',
  content: [{ type: 'text', text }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 1000, output_tokens: 200 } });

/* The stand: Anthropic answers with REPLY (a fixture name, or text for a
   good answer); Resend takes the owner's letters into MAIL. */
let REPLY = 'auth_401';
async function stand(env) {
  const log = { claude: 0, mail: [] };
  const W = await H.boot({ env: Object.assign({
    AI_IMPORT_KEY: KEY, AI_IMPORT_MODEL: 'claude-haiku-5-5', AI_PROVIDERS: 'claude',
    RESEND_API_KEY: 're-test', AI_STRONG_DAY: '1000', AI_BURST_MIN: '1000', AI_BURST_HOUR: '1000',
  }, env || {}), net: async (url, init) => {
    url = String(url);
    if (/api\.anthropic\.com/.test(url)) {
      log.claude++;
      const e = ERR[REPLY];
      if (e) return new Response(JSON.stringify(e.body), { status: e.status, headers: { 'content-type': 'application/json' } });
      return new Response(JSON.stringify(OKREPLY(REPLY)), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    if (/api\.resend\.com/.test(url)) { log.mail.push(JSON.parse(init.body)); return new Response('{"id":"x"}', { status: 200 }) }
    throw new Error('unexpected host ' + url);
  } });
  return Object.assign(W, { log, me: W.user('ivan') });
}
const explain = (W, code) => W.call('POST', 'ai/explain', { brief: { code, title: 'Volume', line: 'Within range' }, lang: 'en' }, W.me);
const label = (W, n) => W.call('POST', 'food/label', { image: 'data:image/jpeg;base64,' + Buffer.from('label photo ' + n).toString('base64'), step: 2 }, W.me);
const bodyfat = (W) => W.call('POST', 'ai/bodyfat-photo', { consent: true, sex: 'm', born: 1990, height: 181, pose: 'front', now: JPG }, W.me);
const rows = (W) => W.DB.db.prepare('SELECT provider, kind FROM ai_calls').all();
const reserved = (W) => W.DB.db.prepare("SELECT COUNT(*) n FROM ai_calls WHERE provider = 'reserved'").get().n;
/* console.log, caught for the length of one call */
async function logged(f) {
  const lines = [], log = console.log, warn = console.warn;
  console.log = (...a) => lines.push(a.join(' ')); console.warn = (...a) => lines.push(a.join(' '));
  try { await f() } finally { console.log = log; console.warn = warn }
  return lines;
}

(async () => {
  /* The three causes, each with its own letter: what it is and what to do. */
  const CAUSES = [
    ['limit_400', 'limit', 'spend limit reached', 'invalid_request_error, 400', /Raise the organization's spend limit in the Claude Console/],
    ['credit_400', 'credit', 'no credits', 'invalid_request_error, 400', /Add credits in the Claude Console/],
    ['auth_401', 'auth', 'key revoked or invalid', 'authentication_error, 401', /replace the secret AI_IMPORT_KEY in Cloudflare/],
    ['permission_403', 'auth', 'key revoked or invalid', 'permission_error, 403', /replace the secret AI_IMPORT_KEY in Cloudflare/],
  ];
  for (const [fx, cause, say, type, todo] of CAUSES) {
    await t(`Claude refuses the account (${fx}): the app hears 'provider', nothing stays reserved, ONE letter says «${say}» and what to do`, async () => {
      const W = await stand(); REPLY = fx;
      const lines = await logged(async () => {
        for (let i = 0; i < 3; i++) {
          const r = await explain(W, 'v' + i);
          is([r.status, r.data.off, r.data.reason], [200, true, 'provider'], 'call ' + (i + 1));
        }
      });
      is(W.log.claude, 3, 'calls that reached Claude');
      is(rows(W), [], 'the ledger kept a refused call');
      is(W.log.mail.length, 1, 'letters to the owner for three failures the same day');
      const m = W.log.mail[0];
      is(m.subject, 'OVERHUMAN · Claude API: ' + say);
      const head = 'Claude API key is failing: ' + say + ' (' + type + ')';
      ok(m.text.startsWith(head + ', since ') && /, since \d{4}-\d\d-\d\d \d\d:\d\d UTC\./.test(m.text), m.text);
      ok(todo.test(m.text), 'the letter does not say what to do: ' + m.text);
      for (const other of CAUSES.filter(c => c[2] !== say)) ok(!m.text.includes(other[2]), 'the letter also names ' + other[2]);
      const ty = type.split(',')[0];
      ok(lines.some(l => l === 'ai.key.' + cause + ' claude ' + ERR[fx].status + ' ' + ty + ' explain'), 'no tail line: ' + JSON.stringify(lines));
      ok(!JSON.stringify(W.log.mail).includes(KEY) && !lines.join('\n').includes(KEY), 'the key went into a letter or a log');
      ok(!JSON.stringify(W.log.mail).includes('Within range') && !lines.join('\n').includes('Within range'), 'the prompt went into a letter or a log');
    });
  }

  for (const fx of ['rate_429', 'overloaded_529']) {
    await t(`Claude busy (${fx}): the app hears 'down', no letter, nothing stays reserved`, async () => {
      const W = await stand(); REPLY = fx;
      const lines = await logged(async () => { is((await explain(W, 'b')).data.reason, 'down') });
      is(rows(W), [], 'a busy call was counted');
      is(W.log.mail.length, 0, 'the owner was written to about a busy provider');
      ok(lines.some(l => l.startsWith('ai.busy claude ' + ERR[fx].status + ' ' + ERR[fx].body.error.type)), JSON.stringify(lines));
    });
  }

  await t('a request Claude refuses as ours (plain 400): \'refused\', no letter, and the reservation is released, not left "reserved"', async () => {
    const W = await stand(); REPLY = 'invalid_400';
    is((await explain(W, 'r')).data.reason, 'refused');
    is(rows(W), [], 'a refused call stayed on the ledger'); is(W.log.mail.length, 0, 'a letter for our own bad request');
  });

  await t('the letter goes once a day, not once per feature: explain, a label and a body-fat photo with the same dead key', async () => {
    const W = await stand(); REPLY = 'auth_401';
    is((await explain(W, 'a')).data.reason, 'provider');
    const l = await label(W, 1); is([l.data.off, l.data.reason, l.data.status, l.data.why], [true, 'provider', 0, '']);
    const b = await bodyfat(W); is([b.status, b.data.reason], [200, 'bodyai.provider']);
    is(W.log.mail.length, 1, 'letters');
    is(reserved(W), 0, 'reservations left behind'); is(rows(W), [], 'rows');
  });

  /* What Ivan saw: «The estimate service did not answer», and nobody knew the key had failed. */
  await t('the body-fat estimate with a dead key, no credit or the spend limit reached: bodyai.provider, one try, no row, and the owner is told', async () => {
    for (const fx of ['auth_401', 'credit_400', 'limit_400']) {
      const W = await stand(); REPLY = fx;
      const n = W.log.claude, r = await bodyfat(W);
      is([r.status, r.data], [200, { off: true, reason: 'bodyai.provider' }], fx);
      is(W.log.claude - n, 1, 'a dead key was tried again');
      is(rows(W), [], 'a row was left');
      is(W.log.mail.length, 1, 'no letter for ' + fx);
    }
    for (const fx of ['rate_429', 'overloaded_529']) {
      const W = await stand(); REPLY = fx;
      const r = await bodyfat(W);
      is(r.data, { off: true, reason: 'bodyai.down' }, fx); is(rows(W), [], 'a row was left'); is(W.log.mail.length, 0, 'a letter for ' + fx);
    }
  });

  await t('the label read on Claude: a dead key is provider, overloaded is down, a plain 400 is refused — each released', async () => {
    const W = await stand();
    for (const [fx, why] of [['auth_401', 'provider'], ['overloaded_529', 'down'], ['invalid_400', 'refused']]) {
      REPLY = fx; const r = await label(W, fx);
      is([r.data.reason, r.data.status], [why, why === 'provider' ? 0 : ERR[fx].status], fx);
      if (fx === 'auth_401') is(W.log.mail.length, 1, 'the owner was not told of a dead key on the label read');
    }
    is(rows(W), [], 'a failed label read stayed on the ledger');
  });

  /* Ivan, 15 Dec: the cause goes to him only — «лише мені, не користувачам, бо не професійно».
     A person sees the app's neutral "did not answer"; no reply a phone gets
     names a limit, credits, a key, a status or the API's own words. */
  await t('the cause stays with the owner: no reply to the phone names a limit, credits, a key or the API\'s words', async () => {
    const CAUSE = /limit|credit|key|billing|permission|auth|usage|balance|regain|invalid|40[0-3]/i;
    for (const fx of ['limit_400', 'credit_400', 'auth_401', 'permission_403']) {
      const W = await stand(); REPLY = fx;
      const replies = [await explain(W, 'p'), await label(W, fx), await bodyfat(W)].map(r => r.data);
      is(replies.map(d => d.reason), ['provider', 'provider', 'bodyai.provider'], fx);
      for (const d of replies) {
        const shown = Object.entries(d).filter(([k, v]) => k !== 'reason' && k !== 'provider' && k !== 'model' && v != null && v !== '' && v !== 0 && v !== true).map(([k, v]) => k + '=' + v).join(' ');
        ok(!CAUSE.test(shown), fx + ': the phone was told ' + shown);
      }
      ok(W.log.mail.length === 1 && /Claude API: /.test(W.log.mail[0].subject), 'the owner was not told');
    }
  });

  await t('a call that works again clears "since": the next outage is dated from its own first failure', async () => {
    const W = await stand();
    REPLY = 'auth_401'; await explain(W, 's1');
    const since = () => W.DB.db.prepare("SELECT at FROM owner_alerts WHERE k = 'aikey-since:claude'").get();
    ok(since(), 'the first failure was not noted');
    W.DB.db.prepare("UPDATE owner_alerts SET at = ?1 WHERE k = 'aikey-since:claude'").run(Date.UTC(2026, 11, 9, 11, 22));
    REPLY = 'auth_401'; await explain(W, 's2');
    ok(since() && since().at === Date.UTC(2026, 11, 9, 11, 22), 'a second failure moved "since"');
    REPLY = 'Volume is within range.'; const r = await explain(W, 's3');
    ok(r.data.text, 'a good answer: ' + JSON.stringify(r.data));
    ok(!since(), '"since" outlived the outage');
  });

  await t('the hourly cron closes reservations still "reserved" after an hour at their estimate, and nothing else', async () => {
    const W = await stand();
    const ins = W.DB.db.prepare("INSERT INTO ai_calls (id,user_id,kind,created_at,provider,model,tok_in,tok_out,usd,tier) VALUES (?,?,?,?,?,?,0,0,?,?)");
    const t0 = Date.now(), H1 = 3600e3;
    ins.run('stale1', W.me.id, 'swap', t0 - 6 * 24 * H1, 'reserved', 'claude-haiku-5-5', 0.0004, 'light');   // since 9 Dec, as in production
    ins.run('stale2', W.me.id, 'weekly', t0 - H1 - 60e3, 'reserved', 'claude-haiku-5-5', 0.0004, 'light');
    ins.run('fresh', W.me.id, 'draft', t0 - 60e3, 'reserved', 'claude-haiku-5-5', 0.0004, 'light');      // a call still running
    ins.run('paid', W.me.id, 'label', t0 - 2 * H1, 'claude', 'claude-haiku-5-5', 0.0003, 'light');
    const worker = (await import(path.join(H.ROOT, 'worker', 'index.js'))).default;
    const waits = [];
    await worker.scheduled({ cron: '0 * * * *', scheduledTime: t0 }, W.env, { waitUntil: p => waits.push(Promise.resolve(p).catch(() => {})) });
    await Promise.all(waits);
    is(W.DB.db.prepare('SELECT id, provider, tier, usd FROM ai_calls ORDER BY id').all().map(r => [r.id, r.provider, r.tier, r.usd]), [
      ['fresh', 'reserved', 'light', 0.0004], ['paid', 'claude', 'light', 0.0003],
      ['stale1', 'claude', 'failed', 0.0004], ['stale2', 'claude', 'failed', 0.0004]]);
  });

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
