/* The documents say what the code does.

   SECURITY.md promised for months that the session token travels in an
   HttpOnly cookie and never sits in localStorage. The code had always kept
   it in localStorage and sent it as a Bearer header. The same file described
   AI_USER_DAY / AI_USER_MONTH as the ceiling that stops a stolen session from
   running up a bill, after the code had stopped reading either; its CSP block
   said script-src 'self' while the Worker sent 'unsafe-inline'; it described
   body photos in R2, and there is no R2. ARCHITECTURE.md listed a third of the
   domain files and called the import's AI seam switched off.

   A document a reader leans on and that is wrong is worse than none. So the
   claims that can be read off the code are checked against it here, and the
   expected values come from the code and wrangler.toml — never typed into
   this file — so a change in either turns this red until the text follows.

   What is checked:
     1. every security header, word for word (worker/headers.js);
     2. every limit SECURITY.md names in a table or as `NAME` = value: the
        number in the text equals the constant in worker/ or the value in
        wrangler.toml — and every AI tuning variable the Worker reads has one;
     3. how the session travels (header or cookie, localStorage or not);
     4. every UPPER_SNAKE name the docs mention still exists in the code;
     5. ARCHITECTURE.md names every file of core/, domain/, data/, worker/,
        and every file it names exists;
     6. the layering rule ARCHITECTURE.md states holds for every file of
        core/ and domain/ (no file was exempt, but only some were tested). */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const ls = d => fs.readdirSync(path.join(ROOT, d));
const SEC = rd('SECURITY.md'), ARCH = rd('ARCHITECTURE.md'), SETUP = rd('SETUP.md');
const TOML = rd('wrangler.toml');
const WORKER = ls('worker').filter(f => /\.js$/.test(f)).map(f => ({ f, src: rd('worker/' + f) }));
const noComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');

let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++ } catch (e) { console.log('FAIL ' + n + ': ' + e.message); fail++ } }
function ok(c, m) { if (!c) throw new Error(m || 'not true') }
function is(a, b, m) { const x = JSON.stringify(a), y = JSON.stringify(b); if (x !== y) throw new Error((m || '') + ' got ' + x + ' want ' + y) }

/* ---------- values from the code ---------- */

/* `const A = 10 * 60 * 1000, B = 40;` at the top level of a worker file:
   numbers and products of numbers only, so nothing is evaluated. */
const CONST = {};
WORKER.forEach(({ src }) => {
  noComments(src).split('\n').forEach(l => {
    const m = l.match(/^(?:export\s+)?const\s+(.+?);\s*$/);
    if (!m) return;
    m[1].split(/,\s*(?=[A-Z][A-Z0-9_]*\s*=)/).forEach(part => {
      const d = part.match(/^([A-Z][A-Z0-9_]*)\s*=\s*([\d\s*.]+)$/);
      if (d) CONST[d[1]] = d[2].split('*').reduce((a, x) => a * parseFloat(x), 1);
    });
  });
});
/* The per-network buckets: `auth: { max: IP_MAX, win: IP_WINDOW },` */
const INDEX = WORKER.find(w => w.f === 'index.js').src;
const RATE = {};
(INDEX.match(/const RATE = \{([\s\S]*?)\n\};/) || [, ''])[1].split('\n').forEach(l => {
  const m = l.match(/^\s*(\w+):\s*\{\s*max:\s*([\w\s*]+?),\s*win:\s*([\w\s*]+?)\s*\}/);
  if (!m) return;
  const val = e => /^[A-Z_]+$/.test(e.trim()) ? CONST[e.trim()] : e.split('*').reduce((a, x) => a * parseFloat(x), 1);
  RATE['RATE.' + m[1]] = [val(m[2]), val(m[3])];
});
/* wrangler.toml [vars], the values both deployments run with. */
const VARS = {};
(TOML.match(/\n\[vars\]\n([\s\S]*?)\n\[/) || [, ''])[1].split('\n').forEach(l => {
  const m = l.trim().match(/^([A-Z_][A-Z0-9_]*)\s*=\s*"([^"]*)"/);
  if (m) VARS[m[1]] = m[2];
});
/* The tuning variables the AI layer reads, with a default: aiNum(env.X, d) / num(env.X, d). */
const AI_READ = [];
WORKER.forEach(({ src }) => (src.match(/\b(?:aiNum|num)\(env\.([A-Z_]+)/g) || [])
  .forEach(x => AI_READ.push(x.replace(/.*env\./, ''))));

/* What a name is worth: a list of numbers, durations in ms. */
function expected(name) {
  if (RATE[name]) return RATE[name];
  if (name in VARS) return isFinite(parseFloat(VARS[name])) ? [parseFloat(VARS[name])] : null;
  if (name in CONST) return [CONST[name]];
  return undefined;
}
/* The numbers a piece of text says, in order; "10 хв" is 600000. */
const UNIT = { 'с': 1e3, 'хв': 60e3, 'год': 3600e3, 'доба': 864e5, 'діб': 864e5, 'дні': 864e5, 'тиж': 6048e5, 'мб': 1048576 };
function said(text) {
  const out = [];
  String(text).replace(/(\d+(?:[.,]\d+)?)(?:\s*(с|хв|год|доба|діб|дні|тиж\S*|МБ)(?![а-яіїєґ]))?/gi, (_, n, u) => {
    const v = parseFloat(n.replace(',', '.'));
    const k = u ? (UNIT[u.toLowerCase()] || UNIT[u.toLowerCase().slice(0, 3)]) : 1;
    out.push(v * k);
  });
  return out;
}
/* Every claim in SECURITY.md that ties a name to a number:
   table rows  | `A` / `B` | 40 / 15 хв | …     (value = the second cell)
   inline      `NAME` = 20 с                                               */
function claims(doc) {
  const out = [];
  doc.split('\n').forEach(l => {
    const row = l.match(/^\|\s*((?:`[A-Za-z_.]+`(?:\s*\/\s*)?)+)\s*\|([^|]*)\|/);
    if (row) { out.push({ names: row[1].match(/`([^`]+)`/g).map(x => x.slice(1, -1)), text: row[2], line: l.trim() }); return; }
    (l.match(/`[A-Z][A-Z0-9_]*`\s*=\s*\d[^,;.)]*/g) || []).forEach(m => {
      out.push({ names: [m.match(/`([^`]+)`/)[1]], text: m.replace(/^`[^`]+`\s*=/, ''), line: m });
    });
  });
  return out.filter(c => c.names.every(n => /^[A-Z][A-Z0-9_]*$|^RATE\./.test(n)));
}

(async () => {
  /* ---------- 1. headers ---------- */
  const { SECURITY_HEADERS, CSP } = await import(path.join(ROOT, 'worker', 'headers.js'));
  await t('SECURITY.md shows every CSP directive the Worker sends', () => {
    const missing = CSP.split('; ').filter(d => SEC.indexOf('\n  ' + d + '\n') < 0);
    is(missing, [], 'directives the document does not show as sent:');
  });
  await t('and no directive the Worker does not send', () => {
    const block = (SEC.match(/Content-Security-Policy:\n((?:  .+\n)+)/) || [, ''])[1];
    ok(block, 'the CSP block is gone from SECURITY.md');
    const shown = block.split('\n').map(s => s.trim()).filter(Boolean);
    is(shown, CSP.split('; '), 'the document\'s CSP');
  });
  await t('and every other header with its exact value', () => {
    const name = k => k.replace(/(^|-)([a-z])/g, (_, a, b) => a + b.toUpperCase());
    const wrong = Object.entries(SECURITY_HEADERS).filter(([k]) => k !== 'content-security-policy')
      .filter(([k, v]) => SEC.toLowerCase().indexOf((k + ': ' + v).toLowerCase()) < 0).map(([k]) => name(k));
    is(wrong, [], 'headers missing or with another value:');
  });

  /* ---------- 2. limits ---------- */
  const C = claims(SEC);
  await t('the reader of the limits sees the claims (self-check)', () => {
    /* Without this, a format change in the document makes every check below vacuous. */
    ok(C.length >= 20, 'only ' + C.length + ' claims read from SECURITY.md');
    ok(Object.keys(RATE).length >= 4, 'RATE buckets read from the code: ' + Object.keys(RATE));
    ok(CONST.CODE_TTL === 600000 && CONST.IP_MAX > 0, 'constants read from worker/: CODE_TTL=' + CONST.CODE_TTL);
    ok(AI_READ.indexOf('AI_STRONG_DAY') >= 0 && AI_READ.indexOf('AI_BURST_MIN') >= 0, 'AI variables read: ' + AI_READ);
  });
  await t('every limit in SECURITY.md equals the code', () => {
    const bad = [];
    C.forEach(c => {
      const want = [].concat(...c.names.map(n => {
        const e = expected(n);
        if (e === undefined) bad.push(n + ': no such constant, bucket or variable in worker/ or wrangler.toml');
        return e || [];
      }));
      if (!want.length) return;
      const got = said(c.text).slice(0, want.length);
      if (JSON.stringify(got) !== JSON.stringify(want)) bad.push(c.line + '  →  the code says ' + JSON.stringify(want));
    });
    is(bad, [], 'SECURITY.md is out of date:');
  });
  await t('every AI tuning variable the Worker reads is in the table, with its deployed value', () => {
    const named = new Set([].concat(...C.map(c => c.names)));
    is(AI_READ.filter(v => !named.has(v)), [], 'read by the Worker, not described in SECURITY.md:');
    is(AI_READ.filter(v => !(v in VARS)), [], 'read by the Worker but not set in wrangler.toml, so the document cannot say what runs:');
  });

  /* ---------- 3. the session ---------- */
  await t('SECURITY.md says how the session travels, as the code does', () => {
    const cu = (INDEX.match(/async function currentUser[\s\S]*?\n}/) || [''])[0];
    ok(cu, 'currentUser() not found in worker/index.js');
    const header = /headers\.get\('authorization'\)/.test(cu), cookie = /headers\.get\('cookie'\)/.test(cu);
    ok(header || cookie, 'currentUser() reads neither a header nor a cookie: update this test with it');
    const sess = (SEC.match(/### Сесія\n([\s\S]*?)\n## /) || [, ''])[1];
    ok(sess, 'the "Сесія" section is gone from SECURITY.md');
    if (header) ok(/`Authorization: Bearer/.test(sess), 'the Worker reads Authorization: Bearer; the document does not say so');
    else ok(!/`Authorization: Bearer/.test(sess), 'the document says Authorization: Bearer; the Worker no longer reads it');
    /* Above the paragraph that names the open risk, HttpOnly can only be a claim about the session. */
    if (!cookie) ok(!/HttpOnly/i.test(sess.split('**Відкритий ризик')[0]),
      'the document claims an HttpOnly session cookie the Worker never reads');
    const api = rd('public/js/data/api.js');
    if (/CL\(\)\.token=r\.token/.test(api) && /localStorage\.setItem/.test(rd('public/js/core/store.js')))
      ok(/`localStorage`/.test(sess) && /`ST\.cloud\.token`/.test(sess), 'the phone keeps the token in ST (localStorage); the document must say where');
  });

  /* ---------- 4. names ---------- */
  await t('every UPPER_SNAKE name in SECURITY.md, ARCHITECTURE.md and SETUP.md exists in the code', () => {
    const corpus = WORKER.map(w => w.src).join('\n') + TOML + rd('schema.sql') +
      ['public/js/core', 'public/js/domain', 'public/js/data', 'public/js/data/strings', 'public/js/ui']
        .map(d => ls(d).filter(f => /\.js$/.test(f)).map(f => rd(d + '/' + f)).join('\n')).join('\n') + rd('public/sw.js');
    const gone = {};
    [['SECURITY.md', SEC], ['ARCHITECTURE.md', ARCH], ['SETUP.md', SETUP]].forEach(([doc, text]) =>
      (text.match(/\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/g) || []).forEach(n => {
        /* SETUP.md's placeholders for the person to fill in are not names. */
        if (/_HERE$/.test(n)) return;
        if (!new RegExp('\\b' + n + '\\b').test(corpus)) (gone[doc] = gone[doc] || new Set()).add(n);
      }));
    is(Object.fromEntries(Object.entries(gone).map(([k, v]) => [k, [...v]])), {}, 'named in a document, found nowhere in the code:');
  });

  /* ---------- 5. ARCHITECTURE.md and the files ---------- */
  await t('ARCHITECTURE.md names every file of core/, domain/, data/, worker/ and worker/lib/', () => {
    const missing = [];
    [['public/js/core', 'core/'], ['public/js/domain', 'domain/'], ['public/js/data', 'data/'], ['worker', 'worker/'], ['worker/lib', 'worker/lib/']].forEach(([d, pre]) =>
      ls(d).filter(f => /\.js$/.test(f)).forEach(f => { if (ARCH.indexOf('`' + pre + f + '`') < 0) missing.push(pre + f) }));
    ok(ARCH.indexOf('`data/strings/*.js`') >= 0, 'the strings folder is not described');
    is(missing, [], 'files the architecture does not mention:');
  });
  await t('and every file it names exists', () => {
    const base = { core: 'public/js/core', domain: 'public/js/domain', data: 'public/js/data', ui: 'public/js/ui', worker: 'worker' };
    const absent = (ARCH.match(/`(?:js\/)?(core|domain|data|ui|worker)\/[\w.*\/-]+\.js`/g) || []).map(x => x.slice(1, -1).replace(/^js\//, ''))
      .filter(p => {
        const [top, ...rest] = p.split('/'), dir = path.join(ROOT, base[top], ...rest.slice(0, -1)), file = rest[rest.length - 1];
        if (!fs.existsSync(dir)) return true;
        const re = new RegExp('^' + file.replace(/[.]/g, '\\.').replace(/\*/g, '.*') + '$');
        return !fs.readdirSync(dir).some(f => re.test(f));
      });
    is(absent, [], 'named in ARCHITECTURE.md, not in the repo:');
  });

  /* ---------- 6. the layering rule, for every file ---------- */
  await t('no file of core/ or domain/ touches the screen', () => {
    const bad = [];
    ['public/js/core', 'public/js/domain'].forEach(d => ls(d).filter(f => /\.js$/.test(f)).forEach(f => {
      const src = noComments(rd(d + '/' + f));
      const m = src.match(/document\.|\$\(|render\(\)|sheet\(|toast\(|window\./);
      if (m) bad.push(d.replace('public/js/', '') + '/' + f + ' (' + m[0] + ')');
    }));
    is(bad, [], 'ARCHITECTURE.md: core/ and domain/ never touch the DOM:');
  });

  /* data/ is on its way to the same rule (audit D1): its screens move to ui/.
     ARCHITECTURE.md's "Відкрите (аудит D1)" paragraph is the list of data/ files
     that still draw. A file that starts drawing without being named there fails,
     and so does one named there that no longer draws — the list only shrinks,
     and it always says the truth. */
  await t('every file of data/ that still touches the screen is named as open in ARCHITECTURE.md, and only those', () => {
    const para = (ARCH.match(/\*\*Відкрите \(аудит D1\):\*\*([\s\S]*?)\n\n/) || [, ''])[1];
    ok(para, 'the "Відкрите (аудит D1)" paragraph is gone from ARCHITECTURE.md');
    const named = (para.split(/Ціль:|\(/)[0].match(/`[\w-]+\.js`/g) || []).map(x => x.slice(1, -1)).sort();
    const drawing = ls('public/js/data').filter(f => /\.js$/.test(f))
      .filter(f => /document\.|\$\(|render\(\)|sheet\(|toast\(|window\./.test(noComments(rd('public/js/data/' + f)))).sort();
    is(named, drawing, 'ARCHITECTURE.md (Відкрите, аудит D1) vs the data/ files that touch the screen:');
  });

  /* ---------- 7. the public legal pages ---------- */
  /* public/privacy.html and public/terms.html tell people what happens to their
     data. Every promise below is read back off the code it describes. */
  /* One language on a page since 24 Dec: English, Ukrainian (uk/) and Norwegian (no/). */
  const LEGAL = { en: '', uk: 'uk/', nb: 'no/' }, PAGE = {};
  ['privacy', 'terms'].forEach(p => Object.keys(LEGAL).forEach(l => PAGE[p + '.' + l] = rd('public/' + LEGAL[l] + p + '.html')));
  const text = h => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
  const SECT = {};
  Object.keys(PAGE).forEach(k => {
    const m = PAGE[k].match(new RegExp('<html lang="' + k.split('.')[1] + '">[\\s\\S]*<main[^>]*>([\\s\\S]*?)</main>'));
    SECT[k] = m ? text(m[1]) : '';
  });

  await t('both legal pages are there in English, Ukrainian and Norwegian, and link to each other', () => {
    is(Object.keys(SECT).filter(k => SECT[k].length < 500), [], 'missing or empty pages:');
    Object.keys(LEGAL).forEach(l => ok(/href="terms\.html"/.test(PAGE['privacy.' + l]) && /href="privacy\.html"/.test(PAGE['terms.' + l]), l + ': the pages do not link to each other'));
  });
  await t('the "draft, not reviewed by a lawyer" marker lives only in the repository', () => {
    const leak = Object.keys(PAGE).filter(p => /draft|чернетк|lawyer|юрист|не перевірено|utkast|jurist|advokat/i.test(PAGE[p]));
    is(leak, [], 'the public page carries the draft marker:');
    ok(/NOT REVIEWED BY A LAWYER/.test(rd('docs/legal-questions.md')), 'docs/legal-questions.md lost its status line');
  });
  await t('every page gives the contact address', () => {
    is(Object.keys(SECT).filter(k => SECT[k].indexOf('hello@overhuman.app') < 0), [], 'no contact in:');
  });

  /* Every outside service the code talks to, by host. The Worker's own fetches
     and the hosts the page itself may reach (CSP connect-src / img-src / frame-src).
     A host not in this table is a new third party: name it on the privacy
     page (both languages) and add it here. */
  const PROVIDER = {
    'api.anthropic.com': 'Anthropic', 'api.resend.com': 'Resend',
    'accounts.google.com': 'Google', 'appleid.apple.com': 'Apple', 'oauth2.googleapis.com': 'Google', 'api.nal.usda.gov': 'USDA',
    /* worker/gym-find.js: a gym search on the map, words only */
    'nominatim.openstreetmap.org': 'OpenStreetMap',
    /* worker/weather.js: the forecast, a place rounded to 0.01 of a degree only */
    'api.met.no': 'MET Norway',
    'api.hevyapp.com': 'Hevy', 'hevy.com': 'Hevy', 'api.cloudflare.com': 'Cloudflare',
    '*.openfoodfacts.org': 'Open Food Facts', 'images.openfoodfacts.org': 'Open Food Facts', 'cdn.jsdelivr.net': 'jsDelivr',
    /* the technique video, only after a tap on an exercise card (ui/exercise-video.js) */
    'www.youtube-nocookie.com': 'YouTube', 'i.ytimg.com': 'YouTube',
    /* payments for Pro (worker/billing.js) */
    'api.stripe.com': 'Stripe',
    'connect.garmin.com': 'Garmin', 'diauth.garmin.com': 'Garmin', 'apis.garmin.com': 'Garmin', 'personal.connectapi.garmin.com': 'Garmin',
    /* worker/links.js: only for a person who connected one */
    'api.wahooligan.com': 'Wahoo', 'flow.polar.com': 'Polar', 'polarremote.com': 'Polar', 'www.polaraccesslink.com': 'Polar', 'api.hammerhead.io': 'Hammerhead',
  };
  const NOT_THIRD = {
    'overhuman.app': 'ourselves',
    'fdc.cache': 'a cache key for USDA answers, never fetched (worker/index.js)',
    'weather.cache': 'a cache key for the forecasts, never fetched (worker/weather.js)',
    'gymfind.cache': 'a cache key for the map answers, never fetched (worker/gym-find.js)',
    'localhost': 'the origin of the Android app itself, let in to read our answers (worker/native.js)',
    'rest': 'the RestTimer Durable Object stub URL (worker/push.js)',
  };
  await t('the privacy page names every outside service the code sends data to, in every language', () => {
    const hosts = new Set();
    WORKER.forEach(({ src }) => (noComments(src).match(/https?:\/\/[a-z0-9.*-]+/g) || []).forEach(u => hosts.add(u.replace(/^https?:\/\//, ""))));
    CSP.split('; ').filter(d => /^(connect|img|frame)-src /.test(d)).forEach(d =>
      d.split(' ').filter(x => /^https:\/\//.test(x)).forEach(u => hosts.add(u.slice(8).split('/')[0])));
    const unknown = [...hosts].filter(h => !PROVIDER[h] && !NOT_THIRD[h]);
    is(unknown, [], 'hosts the code reaches that nobody has accounted for:');
    const missing = [];
    /* Stripe: with no launch date nothing can be ordered, so nobody's data goes there and the page does not name it
       (Ivan, 24 Dec); with a date its line must be back (docs/team/specs/pro-hidden.md has it word for word). */
    const dates = [...rd('wrangler.toml').matchAll(/^PRO_LAUNCH = "([^"]*)"/gm)].map(m => m[1]);
    ok(dates.length === 2, 'PRO_LAUNCH is not in both blocks of wrangler.toml');
    const sold = dates.some(Boolean);
    if (!sold) is(Object.keys(SECT).filter(k => /Stripe|\bPro\b/.test(SECT[k])), [], 'a page names Pro or Stripe while Pro is hidden:');
    [...hosts].filter(h => PROVIDER[h] && (sold || PROVIDER[h] !== 'Stripe')).forEach(h => Object.keys(LEGAL).forEach(l => {
      if (SECT['privacy.' + l].indexOf(PROVIDER[h]) < 0) missing.push(PROVIDER[h] + ' (' + l + ')');
    }));
    is([...new Set(missing)], [], 'not named on the privacy page:');
    ok(hosts.has('api.anthropic.com'), 'the host reader no longer sees the AI provider (self-check)');
  });

  await t('the numbers the legal pages state equal the code', () => {
    const born = (WORKER.find(w => w.f === 'body-ai.js').src.match(/age < (\d+)\) return \{ error: 'bodyai\.minor'/) || [])[1];
    ok(born, 'the body-fat route no longer refuses minors: the pages\' 18+ promise has nothing under it');
    const days = CONST.SESSION_TTL / 864e5, mins = CONST.CODE_TTL / 60e3;
    const K = (WORKER.find(w => w.f === 'research.js').src.match(/RESEARCH_K\s*=\s*(\d+)/) || [])[1];
    /* Since 28 Dec one age (Ivan): the app is for AGE_ADULT and over. The phone and the server's one check hold the same
       number, and so does the body-fat route (`born`). */
    const min = (rd('public/js/domain/age-policy.js').match(/const AGE_ADULT\s*=\s*(\d+)/) || [])[1];
    ok(min, 'domain/age-policy.js no longer sets AGE_ADULT: the pages\' minimum age has nothing under it');
    is([(WORKER.find(w => w.f === 'age.js').src.match(/adult:\s*(\d+)/) || [])[1], born], [min, min], 'the server and the phone disagree about the age');
    const want = {
      'privacy.en': [days + ' days', mins + ' minutes', 'at least ' + K + ' people', min + ' or over', born + ' and over'],
      'privacy.uk': [days + ' днів', mins + ' хвилин', 'щонайменше ' + K + ' людей', 'від ' + min + ' років', 'з ' + born + ' років'],
      'terms.en': [min + ' or over'],
      'terms.uk': ['з ' + min + ' років'],
      'privacy.nb': [days + ' dager', mins + ' minutter', 'minst ' + K + ' personer', 'fylt ' + min + ' år', 'over ' + born + ' år'],
      'terms.nb': ['fylt ' + min + ' år'],
    };
    const bad = [];
    Object.keys(want).forEach(k => want[k].forEach(s => { if (SECT[k].indexOf(s) < 0) bad.push(k + ': "' + s + '"') }));
    [['', 'aged ' + min + ' and over'], ['uk/', 'від ' + min + ' років'], ['no/', 'fylt ' + min + ' år']].forEach(([d, w]) => { if (rd('public/' + d + 'about.html').indexOf(w) < 0) bad.push(d + 'about: "' + w + '"') });
    is(bad, [], 'the code says, the page does not:');
  });

  await t('the privacy page describes account deletion the way the code offers it', () => {
    const inApp = WORKER.some(w => /DELETE FROM users\b/.test(w.src));
    Object.keys(LEGAL).forEach(l => {
      const s = PAGE['privacy.' + l];
      if (inApp) {
        ok(!/subject=Delete%20my%20account/.test(s), l + ': the Worker deletes accounts now; the page still sends people to email');
        /* Since 21 Dec the one Delete account is on the Profile screen Settings opens with (Ivan: «лише в
           кабінеті в профайлі»): the page names that path, and that screen (viewSetId) holds the button. */
        ok(s.indexOf(l === 'uk' ? 'Налаштування → Профіль → Видалити акаунт' : 'Settings → Profile → Delete account') >= 0, l + ': the page does not say where in the app to delete');
        const setId = (rd('public/js/ui/screen-profile.js').match(/function viewSetId\([\s\S]*?\n\}/) || [''])[0];
        ok(/onclick="eraseAsk\(\)"|'eraseAsk\(\)'/.test(setId), 'the page points to Settings → Profile → Delete account, and the Profile screen has no such button');
      }
      else ok(/mailto:hello@overhuman\.app\?subject=Delete%20my%20account/.test(s), l + ': there is no in-app deletion; the page must say how to ask for it');
    });
  });

  /* The body-fat brief grew numbers on 7 Dec (f69c342): weight, its weekly change,
     waist, neck, abdomen. Each one the route reads has to be on the page. */
  await t('the privacy page lists everything the body-fat route sends to the model', () => {
    const src = WORKER.find(w => w.f === 'body-ai.js').src;
    const ctx = (src.match(/const ctx = \{([\s\S]*?)\};/) || [, ''])[1];
    const keys = (ctx.match(/\b(\w+):\s*num\(/g) || []).map(k => k.replace(/:.*/, ''));
    ok(keys.length >= 5, 'the context reader no longer sees body-ai.js\'s ctx (self-check): ' + keys);
    const SAY = {
      kg: ['weight', 'вага', 'vekten'], kgWeek: ['changed over the week', 'зміна за тиждень', 'endret seg i løpet av uken'],
      waist: ['waist', 'талії', 'midje'], neck: ['neck', 'шиї', 'hals'], abdomen: ['abdomen', 'живота', 'mage'], hips: ['hip', 'стегон', 'hofter'],
    };
    const bad = [];
    keys.forEach(k => {
      if (!SAY[k]) { bad.push(k + ': sent to the model, not described (add it to the page and to SAY)'); return; }
      if (SECT['privacy.en'].indexOf(SAY[k][0]) < 0) bad.push(k + ' (en)');
      if (SECT['privacy.uk'].indexOf(SAY[k][1]) < 0) bad.push(k + ' (uk)');
      if (SECT['privacy.nb'].indexOf(SAY[k][2]) < 0) bad.push(k + ' (nb)');
    });
    const models = [/model:\s*'([^']+)'/, /escalate:\s*'([^']+)'/].map(r => (src.match(r) || [])[1]);
    models.forEach(m => {
      const fam = /opus/.test(m) ? 'Claude Opus' : /sonnet/.test(m) ? 'Claude Sonnet' : /haiku/.test(m) ? 'Claude Haiku' : m;
      /* In the body-fat row itself: Haiku is named elsewhere on the page. */
      [['en', /<tr><td>Body-fat[\s\S]*?<\/tr>/], ['uk', /<tr><td>Оцінка жиру[\s\S]*?<\/tr>/], ['nb', /<tr><td>Anslag av fettprosent[\s\S]*?<\/tr>/]].forEach(([l, re]) => {
        const row = (PAGE['privacy.' + l].match(re) || [''])[0];
        if (row.indexOf(fam) < 0) bad.push('model ' + m + ' (' + l + ' body-fat row)');
      });
    });
    is(bad, [], 'the body-fat route sends what the page does not say:');
  });

  await t('the privacy page gives a legal basis for each use, in every language', () => {
    ['6(1)(b)', '6(1)(f)', '9(2)(a)'].forEach(b => ['en', 'uk'].forEach(l =>
      ok(SECT['privacy.' + l].indexOf(b) >= 0, l + ': no ' + b)));
    ['art. 6 nr. 1 bokstav b', 'art. 6 nr. 1 bokstav f', 'art. 9 nr. 2 bokstav a'].forEach(b => ok(SECT['privacy.nb'].indexOf(b) >= 0, 'nb: no ' + b));
  });

  await t('body-fat photos: the page promises they are not stored, and the code stores nothing of them', () => {
    const src = noComments(WORKER.find(w => w.f === 'body-ai.js').src);
    ok(!/INSERT INTO (?!ai_calls)/.test(src) && !/ai_cache/.test(src), 'worker/body-ai.js writes something other than the cost ledger');
    ok(/not stored, cached or logged/.test(SECT['privacy.en']) && /не зберігаються, не кешуються/.test(SECT['privacy.uk']) && /lagres, mellomlagres eller loggføres ikke/.test(SECT['privacy.nb']), 'the promise is gone from the page');
  });

  console.log('');
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
