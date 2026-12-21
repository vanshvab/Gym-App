/* "The beta threw me from Health to Sport" (Ivan, 11 Dec; claude/qa/bug-2026-12-11-health-to-sport.md).

   Every tab is opened by a tap, the page is really reloaded five minutes
   later, and the app must open the same tab. Then a cold start (more than 30
   minutes) opens Health, the first tab (Ivan's decision, 11 Dec). Since 15 Dec
   there is one design (Ivan: «старого дизайну не повинно бути взагалі ні в
   кого»): an account that still carries newDesign false from the days of the
   switch gets the very same tabs and the very same cold start.

   The lists of tabs below are written out by hand, not read off the registry:
   a tab added or dropped there must be noticed here. */
const {boot,must}=require('./probe.js');
const T0=Date.parse('2026-12-07T14:00:00+01:00');
const MIN=60000;
const TABS5=['health','train','food','prog','me'];
let pass=0,fail=0;
function t(n,f){return Promise.resolve().then(f).then(function(){console.log('PASS '+n);pass++},function(e){console.log('FAIL '+n+': '+e.message);fail++})}
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error(m+': got '+x+', expected '+y)}

(async function(){
  const P=await boot({lang:'uk',seed:'lifter',clock:new Date(T0).toISOString(),page:{viewport:{width:390,height:664},timezoneId:'Europe/Oslo'}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page;
  const at=async function(ms){await pg.clock.setFixedTime(new Date(ms))};
  /* A real reload: the page is thrown away and the app starts from storage. */
  const reload=async function(ms){
    const url=pg.url().split('?')[0];
    await pg.goto('about:blank');
    await at(ms);
    await pg.goto(url,{waitUntil:'load'});
    await pg.waitForFunction(function(){return typeof render==='function'&&document.getElementById('view')&&document.getElementById('view').children.length>0});
    await pg.waitForTimeout(900);
  };
  const tab=function(){return pg.evaluate(function(){return TAB})};
  const design=async function(nd){
    await at(T0);
    await pg.evaluate(function(nd){
      localStorage.removeItem(UIKEY);ST.draft=null;if(SHEET)closeSheet();
      ST.settings.newDesign=nd;save();NAV=[];render();window.scrollTo(0,0)},nd);
    await pg.waitForTimeout(400);
    eq(await pg.evaluate(function(){return TABS.filter(function(x){return x.restore}).map(function(x){return x.id})}),
       TABS5,'the restorable tabs, newDesign '+nd);
  };

  for(const nd of [true,false]){
    const name=nd?'one design':'one design, a stored newDesign false';
    for(const id of TABS5){
      await t(name+': '+id+' → reload → '+id,async function(){
        await design(nd);
        await pg.evaluate(function(id){setTab(id)},id);
        await pg.waitForTimeout(500);
        eq(await tab(),id,'the tap opened');
        await reload(T0+5*MIN);
        eq(await tab(),id,'after the reload');
      });
    }
    await t(name+': a cold start opens Health',async function(){
      await design(nd);
      await pg.evaluate(function(){setTab('food')});
      await pg.waitForTimeout(500);
      await reload(T0+40*MIN);
      eq(await tab(),'health','after 40 minutes');
    });
  }
  /* A tab the design no longer has (the old Strategy tab) is no place: cold. */
  await t('a saved Strategy place opens Health, not a blank',async function(){
    await design(true);
    /* written before the app's scripts run, so the leaving page's pagehide cannot overwrite it */
    await pg.addInitScript(function(rec){try{if(!sessionStorage.getItem('strat-rec')){sessionStorage.setItem('strat-rec','1');localStorage.setItem('overhuman.ui',rec)}}catch(e){}},
      JSON.stringify({v:2,tab:'strat',nav:[],ys:[],logY:0,at:T0+MIN-1000}));
    await reload(T0+MIN);
    eq(await tab(),'health','after the reload');
  });
  await t('no page errors',async function(){must(!P.errors.length,'page errors: '+P.errors.join(' | '))});
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
