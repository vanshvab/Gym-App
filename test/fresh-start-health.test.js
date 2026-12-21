/* "A fresh start in the new design opens Health, not Sport."

   The new design is everyone's (Ivan, 14 Dec), and its cold start opens Health,
   its first tab (Ivan, 11 Dec; T05a, test/resume-tabs.test.js). A first run has
   no place to return to, so restoreUI() decided nothing and TAB stayed at
   shell.js's 'train': whatever then ended the first run without choosing a tab
   drew Sport. The one a person meets every time is a new phone signed in to an
   existing account — the account's copy arrives (syncApply) with the first run
   already done, and the app stood on Sport.

   Each case starts from an empty storage and a real page load, with no
   newDesign stored and no saved place. Since 15 Dec there is one design (Ivan: «Тут повинен
   бути просто один дизайн»): an account that still carries newDesign false opens Health too.
   The expected tab ids are written out by hand: Health is 'health', the gym 'train'. */
const {boot,must}=require('./probe.js');
const VIEW={viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo'};
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+'\n    '+e.message)}}
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error(m+': got '+x+', expected '+y)}
/* The tab the bar marks as the one on screen, read off the drawn bar. */
const shown=pg=>pg.evaluate(()=>{const b=document.querySelector('#tabbar > button[aria-current="page"]');return b?b.getAttribute('data-tab'):null});
/* The account's copy: the shared lifter fixture with its first run done. Built
   in the page from the same fixture every probe seeds, then the page is put
   back to a fresh install and reloaded, so only storage the app starts from is
   empty. */
async function account(pg,settings){
  await pg.addScriptTag({path:require('path').join(__dirname,'fixture-lifter.js')});
  return pg.evaluate(function(s){
    const fresh=JSON.parse(JSON.stringify(ST));
    seedDemo();ST.onboard={done:true,auth:true,imp:true,you:true};
    const acct=JSON.parse(JSON.stringify(ST));
    delete acct.settings.newDesign;delete acct.settings.newDesignAll;
    Object.assign(acct.settings,s);
    ST=fresh;return acct;
  },settings||{});
}
/* A fresh install: nothing in storage, the first run showing, a real load. */
async function freshInstall(pg){
  await pg.evaluate(()=>{localStorage.clear();sessionStorage.clear()});
  await pg.addInitScript(()=>{try{if(!sessionStorage.getItem('fsh')){sessionStorage.setItem('fsh','1');localStorage.clear()}}catch(e){}});
  await pg.reload({waitUntil:'load'});await pg.waitForTimeout(800);
  const s=await pg.evaluate(()=>({first:RESUMED_BY,ob:onboardStep(),nd:'newDesign' in ST.settings}));
  must(s.first==='first-run','the page did not start as a first run (RESUMED_BY '+s.first+')');
  must(s.ob,'the first run is not showing on a fresh install');
  must(!s.nd,'newDesign is stored on a fresh install');
}

(async function(){
  const F=await boot({lang:'en',seed:'none',onboarded:false,page:VIEW});
  if(!F){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=F.page;
  const acctNew=await account(pg);
  const acctClassic=await account(pg,{newDesign:false,newDesignAll:1});

  await t('a fresh start in the new design opens Health, not Sport: a new phone signs in and the account arrives',async function(){
    await freshInstall(pg);
    await pg.evaluate(a=>{syncApply(a);renderBg()},acctNew);
    await pg.waitForTimeout(400);
    must(await pg.evaluate(()=>!onboardStep()),'the arriving account did not end the first run');
    eq(await pg.evaluate(()=>TAB),'health','the tab after the account arrived');
    eq(await shown(pg),'health','the tab the bar shows');
  });
  await t('a fresh start in the new design opens Health, not Sport: the first run is ended without choosing a tab',async function(){
    await freshInstall(pg);
    /* the new first run's Start (ui/screen-onboard-new.js): it ends the run and draws, choosing no tab */
    await pg.evaluate(()=>{const o=onboard();o.auth=o.you=o.imp=true;obnStart()});
    await pg.waitForTimeout(300);
    eq(await pg.evaluate(()=>TAB),'health','the tab after the first run');
    eq(await shown(pg),'health','the tab the bar shows');
  });
  await t('one design: an account that still carries newDesign false arrives on a new phone and opens Health',async function(){
    await freshInstall(pg);
    await pg.evaluate(a=>{syncApply(a);renderBg()},acctClassic);
    await pg.waitForTimeout(400);
    must(await pg.evaluate(()=>!onboardStep()&&ST.settings.newDesign===false),'the arriving account did not end the first run with its false');
    eq(await pg.evaluate(()=>TAB),'health','the tab after the account arrived');
    eq(await shown(pg),'health','the tab the bar shows');
  });
  await t('an existing lifter with no saved place and no design stored opens Health',async function(){
    await pg.evaluate(a=>{ST=a;save()},acctNew);
    await pg.addInitScript(()=>{try{if(!sessionStorage.getItem('fsl')){sessionStorage.setItem('fsl','1');localStorage.removeItem('overhuman.ui')}}catch(e){}});
    await pg.reload({waitUntil:'load'});await pg.waitForTimeout(800);
    must(await pg.evaluate(()=>!('newDesign' in ST.settings)&&!onboardStep()&&ST.sessions.length>0),'not an onboarded lifter without the setting');
    eq(await pg.evaluate(()=>RESUMED_BY),'cold','which rule decided the start');
    eq(await shown(pg),'health','the tab the bar shows');
  });
  await t('no page errors',async function(){must(!F.errors.length,'page errors: '+F.errors.join(' | '))});
  await F.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
