/* OVERHUMAN — body fat from progress photos, by Claude, only when asked.

   Off unless the person turned it on AND agreed to send photos to the AI
   (the app asks once, on its own screen; the request carries consent:true
   and is refused without it). What travels: one or two photos of ONE pose
   (now, and optionally an earlier one to compare), the sex, the age in
   years, the height. Nothing else about the person, no account details.

   The photos are not stored, logged or cached anywhere on our side: they are
   read from the request, put into the one call, and dropped. ai_calls keeps
   what every AI call keeps (kind, time, tokens, cost) and nothing of the
   content; ai_cache is not used, on purpose.

   Only Claude, and a model that sees pictures well (Sonnet by default,
   BODY_AI_MODEL overrides). No second provider: a body photo goes to one
   place the person agreed to, never on to a fallback.

   The reply is strict JSON and is checked here before anyone sees it:
     { refuse: null | "no_body" | "several_people" | "not_photo" | "minor",
       range_low, range_high,           percent fat, 3–50, at least 3 apart
       confidence: "low"|"medium"|"high",
       comparable: true|false|null,     null when there is one photo
       trend: "leaner"|"same"|"fuller"|"unclear"|null,
       notes: [codes] }                  lighting_differs, pose_differs, …
   A range narrower than 4 points is widened to 4 around its middle — a
   picture cannot tell 15 % from 16 % — and a trend between photos that are
   not comparable is "unclear", whatever the model said. No free text from
   the model reaches the screen: notes are codes the app words itself, so
   nothing about looks can be said.

   Order: session → consent and age → the person's own limit (BODY_AI_DAY,
   default 1 a day) → the photos → the shared AI ledger (aiReserve: the
   per-user and per-day budgets every AI feature shares) → one call → check.
   Error codes, never sentences: bodyai.consent, bodyai.minor, bodyai.body,
   bodyai.photo, bodyai.limit, bodyai.unset, bodyai.down, bodyai.shape.   */

export const BODYAI = {
  model: 'claude-sonnet-5-5',
  perDay: 1,
  maxImgB64: 1600 * 1024,                // one photo as base64, ~1.2 MB of JPEG
  minImgBytes: 2000,
  maxTokens: 300,
  timeout: 30000,
  minWidth: 4,
};
export const BODYAI_NOTES = ['lighting_differs', 'pose_differs', 'distance_differs', 'clothing_differs',
  'blurry', 'partial_body', 'heavy_clothing', 'pump_or_flex'];
const REFUSE = ['no_body', 'several_people', 'not_photo', 'minor'];

/* The request, made safe: {sex, age, height, pose, now, prev} or {error}. */
export function bodyAiBody(b, year) {
  if (!b || b.consent !== true) return { error: 'bodyai.consent' };
  const sex = b.sex === 'm' || b.sex === 'f' ? b.sex : null;
  const born = Number.isInteger(b.born) ? b.born : null;
  const age = born ? year - born : null;
  if (!sex || !age || age > 100) return { error: 'bodyai.body' };
  if (age < 18) return { error: 'bodyai.minor' };
  const height = typeof b.height === 'number' && b.height >= 120 && b.height <= 230 ? Math.round(b.height) : null;
  const pose = ['front', 'side', 'back'].indexOf(b.pose) >= 0 ? b.pose : null;
  if (!pose) return { error: 'bodyai.body' };
  const img = x => {
    if (typeof x !== 'string' || x.length > BODYAI.maxImgB64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(x)) return null;
    let head;
    try { head = atob(x.slice(0, 8)); } catch (e) { return null; }
    if (head.charCodeAt(0) !== 0xFF || head.charCodeAt(1) !== 0xD8 || x.length * 3 / 4 < BODYAI.minImgBytes) return null;
    return x;
  };
  const now = img(b.now);
  if (!now) return { error: 'bodyai.photo' };
  const prev = b.prev == null ? null : img(b.prev);
  if (b.prev != null && !prev) return { error: 'bodyai.photo' };
  return { sex, age, height, pose, now, prev };
}

export function bodyAiPrompt(d) {
  const who = (d.sex === 'm' ? 'a man' : 'a woman') + ', ' + d.age + ' years old' + (d.height ? ', ' + d.height + ' cm tall' : '');
  return [
    'You estimate body-fat percentage from a progress photo for a fitness app. The person is ' + who +
      ', photographed from the ' + d.pose + '. ' + (d.prev ? 'Image 1 is EARLIER, image 2 is NOW, same pose.' : 'There is one image.'),
    'Rules: give a RANGE, never one number. Judge only body composition: never comment on looks or attractiveness, and never suggest getting leaner.',
    'If there is no human body, more than one person, it is not a photograph, or the person looks under 18, set "refuse" to "no_body", "several_people", "not_photo" or "minor" and the numbers to null.',
    d.prev ? 'Say whether the two images are comparable (same light, pose, distance and clothing). If not, list why in notes and set trend to "unclear". If comparable, trend is "leaner", "same", "fuller" or "unclear" for the NOW image against the earlier one.'
           : 'Set comparable and trend to null.',
    'Notes may only be codes from: ' + BODYAI_NOTES.join(', ') + '.',
    'Answer with ONLY this JSON, no other text: {"refuse":null,"range_low":0,"range_high":0,"confidence":"low|medium|high","comparable":null,"trend":null,"notes":[]}',
  ].join('\n');
}

/* The model's reply, checked, or null if it is not the shape asked for. */
export function bodyAiParse(text, d) {
  let o;
  try {
    const s = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    o = JSON.parse(s);
  } catch (e) { return null; }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  if (o.refuse != null) return REFUSE.indexOf(o.refuse) >= 0 ? { refuse: o.refuse } : null;
  let lo = o.range_low, hi = o.range_high;
  if (typeof lo !== 'number' || typeof hi !== 'number' || !isFinite(lo) || !isFinite(hi)) return null;
  if (lo > hi) { const x = lo; lo = hi; hi = x; }
  if (lo < 3 || hi > 50) return null;
  if (hi - lo < BODYAI.minWidth) {
    const mid = (lo + hi) / 2;
    lo = Math.max(3, mid - BODYAI.minWidth / 2); hi = lo + BODYAI.minWidth;
  }
  if (hi - lo > 15) return null;                  // too wide to say anything
  const confidence = ['low', 'medium', 'high'].indexOf(o.confidence) >= 0 ? o.confidence : null;
  if (!confidence) return null;
  const notes = Array.isArray(o.notes) ? o.notes.filter(n => BODYAI_NOTES.indexOf(n) >= 0).slice(0, 6) : [];
  let comparable = null, trend = null;
  if (d.prev) {
    comparable = o.comparable === true;
    trend = comparable && ['leaner', 'same', 'fuller', 'unclear'].indexOf(o.trend) >= 0 ? o.trend : 'unclear';
  }
  return { refuse: null, lo: Math.round(lo), hi: Math.round(hi), confidence, comparable, trend, notes };
}

/* One call to Claude with the pictures. Throws nothing: {text,tin,tout} or {down:true}. */
async function bodyAiCall(env, model, d) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), BODYAI.timeout);
  const img = s => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: s } });
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', signal: ctl.signal,
      headers: { 'content-type': 'application/json', 'x-api-key': env.AI_IMPORT_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model, max_tokens: BODYAI.maxTokens, messages: [{ role: 'user',
        content: (d.prev ? [img(d.prev), img(d.now)] : [img(d.now)]).concat([{ type: 'text', text: bodyAiPrompt(d) }]) }] }),
    });
    if (!res.ok) return { down: true, refused: res.status >= 400 && res.status < 500 && res.status !== 429 };
    const j = await res.json();
    const text = ((j.content || []).find(x => x.type === 'text') || {}).text || '';
    const u = j.usage || {};
    return { text, tin: u.input_tokens || 0, tout: u.output_tokens || 0 };
  } catch (e) { return { down: true }; }
  finally { clearTimeout(timer); }
}

/* dep: {json, bad, aiTables, aiReserve, aiSettle, aiRelease, aiCost} from the Worker. */
export async function bodyAiRoute(env, me, body, dep) {
  const d = bodyAiBody(body, new Date().getUTCFullYear());
  if (d.error) return dep.json({ error: d.error }, d.error === 'bodyai.minor' ? 403 : 400);
  if (!env.AI_IMPORT_KEY) return dep.json({ off: true, reason: 'bodyai.unset' });
  await dep.aiTables(env);
  const perDay = Number.isFinite(+env.BODY_AI_DAY) && +env.BODY_AI_DAY >= 0 ? +env.BODY_AI_DAY : BODYAI.perDay;
  const used = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM ai_calls WHERE user_id = ?1 AND kind = 'bodyfat_photo' AND created_at > ?2"
  ).bind(me.id, Date.now() - 24 * 3600 * 1000).first();
  if (used && used.n >= perDay) return dep.json({ error: 'bodyai.limit' }, 429);
  const model = env.BODY_AI_MODEL || BODYAI.model;
  /* An image is about 1 600 tokens at the size the app sends. */
  const est = dep.aiCost(model, (d.prev ? 2 : 1) * 1600 + 500, BODYAI.maxTokens);
  const seat = await dep.aiReserve(env, me, 'bodyfat_photo', est);
  if (seat.no) return dep.json({ error: 'bodyai.limit', limit: seat.no }, 429);
  const r = await bodyAiCall(env, model, d);
  if (r.down) {
    if (!r.refused) await dep.aiRelease(env, seat.id);
    return dep.json({ off: true, reason: 'bodyai.down' });
  }
  await dep.aiSettle(env, seat.id, { provider: 'claude', model, tin: r.tin, tout: r.tout, usd: dep.aiCost(model, r.tin, r.tout) });
  const out = bodyAiParse(r.text, d);
  if (!out) return dep.json({ off: true, reason: 'bodyai.shape' });
  return dep.json(out);
}
