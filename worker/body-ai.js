/* OVERHUMAN — body fat from progress photos, by Claude, only when asked.

   Off unless the person turned it on AND agreed to send photos to the AI
   (the app asks once, on its own screen; the request carries consent:true
   and is refused without it). The server checks its own records too: the
   account's AI consent, and the body-photo consent, which the first request
   writes down (worker/consent.js, kind bodyai) and which, once withdrawn,
   refuses the estimate. What travels: the photos of ONE check-in —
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
   answer). Every attempt the provider answered, or that was cut at our
   deadline after it was sent, was paid for, so it is counted in money: one
   estimate, however many attempts it took and whether or not it gave a
   number, is ONE entry in the ledger with the tokens and cost of all of
   them. One that ends without an estimate does not use up the strong
   allowance (tier 'failed'), but it counts toward the abuse guards and the
   money caps. Only a request no attempt of which reached Claude is released.
   The reservation is made at the most the plan can cost (every attempt, the
   stronger model's included) and settled to what was spent.
   Only the reason CODE of a failed attempt is logged, never content.

   Order: session → consent and age → the photos → the shared AI ledger
   (aiReserve: Sonnet is a strong model, so the call counts against the
   generous strong allowance every such feature shares, AI_STRONG_DAY, and
   the abuse guards — no allowance of its own any more: Ivan, 7 Dec, "so
   people do not keep running into it") → one call → check.
   Error codes, never sentences: bodyai.consent, bodyai.minor, bodyai.body,
   bodyai.photo, bodyai.limit, bodyai.unset, bodyai.down, bodyai.unclear,
   bodyai.provider (the key, its permission or its credit failed;
   worker/ai-fault.js).                                                       */
import { aiFaultOf, aiKeyAlarm, aiKeyOk } from './ai-fault.js';

export const BODYAI = {
  model: 'claude-sonnet-5-5',
  maxImgB64: 1600 * 1024,                // one photo as base64, ~1.2 MB of JPEG
  minImgBytes: 2000,
  maxTokens: 1000,                       // room for the zone-by-zone reading before the range
  promptV: 2,                            // the brief's version; the app keys its saved estimates by it (PF_PROMPT in photofat.js)
  escalate: 'claude-opus-5-5',
  timeout: 30000,                        // one attempt
  budget: 75000,                         // all attempts together: the app gives up at 90 s, and a reply it no longer waits for is paid for and lost
  minLeft: 20000,                        // below this a new attempt cannot finish, so none is started
  minWidth: 4,
};
/* What the model may say about the photos. The first group is about comparing
   two sets; the second is about taking better photos next time. The app
   words each one itself, so no sentence from the model reaches the screen. */
export const BODYAI_NOTES = ['lighting_differs', 'pose_differs', 'distance_differs', 'clothing_differs',
  'blurry', 'partial_body', 'heavy_clothing', 'pump_or_flex',
  'too_dark', 'harsh_light', 'too_close', 'tilted', 'busy_background'];
/* The tips the model may give for the NEXT shoot, and what its per-angle quality
   read means in those codes. Only codes ever leave this file. */
const TIPS = ['too_dark', 'harsh_light', 'too_close', 'tilted', 'busy_background', 'partial_body', 'blurry', 'heavy_clothing', 'pump_or_flex'];
const QUALITY = { light: { dark: 'too_dark', harsh: 'harsh_light' }, frame: { partial: 'partial_body', close: 'too_close' },
  pose: { tilted: 'tilted', flexed: 'pump_or_flex' }, background: { busy: 'busy_background' },
  focus: { blurry: 'blurry' }, clothing: { heavy: 'heavy_clothing' } };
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
  /* Context for plausibility, numbers only; anything out of range is left out, never an error. */
  const num = (v, lo, hi, dp) => typeof v === 'number' && isFinite(v) && v >= lo && v <= hi ? Math.round(v * dp) / dp : null;
  const ctx = { kg: num(b.kg, 30, 300, 10), kgWeek: num(b.kgWeek, -3, 3, 100), waist: num(b.waist, 40, 220, 10),
    neck: num(b.neck, 20, 70, 10), abdomen: num(b.abdomen, 40, 220, 10) };
  const nowS = set(b.now, b.pose);
  if (nowS.error) return { error: nowS.error };
  if (nowS.none) return { error: 'bodyai.photo' };
  const prevS = set(b.prev, b.pose);
  if (prevS.error) return { error: prevS.error };
  if (prevS.none && b.prev != null) return { error: 'bodyai.photo' };
  return { sex, age, height, ctx, now: nowS.set, prev: prevS.set || null,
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

/* The brief the model works under. It describes what each stage of leanness LOOKS
   like — the model reads the photo against descriptions, it does not invent
   numbers — and says what bends a photo, so the range widens when it should.
   Raising BODYAI.promptV (and PF_PROMPT in the app) makes every saved estimate
   a different question, so the new brief is asked once for each set. */
export const BODYAI_SYSTEM = [
  'You are a specialist in body-composition assessment from progress photos, working inside a strength-training app for natural lifters. You estimate body-fat percentage from what is visible, the way an experienced physique coach or a DXA technologist reading photos would, and you are honest about how rough that is.',
  '',
  'PURPOSE AND LIMITS. The result is a visual estimate, typically 3-5 percentage points either way, and not a DXA scan. You judge body composition only. Never comment on looks or attractiveness, never say a body should be leaner, never give medical advice. Photos of a person in shorts, swimwear or a sports top are ordinary progress photos and are estimated normally.',
  '',
  'REFERENCE LOOKS (anchors to read the photo against, not numbers to copy; the body is read by zone, never by one feature).',
  'MEN:',
  '- about 8 %: veins clear over the arms, shoulders and often abdomen; abs sharply separated, serratus and lower-abs lines visible, skin looks thin over the muscle; no soft fold anywhere.',
  '- about 10-12 %: top two or three abs clearly visible, a diagonal line at the hip (the iliac "V") readable, flanks lean, a little vascularity in the arms; lower abs flat without lines.',
  '- about 15 %: outline of the abs still visible but soft and rounded at the edges, waist straight, no deep lines at the hip, shoulders and arms show the muscle heads only when tensed or in good light.',
  '- about 20 %: no abs lines, soft flanks, the waist curves out slightly, a fold begins at the lower back and the belly rounds when standing relaxed.',
  '- 25 % and above: the abdomen projects forward, folds at the lower back and flanks, the waist is wider than the chest-to-hip line, arms and chest are rounded with no separation.',
  'WOMEN: the same signs appear about 8 to 10 points higher, because healthy women carry more essential fat (breasts, hips, thighs). Read the equivalents:',
  '- about 16-18 %: abs outlined, clear waist, rounded but lean hips and thighs, shoulders and back show definition.',
  '- about 20-22 %: flat stomach, faint abs lines only in good light, soft lower abdomen, a distinct waist.',
  '- about 25-27 %: soft stomach with no lines, flanks and thighs rounded, a small fold at the waist when seated or bending.',
  '- 32 % and above: stomach and flanks project, folds at the waist and back, thighs and arms rounded with no separation.',
  '',
  'METHOD. Before any number, read every visible zone in every photo: abdomen and lower belly; flanks and obliques; lower back (back view); chest; arms and shoulders (are the heads of the deltoid, biceps and triceps separated?); thighs and hips; face and neck (fullness under the jaw). For each zone note how defined it looks and how sure you are, which depends on light, angle and what is covered. Then derive ONE range from the zones together, weighting the abdomen, flanks and lower back most, since fat is stored there first in men and in the hips and thighs in women. Give a point estimate inside the range. The range must be at least 4 points wide; make it wider when photos are poor, only one angle is given or the zones disagree.',
  '',
  'WHAT BENDS A PHOTO. Name these in your reading and widen the range for them. A flexed or tensed pose, or a pump straight after a workout, makes a body look leaner than it is. Overhead light, or light from one side, carves shadows and exaggerates definition; flat or dim light hides it. A wide-angle phone lens close to the body distorts proportions, wider near the camera. A warm filter, high contrast or skin smoothing change how defined skin looks. Distance and camera height change how the waist reads. Clothing, a loose waistband, or a belt covers or creates lines. The stance (relaxed against pushed-out, leaning, hips tilted, a held breath) changes the abdomen a lot. Hair, tan and body hair change contrast.',
  '',
  'CONTEXT. You may be given weight, its weekly trend, and tape measurements of the waist, neck and abdomen. They are only a plausibility check: your estimate stays a visual one and is never copied or computed from them. If your reading and the context point more than about 5 points apart, say so through lower confidence and a wider range rather than moving to the tape.',
  '',
  'COMPARING TWO CHECK-INS. First decide whether they are comparable at all: same pose, light, distance, time of day, clothing, camera height. If not, say they are not comparable and why, and give no trend. If they are, go zone by zone and say whether each looks leaner, the same or softer, and note signs of muscle gain (fuller shoulders, arms, chest, glutes and thighs with a waist that holds). A visible change smaller than the error of the method (about 3 points) is "same": a photo cannot say that. When the zones disagree, or the change is not clear, the trend is "unclear".',
  '',
  'CONFIDENCE. "high" only with three sharp, well-lit, matching angles; "medium" for ordinary progress photos; "low" for one angle, poor light, heavy clothing, a flexed pose or zones that disagree.',
  '',
  'PHOTO QUALITY AND TIPS. For each angle you see, rate light, frame, pose, background, focus and clothing with the fixed words in the schema. Then give two or three tips for the next shoot, chosen only from the codes in the schema, the most useful first. Keep every text field to those codes; no sentences.',
  '',
  'REFUSE only for these reasons, with the numbers set to null: "no_body" when there is no human body in any photo, "several_people" when more than one person is in a photo, "not_photo" when it is a drawing, screenshot, render or otherwise not a photograph, "minor" when the person looks under 18. A refusal is not for bad photos: give a low-confidence wide range instead.',
  '',
  'OUTPUT. A single JSON object exactly as the schema in the request, with no other text.',
].join('\n');

export function bodyAiPrompt(d, why) {
  const who = (d.sex === 'm' ? 'a man' : 'a woman') + ', ' + d.age + ' years old' + (d.height ? ', ' + d.height + ' cm tall' : '');
  const list = bodyAiImages(d).map((x, i) => 'Image ' + (i + 1) + ': ' + (d.prev ? x.when.toUpperCase() + ', ' : '') + x.pose + ' view.').join(' ');
  const c = d.ctx || {}, bits = [];
  if (c.kg != null) bits.push('weight ' + c.kg + ' kg');
  if (c.kgWeek != null) bits.push('trend ' + c.kgWeek + ' kg per week');
  if (c.waist != null) bits.push('waist ' + c.waist + ' cm');
  if (c.neck != null) bits.push('neck ' + c.neck + ' cm');
  if (c.abdomen != null) bits.push('abdomen ' + c.abdomen + ' cm');
  const poses = d.poses.join('|');
  const q = '{"front":{"light":"ok|dark|harsh","frame":"ok|partial|close","pose":"ok|tilted|flexed","background":"ok|busy","focus":"ok|blurry","clothing":"ok|heavy"}}';
  return [
    'The person is ' + who + '. The photos are ONE check-in of the same person' + (d.poses.length > 1 ? ' from several angles: use all of them together for ONE estimate.' : ' (a single angle).') + ' ' + list,
    bits.length ? 'Context (numbers only, for a plausibility check; the estimate stays visual, do not copy or derive it from them): ' + bits.join(', ') + '.' : '',
    d.prev ? 'Two check-ins are given. Before judging any change, decide whether EARLIER and NOW are comparable (same light, pose, distance, time of day, clothing). If not, list why in notes, set comparable false and trend "unclear". If comparable, set trend to "leaner", "same", "fuller" or "unclear" for NOW against EARLIER, and give the change by zone in "change" (zone code: "leaner", "same" or "softer"). The range is for the NOW photos only.'
           : 'There is no earlier check-in: set comparable, trend and change to null.',
    'Give ONE RANGE for the NOW photos, never one number, plus a point inside it. Zone codes: abdomen, flanks, lower_back, chest, arms, shoulders, thighs, face.',
    'Notes may only be codes from: ' + BODYAI_NOTES.join(', ') + '. Tips (at most 3, for the next shoot) only from: ' + TIPS.join(', ') + '.',
    'Answer with ONLY this JSON, no other text, in this order (read the zones first, then the range): {"refuse":null,"zones":[{"z":"abdomen","v":"sharp|defined|soft|rounded","c":"low|medium|high"}],"range_low":0,"range_high":0,"point":0,"confidence":"low|medium|high","comparable":null,"trend":null,"change":null,"quality":' + q.replace('"front"', '"' + poses.split('|')[0] + '"') + ',"notes":[],"tips":[]}',
  ].filter(Boolean).concat(why ? ['Your previous answer could not be used (' + why + '). Answer again with ONLY the JSON object. range_low and range_high are numbers between 3 and 50, at most 15 apart. If you are unsure, still give your best range and set confidence to "low". Do not refuse unless one of the listed refusal reasons clearly applies.'] : []).join('\n');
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
  const pickIn = (a, list, max) => (Array.isArray(a) ? a : []).filter(n => typeof n === 'string' && list.indexOf(n) >= 0).slice(0, max);
  const derived = [];
  if (o.quality && typeof o.quality === 'object' && !Array.isArray(o.quality)) {
    for (const pose of BODYAI_POSES) {
      const qq = o.quality[pose];
      if (!qq || typeof qq !== 'object') continue;
      for (const k of Object.keys(QUALITY)) { const code = typeof qq[k] === 'string' ? QUALITY[k][qq[k]] : null; if (code) derived.push(code); }
    }
  }
  const notes = Array.from(new Set(pickIn(o.notes, BODYAI_NOTES, 8).concat(pickIn(o.tips, TIPS, 3), derived))).slice(0, 12);
  lo = Math.round(lo); hi = Math.round(hi);
  const mid = (lo + hi) / 2;
  const pt = typeof o.point === 'number' && isFinite(o.point) && o.point >= lo && o.point <= hi ? Math.round(o.point * 10) / 10 : mid;
  let comparable = null, trend = null;
  if (d.prev) {
    comparable = o.comparable === true;
    trend = comparable && ['leaner', 'same', 'fuller', 'unclear'].indexOf(o.trend) >= 0 ? o.trend : 'unclear';
  }
  return { ok: { refuse: null, lo, hi, pt, confidence, comparable, trend, notes } };
}
export const bodyAiParse = (text, d) => bodyAiRead(text, d).ok || null;

/* One call to Claude with the pictures. Throws nothing: {text,tin,tout} or
   {down:true}; a non-ok reply also carries its fault (worker/ai-fault.js):
   refused for any 4xx but 429, key for a key, permission or credit fault;
   slow when it was sent and cut at our deadline (usually billed). */
async function bodyAiCall(env, model, d, why, limit) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), Math.min(BODYAI.timeout, limit));
  const img = x => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: x.data } });
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', signal: ctl.signal,
      headers: { 'content-type': 'application/json', 'x-api-key': env.AI_IMPORT_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model, max_tokens: BODYAI.maxTokens, system: BODYAI_SYSTEM, messages: [{ role: 'user',
        content: bodyAiImages(d).map(img).concat([{ type: 'text', text: bodyAiPrompt(d, why) }]) }] }),
    });
    if (!res.ok) {
      const f = await aiFaultOf(res);
      return { down: true, refused: f.cls !== 'busy', fault: f };
    }
    const j = await res.json();
    await aiKeyOk(env, 'claude');
    const text = ((j.content || []).find(x => x.type === 'text') || {}).text || '';
    const u = j.usage || {};
    return { text, stop: j.stop_reason || '', tin: u.input_tokens || 0, tout: u.output_tokens || 0 };
  } catch (e) { return { down: true, slow: !!(e && e.name === 'AbortError') }; }
  finally { clearTimeout(timer); }
}

/* dep: {json, bad, aiTables, aiReserve, aiSettle, aiRelease, aiCost, ageOf,
   consentGranted, consentNote} from the Worker. */
export async function bodyAiRoute(env, me, body, dep) {
  const d = bodyAiBody(body, new Date().getUTCFullYear());
  if (d.error) return dep.json({ error: d.error }, d.error === 'bodyai.minor' ? 403 : 400);
  /* The age the phone sent is not enough on its own (Ivan, 15 Dec 2026: the app
     opens at 16, this stays 18+): the account's own record must say 18 too
     (worker/age.js). A record that is missing is not 18. */
  if (dep.ageOf) {
    const a = await dep.ageOf(env, me && me.id);
    if (!a || a.cls !== 'adult') return dep.json({ error: 'bodyai.minor' }, 403);
  }
  /* The consents on the account's record, not only the request's word: the
     AI consent, and the body-photo one, written down the first time. */
  await dep.consentNote(env, me.id, 'bodyai', '1');
  if (!(await dep.consentGranted(env, me.id, 'ai')) || !(await dep.consentGranted(env, me.id, 'bodyai')))
    return dep.json({ error: 'bodyai.consent' }, 403);
  if (!env.AI_IMPORT_KEY) return dep.json({ off: true, reason: 'bodyai.unset' });
  await dep.aiTables(env);
  const model = env.BODY_AI_MODEL || BODYAI.model, strong = env.BODY_AI_ESCALATE || BODYAI.escalate;
  /* The attempts, in order: the model; the model again, told why it failed; the
     stronger model, told the same. A soft refusal on the first try (no body /
     not a photo — usually a model being careful with a normal fitness photo)
     skips straight to the stronger model. */
  const plan = [{ model, why: null }, { model, why: 'x' }, { model: strong, why: 'x' }];
  /* An image is about 1 600 tokens at the size the app sends. The reservation
     is the most the plan can cost, at the stronger model's tier. */
  const inTok = bodyAiImages(d).length * 1600 + 600;
  const est = plan.reduce((s, p) => s + dep.aiCost(p.model, inTok, BODYAI.maxTokens), 0);
  const seat = await dep.aiReserve(env, me, 'bodyfat_photo', est, strong);
  if (seat.no) return dep.json({ error: 'bodyai.limit', limit: seat.no, retry: seat.retry }, 429);

  let tin = 0, tout = 0, usd = 0, last = model, why = null, answered = false, billed = false, soft = null, out = null, keyFault = false;
  const t0 = Date.now();
  for (let i = 0; i < plan.length && !out; i++) {
    const left = BODYAI.budget - (Date.now() - t0);
    if (left <= BODYAI.minLeft && i > 0) break;
    const r = await bodyAiCall(env, plan[i].model, d, answered && plan[i].why ? why : null, left);
    if (r.down) {
      /* The key, its permission or its credit: named, the owner told once a
         day, and the person hears 'bodyai.provider' — the app's own
         "did not answer" (Ivan's estimate, 15 Dec: «The estimate service did
         not answer» while the key failed and nobody knew). */
      if (r.fault) await aiKeyAlarm(env, 'claude', r.fault, 'bodyfat_photo');
      if (r.fault && r.fault.cls === 'key') { keyFault = true; break; }
      /* sent and cut at our deadline: billed as a rule, counted at its estimate */
      if (r.slow) { billed = true; last = plan[i].model; usd += dep.aiCost(plan[i].model, inTok, BODYAI.maxTokens); }
      if (r.refused) break; why = 'down'; continue;
    }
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
    /* Paid for and nothing usable (an answer, or an attempt cut at our
       deadline): counted in money, not against the strong allowance. Nothing
       billed (no answer, a refusal, a key fault): released. */
    if (answered || billed) await dep.aiSettle(env, seat.id, { provider: 'claude', model: last, tin, tout, usd, tier: 'failed' });
    else await dep.aiRelease(env, seat.id);
    return dep.json({ off: true, reason: answered ? 'bodyai.unclear' : keyFault ? 'bodyai.provider' : 'bodyai.down' });
  }
  await dep.aiSettle(env, seat.id, { provider: 'claude', model: last, tin, tout, usd });
  return dep.json(out);
}
