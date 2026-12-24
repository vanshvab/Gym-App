/* OVERHUMAN — the iPhone and Android apps asking this Worker (docs/native.md).

   Their pages live on the phone, so to a browser engine every request they
   make is from another site: capacitor://localhost on an iPhone,
   https://localhost on Android. Exactly those two origins may read the answers
   of /api/*, and nothing else on the server opens. It gives no access by
   itself: the API knows a person only by the bearer token, never by a cookie
   (no access-control-allow-credentials here, on purpose), so another page on
   such an origin learns only what anyone could ask for without a browser.
   POST /api/auth/browser-login refuses other sites as before (crossSite, index.js). */
export const APP_ORIGINS = ['capacitor://localhost', 'https://localhost'];

const appOrigin = (req, url) => {
  const o = req.headers.get('origin');
  return url.pathname.startsWith('/api/') && APP_ORIGINS.includes(o) ? o : null;
};
/* The question a browser engine asks before the request itself; null when it is not the apps asking. */
export function appPreflight(req, url) {
  const o = req.method === 'OPTIONS' && req.headers.get('access-control-request-method') ? appOrigin(req, url) : null;
  return o && new Response(null, { status: 204, headers: {
    'access-control-allow-origin': o, vary: 'Origin',
    'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE',
    'access-control-allow-headers': 'authorization, content-type',
    'access-control-max-age': '7200',
  } });
}
/* The answer, readable by the app that asked. Every other answer leaves as it was. */
export function appReadable(req, res) {
  const o = appOrigin(req, new URL(req.url));
  if (!o) return res;
  const out = new Response(res.body, res);
  out.headers.set('access-control-allow-origin', o);
  out.headers.append('vary', 'Origin');
  return out;
}
