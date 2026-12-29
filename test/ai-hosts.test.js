/* OVERHUMAN — AI requests go to Anthropic and to no other host

   Under Ivan's standing rule «граємо безпечно, жодних штрафів», personal and
   health data (a label photo, an imported program, an explanation of
   someone's training) goes to Anthropic and to no one else. This file reads
   the code, not a running Worker, so another provider cannot arrive through a
   path no other test exercises:

     1. every host the Worker names, in code or in a comment, is one this file
        knows, with what it is; a new host is red until it is named here and
        on the privacy page (test/docs-match-code.test.js) — and the only AI
        model provider among them is Anthropic;
     2. AI_UP, the one table of AI upstreams, holds api.anthropic.com alone;
     3. no known non-Anthropic model API host is written anywhere the app or
        its Worker is built from — code, comments, settings, legal pages;
     4. the deployed settings name only Claude (AI_PROVIDERS, both
        environments, and every model setting), and no route's fixed plan
        (IMP_PLAN) names another.

   The same rule through the running Worker is in test/worker-ai.test.js,
   test/worker-label.test.js, test/worker-import.test.js and
   test/food-label-flow.test.js: "AI fallback sent the request to a host other
   than Anthropic".

     node test/ai-hosts.test.js                                             */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const walk = (dir, re) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap(d =>
  d.isDirectory() ? walk(dir + '/' + d.name, re) : re.test(d.name) ? [dir + '/' + d.name] : []);

let pass = 0, fail = 0;
function t(n, f) { try { f(); console.log('PASS ' + n); pass++ } catch (e) { console.log('FAIL ' + n + ': ' + e.message); fail++ } }
function ok(c, m) { if (!c) throw new Error(m || 'not true') }
function is(a, b, m) { const x = JSON.stringify(a), y = JSON.stringify(b); if (x !== y) throw new Error((m || '') + ' got ' + x + ' want ' + y) }

/* Every host the Worker may name, and what it is. `ai: true` marks an AI
   model provider: there is exactly one, and one exception for speech below. */
const HOSTS = {
  'api.anthropic.com': { what: 'Anthropic, the AI provider', ai: true },
  'api.stripe.com': { what: 'Stripe, payments for Pro' },
  'api.resend.com': { what: 'Resend, sign-in and owner letters' },
  'accounts.google.com': { what: 'Google sign-in' }, 'oauth2.googleapis.com': { what: 'Google sign-in' },
  'appleid.apple.com': { what: 'Sign in with Apple' },
  'connect.garmin.com': { what: 'Garmin' }, 'diauth.garmin.com': { what: 'Garmin' }, 'apis.garmin.com': { what: 'Garmin' },
  'personal.connectapi.garmin.com': { what: 'Garmin' },
  /* worker/links.js: only for a person who connected one; no AI */
  'api.wahooligan.com': { what: 'Wahoo' }, 'flow.polar.com': { what: 'Polar' }, 'polarremote.com': { what: 'Polar' },
  'www.polaraccesslink.com': { what: 'Polar' }, 'api.hammerhead.io': { what: 'Hammerhead' },
  'api.hevyapp.com': { what: 'Hevy' }, 'hevy.com': { what: 'Hevy' },
  'api.nal.usda.gov': { what: 'USDA FoodData Central' }, 'api.cloudflare.com': { what: 'Cloudflare' },
  'cdn.jsdelivr.net': { what: 'CSP: the pinned exercise photos' }, 'images.openfoodfacts.org': { what: 'CSP: Open Food Facts pictures' },
  'i.ytimg.com': { what: 'CSP: technique video stills' },
  'www.youtube-nocookie.com': { what: 'CSP: technique videos' }, '*.openfoodfacts.org': { what: 'CSP: Open Food Facts pictures' },
  /* worker/gym-find.js: the gym search on the map, no AI */
  'nominatim.openstreetmap.org': { what: 'OpenStreetMap Nominatim, the gym search on the map' },
  /* worker/weather.js: the forecast for a workout outside, no AI */
  'api.met.no': { what: 'MET Norway, the weather forecast' }, 'weather.cache': { what: 'a cache key, never fetched' },
  'operations.osmfoundation.org': { what: 'the Nominatim usage policy, in a comment' }, 'gymfind.cache': { what: 'a cache key, never fetched' },
  'platform.claude.com': { what: 'Anthropic\'s documentation, in comments' },
  'localhost': { what: 'the origin of our own pages inside the iPhone and Android apps (worker/native.js), compared and never fetched' },
  'overhuman.app': { what: 'ourselves' }, 'fdc.cache': { what: 'a cache key, never fetched' }, 'rest': { what: 'a Durable Object stub URL' },
};
/* Model APIs other than Anthropic's. Any of them, or a subdomain, written
   anywhere below is red — a comment linking its docs included, since that is
   how a fallback starts. */
const OTHER_AI = ['openai.com', 'openai.azure.com', 'mistral.ai', 'generativelanguage.googleapis.com', 'aiplatform.googleapis.com',
  'cohere.ai', 'cohere.com', 'groq.com', 'together.xyz', 'together.ai', 'openrouter.ai', 'x.ai', 'perplexity.ai', 'fireworks.ai',
  'moonshot.cn', 'moonshot.ai', 'dashscope.aliyuncs.com', 'bigmodel.cn', 'baidubce.com', 'volces.com', 'minimax.chat', 'replicate.com'];

const WORKER = walk('worker', /\.js$/);

t('every host the Worker names is known, and Anthropic is its only AI provider', () => {
  const seen = {};
  /* Comments included: a link to another provider's docs is how a fallback starts. */
  WORKER.forEach(f => (rd(f).match(/https?:\/\/[a-z0-9.*-]+/gi) || [])
    .forEach(u => { const h = u.replace(/^https?:\/\//i, '').toLowerCase(); (seen[h] = seen[h] || []).push(f) }));
  const unknown = Object.keys(seen).filter(h => !HOSTS[h]).map(h => h + ' (' + [...new Set(seen[h])].join(', ') + ')');
  is(unknown, [], 'hosts the Worker names that nobody has accounted for:');
  is(Object.keys(seen).filter(h => HOSTS[h].ai), ['api.anthropic.com'], 'the AI providers the Worker reaches:');
});

/* Ivan's one exception, 28 Dec: «давай підключимо або Azure, або Whisper». Speech, and nothing but speech. */
t('speech is the only thing that leaves for another model, and one file holds it', () => {
  const uses = re => WORKER.filter(f => re.test(rd(f).replace(/\/\*[\s\S]*?\*\//g, '')));
  is(uses(/\benv\.AI\b/), ['worker/voice.js'], 'the Workers AI binding is used in:');
  is(uses(/cognitive\.microsoft|cognitiveservices/), ['worker/voice.js'], 'Azure is named in:');
  const v = rd('worker/voice.js');
  is([...new Set(v.match(/@cf\/[a-z0-9./-]+/g))], ['@cf/openai/whisper-large-v3-turbo'], 'its models:');
  is([...new Set(v.match(/\/speechtotext\/[a-z:]+/g))], ['/speechtotext/transcriptions:transcribe'], 'its Azure routes:');
  const toml = rd('wrangler.toml');
  ok(!/^VOICE_PROVIDER|^AZURE_/m.test(toml), 'the settings that ship name another speech provider than Whisper');
});

t('AI_UP, the table of AI upstreams, holds Anthropic alone', () => {
  const src = rd('worker/index.js'), m = /const AI_UP = \{([\s\S]*?)\n\};/.exec(src);
  ok(m, 'AI_UP is gone from worker/index.js: this test no longer sees where AI requests go');
  const urls = m[1].match(/https?:\/\/[^'"\s]+/g) || [];
  is(urls, ['https://api.anthropic.com/v1/messages'], 'AI_UP upstreams:');
  is((m[1].match(/^\s*([a-z]+)\s*:/gm) || []).map(x => x.replace(/[\s:]/g, '')), ['claude'], 'AI_UP providers:');
});

t('no other model API host is written anywhere the app is built from', () => {
  const files = [...WORKER, ...walk('public', /\.(js|html|json|webmanifest)$/), 'wrangler.toml', 'schema.sql', 'public/sw.js']
    .filter((f, i, a) => a.indexOf(f) === i && fs.existsSync(path.join(ROOT, f)));
  ok(files.length > 50, 'only ' + files.length + ' files read (self-check)');
  const bad = [];
  files.forEach(f => {
    const s = rd(f).toLowerCase();
    /* A host, not a property chain: after a scheme, under a subdomain (api.openai.com), or followed by a
       path. "x.ai" alone is a property in code (rows.filter(x=>x.ai)); "https://x.ai" or "api.x.ai" is not. */
    OTHER_AI.forEach(h => {
      const d = h.replace(/\./g, '\\.'), end = '(?![a-z0-9-])';
      const re = new RegExp('(:\\/\\/([a-z0-9-]+\\.)*' + d + end + ')|([a-z0-9-]+\\.' + d + end + ')|((^|[^a-z0-9.-])' + d + '\\/)');
      if (re.test(s)) bad.push(f + ': ' + h);
    });
  });
  is(bad, [], 'a model API other than Anthropic:');
});

t('the deployed settings and every fixed plan name Claude only', () => {
  const toml = rd('wrangler.toml');
  const prov = (toml.match(/^AI_PROVIDERS\s*=\s*"([^"]*)"/gm) || []).map(l => /"([^"]*)"/.exec(l)[1]);
  ok(prov.length >= 2, 'AI_PROVIDERS is set in both environments (found ' + prov.length + ')');
  is([...new Set(prov)], ['claude'], 'AI_PROVIDERS:');
  /* Every model, key or endpoint setting is Claude's: AI_IMPORT_* names Anthropic's key and model, and a model is a claude- one. */
  const vars = (toml.match(/^[A-Z][A-Z0-9_]*\s*=/gm) || []).map(l => l.replace(/\s*=$/, ''));
  ok(vars.includes('AI_IMPORT_MODEL'), 'AI_IMPORT_MODEL is set (self-check)');
  is([...new Set(vars.filter(v => /_(MODEL|API_KEY|BASE_URL)$/.test(v) && !/^AI_IMPORT_/.test(v)))], [], 'a model setting for another provider:');
  const models = (toml.match(/^[A-Z0-9_]*_MODEL\s*=\s*"([^"]*)"/gm) || []).map(l => /"([^"]*)"/.exec(l)[1]);
  ok(models.length >= 2 && models.every(m => /^claude-/.test(m)), 'model settings: ' + models.join(', '));
  const imp = /export const IMP_PLAN = \{([\s\S]*?)\n\};/.exec(rd('worker/import-ai.js'));
  ok(imp, 'IMP_PLAN is gone from worker/import-ai.js');
  is([...new Set((imp[1].match(/up:\s*'([a-z]+)'/g) || []).map(x => /'([a-z]+)'/.exec(x)[1]))], ['claude'], 'IMP_PLAN providers:');
  const sup = [...rd('worker/supp-lookup.js').matchAll(/aiAskImage\(env, me, '[a-z]+', ('[a-z]+')/g)].map(x => x[1]);
  ok(sup.length && sup.every(x => /'claude'/.test(x)), 'supp-lookup plan: ' + sup.join(', '));
  /* a picture (a food's label, a supplement's) is read by Claude: the provider is named in each call on the server */
  const pics = [...(rd('worker/index.js') + rd('worker/supp-lookup.js')).matchAll(/aiAskImage\(env, me, '([a-z]+)', '([a-z]+)'/g)].map(m => [m[1], m[2]]);
  ok(pics.some(x => x[0] === 'label'), 'the food label reader is gone from the server (self-check)');
  is([...new Set(pics.map(x => x[1]))], ['claude'], 'who reads a picture:');
});

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
