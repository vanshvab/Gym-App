/* OVERHUMAN — the database brings itself up to schema.sql.

   What this is for: #86 (15 Dec) added comments, workout_photos and
   account_erase to schema.sql, and nothing ever applied them to the live D1.
   The feed's `SELECT COUNT(*) FROM comments` threw, /api/feed answered 500 and
   the app said "No connection". Each Cloudflare account has its own database,
   and Workers Builds deploys the code without touching either one.

   So the Worker applies schema.sql itself, the first time an isolate serves a
   request (or runs the cron), once per database (lib/db.js `once`):

     1. one read: has this exact schema.sql (its SHA-256) been applied here?
        Yes → done. That is the whole cost on every isolate after the first.
     2. every CREATE TABLE in the file, as one batch (all IF NOT EXISTS);
     3. the columns each table has (PRAGMA table_info, one batch), and an
        ALTER TABLE … ADD COLUMN, with the file's own definition, for each
        column the file has and the database lacks — CREATE TABLE IF NOT
        EXISTS never adds a column to a table that already exists;
     4. every CREATE INDEX, as one batch (after the columns they index);
     5. the version row in schema_meta.

   Nothing here drops or changes anything: a table or a column the database has
   and the file does not is left alone. A batch is one query against D1's limit
   per invocation (50 on Workers Free), so the whole run is at most five
   queries plus one per missing column.

   Why here and not in the deploy (`wrangler d1 execute --remote` in the build):
   the deploy commands of the two accounts live in each account's dashboard, a
   build token with D1 rights would have to be made and kept in both, the
   [build] command also runs on every `wrangler dev`, and a build that cannot
   reach the database either fails the deploy or ships code without its
   tables. The Worker always has its own database binding, on both accounts,
   on any new account and in every test.

   A failed run does not stop the request — it does what it would have done
   without this — and is tried again by a later request, at most once a minute
   per isolate, and the version row is not written until a run has fully
   worked. */

import { SCHEMA_SQL } from './schema-sql.js';
import { sha256Hex } from './lib/crypto.js';

/* schema.sql as statements: comments out, split on `;`, quotes respected
   (`DEFAULT ''  -- legacy` is a string and then a comment). */
export function schemaStatements(sql) {
  const out = []; let cur = '', q = null;
  for (let i = 0; i < sql.length; i++) {
    const c = sql[i];
    if (q) { cur += c; if (c === q) q = null; continue; }
    if (c === "'" || c === '"') { q = c; cur += c; continue; }
    if (c === '-' && sql[i + 1] === '-') { while (i < sql.length && sql[i] !== '\n') i++; cur += '\n'; continue; }
    if (c === ';') { if (cur.trim()) out.push(cur.trim()); cur = ''; continue; }
    cur += c;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

const unquote = s => s.replace(/^["`\[]|["`\]]$/g, '');

/* The parts between the outer brackets of a CREATE TABLE, split on the commas
   that are not inside brackets or quotes. */
function tableParts(stmt) {
  const a = stmt.indexOf('('), b = stmt.lastIndexOf(')');
  const body = stmt.slice(a + 1, b), parts = [];
  let cur = '', depth = 0, q = null;
  for (const c of body) {
    if (q) { cur += c; if (c === q) q = null; continue; }
    if (c === "'" || c === '"') q = c;
    if (c === '(') depth++;
    if (c === ')') depth--;
    if (c === ',' && !depth) { parts.push(cur.trim()); cur = ''; continue; }
    cur += c;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

/* { tables: [{ name, sql, columns: [{ name, def }] }], indexes: [sql], other: [sql] } */
export function schemaParse(sql) {
  const tables = [], indexes = [], other = [];
  for (const s of schemaStatements(sql)) {
    const t = s.match(/^CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+("?[\w]+"?)\s*\(/i);
    if (t) {
      const columns = tableParts(s)
        .filter(p => !/^(PRIMARY\s+KEY|UNIQUE|FOREIGN\s+KEY|CHECK|CONSTRAINT)\b/i.test(p))
        .map(p => { const m = p.match(/^("[^"]+"|`[^`]+`|\[[^\]]+\]|\w+)\s*([\s\S]*)$/); return { name: unquote(m[1]), def: m[2].replace(/\s+/g, ' ').trim() }; });
      tables.push({ name: unquote(t[1]), sql: s, columns });
    } else if (/^CREATE\s+(UNIQUE\s+)?INDEX\s+IF\s+NOT\s+EXISTS\b/i.test(s)) indexes.push(s);
    else other.push(s);
  }
  return { tables, indexes, other };
}

/* A column SQLite cannot add to a table that exists: ALTER TABLE ADD COLUMN
   refuses PRIMARY KEY and UNIQUE, and NOT NULL without a DEFAULT. Such a
   column can only be one its table was created with
   (test/worker-schema.test.js holds the list). */
export function columnAddable(def) {
  if (/\bPRIMARY\s+KEY\b|\bUNIQUE\b/i.test(def)) return false;
  if (/\bNOT\s+NULL\b/i.test(def) && !/\bDEFAULT\b/i.test(def)) return false;
  return true;
}

let PARSED = null, HASH = null;
const parsed = () => PARSED || (PARSED = schemaParse(SCHEMA_SQL));
export async function schemaHash() { return HASH || (HASH = await sha256Hex(SCHEMA_SQL)); }

/* Bring env.DB up to schema.sql. Returns what it did, for the tests and the
   log: { ran: false } when this version was already applied, else the tables
   it created, the columns it added and the ones it could not. Throws when D1
   fails, so the version row is written only after a run that worked. */
export async function schemaApply(env, sql) {
  const DB = env.DB, P = sql ? schemaParse(sql) : parsed();
  const key = 'schema:' + (sql ? await sha256Hex(sql) : await schemaHash());
  const seen = await DB.prepare('SELECT 1 AS y FROM schema_meta WHERE k = ?1').bind(key).first().catch(() => null);
  if (seen) return { ran: false };
  const had = new Set(((await DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all()).results || []).map(r => r.name));
  await DB.batch(P.tables.map(t => DB.prepare(t.sql)));
  const info = await DB.batch(P.tables.map(t => DB.prepare('PRAGMA table_info("' + t.name + '")')));
  const added = [], refused = [];
  for (let i = 0; i < P.tables.length; i++) {
    const t = P.tables[i], have = new Set(((info[i] && info[i].results) || []).map(r => r.name));
    for (const c of t.columns) {
      if (have.has(c.name)) continue;
      if (!columnAddable(c.def)) { refused.push(t.name + '.' + c.name); continue; }
      try { await DB.prepare('ALTER TABLE "' + t.name + '" ADD COLUMN "' + c.name + '" ' + c.def).run(); added.push(t.name + '.' + c.name); }
      catch (e) { if (!/duplicate column/i.test(String(e && e.message))) throw e; }   // another isolate added it first
    }
  }
  if (P.indexes.length) await DB.batch(P.indexes.map(s => DB.prepare(s)));
  if (refused.length) throw new Error('schema: cannot add ' + refused.join(', ') + ' to an existing table (NOT NULL needs a DEFAULT; PRIMARY KEY and UNIQUE need a new table)');
  await DB.prepare('INSERT OR IGNORE INTO schema_meta (k, at) VALUES (?1, ?2)').bind(key, Date.now()).run();
  return { ran: true, created: P.tables.map(t => t.name).filter(n => !had.has(n)), added };
}

/* Once per database per isolate, never in the way of the request. */
const STATE = new WeakMap();
const RETRY_MS = 60 * 1000;
export async function schemaReady(env) {
  if (!env || !env.DB) return;
  let s = STATE.get(env.DB);
  if (s && (s.ok || s.run || Date.now() - s.failedAt < RETRY_MS)) return s.run;
  s = { ok: false, failedAt: 0, run: null };
  STATE.set(env.DB, s);
  s.run = schemaApply(env).then(r => {
    s.ok = true; s.run = null;
    if (r.ran && (r.created.length || r.added.length)) console.log('schema applied', JSON.stringify(r));
  }, e => {
    s.failedAt = Date.now(); s.run = null;
    console.log('schema', e && e.message || e);
  });
  return s.run;
}
