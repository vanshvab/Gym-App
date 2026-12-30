/* OVERHUMAN Pro, server side (worker/billing.js) — through the real Worker and
   the real schema.sql (test/worker-harness.js), with a stand-in for Stripe that
   answers in the documented shapes (test/stripe-stand.js).

   Expected values are worked out by hand: calendar dates from a calendar, the
   status table from the contract. The keys are made-up strings.
     node test/worker-billing.test.js                                       */
const fs = require('fs'), path = require('path');
const { boot, ROOT } = require('./worker-harness.js');
const { stripeStand } = require('./stripe-stand.js');
const { PROGRAM } = require('./import-fixtures.js');
let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++ } catch (e) { console.log('FAIL ' + n + ': ' + (e && e.message)); fail++ } }
function ok(c, m) { if (!c) throw new Error(m || 'not true') }
function is(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m ? m + ':' : '') + ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)) }

/* the seven AI items, all open or all closed */
const AIS = v => ({ explain: v, weekly: v, swap: v, draft: v, label: v, meal: v, voice: v, bodyfat: v, periods: v, year: v, strength: v, start: v, api: v });
const DAY = 864e5, Z = s => Date.parse(s), WH = 'whsec_madeup';
const isoDay = ms => new Date(ms).toISOString().slice(0, 10);
const LIVE = { STRIPE_SECRET_KEY: 'rk_live_madeup', STRIPE_WEBHOOK_SECRET: WH, STRIPE_PRICE_MONTH: 'price_month', STRIPE_PRICE_YEAR: 'price_year' };
const LONG_AGO = isoDay(Date.now() - 200 * DAY);            // launched; the 3 free months are over

/* Anthropic's envelope around an answer; `log.ai` counts the calls. */
async function stand(env, o) {
  const S = stripeStand(o), log = { mail: [], ai: 0, mailDown: false };
  const net = async (url, init) => {
    url = String(url);
    if (url.startsWith('https://api.stripe.com/v1/')) return S.net(url, init);
    if (url === 'https://api.resend.com/emails') { if (log.mailDown) return new Response('{"name":"application_error"}', { status: 500 }); log.mail.push(JSON.parse(init.body)); return new Response('{"id":"x"}', { status: 200 }) }
    if (/api\.anthropic\.com/.test(url)) {
      log.ai++;
      return new Response(JSON.stringify({ id: 'msg_01', type: 'message', role: 'assistant', model: JSON.parse(init.body).model,
        content: [{ type: 'text', text: /PROGRAM/.test(init.body) ? JSON.stringify(PROGRAM) : 'Keep going.' }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 300, output_tokens: 50 } }), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    throw new Error('unexpected host ' + url);
  };
  const W = await boot({ gate: !(o && o.gate === false), net, env: Object.assign({ VOICE_ON: '1', RESEND_API_KEY: 're-test', AI_IMPORT_KEY: 'sk-test', AI_IMPORT_MODEL: 'claude-haiku-5-5', AI_PROVIDERS: 'claude' }, env) });
  /* the 30 testers' places (BILL.testerSeats) are taken by accounts from long before, so that everybody here has the
     ordinary plan; {seats:true} leaves them free */
  if (!(o && o.seats)) for (let i = 1; i <= 30; i++) W.DB.db.prepare('INSERT INTO users (id, email, handle, created_at) VALUES (?,?,?,?)').run('seat' + i, 'seat' + i + '@example.no', 'seat' + i, 0);
  /* the words of a said meal and a photo of gear have a yes of their own (worker/consent.js AI_ASKED): here everybody has given it */
  const user = W.user; W.user = (...x) => { const u = user(...x); W.DB.db.prepare('INSERT INTO consents (user_id,kind,granted,at,v) VALUES (?,?,1,1,?)').run(u.id, 'ai.meal', '2'); W.DB.db.prepare('INSERT INTO consents (user_id,kind,granted,at,v) VALUES (?,?,1,1,?)').run(u.id, 'ai.gear', '1'); return u };
  const hook = (raw, sig) => W.call('POST', 'billing/webhook/stripe', raw, null, { 'stripe-signature': sig == null ? S.sign(WH, raw) : sig });
  const send = (type, obj, over) => hook(S.event(type, obj, over));
  const rows = (sql, ...a) => W.DB.db.prepare(sql).all(...a);
  const cron = async () => { const ps = [], w = (await import(path.join(ROOT, 'worker/index.js'))).default; await w.scheduled({}, W.env, { waitUntil: p => ps.push(p) }); await Promise.all(ps) };
  const born = (who, at) => W.DB.db.prepare('UPDATE users SET created_at = ? WHERE id = ?').run(at, who.id);
  const me = async who => (await W.call('GET', 'billing/me', undefined, who)).data;
  /* the whole purchase: our checkout, the hosted page, Stripe's notification */
  const buy = async (who, body) => {
    const r = await W.call('POST', 'billing/checkout', Object.assign({ plan: 'month', now: true, lang: 'en' }, body), who);
    if (r.status !== 200) throw new Error('checkout ' + r.status + ' ' + JSON.stringify(r.data));
    const sid = r.data.url.split('/').pop(), sub = S.pay(sid);
    await send('checkout.session.completed', S.sessions[sid]);
    return sub;
  };
  return Object.assign(W, { S, log, hook, send, rows, cron, born, me, buy });
}

(async () => {
  const B = await import(path.join(ROOT, 'worker/billing.js'));
  /* The supplement label reader ships switched off (docs/parked/supp-ai.md) and answers so before anything else; its plan is
     checked as it will be when it is on. */
  (await import(path.join(ROOT, 'worker/supp-lookup.js'))).SUPP_AI.label = true;
  const ent = (W, who, at) => B.entitlement(W.env, who.id, at);

  /* ---------- the map from Stripe's words to ours ---------- */
  await t('every Stripe status has the word and the Pro the contract gives it', async () => {
    const now = Z('2027-02-10T12:00:00Z');
    /* [Stripe's fields, our status, Pro] — a period from 1 Feb to 1 Mar */
    const table = [
      [{ status: 'trialing', trial_end: Z('2027-03-01T00:00:00Z') / 1000 }, 'trial', true],
      [{ status: 'active' }, 'active', true],
      [{ status: 'active', cancel_at_period_end: true }, 'canceling', true],
      [{ status: 'active', cancel_at: Z('2027-03-01T00:00:00Z') / 1000 }, 'canceling', true],
      [{ status: 'past_due' }, 'grace', true],
      [{ status: 'unpaid' }, 'on_hold', false],
      [{ status: 'paused' }, 'paused', false],
      [{ status: 'incomplete' }, 'incomplete', false],
      [{ status: 'incomplete_expired' }, 'expired', false],
      [{ status: 'canceled', ended_at: Z('2027-02-05T00:00:00Z') / 1000 }, 'expired', false],
      [{ status: 'a_word_added_later' }, 'expired', false],
    ];
    for (const [f, status, pro] of table) {
      const W = await stand(Object.assign({ PRO_LAUNCH: '2026-01-01' }, LIVE)), a = W.user('anna');
      const sub = Object.assign(W.S.sub({ start: Z('2027-02-01T00:00:00Z'), end: Z('2027-03-01T00:00:00Z'), metadata: { oh_user: a.id } }), f);
      is((await W.send('customer.subscription.updated', sub)).status, 200);
      const e = await ent(W, a, now);
      is([e.status, e.pro, e.source, e.features.ai], [status, pro, pro ? 'paid' : null, pro], JSON.stringify(f));
    }
  });
  await t('a failed renewal keeps Pro for 14 days from the renewal, then it is on hold', async () => {
    const W = await stand(Object.assign({ PRO_LAUNCH: '2026-01-01' }, LIVE)), a = W.user('anna');
    const s = W.S.sub({ status: 'past_due', start: Z('2027-01-01T00:00:00Z'), pstart: Z('2027-02-01T00:00:00Z'), end: Z('2027-03-01T00:00:00Z'), metadata: { oh_user: a.id } });
    await W.send('invoice.payment_failed', W.S.invoices[s.latest_invoice]);
    is([(await ent(W, a, Z('2027-02-14T23:59:59Z'))).status, (await ent(W, a, Z('2027-02-14T23:59:59Z'))).pro], ['grace', true]);
    is([(await ent(W, a, Z('2027-02-15T00:00:00Z'))).status, (await ent(W, a, Z('2027-02-15T00:00:00Z'))).pro], ['on_hold', false]);
  });

  /* ---------- free periods ---------- */
  await t('accounts from before the launch have Pro for 3 calendar months from it, to the second', async () => {
    const W = await stand({ PRO_LAUNCH: '2027-01-15' }), a = W.user('anna'); W.born(a, Z('2027-01-14T23:59:59Z'));
    const e = await ent(W, a, Z('2027-04-14T23:59:59Z'));
    is([e.pro, e.source, e.status, e.until], [true, 'early', 'early', Z('2027-04-15T00:00:00Z')]);
    const x = await ent(W, a, Z('2027-04-15T00:00:00Z'));
    is([x.pro, x.source, x.status, x.features], [false, null, 'expired', { tier: null, maxOnly: ['workouts', 'year', 'start', 'startWeeks'], ai: false, api: false, coach: false, coachSeats: 0, cycling: true, open: AIS(false), mesocycles: 1, programmes: 5, workouts: 5, exercises: 5, gyms: 2, recipes: 5, statsMonths: 3, startWeeks: 4, integrations: 2 }]);
    is(B.addMonths(Z('2026-11-30T00:00:00Z'), 3), Z('2027-02-28T00:00:00Z'), 'a launch on the 30th of November');
  });
  await t('accounts made at the launch or later have 14 days from their creation, to the second', async () => {
    const W = await stand({ PRO_LAUNCH: '2027-01-15' }), a = W.user('anna'); W.born(a, Z('2027-01-15T00:00:00Z'));
    const e = await ent(W, a, Z('2027-01-28T23:59:59Z'));
    is([e.pro, e.source, e.until], [true, 'trial', Z('2027-01-29T00:00:00Z')]);
    is((await ent(W, a, Z('2027-01-29T00:00:00Z'))).pro, false);
  });
  /* ---------- the testers: the first 30 accounts, 12 months (Ivan, 23 Dec) ----------
     By hand: the launch is 24 Dec 2026, so 12 months end on 24 Dec 2027, 3 months on 24 Mar 2027; 14 days from 10 Jan 2027
     are 24 Jan 2027; 12 months from 10 Jan 2027 are 10 Jan 2028; 29 Feb 2028 and a year is 28 Feb 2029. */
  const seats = async (n, made) => { const W = await stand(Object.assign({ PRO_LAUNCH: '2026-12-24' }, LIVE), { seats: true });
    for (let i = 1; i <= n; i++) W.DB.db.prepare('INSERT INTO users (id, email, handle, created_at) VALUES (?,?,?,?)').run('s' + String(i).padStart(2, '0'), i + '@example.no', 's' + i, made == null ? i * DAY : made);
    return Object.assign(W, { at: async (id, day) => { const e = await B.entitlement(W.env, id, Z(day)); return [e.source, e.until == null ? null : isoDay(e.until), e.seat] },
      add: (id, made) => W.DB.db.prepare('INSERT INTO users (id, email, handle, created_at) VALUES (?,?,?,?)').run(id, id + '@example.no', id, Z(made)) }); };
  const seat = n => ({ n, of: 30 });
  await t('the first 30 accounts have a year from the launch, the 31st made before it 3 months', async () => {
    const W = await seats(31); is([B.BILL.testerSeats, B.BILL.testerMonths], [30, 12]);
    is([await W.at('s01', '2027-01-01'), await W.at('s30', '2027-01-01'), await W.at('s31', '2027-01-01')],
      [['tester', '2027-12-24', seat(1)], ['tester', '2027-12-24', seat(30)], ['early', '2027-03-24', null]]);
    const last = await B.entitlement(W.env, 's30', Z('2027-12-23T23:59:59Z')), over = await B.entitlement(W.env, 's30', Z('2027-12-24T00:00:00Z'));
    is([last.pro, over.pro, over.source, over.status, over.features.programmes], [true, false, null, 'expired', 5]);
  });
  await t('a place taken after the launch counts its year from the sign-up; with the places gone, 14 days', async () => {
    const W = await seats(11); W.add('late12', '2027-01-10T00:00:00Z');
    is(await W.at('late12', '2027-01-11'), ['tester', '2028-01-10', seat(12)]);
    W.add('leap', '2028-02-29T00:00:00Z'); is(await W.at('leap', '2028-03-01'), ['tester', '2029-02-28', seat(13)]);
    const X = await seats(30); X.add('late31', '2027-01-10T00:00:00Z'); is(await X.at('late31', '2027-01-11'), ['trial', '2027-01-24', null]);
  });
  await t('an account deleted moves the next one up and shortens nobody\'s time', async () => {
    const W = await seats(31), all = async () => { const o = {}; for (const r of W.rows('SELECT id FROM users')) o[r.id] = (await B.entitlement(W.env, r.id, Z('2027-01-01'))).until; return o };
    const was = await all(); W.DB.db.prepare("DELETE FROM users WHERE id = 's05'").run(); const now = await all();
    is(await W.at('s31', '2027-01-01'), ['tester', '2027-12-24', seat(30)]); is(Object.keys(now).length, 30); ok(Object.keys(now).every(k => now[k] >= was[k]), 'someone lost time');
  });
  await t('accounts made at the same moment take their places by id: 30 of 31, each once', async () => {
    const W = await seats(31, DAY), got = []; for (const r of W.rows('SELECT id FROM users ORDER BY id')) got.push(((await W.at(r.id, '2027-01-01'))[2] || { n: null }).n);
    is(got, [...Array.from({ length: 30 }, (_, i) => i + 1), null]);
  });
  await t('the owner, the oldest account, takes no place and has Pro for good; a backup account of the owner neither', async () => {
    const W = await seats(32); W.env.OWNER_USER_ID = 's01, s02';
    is([await W.at('s01', '2030-01-01'), await W.at('s02', '2030-01-01')], [['grant', null, null], ['grant', null, null]]);
    is([await W.at('s03', '2027-01-01'), await W.at('s32', '2027-01-01')], [['tester', '2027-12-24', seat(1)], ['tester', '2027-12-24', seat(30)]]);
  });
  await t('the owner always has Pro and AI: free months over, limits on, shop open or not; the next account has neither', async () => {
    const all = { PRO_LAUNCH: LONG_AGO, PRO_SPLIT: '1', PRO_LATER: '' };
    for (const env of [all, Object.assign({}, all, LIVE), Object.assign({}, all, { PRO_LAUNCH: '' })]) {
      const W = await stand(env), o = W.owner('boss'), a = W.user('anna'), off = !env.PRO_LAUNCH;
      is([(await W.me(o)).pro, (await W.me(a)).pro], [true, off], 'Pro: ');
      for (const kind of ['explain', 'draft', 'bodyfat_photo', 'a kind nobody listed yet'])
        is([await B.planRefuses(W.env, o, kind), await B.planRefuses(W.env, a, kind)], [false, !off], kind + ' refused: ');
      is([await B.integrationsFull(W.env, o.id, 99), await B.integrationsFull(W.env, a.id, 99)], [false, !off], 'no room for one more service: ');
      /* nobody is the owner by asking to be: only the secret names one */
      is(await B.planRefuses(W.env, { id: a.id, role: 'owner', owner: true }, 'explain'), !off, 'by its own word: ');
    }
  });
  await t('billing/me carries the person\'s own place, before the launch too, and nothing about anybody else\'s', async () => {
    const W = await stand(Object.assign({ PRO_LAUNCH: '2099-01-01' }, LIVE), { seats: true }), a = W.user('anna'), b = W.user('ben');
    is([(await W.me(a)).seat, (await W.me(b)).seat], [seat(1), seat(2)]);
    const X = await stand(Object.assign({ PRO_LAUNCH: LONG_AGO }, LIVE)), c = X.user('cleo'); is((await X.me(c)).seat, null);
  });
  await t('Pro the owner gives by hand in Admin takes no place and gives none', async () => {
    const W = await seats(31), o = W.owner('ivan'); W.born(o, Z('2026-12-01T00:00:00Z')); W.DB.db.prepare('UPDATE sessions SET created_at = ? WHERE user_id = ?').run(Date.now(), o.id);
    const r = await W.call('POST', 'admin/pro/grant', { user_id: 's31', until: null, reason: 'tests the app' }, o); is(r.status, 200, JSON.stringify(r.data));
    is([await W.at('s31', '2027-01-01'), await W.at('s30', '2027-01-01')], [['grant', null, null], ['tester', '2027-12-24', seat(30)]]);
  });
  await t('a subscription that goes on charging is named although the free year is longer, so it can be cancelled; then the year is there', async () => {
    const W = await stand(Object.assign({ PRO_LAUNCH: isoDay(Date.now() - 10 * DAY) }, LIVE), { seats: true }), a = W.user('anna');
    is((await W.me(a)).source, 'tester'); await W.buy(a);
    let m = await W.me(a); is([m.source, m.renews, m.seat], ['paid', true, seat(1)]);
    const w = await W.call('POST', 'billing/withdraw', { lang: 'en' }, a); await W.call('POST', 'billing/withdraw', { confirm: w.data.confirm, lang: 'en' }, a);
    m = await W.me(a); is([m.pro, m.source, m.renews], [true, 'tester', false]);
  });
  await t('not launched (empty, nonsense or a date ahead): everybody has everything', async () => {
    for (const v of ['', 'soon', '2027-13-45', '2099-01-01']) {
      const W = await stand(Object.assign({}, LIVE, { PRO_LAUNCH: v })), a = W.user('anna'), m = await W.me(a);
      is([m.launched, m.pro, m.enforced, m.canBuy, m.source], [false, true, false, false, null], v);
      is(m.features, { tier: 'max', maxOnly: ['workouts', 'year', 'start', 'startWeeks'], ai: true, api: true, coach: true, coachSeats: 1, cycling: true, open: AIS(true), mesocycles: null, programmes: null, workouts: null, exercises: null, gyms: null, recipes: null, statsMonths: null, startWeeks: null, integrations: null }, 'nothing is limited before the launch, ' + v);
      is((await W.call('POST', 'billing/checkout', { plan: 'month', now: true }, a)).data.error, 'billing.off', v);
    }
  });
  await t('the best row wins: the latest end, and "for good" over any date', async () => {
    const W = await stand({ PRO_LAUNCH: '2027-01-15' }), a = W.user('anna'), at = Z('2027-02-01T00:00:00Z');
    const put = (src, id, end) => W.DB.db.prepare("INSERT INTO billing_subs (id,user_id,source,ext_id,status,started_at,period_end,updated_at) VALUES (?,?,?,?,'active',1,?,1)").run(id, a.id, src, id, end);
    await ent(W, a, at);
    put('friend', 'f1', Z('2027-03-01T00:00:00Z'));
    is((await ent(W, a, at)).source, 'early', 'early lasts to 15 April, the friend month to 1 March');
    put('friend', 'f2', Z('2027-05-01T00:00:00Z'));
    is([(await ent(W, a, at)).source, (await ent(W, a, at)).until], ['friend', Z('2027-05-01T00:00:00Z')]);
    put('grant', 'g1', null);
    is([(await ent(W, a, at)).source, (await ent(W, a, at)).until], ['grant', null]);
  });

  /* ---------- the webhook ---------- */
  await t('a notification with one byte changed, an old one, or another secret is 400 and leaves no row', async () => {
    const W = await stand(Object.assign({ PRO_LAUNCH: LONG_AGO }, LIVE)), a = W.user('anna');
    const s = W.S.sub({ metadata: { oh_user: a.id } }), raw = W.S.event('customer.subscription.created', s), sig = W.S.sign(WH, raw);
    const now = Math.floor(Date.now() / 1000);
    is((await W.hook(raw.replace('"active"', '"activf"'), sig)).status, 400, 'one byte');
    is((await W.hook(raw, W.S.sign(WH, raw, now - 301 - 5))).status, 400, 'older than five minutes');
    is((await W.hook(raw, W.S.sign(WH, raw, now + 400))).status, 400, 'from the future');
    is((await W.hook(raw, W.S.sign('whsec_other', raw))).status, 400, 'another secret');
    is((await W.hook(raw, '')).status, 400, 'no signature');
    is((await W.hook(raw, 'secret=x,destination=y')).status, 400, 'no v1');
    is([W.rows('SELECT * FROM billing_subs').length, W.rows('SELECT * FROM billing_events').length, W.S.calls.length], [0, 0, 0]);
    /* while a secret is being rolled there are two v1: either may match */
    is((await W.hook(raw, 't=' + sig.match(/t=(\d+)/)[1] + ',v1=' + 'cd'.repeat(32) + ',' + sig.split(',')[1])).status, 200, 'two v1');
    is(W.rows('SELECT status FROM billing_subs').map(r => r.status), ['active']);
  });
  await t('the same notification twice gives one row, one letter and one read of Stripe', async () => {
    const W = await stand(Object.assign({ PRO_LAUNCH: LONG_AGO }, LIVE)), a = W.user('anna');
    const raw = W.S.event('customer.subscription.created', W.S.sub({ metadata: { oh_user: a.id } }));
    await W.hook(raw); const n = W.S.calls.length;
    is((await W.hook(raw)).status, 200);
    is([W.rows('SELECT * FROM billing_subs').length, W.rows('SELECT * FROM billing_events').length, W.log.mail.length, W.S.calls.length], [1, 1, 1, n]);
  });
  await t('paid, then the news of the earlier failure arrives late: still active', async () => {
    const W = await stand(Object.assign({ PRO_LAUNCH: LONG_AGO }, LIVE)), a = W.user('anna');
    const s = W.S.sub({ metadata: { oh_user: a.id } });
    const failed = W.S.event('customer.subscription.updated', Object.assign({}, s, { status: 'past_due' }));
    await W.send('invoice.paid', W.S.invoices[s.latest_invoice]);
    is((await W.hook(failed)).status, 200);
    is([(await W.me(a)).status, (await W.me(a)).pro], ['active', true]);
  });
  await t('of two reads of Stripe the later one stands, whichever is written last', async () => {
    const W = await stand(Object.assign({ PRO_LAUNCH: LONG_AGO }, LIVE)), a = W.user('anna');
    const s = W.S.sub({ metadata: { oh_user: a.id } });
    await W.send('customer.subscription.created', s);
    W.DB.db.prepare('UPDATE billing_subs SET read_at = ?').run(Date.now() + 60e3);      // written by a later read
    s.status = 'past_due';
    await W.send('customer.subscription.updated', s);
    is(W.rows('SELECT status FROM billing_subs')[0].status, 'active');
  });
  await t('Stripe not reachable: 503 and nothing noted, so it sends again; then it works', async () => {
    const W = await stand(Object.assign({ PRO_LAUNCH: LONG_AGO }, LIVE)), a = W.user('anna');
    const raw = W.S.event('customer.subscription.created', W.S.sub({ metadata: { oh_user: a.id } }));
    W.S.down = true;
    is((await W.hook(raw)).status, 503); is(W.rows('SELECT * FROM billing_events').length, 0);
    W.S.down = false;
    is((await W.hook(raw)).status, 200); is((await W.me(a)).source, 'paid');
  });
  await t('a subscription no account fits gives nobody Pro and tells the owner', async () => {
    const W = await stand(Object.assign({ PRO_LAUNCH: LONG_AGO }, LIVE)), a = W.user('anna'), b = W.user('ben');
    const s = W.S.sub({ metadata: { oh_user: 'nobody' } });
    await W.send('customer.subscription.created', s);
    is(W.rows('SELECT user_id FROM billing_subs'), [{ user_id: null }]);
    ok(W.log.mail.some(m => /subscription without an account/.test(m.subject)), 'the owner was not told');
    /* the customer is Anna's, the subscription says Ben: neither gets it */
    await W.send('customer.subscription.created', W.S.sub({ metadata: { oh_user: a.id }, customer: 'cus_anna' }));
    await W.send('customer.subscription.created', W.S.sub({ metadata: { oh_user: b.id }, customer: 'cus_anna' }));
    is((await W.me(b)).pro, false);
  });
  await t('a sandbox notification does nothing on a live key', async () => {
    const W = await stand(Object.assign({ PRO_LAUNCH: LONG_AGO }, LIVE)), a = W.user('anna');
    is((await W.send('customer.subscription.created', W.S.sub({ metadata: { oh_user: a.id } }), { livemode: false })).status, 200);
    is([W.S.calls.length, W.rows('SELECT * FROM billing_subs').length], [0, 0]);
  });
  await t('a refund made in the Stripe Dashboard, then the end of the subscription: refunded', async () => {
    const W = await stand(Object.assign({ PRO_LAUNCH: LONG_AGO }, LIVE)), a = W.user('anna'), s = await W.buy(a);
    await W.send('charge.refunded', { id: 'ch_1', object: 'charge', refunded: true, amount_refunded: 8900, payment_intent: W.S.pi(s) });
    is((await W.me(a)).pro, true, 'money back alone is a gift, not an end');
    Object.assign(s, { status: 'canceled', ended_at: Math.floor(Date.now() / 1000) });
    await W.send('customer.subscription.deleted', s);
    is([(await W.me(a)).status, (await W.me(a)).pro], ['refunded', false]);
  });

  /* ---------- buying ---------- */
  await t('buying: the page Stripe is asked for, Pro after the notification, and the letter', async () => {
    const W = await stand(Object.assign({ PRO_LAUNCH: LONG_AGO }, LIVE)), a = W.user('anna');
    is((await W.me(a)).canBuy, true);
    const s = await W.buy(a, { lang: 'no' });
    const q = Object.fromEntries(W.S.calls.find(c => c.path === 'checkout/sessions').q);
    is([q.mode, q['managed_payments[enabled]'], q['line_items[0][price]'], q['line_items[0][quantity]'], q.locale, q.customer_email, q['consent_collection[terms_of_service]']],
      ['subscription', 'true', 'price_month', '1', 'nb', 'anna@example.no', 'required']);
    ok(/betalingsplikt: 129 kr per måned inkl\. mva\./.test(q['custom_text[terms_of_service_acceptance][message]']), 'the price is not beside the checkbox');
    /* only an opaque id, the address, the language, the terms and the time leave us */
    is(Object.keys(q).filter(k => /metadata/.test(k)).map(k => k.match(/\[(\w+)\]$/)[1]).sort(), ['asked_at', 'asked_at', 'lang', 'lang', 'oh_user', 'oh_user', 'terms', 'terms']);
    const m = await W.me(a);
    is([m.pro, m.source, m.status, m.plan, m.renews, m.canBuy, m.manage, m.enforced], [true, 'paid', 'active', 'month', true, false, 'stripe', true]);
    is(m.prices, { month: 12900, year: null, currency: 'NOK', max: { month: 19900, year: null }, famPro: { half: 199000, year: 249000 }, famMax: { half: 299000, year: 379000 } });
    const l = W.log.mail[0];
    is([l.to, l.subject, l.reply_to], [['anna@example.no'], 'Bekreftelse på OVERHUMAN Pro', 'hello@overhuman.app']);
    ok(/89 kr per måned/.test(l.html) && /Angrerett/.test(l.html) && /931 868 535/.test(l.html) && /lang="no"/.test(l.html), 'the letter lacks the agreement');
    ok(!/tlf\./.test(l.html), 'an empty phone shows');
    is(W.rows('SELECT terms, lang FROM billing_subs'), [{ terms: B.BILL.terms, lang: 'no' }]);
    is((await W.call('POST', 'billing/checkout', { plan: 'month', now: true }, a)).data.error, 'billing.already');
  });
  await t('the terms version kept with an order is the date on terms.html (change BILL.terms with the page)', () => {
    const page = fs.readFileSync(path.join(ROOT, 'public/terms.html'), 'utf8').match(/updated (\d{1,2} \w+ \d{4})/)[1];
    is(B.BILL.terms, isoDay(Date.parse(page + ' UTC')));
  });
  await t('Pro is 129 kr a month (990 a year), Max 199, the family 1 190 / 1 990 and 1 790 / 2 990, all written in one place: no text, screen or page holds a copy', () => {
    is(B.BILL.prices, { month: 12900, year: 99000, currency: 'NOK', max: { month: 19900, year: 149000 }, famPro: { half: 199000, year: 249000 }, famMax: { half: 299000, year: 379000 } });
    const files = ['worker/billing-mail.js', 'public/js/ui/screen-pro.js', 'public/js/core/pro.js', 'public/terms.html', 'public/privacy.html', 'public/uk/terms.html', 'public/uk/privacy.html', 'public/no/terms.html', 'public/no/privacy.html',
      ...fs.readdirSync(path.join(ROOT, 'public/js/data/strings')).map(f => 'public/js/data/strings/' + f)];
    const held = files.filter(f => /(^|[^\d.,])(129|249|990)([.,]\d\d)?(\s|&nbsp;|\\u00a0)*(kr|кр|NOK)\b/i.test(fs.readFileSync(path.join(ROOT, f), 'utf8')) || /(^|[^\d.,])(129|249|990)(\s|\\u00a0)*кр/.test(fs.readFileSync(path.join(ROOT, f), 'utf8')));
    is(held, []);
  });
  await t('the yearly plan is off until its own switch is on', async () => {
    const W = await stand(Object.assign({ PRO_LAUNCH: LONG_AGO }, LIVE)), a = W.user('anna');
    is((await W.call('POST', 'billing/checkout', { plan: 'year', now: true }, a)).data.error, 'billing.plan');
    W.env.PRO_YEARLY = '1';
    is((await W.me(a)).prices.year, 99000);
    await W.buy(a, { plan: 'year' });
    is((await W.me(a)).plan, 'year');
  });
  await t('no purchase under 18, without a known age, or without the request to start now', async () => {
    const W = await stand(Object.assign({ PRO_LAUNCH: LONG_AGO }, LIVE), { gate: false });      // under the 18+ door (test/adults-only.test.js)
    const y = new Date().getUTCFullYear();
    for (const [n, o] of [['kid', { born: y - 17 }], ['who', { age: false }], ['yes', { bday: isoDay(Date.now() - 17.9 * 365.25 * DAY) }]]) {
      const u = W.user(n, n, o);
      is((await W.me(u)).canBuy, false, n);
      const r = await W.call('POST', 'billing/checkout', { plan: 'month', now: true }, u);
      is([r.status, r.data.error], [403, 'billing.age'], n);
    }
    const a = W.user('anna');
    for (const now of [undefined, false, 'true', 1]) is((await W.call('POST', 'billing/checkout', { plan: 'month', now }, a)).data.error, 'billing.now');
    is((await W.call('POST', 'billing/checkout', { plan: 'week', now: true }, a)).data.error, 'billing.plan');
    is(W.S.calls.length, 0, 'Stripe was asked');
  });
  await t('two taps give one page; a second plan closes the first page, so nobody pays twice', async () => {
    const W = await stand(Object.assign({ PRO_LAUNCH: LONG_AGO, PRO_YEARLY: '1' }, LIVE)), a = W.user('anna');
    const go = plan => W.call('POST', 'billing/checkout', { plan, now: true }, a);
    /* At once means at once: both ask Stripe before either is answered, in one minute of the clock. Left to the
       machine, a busy one let the first tap finish before the second began, and that is the next line's case (24 Dec). */
    const real = Date.now, at = real(); W.S.together(2); Date.now = () => at;
    let x, y; try { [x, y] = await Promise.all([go('month'), go('month')]); } finally { Date.now = real; }
    is(x.data.url, y.data.url, 'two pages');
    await go('year');
    is(Object.values(W.S.sessions).map(s => s.status), ['expired', 'open']);
    /* paid, the notification lost: the next tap finds it instead of selling again */
    W.S.pay(Object.keys(W.S.sessions)[1]);
    is((await go('month')).data.error, 'billing.already');
    is((await W.me(a)).source, 'paid');
  });
  await t('missing any secret or the price: a plain "not available", nothing granted, nobody refused', async () => {
    for (const k of ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET', 'STRIPE_PRICE_MONTH']) {
      const W = await stand(Object.assign({ PRO_LAUNCH: LONG_AGO }, LIVE, { [k]: '' })), a = W.user('anna'), m = await W.me(a);
      is([m.launched, m.canBuy, m.enforced], [true, false, false], k);
      const r = await W.call('POST', 'billing/checkout', { plan: 'month', now: true }, a);
      is([r.status, r.data], [503, { error: 'billing.off' }], k);
    }
    const W = await stand({ PRO_LAUNCH: LONG_AGO, STRIPE_WEBHOOK_SECRET: '' }), a = W.user('anna');
    is((await W.hook(W.S.event('customer.subscription.created', W.S.sub({ metadata: { oh_user: a.id } })), W.S.sign('x', 'y'))).status, 503);
    for (const p of ['portal', 'cancel', 'withdraw']) is((await W.call('POST', 'billing/' + p, {}, a)).data.error, 'billing.off', p);
    is(W.rows('SELECT * FROM billing_subs').length, 0);
  });
  await t('with a test key only the owner can buy, and a test card gives nobody else Pro', async () => {
    const T = Object.assign({ PRO_LAUNCH: LONG_AGO }, LIVE, { STRIPE_SECRET_KEY: 'rk_test_madeup' });
    const W = await stand(T, { live: false }), a = W.user('anna'), o = W.owner('ivan');
    is([(await W.me(a)).canBuy, (await W.me(a)).enforced, (await W.me(o)).canBuy], [false, false, true]);
    is((await W.call('POST', 'billing/checkout', { plan: 'month', now: true }, a)).data.error, 'billing.off');
    await W.buy(o); is((await W.me(o)).source, 'paid');
    await W.send('customer.subscription.created', W.S.sub({ metadata: { oh_user: a.id } }));
    is((await W.me(a)).pro, false);
  });
  await t('what Stripe says about an error never reaches the person', async () => {
    const W = await stand(Object.assign({ PRO_LAUNCH: LONG_AGO }, LIVE)), a = W.user('anna');
    W.S.answer = () => [402, { error: { code: 'card_declined', message: 'made-up words that must never be shown', type: 'card_error' } }];
    const r = await W.call('POST', 'billing/checkout', { plan: 'month', now: true }, a);
    is([r.status, r.data], [503, { error: 'billing.retry' }]);
  });
  await t('signed out, every route is 401', async () => {
    const W = await stand(LIVE);
    is((await W.call('GET', 'billing/me')).status, 401);
    for (const p of ['checkout', 'portal', 'cancel', 'withdraw']) is((await W.call('POST', 'billing/' + p, {})).status, 401, p);
  });

  /* ---------- cancelling and withdrawing ---------- */
  await t('cancelling keeps Pro to the end of the period, sends one letter, and the portal opens', async () => {
    const W = await stand(Object.assign({ PRO_LAUNCH: LONG_AGO }, LIVE)), a = W.user('anna'), s = await W.buy(a);
    const r = await W.call('POST', 'billing/cancel', {}, a);
    is([r.data.ok, r.data.status, r.data.pro, r.data.renews, r.data.until], [true, 'canceling', true, false, s.items.data[0].current_period_end * 1000]);
    await W.call('POST', 'billing/cancel', {}, a); await W.send('customer.subscription.updated', s);
    is(W.log.mail.map(m => m.subject), ['Your OVERHUMAN Pro confirmation', 'Your OVERHUMAN Pro is cancelled']);
    is((await W.call('POST', 'billing/portal', {}, a)).data.url, 'https://billing.stripe.com/p/session/test_1');
    is((await W.call('POST', 'billing/portal', {}, W.user('ben'))).data.error, 'billing.none');
    is(W.S.refunds.length, 0);
  });
  await t('the last day to withdraw: 14 days, the day of the order not counted, a day off moves it', () => {
    const w = B.withdrawEnd, iso = x => new Date(x).toISOString();
    is(iso(w(Z('2027-01-04T12:00:00Z'))), '2027-01-18T23:00:00.000Z', 'Monday 4 Jan → through Monday 18 Jan');
    is(iso(w(Z('2027-01-02T12:00:00Z'))), '2027-01-18T23:00:00.000Z', 'Saturday 2 Jan → Saturday 16 → Monday 18');
    is(iso(w(Z('2027-01-04T23:30:00Z'))), '2027-01-19T23:00:00.000Z', 'already Tuesday in Oslo');
    is(iso(w(Z('2027-03-12T12:00:00Z'))), '2027-03-30T22:00:00.000Z', 'Good Friday 26 March → Tuesday 30, summer time');
    is(iso(w(Z('2027-05-03T12:00:00Z'))), '2027-05-18T22:00:00.000Z', '17 May → Tuesday 18');
  });
  await t('withdrawing: the first step changes nothing, the second ends it, returns everything and sends a dated receipt', async () => {
    const W = await stand(Object.assign({ PRO_LAUNCH: LONG_AGO }, LIVE)), a = W.user('anna', 'Anna'), s = await W.buy(a);
    ok((await W.me(a)).withdrawUntil > Date.now(), 'the button has no date');
    const one = (await W.call('POST', 'billing/withdraw', { lang: 'en' }, a)).data;
    is([one.name, one.contract, one.to, one.amount, one.currency], ['Anna', 'OVERHUMAN Pro', 'anna@example.no', 8900, 'NOK']);
    is([s.status, W.S.refunds.length, (await W.me(a)).pro], ['active', 0, true], 'the first step did something');
    is((await W.call('POST', 'billing/withdraw', { confirm: 'another' }, a)).data.error, 'billing.none');
    is((await W.call('POST', 'billing/withdraw', { confirm: one.confirm }, W.user('ben'))).data.error, 'billing.none', 'somebody else');
    const two = (await W.call('POST', 'billing/withdraw', { confirm: one.confirm, lang: 'en' }, a)).data;
    is([two.ok, two.refund, two.pro, two.status, two.withdrawUntil], [true, 'done', false, 'refunded', null]);
    is([s.status, W.S.refunds.map(r => [r.payment_intent, r.amount])], ['canceled', [[W.S.pi(s), 8900]]]);
    const l = W.log.mail[1], d = new Date(two.at);
    const clock = d.toLocaleTimeString('en-GB', { timeZone: 'Europe/Oslo', hour: '2-digit', minute: '2-digit' }), day = d.toLocaleDateString('en-GB', { timeZone: 'Europe/Oslo', day: 'numeric', month: 'long', year: 'numeric' });
    ok(l.subject === 'We have received your withdrawal' && l.html.includes(day + ' at ' + clock) && l.html.includes('89 kr'), 'the receipt: ' + l.subject);
    /* asked again: the same answer, no second refund, no second letter */
    is((await W.call('POST', 'billing/withdraw', { confirm: one.confirm }, a)).data.refund, 'done');
    is([W.S.refunds.length, W.log.mail.length], [1, 2]);
    is((await W.me(a)).canBuy, true, 'changing one\'s mind again');
  });
  await t('withdrawing on the last day works, the moment after it does not', async () => {
    const W = await stand(Object.assign({ PRO_LAUNCH: LONG_AGO }, LIVE)), a = W.user('anna'), s = await W.buy(a);
    /* the oldest order whose last day is not over yet, and one minute older than that */
    let at = Date.now(); while (B.withdrawEnd(at - 60e3) > Date.now()) at -= 60e3;
    W.DB.db.prepare('UPDATE billing_subs SET started_at = ?').run(at - 60e3);
    is([(await W.me(a)).withdrawUntil, (await W.call('POST', 'billing/withdraw', {}, a)).data.error], [null, 'billing.late']);
    W.DB.db.prepare('UPDATE billing_subs SET started_at = ?').run(at + 60e3);
    const one = (await W.call('POST', 'billing/withdraw', {}, a)).data;
    is((await W.call('POST', 'billing/withdraw', { confirm: one.confirm }, a)).data.refund, 'done');
    is(s.status, 'canceled');
  });
  await t('Stripe silent during a withdrawal: it counts at once, and the cron returns the money', async () => {
    const W = await stand(Object.assign({ PRO_LAUNCH: LONG_AGO }, LIVE)), a = W.user('anna'), s = await W.buy(a);
    const one = (await W.call('POST', 'billing/withdraw', {}, a)).data;
    W.S.down = true; W.log.mailDown = true;
    const two = await W.call('POST', 'billing/withdraw', { confirm: one.confirm }, a);
    is([two.status, two.data.refund, two.data.pro], [200, 'pending', false]);
    W.S.down = false; W.log.mailDown = false;
    await W.cron(); await W.cron();
    is([s.status, W.S.refunds.length, W.log.mail.filter(m => /withdrawal/.test(m.subject)).length], ['canceled', 1, 1]);
  });

  /* ---------- the calendar ---------- */
  const age = (W, months, extra) => { const x = new Date(); x.setUTCMonth(x.getUTCMonth() - months); return x.getTime() + (extra || 0) };
  await t('twice a year a letter says it is still running and how to cancel, once each time', async () => {
    const W = await stand(Object.assign({ PRO_LAUNCH: LONG_AGO }, LIVE)), a = W.user('anna');
    const dep = { ageOf: async () => ({ cls: 'adult' }), ownerAlert: async () => false, mail: async (e, to, l) => { W.log.mail.push(l); return true } };
    const start = Z('2027-01-10T00:00:00Z');
    const s = W.S.sub({ start, end: Z('2028-07-10T00:00:00Z'), metadata: { oh_user: a.id, lang: 'en' } });
    await W.send('customer.subscription.created', s);
    const at = async d => { W.log.mail.length = 0; await B.billingCron(W.env, dep, Z(d)); return W.log.mail.map(m => m.subject).filter(x => /still running/.test(x)).length };
    /* 6 months is 10 July 2027; the letter goes 14 days before: 26 June */
    is([await at('2027-06-25T23:59:00Z'), await at('2027-06-26T00:00:00Z'), await at('2027-06-27T00:00:00Z')], [0, 1, 0]);
    /* 12 months is 10 January 2028: 27 December 2027 */
    is([await at('2027-12-26T23:59:00Z'), await at('2027-12-27T00:00:00Z')], [0, 1]);
    s.cancel_at_period_end = true;
    is(await at('2028-06-28T00:00:00Z'), 0, 'a cancelled one is not "still running"');
  });
  await t('a yearly renewal is announced 15 days before, and a first payment 7 days before, once', async () => {
    const W = await stand(Object.assign({ PRO_LAUNCH: LONG_AGO, PRO_YEARLY: '1' }, LIVE)), a = W.user('anna'), b = W.user('ben');
    const got = []; const dep = { ageOf: async () => ({ cls: 'adult' }), ownerAlert: async () => false, mail: async (e, to, l) => { got.push(to.split('@')[0] + ': ' + l.subject); return true } };
    await B.billingTables(W.env);
    W.S.sub({ id: 'sub_a', plan: 'year', start: Z('2027-01-10T00:00:00Z'), end: Z('2028-01-10T00:00:00Z'), metadata: { oh_user: a.id } });
    W.S.sub({ id: 'sub_b', status: 'trialing', trial: Z('2027-12-31T00:00:00Z'), start: Z('2027-12-01T00:00:00Z'), end: Z('2027-12-31T00:00:00Z'), metadata: { oh_user: b.id } });
    await W.send('customer.subscription.created', W.S.subs.sub_a); await W.send('customer.subscription.created', W.S.subs.sub_b);
    const at = async d => { got.length = 0; await B.billingCron(W.env, dep, Z(d)); return got.filter(x => !/still running/.test(x)) };
    is(await at('2027-12-25T23:59:00Z'), ['ben: OVERHUMAN Pro: your first payment is on 31 December 2027']);
    is(await at('2027-12-26T00:00:00Z'), ['anna: OVERHUMAN Pro renews on 10 January 2028']);
    is(await at('2027-12-28T00:00:00Z'), []);
  });

  /* ---------- the AI gate ---------- */
  const JPG = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(__dirname, 'fixtures', 'avatar-256.jpg')).toString('base64');
  const week = isoDay(Date.now() - ((new Date().getUTCDay() + 6) % 7) * DAY);
  const AI = [
    ['ai/explain', { brief: { code: 'x1', title: 'Volume', line: 'Within range' }, lang: 'en' }],
    ['ai/swap', { from: 's_leg_press', lang: 'en', cands: [{ id: 's_hack_squat', why: ['same'] }, { id: 's_squat', why: ['part'] }] }],
    ['ai/meal', { text: 'khinkali', items: ['khinkali'], lang: 'en' }],
    ['ai/supp-label', { image: JPG }],
    ['ai/weekly', { week, lang: 'en', facts: { week, sessions: { done: 3, plan: 4 }, weight: null, food: null, volume: [], lifts: [], recovery: null, photos: null, decisions: [] } }],
    ['ai/draft', { lang: 'en', goal: null, days: 4, min: 60, level: null, prio: [], pool: { chest: { ex: ['bench'], mev: 6, mrv: 20, mav: 14, opt: false } } }],
    ['ai/bodyfat-photo', { consent: true, sex: 'm', born: 1990, height: 181, pose: 'front', now: JPG.split(',')[1] }],
    ['food/label', { image: JPG, step: 1 }],
    ['ai/gear', { image: JPG, of: 'bike' }],
  ];
  { const src = fs.readFileSync(path.join(ROOT, 'worker/ai-coach.js'), 'utf8'), d = AI.find(x => x[0] === 'ai/draft')[1];
    d.goal = src.match(/DRAFT_GOALS = \['(\w+)'/)[1]; d.level = src.match(/DRAFT_LEVELS = \['(\w+)'/)[1]; }
  await t('enforced and without Pro, every AI feature answers "plan", asks no model and writes no ledger row', async () => {
    const W = await stand(Object.assign({ PRO_LAUNCH: LONG_AGO }, LIVE)), a = W.user('anna');
    for (const [p, b] of AI) {
      const r = await W.call('POST', p, b, a);
      is([p, r.status, r.data.off, r.data.reason], [p, 200, true, 'plan']);
    }
    is([W.log.ai, W.rows('SELECT * FROM ai_calls').length], [0, 0]);
    /* every route that can reach a model is in the list above, or is the import; ai/supp-lookup reaches none any more */
    const T = require('./worker-route-table.js').routeTable().map(r => String(r.path));
    is(T.filter(p => /^(ai\/|food\/label)/.test(p)).sort(), AI.map(x => x[0]).concat('ai/weekly-prefs', 'ai/voice', 'ai/supp-lookup').sort(), 'the AI routes');
  });
  await t('the same calls reach a model when Pro is paid, not launched, or cannot be bought', async () => {
    const run = async (W, a, why) => { for (const [p, b] of AI) { const n = W.log.ai, r = await W.call('POST', p, b, a); ok(r.data.reason !== 'plan' && W.log.ai > n, why + ' ' + p + ' ' + JSON.stringify(r.data)) } };
    let W = await stand(Object.assign({ PRO_LAUNCH: LONG_AGO }, LIVE)), a = W.user('anna'); await W.buy(a); await run(W, a, 'paid');
    W = await stand(Object.assign({}, LIVE, { PRO_LAUNCH: '' })); await run(W, W.user('anna'), 'not launched');
    W = await stand({ PRO_LAUNCH: LONG_AGO }); await run(W, W.user('anna'), 'no secrets');
  });
  await t('each AI item switched off opens its own calls and no other', async () => {
    /* the item every call belongs to, by the name of the call; a supplement's label is read by the label reader */
    const OF = { 'ai/explain': 'explain', 'ai/swap': 'swap', 'ai/meal': 'meal', 'ai/supp-label': 'label', 'ai/weekly': 'weekly', 'ai/draft': 'draft', 'ai/bodyfat-photo': 'bodyfat', 'food/label': 'label' };
    for (const k of Object.keys(AIS(true))) {
      const W = await stand(Object.assign({ PRO_LAUNCH: LONG_AGO }, LIVE)), a = W.user('anna'), o = W.owner('ivan'); W.DB.db.prepare('UPDATE sessions SET created_at = ? WHERE user_id = ?').run(Date.now(), o.id);
      is((await W.call('POST', 'admin/pro/switch', { k, pro: false }, o)).status, 200);
      const open = []; for (const [p, b] of AI) if ((await W.call('POST', p, b, a)).data.reason !== 'plan') open.push(p);
      is(open.sort(), Object.keys(OF).filter(p => OF[p] === k).sort(), k);
    }
  });
  await t('importing a file stays open without Pro', async () => {
    const W = await stand(Object.assign({ PRO_LAUNCH: LONG_AGO }, LIVE)), a = W.user('anna');
    is((await W.call('POST', 'import/structure', { kind: 'program', text: 'Day 1\nBench press 4x6\nRow 4x8' }, a)).data.ok, true);
    const n = W.log.ai;
    await W.call('POST', 'import/suggest', { columns: ['Date', 'Weight'], samples: [['2026-01-01', '80']] }, a);
    is(W.log.ai, n + 1);
    is([await B.planRefuses(W.env, a, 'photo_mod'), await B.planRefuses(W.env, a, 'explain')], [false, true], 'photo moderation');
  });

  /* Ivan, 29 Dec: «розпізнання по фото чи розпізнання по голосу… входить в Pro та Max». Before, speech was open to all. */
  await t('speech into words, like the photo of a meal, needs Pro or Max; paid it is open, and the owner can switch it free', async () => {
    const W = await stand(Object.assign({ PRO_LAUNCH: LONG_AGO }, LIVE)), a = W.user('anna'), b = W.user('bob'), o = W.owner('ivan');
    is([await B.planRefuses(W.env, a, 'voice'), await B.planRefuses(W.env, a, 'meal')], [true, true], 'free plan');
    await W.buy(b); is([await B.planRefuses(W.env, b, 'voice'), await B.planRefuses(W.env, b, 'meal')], [false, false], 'paid');
    is(await B.planRefuses(W.env, o, 'voice'), false, 'the owner');
    W.DB.db.prepare('UPDATE sessions SET created_at = ? WHERE user_id = ?').run(Date.now(), o.id);
    is((await W.call('POST', 'admin/pro/switch', { k: 'voice', pro: false }, o)).status, 200);
    is([await B.planRefuses(W.env, a, 'voice'), await B.planRefuses(W.env, a, 'meal')], [false, true], 'voice switched free');
  });
  /* ---------- the owner's gift, erasure, the sweep ---------- */
  await t('the owner gives Pro and takes it back, each logged with what was given (more: test/worker-give.test.js); for anyone else the path does not exist', async () => {
    const W = await stand(Object.assign({ PRO_LAUNCH: LONG_AGO }, LIVE)), a = W.user('anna'), o = W.owner('ivan');
    W.DB.db.prepare('UPDATE sessions SET created_at = ?').run(Date.now());
    const grant = (b, who) => W.call('POST', 'admin/pro/grant', b, who), nope = await W.call('POST', 'admin/nothing', {}, a);
    for (const p of ['grant', 'revoke']) for (const who of [a, null]) { const r = await W.call('POST', 'admin/pro/' + p, { user_id: a.id, until: null, reason: 'x' }, who); is([r.status, r.data], [404, nope.data], p) }
    for (const until of [undefined, 'soon', Date.now() - 1, '2020-01-01']) is((await grant({ user_id: a.id, until, reason: 'x' }, o)).data.error, 'admin.until', String(until));
    is((await grant({ user_id: 'nobody', until: null, reason: 'x' }, o)).status, 404);
    is([W.rows('SELECT * FROM admin_access').length, (await W.me(a)).pro], [0, false], 'a refused gift left something');
    is((await grant({ user_id: a.id, until: null, reason: 'found a bug' }, o)).data.until, null);
    is([(await W.me(a)).source, (await W.me(a)).until, (await W.me(a)).canBuy], ['grant', null, true]);
    is((await W.call('POST', 'admin/pro/revoke', { user_id: a.id, reason: 'by mistake' }, o)).data.revoked, 1);
    is((await W.me(a)).pro, false);
    is(W.rows('SELECT route, target_id, scope, note FROM admin_access ORDER BY at, route').map(r => [r.route, r.target_id, r.scope, r.note]),
      [['pro/grant', a.id, 'account', 'max:good'], ['pro/revoke', a.id, 'account', null]]);
  });
  await t('erasing an account ends the subscription in Stripe and keeps the money row without the person', async () => {
    const { eraseUser } = await import(path.join(ROOT, 'worker/account.js'));
    for (const down of [false, true]) {
      const W = await stand(Object.assign({ PRO_LAUNCH: LONG_AGO }, LIVE)), a = W.user('anna'), b = W.user('ben'), s = await W.buy(a), sb = await W.buy(b);
      W.S.down = down;
      await eraseUser(W.env, { id: a.id, email: 'anna@example.no' });
      W.S.down = false;
      if (down) { is(s.status, 'active'); await W.cron() }
      is([s.status, sb.status], ['canceled', 'active'], 'down ' + down);
      is(W.rows('SELECT user_id, price_minor, note FROM billing_subs WHERE ext_id = ?', s.id), [{ user_id: 'erased', price_minor: 8900, note: null }]);
      is(W.rows('SELECT user_id FROM billing_ids').map(r => r.user_id), [b.id]);
      /* Stripe's own news of the end arrives after: the row stays nobody's */
      await W.send('customer.subscription.deleted', s);
      is(W.rows('SELECT user_id, status FROM billing_subs WHERE ext_id = ?', s.id), [{ user_id: 'erased', status: 'expired' }]);
      is((await W.me(b)).source, 'paid');
    }
  });
  /* ---------- an order page and an erased account: whichever comes first ---------- */
  const page = async (over) => { const W = await stand(Object.assign({ PRO_LAUNCH: LONG_AGO }, LIVE)), a = W.user('anna');
    const sid = (await W.call('POST', 'billing/checkout', { plan: 'month', now: true, lang: 'en' }, a)).data.url.split('/').pop();
    const { eraseUser } = await import(path.join(ROOT, 'worker/account.js'));
    return { W, a, sid, erase: () => eraseUser(W.env, { id: a.id, email: 'anna@example.no' }) } };
  const settled = (W, sub, note) => { is([sub.status, W.S.refunds.map(r => r.amount), W.rows('SELECT * FROM billing_closed').length], ['canceled', [8900], 0], note);
    is(W.rows('SELECT user_id, status FROM billing_subs'), [{ user_id: 'erased', status: 'refunded' }], note) };
  await t('erased with the page open: the page is closed and nothing is left', async () => {
    const { W, sid, erase } = await page(); await erase();
    is([W.S.sessions[sid].status, W.rows('SELECT * FROM billing_closed').length, W.rows('SELECT * FROM billing_subs').length], ['expired', 0, 0]);
  });
  await t('paid, the notification not here yet, then erased: ended and paid back once, also when the notification comes after', async () => {
    for (const down of [false, true]) {
      const { W, sid, erase } = await page(), sub = W.S.pay(sid); W.S.down = down; await erase();
      if (down) { is([sub.status, W.S.refunds.length], ['active', 0]); await W.cron(); is(W.rows('SELECT session_id FROM billing_closed').map(r => r.session_id), [sid], 'forgotten while Stripe did not answer'); W.S.down = false; await W.cron() }
      settled(W, sub, 'down ' + down);
      for (const x of ['customer.subscription.created', 'checkout.session.completed']) is((await W.send(x, x[1] === 'u' ? sub : W.S.sessions[sid])).status, 200);
      await W.cron(); settled(W, sub, 'again'); is(W.log.mail.length, 0, 'a letter about it');
    }
  });
  await t('erased while Stripe does not answer, then paid: the first notification ends it and pays it back; without one the cron does', async () => {
    for (const first of ['customer.subscription.created', 'checkout.session.completed', null]) {
      const { W, sid, erase } = await page(); W.S.down = true; await erase(); W.S.down = false;
      is(W.S.sessions[sid].status, 'open'); const sub = W.S.pay(sid);
      if (first) is((await W.send(first, first[1] === 'u' ? sub : W.S.sessions[sid])).status, 200); else await W.cron();
      settled(W, sub, String(first)); await W.cron(); settled(W, sub, first + ' again'); is(W.log.mail.length, 0, 'a letter about it');
    }
  });
  await t('ended but the refund did not go through: the cron repeats it, once and in full', async () => {
    const { W, sid, erase } = await page(), sub = W.S.pay(sid), ans = W.S.answer;
    W.S.answer = (m, p, q) => p === 'refunds' ? [500, { error: { type: 'api_error' } }] : ans(m, p, q); await erase();
    is([sub.status, W.S.refunds.length], ['canceled', 0]); W.S.answer = ans; W.S.keys = {};      // Stripe keeps an answer under its key for a day; that day is over
    await W.cron(); await W.cron(); settled(W, sub);
  });
  await t('the notification was being written while the account went: the row under the old id is ended and paid back too', async () => {
    const { W, a, sid, erase } = await page(), sub = W.S.pay(sid); W.S.down = true; await erase(); W.S.down = false;
    W.DB.db.prepare("INSERT INTO billing_subs (id,user_id,source,ext_id,status,renews,started_at,period_end,updated_at) VALUES ('late',?,'stripe',?,'active',1,1,?,1)").run(a.id, sub.id, Date.now() + DAY);
    W.DB.db.prepare('INSERT INTO billing_ids (user_id, customer) VALUES (?, ?)').run(a.id, sub.customer);
    await W.cron(); settled(W, sub); is(W.rows('SELECT * FROM billing_ids'), []);
  });
  await t('a subscription of nobody\'s is still only reported while a page is noted, never ended', async () => {
    const { W, erase } = await page(); W.S.down = true; await erase(); W.S.down = false;
    const s = W.S.sub({ metadata: { oh_user: 'someone-else' } }); is((await W.send('customer.subscription.created', s)).status, 200);
    is([s.status, W.S.refunds.length, W.rows('SELECT user_id FROM billing_subs')], ['active', 0, [{ user_id: null }]]);
  });
  await t('an erasure the database refused changes nothing at Stripe, and the next try does it all', async () => {
    const { eraseUser } = await import(path.join(ROOT, 'worker/account.js'));
    const W = await stand(Object.assign({ PRO_LAUNCH: LONG_AGO }, LIVE)), a = W.user('anna'), s = await W.buy(a), n = W.S.calls.length;
    const DB = W.env.DB, batch = DB.batch, go = () => eraseUser(W.env, { id: a.id, email: 'anna@example.no' }); let refused = 0;
    DB.batch = function (l) { if (l.length > 20) { refused++; throw new Error('D1_ERROR') } return batch.call(DB, l) };
    let threw = false; try { await go() } catch (e) { threw = true } DB.batch = batch;
    is([threw, refused, s.status, W.S.calls.length - n], [true, 1, 'active', 0]);
    is([(await W.me(a)).source, (await W.me(a)).renews, W.rows('SELECT kill FROM billing_subs')[0].kill], ['paid', true, 0]);
    await go(); is([s.status, W.rows('SELECT user_id FROM billing_subs')[0].user_id], ['canceled', 'erased']);
  });
  await t('the order page and every letter name the same way to the plan', async () => {
    const M = await import(path.join(ROOT, 'worker/billing-mail.js')), src = fs.readFileSync(path.join(ROOT, 'public/js/data/strings/pro.js'), 'utf8'), how = /howCancel:\s*\['(.*?)', '(.*?)'\]/.exec(src);
    is([how[1].includes('More → Plan'), how[2].includes('Інше → План')], [true, true]);
    const d = { plan: 'year', price: '649 kr', trial: true, started: 1, asked: 1, next: 2, until: 2, withdrawUntil: 3, at: 1, terms: '2026-12-21', phone: '', address: '' };
    for (const [lang, want] of [['en', 'More → Plan'], ['uk', 'Інше → План'], ['no', 'More → Plan']]) for (const kind of ['start', 'cancel', 'withdraw', 'first', 'renew', 'run']) {
      const x = JSON.stringify(M.billingLetter(kind, lang, d)), ways = x.match(/[A-Za-zА-Яа-яІіЇї]+ → [A-Za-zА-Яа-яІіЇї]+/g) || [];
      if (['start', 'first', 'renew', 'run'].includes(kind)) ok(ways.length, kind + ' ' + lang + ' names no way'); is(ways.filter(w => w !== want), [], kind + ' ' + lang);
    }
  });
  /* ---------- connected services (Ivan, 22 Dec: «обмежувати кількість інтеграцій не для про тарифу») ---------- */
  const CB = 'https://claude.ai/api/mcp/auth_callback', crypto = require('crypto');
  /* One service connected the way Claude does it: registers, asks, the person allows, the code is traded. */
  const service = async (W, name) => (await (await W.fetchRaw(new Request('https://overhuman.app/oauth/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ client_name: name, redirect_uris: [CB] }) }))).json()).client_id;
  const ask = async (W, client) => {
    const v = crypto.randomBytes(32).toString('base64url'), c = crypto.createHash('sha256').update(v).digest('base64url');
    const a = await W.fetchRaw(new Request('https://overhuman.app/oauth/authorize?' + new URLSearchParams({ response_type: 'code', client_id: client, redirect_uri: CB, code_challenge: c, code_challenge_method: 'S256' }), { redirect: 'manual' }));
    return { v, client, id: /claude=(\w+)/.exec(a.headers.get('location'))[1] };
  };
  const token = async (W, o) => { const r = await W.fetchRaw(new Request('https://overhuman.app/oauth/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(o).toString() })); return Object.assign({ status: r.status }, await r.json()) };
  const allow = (W, who, q) => W.call('POST', 'claude/decide', { id: q.id, allow: true }, who);
  const trade = (W, q, d) => token(W, { grant_type: 'authorization_code', code: new URL(d.data.redirect).searchParams.get('code'), code_verifier: q.v, client_id: q.client, redirect_uri: CB });
  const connect = async (W, who, name) => { const q = await ask(W, await service(W, name)), d = await allow(W, who, q); return d.status === 200 ? Object.assign(await trade(W, q, d), { client: q.client }) : d };
  const held = async (W, who) => (await W.call('GET', 'claude/grants', undefined, who)).data;
  const free = async env => { const W = await stand(Object.assign({ PRO_LAUNCH: LONG_AGO }, LIVE, env)), a = W.user('anna'); W.born(a, Date.now() - 100 * DAY); return { W, a } };
  const gift = (W, who) => W.DB.db.prepare("INSERT INTO billing_subs (id,user_id,source,ext_id,status,started_at,updated_at) VALUES ('g1',?,'grant','g1','active',1,1)").run(who.id);

  await t('the free plan holds 2 services connected; the third is refused, its request stays good, and with Pro it goes through', async () => {
    const { W, a } = await free(); is((await W.me(a)).pro, false);
    is([(await connect(W, a, 'Claude')).status, (await connect(W, a, 'Claude Code')).status], [200, 200]);
    const q = await ask(W, await service(W, 'Another app')), no = await allow(W, a, q);
    is([no.status, no.data.error], [402, 'claude.plan']); is((await held(W, a)).grants.length, 2);
    gift(W, a); const d = await allow(W, a, q); is(d.status, 200); is((await trade(W, q, d)).status, 200);
    is((await held(W, a)).services.sort(), ['another app', 'claude', 'claude code']);
  });
  await t('three services connected when Pro ends: all three go on working, a further one is refused, disconnecting is free and makes room', async () => {
    const { W, a } = await free(); gift(W, a); const T = [];
    for (const n of ['Claude', 'Claude Code', 'Another app']) T.push(await connect(W, a, n));
    W.DB.db.prepare("UPDATE billing_subs SET ended_at = 2, status = 'expired'").run(); is((await W.me(a)).pro, false);
    for (const x of T) {
      const r = await token(W, { grant_type: 'refresh_token', refresh_token: x.refresh_token, client_id: x.client }); is(r.status, 200, 'refresh');
      const m = await W.fetchRaw(new Request('https://overhuman.app/mcp', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + r.access_token }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }) })); is(m.status, 200, 'the data is read');
    }
    is((await connect(W, a, 'A fourth')).status, 402);
    is((await connect(W, a, 'Claude')).status, 200, 'connecting again what is connected');
    for (const n of ['Another app', 'Claude Code']) is((await W.call('POST', 'claude/revoke', { id: (await held(W, a)).grants.find(g => g.name === n).id }, a)).status, 200);
    is((await connect(W, a, 'A fourth')).status, 200, 'room again');
  });
  await t('two yeses at the same moment do not both pass the last free place', async () => {
    const { W, a } = await free(); await connect(W, a, 'Claude');
    const x = await ask(W, await service(W, 'B')), y = await ask(W, await service(W, 'C'));
    is([(await allow(W, a, x)).status, (await allow(W, a, y)).status], [200, 402], 'the first code is not traded yet');
  });
  await t('services are not counted before the launch, nor while Pro cannot be bought', async () => {
    for (const env of [{ PRO_LAUNCH: '' }, { PRO_LAUNCH: '2099-01-01' }, { STRIPE_SECRET_KEY: '' }]) {
      const { W, a } = await free(env); for (const n of ['A', 'B', 'C', 'D']) is((await connect(W, a, n)).status, 200, JSON.stringify(env) + n) }
  });
  await t('Garmin and the synced copy ask nothing about the plan: with 2 services connected the answers are those of Pro', async () => {
    const all = async pro => { const { W, a } = await free(); if (pro) gift(W, a); await connect(W, a, 'Claude'); await connect(W, a, 'Claude Code'); const out = [];
      for (const [m, p, b] of [['GET', 'integrations/garmin/status'], ['POST', 'integrations/garmin/connect', {}], ['POST', 'integrations/garmin/waitlist', {}], ['GET', 'integrations/garmin/data'], ['POST', 'state', { base: 0, enc: 'json', data: '{"v":2}' }], ['GET', 'state']]) out.push([p, (await W.call(m, p, b, a)).status]);
      return out };
    const f = await all(false); is(f, await all(true)); ok(!f.some(x => x[1] === 402 || x[1] === 404), JSON.stringify(f));
  });
  /* ---------- the split before the payments (Ivan, 23 Dec: «воно вже є, і оплат просто немає. Уже розподілення повинно бути») ----------
     The settings are the ones in wrangler.toml, both environments, with no Stripe secret, and a launch date set: what the
     first day looks like. The date that is shipped: test/pro-on.test.js. */
  const TOML = fs.readFileSync(path.join(ROOT, 'wrangler.toml'), 'utf8');
  const shipped = k => { const v = [...TOML.matchAll(new RegExp('^' + k + ' = "([^"]*)"', 'gm'))].map(m => m[1]); is([v.length, new Set(v).size], [2, 1], k + ' differs between the environments'); return v[0] };
  const DAY1 = () => Object.fromEntries(['PRO_SPLIT', 'PRO_LATER', 'STRIPE_PRICE_MONTH'].map(k => [k, shipped(k)]).concat([['PRO_LAUNCH', '2027-01-01']]));
  const bare = async over => stand(Object.assign({ STRIPE_SECRET_KEY: '', STRIPE_WEBHOOK_SECRET: '' }, DAY1(), over));
  await t('as set but for the date, with no payments: an account from before has Pro for 3 months from the start, a new one for 14 days, then the free plan', async () => {
    const W = await bare(), at = Z(DAY1().PRO_LAUNCH + 'T00:00:00Z'), a = W.user('anna'), b = W.user('ben'); W.born(a, at - DAY); W.born(b, at + DAY);
    is([DAY1().PRO_LAUNCH, DAY1().PRO_SPLIT], ['2027-01-01', '1']); let e = await ent(W, a, at + DAY); is([e.pro, e.source, e.until], [true, 'early', Z('2027-04-01T00:00:00Z')]);
    e = await ent(W, b, at + 2 * DAY); is([e.pro, e.source, e.until], [true, 'trial', Z('2027-01-16T00:00:00Z')]);
    e = await ent(W, b, Z('2027-01-16T00:00:00Z')); is([e.pro, e.features], [false, { tier: null, maxOnly: ['workouts', 'year', 'start', 'startWeeks'], ai: false, api: false, coach: false, coachSeats: 0, cycling: true, open: AIS(false), mesocycles: 1, programmes: 5, workouts: 5, exercises: 5, gyms: 2, recipes: 5, statsMonths: 3, startWeeks: 4, integrations: null }]);
  });
  await t('as set but for the date, in the hours before the start (31 Dec, 18:00 UTC): everything is open to everyone, nothing is sold or refused, and an account made then still gets the 3 months', async () => {
    const real = Date.now, now = Z('2026-12-31T18:00:00Z'); Date.now = () => now;
    try {
      const W = await bare(), a = W.user('anna'), b = W.user('ben'); W.born(a, now - 100 * DAY); W.born(b, now);
      for (const x of [a, b]) {
        const m = await W.me(x);
        is([m.launched, m.pro, m.status, m.until, m.enforced, m.canBuy, m.shop], [false, true, 'open', null, false, false, false]);
        is(m.features, { tier: 'max', maxOnly: ['workouts', 'year', 'start', 'startWeeks'], ai: true, api: true, coach: true, coachSeats: 1, cycling: true, open: AIS(true), mesocycles: null, programmes: null, workouts: null, exercises: null, gyms: null, recipes: null, statsMonths: null, startWeeks: null, integrations: null });
        is([await B.planRefuses(W.env, x, 'explain'), await B.integrationsFull(W.env, x.id, 99)], [false, false]);
        const e = await ent(W, x, Z('2027-01-01T00:00:00Z')); is([e.pro, e.source, e.until], [true, 'early', Z('2027-04-01T00:00:00Z')]);
      }
    } finally { Date.now = real; }
  });
  await t('the split without payments: the AI is refused by the server, a file is still read, nothing can be ordered and Stripe is never called', async () => {
    const W = await bare({ PRO_LAUNCH: LONG_AGO, PRO_SPLIT: '1' }), a = W.user('anna'); W.born(a, Date.now() - 100 * DAY);
    const m = await W.me(a); is([m.pro, m.enforced, m.canBuy, m.shop, m.manage], [false, true, false, false, null]);
    is((await W.call('POST', 'ai/explain', { brief: { code: 'x1', title: 'Volume', line: 'Within range' }, lang: 'en' }, a)).data.reason, 'plan'); is(W.log.ai, 0);
    for (const p of ['checkout', 'portal']) ok((await W.call('POST', 'billing/' + p, { plan: 'month', now: true, lang: 'en' }, a)).status >= 400, p);
    is([W.rows('SELECT * FROM billing_subs').length, W.log.mail.length], [0, 0]);
    is(B.enforced(W.env), true); is(await B.planRefuses(W.env, a, 'import'), false, 'importing'); is(await B.planRefuses(W.env, a, 'photo_mod'), false, 'moderation');
  });
  await t('as set but for the date: when the free days are over, what Pro holds is closed though Pro cannot be bought yet (Ivan, 29 Dec: «буде показуватися, але її не можна буде використати»)', async () => {
    const W = await bare({ PRO_LAUNCH: LONG_AGO }), a = W.user('anna'); W.born(a, Date.now() - 100 * DAY);
    const m = await W.me(a); is([m.pro, m.enforced, m.canBuy, m.shop], [false, true, false, false]); is(await B.planRefuses(W.env, a, 'explain'), true); is(await B.aiMax(W.env, a.id), false);
    is((await W.call('POST', 'ai/explain', { brief: { code: 'x1', title: 'Volume', line: 'Within range' }, lang: 'en' }, a)).data.reason === 'plan', true);
  });
  await t('the days the page names are the server\'s: how long a failed payment keeps Pro, when the letter before a yearly renewal goes', async () => {
    const js = fs.readFileSync(path.join(ROOT, 'public/js/ui/screen-pro.js'), 'utf8'), srv = fs.readFileSync(path.join(ROOT, 'worker/billing.js'), 'utf8'), n = (s, re) => +(re.exec(s) || [])[1];
    is([n(js, /const PRO_GRACE=(\d+)/), n(js, /const PRO_NOTICE=(\d+)/)], [n(srv, /graceDays: (\d+)/), n(srv, /renewAhead: (\d+)/)]); is([n(js, /const PRO_GRACE=(\d+)/), n(js, /const PRO_NOTICE=(\d+)/)], [14, 15]);
  });
  await t('PRO_SPLIT off and no payments: nobody loses anything; PRO_LAUNCH empty: as before Pro', async () => {
    let W = await bare({ PRO_LAUNCH: LONG_AGO, PRO_SPLIT: '0' }), a = W.user('anna'); W.born(a, Date.now() - 100 * DAY); is([(await W.me(a)).enforced, await B.planRefuses(W.env, a, 'explain')], [false, false]);
    W = await bare({ PRO_LAUNCH: '' }); a = W.user('anna'); const m = await W.me(a); is([m.launched, m.enforced, m.pro], [false, false, true]);
  });
  await t('an item not finished yet is free for everybody and stands in no list, and the owner cannot switch it on', async () => {
    const { W, a } = await free({ PRO_LATER: 'integrations' }), o = W.owner('ivan'); W.DB.db.prepare('UPDATE sessions SET created_at = ? WHERE user_id = ?').run(Date.now(), o.id);
    for (const n of ['A', 'B', 'C']) is((await connect(W, a, n)).status, 200, n);
    is((await W.me(a)).free.integrations, null); is((await W.call('GET', 'admin/pro/items', undefined, o)).data.items.some(i => i.k === 'integrations'), false);
    is((await W.call('POST', 'admin/pro/switch', { k: 'integrations', pro: true }, o)).status, 400);
  });
  await t('what the free plan holds is told to anyone, signed in or not', async () => {
    const { W, a } = await free(), want = { tier: null, maxOnly: ['workouts', 'year', 'start', 'startWeeks'], ai: false, api: false, coach: false, coachSeats: 0, cycling: true, open: AIS(false), mesocycles: 1, programmes: 5, workouts: 5, exercises: 5, gyms: 2, recipes: 5, statsMonths: 3, startWeeks: 4, integrations: 2 };
    is((await W.call('GET', 'billing/plan', undefined, null)).data.free, want); gift(W, a); is((await W.me(a)).free, want);
  });

  /* ---------- the owner's list (Ivan, 22 Dec: «Я буду бачити весь список, що входить в Pro… я виключу звідти») ---------- */
  const panel = async () => { const x = await free(), o = x.W.owner('ivan'); x.W.DB.db.prepare('UPDATE sessions SET created_at = ? WHERE user_id = ?').run(Date.now(), o.id); return Object.assign(x, { o, set: (k, pro) => x.W.call('POST', 'admin/pro/switch', { k, pro }, o) }) };
  const EXPLAIN = { brief: { code: 'x1', title: 'Volume', line: 'Within range' }, lang: 'en' };
  await t('the owner sees every item of Pro with its number, all on; anyone else gets the 404 of a path that is not there', async () => {
    const { W, a, o } = await panel(), r = await W.call('GET', 'admin/pro/items', undefined, o); is(r.status, 200);
    is(r.data.items.map(i => [i.k, i.pro, i.free]), [['explain', true, null], ['weekly', true, null], ['swap', true, null], ['draft', true, null], ['label', true, null], ['meal', true, null], ['voice', true, null], ['bodyfat', true, null], ['mesocycles', true, 1], ['programmes', true, 5], ['workouts', true, 5], ['exercises', true, 5], ['gyms', true, 2], ['recipes', true, 5], ['statsMonths', true, 3], ['periods', true, null], ['year', true, null], ['strength', true, null], ['start', true, null], ['startWeeks', true, 4], ['integrations', true, 2], ['api', true, null]]);
    for (const who of [a, null]) is([(await W.call('GET', 'admin/pro/items', undefined, who)).status, (await W.call('POST', 'admin/pro/switch', { k: 'label', pro: false }, who)).status], [404, 404]);
    is(W.rows('SELECT * FROM pro_switch').length, 0);
  });
  await t('an item switched off is free for everybody: the AI answers, the app is told, and every other item stays closed', async () => {
    const { W, a, set } = await panel(), say = async () => (await W.call('POST', 'ai/explain', EXPLAIN, a)).data;
    is((await say()).reason, 'plan'); is(W.log.ai, 0);
    is((await set('explain', false)).status, 200);
    const r = await say(); ok(r.reason !== 'plan' && W.log.ai === 1, JSON.stringify(r));
    is((await W.call('POST', ...AI[1], a)).data.reason, 'plan', 'another item');
    const m = await W.me(a); is([m.pro, m.features.open, m.features.ai, m.free], [false, Object.assign(AIS(false), { explain: true }), false, m.features]);
    await set('explain', true); is((await say()).reason, 'plan', 'on again');
  });
  await t('a limit switched off is no limit: programs, statistics, and a third service connects', async () => {
    const { W, a, set } = await panel(); await connect(W, a, 'Claude'); await connect(W, a, 'Claude Code'); is((await connect(W, a, 'C')).status, 402);
    for (const k of ['programmes', 'statsMonths', 'integrations']) await set(k, false);
    const f = (await W.me(a)).features; is([f.programmes, f.statsMonths, f.integrations], [null, null, null]); is((await connect(W, a, 'C')).status, 200);
  });
  await t('one\'s own things, 25 Dec: each number is lifted alone by the owner, and the sync takes over the free number whatever it is', async () => {
    const { W, a, set } = await panel(), num = { mesocycles: 1, workouts: 5, exercises: 5, gyms: 2, recipes: 5 };
    const has = async () => { const f = (await W.me(a)).features; return Object.fromEntries(Object.keys(num).map(k => [k, f[k]])) };
    is(await has(), num);
    for (const k of Object.keys(num)) { await set(k, false); is(await has(), Object.assign({}, num, { [k]: null }), k); await set(k, true) }
    const ex = Array.from({ length: 9 }, (_, i) => ({ id: 'u_' + i, name: 'Mine ' + i })), blob = { customEx: ex, stw: ex, food: { custom: ex }, mesos: ex };
    const r = await W.call('POST', 'state', { base: 0, enc: 'json', data: JSON.stringify(blob) }, a); is(r.status, 200, 'the sync refused what the plan does not hold: ' + JSON.stringify(r.data));
    is(JSON.parse((await W.call('GET', 'state', undefined, a)).data.data), blob);
  });
  await t('an item moved into Pro is not taken from anyone paying, holding a gift or in the free time', async () => {
    const { W, o, set } = await panel(), paid = W.user('p'), g = W.user('g'), tr = W.user('t'); for (const u of [paid, g]) W.born(u, Date.now() - 100 * DAY); W.born(tr, Date.now() - DAY);
    await set('label', false); await W.buy(paid); gift(W, g);
    await set('label', true);
    /* Pro bought now is the gym and food: the plan to a start and the year's plan are Max's (Ivan, 28 Dec) */
    const pro = Object.assign(AIS(true), { year: false, start: false });
    for (const [u, src, open] of [[paid, 'paid', pro], [g, 'grant', AIS(true)], [tr, 'trial', AIS(true)]]) { const m = await W.me(u); is([m.source, m.features.open, m.features.programmes, m.free.open.label], [src, open, null, false]) }
  });
  await t('Max: a subscription bought before Max keeps all it had, one bought as Pro is Pro, as Max is Max with its own month of AI', async () => {
    const W = await stand(Object.assign({ PRO_LAUNCH: LONG_AGO, STRIPE_PRICE_MAX_MONTH: 'price_max_month' }, LIVE)), a = W.user('anna'), b = W.user('bea');
    for (const u of [a, b]) W.born(u, Date.now() - 100 * DAY);
    await W.buy(a);
    let m = await W.me(a); is([m.tier, m.features.open.start, m.features.open.year, m.features.startWeeks, m.features.workouts, await B.aiMax(W.env, a.id)], ['pro', false, false, 4, 5, false]);
    /* the row as a database from before Max holds it: no tier */
    W.DB.db.prepare('UPDATE billing_subs SET tier = NULL WHERE user_id = ?').run(a.id);
    m = await W.me(a); is([m.tier, m.features.open.start, m.features.startWeeks, await B.aiMax(W.env, a.id)], ['max', true, null, true]);
    await W.cron(); m = await W.me(a); is(m.tier, 'max', 'read again from Stripe, it keeps what it had');
    is((await W.call('POST', 'billing/checkout', { plan: 'month', tier: 'gold', now: true }, b)).data.error, 'billing.plan');
    is((await W.call('POST', 'billing/checkout', { plan: 'month', who: 'family', now: true }, b)).data.error, 'billing.plan');
    is((await W.me(b)).maxShop, true);
  });
  await t('each change is one row of the journal and one line in the owner log; the same answer twice, or nonsense, writes none', async () => {
    const { W, set } = await panel();
    await set('label', false); await set('label', false); await set('label', true); await set('swap', true);
    is(W.rows('SELECT k, pro FROM pro_switch_log ORDER BY rowid'), [{ k: 'label', pro: 0 }, { k: 'label', pro: 1 }]);
    is(W.rows('SELECT k, pro FROM pro_switch'), [{ k: 'label', pro: 1 }]);
    for (const [k, v] of [['coach', false], ['chat', false], ['', false], ['label', 'no'], ['label', undefined]]) is((await set(k, v)).status, 400, k + v);
    is(W.rows('SELECT k FROM pro_switch_log').length, 2);
    is(W.rows("SELECT note FROM admin_access WHERE route = 'pro/items' ORDER BY rowid").map(r => r.note), ['label: free', 'label: Pro', 'swap: Pro']);
  });

  await t('a lost notification is found by the cron within a day', async () => {
    const W = await stand(Object.assign({ PRO_LAUNCH: LONG_AGO }, LIVE)), a = W.user('anna'), s = await W.buy(a);
    Object.assign(s, { status: 'canceled', ended_at: Math.floor(Date.now() / 1000) });
    await W.cron(); is((await W.me(a)).status, 'active', 'read minutes ago, not read again');
    W.DB.db.prepare('UPDATE billing_subs SET read_at = ?').run(Date.now() - DAY - 1);
    await W.cron(); is((await W.me(a)).status, 'expired');
  });
  await t('an ended subscription is kept 5 years after its year, with its letters; notifications 90 days', async () => {
    const { retentionSweep } = await import(path.join(ROOT, 'worker/retention.js'));
    const W = await stand(LIVE);
    const put = (id, end) => { W.DB.db.prepare("INSERT INTO billing_subs (id,user_id,source,ext_id,status,started_at,ended_at,updated_at) VALUES (?,'erased','stripe',?,'expired',1,?,1)").run(id, id, end); W.DB.db.prepare("INSERT INTO billing_msgs VALUES (?,'start','1','en',1)").run(id) };
    put('y26', Z('2026-12-31T23:59:59Z')); put('y27', Z('2027-01-01T00:00:00Z')); put('on', null);
    await retentionSweep(W.env, Z('2031-12-31T12:00:00Z')); is(W.rows('SELECT id FROM billing_subs ORDER BY id').map(r => r.id), ['on', 'y26', 'y27']);
    await retentionSweep(W.env, Z('2032-01-01T12:00:00Z')); is(W.rows('SELECT id FROM billing_subs ORDER BY id').map(r => r.id), ['on', 'y27']);
    is(W.rows('SELECT sub_id FROM billing_msgs ORDER BY sub_id').map(r => r.sub_id), ['on', 'y27']);
    const n = Date.now(); [[n - 91 * DAY, 'evt_a'], [n - 89 * DAY, 'evt_b']].forEach(([at, id]) => W.DB.db.prepare("INSERT INTO billing_events VALUES (?,'x',NULL,?)").run(id, at));
    await retentionSweep(W.env, n); is(W.rows('SELECT ext_id FROM billing_events'), [{ ext_id: 'evt_b' }]);
  });

  /* ---------- the price of each country (Ivan, 28 Dec: the table of 16 countries, «звучить розумно») ---------- */
  await t('prices by country: the person sees the prices of the country they are in; ordered only where the shop sells in that money', async () => {
    const W = await stand(Object.assign({ PRO_LAUNCH: LONG_AGO, PRO_YEARLY: '1' }, LIVE)), a = W.user('anna');
    const at = async cc => (await W.call('GET', 'billing/me', undefined, a, cc ? { cf: { country: cc } } : undefined)).data;
    /* the agreed rows, read off the table by hand: 219 ₴ and 1 690 ₴, $11.99 and $89.99, €12.49, £10.99 */
    const ua = await at('UA');
    is([ua.prices.currency, ua.prices.month, ua.prices.year, ua.prices.max.month, ua.prices.famPro.year, ua.canBuy], ['UAH', 21900, 169000, 33900, 429000, false]);
    const us = await at('US');
    is([us.prices.currency, us.prices.month, us.prices.year, us.prices.max.year, us.canBuy, us.maxShop], ['USD', 1199, 8999, 13999, false, false]);
    is([(await at('GB')).prices.month, (await at('GB')).prices.currency], [1099, 'GBP']);
    is([(await at('NL')).prices.currency, (await at('NL')).prices.month], ['EUR', 1249], 'a euro country not in the table');
    is([(await at('JP')).prices.currency, (await at('JP')).prices.month], ['USD', 1199], 'any other country');
    const no = await at('NO');
    is([no.prices.currency, no.prices.month, no.prices.year, no.canBuy], ['NOK', 12900, 99000, true]);
    is([(await at()).prices.currency, (await at()).canBuy], ['NOK', true], 'no country known: the shop\'s own');
    /* in another money nothing is ordered: Stripe holds NOK prices only */
    const r = await W.call('POST', 'billing/checkout', { plan: 'month', now: true, lang: 'en' }, a, { cf: { country: 'US' } });
    is([r.status, W.S.calls.filter(c => c.path === 'checkout/sessions').length], [503, 0]);
  });
  await t('prices by country: Norway\'s row is the shop\'s; a family never costs more than half of five single plans; a year is cheaper than 12 months', async () => {
    const B = await import(path.join(ROOT, 'worker/billing.js'));
    is(B.pricesFor('NO'), Object.assign({ currency: B.BILL.prices.currency }, B.BILL.prices));
    is(Object.keys(B.PRICE_ROWS).length, 16);
    for (const [cc] of Object.entries(B.PRICE_ROWS)) {
      const p = B.pricesFor(cc);
      ok(p.year < 12 * p.month && p.max.year < 12 * p.max.month, cc + ': year');
      ok(p.max.month > p.month && p.max.year > p.year, cc + ': Max above Pro');
      /* half of 5 single plans of the same length, rounded UP to a store price: at least half, never more than 5 single */
      for (const [f, s] of [[p.famPro, p], [p.famMax, p.max]]) {
        ok(f.half * 2 >= 5 * 6 * s.month && f.half < 5 * 6 * s.month, cc + ': 6 months ' + f.half);
        ok(f.year * 2 >= 5 * s.year && f.year < 5 * s.year, cc + ': family year ' + f.year);
      }
    }
  });

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
