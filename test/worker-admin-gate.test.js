/* The owner's admin panel, server side (worker/admin.js, docs/team/specs/admin-panel.md;
   Ivan, 14 Dec «мені в профілі треба окрема адмін панель де я бачу все та всіх»,
   approved 21 Dec with A1–A8 and the legal review's changes).

   Through the real Worker on the real schema.sql (test/worker-harness.js):
   - the gate: for EVERY admin route in the table, anyone who is not the owner —
     signed out, an ordinary account, an account with the old fallback owner
     address, the owner with the secret unset or blank, the owner on a session
     older than 12 hours, the owner's Claude-connector token, the owner with a
     wrong method — gets the unknown-path 404 byte for byte, and never a 429;
   - /api/me carries `owner` only for the owner;
   - the log: a row before every answer, none for a refused health read, a
     failed log write is a 500 with no data, repeats fold into n, and only the
     three allowed places in worker/ ever change or delete a row;
   - N = 5: a city under five is never named; a small "other" is folded;
   - sign-ups by week and active counts, worked out by hand;
   - the health read: reasons, the note, the consent version, under 18, and a
     summary that holds no photo, no image and nothing from Garmin, on a state
     built from the owner's real fixtures;
   - the Art. 15 export: every table the deletion erases, photos/messages/
     secrets withheld by name, the person's access rows; erasure keeps the log
     rows without the person or the note;
   - no admin route reaches the network (no AI) and the secret is in no file.  */
const fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib');
const { boot, ROOT } = require('./worker-harness.js');
const { routeTable } = require('./worker-route-table.js');

let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++; } catch (e) { console.log('FAIL ' + n + ': ' + (e && e.message)); fail++; } }
function ok(c, m) { if (!c) throw new Error(m || 'not true'); }
function is(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ': got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)); }

const DAY = 864e5, HOUR = 36e5;
const TABLE = routeTable();
const ADMIN = TABLE.filter(r => String(r.path).indexOf('admin') >= 0 && !/^me\//.test(String(r.path)));
/* A concrete path for each route: a pattern gets made-up ids. */
const concrete = r => typeof r.path === 'string' ? r.path
  : String(r.path).replace(/^\/\^/, '').replace(/\$\/$/, '').replace(/\\\//g, '/')
    .replace('([A-Za-z0-9_-]{1,64})', 'u999').replace('([A-Za-z0-9_:.-]{1,80})', 's1');

/* Status, body and every header, as the caller gets them. */
async function raw(W, method, p, token, headers) {
  const h = Object.assign({}, headers || {});
  if (token) h.authorization = 'Bearer ' + token;
  const init = { method, headers: h };
  if (method !== 'GET') { init.body = '{"reason":"legal","note":"x"}'; h['content-type'] = 'application/json'; }
  const res = await W.fetchRaw(new Request('https://overhuman.app/api/' + p, init));
  return { status: res.status, body: await res.text(), headers: [...res.headers.entries()].sort() };
}
const fresh = (W, who) => W.DB.db.prepare('UPDATE sessions SET created_at = ? WHERE user_id = ?').run(Date.now(), who.id);
const rows = W => W.DB.db.prepare('SELECT * FROM admin_access ORDER BY at').all();

(async () => {
  await t('the route table: every admin path is auth owner with the admin limit, and nothing else is owner', () => {
    ok(ADMIN.length >= 12, 'found ' + ADMIN.length + ' admin routes');
    is(ADMIN.filter(r => r.auth !== 'owner' || r.rate !== 'admin').map(r => r.methods + ' ' + r.path), [], 'admin routes not gated');
    is(TABLE.filter(r => r.auth === 'owner' && !/^\/?\^?admin/.test(String(r.path).replace(/^\//, ''))).map(r => String(r.path)), [], 'owner routes outside admin/');
    /* A4: there is no route to a photo or a message. */
    is(ADMIN.filter(r => /photo|avatar|message|chat|thread/i.test(String(r.path))).map(r => String(r.path)), [], 'admin routes to photos or chats');
  });

  const W = await boot();
  const owner = W.owner('ivan', 'Ivan'), anna = W.user('anna', 'Anna');
  /* An account at the address the old code fell back to when no owner was set. */
  W.DB.db.prepare("UPDATE users SET email = 'hello@overhuman.app' WHERE id = ?").run(anna.id);
  const bo = W.user('bo', 'Bo');
  fresh(W, owner);
  /* The owner's own Claude-connector access token (worker/mcp.js stores its SHA-256). */
  const mcpTok = crypto.randomBytes(32).toString('hex');
  W.DB.db.prepare("INSERT INTO mcp_grants (id, user_id, client_id, client_name, created_at) VALUES ('g1', ?, 'c1', 'Claude', ?)").run(owner.id, Date.now());
  W.DB.db.prepare("INSERT INTO mcp_tokens (hash, grant_id, user_id, kind, expires_at) VALUES (?, 'g1', ?, 'access', ?)")
    .run(crypto.createHash('sha256').update(mcpTok).digest('hex'), owner.id, Date.now() + DAY);

  await t('everyone who is not the owner gets the unknown-path 404, byte for byte, on every admin route', async () => {
    const ip = { 'cf-connecting-ip': '198.51.100.9' };
    const want = await raw(W, 'GET', 'no/such/path', null, ip);
    is(want.status, 404, 'the unknown path');
    const bad = [];
    const check = async (who, m, p, tok) => { const r = await raw(W, m, p, tok, ip); if (JSON.stringify(r) !== JSON.stringify(want)) bad.push(who + ' ' + m + ' ' + p + ' → ' + r.status + ' ' + r.body); };
    for (const r of ADMIN) {
      const p = concrete(r), m = r.methods[0], other = m === 'GET' ? 'POST' : 'GET';
      await check('signed out', m, p, null);
      await check('ordinary', m, p, bo.token);
      await check('old fallback address', m, p, anna.token);
      await check('owner connector token', m, p, mcpTok);
      await check('owner, wrong method', other, p, owner.token);
      await check('owner, DELETE', 'DELETE', p, owner.token);
      const keep = W.env.OWNER_USER_ID;
      W.env.OWNER_USER_ID = undefined; await check('secret unset', m, p, owner.token);
      W.env.OWNER_USER_ID = '   '; await check('secret blank', m, p, owner.token);
      W.env.OWNER_USER_ID = keep;
      W.DB.db.prepare('UPDATE sessions SET created_at = ? WHERE user_id = ?').run(Date.now() - 12 * HOUR - 60e3, owner.id);
      await check('owner, session 12 h old', m, p, owner.token);
      fresh(W, owner);
    }
    /* A wrong method on an admin path is the 404, never a 405 naming the methods. */
    await check('owner, PUT on a list', 'PUT', 'admin/overview', owner.token);
    is(bad, [], 'answers that differ from the unknown path');
    is(rows(W).length, 0, 'a refused request wrote a log row');
  });

  await t('no rate-limit answer before the gate: 130 calls from a stranger are 130 identical 404s', async () => {
    const ip = { 'cf-connecting-ip': '198.51.100.10' };
    const st = new Set();
    for (let i = 0; i < 130; i++) st.add((await raw(W, 'GET', 'admin/overview', bo.token, ip)).status);
    is([...st], [404]);
  });

  await t('/api/me: owner only for the owner, absent (not false) for everyone else', async () => {
    const a = await W.call('GET', 'me', undefined, bo);
    ok(a.status === 200 && !('owner' in a.data) && !('owner_until' in a.data), JSON.stringify(a.data));
    const b = await W.call('GET', 'me', undefined, anna);
    ok(!('owner' in b.data), 'the old fallback address is told it is the owner');
    const o = await W.call('GET', 'me', undefined, owner);
    is(o.data.owner, true, 'owner');
    ok(o.data.owner_until > Date.now() + 11 * HOUR, 'owner_until ' + o.data.owner_until);
    const keep = W.env.OWNER_USER_ID; W.env.OWNER_USER_ID = '';
    ok(!('owner' in (await W.call('GET', 'me', undefined, owner)).data), 'secret unset still says owner');
    W.env.OWNER_USER_ID = keep;
  });

  await t('the reports queue follows the same owner: the old fallback address is refused', async () => {
    is((await W.call('GET', 'reports', undefined, anna)).status, 403, 'hello@overhuman.app');
    is((await W.call('GET', 'reports', undefined, owner)).status, 200, 'the owner');
  });

  await t('the owner gets every section, and each read writes its row first', async () => {
    W.DB.db.prepare('DELETE FROM admin_access').run();
    for (const s of ['overview', 'growth', 'people', 'locations', 'sync', 'ai', 'garmin', 'push', 'access']) {
      const r = await W.call('GET', 'admin/' + s, undefined, owner);
      is(r.status, 200, s + ' ' + JSON.stringify(r.data));
      is(r.headers.get('cache-control'), 'no-store', s + ' cache-control');
    }
    is(rows(W).map(r => [r.route, r.scope, r.target_id, r.actor_id]), ['overview', 'growth', 'people', 'locations', 'sync', 'ai', 'garmin', 'push', 'access'].map(s => [s, 'aggregate', null, owner.id]));
    const c = await W.call('GET', 'admin/people/' + bo.id, undefined, owner);
    is(c.status, 200); is(c.data.handle, 'bo');
    const last = rows(W).pop();
    is([last.scope, last.target_id], ['account', bo.id], 'the card read');
  });

  await t('a repeat within 15 minutes raises n; after that it is a new row', async () => {
    W.DB.db.prepare('DELETE FROM admin_access').run();
    await W.call('GET', 'admin/people/' + bo.id, undefined, owner);
    await W.call('GET', 'admin/people/' + bo.id, undefined, owner);
    is(rows(W).map(r => r.n), [2], 'two reads in a sitting');
    W.DB.db.prepare('UPDATE admin_access SET at = ?').run(Date.now() - 16 * 60e3);
    await W.call('GET', 'admin/people/' + bo.id, undefined, owner);
    is(rows(W).map(r => r.n), [2, 1], 'a read 16 minutes later');
  });

  await t('the log narrowed to one account, with its handle; the overview carries the daily AI budget', async () => {
    W.DB.db.prepare('DELETE FROM admin_access').run();
    const pia = W.user('pia_log');
    await W.call('GET', 'admin/people/' + bo.id, undefined, owner);
    await W.call('GET', 'admin/people/' + pia.id, undefined, owner);
    const all = (await W.call('GET', 'admin/access', undefined, owner)).data.rows;
    is(all.filter(r => r.scope === 'account').length, 2, 'both cards in the whole log');
    const one = (await W.call('GET', 'admin/access?target=' + pia.id, undefined, owner)).data.rows;
    is(one.map(r => [r.target_id, r.handle, r.scope]), [[pia.id, 'pia_log', 'account']], 'only her row');
    is((await W.call('GET', 'admin/access?target=' + encodeURIComponent("x' OR 1=1"), undefined, owner)).data.rows.filter(r => r.target_id).length >= 2, true, 'a malformed target is ignored, not a filter');
    /* AI_DAY_USD unset: the default of worker/index.js aiLimits, $2 a day. */
    is((await W.call('GET', 'admin/overview', undefined, owner)).data.ai.limit, 2);
  });

  await t('the Active tile: last week from the daily totals the cron writes, by hand', async () => {
    const W5 = await boot(); const o = W5.owner('ivan'); fresh(W5, o);
    const { adminDaily } = await import(path.join(ROOT, 'worker/admin.js'));
    const now = Date.now(), day = t => new Date(t).toISOString().slice(0, 10);
    /* Nothing written yet: no comparison, no bars, and no made-up zero. */
    let a = (await W5.call('GET', 'admin/overview', undefined, o)).data.active;
    is([a.prev7, a.days], [null, []], 'before the first cron');
    /* The cron at work today: owner seen now plus two seen 2 d and 10 d ago → 2 active in 7 d, 3 in 30. */
    const p1 = W5.user('p1'), p2 = W5.user('p2');
    W5.DB.db.prepare('UPDATE users SET last_seen = ? WHERE id = ?').run(now - 2 * DAY, p1.id);
    W5.DB.db.prepare('UPDATE users SET last_seen = ? WHERE id = ?').run(now - 10 * DAY, p2.id);
    await adminDaily(W5.env, now);
    is(W5.DB.db.prepare('SELECT day, accounts, active7, active30 FROM admin_daily').all().map(r => ({ ...r })),
      [{ day: day(now), accounts: 3, active7: 2, active30: 3 }], 'today\'s line');
    /* A later run the same day replaces the line. The last instant of today (UTC, as the cron's day is),
       not "a minute later": a run that started at 23:59:36 put that minute into tomorrow (CI, 21 Dec). */
    await adminDaily(W5.env, Date.parse(day(now) + 'T23:59:59.999Z'));
    is(W5.DB.db.prepare('SELECT COUNT(*) AS n FROM admin_daily').get().n, 1, 'the day\'s last run stands, one line');
    /* Seven past days by hand: 1..7 d ago held 5,6,7,8,9,10,11 (7 d ago = 11). */
    for (let i = 1; i <= 7; i++) W5.DB.db.prepare('INSERT INTO admin_daily (day, accounts, active7, active30, at) VALUES (?, 3, ?, 3, ?)').run(day(now - i * DAY), 4 + i, now - i * DAY);
    W5.DB.db.prepare('INSERT INTO admin_daily (day, accounts, active7, active30, at) VALUES (?, 3, 99, 3, ?)').run(day(now - 8 * DAY), now - 8 * DAY);
    a = (await W5.call('GET', 'admin/overview', undefined, o)).data.active;
    is(a.prev7, 11, 'a week ago');
    is(a.days, [11, 10, 9, 8, 7, 6, 5], 'the last seven days, oldest first, not today and not 8 d ago');
    ok(!/"u\d+"/.test(JSON.stringify(W5.DB.db.prepare('SELECT * FROM admin_daily').all())), 'a user id in the totals');
  });

  await t('no log row, no data: when the log cannot be written the answer is 500 and empty', async () => {
    const W2 = await boot(); const o = W2.owner('ivan'); fresh(W2, o); const p = W2.user('pia');
    await W2.call('GET', 'me', undefined, o);     // the schema is in place before the log is broken
    /* D1 refusing the write, the way a full or failing database would. */
    W2.DB.db.exec("CREATE TRIGGER admin_down BEFORE INSERT ON admin_access BEGIN SELECT RAISE(ABORT, 'D1_ERROR: down'); END");
    for (const pth of ['admin/overview', 'admin/people/' + p.id]) {
      const r = await W2.call('GET', pth, undefined, o);
      is(r.status, 500, pth); is(r.data, { error: 'admin.log' }, pth + ' body');
    }
  });

  await t('cities: under five people never named; a small "other" folds into "not set"', async () => {
    /* Hand count (location.md): 5 in Oslo, 4 in Bergen → Oslo 5; Bergen's 4 would
       be "other cities 4", which names a group under five by difference, so it
       folds into "not set". 6 more in Trondheim: Oslo 5, Trondheim 6, other 4 → folded. */
    const W3 = await boot(); const o = W3.owner('ivan'); fresh(W3, o);
    const OSLO = 3143244, BERGEN = 3161732, TROND = 3133880;
    const put = (city, n) => { for (let i = 0; i < n; i++) { const u = W3.user('c' + city + '_' + i); W3.DB.db.prepare("INSERT INTO social_prefs (user_id, vis, vis_at, city_id) VALUES (?, 'all', 1, ?)").run(u.id, city); } };
    put(OSLO, 5); put(BERGEN, 4);
    let r = (await W3.call('GET', 'admin/locations', undefined, o)).data;
    is(r.cities, [{ city_id: OSLO, n: 5 }]); is(r.other, 0); is(r.unset, 1 + 4, 'the owner, not set, plus Bergen folded'); is(r.folded, true);
    ok(JSON.stringify(r).indexOf(String(BERGEN)) < 0, 'Bergen named');
    put(TROND, 6);
    r = (await W3.call('GET', 'admin/locations', undefined, o)).data;
    is(r.cities, [{ city_id: TROND, n: 6 }, { city_id: OSLO, n: 5 }]);
    is([r.other, r.unset], [0, 5]);
    put(BERGEN + 1, 3);   // two small cities: 4 + 3 = 7 ≥ 5 stays "other", unnamed
    r = (await W3.call('GET', 'admin/locations', undefined, o)).data;
    is([r.other, r.unset, r.folded], [7, 1, false]);
    ok(JSON.stringify(r).indexOf(String(BERGEN)) < 0 && JSON.stringify(r).indexOf(String(BERGEN + 1)) < 0, 'a small city named');
    ok(!/"u\d+"/.test(JSON.stringify(r)), 'a user id in the answer');
  });

  await t('sign-ups by week and active counts, by hand', async () => {
    const W4 = await boot(); const o = W4.owner('ivan'); fresh(W4, o);
    const now = Date.now(), d = new Date(now);
    const w0 = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - ((d.getUTCDay() + 6) % 7) * DAY;
    /* 12 accounts: 5 made this week (Monday 00:00 UTC + 1 min), 4 the week before, 3 two weeks before. */
    const at = [...Array(5).fill(w0 + 60e3), ...Array(4).fill(w0 - DAY), ...Array(3).fill(w0 - 8 * DAY)];
    /* last seen 1 h, 5 d, 8 d, 29 d, 31 d ago on the first five; the rest never. */
    const seen = [now - HOUR, now - 5 * DAY, now - 8 * DAY, now - 29 * DAY, now - 31 * DAY];
    at.forEach((c, i) => { const u = W4.user('g' + i); W4.DB.db.prepare('UPDATE users SET created_at = ?, last_seen = ? WHERE id = ?').run(c, seen[i] == null ? null : seen[i], u.id); });
    const r = (await W4.call('GET', 'admin/growth', undefined, o)).data;
    is(r.weeks.length, 12);
    is(r.weeks.slice(-3).map(w => w.n), [3, 4, 5], 'the last three weeks');
    is(r.weeks[11].week, new Date(w0).toISOString().slice(0, 10), 'labelled by Monday');
    is(r.weeks.slice(0, 9).reduce((s, w) => s + w.n, 0), 0, 'the owner (made at 1) is outside the 12 weeks');
    /* The owner is seen now (the request itself): d1 = owner + 1 h = 2; d7 = 3; d30 = 5. */
    is(r.active, { d1: 2, d7: 3, d30: 5 });
    is(r.signin, { google: 0, email: 13 });
  });

  /* ---- the health read, on a state made of the owner's real fixtures ---- */
  function realState() {
    const csv = fs.readFileSync(path.join(ROOT, 'test', 'fixtures', 'real', 'hevy-ivan-anon.csv'), 'utf8').trim().split('\n').slice(1);
    const cells = l => { const o = []; let c = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { o.push(c); c = ''; } else c += ch; } o.push(c); return o; };
    const MON = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };
    const by = {};
    csv.forEach(l => { const c = cells(l); const k = c[1]; const [dd, mm, yy] = c[1].split(',')[0].split(' ');
      const s = by[k] || (by[k] = { id: 'h' + Object.keys(by).length, date: yy + '-' + MON[mm] + '-' + dd.padStart(2, '0'), dayName: c[0], entries: [], src: 'Hevy' });
      let e = s.entries.find(x => x.exId === c[4]); if (!e) s.entries.push(e = { exId: c[4], sets: [], note: 'felt it in the knee' });
      e.sets.push({ w: +c[9] || 0, reps: +c[10] || 0, rir: '', warm: c[8] === 'warmup' }); });
    const tape = JSON.parse(fs.readFileSync(path.join(ROOT, 'test', 'fixtures', 'real', 'tape-ivan.json'), 'utf8'));
    const gm = JSON.parse(fs.readFileSync(path.join(ROOT, 'test', 'fixtures', 'real', 'garmin-ivan-anon.json'), 'utf8'));
    return {
      sessions: Object.values(by).concat([{ id: 'gs1', date: '2026-04-01', dayName: 'Garmin strength', src: 'Garmin', ext: 'garmin:a9', entries: [{ exId: 'x', sets: [{ w: 1, reps: 1 }] }] }]),
      profile: { name: 'Ivan', ms: tape.ms, bw: [], bp: [{ date: '2026-12-07', poses: ['front'], img: 'data:image/jpeg;base64,/9j/4AAQSkZJRg' }] },
      activities: gm.acts.slice(0, 40), daily: Object.fromEntries(Object.entries(gm.days || {}).slice(0, 30)),
      synclog: [{ at: 1765000000000, kept: 'sessions', n: 2, days: ['2026-12-01', '2026-12-02'] }, { at: 1764000000000, held: 'food', n: 40, sending: 12 }],
      food: { log: [] }, water: { log: {} },
      _expect: { sessions: Object.keys(by).length, sets: Object.values(by).map(s => s.entries.reduce((n, e) => n + e.sets.length, 0)), dates: Object.values(by).map(s => s.date).sort() },
    };
  }
  const putState = (W, who, st) => {
    const gz = zlib.gzipSync(Buffer.from(JSON.stringify(st))).toString('base64');
    W.DB.db.prepare("INSERT OR REPLACE INTO user_state (user_id, rev, enc, parts, bytes, updated_at) VALUES (?, 3, 'gzip64', 1, ?, ?)").run(who.id, gz.length, Date.now());
    W.DB.db.prepare('INSERT OR REPLACE INTO user_state_parts (user_id, part, data) VALUES (?, 0, ?)').run(who.id, gz);
  };

  await t('the health read: reason and note required, no row and no data without them', async () => {
    const W5 = await boot(); const o = W5.owner('ivan'); fresh(W5, o); const p = W5.user('pia');
    putState(W5, p, realState());
    for (const b of [{}, { reason: 'support', note: 'email' }, { reason: 'report', note: 'x' }, { reason: 'sync', note: 'x' }, { reason: 'legal' }, { reason: 'legal', note: '   ' }]) {
      const r = await W5.call('POST', 'admin/people/' + p.id + '/health', b, o);
      is(r.status, 400, JSON.stringify(b)); ok(!r.data.lists, 'data with ' + JSON.stringify(b));
    }
    is(rows(W5).length, 0, 'a refused read was logged');
  });

  await t('"request" opens nothing until the consent wording that allows it, and never for someone not known to be 18', async () => {
    const W6 = await boot(); const o = W6.owner('ivan'); fresh(W6, o);
    const p = W6.user('pia', 'Pia', { syncV: '1' }), teen = W6.user('teen', 'Teen', { born: new Date().getUTCFullYear() - 17 });
    putState(W6, p, realState()); putState(W6, teen, realState());
    const ask = who => W6.call('POST', 'admin/people/' + who.id + '/health', { reason: 'request', note: 'email 21.12' }, o);
    let r = await ask(p);
    is([r.status, r.data.error], [403, 'admin.consent'], 'consent v1');
    is(rows(W6).length, 0, 'logged though refused');
    /* The version the app asks with today, read from the app itself: its wording
       does not speak of opening on request, so it opens nothing. */
    const src = f => fs.readFileSync(path.join(ROOT, 'public', 'js', 'data', f), 'utf8');
    const nowV = (/CONSENT_V=\{sync:'(\d+)'/.exec(src('consent.js')) || [])[1];
    ok(nowV, 'CONSENT_V.sync not found');
    if (!/on (your )?request/i.test((/'sync\.where':\s*\['([^']*)'/.exec(src('strings/consent.js')) || [])[1] || '')) {
      W6.DB.db.prepare("UPDATE consents SET v = ? WHERE kind = 'sync'").run(nowV);
      r = await ask(p);
      is([r.status, r.data.error], [403, 'admin.consent'], 'consent v' + nowV + ', the wording in the app');
      is(rows(W6).length, 0, 'logged though refused');
    }
    const { ADMIN: { syncConsentV } } = await import(path.join(ROOT, 'worker/admin.js'));
    W6.DB.db.prepare("UPDATE consents SET v = ? WHERE kind = 'sync'").run(String(syncConsentV));
    r = await ask(teen);
    is([r.status, r.data.error], [403, 'admin.minor'], 'a 17-year-old');
    r = await ask(p);
    is(r.status, 200, 'a consent to the wording that allows it, adult'); is(r.data.copy, true);
    is(rows(W6).map(x => [x.scope, x.reason, x.note, x.target_id]), [['health', 'request', 'email 21.12', p.id]]);
    const leg = await W6.call('POST', 'admin/people/' + teen.id + '/health', { reason: 'legal', note: 'politiet ref 123' }, o);
    is(leg.status, 200, 'a legal obligation opens it for anyone');
  });

  /* #699, 28 Dec: the copy's question got version 3 for a fuller list, and 3 was the number kept for the wording that allows this. */
  await t('raising the version of the copy\'s question for any other reason never reaches the one that opens on request', async () => {
    const { ADMIN: { syncConsentV } } = await import(path.join(ROOT, 'worker/admin.js'));
    const src = f => fs.readFileSync(path.join(ROOT, 'public', 'js', 'data', f), 'utf8');
    const nowV = +(/CONSENT_V=\{sync:'(\d+)'/.exec(src('consent.js')) || [])[1];
    ok(nowV >= 3 && Number.isInteger(syncConsentV), 'a version was not read: ' + nowV + ', ' + syncConsentV);
    const says = (/'sync\.where':\s*\['([^']*)',\s*'([^']*)'/.exec(src('strings/consent.js')) || []).slice(1);
    is(says.length, 2, 'the sentence on who sees the copy, in both languages');
    const names = /on (your )?request/i.test(says[0]) && /на (твій |твоє )?(запит|прохання)/i.test(says[1]);
    ok(nowV < syncConsentV || names, 'a yes to version ' + nowV + ' opens on request, and its wording does not say so');
    /* and through the route: a yes to any wording there has been so far */
    if (!names) {
      const W = await boot(), o = W.owner('ivan'), p = W.user('pia'); fresh(W, o); putState(W, p, realState());
      for (let v = 1; v <= nowV; v++) {
        W.DB.db.prepare("UPDATE consents SET v = ? WHERE kind = 'sync'").run(String(v));
        const r = await W.call('POST', 'admin/people/' + p.id + '/health', { reason: 'request', note: 'email 28.12' }, o);
        is([r.status, r.data.error], [403, 'admin.consent'], 'consent v' + v);
      }
      is(rows(W).length, 0, 'logged though refused');
    }
  });

  await t('the summary: counts and dates by hand, no photo, no image, nothing from Garmin, no notes', async () => {
    const W7 = await boot(); const o = W7.owner('ivan'); fresh(W7, o); const p = W7.user('pia');
    const st = realState(); putState(W7, p, st);
    const r = await W7.call('POST', 'admin/people/' + p.id + '/health', { reason: 'legal', note: 'Art. 15 email 21.12' }, o);
    is(r.status, 200);
    const s = r.data, text = JSON.stringify(s);
    is(s.lists.sessions.n, st._expect.sessions, 'sessions, Garmin\'s left out');
    is([s.lists.sessions.first, s.lists.sessions.last], [st._expect.dates[0], st._expect.dates[st._expect.dates.length - 1]]);
    is(s.lists.measurements.n, st.profile.ms.length, 'tape check-ins');
    is(s.lists.activities.n, 0, 'every activity here came from Garmin');
    ok(!('watch_days' in s.lists), 'watch days listed');
    is(s.sessions.length, Math.min(10, st._expect.sessions));
    is(s.sessions.map(x => x.sets).sort((a, b) => a - b), st._expect.sets.slice().sort((a, b) => a - b).slice(-0), 'sets per session');
    for (const bad of ['bp', 'data:image', 'poses', 'garmin', 'Garmin', 'knee', '/9j/']) ok(text.indexOf(bad) < 0, 'the summary carries «' + bad + '»');
    is(s.journal, [{ at: 1765000000000, kept: 'sessions', n: 2, days: ['2026-12-01', '2026-12-02'] }, { at: 1764000000000, held: 'food', n: 40, sending: 12 }]);
    /* one session's sets: its own logged read */
    const one = await W7.call('POST', 'admin/people/' + p.id + '/health/session/h0', { reason: 'legal', note: 'Art. 15 email 21.12' }, o);
    is(one.status, 200); ok(one.data.entries.length > 0 && JSON.stringify(one.data).indexOf('knee') < 0, 'sets without the notes');
    is(rows(W7).pop().scope, 'health:session:h0');
    is((await W7.call('POST', 'admin/people/' + p.id + '/health/session/gs1', { reason: 'legal', note: 'x' }, o)).status, 404, 'a Garmin session opened');
  });

  await t('no copy: the answer says so', async () => {
    const W8 = await boot(); const o = W8.owner('ivan'); fresh(W8, o); const p = W8.user('pia');
    is((await W8.call('POST', 'admin/people/' + p.id + '/health', { reason: 'legal', note: 'x' }, o)).data, { copy: false });
  });

  await t('the Art. 15 export: every erased table, photos/messages/secrets withheld, and the access rows', async () => {
    const W9 = await boot(); const o = W9.owner('ivan'); fresh(W9, o); const p = W9.user('pia'), q = W9.user('quinn');
    const db = W9.DB.db;
    db.prepare("INSERT INTO messages (id, from_id, to_id, body, created_at) VALUES ('m1', ?, ?, 'private words', 1)").run(p.id, q.id);
    db.prepare('INSERT INTO avatars (user_id, data, v) VALUES (?, ?, 1)').run(p.id, Buffer.from('JPEGBYTES'));
    putState(W9, p, realState());
    await W9.call('GET', 'admin/people/' + p.id, undefined, o);
    is((await W9.call('POST', 'admin/people/' + p.id + '/export', { reason: 'legal' }, o)).status, 400, 'no note');
    is((await W9.call('POST', 'admin/people/' + p.id + '/export', { reason: 'request', note: 'x' }, o)).status, 400, 'an export is a legal answer');
    const r = await W9.call('POST', 'admin/people/' + p.id + '/export', { reason: 'legal', note: 'Art. 15 email 21.12' }, o);
    is(r.status, 200);
    const { ERASE } = await import(path.join(ROOT, 'worker', 'account.js'));
    const have = new Set(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(x => x.name));
    is(ERASE.map(e => e[0]).filter(tb => have.has(tb) && tb !== 'admin_access' && !(tb in r.data.tables)), [], 'erased tables missing from the export');
    const text = JSON.stringify(r.data);
    for (const bad of ['private words', 'JPEGBYTES', 'SlBFR0JZVEVT', p.token, o.id]) ok(text.indexOf(bad) < 0, 'the export carries «' + bad + '»');
    is(r.data.tables.messages[0].body.withheld, 'message');
    is(r.data.tables.avatars[0].data.withheld, 'photo');
    is(r.data.tables.sessions[0].token_hash.withheld, 'secret');
    is(r.data.tables.user_state_parts[0].data.withheld, 'synced-copy');
    is(r.data.tables.users[0].email, 'pia@example.no', 'the account itself');
    is(r.data.admin_access.map(a => a.scope), ['export', 'account'], 'the person\'s own access rows, newest first');
    ok(!('actor_id' in r.data.admin_access[0]) && !('route' in r.data.admin_access[0]), 'the rows name the owner');
  });

  await t('the person sees their own rows (A2); erasure keeps that someone was looked at, not who, nor the note', async () => {
    const W10 = await boot(); const o = W10.owner('ivan'); fresh(W10, o); const p = W10.user('pia'), q = W10.user('quinn');
    await W10.call('GET', 'admin/people/' + p.id, undefined, o);
    await W10.call('GET', 'admin/people/' + q.id, undefined, o);
    const mine = (await W10.call('GET', 'me/admin-access', undefined, p)).data.access;
    is(mine.map(x => x.scope), ['account']); ok(!('actor_id' in mine[0]), 'actor shown');
    is((await W10.call('GET', 'me/admin-access', undefined, W10.user('zed'))).data.access, [], 'someone not looked at');
    W10.DB.db.prepare("UPDATE admin_access SET note = 'email from pia' WHERE target_id = ?").run(p.id);
    const { eraseUser } = await import(path.join(ROOT, 'worker', 'account.js'));
    await eraseUser(W10.env, { id: p.id, email: 'pia@example.no' });
    const all = rows(W10);
    is(all.length, 2, 'rows kept');
    is(all.filter(x => x.target_id === p.id).length, 0, 'still names her');
    is(all.filter(x => x.target_id === 'erased').map(x => x.note), [null], 'the note kept');
    is(all.filter(x => x.target_id === q.id).length, 1, 'his row went too');
  });

  await t('append-only: only the fold, the 12-month sweep and erasure change or delete a log row', () => {
    const hits = [];
    (function walk(d) { for (const f of fs.readdirSync(d)) { const pth = path.join(d, f);
      if (fs.statSync(pth).isDirectory()) walk(pth);
      else if (f.endsWith('.js') && f !== 'schema-sql.js') fs.readFileSync(pth, 'utf8').split('\n').forEach(l => {
        const m = l.match(/(UPDATE admin_access SET .*|DELETE FROM admin_access.*)/);
        if (m) hits.push(path.relative(ROOT, pth) + ': ' + m[1].replace(/["'`\]\),;\s]+$/, ''));
      }); } })(path.join(ROOT, 'worker'));
    is(hits.sort(), [
      "worker/account.js: UPDATE admin_access SET target_id = 'erased', note = NULL WHERE target_id = ?1",
      'worker/admin.js: UPDATE admin_access SET n = n + 1 WHERE id = (SELECT id FROM admin_access',
      "worker/retention.js: DELETE FROM admin_access WHERE at < ?1', t - ADMIN.logDays * DAY",
    ]);
  });

  await t('the log is swept after 12 months, and kept until then', async () => {
    const W11 = await boot(); const o = W11.owner('ivan'); fresh(W11, o);
    const t0 = Date.now(), ins = W11.DB.db.prepare("INSERT INTO admin_access (id, at, actor_id, route, scope) VALUES (?, ?, ?, 'overview', 'aggregate')");
    ins.run('old', t0 - 366 * DAY, o.id); ins.run('kept', t0 - 364 * DAY, o.id);
    const { retentionSweep } = await import(path.join(ROOT, 'worker', 'retention.js'));
    await retentionSweep(W11.env, t0);
    is(rows(W11).map(r => r.id), ['kept']);
  });

  await t('no admin route reaches the network (no AI), and admin.js imports no AI module', async () => {
    const calls = [];
    const W12 = await boot({ net: async (u) => { calls.push(String(u)); throw new Error('network'); } });
    const o = W12.owner('ivan'); fresh(W12, o); const p = W12.user('pia'); putState(W12, p, realState());
    W12.DB.db.prepare("UPDATE consents SET v = '3' WHERE kind = 'sync'").run();
    for (const r of ADMIN) {
      const pth = concrete(r).replace('u999', p.id).replace('/s1', '/h0');
      const res = await W12.call(r.methods[0], pth, r.methods[0] === 'POST' ? { reason: 'legal', note: 'x', user_id: p.id, until: null, k: 'label', pro: true } : undefined, o);
      ok(res.status === 200, r.methods[0] + ' ' + pth + ' → ' + res.status + ' ' + JSON.stringify(res.data).slice(0, 120));
    }
    is(calls, [], 'fetches during admin routes');
    const src = fs.readFileSync(path.join(ROOT, 'worker', 'admin.js'), 'utf8');
    is((src.match(/from '\.\/[^']+'/g) || []).filter(x => /ai-coach|body-ai|import-ai|ai-fault|supp-lookup|moderation/.test(x)), [], 'AI modules imported');
  });

  /* Ivan, 21 Dec: the owner role for more than one account — his main and a
     backup. The secret holds several ids separated by commas; made-up ids here,
     never a real one. Each case worked out by hand from that rule. */
  await t('OWNER_USER_ID with several ids: each is the owner, blanks and a trailing comma ignored, ",," and "" nobody, a prefix never', async () => {
    const { roleOf, ownerIds } = await import(path.join(ROOT, 'worker/admin.js'));
    const env = v => ({ ['OWNER_' + 'USER_ID']: v });
    const role = (v, id) => roleOf(env(v), { id });
    is(role('u_owner1', 'u_owner1'), 'owner', 'one id');
    is(role('u_owner1', 'u_other'), 'user', 'one id, someone else');
    is(role('u_owner1,u_owner2', 'u_owner1'), 'owner', 'two ids, the first');
    is(role('u_owner1,u_owner2', 'u_owner2'), 'owner', 'two ids, the second');
    is(role('u_owner1,u_owner2', 'u_other'), 'user', 'two ids, someone else');
    is(role(' u_owner1 ,  u_owner2 ', 'u_owner2'), 'owner', '"a, b" with blanks, the second');
    is(role(' u_owner1 ,  u_owner2 ', 'u_owner1'), 'owner', '"a, b" with blanks, the first');
    is(role('u_owner1,', 'u_owner1'), 'owner', 'a trailing comma');
    is(ownerIds(env('u_owner1,')), ['u_owner1'], 'a trailing comma adds no empty id');
    for (const v of [',,', '', ' , ', '   ', undefined, null]) {
      is(ownerIds(env(v)), [], 'ids of ' + JSON.stringify(v));
      for (const id of ['', ' ', ',', 'u_owner1']) is(role(v, id), 'user', JSON.stringify(v) + ' made ' + JSON.stringify(id) + ' the owner');
    }
    is(role('u_owner1,,u_owner2', ''), 'user', 'an empty item matched an empty id');
    is(role('u_owner1', 'u_owner10'), 'user', 'a longer id that starts with the owner\'s');
    is(role('u_owner10', 'u_owner1'), 'user', 'a prefix of the owner\'s id');
    is(role('u_owner10,u_owner2', 'u_owner'), 'user', 'a part of an id');
    is(role('u_owner1,u_owner2', 'u_owner1,u_owner2'), 'user', 'the whole secret as an id');
    is(roleOf(env('u_owner1'), null), 'user', 'no account');
  });

  await t('two owner ids through the real Worker: both accounts get owner and the panel, the third does not', async () => {
    const keep = W.env.OWNER_USER_ID;
    const setOwners = v => { W.env.OWNER_USER_ID = v; };
    fresh(W, owner); fresh(W, bo);
    const me = async who => 'owner' in (await W.call('GET', 'me', undefined, who)).data;
    const panel = async who => (await W.call('GET', 'admin/overview', undefined, who)).status;
    try {
      setOwners(' ' + owner.id + ' , ' + bo.id + ' ,');
      is([await me(owner), await me(bo), await me(anna)], [true, true, false], '/api/me owner');
      is([await panel(owner), await panel(bo), await panel(anna)], [200, 200, 404], 'admin/overview');
      is([(await W.call('GET', 'reports', undefined, bo)).status, (await W.call('GET', 'reports', undefined, anna)).status], [200, 403], 'the reports queue');
      setOwners(',,');
      is([await me(owner), await me(bo)], [false, false], '",," made someone the owner');
      is(await panel(owner), 404, '",," opened the panel');
    } finally { setOwners(keep); }
  });

  await t('the owner id lives only in the secret: no file sets OWNER_USER_ID', () => {
    const toml = fs.readFileSync(path.join(ROOT, 'wrangler.toml'), 'utf8');
    is(toml.split('\n').filter(l => /^\s*OWNER_USER_ID\s*=/.test(l)), [], 'a var in wrangler.toml');
    const files = require('child_process').execSync('git ls-files', { cwd: ROOT }).toString().split('\n').filter(f => /\.(js|toml|json|md|html|sh|yml)$/.test(f));
    const set = files.filter(f => { try { return /OWNER_USER_ID\s*[:=]\s*['"][A-Za-z0-9_-]{6,}['"]/.test(fs.readFileSync(path.join(ROOT, f), 'utf8')); } catch (e) { return false; } });
    is(set, [], 'files that assign the owner id');
  });

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
