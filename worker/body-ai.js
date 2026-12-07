/* OVERHUMAN — body fat from progress photos, by Claude, only when asked.

   Off unless the person turned it on AND agreed to send photos to the AI
   (the app asks once, on its own screen; the request carries consent:true
   and is refused without it). What travels: the photos of ONE check-in —
   front, side and back in ONE request, which is more accurate than three
   separate guesses; a pose that is missing is left out — and optionally the
   earlier check-in to compare, the sex, the age in years, the height. Nothing else about the person, no account details.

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

   A reply that cannot be read is not the end. The same model is asked again
   with a stricter instruction that says why the first answer failed; if that
   fails too, or the model declines a normal fitness photo (no_body /
   not_photo), the same photos go once to the stronger model (BODY_AI_ESCALATE,
   Opus by default). Only then does the person hear "could not estimate"
   (bodyai.unclear: nothing usable came back; bodyai.down: the service did not
   answer). A call that ends without an estimate is released — it costs the
   person nothing against the allowance. One estimate, however many attempts it
   took, is ONE entry in the ledger, with the tokens of all of them.
   Only the reason CODE of a failed attempt is logged, never content.

   Order: session → consent and age → the photos → the shared AI ledger
   (aiReserve: Sonnet is a strong model, so the call counts against the
   generous strong allowance every such feature shares, AI_STRONG_DAY, and
   the abuse guards — no allowance of its own any more: Ivan, 7 Dec, "so
   people do not keep running into it") → one call → check.
   Error codes, never sentences: bodyai.consent, bodyai.minor, bodyai.body,
   bodyai.photo, bodyai.limit, bodyai.unset, bodyai.down, bodyai.unclear.   */

export const BODYAI = {
  model: 'claude-sonnet-5-5',
  maxImgB64: 1600 * 1024,                // one photo as base64, ~1.2 MB of JPEG
  minImgBytes: 2000,
  maxTokens: 400,
  escalate: 'claude-opus-5-5',
  timeout: 30000,
  minWidth: 4,
};
/* What the model may say about the photos. The first group is about comparing
   two sets; the second is about taking better photos next time. The app
   words each one itself, so no sentence from the model reaches the screen. */
export const BODYAI_NOTES = ['lighting_differs', 'pose_differs', 'distance_differs', 'clothing_differs',
  'blurry', 'partial_body', 'heavy_clothing', 'pump_or_flex',
  'too_dark', 'harsh_light', 'too_close', 'tilted', 'busy_background'];
const REFUSE = ['no_body', 'several_people', 'not_photo', 'minor'];

export const BODYAI_POSES = ['front', 'side', 'back'];

/* The request, made safe: {sex, age, height, now:{pose:b64}, prev:{pose:b64}|null, poses}
   or {error}. `now` and `prev` are sets keyed by pose. The older shape (one
   `pose`, `now` and `prev` as single photos) is still read, for an app that
   was installed before sets and has not updated yet. */
export function bodyAiBody(b, year) {
  if (!b || b.consent !== true) return { error: 'bodyai.consent' };
  const sex = b.sex === 'm' || b.sex === 'f' ? b.sex : null;
  const born = Number.isInteger(b.born) ? b.born : null;
  const age = born ? year - born : null;
  if (!sex || !age || age > 100) return { error: 'bodyai.body' };
  if (age < 18) return { error: 'bodyai.minor' };
  const height = typeof b.height === 'number' && b.height >= 120 && b.height <= 230 ? Math.round(b.height) : null;
  const img = x => {
    if (typeof x !== 'string' || x.length > BODYAI.maxImgB64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(x)) return null;
    let head;
    try { head = atob(x.slice(0, 8)); } catch (e) { return null; }
    if (head.charCodeAt(0) !== 0xFF || head.charCodeAt(1) !== 0xD8 || x.length * 3 / 4 < BODYAI.minImgBytes) return null;
    return x;
  };
  /* A set: an object of poses, or the old single photo under `pose`. null = no set. */
  const set = (v, pose) => {
    if (v == null) return { none: true };
    if (typeof v === 'string') {
      if (BODYAI_POSES.indexOf(pose) < 0) return { error: 'bodyai.body' };
      v = { [pose]: v };
    }
    if (typeof v !== 'object' || Array.isArray(v)) return { error: 'bodyai.photo' };
    const out = {};
    for (const k of Object.keys(v)) {
      if (BODYAI_POSES.indexOf(k) < 0) return { error: 'bodyai.body' };
      const x = img(v[k]);
      if (!x) return { error: 'bodyai.photo' };
      out[k] = x;
    }
    return Object.keys(out).length ? { set: out } : { none: true };
  };
  const nowS = set(b.now, b.pose);
  if (nowS.error) return { error: nowS.error };
  if (nowS.none) return { error: 'bodyai.photo' };
  const prevS = set(b.prev, b.pose);
  if (prevS.error) return { error: prevS.error };
  if (prevS.none && b.prev != null) return { error: 'bodyai.photo' };
  return { sex, age, height, now: nowS.set, prev: prevS.set || null,
    poses: BODYAI_POSES.filter(p => nowS.set[p]) };
}

/* The images go in a fixed order — earlier set first (if any), then now, each in
   front, side, back order — and the prompt says which is which. */
export function bodyAiImages(d) {
  const out = [];
  if (d.prev) BODYAI_POSES.forEach(p => { if (d.prev[p]) out.push({ when: 'earlier', pose: p, data: d.prev[p] }); });
  BODYAI_POSES.forEach(p => { if (d.now[p]) out.push({ when: 'now', pose: p, data: d.now[p] }); });
  return out;
}

export function bodyAiPrompt(d, why) {
  const who = (d.sex === 'm' ? 'a man' : 'a woman') + ', ' + d.age + ' years old' + (d.height ? ', ' + d.height + ' cm tall' : '');
  const list = bodyAiImages(d).map((x, i) => 'Image ' + (i + 1) + ': ' + (d.prev ? x.when.toUpperCase() + ', ' : '') + x.pose + ' view.').join(' ');
  return [
    'You estimate body-fat percentage from progress photos for a fitness app. The person is ' + who +
      '. The photos are ONE check-in of the same person' + (d.poses.length > 1 ? ' from several angles: use all of them together for ONE estimate.' : ' (a single angle).') + ' ' + list,
    'Rules: give ONE RANGE for the NOW photos, never one number. Judge only body composition: never comment on looks or attractiveness, and never suggest getting leaner.',
    'These are ordinary fitness progress photos: a person in shorts or swimwear, shirtless or in a sports top, is normal and must be estimated. Refuse only for the reasons listed next.',
    'If there is no human body, more than one person, it is not a photograph, or the person looks under 18, set "refuse" to "no_body", "several_people", "not_photo" or "minor" and the numbers to null.',
    d.prev ? 'Say whether the EARLIER and NOW photos are comparable (same light, pose, distance and clothing). If not, list why in notes and set trend to "unclear". If comparable, trend is "leaner", "same", "fuller" or "unclear" for NOW against EARLIER.'
           : 'Set comparable and trend to null.',
    'Notes may only be codes from: ' + BODYAI_NOTES.join(', ') + '.',
    'Notes also say what would make the NEXT photos better, using only these codes when they apply: too_dark, harsh_light, too_close, tilted, busy_background, partial_body, blurry, heavy_clothing.',
    'Answer with ONLY this JSON, no other text: {"refuse":null,"range_low":0,"range_high":0,"confidence":"low|medium|high","comparable":null,"trend":null,"notes":[]}',
  ].concat(why ? ['Your previous answer could not be used (' + why + '). Answer again with ONLY the JSON object. range_low and range_high are numbers between 3 and 50, at most 15 apart. If you are unsure, still give your best range and set confidence to "low". Do not refuse unless one of the listed refusal reasons clearly applies.'] : []).join('\n');
}

/* The model's reply, checked: {ok} or {why} — why is a code ('json', 'shape',
   'range', 'wide', 'confidence'), never content. A little forgiveness first:
   a ```json fence or a sentence around the object is cut away, and a range a
   point or two past the ends of what is possible (a lean man at 2–6 %) is
   pulled back to 3–50 instead of thrown away. */
export function bodyAiRead(text, d) {
  let o;
  const raw = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const cut = raw.indexOf('{') >= 0 && raw.lastIndexOf('}') > raw.indexOf('{') ? raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1) : raw;
  try { o = JSON.parse(cut); } catch (e) { return { why: 'json' }; }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return { why: 'shape' };
  if (o.refuse != null) return REFUSE.indexOf(o.refuse) >= 0 ? { ok: { refuse: o.refuse } } : { why: 'shape' };
  let lo = o.range_low, hi = o.range_high;
  if (typeof lo !== 'number' || typeof hi !== 'number' || !isFinite(lo) || !isFinite(hi)) return { why: 'range' };
  if (lo > hi) { const x = lo; lo = hi; hi = x; }
  if (hi < 3 || lo > 50) return { why: 'range' };
  lo = Math.max(3, lo); hi = Math.min(50, hi);
  if (hi - lo < BODYAI.minWidth) {
    const mid = (lo + hi) / 2;
    lo = Math.max(3, mid - BODYAI.minWidth / 2); hi = lo + BODYAI.minWidth;
  }
  if (hi - lo > 15) return { why: 'wide' };                // too wide to say anything
  const confidence = ['low', 'medium', 'high'].indexOf(o.confidence) >= 0 ? o.confidence : null;
  if (!confidence) return { why: 'confidence' };
  const notes = Array.isArray(o.notes) ? o.notes.filter(n => BODYAI_NOTES.indexOf(n) >= 0).slice(0, 8) : [];
  let comparable = null, trend = null;
  if (d.prev) {
    comparable = o.comparable === true;
    trend = comparable && ['leaner', 'same', 'fuller', 'unclear'].indexOf(o.trend) >= 0 ? o.trend : 'unclear';
  }
  return { ok: { refuse: null, lo: Math.round(lo), hi: Math.round(hi), confidence, comparable, trend, notes } };
}
export const bodyAiParse = (text, d) => bodyAiRead(text, d).ok || null;

/* One call to Claude with the pictures. Throws nothing: {text,tin,tout} or {down:true}. */
async function bodyAiCall(env, model, d, why) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), BODYAI.timeout);
  const img = x => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: x.data } });
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', signal: ctl.signal,
      headers: { 'content-type': 'application/json', 'x-api-key': env.AI_IMPORT_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model, max_tokens: BODYAI.maxTokens, messages: [{ role: 'user',
        content: bodyAiImages(d).map(img).concat([{ type: 'text', text: bodyAiPrompt(d, why) }]) }] }),
    });
    if (!res.ok) return { down: true, refused: res.status >= 400 && res.status < 500 && res.status !== 429 };
    const j = await res.json();
    const text = ((j.content || []).find(x => x.type === 'text') || {}).text || '';
    const u = j.usage || {};
    return { text, stop: j.stop_reason || '', tin: u.input_tokens || 0, tout: u.output_tokens || 0 };
  } catch (e) { return { down: true }; }
  finally { clearTimeout(timer); }
}

/* dep: {json, bad, aiTables, aiReserve, aiSettle, aiRelease, aiCost} from the Worker. */
export async function bodyAiRoute(env, me, body, dep) {
  const d = bodyAiBody(body, new Date().getUTCFullYear());
  if (d.error) return dep.json({ error: d.error }, d.error === 'bodyai.minor' ? 403 : 400);
  if (!env.AI_IMPORT_KEY) return dep.json({ off: true, reason: 'bodyai.unset' });
  await dep.aiTables(env);
  const model = env.BODY_AI_MODEL || BODYAI.model, strong = env.BODY_AI_ESCALATE || BODYAI.escalate;
  /* An image is about 1 600 tokens at the size the app sends. */
  const est = dep.aiCost(model, bodyAiImages(d).length * 1600 + 600, BODYAI.maxTokens);
  const seat = await dep.aiReserve(env, me, 'bodyfat_photo', est, model);
  if (seat.no) return dep.json({ error: 'bodyai.limit', limit: seat.no, retry: seat.retry }, 429);

  /* The attempts, in order: the model; the model again, told why it failed; the
     stronger model, told the same. A soft refusal on the first try (no body /
     not a photo — usually a model being careful with a normal fitness photo)
     skips straight to the stronger model. */
  const plan = [{ model, why: null }, { model, why: 'x' }, { model: strong, why: 'x' }];
  let tin = 0, tout = 0, usd = 0, last = model, why = null, answered = false, soft = null, out = null;
  for (let i = 0; i < plan.length && !out; i++) {
    const r = await bodyAiCall(env, plan[i].model, d, answered && plan[i].why ? why : null);
    if (r.down) { if (r.refused) break; why = 'down'; continue; }
    answered = true; last = plan[i].model;
    tin += r.tin; tout += r.tout; usd += dep.aiCost(plan[i].model, r.tin, r.tout);
    const rd = r.stop === 'refusal' ? { why: 'declined' } : bodyAiRead(r.text, d);
    if (rd.ok && rd.ok.refuse && i < 2 && (rd.ok.refuse === 'no_body' || rd.ok.refuse === 'not_photo')) {
      soft = rd.ok; why = 'the model said ' + rd.ok.refuse + ' for a normal fitness photo'; i = 1; continue;
    }
    if (rd.ok) { out = rd.ok; break; }
    why = rd.why === 'wide' ? 'the range was wider than 15 points' : rd.why === 'range' ? 'the range was not two numbers' :
      rd.why === 'json' ? 'it was not a JSON object' : rd.why === 'declined' ? 'the answer was empty' : 'a field was missing or wrong';
    console.log('bodyai attempt ' + (i + 1) + ' unusable: ' + rd.why);
  }
  if (!out && soft) out = soft;                        // the stronger model could not do better: say what was said
  if (!out) {
    await dep.aiRelease(env, seat.id);                 // nothing came of it: nothing is counted
    return dep.json({ off: true, reason: answered ? 'bodyai.unclear' : 'bodyai.down' });
  }
  await dep.aiSettle(env, seat.id, { provider: 'claude', model: last, tin, tout, usd });
  return dep.json(out);
}
