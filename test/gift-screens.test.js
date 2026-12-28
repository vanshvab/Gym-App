/* Giving Pro and opening a gift, in the running app (ui/screen-gift.js), both languages.
   The server is answered as worker/gift.js answers (its contract is test/worker-gift.test.js); the prices on the screen
   are worked out by hand from Ivan's rule: 3 months 241 kr, 6 months 417 kr, 12 months 639 kr, 24 months 1288 kr.
     node test/gift-screens.test.js                                                                         */
const { boot } = require('./probe.js');
const { proAnswers, proSet } = require('./pro-seed.js');
let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++ } catch (e) { console.log('FAIL ' + n + ': ' + (e && e.message)); fail++ } }
function ok(c, m) { if (!c) throw new Error(m || 'not true') }
function is(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m ? m + ':' : '') + ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)) }
const SIGNIN = "CL().token='tok';CL().user={handle:'ivan',name:'Ivan'};CL().email='ivan@example.com';ST.profile.born=1995;";
const digits = s => String(s).replace(/[^\d]/g, '');

(async () => {
  for (const lang of ['en', 'uk']) {
    let P;
    try { P = await boot({ lang, seed: 'lifter', state: SIGNIN, page: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block', timezoneId: 'Europe/Oslo' } }) }
    catch (e) { console.log('FAIL boot ' + lang + ': ' + e.message); fail++; continue }
    const page = P.page, errs = [];
    page.on('pageerror', e => errs.push(e.message));
    await page.evaluate(s => {
      eval(s); const now = Date.now(); window.__sent = [];
      window.api = async function (p, o) {
        window.__sent.push([p, o && o.body ? (typeof o.body === 'string' ? JSON.parse(o.body) : o.body) : null]);
        if (p === 'gift/inbox') return { got: [{ id: 'g1', months: 3, occasion: 'xmas', words: 'Go go go', at: now, from: { handle: 'oksana', name: 'Oksana' } }], gave: [] };
        if (p === 'friends') return { friends: [{ handle: 'oksana', name: 'Oksana', status: 'accepted' }, { handle: 'asks', name: 'Asks', status: 'pending', incoming: true }] };
        if (p === 'gift/create') { const e = new Error('gift.soon'); e.code = 'gift.soon'; e.status = 503; e.data = { error: 'gift.soon', price: 24100 }; throw e }
        if (p === 'gift/open') return { ok: true, from: now, until: Date.UTC(2027, 2, 28, 12) };
        return {};
      };
      render();
    }, SIGNIN + proSet(proAnswers(Date.now()).free));
    const L = lang + ': ';
    const step = () => page.evaluate(() => { const g = document.querySelector('.gf'); return g && g.dataset.step });

    await t(L + 'the friends list offers only accepted friends, and a tap goes to the length', async () => {
      await page.evaluate("go('gift',{step:'start'})"); await page.waitForTimeout(150);
      is(await step(), 'start');
      await page.evaluate("giftNext('who')"); await page.waitForTimeout(200);
      is(await page.$$eval('.gf .k-row', rs => rs.length), 1, 'a pending request is offered as a friend');
      await page.click('.gf .k-row'); await page.waitForTimeout(150);
      is(await step(), 'len');
    });
    await t(L + 'each length shows the price worked out by hand, and the bar follows the choice', async () => {
      is((await page.$$eval('.gf-opt .p b', bs => bs.map(b => b.textContent))).map(digits), ['89', '241', '417', '639']);
      ok(digits(await page.textContent('.gf .k-bar .k-btn')).endsWith('241'), 'the bar does not show the 3 months chosen by default');
      await page.click('.gf-opt:nth-child(3)'); await page.waitForTimeout(120);
      ok(digits(await page.textContent('.gf .k-bar .k-btn')).endsWith('417'), 'six months chosen, the bar still says another price');
      await page.click('#seg-gift-more [data-v="24"]'); await page.waitForTimeout(120);
      ok(digits(await page.textContent('.gf .k-bar .k-btn')).endsWith('1288'), 'two years chosen, the bar does not say 1288');
      await page.click('.gf-opt:nth-child(2)'); await page.waitForTimeout(120);
    });
    await t(L + 'the occasion changes the greeting and keeps the words typed', async () => {
      await page.click('.gf .k-bar .k-btn'); await page.waitForTimeout(150);
      is(await step(), 'card');
      ok(await page.$('#gf_cardmsg.ph'), 'with nothing typed the card does not mark the grey example as an example');
      await page.fill('#gf_words', 'x'.repeat(200));
      is((await page.inputValue('#gf_words')).length, 140, 'the words are not held to 140 characters');
      is(await page.textContent('.k-fcount'), '140/140', 'the counter does not say how many characters are used');
      await page.fill('#gf_words', 'For the next PR');
      is(await page.textContent('#gf_cardmsg'), 'For the next PR', 'the card does not follow the typing');
      ok(!(await page.$('#gf_cardmsg.ph')), 'typed words still look like the example');
      const before = await page.textContent('.gf-card .oc');
      await page.click('#seg-gift-oc [data-v="xmas"]'); await page.waitForTimeout(150);
      ok(await page.textContent('.gf-card .oc') !== before, 'the greeting did not change with the occasion');
      is(await page.inputValue('#gf_words'), 'For the next PR', 'the words were lost on picking an occasion');
    });
    await t(L + 'Pay sends the whole order and, before sales open, says so instead of charging', async () => {
      await page.click('.gf .k-bar .k-btn'); await page.waitForTimeout(150);
      is(await step(), 'check');
      await page.click('.gf .k-bar .k-btn'); await page.waitForTimeout(300);
      const sent = (await page.evaluate('window.__sent')).filter(x => x[0] === 'gift/create');
      is(sent.length, 1);
      is([sent[0][1].to.handle, sent[0][1].months, sent[0][1].occasion, sent[0][1].words], ['oksana', 3, 'xmas', 'For the next PR']);
      ok(await page.$('.gf-soon'), 'nothing says gifts are not on sale yet');
    });
    await t(L + 'opening: the box opens on a tap, Accept gives Pro and the date it ends', async () => {
      await page.evaluate("GIFTS.inbox=null;GIFTS.at=0;giftLoad(true)"); await page.waitForTimeout(150);
      await page.evaluate("go('gift',{step:'open',id:'g1'})"); await page.waitForTimeout(200);
      ok(!(await page.$('.gf-open.open')), 'opened before the tap');
      ok(await page.$('.gf-hint .gf-ava'), 'the giver\'s face is not on the closed box');
      is(await page.textContent('.gf-words .gf-from b'), 'Oksana', 'the giver\'s name is not by the words');
      is(await page.textContent('.gf-words .msg'), 'Go go go', 'the giver\'s words are not shown');
      await page.click('.gf-tap', { force: true }); await page.waitForTimeout(3600);
      ok(await page.$('.gf-open.open'), 'the tap did not open the box');
      ok(await page.evaluate(() => getComputedStyle(document.querySelector('.gf-pass')).opacity === '1'), 'the Pro card is not out after the animation');
      await page.click('.gf-after .k-btn.primary'); await page.waitForTimeout(300);
      ok(await page.$('.gf-open.done'), 'not shown as accepted');
      ok(/2027/.test(await page.textContent('.gf-after')), 'the date Pro ends is not said');
      is((await page.evaluate('window.__sent')).filter(x => x[0] === 'gift/open').map(x => x[1].id), ['g1']);
    });
    await t(L + 'no script error on the way', () => is(errs, []));
    await P.close?.();
  }
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1) });
