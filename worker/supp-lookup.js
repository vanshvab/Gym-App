/* OVERHUMAN — Worker: a Supplement Facts panel, from a photo.
   (The look-up of a name by AI, which this file was named after, is gone: Ivan, 24 Dec, «ДОБАВКИ БЕЗ ЛІКІВ».)

   Ivan, 20 Dec: «кнопочка, з камерою відсканувати, і AI потім все розставить і
   має працювати як, в фудтрекері». The photo of the label the person took
   goes to Claude only — never the fallback provider (privacy.html says so).
   A medicine's package is not read: the model says only that it is one, and
   the person fills the form in (Ivan, 24 Dec). The model copies
   what is printed per serving and says how sure it is of each figure; it
   computes nothing and fills nothing from what it knows of the product. Its
   answer is checked on the phone (domain/supplements.js suppLabelRead), the
   way a food label is (domain/food-label.js).
   Cached by the picture, like the food label; one call is one request on the
   AI allowance (kind 'supplabel'). */
/* Off since 28 Dec 2026 (Ivan): the route answers that it is off and nothing is sent to a model. How to turn it on: the same
   switch on the phone, public/js/domain/supplements.js SUPP_AI. */
export const SUPP_AI = { label: false };
export const SUPP_LABEL_V = 'supplabel-2';
export const SUPP_LABEL = { maxTokens: 900, maxBytes: 8 * 1024 * 1024 };
export const SUPP_LABEL_PROMPT = [
  'You read the "Supplement Facts" (or "Nutrition Facts", "Næringsinnhold", "Пищевая ценность", "Склад") panel on a photo of a dietary supplement, a pre-workout, or a protein powder, and return ONLY a JSON object, no prose, no code fence.',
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
  '7. conf: how sure you are that each figure is exactly what is printed, 0 to 1. If the photo shows no such panel, answer {"items":[]}.',
  '8. If the photo shows a medicine (its box, blister, vial, pen, pharmacy label or leaflet, with or without a prescription), read nothing from it, not even its name, and answer exactly {"medicine":true,"items":[]}.'
].join('\n');

/* POST /api/ai/supp-label — below the session gate. body {image} only. */
export async function suppLabelRoute(env, me, body, dep) {
  if (!SUPP_AI.label) return dep.json({ off: true, reason: 'gone' });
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
