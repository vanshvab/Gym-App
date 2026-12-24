/* OVERHUMAN — a planned workout into the calendar at Intervals.icu, in the running app (ui/workout-send.js, data/links.js)
   The server's answers are stood in; the Worker side is test/worker-links.test.js.

     node test/intervals-send.test.js
*/
const { boot } = require('./probe.js');
let pass = 0, fail = 0;
async function t(n, f) { try { await f(); pass++; console.log('PASS ' + n); } catch (e) { fail++; console.log('FAIL ' + n + ': ' + e.message); } }
function is(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' expected ' + JSON.stringify(b) + ', got ' + JSON.stringify(a)); }
function ok(c, m) { if (!c) throw new Error(m || 'not true'); }
const SIGNIN = "CL().token='tok';CL().user={handle:'anna',name:'Anna'};";

async function run(lang) {
  const P = await boot({ lang, seed: 'lifter', state: SIGNIN, page: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' } });
  const pg = P.page, ev = (f, a) => pg.evaluate(f, a), en = lang === 'en'; let on = true, sent = {}, posts = [], deny = null;
  await pg.route('**/api/links/**', r => {
    const u = r.request().url(), J = (o, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(o) });
    if (/status$/.test(u)) return J({ links: [{ id: 'intervals', name: 'Intervals.icu', ready: true, on, lost: false, since: 1, waiting: 0, sends: true, sent }] });
    if (/intervals\/plan$/.test(u)) { const b = r.request().postDataJSON(); posts.push(b); if (deny) return J({ error: deny[0] }, deny[1]); (b.put || []).forEach(x => { sent[x.id] = x.at; }); (b.del || []).forEach(x => { delete sent[x.id]; }); return J({ sent }); }
    return J({ ids: [] });
  });
  /* Two rides and a run made the way the calendar makes them; one ride has a step by heart rate, which .ZWO cannot say. */
  await ev(() => { const st = (k, v, m, lo, hi) => ({ id: uid(), k, dur: { t: 'time', v }, tgt: { m, lo, hi }, cad: null });
    const put = (id, sport, steps, name) => calWrite([Object.assign(calEntry({ date: addDays(today(), 2), sport, kind: 'easy' }), { id, src: 'stw', steps, name })]);
    put('ride', 'bike', [st('warm', 600, 'power', 50, 70), st('work', 1200, 'power', 88, 94)], 'Sweet spot'); put('pulse', 'bike', [st('work', 1200, 'hr', 80, 85)], 'By pulse'); });
  const refresh = () => ev(async () => { LINKSTAT = null; await linksFetch(); });
  const open = async id => { await ev(i => { closeSheet(); wsSheet(i); }, id); await pg.waitForTimeout(250); return ev(() => document.querySelector('#scrim').innerText); };
  const place = async id => { await open(id); await pg.click('#scrim .k-row:has-text("Intervals.icu")'); await pg.waitForTimeout(250); return ev(() => document.querySelector('#scrim').innerText); };

  await t(lang + ': the place is offered only while it is connected', async () => {
    on = false; await refresh(); ok(!/Intervals/.test(await open('ride'))); on = true; await refresh(); const s = await open('ride'); ok(/Intervals\.icu/.test(s) && /Zwift/.test(s), s);
  });
  await t(lang + ': sent as percent of threshold, with its day and name, and the sheet then says it is there', async () => {
    const s = await place('ride'); ok(en ? /It goes to your calendar in Intervals\.icu on/.test(s) : /Потрапить у твій календар Intervals\.icu/.test(s), s);
    await pg.click('#scrim .k-btn.primary, #scrim button.primary'); await pg.waitForFunction(() => linkOf('intervals').sent.ride);
    const x = posts[0].put[0], z = Buffer.from(x.data, 'base64').toString(); is([x.id, x.sport, x.name, x.file, x.date], ['ride', 'bike', 'Sweet spot', 'Sweet spot.zwo', await ev(() => addDays(today(), 2))]);
    ok(/<Warmup Duration="600" PowerLow="0.5" PowerHigh="0.7"\/>/.test(z) && /<SteadyState Duration="1200" Power="0.91"\/>/.test(z), z);
    const again = await place('ride'); ok(en ? /Remove from Intervals\.icu/.test(again) : /Прибрати з Intervals\.icu/.test(again), again);
  });
  await t(lang + ': moved here, it goes again by itself; unchanged, nothing goes; one never sent stays here', async () => {
    posts = []; await ev(() => linksSync(true)); is(posts, []);
    await ev(() => { calMove('ride', addDays(today(), 4)); return linksSync(true); }); is(posts.length, 1); is([posts[0].put.map(x => [x.id, x.date]), posts[0].del], [[['ride', await ev(() => addDays(today(), 4))]], []]);
  });
  await t(lang + ': an entry this phone does not know is another phone\'s: left alone', async () => { sent.other = 5; posts = []; await ev(() => linksSync(true)); is(posts, []); delete sent.other; });
  await t(lang + ': steps by heart rate need the threshold: said, with the way to set it, and nothing is sent', async () => {
    posts = []; await place('pulse'); is(await ev(() => [planFile(calGet('pulse')).err, !!document.querySelector('#scrim .k-btn.primary, #scrim button.primary')]), ['thr', true]); is(posts, []);
  });
  await t(lang + ': busy and revoked are said, and the workout is not shown as sent', async () => {
    await ev(() => { closeSheet(); return calMove('ride', addDays(today(), 5)); }); deny = ['links.busy', 429]; await place('ride'); await pg.click('#scrim .k-btn.primary, #scrim button.primary'); await pg.waitForTimeout(300);
    ok(await ev(() => /quarter of an hour|чверть години/.test(document.body.innerText)), 'busy is not said'); ok(await ev(() => calGet('ride').at > linkOf('intervals').sent.ride));
    deny = ['links.off', 409]; await pg.click('#scrim .k-btn.primary, #scrim button.primary'); await pg.waitForTimeout(300); is(await ev(() => [linkOf('intervals').on, linkOf('intervals').lost]), [false, true]); deny = null; await refresh();
  });
  await t(lang + ': taken off the calendar here, it is taken away there', async () => { posts = []; await ev(() => { calOff('ride'); return linksSync(true); }); is([posts.length, posts[0].del.map(x => x.id), sent], [1, ['ride'], {}]); });
  await t(lang + ': no error on the page', async () => is(P.errors, []));
  await P.close();
}
Promise.all([run('en'), run('uk')]).catch(e => { fail++; console.log('FAIL boot: ' + e.message); }).then(() => { console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0); });
