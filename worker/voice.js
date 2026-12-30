/* OVERHUMAN — Worker: a short recording of speech → its words. The only sound this Worker ever takes.

   Ivan, 28 Dec 2026, of the phone's own recogniser: «через телефон то херня… давай підключимо або Azure, або Whisper»,
   then «тоді підключаю під цей мікрофон Whisper». His word is for speech alone: every other AI request still goes only
   to Anthropic (test/ai-hosts.test.js).

   POST /api/ai/voice {wav: base64 of a 16 kHz mono PCM16 WAV, lang: 'uk'|'en'|'no', kind?: 'food'|'gym'|'sport'}
     → {text}                     what was said; '' when nothing was
     → {off:true, reason, …}      the shape of every AI route
   The owner may add try:true (Admin › Voice check): {text, raw, by, other:{by, text}|null}.

   WHO TURNS IT INTO WORDS is one entry of VOICE_BY, chosen by VOICE_PROVIDER: Whisper on Cloudflare's own network
   through the binding env.AI, or Azure once its secret is set. An entry says when it can run, what it costs and how it
   is asked; nothing else here knows which one it is.

   THE SOUND IS NOT KEPT: not in the database, a cache, or a log. What is logged is a code. The words go back to the
   phone and are not kept either; the ledger row (ai_calls) holds when, how much, and whose.

   Order: the switch, consent, age, the shape and length, a seat in the ledger (worker/ai-guard.js), the model. */
import { roleOf } from './admin.js';
import { aiVoiceSeat, ownerAlert } from './ai-guard.js';
import { aiFeatOff, consentRefused } from './consent.js';

export const VOICE = {
  rate: 16000, maxSec: 31,          // the phone stops at 30 s; one more for the last block
  minSec: 0.3, timeout: 20000,
  b64Max: 1330000, bodyMax: 1340000,   // 31 s of PCM16 at 16 kHz in base64, and the JSON around it
  wps: 7,                           // nobody says more words in a second: a longer answer was made up
};
const LANGS = { uk: 'uk-UA', en: 'en-US', no: 'nb-NO' };

/* The words a listener should expect, as a line of a food diary. Whisper is known to write this line back when it
   hears nothing: voiceClean() takes that out. Azure takes the same foods as its phrase list. */
export const VOICE_WORDS = {
  uk: 'Щоденник їжі: вівсянка з ягодами, гречка, куряче філе, сирники, кефір, борщ, хліб з маслом, омлет, рис, сметана, грамів, склянка, тарілка.',
  en: 'Food diary: porridge with berries, chicken breast, cottage cheese, rice, omelette, toast with butter, Greek yoghurt, grams, a glass, a slice.',
  no: 'Matdagbok: havregrøt med bær, kyllingfilet, cottage cheese, ris, omelett, brødskive med brunost, skyr, gram, et glass, en skive.',
};

/* A spoken command (domain/voice-cmd.js on the phone reads the words): a set in the gym, a command while a sport records.
   kind in the request picks the line; food is the default and stays as it was. */
export const VOICE_CMD_WORDS = {
  gym: {
    uk: 'Тренування в залі: сто на вісім, вісімдесят два з половиною кілограми, десять повторів, два в запасі, RIR 2, готово, скасуй, додай підхід.',
    en: 'Gym workout: a hundred for eight, eighty two and a half kilos, ten reps, two in reserve, RIR 2, done, undo, add a set.',
    no: 'Styrketrening: hundre på åtte, åttito og en halv kilo, ti repetisjoner, to i reserve, RIR 2, ferdig, angre, legg til sett.',
  },
  sport: {
    uk: 'Запис тренування: пауза, продовжуй, коло, наступний крок, назад, фініш, скільки проїхав.',
    en: 'Recording a workout: pause, resume, lap, next step, back, finish, how far.',
    no: 'Opptak av økt: pause, fortsett, runde, neste steg, tilbake, avslutt, hvor langt.',
  },
};
const VOICE_KINDS = ['food', 'gym', 'sport'];
const hintOf = (lang, kind) => (VOICE_CMD_WORDS[kind] || VOICE_WORDS)[lang];

/* ---------- the recording ---------- */
/* {sec} of a WAV in base64, or null when it is not the one kind the phone makes. Only the 44 bytes of the header are
   decoded: the length says the rest. */
export function voiceWav(b64) {
  if (typeof b64 !== 'string' || b64.length < 100 || b64.length > VOICE.b64Max || b64.length % 4) return null;
  if (/[^A-Za-z0-9+/=]/.test(b64)) return null;
  let h; try { h = atob(b64.slice(0, 60)); } catch (e) { return null; }
  const u16 = i => h.charCodeAt(i) | h.charCodeAt(i + 1) << 8, u32 = i => u16(i) + u16(i + 2) * 65536;
  if (h.slice(0, 4) !== 'RIFF' || h.slice(8, 16) !== 'WAVEfmt ' || h.slice(36, 40) !== 'data') return null;
  if (u16(20) !== 1 || u16(22) !== 1 || u32(24) !== VOICE.rate || u16(34) !== 16) return null;
  const bytes = b64.length / 4 * 3 - (b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0) - 44;
  if (u32(40) !== bytes) return null;
  const sec = bytes / 2 / VOICE.rate;
  return sec >= VOICE.minSec && sec <= VOICE.maxSec ? { sec } : null;
}

/* ---------- the words ---------- */
const flat = s => String(s || '').toLowerCase().replace(/['’ʼ`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/* Sentences Whisper is known to write over silence: the ends of the subtitles it learned from. Whole sentences only. */
const MADE_UP = [
  /^(щиро )?дякую( вам)?( всім)? за (перегляд|увагу|підтримку)$/, /^дякую$/, /^субтитр/, /^редактор субтитрів/,
  /^підпи(шіться|суйтесь|суйтеся)( на)?( мій| наш)?( канал)?$/, /^до зустрічі/, /^продовження (слідує|далі)/,
  /^(спасибо за просмотр|продолжение следует|субтитры)/,
  /^thank(s| you)( so much| very much)? for (watching|listening)/, /^thank you$/, /^(please )?subscribe/, /^subtitles by/,
  /^see you (next time|in the next)/, /^you$/, /^bye( bye)?$/,
  /^undertekst/, /^teksting av/, /^tekstet av/, /^takk for at (du|dere) så/, /^takk for (meg|oppmerksomheten)$/,
  /amara org/,
];
/* What a model wrote → what was said, '' when it was nothing. */
export function voiceClean(raw, lang, sec, kind) {
  let text = String(raw || '').replace(/\[[^\]]*\]|\([^)]*\)|[♪*_]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 600);
  /* a sentence ends where a space or nothing follows: "1.5 dl" and "Amara.org" are not cut */
  text = text.split(/(?<=[.!?…])\s+/).filter(s => { const f = flat(s); return f && !MADE_UP.some(r => r.test(f)); }).join(' ').trim();
  const w = flat(text).split(' ').filter(Boolean);
  if (!w.length || sec > 0 && w.length > Math.max(4, sec * VOICE.wps)) return '';
  /* our own hint said back: its opening words, or five of its words in a row */
  const hint = ' ' + flat(hintOf(lang, kind)) + ' ';
  if (w.length > 1 && hint.startsWith(' ' + w.slice(0, 2).join(' ') + ' ')) return '';
  for (let i = 0; i + 5 <= w.length; i++) if (hint.includes(' ' + w.slice(i, i + 5).join(' ') + ' ')) return '';
  /* a loop: one or two words over and over */
  if (w.length >= 6 && new Set(w).size <= w.length / 4) return '';
  return text;
}
/* Whisper's own signs that a piece was not speech, where the reply carries them. */
function whisperText(r) {
  const seg = r && Array.isArray(r.segments) ? r.segments : null;
  if (!seg || !seg.length || !seg.every(s => s && typeof s.text === 'string')) return String(r && r.text || '');
  return seg.filter(s => !(s.no_speech_prob > 0.6 && s.avg_logprob < -1) && !(s.compression_ratio > 2.4)).map(s => s.text.trim()).join(' ');
}

/* ---------- who does it ---------- */
export const VOICE_BY = {
  cloudflare: {
    name: 'Whisper', model: '@cf/openai/whisper-large-v3-turbo',
    ready: env => !!(env.AI && typeof env.AI.run === 'function'),
    usd: sec => sec / 60 * 0.000513,                       // Cloudflare's price; 1 000 neurons are $0.011
    run: async (env, a) => whisperText(await env.AI.run(VOICE_BY.cloudflare.model, {
      audio: a.wav, task: 'transcribe', language: a.lang, initial_prompt: hintOf(a.lang, a.kind),
      vad_filter: true, condition_on_previous_text: false, no_speech_threshold: 0.6, hallucination_silence_threshold: 1,
    })),
  },
  /* Plan B, off until AZURE_SPEECH_KEY (a secret) and AZURE_SPEECH_REGION exist. For everybody it would also need its
     own line in the question and on the privacy page: it is another company. */
  azure: {
    name: 'Azure', model: 'azure-fast-transcription',
    ready: env => !!(env.AZURE_SPEECH_KEY && /^[a-z0-9]{3,30}$/.test(env.AZURE_SPEECH_REGION || '')),
    usd: sec => sec / 3600 * 0.36,
    run: async (env, a) => {
      const bin = atob(a.wav), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const f = new FormData();
      f.append('audio', new Blob([bytes], { type: 'audio/wav' }), 'a.wav');
      f.append('definition', JSON.stringify({ locales: [LANGS[a.lang]],
        phraseList: { phrases: hintOf(a.lang, a.kind).split(':')[1].replace('.', '').split(',').map(s => s.trim()) } }));
      const r = await fetch('https://' + env.AZURE_SPEECH_REGION + '.api.cognitive.microsoft.com/speechtotext/transcriptions:transcribe?api-version=2025-10-15',
        { method: 'POST', signal: AbortSignal.timeout(VOICE.timeout), headers: { 'Ocp-Apim-Subscription-Key': env.AZURE_SPEECH_KEY }, body: f });
      if (!r.ok) throw { status: r.status };
      const d = await r.json();
      return String(((d && d.combinedPhrases || [])[0] || {}).text || '');
    },
  },
};
const provider = env => VOICE_BY[env.VOICE_PROVIDER] || VOICE_BY.cloudflare;

/* VOICE_ON is the switch of the whole feature; the owner may use it before it is on, to check it. */
export const voiceOpen = (env, me) => env.VOICE_ON === '1' || roleOf(env, me) === 'owner';
/* Whether the app shows the way in to this person: to everybody once it is on, to the owner before that (docs/ground-rules.md:
   the owner has everything, whatever the switches say). */
export const voiceSeen = (env, me) => voiceOpen(env, me) && provider(env).ready(env);
const nextDay = t => (Math.floor(t / 86400e3) + 1) * 86400e3 - t;

/* One recording through one provider, with its seat in the ledger. → {raw} or {off, …} */
async function voiceAsk(env, me, by, a, dep) {
  const usd = by.usd(a.sec), who = by.name.toLowerCase();
  const seat = await dep.aiReserve(env, me, 'voice', usd, by.model, null, row => aiVoiceSeat(env, row, roleOf(env, me) === 'owner'));
  if (seat.no) return seat.no === 'plan' ? { off: true, reason: 'plan' } : { off: true, reason: 'limit', limit: seat.no, retry: seat.retry, left: seat.left };
  let timer, raw;
  try {
    raw = await Promise.race([by.run(env, a), new Promise((_, no) => { timer = setTimeout(() => no({ slow: true }), VOICE.timeout); })]);
  } catch (e) {
    const m = String(e && e.message || ''), spent = /\b3036\b|daily free allocation/i.test(m), slow = !!(e && (e.slow || e.name === 'TimeoutError'));
    /* a cut call may still be billed; one that was refused is not, and counts nothing */
    if (slow) await dep.aiSettle(env, seat.id, { provider: who, model: by.model, usd, tier: 'failed' });
    else await dep.aiRelease(env, seat.id);
    console.log('voice', who, spent ? 'allowance' : slow ? 'slow' : e && e.status || (/\b(\d{4})\b/.exec(m) || [])[1] || 'failed');
    if (!spent) return { off: true, reason: 'down' };
    await ownerAlert(env, 'voice', 'Voice: today\'s free Workers AI allowance is used up',
      'Cloudflare refused a recording: the account has used its neurons for this UTC day. People are told voice is back tomorrow and can type. ' +
      'VOICE_NEURONS_DAY in wrangler.toml is our own ceiling below it.');
    return { off: true, reason: 'limit', limit: 'voiceall', retry: nextDay(Date.now()) };
  } finally { clearTimeout(timer); }
  await dep.aiSettle(env, seat.id, { provider: who, model: by.model, usd });
  return { raw };
}

/* dep: { json, bad, aiTables, aiReserve, aiSettle, aiRelease, ageOf } (worker/index.js VOICE_DEP) */
export async function voiceRoute(env, me, body, dep) {
  const by = provider(env), own = roleOf(env, me) === 'owner', off = reason => dep.json({ off: true, reason });
  if (!voiceOpen(env, me) || !by.ready(env)) return off('unset');
  if (await consentRefused(env, me.id, 'ai') || await aiFeatOff(env, me.id, 'voice')) return off('consent');
  if ((await dep.ageOf(env, me.id)).cls !== 'adult') return off('age');
  const lang = body.lang, w = voiceWav(body.wav);
  if (!w) return dep.bad('voice.wav');
  if (typeof lang !== 'string' || !Object.prototype.hasOwnProperty.call(LANGS, lang)) return dep.bad('voice.lang');
  const kind = body.kind == null ? 'food' : body.kind;
  if (VOICE_KINDS.indexOf(kind) < 0) return dep.bad('voice.kind');
  await dep.aiTables(env);
  const a = { wav: body.wav, lang, sec: w.sec, kind };
  const r = await voiceAsk(env, me, by, a, dep);
  if (!own || body.try !== true) return dep.json(r.off ? r : { text: voiceClean(r.raw, lang, w.sec, kind) });
  /* the owner's check: the words as they came, and the other provider on the same recording when it is set up */
  const two = Object.values(VOICE_BY).find(x => x !== by && x.ready(env)), o = two ? await voiceAsk(env, me, two, a, dep) : null;
  if (r.off && !(o && !o.off)) return dep.json(r);
  return dep.json({ text: r.off ? '' : voiceClean(r.raw, lang, w.sec, kind), raw: r.off ? '' : String(r.raw).slice(0, 600), by: by.name,
    other: o ? { by: two.name, text: o.off ? '' : String(o.raw).slice(0, 600), off: !!o.off } : null });
}
