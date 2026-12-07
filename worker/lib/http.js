/* OVERHUMAN — how the Worker answers in JSON, in one place (D2).

   Every /api answer is private to the person who asked, so none may be kept by
   a browser or a shared cache: `cache-control: no-store` on all of them (it was
   on two modules' answers and missing from the rest). A refusal is
   {error: 'area.reason', ...extra} — a code the phone turns into words
   (project rule 14). Older routes still send a sentence through bad() in
   index.js; they move to codes as each area moves out of index.js. */

export const JSON_H = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };

export const json = (data, status = 200, extra) =>
  new Response(JSON.stringify(data), { status, headers: { ...JSON_H, ...(extra || {}) } });

/* A refusal by code: fail('erase.code'), fail('avatar.size', 413), fail('erase.wait', 429, {retry}). */
export const fail = (code, status = 400, extra) => json({ error: code, ...(extra || {}) }, status);
