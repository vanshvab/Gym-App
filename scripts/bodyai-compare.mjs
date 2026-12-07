/* Compare two versions of the body-fat photo prompt on your own photos, N repeats each.
   Photos are read from the paths you give, sent to the Anthropic API once per run, and
   never written anywhere; only ranges and codes are printed.

     ANTHROPIC_API_KEY=… node scripts/bodyai-compare.mjs --sex m --born 1995 --height 181 \
        --now front.jpg,side.jpg,back.jpg [--prev front0.jpg,…] [--model claude-sonnet-5-5] [--runs 3] \
        [--old /tmp/old-body-ai.js]

   --old is an earlier worker/body-ai.js (git show <commit>:worker/body-ai.js > /tmp/old-body-ai.js).
   The spread (max − min of the middle) over the runs is the number to watch: under 2 points is steady. */
import fs from 'node:fs';
const a = Object.fromEntries(process.argv.slice(2).reduce((o, x, i, v) => (x.startsWith('--') ? o.concat([[x.slice(2), v[i + 1]]]) : o), []));
if (!process.env.ANTHROPIC_API_KEY || !a.now || !a.sex || !a.born) { console.log('usage: see the top of this file (needs ANTHROPIC_API_KEY, --sex, --born, --now)'); process.exit(1); }
const POSES = ['front', 'side', 'back'];
const load = list => Object.fromEntries(list.split(',').map((f, i) => [POSES[i], fs.readFileSync(f).toString('base64')]));
const body = { consent: true, sex: a.sex, born: +a.born, height: +a.height || undefined, now: load(a.now), prev: a.prev ? load(a.prev) : undefined };
const runs = +a.runs || 3, model = a.model || 'claude-sonnet-5-5';
async function variant(label, file) {
  const M = await import(file);
  const d = M.bodyAiBody(body, new Date().getUTCFullYear()); if (d.error) throw new Error(d.error);
  const mid = [];
  for (let i = 0; i < runs; i++) {
    const content = M.bodyAiImages(d).map(x => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: x.data } })).concat([{ type: 'text', text: M.bodyAiPrompt(d, null) }]);
    const res = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify(Object.assign({ model, max_tokens: (M.BODYAI && M.BODYAI.maxTokens) || 400, messages: [{ role: 'user', content }] }, M.BODYAI_SYSTEM ? { system: M.BODYAI_SYSTEM } : {})) });
    const j = await res.json(); const r = M.bodyAiRead(((j.content || [])[0] || {}).text, d);
    if (!r.ok || r.ok.refuse) { console.log(label, 'run', i + 1, 'unusable:', r.why || (r.ok && r.ok.refuse)); continue; }
    const o = r.ok; mid.push((o.lo + o.hi) / 2);
    console.log(label, 'run', i + 1, o.lo + '–' + o.hi, o.pt != null ? 'point ' + o.pt : '', o.confidence, o.trend || '', (o.notes || []).join(','), '· tokens', (j.usage || {}).input_tokens + '/' + (j.usage || {}).output_tokens);
  }
  if (mid.length > 1) console.log(label, 'spread of the middle:', (Math.max(...mid) - Math.min(...mid)).toFixed(1), 'points over', mid.length, 'runs');
}
if (a.old) await variant('OLD', new URL('file://' + a.old).href);
await variant('NEW', new URL('../worker/body-ai.js', import.meta.url).href);
