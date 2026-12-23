/* OVERHUMAN — "The request did not go through (404)" at random on CI
   (feed-hevy twice on 22 Dec, program-weeks-import on 15, 20 and 21 Dec).

   A page.route() set after boot() can miss the page for good: when the app's
   service worker takes control in that moment, Chromium sends every later
   request past the interception, to the probe's static server (test/probe.js,
   o.wire). The probe now refuses that order; here it is held to it, and the
   list of tests not moved yet may only get shorter.

     node test/probe-wire.test.js                                             */
const fs=require('fs'),path=require('path');
const {boot,Assumption}=require('./probe.js'), LATE_ROUTES=boot.LATE_ROUTES;
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* As it stood on 23 Dec. Never add a name here: wire the test with boot({wire}). */
const LEFT=['age-16-screen','audit-body','avatar-friends','body-ai-screen','feed-hevy','first-run',
  'invite-landing','pdf-long-import','photo-check','share-link-befriends','sheet-pull-closes','supp-label-flow',
  'sync-account-switch','typing-survives'];

const answer=r=>r.fulfill({status:200,contentType:'application/json',body:'{"mine":1}'});
const ask=p=>p.page.evaluate(()=>fetch('/api/probe-wire').then(r=>r.status));
const refusal=async f=>{try{await f()}catch(e){return e instanceof Assumption?'refused':String(e)}return 'allowed'};

(async()=>{
  await t('the tests that route after boot() are the ones listed, and the list only gets shorter',()=>{
    is(LATE_ROUTES.filter(x=>!LEFT.includes(x)),[],'new in LATE_ROUTES — use boot({wire}) instead:');
    is(LATE_ROUTES.filter(x=>!fs.existsSync(path.join(__dirname,x+'.test.js'))),[],'no such test any more — take it out:');
  });

  const a=await boot({lang:'en',seed:'none'});
  if(!a){console.log('FAIL playwright is not installed here');process.exit(1)}
  try{
    await t('the first page.route() after boot() is refused, on the page and on its context',async()=>{
      is(await refusal(()=>a.page.route('**/api/**',answer)),'refused');
      is(await refusal(()=>a.page.context().route('**/api/**',answer)),'refused');
    });
  }finally{await a.close()}

  const b=await boot({lang:'en',seed:'none',wire:p=>p.route('**/api/other',answer)});
  try{
    await t('wired before the page opens: a route added later still holds once the service worker has the page',async()=>{
      await b.page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:60000,polling:5});
      is(await refusal(()=>b.page.route('**/api/**',answer)),'allowed');
      is([await ask(b),await ask(b)],[200,200]);
    });
  }finally{await b.close()}

  const c=await boot({lang:'en',seed:'none',page:{serviceWorkers:'block'}});
  try{
    await t('with service workers blocked nothing can take the page, so a later route is allowed',async()=>{
      is(await refusal(()=>c.page.route('**/api/**',answer)),'allowed');
      is(await ask(c),200);
    });
  }finally{await c.close()}
  console.log(pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL crashed: '+(e&&e.stack||e));console.log('0 passed, 1 failed');process.exit(1)});
