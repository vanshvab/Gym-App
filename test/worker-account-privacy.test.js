/* What an account starts with, and what the server keeps when something is
   turned off or deleted — the real Worker over the real schema
   (test/worker-harness.js), the page's own files beside it.

     - a new account's nickname is random: nothing of the email address is in it;
     - a supplement reminder's times are on the server while it is on, its names
       only when the person wants them on the lock screen; off, the row holds none;
     - deleting the account on a phone that shares patterns takes them back too.

     node test/worker-account-privacy.test.js                                 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const H = require('./worker-harness.js');
let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++ } catch (e) { console.log('FAIL ' + n + ': ' + (e && e.message)); fail++ } }
function is(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)) }
function ok(c, m) { if (!c) throw new Error(m || 'not true') }
const box = [];
const net = async (url, init) => {
  if (String(url) !== 'https://api.resend.com/emails') throw new Error('network unavailable in tests');
  box.push(JSON.parse(init.body));
  return new Response('{"id":"4ef9a417-02e9-4d39-ad75-9611e0fcc33c"}', { status: 200, headers: { 'content-type': 'application/json' } });
};
const code = () => (box[box.length - 1].subject.match(/\b(\d{6})\b/) || [])[1];
const MAIL = { RESEND_API_KEY: 're_test', MAIL_FROM: 'OVERHUMAN <no-reply@overhuman.app>' };

(async function () {
  await t('a new account gets a nickname with nothing of the email address in it, valid and different each time', async () => {
    const W = await H.boot({ env: MAIL, net });
    const got = [];
    for (const email of ['kari.nordmann@example.no', 'kari.nordmann@example.com']) {
      is((await W.call('POST', 'auth/request', { email, lang: 'en' })).status, 200, 'the letter');
      const r = await W.call('POST', 'auth/verify', { email, code: code() });
      is(r.status, 200, 'signed in'); got.push(r.data.user.handle);
    }
    got.forEach(h => { ok(/^[a-z0-9_]{3,20}$/.test(h), 'not a nickname: ' + h); ok(!/kari|nordmann/.test(h), 'from the address: ' + h) });
    ok(got[0] !== got[1], 'the same twice');
  });

  const item = { date: '2026-12-22', time: '08:00', id: 'c_1', name: 'Magnesium', taken: false };
  await t('a supplement reminder keeps names and times while it is on, and none once it is off', async () => {
    const W = await H.boot(); const me = W.user('lifter');
    const row = () => { const r = W.DB.db.prepare('SELECT on_, items, sent FROM supp_plans WHERE user_id = ?').get(me.id); return [r.on_, JSON.parse(r.items).length, r.sent] };
    const post = on => W.call('POST', 'supps', { on, tz: 'Europe/Oslo', items: [item] }, me);
    is((await post(true)).status, 200); is(row(), [1, 1, '{}'], 'on');
    W.DB.db.prepare("UPDATE supp_plans SET sent = '{\"2026-12-22|c_1|08:00|a\":1}'").run();
    await post(true); is(row()[2], '{"2026-12-22|c_1|08:00|a":1}', 'saved again while on, a reminder already sent is not sent twice');
    is((await post(false)).status, 200); is(row(), [0, 0, '{}'], 'off');
  });

  await t('the name of a medicine is not on the lock screen until the person turns names on, and goes again when they turn it off', async () => {
    const W = await H.boot(); const me = W.user('lifter');
    const P = await import(path.join(H.ROOT, 'worker', 'push.js'));
    const row = () => JSON.parse(W.DB.db.prepare('SELECT items FROM supp_plans WHERE user_id = ?').get(me.id).items);
    const said = () => { const m = P._test.suppMsg(row().map(x => ({ x, again: false })), '2026-12-22'); return ['uk', 'en'].map(l => { const o = P._test.localize(m, l); return o.title + ' | ' + o.body }) };
    const post = names => W.call('POST', 'supps', { on: true, names, tz: 'Europe/Oslo', items: [{ ...item, name: 'Sertraline' }] }, me);
    const quiet = ['Час для твого прийому | Заплановане на зараз уже чекає. Відміть, коли приймеш.', "Time for your planned dose | What's planned for now is ready. Tick it off once taken."];
    /* a phone still on the old version sends the name and no answer; 'false' and 1 are not a yes either */
    for (const v of [undefined, false, 'false', 1, null]) { await post(v); is(said(), quiet, String(v)); ok(!/Sertraline/.test(JSON.stringify(row())), 'the name is kept: ' + v) }
    await post(true); is(said(), ['Час прийняти | Sertraline', 'Time to take | Sertraline'], 'on');
    await post(false); is(said(), quiet, 'off again'); ok(!/Sertraline/.test(JSON.stringify(row())), 'still kept');
    /* a plan saved before the switch existed: the name is in it, nobody asked for it on the screen */
    is(P._test.localize(P._test.suppMsg([{ x: { ...item, name: 'Sertraline' }, again: true }], 'd'), 'en'),
      { kind: 'supp', title: 'Not ticked yet', body: "What's planned for now is still waiting for you.", tag: 'supp-d-08:00', url: '/?open=supps' });
  });
  await t('the phone sends the times only while the reminder is on, and the names only when they are wanted', async () => {
    const src = fs.readFileSync(path.join(H.ROOT, 'public/js/ui/screen-supps.js'), 'utf8');
    const fn = (/\nfunction suppSync\(\)\{[\s\S]*?\n\}/.exec(src) || [])[0]; ok(fn, 'suppSync not found');
    const sent = [], s = { remind: true }; let names = false;
    const ctx = { Intl, SUPPSYNC: null, clearTimeout() {}, setTimeout: f => f(), signedIn: () => true, suppState: () => s, suppMine: () => [1],
      suppSchedule: () => [item], suppPushName: x => x, suppNamesOn: () => names, api: (p, q) => { sent.push([p, q.body.on, q.body.names, q.body.items.map(x => x.name).join()]); return Promise.resolve() } };
    vm.createContext(ctx); vm.runInContext(fn, ctx);
    vm.runInContext('suppSync()', ctx); names = true; vm.runInContext('suppSync()', ctx); s.remind = false; vm.runInContext('suppSync()', ctx);
    is(sent, [['supps', true, false, ''], ['supps', true, true, 'Magnesium'], ['supps', false, true, '']]);
  });

  /* The two page files as they ship, with the screen's helpers stood in and every
     request handed to the real Worker. */
  function phone(W, me, o) {
    const mem = {}, st = { settings: { research: o.answer } }, log = [];
    const ctx = { console, JSON, Object, Array, String, Uint8Array, Promise, Date, encodeURIComponent, setTimeout, ST: st, NAV: [],
      crypto: globalThis.crypto, document: { addEventListener() {} },
      localStorage: { getItem: k => k in mem ? mem[k] : null, setItem: (k, v) => { mem[k] = String(v) }, removeItem: k => { delete mem[k] } },
      save() {}, render() {}, toast() {}, sheet() {}, stampAt: () => 1000, t: k => k, tr: s => s, esc: s => s, $: s => s === '#er_code' ? { value: o.code() } : { textContent: '' },
      uiBusy: (b, f) => f(), signOut: async () => { log.push('out') },
      api: async (p, q) => { const r = await W.call(q.method, p, q.body, me); if (r.status !== 200) throw Object.assign(new Error('x'), { code: r.data.error, status: r.status }); return r.data },
      fetch: async (u, q) => { if (o.offline) throw new Error('offline'); log.push(q.method + (q.headers.authorization ? ' signed' : '')); const r = await W.call(q.method, u.replace('/api/', ''), q.body); return { json: async () => r.data } } };
    vm.createContext(ctx);
    for (const f of ['data/research.js', 'ui/screen-erase.js']) vm.runInContext(fs.readFileSync(path.join(H.ROOT, 'public/js', f), 'utf8'), ctx);
    return { ctx, st, mem, log, run: s => vm.runInContext(s, ctx) };
  }
  const settle = () => new Promise(r => setTimeout(r, 50));
  async function stand(o) {
    const W = await H.boot({ env: MAIL, net }); const me = W.user('lifter');
    const P = phone(W, me, Object.assign({ code }, o));
    const n = () => W.DB.db.prepare('SELECT COUNT(*) AS n FROM research').get().n;
    if (o.answer) {
      const cid = P.run('researchCid(true)');
      const r = await W.call('POST', 'research', { cid, items: [{ cat: 'creatine', label: 'Creatine', metrics: { sleep: { w: 4, o: 3 } } }] });
      is(r.status, 200, JSON.stringify(r.data)); is(n(), 1, 'what was shared');
    }
    is((await W.call('POST', 'account/erase/request', { lang: 'en' }, me)).status, 200);
    return { W, P, n, gone: () => W.DB.db.prepare('SELECT COUNT(*) AS n FROM users').get().n === 0 };
  }
  await t('deleting the account on a phone that shares patterns deletes them too, without the sign-in', async () => {
    const S = await stand({ answer: { v: 'yes', at: 1 } });
    await S.P.run('eraseConfirm(null)'); await settle();
    ok(S.gone(), 'the account'); is(S.n(), 0, 'patterns left');
    is(S.P.log, ['out', 'DELETE']); is(S.P.st.settings.research, { v: 'no', at: 1000 }); is(S.P.mem, {}, 'the code is forgotten');
  });
  await t('a wrong code deletes nothing: the account and the patterns stay', async () => {
    const S = await stand({ answer: { v: 'yes', at: 1 }, code: () => code() === '000000' ? '111111' : '000000' });
    await S.P.run('eraseConfirm(null)'); await settle();
    ok(!S.gone()); is(S.n(), 1); is(S.P.st.settings.research, { v: 'yes', at: 1 });
  });
  await t('no connection to take the patterns back: the phone keeps its code and does it at the next start', async () => {
    const S = await stand({ answer: { v: 'yes', at: 1 }, offline: true });
    await S.P.run('eraseConfirm(null)'); await settle();
    ok(S.gone()); is(S.n(), 1); ok(S.P.mem.oh_research_cid, 'the code was forgotten');
    S.P.ctx.fetch = async (u, q) => { const r = await S.W.call(q.method, u.replace('/api/', ''), q.body); return { json: async () => r.data } };
    await S.P.run('researchSend(false)'); is(S.n(), 0); is(S.P.mem, {});
  });
  await t('a phone that never took part asks nothing and records no answer', async () => {
    const S = await stand({ answer: undefined });
    await S.P.run('eraseConfirm(null)'); await settle();
    ok(S.gone()); is(S.P.log, ['out']); is(S.P.st.settings.research, undefined);
  });
  console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
