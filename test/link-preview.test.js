/* Regression, seen on 29 Dec: an invite link sent in Telegram (`/?inv=…`,
   `/?add=…`) showed a bare "OVERHUMAN" with no picture, because index.html,
   the page the asset layer answers every link with, had no og:/twitter: tags.
   This holds the tags and the picture they name: the file is there, it is
   the 1200 × 630 Telegram, WhatsApp and X ask for (read off the JPEG's own
   frame header, not from what the page says), and the URL is absolute,
   because a crawler does not resolve a relative og:image. */
const fs = require('fs'), path = require('path');
const PUB = path.join(__dirname, '..', 'public');
const html = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8');
const head = html.slice(0, html.indexOf('</head>'));
let pass = 0, fail = 0;
function t(n, f) { try { f(); console.log('PASS ' + n); pass++ } catch (e) { console.log('FAIL ' + n + ': ' + e.message); fail++ } }
function meta(attr, name) {
  const m = head.match(new RegExp('<meta\\s+' + attr + '="' + name.replace(/[.:]/g, '\\$&') + '"\\s+content="([^"]*)"'));
  return m && m[1];
}
function jpegSize(buf) {
  if (buf[0] !== 0xFF || buf[1] !== 0xD8) throw new Error('not a JPEG');
  let i = 2;
  while (i < buf.length) {
    if (buf[i] !== 0xFF) throw new Error('bad marker at ' + i);
    const mk = buf[i + 1], len = buf.readUInt16BE(i + 2);
    if (mk >= 0xC0 && mk <= 0xCF && mk !== 0xC4 && mk !== 0xC8 && mk !== 0xCC) return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
    i += 2 + len;
  }
  throw new Error('no frame header');
}

t('the page a link opens carries a title, a line and a large picture', () => {
  for (const [a, n] of [['property', 'og:title'], ['property', 'og:description'], ['property', 'og:image'], ['name', 'twitter:card']])
    if (!meta(a, n)) throw new Error('missing ' + n);
  if (meta('name', 'twitter:card') !== 'summary_large_image') throw new Error('twitter:card is ' + meta('name', 'twitter:card'));
});
t('og:image is an absolute https address on the app and the file ships', () => {
  const u = meta('property', 'og:image');
  const m = u.match(/^https:\/\/overhuman\.app(\/[^?#]+)$/);
  if (!m) throw new Error('og:image ' + u);
  if (!fs.existsSync(path.join(PUB, m[1]))) throw new Error('no file public' + m[1]);
  if (meta('name', 'twitter:image') !== u) throw new Error('twitter:image differs');
});
t('the picture is 1200 × 630 and the page says so', () => {
  const u = meta('property', 'og:image').replace('https://overhuman.app', '');
  const s = jpegSize(fs.readFileSync(path.join(PUB, u)));
  if (s.w !== 1200 || s.h !== 630) throw new Error('picture is ' + s.w + '×' + s.h);
  if (meta('property', 'og:image:width') !== '1200' || meta('property', 'og:image:height') !== '630') throw new Error('size tags wrong');
});
t('the picture is small enough for a messenger to fetch (under 300 KB)', () => {
  const u = meta('property', 'og:image').replace('https://overhuman.app', '');
  const kb = fs.statSync(path.join(PUB, u)).size / 1024;
  if (kb >= 300) throw new Error(Math.round(kb) + ' KB');
});
console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
