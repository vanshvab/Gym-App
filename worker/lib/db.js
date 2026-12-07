/* OVERHUMAN — tables made on first use, once per database (D2).

   Several modules create their tables the first time they need them, so no one
   has to run a migration by hand on the two D1 databases. They used to remember
   that with a module-level `let ready = true`: the first database an isolate
   touched made the flag true for every other one — the second Cloudflare
   account's database, or the next test's — and that one never got its tables.
   This remembers per database. */

const DONE = new WeakMap();

/* Run make(env) the first time `key` is asked for on this env.DB, and never
   again for it. Two calls at once share one run; a failed run is forgotten,
   so the next request tries again. */
export async function once(env, key, make) {
  let seen = DONE.get(env.DB);
  if (!seen) { seen = new Map(); DONE.set(env.DB, seen); }
  if (!seen.has(key)) {
    const p = Promise.resolve().then(() => make(env));
    seen.set(key, p);
    p.catch(() => { if (seen.get(key) === p) seen.delete(key); });
  }
  return seen.get(key);
}
