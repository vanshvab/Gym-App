/* The security headers every response carries — the page, its assets and the
   API alike. One list, used by the Worker (index.js) and by the browser tests
   (test/probe.js serves the app with exactly these), so a page that breaks
   under the policy fails the tests, not a phone.

   script-src keeps 'unsafe-inline': the interface is built on inline onclick
   handlers. The one script from another host is Cloudflare Web Analytics' beacon, which Cloudflare adds to the page
   itself (Ivan, 23 Dec: visits are counted; privacy.html says so); it reports to /cdn-cgi/rum on our own domain. Everything else is the narrowest that works: the app talks only
   to its own server and Open Food Facts (world. and search., both theirs) —
   plus data:/blob: URLs, which reach no network (a Hevy preview the Worker
   hands over as a data URL is turned into a file that way), shows exercise photos from the pinned
   free-exercise-db set on jsdelivr — an image to the page (img-src) but a fetch
   to sw.js, which answers those photos itself, cache first: a service worker's
   own fetches obey the connect-src it was served with, so the set's folder is
   in connect-src too (without it every photo failed, 7 Dec,
   test/exercise-photo-live.test.js) — decodes barcodes with WebAssembly, and is
   never framed. The one thing the page frames is YouTube's privacy-enhanced
   player (frame-src), and only after a tap on an exercise card's technique
   video (ui/exercise-video.js) — nothing from YouTube loads before that; with the
   player comes the video's thumbnail from i.ytimg.com (img-src), as its poster. A product's picture comes from images.openfoodfacts.org, as an image
   only (img-src; not connect-src: the page never fetches it). No code is built from strings (no eval, no new Function):
   test/no-eval.test.js holds the app to that. */
export const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://static.cloudflareinsights.com/beacon.min.js/",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://cdn.jsdelivr.net https://images.openfoodfacts.org https://i.ytimg.com",
  "font-src 'self'",
  "connect-src 'self' https://*.openfoodfacts.org https://cdn.jsdelivr.net/gh/yuhonas/ data: blob:",
  "worker-src 'self' blob:",
  "media-src 'self' blob:",
  "frame-src https://www.youtube-nocookie.com",
  "manifest-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

export const SECURITY_HEADERS = {
  'content-security-policy': CSP,
  'strict-transport-security': 'max-age=63072000; includeSubDomains',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(self), microphone=(), geolocation=(self), payment=(), usb=()',
  'x-frame-options': 'DENY',
};

/* The same response with the headers added (asset responses are immutable). */
export function secure(res) {
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) out.headers.set(k, v);
  return out;
}
