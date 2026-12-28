/* Pro given to someone else (worker/gift.js), through the real Worker and the real schema.sql.

   The prices are worked out by hand from Ivan's rule (28 Dec) on the Norway Pro he set the same day, 129 kr a month
   and 990 a year: the first month the monthly price, each next month the same share r cheaper, the r that makes 12
   months cost exactly the yearly price, (1 − r^12) / (1 − r) = 990 / 129 = 7.67442 → r = 0.913970 (bisection):
     3 months  129 × (1 − r^3) / (1 − r)  = 129 × 2.74931  = 354.66 → 355 kr
     6 months  129 × (1 − r^6) / (1 − r)  = 129 × 4.84834  = 625.44 → 625 kr
     12 months                                             = 990 kr
     24 months 990 + 12 × 990/12                           = 1980 kr
   The dates of opening come from a calendar.        node test/worker-gift.test.js */
const path = require('path'), fs = require('fs'), vm = require('vm');
const { boot, ROOT } = require('./worker-harness.js');
let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++ } catch (e) { console.log('FAIL ' + n + ': ' + (e && e.message)); fail++ } }
function ok(c, m) { if (!c) throw new Error(m || 'not true') }
function is(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m ? m + ':' : '') + ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)) }
const DAY = 864e5;

(async () => {
  const G = await import(path.join(ROOT, 'worker/gift.js'));
  /* the page's copy of the rule (domain/gift.js), run as the page runs it */
  const ctx = {}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(ROOT, 'public/js/domain/gift.js'), 'utf8') + ';this.giftTotal=giftTotal', ctx);

  await t('the price of a gift follows the rule, worked out by hand', () => {
    is([1, 3, 6, 12, 24].map(n => G.giftPrice(n) / 100), [129, 355, 625, 990, 1980]);
    is([0, 25, 1.5 && 0.5, -3].map(n => G.giftPrice(n)), [null, null, null, null], 'a length outside 1–24 months has no price');
  });
  await t('a longer gift never costs less than a shorter one, and after a year never less than Pro for oneself', () => {
    for (let n = 2; n <= 24; n++) ok(G.giftPrice(n) > G.giftPrice(n - 1), n + ' months is not more than ' + (n - 1));
    ok(G.giftPrice(24) >= G.giftPrice(12) + 99000 - 100, 'a second year costs less than the yearly plan');
  });
  await t('a gifted year costs exactly the yearly plan, in every currency, and each month is cheaper than the one before', () => {
    // Norway 129/990 worked out by hand (r = 0.91397 from 1 + r + … + r^11 = 990/129): 3 → 355, 6 → 625, 12 → 990, 24 → 1980
    const no = { month: 12900, year: 99000 };
    is([1, 3, 6, 12, 24].map(n => G.giftPrice(n, no) / 100), [129, 355, 625, 990, 1980]);
    for (const p of [no, { month: 21900, year: 169000 }, { month: 8900, year: 64900 }, { month: 1299, year: 9999 }]) {
      is(Math.abs(G.giftPrice(12, p) - p.year) <= 50, true, 'a year of ' + p.month + ' is not the yearly ' + p.year);
      for (let n = 2; n <= 12; n++) ok(G.giftPrice(n, p) - G.giftPrice(n - 1, p) <= G.giftPrice(n - 1, p) - (n > 2 ? G.giftPrice(n - 2, p) : 0) + 100, 'month ' + n + ' of ' + p.month + ' costs more than the one before');
      for (let n = 1; n <= 24; n++) is(ctx.giftTotal(n, p), G.giftPrice(n, p), n + ' months at ' + p.month);
    }
    is(G.giftPrice(3, { month: 8900, year: null }), 26700, 'with no yearly price every month costs the monthly price');
  });
  await t('the page shows the same price the server charges, for every length', () => {
    for (let n = 1; n <= 24; n++) is(ctx.giftTotal(n, { month: 12900, year: 99000 }), G.giftPrice(n), n + ' months');
  });

  const W = await boot();
  const db = W.DB.db;
  const ann = W.user('ann', 'Ann'), bo = W.user('bo', 'Bo'), eve = W.user('eve', 'Eve');
  await W.call('POST', 'friends/request', { handle: 'bo' }, ann); await W.call('POST', 'friends/respond', { handle: 'ann', accept: true }, bo);
  const put = (o) => { const id = 'g' + Math.random().toString(36).slice(2); const now = Date.now();
    db.prepare(`INSERT INTO pro_gifts (id, giver_id, to_user, to_mail, claim, months, price_minor, currency, occasion, words, lang, status, send_at, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(id, o.from.id, o.to ? o.to.id : null, null, o.claim || null, o.months || 3, G.giftPrice(o.months || 3), 'NOK', o.occasion || 'bday', o.words || 'Go!', 'en', o.status || 'paid', o.at || now - 1000, o.created || now, now);
    return id; };

  await t('nobody signed out reaches a gift route', async () => {
    for (const [m, p] of [['GET', 'gift/inbox'], ['POST', 'gift/create'], ['POST', 'gift/open'], ['POST', 'gift/claim']]) is((await W.call(m, p, m === 'GET' ? undefined : {})).status, 401, p);
  });
  await t('an order is checked whole: length, occasion, who', async () => {
    const c = b => W.call('POST', 'gift/create', Object.assign({ to: { handle: 'bo' }, months: 3, occasion: 'bday', words: 'Go!' }, b), ann);
    is((await c({ months: 25 })).data.error, 'gift.months'); is((await c({ months: 0 })).data.error, 'gift.months');
    is((await c({ occasion: 'party' })).data.error, 'gift.occasion');
    is((await c({ to: {} })).data.error, 'gift.to'); is((await c({ to: { email: 'not-an-address' } })).data.error, 'gift.to');
    is((await c({ send_at: Date.now() + 400 * DAY })).data.error, 'gift.when');
  });
  await t('a stranger, oneself and nobody are one answer: not a friend', async () => {
    const c = h => W.call('POST', 'gift/create', { to: { handle: h }, months: 3, occasion: 'any' }, ann);
    is((await c('eve')).data.error, 'gift.friend'); is((await c('ann')).data.error, 'gift.friend'); is((await c('nobody-here')).data.error, 'gift.friend');
  });
  await t('a correct order is not sold before payments are connected, and its price is the server’s', async () => {
    const r = await W.call('POST', 'gift/create', { to: { handle: 'bo' }, months: 6, occasion: 'xmas', words: 'Merry' }, ann);
    is([r.status, r.data.error, r.data.price], [503, 'gift.soon', 62500]);
    const m = await W.call('POST', 'gift/create', { to: { email: 'Friend@Example.com' }, months: 12, occasion: 'ny' }, ann);
    is([m.data.error, m.data.price], ['gift.soon', 99000]);
    is(db.prepare('SELECT COUNT(*) AS n FROM pro_gifts').get().n, 0, 'a gift row was written with nothing paid');
  });

  await t('the receiver sees the gift; the giver sees it as given; a stranger sees nothing', async () => {
    const id = put({ from: ann, to: bo, months: 3, words: 'For the new records' });
    const b = (await W.call('GET', 'gift/inbox', undefined, bo)).data;
    is(b.got.map(g => [g.id, g.months, g.words, g.from.handle]), [[id, 3, 'For the new records', 'ann']]);
    const a = (await W.call('GET', 'gift/inbox', undefined, ann)).data;
    is([a.got.length, a.gave.map(g => [g.id, g.to.handle, g.status])], [0, [[id, 'bo', 'paid']]]);
    const e = (await W.call('GET', 'gift/inbox', undefined, eve)).data;
    is([e.got, e.gave], [[], []]);
    is((await W.call('POST', 'gift/open', { id }, eve)).data.error, 'gift.none', 'a stranger opened someone else’s gift');
    is((await W.call('POST', 'gift/open', { id }, ann)).data.error, 'gift.none', 'the giver opened the gift');
  });
  await t('a gift handed over later is not in the inbox and cannot be opened yet', async () => {
    const id = put({ from: ann, to: bo, at: Date.now() + 5 * DAY });
    ok(!(await W.call('GET', 'gift/inbox', undefined, bo)).data.got.some(g => g.id === id));
    is((await W.call('POST', 'gift/open', { id }, bo)).data.error, 'gift.none');
  });
  await t('an unpaid gift is never Pro', async () => {
    const id = put({ from: ann, to: bo, status: 'unpaid' });
    is((await W.call('POST', 'gift/open', { id }, bo)).data.error, 'gift.none');
  });

  await t('opening gives Pro for the months, once, however often it is tapped', async () => {
    const W2 = await boot({ env: { PRO_LAUNCH: new Date(Date.now() - 400 * DAY).toISOString().slice(0, 10) } });
    for (let i = 1; i <= 30; i++) W2.DB.db.prepare('INSERT INTO users (id, email, handle, created_at) VALUES (?,?,?,?)').run('seat' + i, 'seat' + i + '@example.no', 'seat' + i, 0);
    const a = W2.user('ann2', 'Ann'), b = W2.user('bo2', 'Bo');
    W2.DB.db.prepare('UPDATE users SET created_at = ? WHERE id IN (?, ?)').run(Date.now() - 300 * DAY, a.id, b.id);
    const now = Date.now(), id = 'gopen1';
    W2.DB.db.prepare(`INSERT INTO pro_gifts (id, giver_id, to_user, months, price_minor, currency, occasion, status, send_at, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(id, a.id, b.id, 3, 24100, 'NOK', 'bday', 'paid', now - 1000, now, now);
    is((await W2.call('GET', 'billing/me', undefined, b)).data.pro, false, 'Bo had Pro before the gift');
    const [r1, r2] = await Promise.all([W2.call('POST', 'gift/open', { id }, b), W2.call('POST', 'gift/open', { id }, b)]);
    ok(r1.data.ok && r2.data.ok, JSON.stringify([r1.data, r2.data]));
    is(W2.DB.db.prepare("SELECT COUNT(*) AS n FROM billing_subs WHERE source = 'friend' AND ext_id = ?").get(id).n, 1, 'two rows of Pro');
    const d = new Date(r1.data.from), want = new Date(d); want.setUTCMonth(d.getUTCMonth() + 3);
    ok(Math.abs(r1.data.until - want.getTime()) < 4 * DAY, 'three months from opening');
    const me = (await W2.call('GET', 'billing/me', undefined, b)).data;
    is([me.pro, me.source], [true, 'friend']);
    is((await W2.call('GET', 'gift/inbox', undefined, b)).data.got, [], 'an opened gift is still waiting');
    /* a second gift on top starts where the first ends */
    W2.DB.db.prepare(`INSERT INTO pro_gifts (id, giver_id, to_user, months, price_minor, currency, occasion, status, send_at, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run('gopen2', a.id, b.id, 1, 8900, 'NOK', 'any', 'paid', now - 1000, now, now);
    const r3 = await W2.call('POST', 'gift/open', { id: 'gopen2' }, b);
    is(r3.data.from, r1.data.until, 'the second gift does not start after the first');
  });

  await t('the letter’s link: a right token gives the gift to whoever opened it, a wrong one nothing', async () => {
    const tok = 'ab'.repeat(20), hash = require('crypto').createHash('sha256').update('gift-claim:' + tok).digest('hex');
    const id = put({ from: ann, to: null, claim: hash });
    is((await W.call('POST', 'gift/claim', { token: 'cd'.repeat(20) }, eve)).data.error, 'gift.none');
    is((await W.call('POST', 'gift/claim', { token: tok }, ann)).data.error, 'gift.none', 'the giver claimed their own gift');
    is((await W.call('POST', 'gift/claim', { token: tok }, eve)).data, { ok: true, id });
    is((await W.call('POST', 'gift/claim', { token: tok }, bo)).data.error, 'gift.none', 'a second account took a claimed gift');
    ok((await W.call('GET', 'gift/inbox', undefined, eve)).data.got.some(g => g.id === id));
  });
  await t('a letter not opened in 12 months has expired', async () => {
    const tok = 'ef'.repeat(20), hash = require('crypto').createHash('sha256').update('gift-claim:' + tok).digest('hex');
    put({ from: ann, to: null, claim: hash, created: Date.now() - 370 * DAY });
    is((await W.call('POST', 'gift/claim', { token: tok }, eve)).data.error, 'gift.none');
  });
  await t('the gift routes are counted against the billing limit', async () => {
    const { routeTable } = require('./worker-route-table.js');
    const rs = routeTable().filter(r => typeof r.path === 'string' && r.path.startsWith('gift/'));
    is(rs.map(r => [r.path, r.auth, r.rate]).sort(), [['gift/claim', 'user', 'billing'], ['gift/create', 'user', 'billing'], ['gift/inbox', 'user', null], ['gift/open', 'user', 'billing']]);
  });

  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1) });
