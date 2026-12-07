/* The Worker's shared helpers (worker/lib/), and that nobody writes their own.

   D2 review, 7 Dec: four SHA-256-to-hex functions, two constant-time compares,
   two six-digit code makers and three JSON answer builders lived in separate
   worker files, already drifting (two answers had cache-control: no-store, the
   rest did not); and six "tables made on first use" guards were module-level
   booleans, so the first database an isolate touched marked every other one
   done — the second Cloudflare account's, or the next test's, never got its
   tables. lib/crypto.js, lib/http.js and lib/db.js are the one copy; this
   test holds the known answers of each and fails on a copy reappearing. */
const fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, '..', 'worker');
let pass = 0, fail = 0;
const T = [];
const t = (n, f) => T.push([n, f]);
function ok(c, m) { if (!c) throw new Error(m || 'not true') }
function is(a, b, m) { const x = JSON.stringify(a), y = JSON.stringify(b); if (x !== y) throw new Error((m || '') + ' got ' + x + ' want ' + y) }
const SRC = fs.readdirSync(DIR).filter(f => /\.js$/.test(f))
  .map(f => ({ f, s: fs.readFileSync(path.join(DIR, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '') }));

(async () => {
  const C = await import(path.join(DIR, 'lib', 'crypto.js'));
  const H = await import(path.join(DIR, 'lib', 'http.js'));
  const D = await import(path.join(DIR, 'lib', 'db.js'));

  /* FIPS 180-2, appendix B.1 and the empty message. */
  t('sha256Hex gives the published digests', async () => {
    is(await C.sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    is(await C.sha256Hex(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  });
  /* RFC 4648 §5: 0xfb 0xff is "+/8=" in base64, "-_8" in base64url without padding. */
  t('b64url and back', () => {
    is(C.b64url(new Uint8Array([0xfb, 0xff])), '-_8');
    is(C.b64urlDecode('-_8'), String.fromCharCode(0xfb, 0xff));
  });
  t('sameHex: equal only when equal, whatever the length', () => {
    ok(C.sameHex('a1b2', 'a1b2')); ok(!C.sameHex('a1b2', 'a1b3')); ok(!C.sameHex('a1b2', 'a1b2c3')); ok(!C.sameHex('a1', ''));
  });
  t('codes and random values have their shape', () => {
    for (let i = 0; i < 200; i++) ok(/^\d{6}$/.test(C.sixDigits()), 'not six digits');
    is(C.randomHex(16).length, 32); ok(C.randomHex(16) !== C.randomHex(16), 'not random');
    ok(/^[0-9a-f]{20}$/.test(C.uid()), 'uid');
  });
  t('every JSON answer says no-store; a refusal is a code', async () => {
    const r = H.fail('erase.wait', 429, { retry: 5 });
    is(r.status, 429); is(r.headers.get('cache-control'), 'no-store');
    is(await r.json(), { error: 'erase.wait', retry: 5 });
    is(H.json({ a: 1 }).headers.get('cache-control'), 'no-store');
  });
  t('once: one run per database, shared while running, retried after a failure', async () => {
    const a = { DB: {} }, b = { DB: {} };
    let runs = 0, broken = true;
    const make = async () => { runs++; await new Promise(r => setTimeout(r, 5)); };
    await Promise.all([D.once(a, 'k', make), D.once(a, 'k', make)]);
    is(runs, 1, 'two calls at once ran it twice:');
    await D.once(b, 'k', make);
    is(runs, 2, 'a second database did not get its own run (the old module-level flag bug):');
    await D.once(a, 'k', make); is(runs, 2);
    const flaky = async () => { if (broken) { broken = false; throw new Error('no') } runs += 10 };
    await D.once(a, 'f', flaky).catch(() => {});
    await D.once(a, 'f', flaky); is(runs, 12, 'a failed run was remembered as done:');
  });

  t('no worker file hashes, compares secrets, makes codes or builds JSON answers itself', () => {
    const bad = [];
    SRC.forEach(({ f, s }) => {
      if (/crypto\.subtle\.digest\(\s*['"]SHA-256/.test(s)) bad.push(f + ': its own SHA-256');
      if (/function\s+(sameHex|sixDigits|randomHex)\b|\b(sameHex|sixDigits|randomHex)\s*=\s*(\(|function)/.test(s)) bad.push(f + ': its own ' + RegExp.$1 + RegExp.$2);
      if (/\bJSON_H\s*=/.test(s)) bad.push(f + ': its own JSON_H');
    });
    is(bad, [], 'use worker/lib/:');
  });
  t('no table guard is a module-level flag', () => {
    const bad = SRC.filter(({ s }) => /^(?:let|var) \w+ = false;\s*\n(?:export )?async function \w+\(env\)/m.test(s) || /new WeakSet\(\)/.test(s)).map(x => x.f);
    is(bad, [], 'tables made on first use go through once() in worker/lib/db.js:');
  });

  for (const [n, f] of T) { try { await f(); console.log('PASS ' + n); pass++ } catch (e) { console.log('FAIL ' + n + ': ' + e.message); fail++ } }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
