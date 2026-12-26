/* OVERHUMAN — the harness every probe of the running app must use.

   This file exists because of three wrong diagnoses in one evening, all the
   same shape:

     "the activities screen is unreachable" — the search for go('acts') could
     not see the escaped quotes it is written with inside an onclick;
     "the engine never moves sets" — the probe never put its sessions into
     ST.sessions, so applyFeedback answered "first week" every time;
     "her volume screen is empty" — the probe searched for Ukrainian words
     while the app was rendering in English.

   Every one of them was a probe that PRINTED. A printed line carrying a
   wrong assumption looks exactly like evidence, and the assumption never
   announces itself. Nothing failed, so nothing stopped me reading the line
   out as fact.

   The rule here: a probe states what it assumes, and the assumption is
   CHECKED before anything is measured. A wrong one throws. Nothing is ever
   reported from a page whose language, screen or state was not verified
   first.

   Not a test file — it has no tests of its own and the runner skips it. It
   is the thing the tests and the throwaway probes both boot through. */
const http=require('http'),fs=require('fs'),path=require('path');

const ROOT=path.join(__dirname,'..','public');
const TYPE={'.html':'text/html','.js':'application/javascript','.css':'text/css',
  '.json':'application/json','.png':'image/png','.svg':'image/svg+xml',
  '.woff2':'font/woff2','.webmanifest':'application/manifest+json'};

/* The account a probe is signed in as: the reply POST /api/auth/verify gives (worker/index.js: token + pub(user)). */
const SESSION={token:'9c1f0b7e5a2d48c36e90ab14f7d2538c6b0e1f94a7c35d82e6f1094b3a7c58d2',user:{id:'5d0c7a31e94f4b28',handle:'marta_lifts',name:'Marta'}};

/* Thrown for a broken assumption, so it reads differently from a failed
   assertion about the app: this one means the probe is wrong, not the app. */
class Assumption extends Error{
  constructor(m){super('ASSUMPTION BROKEN — the probe is wrong, not the app: '+m);this.name='Assumption'}
}
function must(cond,msg){ if(!cond)throw new Assumption(msg) }

/* Tests that still set their first route after boot(). It may only get shorter
   (test/probe-wire.test.js): a new test wires with o.wire. */
const LATE_ROUTES=['age-16-screen','audit-body','avatar-friends','body-ai-screen','first-run',
  'invite-landing','pdf-long-import','photo-check','share-link-befriends','supp-label-flow',
  'sync-account-switch','typing-survives'];
boot.LATE_ROUTES=LATE_ROUTES;

/* Boot the app and PROVE the state it was asked for actually took.

   o.lang      'uk' | 'en' — required. Half this file exists because a probe
               once assumed the language instead of setting it.
   o.seed      'none' | 'lifter' — a fresh install, or the shared fixture.
   o.state     extra code run after seeding, as a string.
   o.onboarded default true; false leaves the first run showing.
   o.session   default true: signed in, the way the app itself keeps a session
               (authKeep, data/api.js), because without one there is only the
               sign-in screen (ui/screen-signin.js; Ivan, 22 Dec). No server
               answers for it here, which is a signed-in phone whose server
               cannot be reached. false: signed out, for a test about that.
   o.clock     optional ISO time the page's clock is frozen at.
   o.clockRun  optional ISO time the page's clock starts at and runs from.
   o.wire      optional async (page) => …, run before the page is opened: the
               place for a test's page.route of the /api/ paths. A route added
               after boot() can miss the page's requests for good: the app's
               service worker takes control of a fresh page a second or two
               after the first load (sw.js, clients.claim), and when it does so
               just before page.route is set, Chromium sends every later fetch
               of that page past the interception. Playwright sees none of them
               (no request event, no route) and they reach this file's static
               server: a 404. On CI that was program-weeks-import's second
               device (15, 20 and 21 Dec): "The request did not go through
               (404)" twice, nothing reached the Worker and no plan synced.
               Wired here, the route is in place before the worker is even
               registered (test/second-phone-sync.test.js).
               So it is a rule, held here: once the page is open, page.route
               (or its context's) throws unless a route was set in o.wire or
               the page was opened with serviceWorkers:'block'. Routes added
               later on top of a wired one are fine: the interception is on
               since before the page opened. LATE_ROUTES lists the tests not
               moved yet; for them boot() turns the interception on itself. */
async function boot(o){
  o=o||{};
  must(o.lang==='uk'||o.lang==='en','boot({lang}) must say which language: a probe that does not set it reads whatever the last one left behind');
  let chromium;
  try{ ({chromium}=require('playwright')) }
  catch(e){ return null }                       // the caller decides whether to skip

  /* Each file is served with the headers Cloudflare's asset layer gives it —
     those in public/_headers, read the way Cloudflare reads them
     (test/asset-headers.js) — since the page and its scripts never reach the
     Worker. So whatever the policy blocks on a phone is blocked here too and
     reported below as a page error, and a policy missing from _headers is
     missing here as well (test/asset-security-headers.test.js fails on that). */
  const {headersFor}=require('./asset-headers.js');
  /* One addition, for the tests themselves: they open screens by evaluating
     strings in the page (eval(a.go)). The app may not — test/no-eval.test.js
     holds the app's own code to that — so the policy is otherwise the real one.
     o.strictCsp serves the policy exactly as a phone gets it. */
  const secFor=function(u){const h=headersFor(u);
    if(!o.strictCsp&&h['content-security-policy'])h['content-security-policy']=h['content-security-policy'].replace("script-src 'self'","script-src 'self' 'unsafe-eval'");
    return h};
  const srv=http.createServer(function(q,r){
    let f=path.join(ROOT,q.url.split('?')[0]);
    if(f.endsWith(path.sep))f+='index.html';
    fs.readFile(f,function(e,d){
      if(e){r.writeHead(404);r.end();return}
      r.writeHead(200,Object.assign({'content-type':TYPE[path.extname(f)]||'text/plain'},secFor(q.url.split('?')[0])));r.end(d);
    });
  });
  await new Promise(function(r){srv.listen(0,r)});
  const browser=await chromium.launch();
  const page=await browser.newPage(Object.assign(
    {viewport:{width:390,height:844}},o.page||{}));
  const errors=[]; page.on('pageerror',function(e){errors.push(String(e&&e.message||e))});
  /* A Content-Security-Policy refusal is not thrown; the browser only says it
     in the console. It counts as a page error: something the app wanted did not happen. */
  page.on('console',function(m){const x=m.text();if(m.type()==='error'&&/Content Security Policy/i.test(x))errors.push('CSP: '+x.slice(0,200))});
  /* o.clock freezes the wall clock (an ISO time): a screen that shows what is
     due "today" or "now" must not change its layout with the hour of the run. */
  if(o.clock)await page.clock.setFixedTime(new Date(o.clock));
  /* The weekday sweep (run-tests.js --weekdays) moves "today" for a test that
     has not fixed its own clock: the page runs from the same shifted moment. */
  else if(!o.clockRun&&+process.env.FAKE_SHIFT_DAYS)await page.clock.install({time:new Date(Date.now())});
  /* o.clockRun starts the clock at an ISO time and lets it run: for a probe
     that needs a known hour AND real time passing between taps (a frozen
     Date.now makes every two taps look 0 ms apart, and the double-tap guard
     then eats the second). */
  if(o.clockRun)await page.clock.install({time:new Date(o.clockRun)});
  /* The order is held, not only advised (o.wire above). */
  const ctx=page.context(); let wired=(o.page||{}).serviceWorkers==='block', open=false;
  [page,ctx].forEach(function(x){const set=x.route;
    x.route=function(){
      must(!open||wired,'the first page.route() after boot(): the service worker can take the page in that moment and every later request then misses the route. Pass it as boot({wire: async page => …}).');
      wired=true; return set.apply(x,arguments)}});
  if(o.wire)await o.wire(page);
  if(!wired&&LATE_ROUTES.includes(path.basename((require.main||{}).filename||'','.test.js')))
    await page.route('**/__interception_on__',function(r){return r.continue()});
  open=true;
  await page.goto('http://localhost:'+srv.address().port+'/index.html',{waitUntil:'load'});
  await page.waitForTimeout(700);

  if(o.seed==='lifter')await page.addScriptTag({path:path.join(__dirname,'fixture-lifter.js')});

  const got=await page.evaluate(function(a){
    ST.settings.lang=a.lang;
    /* "As the system": the theme under test is the page's colorScheme, as every test here chooses it. A new person starts in
       dark (core/store.js), and without this line a test that asks for light would be measuring dark (test/dark-first.test.js
       opens its own phones). A test may still set a theme in o.state. */
    ST.settings.theme='';
    if(a.onboarded!==false)ST.onboard={done:true,auth:true,imp:true,you:true};
    if(a.seed==='lifter')seedDemo();
    if(a.state)/* eslint-disable no-eval */ eval(a.state);
    if(a.session&&!signedIn()){authKeep(a.session);if(typeof VISASKED!=='undefined')VISASKED=true}   // a state that signs in as its own account keeps that one; this one has already been asked who sees the workouts
    save();VW=null;NAV=[];render();
    return{lang:(typeof LANGUAGE==='function')?LANGUAGE():null,
      onboarded:!!(ST.onboard&&ST.onboard.done),
      sessions:(ST.sessions||[]).length,gate:gateOn()};
  },{session:o.session===false?null:SESSION,lang:o.lang,seed:o.seed,state:o.state||'',onboarded:o.onboarded});

  /* The three checks that would have caught all three wrong diagnoses. */
  must(got.lang===o.lang,'asked for '+o.lang+', the app is rendering in '+got.lang+
    ' — every word this probe matches would be in the wrong language');
  if(o.session!==false)must(!got.gate,'the sign-in screen is showing, so no other screen was drawn: the state under test ended the session (o.session:false says that is meant)');
  if(o.onboarded!==false)must(got.onboarded,'the first run is still showing, so the screen under test was never drawn');
  if(o.seed==='lifter')must(got.sessions>0,'the fixture seeded no sessions, so anything measured about training is measuring nothing');

  return new Probe(browser,page,srv,errors,o.lang);
}

class Probe{
  constructor(browser,page,srv,errors,lang){
    this.browser=browser;this.page=page;this.srv=srv;this.errors=errors;this.lang=lang;
  }
  /* Go to a screen and prove it is the one now drawn. `marker` is a CSS
     selector, never a word: a selector cannot be in the wrong language. */
  async screen(js,marker){
    must(marker,'screen() needs a selector that identifies it — matching on a word is how a probe ends up reading the wrong screen in the wrong language');
    await this.page.evaluate(function(code){ /* eslint-disable no-eval */ eval(code); render() },js);
    await this.page.waitForTimeout(150);
    const there=await this.page.$(marker);
    must(there,'after `'+js+'` the screen does not contain '+marker+
      ' — the route name is probably wrong, which is how "the screen is empty" gets reported about a screen that was never opened');
    return this;
  }
  /* Open a sheet and prove it opened. */
  async sheet(call,marker){
    await this.page.evaluate(function(code){ /* eslint-disable no-eval */ eval(code) },call);
    await this.page.waitForTimeout(150);
    const sel=marker||'#scrim .sheetc';
    must(await this.page.$(sel),'`'+call+'` did not open a sheet ('+sel+' is not there)');
    return this;
  }
  /* Read the app's own state rather than its words. Numbers and objects do
     not have a language. */
  async value(expr){ return this.page.evaluate(new Function('return ('+expr+')')) }
  /* Text, but only the text of a named element, and only once it exists. */
  async textOf(sel){
    const el=await this.page.$(sel);
    must(el,'nothing matches '+sel+', so there is no text to read');
    return (await el.innerText()).trim();
  }
  /* Matching a phrase requires BOTH spellings. Passing one is how a probe
     silently reports "not found" about a screen that says it perfectly well
     in the other language. */
  async says(sel,uk,en){
    must(uk&&en,'says() needs the Ukrainian AND the English: a probe that knows only one answers "no" to the other');
    const t=await this.textOf(sel);
    return new RegExp(this.lang==='uk'?uk:en).test(t);
  }
  /* Page errors are never background noise. */
  clean(){ return !this.errors.length }
  /* The keyboard the way iOS Safari does it: the window keeps its height and
     only visualViewport shrinks (Chromium resizing the window is the Android
     way, and hides the iOS bugs). px > 0 raises a keyboard that tall, 0 lowers
     it. The app's one keyboard listener, vvSync(), is run as the real event
     would run it. iOS raises the keyboard only for a field that has the
     focus, and the kit counts a keyboard only then (kit.js vvSync): the field
     is focused first, as the tap does it; with no field named and none
     focused, a stand-in field takes the focus while the keyboard is up. */
  async keyboard(px,focus){
    await this.page.evaluate(function(a){
      if(!window.__realVV)window.__realVV=window.visualViewport;
      const stand=document.getElementById('probe-kbfield');
      if(a.px>0){
        const e=a.focus&&document.querySelector(a.focus);
        if(e)e.focus({preventScroll:true});
        else if(!vvTyping()){const f=stand||document.createElement('input');f.id='probe-kbfield';f.type='text';f.setAttribute('aria-label','probe');
          f.style.cssText='position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
          if(!stand)document.body.appendChild(f);f.focus({preventScroll:true})}
      }else if(stand){stand.blur();stand.remove()}
      if(a.px>0){
        const h=innerHeight-a.px;
        Object.defineProperty(window,'visualViewport',{configurable:true,value:{width:innerWidth,height:h,offsetTop:0,offsetLeft:0,
          pageTop:scrollY,pageLeft:0,scale:1,addEventListener:function(){},removeEventListener:function(){}}});
      }else Object.defineProperty(window,'visualViewport',{configurable:true,value:window.__realVV});
      vvSync();
      /* The tab bar's slide (index.html) is let finish, so what is measured
         next is the state the keyboard leaves, not a frame of the way there. */
      document.getAnimations().forEach(function(x){const t=x.effect&&x.effect.target;if(t&&t.id==='tabbar')x.finish()});
      /* iOS then scrolls the focused field into the visible part, inside the
         nearest box that can scroll (a sheet, a list). */
      if(a.focus){const e=document.querySelector(a.focus);if(e){e.focus({preventScroll:true});
        const vh=window.visualViewport.height, r=e.getBoundingClientRect(), d=r.bottom+8-vh;
        if(d>0)for(let p=e.parentElement;p;p=p.parentElement){const c=getComputedStyle(p);
          if(/auto|scroll/.test(c.overflowY)&&p.scrollHeight>p.clientHeight){p.scrollTop+=d;break}}}}
    },{px:px||0,focus:focus||null});
    await this.page.waitForTimeout(120);
    return this;
  }
  /* Wait until every running animation that has an end has reached it, then
     two frames for the layout after it. A slide-in read half-way is a frame
     of the way there, not where the thing ends up: the number pad's 180 ms
     entrance read 11 px short under the parallel runner (pages.test.js,
     10 Dec), on code that was right. It waits on the animations' own end,
     never on a guessed number of milliseconds, so a loaded machine only makes
     it slower, never wrong. Endless ones (a spinner) are not waited for. */
  async settled(){
    await this.page.evaluate(function(){
      const end=document.getAnimations().filter(function(a){
        return a.playState==='running'&&a.effect&&isFinite(a.effect.getComputedTiming().endTime)});
      return Promise.all(end.map(function(a){return a.finished.catch(function(){})})).then(function(){
        return new Promise(function(r){requestAnimationFrame(function(){requestAnimationFrame(r)})})});
    });
    return this;
  }
  /* A tap the way a finger taps: on a control that has stopped moving, and
     read after what it set off has finished. Every button answers a press
     with a 90 ms scale (index.html, button:active); on a loaded machine that
     was still running when the next tap came, Playwright found the button
     "not stable", and its retry scrolls the element into view with another
     alignment — for a button in a sticky bottom bar that threw the whole page
     to its top (food-card-steady.test.js: "-205@283" became "78@0", 6 runs
     of 60 under load, every one on such a retry; 0 of 60 with this). */
  async tap(sel){ await this.settled(); await this.page.tap(sel); await this.settled(); return this }
  /* What the page received and did from here on, for a red line that says only what is missing: every touch, press and
     click with its target, every message shown, every save and redraw, in ms since the page opened. tapLog() reads it
     with what stands on screen now. A reload ends it. */
  async tapWatch(){
    await this.page.evaluate(function(){
      const log=window.__tapLog=[], at=()=>Math.round(performance.now());
      const name=e=>String(e&&(e.id||(e.getAttribute&&(e.getAttribute('onclick')||e.className))||e.tagName)||'').slice(0,40);
      ['touchstart','touchend','touchcancel','pointerdown','pointerup','pointercancel','contextmenu','click'].forEach(k=>
        window.addEventListener(k,e=>{const p=(e.changedTouches&&e.changedTouches[0])||e;
          log.push([at(),k,name(e.target),Math.round(p.clientX),Math.round(p.clientY)])},true));
      ['toast','save','render','closeSheet'].forEach(k=>{const was=window[k];
        window[k]=function(){log.push([at(),k,k==='toast'?String(arguments[0]).slice(0,60):'']);return was.apply(this,arguments)}});
    });
    return this;
  }
  async tapLog(){
    return this.page.evaluate(function(){
      const i=document.querySelector('#island'), b=i&&i.querySelector('.iact'), r=b&&b.getBoundingClientRect();
      return{now:Math.round(performance.now()),log:window.__tapLog||null,island:i?i.className+' '+i.innerText:null,
        button:r?[r.x,r.y,r.width,r.height].map(Math.round):null,sheet:!!document.querySelector('#scrim .sheet')}});
  }
  async shot(file){ await this.page.screenshot({path:file,fullPage:false}); return this }
  async close(){ await this.browser.close(); this.srv.close() }
}

/* For a test that signs in as somebody else for one screen: the seeded session back again, as code for the page.
   (No session at all is the sign-in screen, and nothing after it would be measured.) */
const SIGNBACK='CL().token='+JSON.stringify(SESSION.token)+';CL().user='+JSON.stringify(SESSION.user)+';';
module.exports={boot,must,Assumption,SESSION,SIGNBACK};
