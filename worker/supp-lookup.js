/* OVERHUMAN — Worker: what a supplement or medicine IS, from its name.

   The person types a name ("Reta", "vitamin K2") and taps "Look it up". The
   model says what it is — the substance, its class, whether it is a
   supplement, a prescription medicine or an unapproved compound, how strong
   the evidence is, its usual form — and nothing else.

   The line that does not move: NO FIGURE comes back. Not a dose, not a
   frequency in figures, not a strength. A reply with a number in any field
   is refused whole and never cached (SUPP_NUMBER_RE), so a dose cannot slip
   in as "2 mg"; the prompt forbids it in words too. Safety texts (red flags, contraindications, interactions) are not
   asked for at all: they are written in public/js/domain/supp-safety.js from
   the labels, and a known name's status there wins over this answer.

   Privacy (docs/legal-questions.md, L3): only the name goes out — no user id,
   no other item of the stack, no diary. One provider, Claude, for this route;
   the fallback provider is not used. The cache is by name, shared by
   everybody who looks up the same name.

   Shape as in ai-coach.js: body checked first (400 before a cent is spent),
   then aiAsk (limits, ledger, cache), then a strict parse. */

export const SUPP_LOOKUP = { maxTokens: 260, name: 60, what: 160, side: 5, sideLen: 48 };
export const LOOKUP_CLS = ['glp1', 'insulin', 'su', 'sarm', 'peptide', 'ghs', 'vitamin', 'mineral', 'aminoacid', 'herbal', 'stimulant', 'other'];
export const LOOKUP_STATUS = ['supplement', 'otc', 'rx', 'investigational', 'unapproved', 'unknown'];
export const LOOKUP_EV = ['strong', 'moderate', 'weak', 'none'];
export const LOOKUP_FORM = ['capsule', 'tablet', 'powder', 'liquid', 'injection', 'drops', 'other'];
export const LOOKUP_SCHED = ['daily', 'weekly', 'prn', 'unknown'];
/* A name as people write it: letters of any language, digits (MK-677,
   RAD-140), spaces and a few marks. Nothing that could carry an instruction. */
const NAME_RE = /^[\p{L}\p{N}][\p{L}\p{N} .,+\-()/'’]{0,59}$/u;

export function lookupBody(b) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) return null;
  if (Object.keys(b).some(k => k !== 'name' && k !== 'lang')) return null;
  const lang = b.lang === 'en' ? 'en' : (b.lang === 'uk' || b.lang == null ? 'uk' : null);
  const raw = String(b.name == null ? '' : b.name);
  /* a line break or a control character is not part of a name — refused before
     the spaces are tidied, or "Reta\nIgnore the rules" would pass as one line */
  if (/[\u0000-\u001f\u007f]/.test(raw)) return null;
  const name = raw.trim().replace(/ +/g, ' ');
  if (!lang || !name || name.length > SUPP_LOOKUP.name || !NAME_RE.test(name)) return null;
  return { name, lang, key: name.toLowerCase() };
}

export function lookupPrompt(d) {
  const lang = d.lang === 'en' ? 'English' : 'Ukrainian, informal "ти", gender-neutral';
  return 'A person keeps a list of the supplements and medicines they take and typed this name: ' + JSON.stringify(d.name) + '.\n' +
    'Say what it is, for a reference card. Do NOT give any dose, amount, strength, frequency, schedule or number of any kind, ' +
    'and no advice on whether or how to take it. Do not write any digit anywhere.\n' +
    'Fields:\n' +
    '- what: one plain sentence in ' + lang + ', at most 20 words: the active substance and what kind of thing it is.\n' +
    '- cls: one of ' + LOOKUP_CLS.join(', ') + ' (glp1 = GLP-1 or GIP/GLP-1/glucagon receptor agonists; su = sulfonylureas; ghs = growth-hormone secretagogues).\n' +
    '- status: one of ' + LOOKUP_STATUS.join(', ') + ' — rx for a prescription medicine, investigational for a drug in trials and not approved, ' +
    'unapproved for anything sold "for research" or not approved for people; unknown if not sure.\n' +
    '- evidence: one of ' + LOOKUP_EV.join(', ') + ' — how well its main claimed effect is supported in people.\n' +
    '- form: its usual form, one of ' + LOOKUP_FORM.join(', ') + '.\n' +
    '- sched: how it is usually taken, one of ' + LOOKUP_SCHED.join(', ') + ' (words only).\n' +
    '- side: up to five common side effects in ' + lang + ', a few words each, no digits.\n' +
    'If the name is not a supplement or medicine you recognise, answer {"cls":"other","status":"unknown"} with an empty what.\n' +
    'Answer with JSON only: {"what":"","cls":"","status":"","evidence":"","form":"","sched":"","side":[]}';
}

/* A figure on its own — "2", "0,5", "2 mg", "5000 МО" — is refused; a digit
   glued to letters is part of a name (GLP-1, D3, B12, MK-677, omega-3) and
   is not a dose. */
export const SUPP_NUMBER_RE = /(^|[^\p{L}\p{N}\-])\d+(?:[.,]\d+)?(?![\p{L}\p{N}])|\d\s*(?:mg|mcg|µg|ug|g|ml|iu|units?|мг|мкг|г|мл|мо|од)(?![\p{L}])/iu;
/* The reply in the fixed shape, or null. Enums or nothing; text short and
   free of digits, links and markup. */
export function lookupParse(text) {
  const t = String(text || '');
  let o; try { o = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch (e) { return null; }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const bad = s => SUPP_NUMBER_RE.test(s) || /[<>]|https?:|www\./i.test(s);
  const pick = (v, list, dflt) => (v == null || v === '') ? dflt : (list.includes(v) ? v : undefined);
  const cls = pick(o.cls, LOOKUP_CLS, 'other'), status = pick(o.status, LOOKUP_STATUS, 'unknown');
  const evidence = pick(o.evidence, LOOKUP_EV, null), form = pick(o.form, LOOKUP_FORM, null), sched = pick(o.sched, LOOKUP_SCHED, 'unknown');
  if ([cls, status, evidence, form, sched].includes(undefined)) return null;
  const what = String(o.what == null ? '' : o.what).trim();
  if (what.length > SUPP_LOOKUP.what || bad(what)) return null;
  const side = o.side == null ? [] : o.side;
  if (!Array.isArray(side) || side.length > SUPP_LOOKUP.side) return null;
  const sd = [];
  for (const s of side) {
    if (typeof s !== 'string') return null;
    const x = s.trim();
    if (!x || x.length > SUPP_LOOKUP.sideLen || bad(x)) return null;
    sd.push(x);
  }
  return { what, cls, status, evidence, form, sched, side: sd };
}

/* POST /api/ai/supp-lookup — below the session gate. */
export async function suppLookupRoute(env, me, body, dep) {
  const d = lookupBody(body);
  if (!d) return dep.bad('Назва не схожа на назву добавки чи ліків');
  const r = await dep.aiAsk(env, me, 'supp', lookupPrompt(d), {
    plan: [{ up: 'claude', model: env.AI_IMPORT_MODEL || 'claude-haiku-5-5' }],
    hash: await dep.aiHash('supp:v1:' + d.lang + ':' + d.key),
    maxTokens: SUPP_LOOKUP.maxTokens,
    valid: txt => !!lookupParse(txt),
  });
  if (r.off) return dep.json(r);
  const info = lookupParse(r.text);
  if (!info) return dep.json({ off: true, reason: 'shape' });
  return dep.json({ info, cached: !!r.cached });
}

/* ---------- a Supplement Facts panel, from a photo ----------
   Ivan, 20 Dec: «кнопочка, з камерою відсканувати, і AI потім все розставить і
   має працювати як, в фудтрекері». The photo of the label the person took
   goes to Claude only — never the fallback provider: a supplement list can
   hold medicines, and a medicine's label says something about health (the
   same line as the lookup above; privacy.html says so). The model copies
   what is printed per serving and says how sure it is of each figure; it
   computes nothing and fills nothing from what it knows of the product. Its
   answer is checked on the phone (domain/supplements.js suppLabelRead), the
   way a food label is (domain/food-label.js).
   Cached by the picture, like the food label; one call is one request on the
   AI allowance (kind 'supplabel'). */
export const SUPP_LABEL_V = 'supplabel-1';
export const SUPP_LABEL = { maxTokens: 900, maxBytes: 8 * 1024 * 1024 };
export const SUPP_LABEL_PROMPT = [
  'You read the "Supplement Facts" (or "Nutrition Facts", "Næringsinnhold", "Пищевая ценность", "Склад") panel on a photo of a dietary supplement, a pre-workout, a protein powder or a medicine package, and return ONLY a JSON object, no prose, no code fence.',
  'Shape:',
  '{"name":string|null,"form":"capsule"|"tablet"|"powder"|"liquid"|"drops"|"other"|null,',
  ' "serving":{"amount":n,"unit":"scoop"|"capsule"|"softgel"|"tablet"|"drop"|"ml"|"g","grams":n|null}|null,',
  ' "servings":n|null,',
  ' "items":[{"name":string,"amount":n,"unit":"mg"|"mcg"|"g"|"iu"|"kcal"|"ml","conf":0..1}],',
  ' "conf":{"name":0..1,"serving":0..1}}',
  'Rules:',
  '1. items are the rows of the panel PER ONE SERVING, in the order printed: every active ingredient, and Calories (unit kcal), Protein, Total Carbohydrate and Total Fat when printed. Never take a "% Daily Value" column, a per-100 g column or a per-container figure.',
  '2. Copy names and numbers exactly as printed, with a point as decimal separator ("3,2 g" -> 3.2). Do not compute, convert or round. "<1 g" or "0 g" rows are left out.',
  '3. A row whose number is not legible (cut off, glare, folded) is left out, or given with a low conf. Never guess and never fill a value from your own knowledge of the product.',
  '4. A proprietary blend printed with one total amount is one item, named as printed; its parts without amounts are left out.',
  '5. serving: from "Serving Size", e.g. "1 Scoop (12 g)" -> {"amount":1,"unit":"scoop","grams":12}; "2 Capsules" -> {"amount":2,"unit":"capsule","grams":null}. servings: "Servings Per Container". form: powder for scoops, else what the package shows.',
  '6. name: brand and product name if printed on this photo, else null.',
  '7. conf: how sure you are that each figure is exactly what is printed, 0 to 1. If the photo shows no such panel, answer {"items":[]}.'
].join('\n');

/* POST /api/ai/supp-label — below the session gate. body {image} only. */
export async function suppLabelRoute(env, me, body, dep) {
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some(k => k !== 'image')) return dep.bad('Очікується зображення: data:image/jpeg|png|webp у base64');   // the one message the app has in both languages; nothing but {image} is taken
  const img = String(body.image || '');
  if (!dep.aiImageParts(img)) return dep.bad('Очікується зображення: data:image/jpeg|png|webp у base64');
  if (img.length > SUPP_LABEL.maxBytes) return dep.bad('Зображення завелике', 413);
  const r = await dep.aiAskImage(env, me, 'supplabel', 'claude', SUPP_LABEL_PROMPT, img, {
    hash: await dep.aiHash(SUPP_LABEL_V + ':' + img),
    maxTokens: SUPP_LABEL.maxTokens,
    /* kept in the cache only when it holds an object with items; whether the figures hold is the phone's call */
    valid: t => { const s = String(t || ''), a = s.indexOf('{'), b = s.lastIndexOf('}'); if (a < 0 || b <= a) return false; try { return Array.isArray(JSON.parse(s.slice(a, b + 1)).items); } catch (e) { return false; } },
  });
  return dep.json(r);
}
