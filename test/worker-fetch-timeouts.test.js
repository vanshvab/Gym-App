/* Every call the Worker makes to an outside service carries a deadline.

   Project rule 2: an outside call that hangs must end as a clear error, not
   hold the request until the platform kills it. Resend, Google and the AI
   providers had one; the Hevy API, Hevy's pages and preview pictures,
   Cloudflare's browser rendering, USDA and the push services did not (D2
   review, 7 Dec). This reads every fetch( in worker/*.js — not a method on
   a binding (env.ASSETS.fetch, a Durable Object stub), not the Worker's own
   fetch handler — and fails on one whose arguments carry no `signal`. */
const fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, '..', 'worker');
let pass = 0, fail = 0;
function check(name, f) { try { f(); console.log('PASS ' + name); pass++ } catch (e) { console.log('FAIL ' + name + ': ' + e.message); fail++ } }

/* The text of a call's arguments, from the "(" to its matching ")". */
function argsAt(src, open) {
  let d = 0, q = null;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === '\\') i++; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'" || c === '`') { q = c; continue; }
    if (c === '(') d++; else if (c === ')' && --d === 0) return src.slice(open + 1, i);
  }
  return src.slice(open);
}
const calls = [];
fs.readdirSync(DIR).filter(f => /\.js$/.test(f)).forEach(f => {
  const src = fs.readFileSync(path.join(DIR, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '));
  const re = /(^|[^.\w])fetch\(/g; let m;
  while ((m = re.exec(src))) {
    const at = m.index + m[1].length, before = src.slice(Math.max(0, at - 6), at);
    if (/async\s*$/.test(before)) continue;                         // a fetch() handler, not a call
    const line = src.slice(0, at).split('\n').length;
    calls.push({ f, line, args: argsAt(src, at + 5) });
  }
});

check('the reader finds the outside calls (self-check)', () => {
  if (calls.length < 10) throw new Error('only ' + calls.length + ' fetch( calls found in worker/');
});
check('every outside call from the Worker has a deadline', () => {
  const bare = calls.filter(c => !/\bsignal\s*:/.test(c.args)).map(c => c.f + ':' + c.line);
  if (bare.length) throw new Error('fetch( without a signal: ' + bare.join(', '));
});
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
