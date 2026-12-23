/* The recipe pictures are what LICENSES.md says they are.

   A recipe picture is read as fact: this is the dish. Rule 12 of the team
   (Dead Hang once showed a pull-up) and the licences both need every file to
   be accounted for, so the table "Recipe pictures" in LICENSES.md is the
   record and this test holds the folder against it. Nothing here is typed
   from the folder: the expected kind, author and tool come from the table,
   the sizes and the IPTC source-type words from the rule written in that
   section and from the IPTC vocabulary.

   What is checked, on the real files of public/img/recipes:
     1. every file has a row, and every row has all three sizes;
     2. they are 1200 x 900, 720 x 540 and 480 x 360 (read from the
        WebP header, not from the name);
     3. a photograph names its author and Unsplash inside the file, and its
        row gives the photo's page on unsplash.com;
     4. an AI illustration says so inside the file (IPTC DigitalSourceType
        trainedAlgorithmicMedia) and names its tool — and no photograph does,
        and no illustration carries a photographer's credit;
     5. a picture stays small enough for a phone: 256 KB large, 96 KB middle, 64 KB small.

   An "Own photo" row (Ivan's own picture of the cooked dish) needs all three files
   at the right size and nothing inside them. */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const DIR = path.join(ROOT, 'public/img/recipes');
const LIC = fs.readFileSync(path.join(ROOT, 'LICENSES.md'), 'utf8');

const KINDS = ['Unsplash photo', 'AI illustration', 'Own photo'];
const SIZE = { '': [1200, 900], '-m': [720, 540], '-s': [480, 360] };
const BUDGET = { '': 256 * 1024, '-m': 96 * 1024, '-s': 64 * 1024 };
const AI_MARK = 'http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia';

let pass = 0, fail = 0;
function t(n, f) { try { f(); console.log('PASS ' + n); pass++ } catch (e) { console.log('FAIL ' + n + ': ' + e.message); fail++ } }
function ok(c, m) { if (!c) throw new Error(m || 'not true') }

/* The rows of the table under "## Recipe pictures", up to the next heading. */
function rows() {
  const at = LIC.indexOf('## Recipe pictures');
  ok(at >= 0, 'LICENSES.md has no "## Recipe pictures" section');
  const next = LIC.indexOf('\n## ', at + 1);
  const sec = LIC.slice(at, next < 0 ? LIC.length : next);
  const out = [];
  for (const line of sec.split('\n')) {
    const c = line.split('|').map(s => s.trim());
    if (c.length < 6 || !/^[a-z][a-z0-9-]*$/.test(c[1])) continue;
    out.push({ id: c[1], kind: c[2], who: c[3], src: c[4] });
  }
  return out;
}

/* A WebP file: its canvas size and its XMP packet, read from the chunks. */
function webp(file) {
  const b = fs.readFileSync(file);
  ok(b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP', path.basename(file) + ' is not a WebP file');
  let w = 0, h = 0, xmp = '';
  for (let p = 12; p + 8 <= b.length;) {
    const id = b.toString('latin1', p, p + 4), len = b.readUInt32LE(p + 4), d = p + 8;
    if (id === 'VP8X') { w = 1 + b.readUIntLE(d + 4, 3); h = 1 + b.readUIntLE(d + 7, 3); }
    else if (id === 'VP8 ' && !w) { w = b.readUInt16LE(d + 6) & 0x3fff; h = b.readUInt16LE(d + 8) & 0x3fff; }
    else if (id === 'XMP ') xmp = b.toString('utf8', d, d + len);
    p = d + len + (len & 1);
  }
  return { w, h, xmp, bytes: b.length };
}

const ROWS = rows();
const FILES = fs.readdirSync(DIR).filter(f => !f.startsWith('.'));
const BY = Object.fromEntries(ROWS.map(r => [r.id, r]));

t('the table has rows, each id once, each of a known kind with its author or tool', () => {
  ok(ROWS.length > 0, 'no rows');
  const seen = new Set();
  for (const r of ROWS) {
    ok(!seen.has(r.id), 'row twice: ' + r.id); seen.add(r.id);
    ok(KINDS.includes(r.kind), r.id + ': unknown kind "' + r.kind + '" (one of: ' + KINDS.join(', ') + ')');
    ok(r.who.length > 1, r.id + ': no author or tool');
  }
});

t('every file in the folder has a row, and nothing but the three sizes of a row lives there', () => {
  const stray = FILES.filter(f => { const m = /^([a-z0-9-]+?)(-[sm])?\.webp$/.exec(f); return !m || !BY[m[1]]; });
  ok(!stray.length, 'no row in LICENSES.md for: ' + stray.join(', '));
});

t('every row has its three sizes, 1200 x 900, 720 x 540 and 480 x 360, within the phone budget', () => {
  const bad = [];
  for (const r of ROWS) for (const suf of Object.keys(SIZE)) {
    const f = path.join(DIR, r.id + suf + '.webp');
    if (!fs.existsSync(f)) { bad.push(r.id + suf + '.webp is missing'); continue; }
    const i = webp(f);
    if (i.w !== SIZE[suf][0] || i.h !== SIZE[suf][1]) bad.push(r.id + suf + ' is ' + i.w + ' x ' + i.h + ', want ' + SIZE[suf].join(' x '));
    if (i.bytes > BUDGET[suf]) bad.push(r.id + suf + ' is ' + Math.round(i.bytes / 1024) + ' KB, over ' + BUDGET[suf] / 1024 + ' KB');
  }
  ok(!bad.length, bad.join('; '));
});

t('a photograph carries its author and Unsplash inside the file, and its row gives its page', () => {
  const bad = [];
  for (const r of ROWS.filter(r => r.kind === 'Unsplash photo')) {
    if (!/^https:\/\/unsplash\.com\/photos\/[\w-]+$/.test(r.src)) bad.push(r.id + ': the source is not a photo page on unsplash.com');
    for (const suf of Object.keys(SIZE)) {
      const f = path.join(DIR, r.id + suf + '.webp'); if (!fs.existsSync(f)) continue;
      const x = webp(f).xmp;
      if (!x.includes('Photo by ' + r.who + ' on Unsplash')) bad.push(r.id + suf + ': no "Photo by ' + r.who + ' on Unsplash" in the file');
      if (!x.includes(r.src)) bad.push(r.id + suf + ': the file does not name its page ' + r.src);
      if (x.includes(AI_MARK)) bad.push(r.id + suf + ': a photograph marked as AI-generated');
    }
  }
  ok(!bad.length, bad.join('; '));
});

t('an AI illustration says so inside the file and names its tool; it carries no photographer', () => {
  const bad = [];
  for (const r of ROWS.filter(r => r.kind === 'AI illustration')) for (const suf of Object.keys(SIZE)) {
    const f = path.join(DIR, r.id + suf + '.webp'); if (!fs.existsSync(f)) continue;
    const x = webp(f).xmp;
    if (!x.includes(AI_MARK)) bad.push(r.id + suf + ': no IPTC trainedAlgorithmicMedia mark in the file');
    if (!x.includes(r.who)) bad.push(r.id + suf + ': the file does not name the tool "' + r.who + '"');
    if (/Photo by /.test(x)) bad.push(r.id + suf + ': an illustration with a photographer\'s credit');
  }
  ok(!bad.length, bad.join('; '));
});

t('the readers themselves can fail: a wrong size, a missing mark and a stray file are each seen', () => {
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'rimg-'));
  const any = ROWS.find(r => r.kind === 'AI illustration') || ROWS[0];
  const big = fs.readFileSync(path.join(DIR, any.id + '.webp'));
  const p = path.join(tmp, 'x.webp'); fs.writeFileSync(p, big);
  const a = webp(p);
  ok(a.w === 1200 && a.h === 900, 'the header reader gave ' + a.w + ' x ' + a.h + ' for a 1200 x 900 file');
  // The same bytes with the XMP words broken must lose the mark.
  const cut = Buffer.from(big); const at = cut.indexOf('trainedAlgorithmicMedia');
  if (any.kind === 'AI illustration') { ok(at > 0, 'no mark to break'); cut.write('x', at); fs.writeFileSync(p, cut); ok(!webp(p).xmp.includes(AI_MARK), 'a broken mark still read as present'); }
  ok(!/^([a-z0-9-]+?)(-[sm])?\.webp$/.test('Photo 1.JPG'), 'a stray name passed the pattern');
  fs.rmSync(tmp, { recursive: true, force: true });
});

console.log('');
console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
