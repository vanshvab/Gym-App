/* OVERHUMAN — three things a person saw, in the running app (audit 21 Dec).

   B3  A 17-year-old picked "Cut" on the profile's goal (or the plan builder's
       quick start) and got a calorie deficit: 2 350 kcal against an estimate
       of 2 910. Under 18 the app never sets a deficit (domain/age-policy.js);
       startPhase already swapped it, switchGoal did not.
   B7  "Back to auto" on a training-plan day came straight back as the mark it
       had, after the other phone synced: the mark was deleted, and the merge
       joins the two devices' marks by day. Now it is a stamped answer.
   B1  Targets typed by hand, "Accept targets" on the check-in: the toast said
       "Targets updated" while nothing changed.

   Boots through test/probe.js. Without Playwright it says so and exits 0. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(a!==b)throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function ok(c,m){if(!c)throw new Error(m||'not true')}

/* 40 finished days of 2 600 kcal and a weigh-in every other day over them, so
   the model has a check-in to propose. */
const FED="ST.food.log=[];for(var i=1;i<=40;i++){var d=addDays(today(),-i);ST.food.log.push({id:'pf'+i,date:d,name:'meal',g:100,per:{kcal:2600,p:180,c:300,f:75}});"+
  "if(i%2===0)addBW(84-i*0.01,d)}save();";

(async function(){
  const p=await boot({lang:'en',seed:'lifter',state:"ST.profile.born=2009;ST.profile.bday='2009-06-01';ST.profile.sex='m';ST.profile.height=178;"});
  if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const minor=await p.page.evaluate(function(){
    const o={minor:ageMinorNow()};
    startPhase({kind:'maintain'}); o.est=ST.food.goals.kcal;
    const ph=switchGoal('cut'); o.kind=ph.kind; o.goal=ST.profile.goal; o.kcal=ST.food.goals.kcal;
    return o;
  });
  await p.close();

  const q=await boot({lang:'en',seed:'lifter',state:FED});
  const r=await q.page.evaluate(function(){
    const o={}, d=addDays(today(),2);
    /* phone A marks the day as training; phone B, holding the same state, sets it back to auto */
    setPlanDay(d,true); save();
    const A=JSON.parse(JSON.stringify(ST.food.planDays));
    /* B decides after A, as on two real phones: both answers are stamped with Date.now(), and two
       in the same millisecond are a tie the merge cannot order (CI red on #213, shard 2/10, under load) */
    const tA=Date.now(); while(Date.now()<=tA){}
    clearPlanDay(d); save();
    const B=JSON.parse(JSON.stringify(ST.food.planDays));
    o.srcB=planSource(d);
    ST.food.planDays=syncMerge(A,B); o.mergedAB=planSource(d);
    ST.food.planDays=syncMerge(B,A); o.mergedBA=planSource(d);
    /* the toast after accepting a check-in under hand-set targets */
    setManualTargets({kcal:2500,p:180,c:300,f:60});
    let said=null; const keep=toast; toast=function(m){said=m};
    checkInSheet(); o.had=!!CK; o.kcalOffered=CK&&CK.kcal;
    checkInAccept(); toast=keep;
    o.said=said; o.goal=ST.food.goals.kcal;
    o.want=t('food.ciKeptMine'); o.wrong=t('food.ciUpdated');
    return o;
  });
  const clean=q.clean(), errs=q.errors;
  await q.close();

  t('B3: a 17-year-old who picks Cut as the goal gets maintenance, not a deficit',function(){
    is(minor.minor,true,'the age took');
    is(minor.kind,'maintain','the phase'); is(minor.goal,'maintain','the goal');
    is(minor.kcal,minor.est,'targets stay at the estimate');
  });
  t('B7: "back to auto" on a plan day stays auto after the other phone syncs, either way round',function(){
    is(r.srcB,'auto');is(r.mergedAB,'auto','A then B');is(r.mergedBA,'auto','B then A');
  });
  t('B1: accepting a check-in under hand-set targets says the targets stay, and they do',function(){
    ok(r.had,'a check-in to accept'); ok(r.kcalOffered!==2500,'the engine offered another figure: '+r.kcalOffered);
    is(r.goal,2500,'targets'); is(r.said,r.want,'the toast'); ok(r.said!==r.wrong,'not "Targets updated"');
  });
  t('no page errors',function(){ok(clean,errs.join(' | '))});
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL the probe itself: '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
