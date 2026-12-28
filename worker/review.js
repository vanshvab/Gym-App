/* OVERHUMAN — the store reviewer's account (Ivan, 24 Dec: «виправляй все», the audit's point 5).

   App Review and Google Play ask for a sign-in they can use. Two secrets make one: REVIEW_EMAIL, an address used for
   nothing else, and REVIEW_CODE, six digits, as the app's field takes. The reviewer asks for a code like anyone, no
   letter is sent, and the code is that one. Everything else is the ordinary sign-in: the same row, limits and session.

   Without both secrets, or with a code that is not six digits, nothing of this exists.

   The account is an ordinary one whose id starts with ID, given when this address first signs in. The fixed code opens
   only an account made here: an address that already is somebody's account keeps its letters. Deleted, by the same code,
   it is made anew by the next sign-in. It takes no place among the first accounts (worker/billing.js), is never the owner
   (worker/admin.js) and is not suggested to people (worker/social.js). */

const ID = 'rv';           // uid() makes hex, so no other id can start with it
export const isReviewId = id => String(id || '').startsWith(ID);
export const notReviewSql = col => `substr(${col}, 1, ${ID.length}) <> '${ID}'`;

const conf = env => {
  const email = String((env && env.REVIEW_EMAIL) || '').trim().toLowerCase(), code = String((env && env.REVIEW_CODE) || '').trim();
  return email && /^\d{6}$/.test(code) ? { email, code } : null;
};
export const reviewId = (env, email, id) => { const c = conf(env); return c && c.email === email ? ID + id.slice(ID.length) : id; };

/* The fixed code for this address, or '' for everybody else. */
export async function reviewCode(env, email) {
  const c = conf(env);
  if (!c || c.email !== email) return '';
  const u = await env.DB.prepare('SELECT id FROM users WHERE email = ?1').bind(email).first();
  return !u || isReviewId(u.id) ? c.code : '';
}
