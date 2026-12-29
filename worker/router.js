/* OVERHUMAN — the /api route table's dispatcher (D2).

   Before this file, worker/index.js answered /api/* with one long chain of
   `if (p === … && method === …)`. Whether a route needed a session depended
   on which side of one line it sat; rate limits were extra `if` lines that
   repeated the routes' paths; the body was read before anything was checked.
   A route moved a few lines up silently became public.

   Now every route is one entry that SAYS what it needs:

     { method: 'POST' | ['POST','DELETE'] | '*',
       path:   'auth/request' | /^food\/usda\/(.+)$/,     // no /api/ prefix
       auth:   'public' | 'optional' | 'user' | 'owner',  // required, no default
       rate:   'auth' | 'hevy' | 'usda' | 'research',     // optional
       ageOpen: true | ['DELETE'],                        // optional: answers an account that is not known to be 18
       raw:    true,                                      // optional: the body as text (a signed webhook)
       handler: async ({ req, env, url, later, p, method, body, me, m }) => Response }

   and this file applies it in the order project rule 2 fixes, for every
   route the same way:
     match the path (404) and the method (405, with Allow)
     → session: 'user' without one is 401; 'optional' passes me or null
     → 18 and over (hooks.ageGate, worker/age.js): every 'user' route is closed
       to an account under 18 or with no date of birth, unless it is `ageOpen` (403)
     → rate limit for the route's bucket (429)
     → read the body (POST/DELETE; 413 when too large, `max` is a route's own smaller limit), always a plain object
     → the handler (validation, then work).
   `m` is the path's RegExp match, for routes with a pattern.

   'owner' (the admin panel, worker/admin.js) is checked FIRST, right after
   the path matches and before the method: anyone the owner gate does not
   let through — signed out included — and a wrong method on such a path get
   refuse('not_found'), the same answer as a path that does not exist. A 405
   with Allow, a 401 or a 429 there would each confirm that the path exists.

   The table is handed in, never imported, so this file depends on nothing in
   the Worker and the Worker's modules never depend on it.
   test/worker-routes-table.test.js holds the rules: every entry declares
   auth, no two entries answer the same method and path, and the public
   routes are exactly the list it names. */

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

/* Throws at load on an entry that breaks the shape, so a bad table never
   serves a single request. */
export function checkRoutes(routes) {
  const seen = new Set();
  routes.forEach((r, i) => {
    const where = 'route ' + i + ' (' + String(r && r.path) + ')';
    if (!r || typeof r.handler !== 'function') throw new Error(where + ': no handler');
    if (['public', 'optional', 'user', 'owner'].indexOf(r.auth) < 0) throw new Error(where + ': auth must be public, optional, user or owner');
    if (!(typeof r.path === 'string' || r.path instanceof RegExp)) throw new Error(where + ': path must be a string or a RegExp');
    const ms = r.method === '*' ? ['*'] : [].concat(r.method);
    ms.forEach(m => {
      if (m !== '*' && METHODS.indexOf(m) < 0) throw new Error(where + ': unknown method ' + m);
      const k = m + ' ' + String(r.path);
      if (seen.has(k)) throw new Error(where + ': ' + k + ' is answered twice');
      seen.add(k);
    });
  });
  return routes;
}

const pathMatch = (r, p) => typeof r.path === 'string' ? (r.path === p ? [p] : null) : p.match(r.path);
const methodOk = (r, m) => r.method === '*' || [].concat(r.method).indexOf(m) >= 0;

/* hooks: { currentUser(req, env), ownerGate(env, req, me), rateAllowed(env, req, bucket),
            readBody(req), refuse(kind, extra) → Response } — kind is one of
   'not_found', 'method', 'auth', 'age', 'rate', 'large'. */
export async function dispatch(routes, req, env, url, ctx, hooks) {
  const p = url.pathname.replace(/^\/api\//, '');
  const method = req.method;
  let found = null, m = null;
  const allow = [];
  let owner = false;
  for (const r of routes) {
    const mm = pathMatch(r, p);
    if (!mm) continue;
    if (r.auth === 'owner') owner = true;
    if (methodOk(r, method)) { found = r; m = mm; break; }
    allow.push(...(r.method === '*' ? METHODS : [].concat(r.method)));
  }
  let me = null;
  if (owner || (found && found.auth === 'owner')) {
    me = await hooks.currentUser(req, env);
    if (!found || found.auth !== 'owner' || !me || !hooks.ownerGate || !(await hooks.ownerGate(env, req, me))) return hooks.refuse('not_found');
  }
  if (!found) return allow.length ? hooks.refuse('method', { allow: [...new Set(allow)] }) : hooks.refuse('not_found');

  if (found.auth !== 'public' && found.auth !== 'owner') {
    me = await hooks.currentUser(req, env);
    if (!me && found.auth === 'user') return hooks.refuse('auth');
    if (me && !(found.ageOpen === true || (found.ageOpen || []).indexOf(method) >= 0)) {
      const code = await hooks.ageGate(env, me); if (code) return hooks.refuse('age', { code });
    }
  }
  if (found.rate && !(await hooks.rateAllowed(env, req, found.rate))) return hooks.refuse('rate', { bucket: found.rate });

  /* Always a plain object (worker/input.js): null, an array or broken JSON
     is an empty request, which each route refuses with 400 — never a 500. */
  const body = method === 'POST' || method === 'DELETE' ? await (found.raw ? hooks.readRaw : hooks.readBody)(req, found.max) : {};
  if (body == null) return hooks.refuse('large');

  /* Pushes go out after the answer: a slow push service must not slow a send. */
  const later = pr => { if (ctx && ctx.waitUntil) ctx.waitUntil(pr); else return pr; };
  return found.handler({ req, env, url, later, p, method, body, me, m });
}
