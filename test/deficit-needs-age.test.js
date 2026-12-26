/* OVERHUMAN — a calorie deficit began while the app did not know the age.

   With no date of birth in the profile, "Cut" opened a deficit at once (an
   estimate of 2 800 kcal became a target of 2 250), and it went on running
   after the date of birth said 17. The policy (domain/age-policy.js) keeps a
   deficit closed until 18, and an unknown age is not 18: the date is asked
   first, and a cut found running under 18 becomes maintenance.

   Boots through test/probe.js. Without Playwright it says so and exits 0. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}
function ok(c,m){if(!c)throw new Error(m||'not true')}
/* 84 kg at 190 cm is a body mass index of 23.3: normal at 17, so a cut stays closed (test/cut-teen.test.js has the open one). */
const NOAGE="ST.profile.born=null;ST.profile.bday=null;ST.profile.sex='m';ST.profile.height=190;";
(async function(){
  const p=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-08T12:00:00',state:NOAGE});
  if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const run=f=>p.page.evaluate(f);
  const wait=()=>p.page.waitForTimeout(250);
  const snap=()=>run(()=>({kind:curPhase().kind,goal:ST.profile.goal,kcal:ST.food.goals.kcal,asks:!!document.querySelector('#scrim #agecut')}));
  await run(()=>{startPhase({kind:'maintain'})});
  const est=(await snap()).kcal;

  /* every way to ask for a cut, with the age unknown */
  const WAYS={
    'the profile goal':()=>setGoalS('cut'),
    'the phase screen':()=>{PH=null;phaseSheet();phaseKind('cut')},
    'a suggested change of goal':()=>goalConfirm('cut'),
    'the plan builder quick start':()=>goalAskLater('cut'),
    'the food wizard':()=>{wizStart();wizPick('kind','cut')}};
  const seen={};
  for(const k of Object.keys(WAYS)){await run(WAYS[k]);await wait();seen[k]=await snap();await run(()=>{closeSheet();PH=null;NAV=[];render()});await wait()}
  const direct=await run(()=>{const r=startPhase({kind:'cut'});return{kind:r.phase.kind,swapped:r.swapped,plan:planPhase({kind:'cut',start:addDays(today(),7)}).kind}});
  await run(()=>{curPhase().next=null;save()});

  /* 17: the date is read back, kept, and no deficit follows */
  await run(()=>{setGoal('cut');ageCutPick('2009-06-01')});await wait();
  await p.page.click('#scrim button[onclick="ageCutKeep()"]');await wait();
  const minor=Object.assign(await snap(),{bday:await run(()=>ST.profile.bday)});
  /* 25: the cut goes on to begin */
  await run(()=>{ST.profile.born=null;ST.profile.bday=null;save();setGoal('cut');ageCutPick('2001-06-01')});await wait();
  await p.page.click('#scrim button[onclick="ageCutKeep()"]');await wait();
  const adult=await snap();
  /* a cut already running with no age may be re-aimed, and a diet break ends in the same cut */
  const running=await run(()=>{ST.profile.born=null;ST.profile.bday=null;const r=startPhase({kind:'cut',preset:'slow'});
    const o={kind:r.phase.kind,swapped:r.swapped};
    curPhase().start=addDays(today(),-70);save();const b=dietBreak(1);o.next=b&&b.next&&b.next.kind;
    o.broke=b&&b.kind;return o});
  /* ... and ends when the date says 17: the planned one, and the running one after a real reload */
  const planned=await run(()=>{window.__bd='2009-06-01';bdaySave();closeSheet();return curPhase().next});
  await run(()=>{ST.profile.born=null;ST.profile.bday=null;ST.food.phase.kind='cut';ST.profile.goal='cut';ST.food.phase.next=null;
    ST.profile.born=2009;ST.profile.bday='2009-06-01';save()});
  await p.page.reload({waitUntil:'load'});await p.page.waitForTimeout(800);
  const after=await snap();
  const clean=p.clean(), errs=p.errors;
  await p.close();

  Object.keys(seen).forEach(k=>t('no age: a cut from '+k+' asks the date of birth and starts nothing',function(){
    is(seen[k],{kind:'maintain',goal:'maintain',kcal:est,asks:true})}));
  t('no age: the engine itself begins and plans no cut',function(){is(direct,{kind:'maintain',swapped:true,plan:'maintain'})});
  t('17: the date is kept and the targets stay at maintenance',function(){is(minor,{kind:'maintain',goal:'maintain',kcal:est,asks:false,bday:'2009-06-01'})});
  t('25: the cut begins after the date, below maintenance',function(){is(adult.kind,'cut');ok(adult.kcal<est,adult.kcal+' is not below '+est)});
  t('a cut already running with no age goes on, through a diet break too',function(){is(running,{kind:'cut',swapped:false,next:'cut',broke:'maintain'})});
  t('a cut planned for later is dropped when the date says 17',function(){is(planned,null)});
  t('a cut found running at 17 is maintenance after a reload',function(){is(after.kind,'maintain');is(after.goal,'maintain')});
  t('no page errors',function(){ok(clean,errs.join(' | '))});
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL the probe itself: '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
