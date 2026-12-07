/* OVERHUMAN — what people who marked the same thing saw, together
   Opt-in only, and anonymous by construction:
   · the phone sends summaries, never days: per entry, the averages with and
     without it (or before and since) for sleep, energy, training, soreness
     and weight — the same numbers its own patterns screen shows;
   · it sends them under a random contributor id made on the phone, with no
     account token: this route is reached without signing in, so nothing here
     can be joined to a person;
   · revoking deletes every row under that id;
   · an entry is shown only when at least K contributors stand behind it, and
     below that the count itself is not given away.

   Names are typed by people: "BPC-157", "bpc 157", "БПЦ 157" are one thing.
   They are folded to a key: lower case, Cyrillic transliterated, everything
   but letters and digits dropped. */
import { once } from './lib/db.js';
import { recs } from './input.js';

export const RESEARCH_K = 30;
const METRICS = ['sleep', 'energy', 'train', 'recovery', 'weight'];
const TR = { а:'a',б:'b',в:'v',г:'h',ґ:'g',д:'d',е:'e',є:'ye',ж:'zh',з:'z',и:'y',і:'i',ї:'yi',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'kh',ц:'ts',ч:'ch',ш:'sh',щ:'shch',ь:'',ю:'yu',я:'ya',ы:'y',э:'e',ъ:'',ё:'yo' };
export function researchKey(s) {
  const t = String(s || '').toLowerCase().split('').map(c => TR[c] != null ? TR[c] : c).join('');
  /* Cyrillic "бпц" reads back as "bpts"; the usual spellings of the common
     ones are folded by hand. */
  return t.replace(/[^a-z0-9]/g, '').replace(/^bpts/, 'bpc').slice(0, 40);
}

async function tables(env) {
  return once(env, 'research:tables', async env => {
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS research (
    cid TEXT NOT NULL, key TEXT NOT NULL, label TEXT NOT NULL, metrics TEXT NOT NULL, updated_at INTEGER NOT NULL,
    PRIMARY KEY (cid, key))`).run();
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_research_key ON research(key)').run();
  });
}
const num = v => (typeof v === 'number' && isFinite(v)) ? Math.round(v * 1000) / 1000 : null;
function cleanMetrics(m) {
  const out = {};
  METRICS.forEach(k => {
    const x = m && m[k]; if (!x) return;
    const w = num(x.w), o = num(x.o);
    if (w == null || o == null) return;
    out[k] = { w, o };
  });
  return out;
}
const okCid = c => /^[a-z0-9]{16,40}$/.test(String(c || ''));

export async function researchPut(env, b) {
  await tables(env);
  if (!okCid(b.cid)) return { error: 'cid' };
  const items = recs(b.items, 40).map(x => ({
    key: x.cat ? 'cat:' + String(x.cat).replace(/[^a-z0-9]/g, '').slice(0, 20) : researchKey(x.label),
    label: String(x.label || '').slice(0, 40), metrics: cleanMetrics(x.metrics) })).filter(x => x.key && x.key !== 'cat:' && Object.keys(x.metrics).length);
  const stmts = [env.DB.prepare('DELETE FROM research WHERE cid=?1').bind(b.cid)];
  items.forEach(x => stmts.push(env.DB.prepare('INSERT OR REPLACE INTO research (cid,key,label,metrics,updated_at) VALUES (?1,?2,?3,?4,?5)')
    .bind(b.cid, x.key, x.label, JSON.stringify(x.metrics), Date.now())));
  await env.DB.batch(stmts);
  return { ok: true, n: items.length };
}
export async function researchDrop(env, cid) {
  await tables(env);
  if (!okCid(cid)) return { error: 'cid' };
  await env.DB.prepare('DELETE FROM research WHERE cid=?1').bind(cid).run();
  return { ok: true };
}
/* The pooled view of one entry: per metric, how many people and the mean of
   their with/without averages. Nothing at all below K. */
export function pool(rows, k) {
  if (!rows || rows.length < (k || RESEARCH_K)) return { enough: false };
  const out = { enough: true, people: rows.length, metrics: {} };
  METRICS.forEach(m => {
    const v = rows.map(r => { try { return JSON.parse(r.metrics)[m]; } catch (e) { return null; } }).filter(Boolean);
    if (v.length < (k || RESEARCH_K)) return;
    const w = v.reduce((a, x) => a + x.w, 0) / v.length, o = v.reduce((a, x) => a + x.o, 0) / v.length;
    out.metrics[m] = { n: v.length, w: num(w), o: num(o) };
  });
  return out;
}
export async function researchGet(env, q) {
  await tables(env);
  const key = q.cat ? 'cat:' + String(q.cat).replace(/[^a-z0-9]/g, '').slice(0, 20) : researchKey(q.label);
  if (!key) return { enough: false };
  const { results } = await env.DB.prepare('SELECT metrics FROM research WHERE key=?1').bind(key).all();
  return pool(results, RESEARCH_K);
}
