/* The App Store app offered Google with no equal private way in (audit of 23 Dec, point 3; Ivan: «виправляй все»;
   App Review Guideline 4.8). The running app (test/probe.js) in the App Store app's shell, through the real Worker
   (test/worker-harness.js) with Apple stood in (test/apple-stand.js).

   What is expected: in the App Store app Google never stands without Apple's button; Apple's button only when the
   server, the shell's sheet and Apple's logo file are all there; the Google Play app is as it was and asks nothing new; the
   website shows Apple's button once the server has its Services ID and Apple's files are there, and is as it was until then;
   the button opens the account.

     node test/signin-apple.test.js                                                                            */
const { boot } = require('./probe.js');
const H = require('./worker-harness.js');
const { apple, SECRETS, WEB_SECRETS, WEB } = require('./apple-stand.js');
let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++; } catch (e) { console.log('FAIL ' + n + ': ' + (e && e.message)); fail++; } }
function ok(c, m) { if (!c) throw new Error(m || 'not true'); }
function is(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)); }
const SE = { viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true };
const GOOGLE = { GOOGLE_CLIENT_ID: 'x', GOOGLE_CLIENT_SECRET: 'y' };
const box = c => 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="34" height="54"><rect x="8" y="18" width="18" height="18" fill="none" stroke="' + c + '"/></svg>');   // stands where Apple's file goes

/* o.shell: 'ios' | 'android' | ''; o.sheet, o.logo: what the shell brings; o.env: the server's secrets. */
async function open(o) {
  const A = apple(), W = await H.boot({ net: A.net, env: Object.assign({ RESEND_API_KEY: 're', MAIL_FROM: 'x@y.no' }, o.env) }), asked = [];
  const P = await boot({ lang: o.lang || 'en', seed: 'none', session: false, page: SE, wire: async pg => {
    await pg.route('**/api/**', async r => { const q = r.request(), u = new URL(q.url()), init = { method: q.method(), headers: q.headers() }, b = q.postData(); asked.push(u.pathname);
      if (b != null && init.method !== 'GET') init.body = b;
      const s = await W.fetchRaw(new Request('https://overhuman.app' + u.pathname + u.search, init)), h = {}; s.headers.forEach((v, k) => { h[k] = v; });
      await r.fulfill({ status: s.status, headers: h, body: Buffer.from(await s.arrayBuffer()) }); });
    await pg.route('**/img/apple/*.svg', r => o.files ? r.fulfill({ status: 200, contentType: 'image/svg+xml', body: decodeURIComponent(box(/black/.test(r.request().url()) ? 'black' : 'white').split(',')[1]) }) : r.fulfill({ status: 404, body: '' }));
    /* Apple's sheet: it signs a token for the nonce it was given. */
    await pg.exposeFunction('__sheet', nonce => { A.codes.c1 = 'sub-1'; return { identityToken: A.jwt(A.id('sub-1', nonce, { email: 'ep9ks2tnph@privaterelay.appleid.com' })), authorizationCode: 'c1', givenName: 'Marta', familyName: 'Vik' }; });
    await pg.addInitScript(o => { if (!o.shell) return; window.Capacitor = { getPlatform: () => o.shell };
      window.OverhumanShell = { appleSignIn: o.sheet ? async x => { if (window.__cancel) throw { code: 'canceled' }; if (window.__break) throw new Error('native'); return window.__sheet(x.nonce); } : null, appleLogo: o.logo || null }; },
    { shell: o.shell, sheet: o.sheet !== false, logo: o.logo === false ? null : { black: box('black'), white: box('white') } });
  } });
  if (!P) { console.log('SKIP: playwright is not installed here'); process.exit(1); }
  await P.page.waitForTimeout(400);
  P.ways = () => P.page.evaluate(() => [!!document.querySelector('.signin #au_go'), !!document.querySelector('#au_apple'), !!document.querySelector('.signin [onclick="authGoogle()"]')]);
  return Object.assign(P, { asked, W, A });
}
(async () => {
  const ALL = Object.assign({}, SECRETS, GOOGLE);
  for (const [n, o, want] of [
    ['App Store app, Apple not set up on the server', { shell: 'ios', env: GOOGLE }, [true, false, false]],
    ['App Store app, the shell cannot show Apple’s sheet', { shell: 'ios', env: ALL, sheet: false }, [true, false, false]],
    ['App Store app without Apple’s logo file', { shell: 'ios', env: ALL, logo: false }, [true, false, false]],
    ['App Store app with everything', { shell: 'ios', env: ALL }, [true, true, true]],
    ['App Store app, Apple without Google', { shell: 'ios', env: SECRETS }, [true, true, false]],
    ['Google Play app', { shell: 'android', env: ALL }, [true, false, true]],
    ['the website, not set up', { shell: '', env: ALL, files: true }, [true, false, true]],
    ['the website, set up, Apple’s logo files missing', { shell: '', env: { ...WEB_SECRETS, ...GOOGLE } }, [true, false, true]],
    ['the website, set up', { shell: '', env: { ...WEB_SECRETS, ...GOOGLE }, files: true }, [true, true, true]],
    ['Google Play app, the website set up', { shell: 'android', env: { ...WEB_SECRETS, ...GOOGLE }, files: true }, [true, false, true]],
  ]) await t(n + ': [email, Apple, Google] = ' + want, async () => {
    const P = await open(o); is(await P.ways(), want); is(P.asked.includes('/api/auth/options'), o.shell !== 'android', 'asked the server');
    is(await P.page.evaluate(() => /onclick="authGoogle/.test(googleBtn())), want[2], 'the first run’s own form'); is(P.errors, []); await P.close(); });

  for (const [lang, shell] of [['en', 'ios'], ['uk', 'ios'], ['en', ''], ['uk', '']]) {
    const P = await open({ shell, env: shell ? ALL : { ...WEB_SECRETS, ...GOOGLE }, lang, files: true }), p = P.page, at = lang + (shell ? '' : ' website');
    await t(at + ': Apple’s button keeps Apple’s rules on an iPhone SE, dark and light, and the page still fits', async () => {
      for (const dark of [true, false]) {
        const r = await p.evaluate(d => { ST.settings.theme = d ? 'dark' : 'light'; render(); const b = document.querySelector('#au_apple'), g = document.querySelector('.signin [onclick="authGoogle()"]'), s = getComputedStyle(b), B = b.getBoundingClientRect(), G = g.getBoundingClientRect(),
          im = [...b.querySelectorAll('img')].filter(x => getComputedStyle(x).display !== 'none'), sc = document.querySelector('.signin'), tx = b.querySelector('span').getBoundingClientRect();
          return { say: b.textContent, bg: s.backgroundColor, fg: s.color, asBig: B.height === G.height && B.width === G.width, above: B.bottom <= G.top, ratio: Math.round(parseFloat(s.fontSize) / B.height * 100), logo: im.length + ':' + (im[0].getBoundingClientRect().height === B.height), ink: /%22black%22|logo-black/.test(im[0].src) ? 'black' : 'white', right: (B.right - tx.right) / B.width >= .08, fits: sc.scrollHeight <= sc.clientHeight + 1, seen: G.bottom <= innerHeight }; }, dark);
        is(r, { say: lang === 'en' ? 'Sign in with Apple' : 'Увійти з Apple', bg: dark ? 'rgb(255, 255, 255)' : 'rgb(0, 0, 0)', fg: dark ? 'rgb(0, 0, 0)' : 'rgb(255, 255, 255)', asBig: true, above: true, ratio: 43, logo: '1:true', ink: dark ? 'black' : 'white', right: true, fits: true, seen: true }, dark ? 'dark' : 'light'); }
    });
    await t(at + ': Google’s button had no logo; it is Google’s own Neutral button, and the step forward is violet', async () => {
      for (const dark of [true, false]) {
        const r = await p.evaluate(async d => { ST.settings.theme = d ? 'dark' : 'light'; render(); const g = document.querySelector('.signin [onclick="authGoogle()"]'), i = g.querySelector('img'), s = getComputedStyle(g), v = getComputedStyle(document.querySelector('#au_go')); await i.decode();
          return { say: g.textContent, bg: s.backgroundColor, fg: s.color, line: s.borderTopWidth + s.boxShadow, font: s.fontFamily.split(',')[0].replace(/["']/g, ''), logo: i.naturalWidth + 'x' + i.naturalHeight, square: i.getBoundingClientRect().width === i.getBoundingClientRect().height && i.getBoundingClientRect().height === g.getBoundingClientRect().height, go: v.backgroundColor }; }, dark);
        is(r, { say: lang === 'en' ? 'Sign in with Google' : 'Увійти через Google', bg: 'rgb(242, 242, 242)', fg: 'rgb(31, 31, 31)', line: '0pxnone', font: 'Google Sans', logo: '160x160', square: true, go: dark ? 'rgb(169, 139, 255)' : 'rgb(106, 69, 217)' }, dark ? 'dark' : 'light'); }
    });
    if (!shell) { await P.close(); continue; }
    await t(lang + ': the sheet closed by the person says nothing; a failure is said, and nobody is signed in', async () => {
      await p.evaluate(() => { window.__cancel = 1; }); await p.click('#au_apple'); await p.waitForTimeout(300); is(await p.textContent('#au_msg'), '');
      await p.evaluate(() => { window.__cancel = 0; window.__break = 1; }); await p.click('#au_apple'); await p.waitForFunction(() => document.querySelector('#au_msg').textContent.length > 5); ok(!(await p.evaluate(() => signedIn())));
      await p.evaluate(() => { window.__break = 0; }); });
    await t(lang + ': tapped, it opens the account', async () => {
      await p.click('#au_apple'); await p.waitForFunction(() => signedIn(), null, { timeout: 8000 }); is(await p.evaluate(() => CL().user.name), 'Marta Vik'); ok(!(await p.$('.signin'))); is(P.errors, []); });
    await P.close();
  }
  /* A real browser between two real sites: what a cookie rides on is its decision, not ours. "localhost" is OVERHUMAN,
     "127.0.0.1" is Apple's page (another site), which posts its form by itself. */
  await t('the website in a real browser: Apple’s form comes back from another site and the person is let in; a stranger’s form is not', async () => {
    const P = await open({ shell: '', env: {} });      // first: the harness answers the network for the Worker booted last
    const http = require('http'), A = apple(), W = await H.boot({ net: A.net, env: WEB_SECRETS }), body = q => new Promise(k => { let s = ''; q.on('data', x => { s += x; }); q.on('end', () => k(s)); });
    let to = '', evil = '';
    const theirs = http.createServer((q, s) => { const f = new URLSearchParams(q.url === '/evil' ? evil : A.page(to, 'sub-9', { email: 'real@example.no' }));
      s.setHeader('content-type', 'text/html'); s.end('<form method="post" action="http://localhost:' + ours.address().port + '/api/auth/apple/callback">' + [...f].map(([k, v]) => '<input name="' + k + '" value="' + v + '">').join('') + '</form><script>document.forms[0].submit()</script>'); });
    const ours = http.createServer(async (q, s) => { if (!q.url.startsWith('/api/')) return s.end('home'); const b = await body(q);
      const r = await W.fetchRaw(new Request('https://overhuman.app' + q.url, { method: q.method, headers: q.headers, body: q.method === 'POST' ? b : undefined })); let l = r.headers.get('location') || '';
      if (/start$/.test(q.url)) { to = l; l = 'http://127.0.0.1:' + theirs.address().port + '/'; } else l = l.replace('https://overhuman.app', 'http://localhost:' + ours.address().port);
      const c = r.headers.get('set-cookie'); if (c) s.setHeader('set-cookie', c); s.writeHead(r.status, l ? { location: l } : {}); s.end(await r.text()); });
    await new Promise(k => ours.listen(0, k)); await new Promise(k => theirs.listen(0, '127.0.0.1', k));
    const c = await P.page.context().browser().newContext(), p = await c.newPage(), O = 'http://localhost:' + ours.address().port;
    try {
      const other = await W.fetchRaw(new Request('https://overhuman.app/api/auth/apple/start')); evil = A.page(other.headers.get('location'), 'evil', { email: 'evil@example.no' });
      await p.goto('http://127.0.0.1:' + theirs.address().port + '/evil'); await p.waitForURL(O + '/?signin_error=apple.token');
      await p.goto(O + '/api/auth/apple/start'); await p.waitForURL(O + '/?signin*'); const code = new URL(p.url()).searchParams.get('signin'); ok(code, p.url());
      is((await W.call('POST', 'auth/exchange', { code })).status, 200); is(W.DB.db.prepare('SELECT email FROM users').all().map(x => x.email), ['real@example.no']);
    } finally { await c.close(); await P.close(); ours.close(); theirs.close(); }
  });
  await t('back from Apple with a refusal: the reason in the person’s words, not a code', async () => {
    const P = await open({ shell: '', env: {}, lang: 'uk' }); await P.page.evaluate(() => { history.replaceState(null, '', '/?signin_error=apple.mail'); return authLanding(); });
    ok((await P.page.textContent('body')).includes('Від Apple не надійшло підтвердженої пошти')); is(await P.page.evaluate(() => location.search), ''); await P.close(); });
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
