/* The /api route table and its dispatcher (D2, worker/router.js).

   Before the table, whether a route needed a session depended on which side
   of one line in a 650-line function it sat — POST /api/import/vision once
   sat on the wrong side and answered strangers with a 500. Rate limits were
   `if` lines that repeated each route's path, and the body was read before
   anything was checked. Now each route says what it needs and one dispatcher
   applies it in the order project rule 2 fixes: session → rate limit →
   body → handler.

   Three kinds of check:
   - the dispatcher alone, with stand-in hooks that record what was called,
     so the ORDER is observed, not read off the source;
   - the table, read as data: every public route is one this file names,
     and every public route that writes has a rate limit;
   - the real Worker on the real schema (test/worker-harness.js): 401, 404
     and 405 with Allow, as a caller sees them.                            */
const path = require('path');
const { routeTable, routeFor } = require('./worker-route-table.js');
const { boot } = require('./worker-harness.js');

let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++; } catch (e) { console.log('FAIL ' + n + ': ' + e.message); fail++; } }
function ok(c, m) { if (!c) throw new Error(m || 'not true'); }
function is(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ': got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)); }

(async () => {
  const R = await import(path.join(__dirname, '..', 'worker', 'router.js'));
  const h = () => async () => new Response('ok');

  /* Hooks that write down each step, in order. */
  function hooks(o) {
    const log = [];
    return {
      log,
      currentUser: async () => { log.push('session'); return o.me === undefined ? { id: 'u1' } : o.me; },
      ageGate: async () => { log.push('age'); return o.age || ''; },
      rateAllowed: async (env, req, b) => { log.push('rate:' + b); return o.rate !== false; },
      readBody: async () => { log.push('body'); return o.body === undefined ? {} : o.body; },
      refuse: (kind, x) => { log.push('refuse:' + kind); return new Response(JSON.stringify(x || {}), { status: { not_found: 404, method: 405, auth: 401, age: 403, rate: 429, large: 413 }[kind] }); },
    };
  }
  const req = (method, p) => [new Request('https://x/api/' + p, { method, body: method === 'GET' ? undefined : '{}' }), {}, new URL('https://x/api/' + p), null];

  await t('checkRoutes refuses a table it could not serve safely', () => {
    const bad = (rs, why) => { let e = null; try { R.checkRoutes(rs); } catch (x) { e = x; } ok(e, why); };
    bad([{ method: 'GET', path: 'a', handler: h() }], 'an entry with no auth is accepted');
    bad([{ method: 'GET', path: 'a', auth: 'maybe', handler: h() }], 'an unknown auth is accepted');
    bad([{ method: 'GET', path: 'a', auth: 'user' }], 'an entry with no handler is accepted');
    bad([{ method: 'FETCH', path: 'a', auth: 'user', handler: h() }], 'an unknown method is accepted');
    bad([{ method: 'GET', path: 'a', auth: 'user', handler: h() }, { method: ['POST', 'GET'], path: 'a', auth: 'public', handler: h() }], 'GET a answered twice is accepted');
    const ok1 = [{ method: ['GET', 'POST'], path: /^a\/(\d+)$/, auth: 'optional', handler: h() }];
    is(R.checkRoutes(ok1), ok1, 'a good table comes back as it is');
  });

  await t('the order is session, then rate limit, then body, then the handler', async () => {
    const H = hooks({});
    let got = null;
    const T = [{ method: 'POST', path: 'x', auth: 'user', rate: 'hevy', handler: async c => { H.log.push('handler'); got = c; return new Response('ok'); } }];
    const res = await R.dispatch(T, ...req('POST', 'x'), H);
    is(res.status, 200, 'answered');
    is(H.log, ['session', 'age', 'rate:hevy', 'body', 'handler'], 'steps');
    is(got.me, { id: 'u1' }, 'the handler gets the person');
  });

  await t('under 18, or with no date of birth: a user route stops there unless it says it is open, for that method', async () => {
    for (const [ageOpen, method, want] of [[undefined, 'GET', 403], [true, 'GET', 200], [['DELETE'], 'DELETE', 200], [['DELETE'], 'POST', 403]]) {
      const H = hooks({ age: 'age.under18' }), T = [{ method: ['GET', 'POST', 'DELETE'], path: 'x', auth: 'user', ageOpen, handler: async () => { H.log.push('handler'); return new Response('ok'); } }];
      is((await R.dispatch(T, ...req(method, 'x'), H)).status, want, method + ' ' + ageOpen);
      is(H.log.includes('handler'), want === 200); is(H.log.includes('body'), want === 200 && method !== 'GET', 'nothing is read for a refused one');
    }
  });

  await t('no session on a user route stops before the rate limit and the body', async () => {
    const H = hooks({ me: null });
    const T = [{ method: 'POST', path: 'x', auth: 'user', rate: 'hevy', handler: async () => { H.log.push('handler'); return new Response('ok'); } }];
    is((await R.dispatch(T, ...req('POST', 'x'), H)).status, 401);
    is(H.log, ['session', 'refuse:auth'], 'steps');
  });

  await t('over the limit stops before the body is read', async () => {
    const H = hooks({ rate: false });
    const T = [{ method: 'POST', path: 'x', auth: 'public', rate: 'auth', handler: async () => { H.log.push('handler'); return new Response('ok'); } }];
    is((await R.dispatch(T, ...req('POST', 'x'), H)).status, 429);
    is(H.log, ['rate:auth', 'refuse:rate'], 'a public route never looks for a session');
  });

  await t('a body too large is 413 and the handler never runs', async () => {
    const H = hooks({ body: null });
    const T = [{ method: 'POST', path: 'x', auth: 'public', handler: async () => { H.log.push('handler'); return new Response('ok'); } }];
    is((await R.dispatch(T, ...req('POST', 'x'), H)).status, 413);
    is(H.log, ['body', 'refuse:large'], 'steps');
  });

  await t('a raw route gets the body as the text that was sent, never parsed: its sender signed those bytes', async () => {
    const sent = '{ "a": 1,  "a": 2 }';
    const H = Object.assign(hooks({}), { readRaw: r => r.text() });
    let got = null;
    const T = [{ method: 'POST', path: 'x', auth: 'public', handler: async c => { got = c; return new Response('ok'); }, raw: true }];
    const [, ...rest] = req('POST', 'x');
    is((await R.dispatch(T, new Request('https://x/api/x', { method: 'POST', body: sent }), ...rest, H)).status, 200);
    is(got.body, sent, 'the body, byte for byte');
    is(H.log, [], 'the parsing reader ran');
  });

  await t('GET reads no body; optional passes null for a stranger; a pattern hands over its match', async () => {
    const H = hooks({ me: null });
    let got = null;
    const T = [{ method: 'GET', path: /^food\/usda\/(.+)$/, auth: 'optional', handler: async c => { got = c; return new Response('ok'); } }];
    is((await R.dispatch(T, ...req('GET', 'food/usda/123'), H)).status, 200);
    is(H.log, ['session'], 'no body read for a GET');
    is(got.me, null, 'me');
    is(got.m[1], '123', 'the match');
    is(got.body, {}, 'the body is a plain object');
  });

  await t('unknown path is 404; a known path with another method is 405 naming the allowed ones', async () => {
    const T = [{ method: 'GET', path: 'state', auth: 'user', handler: h() }, { method: 'POST', path: 'state', auth: 'user', handler: h() }];
    let H = hooks({});
    is((await R.dispatch(T, ...req('POST', 'nope'), H)).status, 404);
    is(H.log, ['refuse:not_found'], 'nothing else ran');
    H = hooks({});
    const res = await R.dispatch(T, ...req('DELETE', 'state'), H);
    is(res.status, 405);
    is((await res.json()).allow, ['GET', 'POST'], 'allow');
    is(H.log, ['refuse:method'], 'no session looked up for a wrong method');
  });

  /* ---- the Worker's own table ---- */
  const TABLE = routeTable();

  await t('18 and over: what an account under 18, or with no date of birth, may still use is exactly this', () => {
    /* Every other route with a session is closed to it by itself (worker/age.js ageGate). These read or take away the
       person's own data, end a connection or a payment, answer the date itself, or protect someone. */
    is(TABLE.filter(r => r.ageOpen).map(r => (Array.isArray(r.ageOpen) ? r.ageOpen : r.methods) + ' ' + r.path).sort(), [
      'GET,POST age', 'GET,POST consents', 'GET state', 'GET me', 'GET me/admin-access', 'POST /^account\\/erase(?:\\/request)?$/', 'POST auth/logout', 'POST auth/link',
      'POST integrations/garmin/disconnect', 'DELETE integrations/garmin/personal/key', 'POST /^links\\/(wahoo|polar|hammerhead)\\/disconnect$/',
      'GET claude/grants', 'POST claude/revoke', 'POST own-api/drop', 'DELETE push/sub', 'DELETE push/rest',
      'GET billing/me', 'POST billing/portal', 'POST billing/cancel', 'POST billing/withdraw',
      'GET,POST,DELETE blocks', 'GET,POST reports', 'GET,POST mod/notice',
    ].sort());
  });

  await t('the public routes are exactly these', () => {
    /* Sign-in has to work without a session; reading a Hevy key or a public
       link, the generic food search and the anonymous research counts carry
       nothing personal. A route added to this list is a decision, made here. */
    const want = [
      'POST auth/request', 'GET /^auth\\/([a-z]+)\\/start$/', 'GET /^auth\\/([a-z]+)\\/callback$/', 'POST auth/exchange', 'POST auth/new', 'POST auth/verify',
      /* Sign in with Apple (worker/apple.js), and which ways in there are; Apple's notice does nothing until its signature is proven. */
      'GET auth/options', 'POST auth/apple/nonce', 'POST auth/apple', 'POST auth/apple/events',
      /* the website's way to Apple and Apple's form coming back: nothing without this browser's own cookie. */
      'GET auth/apple/start', 'POST auth/apple/callback',
      'POST import/hevy', 'POST,DELETE research', 'GET research', 'GET share/open', 'GET food/usda', 'GET /^food\\/usda\\/(.+)$/', 'GET food/fix', 'GET billing/plan',
      /* Garmin: the browser coming back from Garmin's consent page carries no
         session, and Garmin's servers push without one; the push path holds
         a secret compared in constant time (worker/garmin.js). */
      /* An invite link opened before there is an account (🎨F, 14 Dec): only
         the name and nickname behind a live 128-bit token the inviter chose
         to send, rate-limited per network (worker/invite.js inviteWho). */
      'GET invite/who',
      /* A relative's letter (worker/live.js): no account; the 192-bit key goes in the x-live-key header and only its hash is
         stored; yes and stop are POST only, so a mail scanner opening the link changes nothing; rate bucket live. */
      'GET live/open', 'POST live/yes', 'POST live/out',
      /* The map's files: open data, the same bytes for everyone, nothing about
         the caller read or kept (worker/map.js, test/map-file.test.js). */
      'GET /^map\\/((?:[a-z0-9][a-z0-9_-]{0,40}\\/){0,2}-?[a-z0-9][a-z0-9_-]{0,60}\\.(pmtiles|json))$/i',
      /* Stripe has no session; its body is signed, checked over the raw bytes in
         constant time (worker/billing.js stripeSigned). */
      'POST billing/webhook/stripe',
      /* Wahoo, Polar, Hammerhead (worker/links.js): the browser coming back
         from the service, held to a cookie; and the service's notice, which
         does nothing until its signature or token is proven. */
      'GET /^links\\/(wahoo|polar|hammerhead)\\/callback$/', 'POST /^links\\/(wahoo|polar|hammerhead)\\/hook$/',
      /* A program with the person's own key (worker/own-api.js): it has no session; the handler asks for the key before
         anything else, and counts the requests by key and by account and the wrong keys by network. Reads only. */
      'GET /^v1(?:\\/(.*))?$/',
      'GET integrations/garmin/oauth/callback', 'POST /^integrations\\/garmin\\/webhooks\\/([A-Za-z0-9_-]{16,128})\\/([A-Za-z_]{2,40})$/',
    ].sort();
    is(TABLE.filter(r => r.auth === 'public').map(r => r.methods + ' ' + r.path).sort(), want, 'public');
    is(TABLE.filter(r => r.auth === 'optional').map(r => r.methods + ' ' + r.path), [], 'optional');
  });

  await t('every public route that writes or reaches outside has a rate limit', () => {
    /* auth/exchange is the one exception: it takes a 24-byte one-time code,
       which cannot be guessed, and spends it on the first try. The OAuth
       start and callback only redirect; the provider limits them. */
    const free = TABLE.filter(r => r.auth !== 'user' && !r.rate)
      .map(r => r.methods + ' ' + r.path)
      .filter(k => !/^GET /.test(k) && k !== 'POST auth/exchange');
    is(free, [], 'public writes with no limit');
    is(routeFor(TABLE, 'GET', 'food/usda/1').rate, 'usda', 'the food search counts per network');
  });

  /* ---- the real Worker ---- */
  const W = await boot();
  const me = W.user('ana');

  await t('the Worker: 401 without a session, 404 for an unknown route, 405 with Allow for the wrong method', async () => {
    const a = await W.call('GET', 'state');
    is(a.status, 401, 'GET state signed out');
    is(typeof a.data.error, 'string', 'with a reason');
    is((await W.call('GET', 'no/such', undefined, me)).status, 404, 'unknown');
    const c = await W.call('PUT', 'state', '{}', me);
    is(c.status, 405, 'PUT state');
    is(c.headers.get('allow'), 'GET, POST', 'Allow');
    is(c.headers.get('cache-control'), 'no-store', 'a refusal is no more cacheable than an answer');
    is((await W.call('GET', 'me', undefined, me)).status, 200, 'and a good call still answers');
  });

  await t('the Worker: the sign-in limit counts per network before the address is looked at', async () => {
    /* 'auth' allows IP_MAX calls per window. The address is invalid on
       purpose: the limit is checked before the body (project rule 2), so
       junk from one network uses up its allowance like anything else. */
    const ip = { 'cf-connecting-ip': '203.0.113.7' };
    /* IP_MAX is 40 (worker/index.js): calls 1–40 are judged on their body
       (400, the address is no address), call 41 is refused for the network. */
    const st = [];
    for (let i = 0; i < 41; i++) st.push((await W.call('POST', 'auth/request', { email: 'nope' }, null, ip)).status);
    is(st.slice(0, 40).every(s => s === 400), true, 'the first 40 reach the address check');
    const last = await W.call('POST', 'auth/request', { email: 'nope' }, null, ip);
    is(st[40], 429, 'the 41st is refused');
    is(last.status, 429, 'and stays refused');
    ok(/15/.test(last.data.error), 'with the sign-in wording: ' + last.data.error);
    const other = await W.call('POST', 'auth/request', { email: 'nope' }, null, { 'cf-connecting-ip': '203.0.113.8' });
    is(other.status, 400, 'another network is not affected');
  });

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
