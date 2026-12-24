/* OVERHUMAN — Wahoo, Polar and Hammerhead on the real Worker and the real schema.

   The services are stood in by a mock that answers the endpoints their own
   documentation gives (docs/links.md), and refuses what they would refuse:
   a wrong secret, a spent refresh token, a missing bearer. Signatures are
   worked out here with node:crypto, not with the Worker's code.

     node test/worker-links.test.js
*/
const H = require('./worker-harness.js'), crypto = require('crypto');
let pass = 0, fail = 0;
async function t(n, f) { try { await f(); pass++; console.log('PASS ' + n); } catch (e) { fail++; console.log('FAIL ' + n + ': ' + e.message); } }
function is(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b)); }
function ok(c, m) { if (!c) throw new Error(m || 'not true'); }

const ALL = ['wahoo', 'polar', 'hammerhead'];
const ENV = { LINKS_TOKEN_KEY: Buffer.alloc(32, 9).toString('base64') };
ALL.forEach(p => { ENV[p.toUpperCase() + '_CLIENT_ID'] = p + '-id'; ENV[p.toUpperCase() + '_CLIENT_SECRET'] = p + '-secret'; ENV[p.toUpperCase() + '_HOOK_SECRET'] = p + '-hook'; });
const J = (o, s) => new Response(JSON.stringify(o), { status: s || 200, headers: { 'content-type': 'application/json' } });
const FIT = Buffer.from([14, 32, 84, 8, 0, 0, 0, 0, 46, 70, 73, 84, 0, 0]);

/* The services. code "anna" signs in the service's user "x-anna". */
const S = { log: [], live: new Set(), spent: new Set(), down: false, n: 0, dead: false };
async function net(url, init) {
  url = String(url); init = init || {}; const h = new Headers(init.headers || {}), m = init.method || 'GET', f = new URLSearchParams(String(init.body || ''));
  S.log.push(m + ' ' + url); if (S.down) return J({}, 503);
  const grant = (idOk, extra) => {
    if (!idOk) return J({ error: 'invalid_client' }, 401);
    let who = f.get('code');
    if (f.get('grant_type') === 'refresh_token') { const r = f.get('refresh_token'); if (S.spent.has(r) || S.dead) return J({ error: 'invalid_grant' }, 400); S.spent.add(r); who = r.split('.')[1]; }
    const k = ++S.n, at = 'at.' + who + '.' + k; S.live.add(at);
    return J(Object.assign({ access_token: at, refresh_token: 'rt.' + who + '.' + k, expires_in: 7200 }, extra(who)));
  };
  if (url === 'https://api.wahooligan.com/oauth/token') return grant(f.get('client_id') === 'wahoo-id' && f.get('client_secret') === 'wahoo-secret', () => ({}));
  if (url === 'https://polarremote.com/v2/oauth2/token') return grant(h.get('authorization') === 'Basic ' + Buffer.from('polar-id:polar-secret').toString('base64'), w => ({ x_user_id: 'x-' + w, refresh_token: undefined, expires_in: 315359999 }));
  if (url === 'https://api.hammerhead.io/v1/auth/oauth/token') return grant(f.get('client_id') === 'hammerhead-id' && f.get('client_secret') === 'hammerhead-secret', w => ({ user_id: 'x-' + w }));
  if (url === 'https://api.hammerhead.io/v1/auth/oauth/deauthorize') return S.live.delete(f.get('token')) ? J({}) : J({}, 400);
  if (url === 'https://cdn.example/w.fit') return new Response(FIT);
  const at = (h.get('authorization') || '').replace('Bearer ', ''), who = at.split('.')[1];
  if (!S.live.has(at)) return J({ error: 'unauthorized' }, 401);
  const u = new URL(url), p = u.origin + u.pathname, W = 'https://api.wahooligan.com/v1', P = 'https://www.polaraccesslink.com/v3', K = 'https://api.hammerhead.io/v1/api';
  if (p === W + '/user') return J({ id: 'x-' + who });
  if (p === W + '/workouts') return J({ workouts: [{ id: 11, starts: '2026-12-01T10:00:00Z', workout_summary: { id: 1 } }, { id: 12, starts: '2999-01-01T10:00:00Z', workout_summary: null }] });
  if (/\/workouts\/\d+\/workout_summary$/.test(p)) return J({ file: { url: 'https://cdn.example/w.fit' } });
  if (p === W + '/permissions' && m === 'DELETE') { S.live.delete(at); return J({}); }
  if (p === P + '/users' && m === 'POST') return JSON.parse(init.body)['member-id'] ? J({}) : J({}, 400);
  if (p === P + '/users/x-' + who && m === 'DELETE') { S.live.delete(at); return new Response(null, { status: 204 }); }
  if (p === P + '/exercises') return J([{ id: 'pEx1' }]);
  if (p === K + '/activities') return J({ data: [{ id: 'h.1' }] });
  if (p === P + '/exercises/pEx1/fit' || p === K + '/activities/h.1/file') return new Response(FIT);
  return J({}, 404);
}
const FIRST = { wahoo: '11', polar: 'pEx1', hammerhead: 'h.1' };

(async () => {
  const W = await H.boot({ env: ENV, net }), q = (s, ...a) => W.DB.db.prepare(s).all(...a);
  const start = (p, who) => W.call('POST', 'links/' + p + '/connect', {}, who);
  const pin = r => (r.headers.get('set-cookie') || '').split(';')[0];
  const back = (p, r, code, cookie) => W.call('GET', 'links/' + p + '/callback?state=' + new URL(r.data.url).searchParams.get('state') + (code ? '&code=' + code : '&error=access_denied'), undefined, null, { cookie: cookie == null ? pin(r) : cookie });
  const link = async (p, who, code) => (await back(p, await start(p, who), code)).headers.get('location');
  const status = async (p, who) => (await W.call('GET', 'links/status', undefined, who)).data.links.find(l => l.id === p);
  const sign = (p, body, enc) => ({ [p === 'polar' ? 'polar-webhook-signature' : 'x-hmac-signature']: crypto.createHmac('sha256', p + '-hook').update(body).digest(enc || 'hex') });
  const notice = (p, code, id) => JSON.stringify(p === 'wahoo' ? { event_type: 'workout_summary', webhook_token: 'wahoo-hook', user: { id: 'x-' + code }, workout_summary: { workout: { id } } }
    : p === 'polar' ? { event: 'EXERCISE', user_id: 'x-' + code, entity_id: id } : { userId: 'x-' + code, activityId: id });

  await t('without keys a service is not ready and cannot be connected', async () => {
    const keep = ENV.POLAR_CLIENT_SECRET, a = W.user('nokeys'); W.env.POLAR_CLIENT_SECRET = '';
    is([(await status('polar', a)).ready, (await status('wahoo', a)).ready], [false, true]);
    is((await start('polar', a)).status, 503); is((await W.call('POST', 'links/polar/hook', '{}')).status, 404);
    W.env.POLAR_CLIENT_SECRET = keep;
  });
  await t('Polar\'s webhook can be made: its ping is answered before the signing key exists, a workout is not, and no other service answers', async () => {
    const keep = W.env.POLAR_HOOK_SECRET, wk = W.env.WAHOO_HOOK_SECRET; W.env.POLAR_HOOK_SECRET = W.env.WAHOO_HOOK_SECRET = '';
    try {
      const ping = JSON.stringify({ timestamp: '2019-01-11T08:25:10.02Z', event: 'PING' });     // the documentation's own example
      is((await W.call('POST', 'links/polar/hook', ping)).status, 200, 'ping');
      is((await W.call('POST', 'links/polar/hook', JSON.stringify({ event: 'EXERCISE', user_id: 'x', entity_id: 'y' }))).status, 404, 'a workout nobody can prove');
      is((await W.call('POST', 'links/wahoo/hook', ping)).status, 404, 'Wahoo');
    } finally { W.env.POLAR_HOOK_SECRET = keep; W.env.WAHOO_HOOK_SECRET = wk; }
    is((await W.call('POST', 'links/polar/hook', JSON.stringify({ event: 'PING' }))).status, 401, 'with the key set an unsigned ping is refused');
  });
  await t('an unknown service is not a route', async () => is((await W.call('POST', 'links/strava/connect', {}, W.user('unk'))).status, 404));

  for (const p of ALL) {
    const a = W.user('a' + p), b = W.user('b' + p), code = 'ann' + p;
    await t(p + ': connected after approval, and the tokens are not readable in the database', async () => {
      is(await link(p, a, code), '/?link=' + p + '&s=connected');
      is([(await status(p, a)).on, (await status(p, b)).on], [true, false]);
      const row = JSON.stringify(q('SELECT * FROM link_accounts WHERE service = ?', p)); ok(row.includes('x-' + code) && !row.includes('at.' + code) && !row.includes('rt.' + code), row);
    });
    await t(p + ': the first look brings earlier workouts, the file arrives whole, and a taken one is not offered again', async () => {
      const l = await W.call('GET', 'links/' + p + '/waiting', undefined, a); is(l.data, { ids: [FIRST[p]] });
      const r = await W.fetchRaw(new Request('https://overhuman.app/api/links/' + p + '/file/' + FIRST[p], { headers: { authorization: 'Bearer ' + a.token } }));
      is(r.status, 200); ok(Buffer.from(await r.arrayBuffer()).equals(FIT), 'the bytes changed');
      is((await W.call('POST', 'links/' + p + '/taken', { ids: [FIRST[p]] }, a)).status, 200);
      is((await W.call('GET', 'links/' + p + '/waiting', undefined, a)).data, { ids: [] });
    });
    await t(p + ': another person cannot fetch that workout', async () => {
      is((await W.call('GET', 'links/' + p + '/file/' + FIRST[p], undefined, b)).status, 409, 'not connected');
      is(await link(p, b, 'bob' + p), '/?link=' + p + '&s=connected');
      is((await W.call('GET', 'links/' + p + '/file/' + FIRST[p], undefined, b)).status, 404, 'connected, but not theirs');
    });
    await t(p + ': a proven notice adds the workout once, for its owner only; an unproven one does nothing', async () => {
      const body = notice(p, code, 'new7'), good = p === 'wahoo' ? {} : sign(p, body);
      const bad = p === 'wahoo' ? body.replace('wahoo-hook', 'guess') : body;
      is((await W.call('POST', 'links/' + p + '/hook', bad, null, p === 'wahoo' ? {} : sign(p, body + ' '))).status, 401);
      is((await W.call('POST', 'links/' + p + '/hook', bad)).status, 401, 'nothing signed');
      is((await status(p, a)).waiting, 0);
      for (let i = 0; i < 2; i++) is((await W.call('POST', 'links/' + p + '/hook', body, null, good)).status, 200);
      is([(await status(p, a)).waiting, q("SELECT COUNT(*) n FROM link_waiting WHERE ext_id = 'new7' AND service = ?", p)[0].n], [1, 1]);
    });
    await t(p + ': the same ' + p + ' account cannot be linked to a second person', async () => is(await link(p, W.user('c' + p), code), '/?link=' + p + '&s=taken'));
    await t(p + ': disconnecting tells the service and leaves nothing here', async () => {
      const live = [...S.live].filter(x => x.includes('.' + code + '.')).length; ok(live > 0);
      is((await W.call('POST', 'links/' + p + '/disconnect', {}, a)).status, 200);
      ok([...S.live].filter(x => x.includes('.' + code + '.')).length < live, 'the service was not told');
      ['link_accounts', 'link_waiting', 'link_flow'].forEach(tb => is(q('SELECT * FROM ' + tb + ' WHERE user_id = ? AND service = ?', a.id, p), [], tb));
      is((await W.call('POST', 'links/' + p + '/hook', notice(p, code, 'late'), null, p === 'wahoo' ? {} : sign(p, notice(p, code, 'late')))).status, 200);
      is(q("SELECT * FROM link_waiting WHERE ext_id = 'late'"), []);
    });
  }

  await t('Hammerhead\'s signature is read in base64 too', async () => {
    const b = notice('hammerhead', 'bobhammerhead', 'b64'); is((await W.call('POST', 'links/hammerhead/hook', b, null, sign('hammerhead', b, 'base64'))).status, 200);
  });
  await t('an approval opened in another browser, used twice, or refused links nothing', async () => {
    const d = W.user('dd'), r = await start('wahoo', d);
    is((await back('wahoo', r, 'dd', '')).headers.get('location'), '/?link=wahoo&s=expired', 'no cookie');
    is((await back('polar', r, 'dd')).headers.get('location'), '/?link=polar&s=expired', 'another service');
    is((await back('wahoo', r, '')).headers.get('location'), '/?link=wahoo&s=denied');
    is((await back('wahoo', r, 'dd')).headers.get('location'), '/?link=wahoo&s=expired', 'second use');
    is((await status('wahoo', d)).on, false);
  });
  await t('an old token is renewed and the new pair is kept', async () => {
    const e = W.user('ee'); await link('wahoo', e, 'ee');
    for (let i = 0; i < 2; i++) {
      W.DB.db.prepare('UPDATE link_accounts SET access_exp = 1, listed_at = NULL WHERE user_id = ?').run(e.id);
      is((await W.call('GET', 'links/wahoo/waiting', undefined, e)).data, { ids: ['11'] }, 'round ' + i);
    }
  });
  await t('a service that is down loses nothing; a link taken back there is said as lost', async () => {
    const f = W.user('ff'); await link('wahoo', f, 'ff');
    S.down = true; is((await W.call('GET', 'links/wahoo/waiting', undefined, f)).data, { ids: [] });
    is(q('SELECT listed_at FROM link_accounts WHERE user_id = ?', f.id)[0].listed_at, null, 'asked again next time');
    S.down = false; is((await status('wahoo', f)).on, true);
    [...S.live].filter(x => x.includes('.ff.')).forEach(x => S.live.delete(x));
    is((await W.call('GET', 'links/wahoo/waiting', undefined, f)).status, 409);
    const s = await status('wahoo', f); is([s.on, s.lost], [false, true]);
    is(await link('wahoo', f, 'ff'), '/?link=wahoo&s=connected'); is((await status('wahoo', f)).lost, false);
  });
  await t('deleting the account tells the service and removes the link', async () => {
    const g = W.user('gg'); await link('hammerhead', g, 'gg');
    await (await import('../worker/account.js')).eraseUser(W.env, { id: g.id, email: 'gg@example.no', handle: 'gg' });
    is(q('SELECT * FROM link_accounts WHERE user_id = ?', g.id), []); ok(![...S.live].some(x => x.includes('.gg.')), 'the token still works at the service');
  });

  /* Ivan, 22 Dec: the free plan holds 2 other services, Garmin never counts (worker/billing.js). */
  await t('the free plan holds 2 services, Wahoo not counted; the third is refused before and after the approval page', async () => {
    const u = W.user('plan'), day = 864e5, keep = [W.env.PRO_LAUNCH, W.env.PRO_SPLIT];
    W.DB.db.prepare('UPDATE users SET created_at = ? WHERE id = ?').run(Date.now() - 400 * day, u.id);
    const held = async () => (await W.call('GET', 'links/status', undefined, u)).data.services.sort();
    /* Another app that reads the account, connected the way worker/mcp.js keeps one. */
    const app = (id, name) => { W.DB.db.prepare('INSERT INTO mcp_grants (id, user_id, client_id, client_name, created_at) VALUES (?,?,?,?,1)').run('g' + id, u.id, id, name);
      W.DB.db.prepare("INSERT INTO mcp_tokens (hash, grant_id, user_id, kind, expires_at) VALUES (?,?,?,'refresh',?)").run('h' + id, 'g' + id, u.id, Date.now() + day); };
    W.env.PRO_LAUNCH = new Date(Date.now() - 500 * day).toISOString().slice(0, 10); W.env.PRO_SPLIT = '1';
    try {
      app('c1', 'Claude');
      const late = await start('hammerhead', u); is(late.status, 200, 'the second has room');
      is(await link('polar', u, 'plan'), '/?link=polar&s=connected'); is(await held(), ['claude', 'polar']);
      is((await back('hammerhead', late, 'plan')).headers.get('location'), '/?link=hammerhead&s=plan', 'the page was opened while there was room');
      const no = await start('hammerhead', u); is([no.status, no.data.error], [402, 'links.plan']);
      is((await start('polar', u)).status, 200, 'connecting again one that is on');
      is((await W.call('GET', 'claude/grants', undefined, u)).data.services.sort(), ['claude', 'polar'], 'the same list for Claude');
      /* Wahoo's agreement: nothing may be charged for its connection (docs/legal/connection-terms.md). */
      is(await link('wahoo', u, 'plan'), '/?link=wahoo&s=connected', 'Wahoo connects when the plan is full'); is(await held(), ['claude', 'polar'], 'and is not counted');
      is([(await status('wahoo', u)).free, (await status('polar', u)).free], [true, false]);
      W.DB.db.prepare("UPDATE link_accounts SET lost_at = 1 WHERE user_id = ? AND service = 'polar'").run(u.id);
      is(await held(), ['claude'], 'one that dropped us is not on'); is(await link('hammerhead', u, 'plan'), '/?link=hammerhead&s=connected');
      is(await link('polar', u, 'plan'), '/?link=polar&s=connected', 'and coming back is not one more');
    } finally { [W.env.PRO_LAUNCH, W.env.PRO_SPLIT] = keep; }
  });

  /* docs/legal/connection-terms.md: Wahoo's agreement on deleting, on third parties and on charging. */
  const stateOf = u => { const r = q('SELECT data FROM user_state_parts WHERE user_id = ? ORDER BY part', u.id); return JSON.parse(r.map(x => x.data).join('')); };
  const keep = async (u, st) => { const m = q('SELECT rev FROM user_state WHERE user_id = ?', u.id)[0], r = await W.call('POST', 'state', { base: m ? m.rev : 0, enc: 'json', data: JSON.stringify(st) }, u); is(r.status, 200, JSON.stringify(r.data)); };
  const cron = async () => { const ps = [], w = (await import(require('path').join(H.ROOT, 'worker/index.js'))).default; await w.scheduled({}, W.env, { waitUntil: x => ps.push(x) }); await Promise.all(ps); };
  const RIDES = () => ({ v: 2, activities: [
    { id: 'w1', date: '2026-12-01', type: 'bike', dur: 60, source: 'file', ext: 'file:1', via: 'wahoo' },
    { id: 'g1', date: '2026-12-02', type: 'bike', dur: 50, hr: 140, pw: 210, source: 'garmin', ext: 'garmin:2', srcs: [{ ext: 'file:2', app: 'Wahoo', via: 'wahoo', keys: ['pw'] }, { ext: 'file:9', app: 'Zwift' }] },
    { id: 'p1', date: '2026-12-03', type: 'run', dur: 30, source: 'file', ext: 'file:3', via: 'polar' },
    { id: 'h1', date: '2026-12-04', type: 'run', dur: 20, source: 'file', ext: 'file:4' }] });
  const AFTER = [['g1', null, 140, ['file:9']], ['p1', undefined, undefined, undefined], ['h1', undefined, undefined, undefined]].map(x => JSON.stringify(x));
  const seen = u => stateOf(u).activities.map(a => JSON.stringify([a.id, a.pw, a.hr, a.srcs && a.srcs.map(s => s.ext)]));
  await t('Wahoo disconnected: its workouts leave the account\'s copy with a tombstone, what it filled in goes, everything else stays', async () => {
    const u = W.user('drop1'); await link('wahoo', u, 'drop1'); await keep(u, RIDES());
    is((await W.call('POST', 'links/wahoo/disconnect', {}, u)).status, 200);
    is(seen(u), AFTER); ok(stateOf(u).gone['act:w1'] > 0, 'tombstone'); is((await status('wahoo', u)).on, false);
  });
  await t('Polar disconnected: its workouts stay', async () => {
    const u = W.user('drop2'); await link('polar', u, 'drop2'); await keep(u, RIDES());
    await W.call('POST', 'links/polar/disconnect', {}, u); is(stateOf(u).activities.length, 4);
  });
  await t('access ended on Wahoo\'s side: a week to connect again, then the hourly run deletes', async () => {
    const u = W.user('drop3'), id = u.id; await link('wahoo', u, 'drop3'); await keep(u, RIDES());
    const lost = d => W.DB.db.prepare("UPDATE link_accounts SET access_enc = NULL, refresh_enc = NULL, lost_at = ? WHERE user_id = ? AND service = 'wahoo'").run(Date.now() - d * 86400e3, id);
    lost(6); await cron(); is([stateOf(u).activities.length, (await status('wahoo', u)).lost, (await status('wahoo', u)).lostAt > 0], [4, true, true], 'six days');
    lost(8); await cron(); is(seen(u), AFTER, 'eight days'); is([(await status('wahoo', u)).lost, (await status('wahoo', u)).on], [false, false]);
  });
  await t('Wahoo asks to erase: one person by id, or everyone, and nobody connects meanwhile', async () => {
    const a = W.user('er1'), b = W.user('er2'); await link('wahoo', a, 'er1'); await link('wahoo', b, 'er2'); await keep(a, RIDES()); await keep(b, RIDES());
    try {
      W.env.WAHOO_ERASE = 'x-er1'; await cron(); is([seen(a), stateOf(b).activities.length], [AFTER, 4], 'one');
      W.env.WAHOO_ERASE = 'all'; is((await start('wahoo', a)).status, 503);
      for (let i = 0; i < 10 && q("SELECT 1 FROM link_accounts WHERE service = 'wahoo'").length; i++) await cron();
      is([seen(b), q("SELECT COUNT(*) AS n FROM link_accounts WHERE service = 'wahoo'")[0].n], [AFTER, 0], 'all');
    } finally { delete W.env.WAHOO_ERASE; }
  });
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
