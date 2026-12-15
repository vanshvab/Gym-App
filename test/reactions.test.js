/* Reactions to a message (worker/reactions.js), through the real Worker on the
   real schema (test/worker-harness.js).

   Ivan, 15 Dec: «Також мені треба реакції на повідомлення смайлами, як у
   iMessage». One reaction per person per message, a stamped decision: changing
   it is a newer answer, taking it back is emoji '' with a newer `at`, and an
   older answer arriving late changes nothing — so two phones of the same
   person end on the later choice whichever reaches the server first.

   The contract, each against what the other person (and the other phone)
   reads back from GET messages:
     react; change; take back; an older decision arriving late is a no-op;
     the other side and the same person's other phone see it; only the two
     people of the thread may react; a blocked person cannot; a word is not a
     reaction; the account's erase takes the rows with it. */
const { boot } = require('./worker-harness.js');

const T = [];
const t = (n, f) => T.push([n, f]);
let pass = 0, fail = 0;
function ok(c, m) { if (!c) throw new Error(m || 'not true') }
function is(a, b, m) { const x = JSON.stringify(a), y = JSON.stringify(b); if (x !== y) throw new Error((m || '') + ' got ' + x + ' want ' + y) }

const MAIL = { RESEND_API_KEY: 're_test', MAIL_FROM: 'OVERHUMAN <no-reply@overhuman.app>' };
async function stand() {
  const box = [];
  const net = async (url, init) => {
    if (String(url) === 'https://api.resend.com/emails') {
      box.push(JSON.parse(init.body));
      return new Response(JSON.stringify({ id: '4ef9a417-02e9-4d39-ad75-9611e0fcc33c' }), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    throw new Error('network unavailable in tests');
  };
  const W = await boot({ env: MAIL, net });
  W.code = () => { const m = box[box.length - 1]; return m && (m.subject.match(/\b(\d{6})\b/) || [])[1] };
  const ivan = W.user('ivan', 'Ivan'), dm = W.user('dmytro', 'Dmytro'), ol = W.user('olena', 'Olena');
  for (const f of [dm, ol]) {
    await W.call('POST', 'friends/request', { handle: f.handle }, ivan);
    await W.call('POST', 'friends/respond', { handle: 'ivan', accept: true }, f);
  }
  await W.call('POST', 'messages', { to: 'ivan', body: 'New record today: 140 for 3' }, dm);
  await W.call('POST', 'messages', { to: 'dmytro', body: 'Wow' }, ivan);
  const th = (await W.call('GET', 'messages?with=dmytro', undefined, ivan)).data.messages;
  return { W, ivan, dm, ol, rec: th[0].id, wow: th[1].id };
}
/* What `who` reads on message `id` of the thread with `other`. */
async function seen(W, who, other, id) {
  const r = await W.call('GET', 'messages?with=' + other, undefined, who);
  const m = (r.data.messages || []).find(x => x.id === id);
  return m ? (m.reactions || []).map(x => [x.handle, x.emoji, x.mine]) : 'no such message';
}

t('a reaction is kept and both sides read it, each knowing whose it is', async () => {
  const { W, ivan, dm, rec } = await stand();
  const r = await W.call('POST', 'messages/react', { id: rec, emoji: '🔥' }, ivan);
  is(r.status, 200); is(r.data.emoji, '🔥');
  is(await seen(W, ivan, 'dmytro', rec), [['ivan', '🔥', true]], 'Ivan');
  is(await seen(W, dm, 'ivan', rec), [['ivan', '🔥', false]], 'Dmytro');
});

t('changing it replaces it: one reaction per person, never two', async () => {
  const { W, ivan, dm, rec } = await stand();
  await W.call('POST', 'messages/react', { id: rec, emoji: '🔥', at: Date.now() - 2000 }, ivan);
  await W.call('POST', 'messages/react', { id: rec, emoji: '💪', at: Date.now() - 1000 }, ivan);
  await W.call('POST', 'messages/react', { id: rec, emoji: '👍' }, dm);
  is(await seen(W, dm, 'ivan', rec), [['ivan', '💪', false], ['dmytro', '👍', true]]);
  is(W.DB.db.prepare('SELECT COUNT(*) c FROM reactions WHERE message_id=?').get(rec).c, 2);
});

t('taking it back is emoji \'\' with a newer time: the row stays, nobody sees a reaction', async () => {
  const { W, ivan, dm, rec } = await stand();
  await W.call('POST', 'messages/react', { id: rec, emoji: '❤️', at: Date.now() - 1000 }, ivan);
  const r = await W.call('POST', 'messages/react', { id: rec, emoji: '' }, ivan);
  is(r.status, 200); is(r.data.emoji, '');
  is(await seen(W, dm, 'ivan', rec), []);
  const row = W.DB.db.prepare('SELECT emoji FROM reactions WHERE message_id=? AND user_id=?').get(rec, ivan.id);
  is(row && row.emoji, '', 'the decision is kept as a value, not deleted');
});

t('the other phone: an older decision arriving after a newer one changes nothing', async () => {
  const { W, ivan, dm, rec } = await stand();
  const t0 = Date.now() - 60000;
  /* phone B took it back at t0+20 s and reached the server first; phone A's 🔥 from t0 comes late */
  await W.call('POST', 'messages/react', { id: rec, emoji: '', at: t0 + 20000 }, ivan);
  const late = await W.call('POST', 'messages/react', { id: rec, emoji: '🔥', at: t0 }, ivan);
  is(late.data.emoji, '', 'the server says what it kept');
  is(await seen(W, dm, 'ivan', rec), []);
  /* and the other way round: the newer one arriving last wins */
  await W.call('POST', 'messages/react', { id: rec, emoji: '😂', at: t0 + 40000 }, ivan);
  is(await seen(W, ivan, 'dmytro', rec), [['ivan', '😂', true]], 'Ivan\'s other phone reads the later choice');
});

t('a time from the future is taken as now, so it cannot lock the answer', async () => {
  const { W, ivan, rec } = await stand();
  await W.call('POST', 'messages/react', { id: rec, emoji: '🔥', at: Date.now() + 365 * 86400000 }, ivan);
  await new Promise(r => setTimeout(r, 5));
  await W.call('POST', 'messages/react', { id: rec, emoji: '👍' }, ivan);
  is(await seen(W, ivan, 'dmytro', rec), [['ivan', '👍', true]]);
});

t('only the two people of the thread can react to its messages', async () => {
  const { W, ol, rec } = await stand();
  const r = await W.call('POST', 'messages/react', { id: rec, emoji: '🔥' }, ol);
  is([r.status, r.data.error], [404, 'react.gone']);
  is(W.DB.db.prepare('SELECT COUNT(*) c FROM reactions').get().c, 0);
});

t('a blocked person cannot react, and what they reacted before is no longer shown', async () => {
  const { W, ivan, dm, rec, wow } = await stand();
  await W.call('POST', 'messages/react', { id: wow, emoji: '😂' }, dm);
  await W.call('POST', 'blocks', { handle: 'dmytro' }, ivan);
  const r = await W.call('POST', 'messages/react', { id: rec, emoji: '🔥' }, dm);
  is([r.status, r.data.error], [403, 'react.friends']);
  const r2 = await W.call('POST', 'messages/react', { id: rec, emoji: '🔥' }, ivan);
  is(r2.status, 403, 'nor the one who blocked');
  is((await W.call('GET', 'messages?with=dmytro', undefined, ivan)).status, 403, 'the thread itself is closed');
});

t('a word, a number or a long string is not a reaction', async () => {
  const { W, ivan, rec } = await stand();
  for (const e of ['ok', 'A', '5', 'lol 🔥', '🔥🔥🔥🔥🔥🔥🔥🔥🔥', '<b>', 7]) {
    const r = await W.call('POST', 'messages/react', { id: rec, emoji: e }, ivan);
    is([r.status, r.data.error], [400, 'react.emoji'], JSON.stringify(e));
  }
  for (const e of ['❤️', '👍🏽', '👨‍👩‍👧', '🇺🇦']) is((await W.call('POST', 'messages/react', { id: rec, emoji: e }, ivan)).status, 200, e);
  is((await W.call('POST', 'messages/react', { id: '', emoji: '🔥' }, ivan)).data.error, 'react.id');
  is((await W.call('POST', 'messages/react', { id: 'nope', emoji: '🔥' }, ivan)).status, 404);
  is((await W.call('POST', 'messages/react', { id: rec, emoji: '🔥' })).status, 401, 'no session');
});

t('a message I reported is out of my reach: I cannot react to it, and the other person\'s message stays as it was', async () => {
  const { W, ivan, dm, rec } = await stand();
  const rp = await W.call('POST', 'reports', { kind: 'message', id: rec, reason: 'spam' }, ivan);
  ok(rp.status === 200, 'report: ' + rp.status + ' ' + JSON.stringify(rp.data));
  const r = await W.call('POST', 'messages/react', { id: rec, emoji: '🔥' }, ivan);
  is([r.status, r.data.error], [404, 'react.gone']);
  is(W.DB.db.prepare('SELECT COUNT(*) c FROM reactions').get().c, 0);
  is((await W.call('POST', 'messages/react', { id: rec, emoji: '👍' }, dm)).status, 200, 'its author still can');
});

t('a block refuses a reaction even where a friends row was left behind', async () => {
  const { W, ivan, dm, rec } = await stand();
  /* the block written straight into the table, the friendship left as it was:
     the server must not lean on the block having ended the friendship */
  W.DB.db.prepare('INSERT INTO blocks (user_id, blocked_id, created_at) VALUES (?, ?, ?)').run(ivan.id, dm.id, Date.now());
  for (const who of [dm, ivan]) {
    const r = await W.call('POST', 'messages/react', { id: rec, emoji: '🔥' }, who);
    is([r.status, r.data.error], [403, 'react.friends'], who.handle);
  }
  is(W.DB.db.prepare('SELECT COUNT(*) c FROM reactions').get().c, 0);
});

t('a suspended account cannot react, as it cannot write a message', async () => {
  const { W, dm, rec } = await stand();
  W.DB.db.prepare("INSERT INTO mod_actions (id, user_id, action, reason, created_at, until) VALUES ('s1', ?, 'suspend', 'spam', ?, ?)")
    .run(dm.id, Date.now(), Date.now() + 7 * 86400000);
  const r = await W.call('POST', 'messages/react', { id: rec, emoji: '🔥' }, dm);
  is([r.status, r.data.error], [403, 'mod.suspended']);
  is(W.DB.db.prepare('SELECT COUNT(*) c FROM reactions').get().c, 0);
});

t('reactions are rate-limited: 120 an hour per person, the 121st is refused, a friend is not held by it', async () => {
  const { W, ivan, dm, rec, wow } = await stand();
  const base = Date.now() - 3600000;   // every answer older than the last, so each one is a real write
  for (let i = 0; i < 120; i++) {
    const r = await W.call('POST', 'messages/react', { id: i % 2 ? rec : wow, emoji: i % 3 ? '🔥' : '👍', at: base + i }, ivan);
    if (r.status !== 200) throw new Error('reaction ' + (i + 1) + ': ' + r.status + ' ' + JSON.stringify(r.data));
  }
  const over = await W.call('POST', 'messages/react', { id: rec, emoji: '😂' }, ivan);
  is([over.status, over.data.error], [429, 'react.many']);
  is(await seen(W, dm, 'ivan', rec), [['ivan', '🔥', false]], 'the refused one changed nothing');
  is((await W.call('POST', 'messages/react', { id: rec, emoji: '👍' }, dm)).status, 200, 'Dmytro has his own allowance');
  /* an hour later the allowance is back */
  W.DB.db.prepare("UPDATE social_hits SET at = at - 3600001 WHERE kind = 'react'").run();
  is((await W.call('POST', 'messages/react', { id: rec, emoji: '😂' }, ivan)).status, 200, 'after an hour');
});

t('erasing an account takes its reactions and the reactions on its messages; the bystander\'s other reactions stay', async () => {
  const { W, ivan, dm, ol, rec, wow } = await stand();
  await W.call('POST', 'messages', { to: 'olena', body: 'Gym at 6?' }, ivan);
  const ow = (await W.call('GET', 'messages?with=olena', undefined, ivan)).data.messages[0].id;
  await W.call('POST', 'messages/react', { id: rec, emoji: '🔥' }, ivan);
  await W.call('POST', 'messages/react', { id: wow, emoji: '😂' }, dm);
  await W.call('POST', 'messages/react', { id: ow, emoji: '👍' }, ol);
  await W.call('POST', 'account/erase/request', {}, dm);
  const r = await W.call('POST', 'account/erase', { code: W.code() }, dm);
  ok(r.status === 200, 'erase: ' + r.status + ' ' + JSON.stringify(r.data));
  const left = W.DB.db.prepare('SELECT message_id, user_id FROM reactions').all();
  is(left, [{ message_id: ow, user_id: ol.id }], 'what is left');
});

(async () => {
  for (const [n, f] of T) {
    try { await f(); console.log('PASS ' + n); pass++ } catch (e) { console.log('FAIL ' + n + ': ' + e.message); fail++ }
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
