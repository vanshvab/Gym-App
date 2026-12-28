/* The short AI answers come back, instead of empty.

   Seen on the live app on 27 Dec 2026: "Look it up" for Taurine and Magnesium
   glycinate answered {off, reason:'shape'}, the swap the same, and "why"
   {off, reason:'empty'}, while Claude itself answered every call. Claude
   Haiku 5.5 thinks unless told not to, the thinking is paid out of
   max_tokens, and these routes leave room for the answer only.

   The stand-in keeps the documented table of
   https://platform.claude.com/docs/en/build-with-claude/thinking/reference/configuration
     Haiku 5.5    no field: thinks; 'disabled': does not; 'between_tools': 400
     Sonnet 5.5   no field: thinks; 'between_tools': does not up front; 'disabled': 400
   and a model that thinks here spends the whole budget and says nothing, as
   the live one did. Everything runs through the real Worker.

     node test/worker-ai-think.test.js                                      */
const fs = require('fs'), path = require('path');
const H = require('./worker-harness.js');

let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++ } catch (e) { console.log('FAIL ' + n + ': ' + (e && e.message)); fail++ } }
function ok(c, m) { if (!c) throw new Error(m || 'not true') }
function is(a, b, m) { const x = JSON.stringify(a), y = JSON.stringify(b); if (x !== y) throw new Error((m || '') + ' got ' + x + ' want ' + y) }

const HAIKU = 'claude-haiku-5-5', SONNET = 'claude-sonnet-5-5';
const OFF = { [HAIKU]: 'disabled', [SONNET]: 'between_tools' };
const res = (o, status) => new Response(JSON.stringify(o), { status: status || 200, headers: { 'content-type': 'application/json' } });
const err = (status, type, message) => res({ type: 'error', error: { type, message } }, status);

/* ANSWER: what the model says when it gets to speak; BUSY: models answering 529. */
let ANSWER = '', BUSY = [], SENT = [];
async function net(url, init) {
  if (!/^https:\/\/api\.anthropic\.com\/v1\/messages$/.test(String(url))) throw new Error('unexpected host ' + url);
  const b = JSON.parse(init.body); SENT.push(b);
  if (BUSY.includes(b.model)) return err(529, 'overloaded_error', 'Overloaded');
  const type = b.thinking && b.thinking.type;
  if (type && type !== 'adaptive' && type !== OFF[b.model]) return err(400, 'invalid_request_error', 'thinking.type: not supported on this model');
  const thinks = type !== OFF[b.model];
  return res({ id: 'msg_01XFDUDYJgAACzvnptvVoYEL', type: 'message', role: 'assistant', model: b.model, stop_sequence: null,
    content: thinks ? [{ type: 'thinking', thinking: '', signature: 'EqQBCkYIBRgCIkD' }] : [{ type: 'text', text: ANSWER }],
    stop_reason: thinks ? 'max_tokens' : 'end_turn',
    usage: { input_tokens: 700, output_tokens: thinks ? b.max_tokens : 120 } });
}
const stand = async () => {
  const W = await H.boot({ net, env: { AI_IMPORT_KEY: 'sk-test', AI_IMPORT_MODEL: HAIKU, AI_PROVIDERS: 'claude', AI_STRONG_DAY: '1000', AI_BURST_MIN: '1000', AI_BURST_HOUR: '1000' } });
  return Object.assign(W, { me: W.user('ivan', 'Ivan') });
};

const SUPP = '{"what":"Амінокислота, яку організм виробляє сам","cls":"aminoacid","status":"supplement","evidence":"moderate","form":"powder","sched":"daily","side":[]}';
const SWAP = '{"pick":[{"id":"incline_db","why":"той самий рух іншим знаряддям"},{"id":"dips","why":"навантажує ті самі мʼязи"},{"id":"pushup","why":"схожий рух без лави"}]}';
const WHY = 'Volume is within range. Keep the plan as it is.';
const ROUTES = [
  ['"Look it up" says what taurine is', 'ai/supp-lookup', { name: 'Taurine', lang: 'uk' }, SUPP, d => d.info && d.info.cls === 'aminoacid'],
  ['a taken bench gets its swaps', 'ai/swap', { from: 'bench', lang: 'uk', cands: [{ id: 'incline_db', why: ['same', 'eq'] }, { id: 'dips', why: ['part'] }, { id: 'pushup', why: ['family'] }] }, SWAP,
    d => Array.isArray(d.pick) && d.pick.length === 3],
  ['"why" explains the verdict', 'ai/explain', { lang: 'en', brief: { code: 'v', title: 'Volume', line: 'Within range' } }, WHY, d => d.text === WHY],
];

(async () => {
  for (const [name, route, body, answer, good] of ROUTES) {
    await t(name + ' (was thrown away: the model spent its room thinking)', async () => {
      const W = await stand(); ANSWER = answer; BUSY = []; SENT = [];
      const r = await W.call('POST', route, body, W.me);
      ok(r.status === 200 && good(r.data), 'answered ' + JSON.stringify(r.data));
      is(SENT.map(b => [b.model, b.thinking]), [[HAIKU, { type: 'disabled' }]]);
    });
    await t(name + ' when Haiku is overloaded: Sonnet is asked in its own word and answers', async () => {
      const W = await stand(); ANSWER = answer; BUSY = [HAIKU]; SENT = [];
      const r = await W.call('POST', route, body, W.me);
      ok(r.status === 200 && good(r.data), 'answered ' + JSON.stringify(r.data));
      is(SENT.map(b => [b.model, b.thinking]), [[HAIKU, { type: 'disabled' }], [SONNET, { type: 'between_tools' }]]);
    });
  }

  /* The bar of 28 Dec: a clear Ukrainian label (395 kcal, protein 36 g per 100 g, a column for the 60 g bar) that said
     "the model answered without a nutrition table". Both roads a picture takes to Claude: food and a supplement's label. */
  const BAR = '{"basis":"g","per100":{"kj":1660,"kcal":395,"fat":14.5,"sat":8.6,"carbs":30.2,"sugar":5,"fiber":5,"protein":36,"salt":0.1},"portion":{"size":60,"unit":"g","values":{"kj":996,"kcal":237,"fat":8.7,"sat":5.16,"carbs":18.12,"sugar":3,"fiber":3,"protein":21.6,"salt":0.06}},"name":null,"pack":null,"confidence":{}}';
  const PIC = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(__dirname, 'fixtures', 'avatar-256.jpg')).toString('base64');
  for (const [busy, want] of [[[], [[HAIKU, { type: 'disabled' }]]], [[HAIKU], [[HAIKU, { type: 'disabled' }], [SONNET, { type: 'between_tools' }]]]])
    await t('a clear food label is read' + (busy.length ? ' when Haiku is overloaded' : ' (was "answered without a nutrition table")'), async () => {
      const W = await stand(); ANSWER = BAR; BUSY = busy; SENT = [];
      const r = await W.call('POST', 'food/label', { image: PIC, step: 1 }, W.me);
      is([r.status, r.data.text], [200, BAR]);
      is(SENT.map(b => [b.model, b.thinking]), want);
      ok(SENT.every(b => b.max_tokens >= 1500), 'room for the answer: ' + SENT.map(b => b.max_tokens));
    });

  await t('a profile photo is judged, not held for the owner because the check said nothing', async () => {
    const W = await stand(); ANSWER = '{"verdict":"allow","category":"fitness_skin"}'; BUSY = []; SENT = [];
    const pic = fs.readFileSync(path.join(__dirname, 'fixtures', 'avatar-256.jpg')).toString('base64');
    const r = await W.call('POST', 'avatar', { data: pic }, W.me);
    is([r.status, r.data.mod], [200, 'ok']);
    is(SENT.map(b => [b.max_tokens, b.thinking]), [[60, { type: 'disabled' }]]);
  });

  await t('a model the switch is not known for is sent none: a wrong one is a 400', async () => {
    const { noThink } = await import(path.join(__dirname, '..', 'worker', 'ai-think.js'));
    is([noThink(HAIKU), noThink(SONNET), noThink('claude-opus-5-5'), noThink('')], [{ thinking: { type: 'disabled' } }, { thinking: { type: 'between_tools' } }, {}, {}]);
  });

  await t('every question asked through aiAsk is asked without thinking first: a new kind cannot forget it', async () => {
    const src = f => fs.readFileSync(path.join(__dirname, '..', 'worker', f), 'utf8');
    const files = fs.readdirSync(path.join(__dirname, '..', 'worker')).filter(f => /\.js$/.test(f) && f !== 'schema-sql.js');
    const kinds = new Set(files.flatMap(f => [...src(f).matchAll(/aiAsk\(env, me, '([a-z_]+)'/g)].map(m => m[1])));
    ok(kinds.size >= 6, 'only ' + [...kinds] + ' found (self-check)');
    const list = /const AI_NO_THINK = \[([^\]]*)\]/.exec(src('index.js'))[1].match(/[a-z_]+/g);
    is([...kinds].sort(), list.slice().sort());
  });

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
