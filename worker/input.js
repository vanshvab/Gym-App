/* What a caller sends, made safe to read — the one place the Worker turns a
   request body into values.

   A route never touches raw input. JSON can be `null`, an array, a number,
   or an object whose fields are any type at all; read directly, `body.name`
   on null or `(1).trim()` throws, and the handler's catch turns a caller's
   mistake into a 500. Here a body is always a plain object, a text field is
   always a string, a list is always an array, and a list of records holds
   only records. A route then validates the values and answers 400. */

/* The largest body any route accepts: an 8 MB photo as base64 data URL plus
   its JSON wrapper. State sync sends its parts well below this. */
export const BODY_MAX = 12 * 1024 * 1024;

export const isRec = v => !!v && typeof v === 'object' && !Array.isArray(v);

/* A text field: a string, trimmed and capped. Anything else is ''. A number
   is not quietly turned into a name or a handle. */
export const str = (v, max) => typeof v === 'string' ? v.trim().slice(0, max) : '';

/* A list: an array capped at `max`, or empty. */
export const list = (v, max) => Array.isArray(v) ? v.slice(0, max) : [];

/* A list of records: only the entries that are objects survive. */
export const recs = (v, max) => list(v, max).filter(isRec);

/* The request body as a plain object.
   - too large → null, checked against the declared length before anything is read
   - empty, or not JSON → {}   (a body that cannot be read says nothing)
   - JSON that is not an object (null, [], 1, "x") → {}
   The route's own validation then decides what is missing. */
export async function readBody(req) {
  const len = +(req.headers.get('content-length') || 0);
  if (len > BODY_MAX) return null;
  let text = '';
  try { text = await req.text(); } catch (e) { return {}; }
  if (text.length > BODY_MAX) return null;
  if (!text) return {};
  try { const v = JSON.parse(text); return isRec(v) ? v : {}; } catch (e) { return {}; }
}

/* A posted form, or null when the body is not one. */
export async function readForm(req) {
  if (+(req.headers.get('content-length') || 0) > BODY_MAX) return null;
  try { return await req.formData(); } catch (e) { return null; }
}

/* The body exactly as it was sent, for a caller that signs its bytes (Stripe):
   null when it is over `max`. Read by the handler of a route marked `raw`. */
export async function readRaw(req, max) {
  if (+(req.headers.get('content-length') || 0) > max) return null;
  let text = '';
  try { text = await req.text(); } catch (e) { return ''; }
  return text.length > max ? null : text;
}
