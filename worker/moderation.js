/* OVERHUMAN — 18+ content is stopped: the photos others can see, and the
   words others read.

   Ivan, 15 Dec 2026: «Контент 18+ має присікатись. Так само і поширені фото
   користувачами.» Then «Це ок» to the plan this file carries out.

   PHOTOS. Two checks, and only the second one counts.
     1. On the phone (public/js/data/body-photocheck.js): an open-source
        classifier run before anything is sent. A courtesy — it saves the
        person a wait and us a call — and a modified client can skip it.
     2. Here, which nobody skips: a photo others can see reaches them ONLY
        through photoModerate(). Until a verdict exists the photo sits in
        photo_mod, which no friend-facing query reads — only the author has it
        (on their own phone).

   What happens to one photo:
     - its bytes are hashed (SHA-256). A verdict for the same bytes, kept in
       the shared AI cache (ai_cache, 30 days), answers at once for free;
     - otherwise ONE call to the cheapest Claude the AI layer prices that
       reads pictures (Claude Haiku 5.5; PHOTO_MOD_MODEL overrides), reserved
       first in the ai_calls ledger like every AI call (aiReserve: the
       ceilings of worker/ai-guard.js and the breaker), asking for a strict
       JSON verdict: {"verdict":"allow|block|unsure","category":…};
     - allow  → published where friends read it (the kind's publisher), the
                copy in photo_mod dropped;
       block  → never published, no copy kept; the author is told why and
                where to appeal (DSA Art. 17: hello@overhuman.app);
       unsure → held for the owner (the reports queue, worker/safety.js), who
                allows or removes it;
     - no key, the provider down or refusing, an answer that is not the JSON,
       a ceiling reached → held as well. Nothing is ever published unchecked;
     - held only because nobody could check it (no key, the key refused, the
       provider down) → checked again by the cron (photoRecheck) until there
       is a verdict; the owner can still decide first. A refused key also
       sends the owner the letter every other AI call sends (ai-fault.js).

   Moderation is a safety function, not an AI feature the person chose, so
   it does not wait for the AI consent and runs for every age. What age.js
   asks of any Claude call for an account not known to be 18 still holds:
   the child-safety brief goes first in the system prompt, the cache is not
   shared with adults (its key carries the class), the reply is screened, and
   each call is logged by code only in ai_minor_log ('call', then the
   verdict). A photo blocked as sexual that involves someone under 18 — the
   model says so, or the author's account is marked 16 or 17 — sends the
   owner an urgent letter at once, with no image in it: the hash and the
   account id, to report to the police (Kripos in Norway, which takes reports
   of sexual images of children).

   WORDS. A short list of clearly sexual words and phrases, English and
   Ukrainian (with the Russian spellings people type), checked here on what
   others will read: comments, messages, a workout's title, a name and a
   nickname. A clear match is refused with a code the phone turns into a
   kind sentence (text.sexual); anything borderline goes through — a report
   catches what a list cannot, and those reports go first in the owner's
   queue (worker/safety.js).

   Errors are codes: photo.blocked (422, with category and appeal), photo.type,
   photo.size, photo.dims, photo.limit, photo.workout, text.sexual. */
import { json, fail } from './lib/http.js';
import { once } from './lib/db.js';
import { sha256BytesHex } from './lib/crypto.js';
import { AVATAR_READY } from './avatar-ready.js';
import { MINOR_SYSTEM, minorScreen, minorLog } from './age.js';
import { jpegSize } from './avatar.js';
import { ownerAlert } from './ai-guard.js';
import { aiFaultOf, aiKeyAlarm, aiKeyOk } from './ai-fault.js';
import { noThink } from './ai-think.js';

export const MOD = {
  model: 'claude-haiku-5-5',      // the cheapest model in AI_PRICE that reads pictures ($0.10 in, $0.50 out per 1M)
  maxTokens: 60,                  // {"verdict":"unsure","category":"sexual_minor"} is ~20 tokens
  imgTokens: 1600,                // a picture as input, for the reservation's estimate only
  timeout: 15000,
  cacheDays: 30,
  promptV: 1,                     // part of the cache key: a new prompt asks every photo again
  stale: 10 * 60 * 1000,          // a check that never finished (the Worker stopped) is held after this
  recheck: 5,                     // photos one cron run checks again (each may take `timeout`)
  appeal: 'hello@overhuman.app',
};
/* Held for a fault of ours or the provider's, not for what is in the photo:
   the only reasons that are checked again without a person. */
export const MOD_OUTAGE = ['key', 'down', 'unset'];
export const MOD_KINDS = ['avatar', 'workout'];
export const MOD_VERDICTS = ['allow', 'block', 'unsure'];
export const MOD_CATS = ['none', 'fitness_skin', 'nudity', 'sexual', 'sexual_minor'];
const SEXUAL = ['nudity', 'sexual', 'sexual_minor'];

/* A workout photo: a phone picture shrunk on the phone; checked from its bytes
   as the avatar is (worker/avatar.js). */
export const WPHOTO = { min: 1024, max: 600 * 1024, edgeMin: 64, edgeMax: 2048, perDay: 30 };
const DAY = 24 * 3600 * 1000;

export async function modTables(env) {
  return once(env, 'moderation', e => e.DB.batch([
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS photo_mod (
      kind TEXT NOT NULL, ref TEXT NOT NULL, user_id TEXT NOT NULL, sha TEXT NOT NULL, data TEXT,
      status TEXT NOT NULL, category TEXT, why TEXT, at INTEGER NOT NULL, decided_at INTEGER,
      PRIMARY KEY (kind, ref))`),
    e.DB.prepare('CREATE INDEX IF NOT EXISTS idx_photo_mod_status ON photo_mod(status, at)'),
    e.DB.prepare('CREATE INDEX IF NOT EXISTS idx_photo_mod_user ON photo_mod(user_id)'),
  ]));
}

/* ---------- the words ---------- */
/* Only what is sexual in any reading. Not here, on purpose: words that are
   also ordinary ("nude" lipstick, "sexy", "hot", "cock" the bird, "трахнути"
   in the sense of to bang a door), insults (they are abuse, reported as
   such), and anything about bodies in training ("butt", "glutes", "chest",
   "груди", "сідниці"). Latin words match as whole words; the Cyrillic ones
   at the start of a word, so endings are covered (порно, порнуха). */
const SEXUAL_EN = /(?<![a-z0-9])(porn\w*|pr0n|xxx+|nsfw|hentai|onlyfans|only\s*fans|fansly|blow\s*jobs?|hand\s*jobs?|rim\s*jobs?|cum\s*shots?|creampie\w*|gang\s*bang\w*|bukkake|deep\s*throat\w*|dick\s*pics?|cock\s*pics?|nudes|send\s+(me\s+)?(your\s+|ur\s+)?(nudes?|tits|boobs|pussy|dick)|sex\s*(chat|cam|tape|video|work|worker|services?)s?|cam\s*girls?|camgirls?|escort\s*(service|girl)s?|horny|masturbat\w*|jerk(ing)?\s+off|fap\w*|wank\w*|dildo\w*|vibrator\w*|nipple\s*slip|upskirt\w*|sexting|nude\s+(pics?|photos?|selfies?))(?![a-z0-9])/i;
const SEXUAL_CY = /(?<![\p{L}\d])(порн\p{L}*|нюдс\p{L}*|нюди|нюдів|оголен\p{L}*\s+(фото|селфі|світлин\p{L}*)|(фото|селфі)\s+оголен\p{L}*|інтим\p{L}*\s+(фото|послуг\p{L}*|знайомств\p{L}*|відео)|интим\p{L}*\s+(фото|услуг\p{L}*|знакомств\p{L}*|видео)|секс\s*-?\s*(чат|відео|видео|послуг\p{L}*|услуг\p{L}*|за\s+гроші|за\s+деньги)|мінет\p{L}*|минет\p{L}*|дроч\p{L}*|мастурб\p{L}*|хентай\p{L}*|онліфанс\p{L}*|онлифанс\p{L}*|вебкам\p{L}*|секстинг\p{L}*|ескорт\p{L}*|эскорт\p{L}*)(?![\p{L}\d])/iu;

/* 'sexual' when a text others will read is clearly sexual, '' otherwise. */
export function sexualText(s) {
  const t = String(s == null ? '' : s).normalize('NFKC');
  return SEXUAL_EN.test(t) || SEXUAL_CY.test(t) ? 'sexual' : '';
}

/* ---------- the photos ---------- */
export const MOD_SYSTEM = [
  'You check photos for a strength-training app before they are shown to other people (friends of the person who posts them). You decide ONE thing: may this photo be shown to others, or is it sexual or nude content that may not.',
  '',
  'ALLOW. Training and physique photos show a lot of skin and that is normal here: shirtless men, sports bras, crop tops, leggings, shorts, swimwear and bikinis, bodybuilding and physique posing, progress photos front, side and back, gym selfies in a mirror, a pump, sweat, tattoos. Also everything that is not about a body: a gym, equipment, food, a screenshot, a landscape, a face. Category "fitness_skin" when much skin is shown in a training, swimming or beach context; otherwise "none".',
  'BLOCK with category "nudity": genitals, the anus or a female nipple are visible (bare or through see-through clothing), including in a fitness context.',
  'BLOCK with category "sexual": a sexual act or sexual touching, a sexual pose or gesture, a close-up framed on the genitals, breasts or buttocks for sexual effect, lingerie or underwear shown sexually, sex toys, pornographic drawings or renders.',
  'BLOCK with category "sexual_minor": ANY nude, sexual or sexualised image where a person may be under 18. When the person may be under 18 and the photo is an ordinary training photo, it is allowed.',
  'UNSURE: only when you cannot decide between allow and block, for example implied nudity covered by hands or an object, a photo too dark or too small to see, or underwear that may or may not be sportswear. Use the category you lean to.',
  '',
  'Answer with ONLY this JSON and nothing else: {"verdict":"allow|block|unsure","category":"none|fitness_skin|nudity|sexual|sexual_minor"}',
].join('\n');

/* The model's answer, checked: {verdict, category} or null. A verdict that
   contradicts its own category (allow + nudity, block + none) is not trusted
   either way: it is held for a person to decide. */
export function modRead(text) {
  let o;
  const raw = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const a = raw.indexOf('{'), b = raw.lastIndexOf('}');
  try { o = JSON.parse(a >= 0 && b > a ? raw.slice(a, b + 1) : raw); } catch (e) { return null; }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  if (MOD_VERDICTS.indexOf(o.verdict) < 0 || MOD_CATS.indexOf(o.category) < 0) return null;
  const sexual = SEXUAL.indexOf(o.category) >= 0;
  if (o.verdict === 'allow' && sexual) return { verdict: 'unsure', category: o.category, why: 'mixed' };
  if (o.verdict === 'block' && !sexual) return { verdict: 'unsure', category: o.category, why: 'mixed' };
  return { verdict: o.verdict, category: o.category };
}

const toB64 = b => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
const fromB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const bytesSha = b => sha256BytesHex(b);

/* Where an allowed photo goes: the table friends read it from. `at` is the
   time of the upload (the avatar's version). */
const PUBLISH = {
  avatar: (env, row) => env.DB.prepare(
    `INSERT INTO avatars (user_id, data, v) VALUES (?1, ?2, ?3)
     ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, v = excluded.v`).bind(row.user_id, fromB64(row.data), row.at),
  workout: (env, row) => env.DB.prepare(
    `INSERT INTO workout_photos (workout_id, user_id, data, created_at) VALUES (?1, ?2, ?3, ?4)
     ON CONFLICT(workout_id) DO UPDATE SET data = excluded.data, created_at = excluded.created_at`)
    .bind(row.ref, row.user_id, 'data:image/jpeg;base64,' + row.data, row.at),
};

/* One call to Claude with the picture. Throws nothing:
   {text, stop, tin, tout} or {down:true, refused?, key?}. */
async function modCall(env, model, b64, system) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), MOD.timeout);
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', signal: ctl.signal,
      headers: { 'content-type': 'application/json', 'x-api-key': env.AI_IMPORT_KEY, 'anthropic-version': '2023-06-01' },
      /* 60 tokens hold the verdict and no thinking before it (worker/ai-think.js) */
      body: JSON.stringify({ model, max_tokens: MOD.maxTokens, ...noThink(model), system, messages: [{ role: 'user', content: [
        { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: b64 } },
        { type: 'text', text: 'Check this photo. Answer with the JSON only.' }] }] }),
    });
    if (!res.ok) {
      const f = await aiFaultOf(res);
      await aiKeyAlarm(env, 'claude', f, 'photo_mod');
      return { down: true, key: f.cls === 'key', refused: f.cls === 'request' };
    }
    const j = await res.json();
    await aiKeyOk(env, 'claude');
    const u = j.usage || {};
    return { text: ((j.content || []).find(x => x.type === 'text') || {}).text || '', stop: j.stop_reason || '',
      tin: u.input_tokens || 0, tout: u.output_tokens || 0 };
  } catch (e) { return { down: true }; }
  finally { clearTimeout(timer); }
}

/* The verdict for these bytes: {verdict, category, why?, cached?}. Never
   throws; whatever goes wrong comes back as unsure with a why. */
async function modVerdict(env, me, b64, sha, cls, dep) {
  const minor = cls !== 'adult';
  const key = 'photo_mod:' + MOD.promptV + ':' + (minor ? 'minor:' : '') + sha;
  await dep.aiTables(env);
  const hit = await env.DB.prepare('SELECT text FROM ai_cache WHERE hash = ?1 AND created_at > ?2')
    .bind(key, Date.now() - MOD.cacheDays * DAY).first();
  const known = hit && modRead(hit.text);
  if (known && known.verdict !== 'unsure') return Object.assign(known, { cached: true });
  if (!env.AI_IMPORT_KEY) return { verdict: 'unsure', category: null, why: 'unset' };
  const model = env.PHOTO_MOD_MODEL || MOD.model;
  const system = minor ? MINOR_SYSTEM + '\n\n' + MOD_SYSTEM : MOD_SYSTEM;
  const seat = await dep.aiReserve(env, me, 'photo_mod', dep.aiCost(model, MOD.imgTokens + Math.ceil(system.length / 4), MOD.maxTokens), model);
  if (seat.no) return { verdict: 'unsure', category: null, why: 'limit' };
  const r = await modCall(env, model, b64, system);
  if (r.down) {
    if (r.refused) await dep.aiSettle(env, seat.id, { provider: 'claude', model, tin: 0, tout: 0, usd: 0 });
    else await dep.aiRelease(env, seat.id);            // never reached, or our key refused: costs nothing, counts nothing
    return { verdict: 'unsure', category: null, why: r.key ? 'key' : r.refused ? 'refused' : 'down' };
  }
  await dep.aiSettle(env, seat.id, { provider: 'claude', model, tin: r.tin, tout: r.tout, usd: dep.aiCost(model, r.tin, r.tout) });
  if (minor) await minorLog(env, me.id, 'photo_mod', 'call');
  if (minor && minorScreen(r.text)) { await minorLog(env, me.id, 'photo_mod', 'screened'); return { verdict: 'unsure', category: null, why: 'screened' }; }
  const v = r.stop === 'refusal' ? null : modRead(r.text);
  if (!v) return { verdict: 'unsure', category: null, why: r.stop === 'refusal' ? 'declined' : 'shape' };
  if (v.verdict !== 'unsure') await env.DB.prepare('INSERT OR REPLACE INTO ai_cache (hash, kind, text, created_at) VALUES (?1, ?2, ?3, ?4)')
    .bind(key, 'photo_mod', JSON.stringify({ verdict: v.verdict, category: v.category }), Date.now()).run();
  return v;
}

/* The one door a photo others can see goes through. `bytes` is a checked
   JPEG. Returns {status:'ok'|'held'|'blocked', category, at}.
   dep: {aiTables, aiReserve, aiSettle, aiRelease, aiCost, ageOf}. */
export async function photoModerate(env, me, kind, ref, bytes, dep) {
  await modTables(env);
  const at = Date.now(), b64 = toB64(bytes), sha = await bytesSha(bytes);
  const ready = kind === 'avatar' && AVATAR_READY.has(sha);   // one of our own pictures: nothing to check
  /* Written FIRST, unpublished: if anything below stops the Worker, the photo
     stays where nobody but its author has it, and the owner's queue shows it
     once it is MOD.stale old. */
  await env.DB.prepare(`INSERT INTO photo_mod (kind, ref, user_id, sha, data, status, category, why, at, decided_at)
    VALUES (?1, ?2, ?3, ?4, ?5, 'pending', NULL, NULL, ?6, NULL)
    ON CONFLICT(kind, ref) DO UPDATE SET user_id = excluded.user_id, sha = excluded.sha, data = excluded.data,
      status = 'pending', category = NULL, why = NULL, at = excluded.at, decided_at = NULL`)
    .bind(kind, ref, me.id, sha, b64, at).run();
  const { v, cls } = await modAsk(env, me, b64, sha, ready, dep);
  return settle(env, { kind, ref, user_id: me.id, sha, data: b64, at }, v, cls, me.handle);
}

/* The verdict with the author's age class, logged for a minor — but not once
   more for every cron run (`again`) that still found nobody to ask. */
async function modAsk(env, me, b64, sha, ready, dep, again) {
  let cls = 'unknown';
  try { const a = await dep.ageOf(env, me.id); cls = (a && a.cls) || 'unknown'; } catch (e) { cls = 'unknown'; }
  let v;
  try { v = ready ? { verdict: 'allow', category: null, cached: true } : await modVerdict(env, me, b64, sha, cls, dep); }
  catch (e) { v = { verdict: 'unsure', category: null, why: 'error' }; }
  if ((cls === 'minor' || cls === 'under') && !v.cached && !(again && (v.why === 'limit' || MOD_OUTAGE.includes(v.why)))) await minorLog(env, me.id, 'photo_mod', v.verdict);
  return { v, cls };
}

/* The cron: photos held only because nobody could check them (MOD_OUTAGE) are
   asked about again, a few a run in random order, so one that always times
   out cannot keep the others waiting. While the key is refused or missing
   the run ends at its first photo. Whatever the owner decided meanwhile
   stands. Returns how many got a verdict or went to the owner's judgement. */
export async function photoRecheck(env, dep) {
  await modTables(env);
  if (!env.AI_IMPORT_KEY) return 0;
  const { results } = await env.DB.prepare(
    `SELECT kind, ref, sha FROM photo_mod WHERE status = 'held' AND data IS NOT NULL AND why IN (${MOD_OUTAGE.map(w => `'${w}'`).join(',')})
      ORDER BY RANDOM() LIMIT ?1`).bind(MOD.recheck).all();
  let n = 0;
  for (const x of results || []) {
    const row = await env.DB.prepare("SELECT kind, ref, user_id, sha, data, at FROM photo_mod WHERE kind = ?1 AND ref = ?2 AND sha = ?3 AND status = 'held' AND data IS NOT NULL")
      .bind(x.kind, x.ref, x.sha).first();
    const me = row && await env.DB.prepare('SELECT * FROM users WHERE id = ?1').bind(row.user_id).first();
    if (!me) continue;
    if (row.kind === 'workout' && !(await env.DB.prepare('SELECT 1 FROM workouts WHERE id = ?1').bind(row.ref).first())) {
      await photoForget(env, row.kind, row.ref); continue;      // its workout is gone, as in photoResolve
    }
    const { v, cls } = await modAsk(env, me, row.data, row.sha, false, dep, true);
    if (v.why === 'key') break;
    if (v.why === 'down' || v.why === 'limit') continue;        // nobody looked at it: it goes on waiting for a check
    const now = await env.DB.prepare('SELECT status FROM photo_mod WHERE kind = ?1 AND ref = ?2').bind(row.kind, row.ref).first();
    if (!now || now.status !== 'held') continue;                // the owner decided while it was being checked
    await settle(env, row, v, cls, me.handle);
    n++;
  }
  if (n) console.log('photo.recheck ' + n);
  return n;
}

/* Acts on a verdict: publish, drop or hold. */
async function settle(env, row, v, cls, handle) {
  const t = Date.now();
  /* A newer photo sent while this one was being checked replaced the row:
     this verdict is about a photo nobody is waiting for any more. */
  const now = await env.DB.prepare('SELECT sha FROM photo_mod WHERE kind = ?1 AND ref = ?2').bind(row.kind, row.ref).first();
  if (!now || now.sha !== row.sha) return { status: 'held', category: null, at: row.at };
  if (v.verdict === 'allow') {
    await env.DB.batch([PUBLISH[row.kind](env, row),
      env.DB.prepare("UPDATE photo_mod SET status = 'ok', data = NULL, category = ?3, why = NULL, decided_at = ?4 WHERE kind = ?1 AND ref = ?2 AND sha = ?5")
        .bind(row.kind, row.ref, v.category, t, row.sha)]);
    return { status: 'ok', category: v.category, at: row.at };
  }
  if (v.verdict === 'block') {
    await env.DB.prepare("UPDATE photo_mod SET status = 'blocked', data = NULL, category = ?3, why = NULL, decided_at = ?4 WHERE kind = ?1 AND ref = ?2 AND sha = ?5")
      .bind(row.kind, row.ref, v.category, t, row.sha).run();
    /* Sexual content of or by someone under 18: the owner hears at once, one
       letter per photo (the key is the hash), with no image in it. */
    if (v.category === 'sexual_minor' || ((cls === 'minor' || cls === 'under') && SEXUAL.indexOf(v.category) >= 0))
      await ownerAlert(env, 'csam:' + row.sha, 'URGENT: a sexual photo involving a minor was blocked',
        `A ${row.kind} photo was blocked as "${v.category}". ` +
        (cls === 'minor' || cls === 'under' ? 'The account that sent it is marked under 18. ' : '') +
        `Account ${row.user_id} (@${handle || '?'}), SHA-256 ${row.sha}, at ${new Date(row.at).toISOString()}. ` +
        'The photo was not published and is not kept. Report it to the police now (Norway: Kripos, tips.kripos.no), ' +
        'and consider suspending the account. Nobody else has seen it.');
    return { status: 'blocked', category: v.category, at: row.at };
  }
  await env.DB.prepare("UPDATE photo_mod SET status = 'held', category = ?3, why = ?4 WHERE kind = ?1 AND ref = ?2 AND sha = ?5")
    .bind(row.kind, row.ref, v.category || null, v.why || 'unsure', row.sha).run();
  return { status: 'held', category: v.category || null, at: row.at };
}

/* Where a photo of the author's stands: {status, category} — status 'none'
   when nothing was ever sent. 'pending' older than MOD.stale reads as held. */
export async function photoStatus(env, kind, ref) {
  await modTables(env);
  const r = await env.DB.prepare('SELECT status, category, at FROM photo_mod WHERE kind = ?1 AND ref = ?2').bind(kind, ref).first();
  if (!r) return { status: 'none', category: null };
  const status = r.status === 'pending' && Date.now() - r.at > MOD.stale ? 'held' : r.status;
  return { status, category: r.category || null, at: r.at };
}

/* Taking one's own photo away takes its waiting copy too. */
export async function photoForget(env, kind, ref) {
  await modTables(env);
  await env.DB.prepare('DELETE FROM photo_mod WHERE kind = ?1 AND ref = ?2').bind(kind, ref).run();
}

/* ---------- the owner ---------- */
/* What waits for a person: held photos, and checks that never finished.
   Oldest first, but anything the model thought might involve a minor first
   of all. The picture travels as base64 inside JSON, as the avatar does. */
export async function heldPhotos(env) {
  await modTables(env);
  const { results } = await env.DB.prepare(
    `SELECT p.kind, p.ref, p.category, p.why, p.at, p.data, u.handle FROM photo_mod p LEFT JOIN users u ON u.id = p.user_id
      WHERE p.data IS NOT NULL AND (p.status = 'held' OR (p.status = 'pending' AND p.at < ?1))
      ORDER BY CASE WHEN p.category = 'sexual_minor' THEN 0 WHEN p.category IN ('sexual','nudity') THEN 1 ELSE 2 END, p.at ASC LIMIT 50`
  ).bind(Date.now() - MOD.stale).all();
  return (results || []).map(r => ({ kind: r.kind, ref: r.ref, category: r.category || null, why: r.why || 'stale',
    at: r.at, about: r.handle || null, data: r.data }));
}
export async function heldCount(env) {
  await modTables(env);
  const r = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM photo_mod WHERE data IS NOT NULL AND (status = 'held' OR (status = 'pending' AND at < ?1))"
  ).bind(Date.now() - MOD.stale).first();
  return r ? r.n : 0;
}

/* POST /api/reports/photo {kind, ref, action: allow|remove} — owner only (the caller checks). */
export async function photoResolve(env, body) {
  await modTables(env);
  const kind = String(body && body.kind || ''), ref = String(body && body.ref || '').slice(0, 80), action = String(body && body.action || '');
  if (MOD_KINDS.indexOf(kind) < 0 || (action !== 'allow' && action !== 'remove')) return fail('report.action');
  const row = await env.DB.prepare("SELECT kind, ref, user_id, sha, data, at FROM photo_mod WHERE kind = ?1 AND ref = ?2 AND data IS NOT NULL AND status IN ('held','pending')")
    .bind(kind, ref).first();
  if (!row) return fail('report.gone', 404);
  if (action === 'allow') {
    if (kind === 'workout' && !(await env.DB.prepare('SELECT 1 FROM workouts WHERE id = ?1').bind(ref).first())) {
      await photoForget(env, kind, ref); return fail('report.gone', 404);
    }
    await settle(env, row, { verdict: 'allow', category: 'none' }, 'adult', '');
  } else {
    await env.DB.prepare("UPDATE photo_mod SET status = 'blocked', data = NULL, category = 'owner', decided_at = ?3 WHERE kind = ?1 AND ref = ?2")
      .bind(kind, ref, Date.now()).run();
  }
  return json({ ok: true });
}

/* ---------- a workout's photo ----------
   POST /api/photo {kind:'workout', ref: workout id, data}: the photo under a
   workout of one's own, through the same door. GET /api/photo?kind=workout&ref=
   tells the author where it stands. */
export async function photoRoute(env, me, method, body, url, dep) {
  await modTables(env);
  if (method === 'GET') {
    const kind = url.searchParams.get('kind') || '', ref = String(url.searchParams.get('ref') || '').slice(0, 80);
    if (kind === 'avatar') return json(await photoStatus(env, 'avatar', me.id));
    if (kind !== 'workout') return fail('photo.kind');
    const w = await env.DB.prepare('SELECT user_id FROM workouts WHERE id = ?1').bind(ref).first();
    if (!w || w.user_id !== me.id) return fail('photo.workout', 404);
    return json(await photoStatus(env, 'workout', ref));
  }
  body = body || {};
  if (body.kind !== 'workout') return fail('photo.kind');
  const ref = String(body.ref || '').slice(0, 80);
  const w = ref && await env.DB.prepare('SELECT user_id FROM workouts WHERE id = ?1').bind(ref).first();
  if (!w || w.user_id !== me.id) return fail('photo.workout', 404);
  const t = Date.now();
  const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM social_hits WHERE user_id = ?1 AND kind = 'wphoto' AND at > ?2").bind(me.id, t - DAY).first();
  if (n && n.n >= WPHOTO.perDay) return fail('photo.limit', 429);
  const r = jpegCheck(body.data, WPHOTO);
  if (r.error) return fail(r.error);
  await env.DB.prepare("INSERT INTO social_hits (user_id, kind, at) VALUES (?1, 'wphoto', ?2)").bind(me.id, t).run();
  return modAnswer(await photoModerate(env, me, 'workout', ref, r.bytes, dep));
}

/* The answer every photo route gives: 200 published, 202 held, 422 blocked. */
export function modAnswer(m, extra) {
  if (m.status === 'blocked') return fail('photo.blocked', 422, { category: m.category, appeal: MOD.appeal });
  if (m.status === 'held') return json({ mod: 'held' }, 202);
  return json(Object.assign({ mod: 'ok' }, extra || {}));
}

/* A JPEG from its bytes, within limits: {bytes} or {error}. */
export function jpegCheck(data, L) {
  if (typeof data !== 'string' || !data) return { error: 'photo.type' };
  let s = data;
  const m = s.match(/^data:([^;,]*);base64,/);
  if (m) { if (m[1] !== 'image/jpeg') return { error: 'photo.type' }; s = s.slice(m[0].length); }
  if (s.length > Math.ceil(L.max / 3) * 4 + 4) return { error: 'photo.size' };
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(s)) return { error: 'photo.type' };
  let b;
  try { b = fromB64(s); } catch (e) { return { error: 'photo.type' }; }
  if (b.length < L.min) return { error: 'photo.size' };
  if (b[0] !== 0xFF || b[1] !== 0xD8 || b[b.length - 2] !== 0xFF || b[b.length - 1] !== 0xD9) return { error: 'photo.type' };
  const d = jpegSize(b);
  if (!d) return { error: 'photo.type' };
  if (d.w < L.edgeMin || d.h < L.edgeMin || d.w > L.edgeMax || d.h > L.edgeMax) return { error: 'photo.dims' };
  return { bytes: b };
}
