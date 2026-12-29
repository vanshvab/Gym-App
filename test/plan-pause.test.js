/* OVERHUMAN — a plan put on pause keeps its place; back after more than ten
   days, the lifter is asked to repeat the last week

   Since 2026-12-07 a break of more than 14 days advises a new block from
   week 1 instead, and "repeat the last week" stays on offer under it
   (domain/plan-status.js, planReturnAdvice; test/plan-switch.test.js checks
   which of the three is advised when). What is checked HERE is unchanged:
   what Repeat and Carry on do to the plan.

   Decided with the owner (2026-12-06): switching to another program pauses a
   mesocycle in its exact state (week + days done) and Continue brings it
   back there. After a pause of more than 10 days (illness, holiday) the app
   asks "repeat the last week" (recommended) or "carry on".

   Scenario on the shared lifter fixture (Upper/Lower block, weeks 1-3
   trained, the last session three days ago), through the running app:
     switch to Full Body 3× → 12 days pass → Continue Upper/Lower:
       the question appears (15 days since its last session);
       Repeat → week 4 now carries week 3's sets and RIR, the old week 4
       follows as week 5, the block is one week longer; kept after a reload;
     the same with Carry on → the plan is untouched;
     back after 5 days → no question.
   Expected numbers are the plan's own week-3 and week-4 values read BEFORE
   the action.

     node test/plan-pause.test.js                                          */
const {boot,must}=require('./probe.js');

let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};

const SNAP="(function(){const m=ST.mesos.find(x=>x.name==='Upper/Lower');return{weeks:m.weeks,cur:mesoWeek(m),"+
  "w3:m.days.map((d,di)=>d.slots.map((_,si)=>plannedSets(m,di,si,3))),w4:m.days.map((d,di)=>d.slots.map((_,si)=>plannedSets(m,di,si,4))),"+
  "w5:m.days.map((d,di)=>d.slots.map((_,si)=>plannedSets(m,di,si,5))),r3:rirFor(m,3),r4:rirFor(m,4),r5:rirFor(m,5),"+
  "dl:m.days.map((d,di)=>d.slots.map((_,si)=>plannedSets(m,di,si,totalWeeks(m)))),pw:m.pauseWeeks||[]}})()";

async function scenario(lang,daysLater,choice){
  const a=await boot({lang,seed:'lifter',state:"activateMeso(programMeso('fb3',null,3));"});
  if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const p=a.page;
  const before=await a.value(SNAP);
  must(before.cur===4&&before.weeks===4,'the fixture block should stand at week 4 of 4 (+deload), got '+JSON.stringify([before.cur,before.weeks]));
  await p.clock.setFixedTime(new Date(Date.now()+daysLater*864e5));
  const id=await a.value("ST.mesos.find(x=>x.name==='Upper/Lower').id");
  await a.screen("NAV=[{screen:'plans',params:{}}]",'.plrow[data-plan="'+id+'"]');
  await p.click('.plrow[data-plan="'+id+'"]');await p.waitForTimeout(120);await p.click('#plvmore');await p.waitForTimeout(120);
  await p.click('#scrim [data-act="play"]');await p.waitForTimeout(150);
  const asked=!!(await p.$('#pauserepeat'));
  if(choice&&asked){await p.click(choice==='repeat'?'#pauserepeat':'#pausego');await p.waitForTimeout(150)}
  await p.reload({waitUntil:'load'});await p.waitForTimeout(700);
  const after=await a.value(SNAP);
  const on=await a.value("ST.mesos.find(x=>x.active).name");
  const clean=a.clean(), errs=a.errors.slice();
  await a.close();
  return{before,after,asked,on,clean,errs};
}

(async()=>{
  for(const lang of ['uk','en']){
    let r=await scenario(lang,12,'repeat');
    is(r.asked,true,lang+': back after 15 days the question is asked');
    is(r.on,'Upper/Lower',lang+': and the plan is on again');
    is([r.after.cur,r.after.weeks],[4,5],lang+': Repeat keeps week 4 as the week to do, in a block one week longer');
    is([r.after.w4,r.after.r4],[r.before.w3,r.before.r3],lang+': week 4 now carries week 3\'s sets and RIR');
    is([r.after.w5,r.after.r5],[r.before.w4,r.before.r4],lang+': the old week 4 follows as week 5');
    is(r.after.dl,r.before.dl,lang+': the deload keeps its own sets');
    is(r.after.pw,[4],lang+': the repeated week is recorded, so the self-learning reads the block as lengthened by the pause');
    is(r.clean,true,lang+': nothing threw'+(r.errs.length?': '+r.errs[0]:''));

    r=await scenario(lang,12,'go');
    is([r.asked,r.after],[true,r.before],lang+': Carry on leaves the plan exactly as it was');
  }
  const r=await scenario('uk',5,null);
  is([r.asked,r.on,r.after.weeks],[false,'Upper/Lower',4],'back after 8 days: no question, the plan simply carries on');
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
