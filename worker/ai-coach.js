/* OVERHUMAN — Worker: the coach's AI features beyond the explanation.

   Every feature here has the same shape, and the shape is the point:
     1. the body is checked against a strict pattern — anything else is 400,
        before a cent is spent;
     2. the app's rules have already decided what is allowed (which
        exercises, which numbers); the model only orders and words it;
     3. the reply is somebody else's text: it is parsed into a fixed shape and
        refused if it names an exercise it was not offered or carries a figure
        — a refused reply is {off:true,reason:'shape'} and the app keeps its
        own rule-made answer;
     4. only a reply that passed is cached (aiAsk's `valid`), so a bad answer
        is never served again from the cache.
   The model is reached only through aiAsk() in index.js (limits, fallback,
   ledger); it arrives as a dependency so this file can be tested alone. */

const EX_RE = /^[a-z0-9_]{2,60}$/;
const words = s => String(s).trim().split(/\s+/).filter(Boolean).length;
function jsonIn(text) {
  const t = String(text || '');
  try { return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch (e) { return null; }
}

/* ---------- 2. a stand-in for a movement whose machine is taken ---------- */
export const SWAP = { min: 2, max: 8, keep: 5, why: 90, whyWords: 14, maxTokens: 350 };
export const SWAP_CODES = ['same', 'part', 'family', 'len', 'eq', 'known'];

/* The cleaned request, or null when it is not one. Refused, not trimmed. */
export function swapBody(b) {
  if (!b || typeof b !== 'object') return null;
  const lang = b.lang === 'en' ? 'en' : (b.lang === 'uk' || b.lang == null ? 'uk' : null);
  if (!lang || !EX_RE.test(String(b.from || ''))) return null;
  const c = b.cands;
  if (!Array.isArray(c) || c.length < SWAP.min || c.length > SWAP.max) return null;
  const seen = new Set([b.from]);
  for (const x of c) {
    if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
    if (Object.keys(x).some(k => k !== 'id' && k !== 'why')) return null;
    if (!EX_RE.test(String(x.id || '')) || seen.has(x.id)) return null;
    seen.add(x.id);
    if (!Array.isArray(x.why) || x.why.length > SWAP_CODES.length || x.why.some(w => !SWAP_CODES.includes(w))) return null;
  }
  return { from: b.from, lang, cands: c.map(x => ({ id: x.id, why: x.why.slice() })) };
}

export function swapPrompt(d) {
  const lang = d.lang === 'en' ? 'English' : 'Ukrainian, informal "ти", gender-neutral (no past-tense verbs that show gender)';
  return 'A lifter is mid-workout and the equipment for one exercise is taken. The app\'s rules have already chosen ' +
    'the only allowed replacements: each works the same muscles, so the week\'s volume still lands where planned.\n' +
    'Exercise being replaced (catalogue id): ' + d.from + '\n' +
    'Allowed replacements, with the rules\' reason codes (same = same primary muscles, part = shares the main muscle, ' +
    'family = similar movement, len = also loads the muscle at long length, eq = different equipment, known = the lifter has done it before):\n' +
    JSON.stringify(d.cands) + '\n' +
    'Pick the best ' + Math.min(SWAP.keep, d.cands.length) + ' or fewer (at least ' + Math.min(3, d.cands.length) + '), best first, ' +
    'for a natural lifter training for muscle growth. For each give one short reason in ' + lang + ', at most 12 words, ' +
    'no numbers, no other exercise names.\n' +
    'Answer with JSON only: {"pick":[{"id":"<one of the ids above>","why":"..."}]}';
}

/* The reply as [{id, why}], or null. Ids only from the offer, no repeats,
   no figures, short. */
export function swapParse(text, d) {
  const o = jsonIn(text);
  if (!o || !Array.isArray(o.pick)) return null;
  const offered = new Set(d.cands.map(c => c.id)), seen = new Set(), out = [];
  for (const p of o.pick) {
    if (!p || typeof p.id !== 'string' || typeof p.why !== 'string') return null;
    if (!offered.has(p.id) || seen.has(p.id)) return null;
    const why = p.why.trim();
    if (!why || why.length > SWAP.why || words(why) > SWAP.whyWords) return null;
    if (/\d|[<>]|https?:|www\./i.test(why)) return null;
    seen.add(p.id); out.push({ id: p.id, why });
  }
  const need = Math.min(3, d.cands.length);
  if (out.length < need || out.length > SWAP.keep) return null;
  return out;
}

/* POST /api/ai/swap — below the session gate. */
export async function swapRoute(env, me, body, dep) {
  const d = swapBody(body);
  if (!d) return dep.bad('Запит не схожий на перелік замін');
  if (!dep.aiProviders(env).length) return dep.json({ off: true, reason: 'unset' });
  const r = await dep.aiAsk(env, me, 'swap', swapPrompt(d), {
    hash: await dep.aiHash('swap:v1:' + JSON.stringify(d)),
    maxTokens: SWAP.maxTokens,
    valid: txt => !!swapParse(txt, d),
  });
  if (r.off) return dep.json(r);
  const pick = swapParse(r.text, d);
  if (!pick) return dep.json({ off: true, reason: 'shape' });
  return dep.json({ pick, cached: !!r.cached });
}
