/* OVERHUMAN — a week of a plan: days in any order, weeks only forward

   Decided with the owner (2026-12-06): inside a week the days go in any
   order, the home screen recommends the day whose muscles rested longest and
   offers "Another day"; there is no choosing a week by hand.

   Scenario on the real 6-day library program (Push/Pull/Legs ×2, programs.js
   P_PPL6), through the running app and the real logger:
     D1 (Push A) → recommended is D2 (Pull A): nothing of it was trained;
     the lifter takes D5 (Pull B) from "Another day" instead;
     → recommended is D3 (Legs A): D2 shares its muscles with D5, D3 none;
     the lifter does D2; the week is still week 1 with D1, D2, D5 done;
     D3, D4, D6 done → week 2, with nothing chosen by hand.
   The expected days are worked out by hand from the program's muscle groups
   above, not read off weekRecDay().

     node test/week-flow.test.js                                           */
const {boot,must}=require('./probe.js');
/* The warm-up / cool-down question (ui/screen-train.js wcAsk) is asked once, at a first start; this
   lifter answered it long ago, so the week's flow is not under its sheet (as test/logger-offline.test.js). */
const WC_ANSWERED='ST.settings.warmCool=false;';

let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};

/* Train whatever the logger has open, every set done, and finish. */
const FINISH="(function(){ST.draft.entries.forEach(en=>en.sets.forEach(s=>{s.w=s.w||40;s.reps=10;s.rir=2;s.done=true}));"+
  "commitSession(ST.draft,{now:Date.now()});save();TAB='train';NAV=[];render();return 1})()";
/* The day the card names: today's, or on the rest of a day already trained, the one that comes next. */
const heroDay="document.querySelector('.hero').dataset.next.split(',').map(Number)";

(async()=>{
  for(const lang of ['uk','en']){
    const a=await boot({lang,seed:'none',state:"activateMeso(programMeso('ppl6',null,6));"+WC_ANSWERED});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const p=a.page;
    must(await a.value("ST.mesos.find(m=>m.active).days.length")===6,'the PPL program should have 6 days');
    await a.screen("TAB='train';NAV=[]",'.hero');
    is(await a.value("document.querySelectorAll('.weeks button').length"),0,lang+': the week strip has nothing to tap');
    is(await a.value(heroDay),[0,1],lang+': a fresh week recommends D1');

    /* D1 */
    await p.click('.hero .btn.primary');await p.waitForTimeout(150);
    await a.value(FINISH);
    is(await a.value(heroDay),[1,1],lang+': after Push A the recommended day is Pull A');

    /* "Another day": D5 instead. Done days are not offered. */
    await p.click('#otherday');await p.waitForTimeout(150);
    is(await a.value("[...document.querySelectorAll('#scrim [data-day]')].map(b=>+b.dataset.day)"),[1,2,3,4,5],lang+': Another day lists the open days only');
    await p.click('#scrim [data-day="4"]');await p.waitForTimeout(150);
    is(await a.value("ST.draft&&ST.draft.dayIdx"),4,lang+': the chosen day opens in the logger');
    await a.value(FINISH);
    is(await a.value(heroDay),[2,1],lang+': after Push A and Pull B the recommended day is Legs A');

    /* D2 after D5: still week 1, three days done in that order. */
    await a.value("(beginDay(ST.mesos.find(m=>m.active),1,1),1)");
    await a.value(FINISH);
    is(await a.value("(function(){const m=ST.mesos.find(x=>x.active);return{w:mesoWeek(m),done:m.days.map((d,i)=>dayDone(m,1,i))}})()"),
      {w:1,done:[true,true,false,false,true,false]},lang+': D1 → D5 → D2 counts three days of week 1');

    /* The rest of the week, then week 2 by itself. */
    for(const d of [2,3,5]){await a.value("(beginDay(ST.mesos.find(m=>m.active),"+d+",1),1)");await a.value(FINISH)}
    await p.reload({waitUntil:'load'});await p.waitForTimeout(700);
    await a.screen("TAB='train';NAV=[]",'.hero');
    is(await a.value("mesoWeek(ST.mesos.find(m=>m.active))"),2,lang+': all six days done moves the plan to week 2, after a reload too');
    is(await a.value(heroDay),[0,2],lang+': and week 2 starts with D1 again');

    if(!a.clean())console.log('errors: '+a.errors.join(' | '));
    is(a.clean(),true,lang+': nothing threw');
    await a.close();
  }
  /* Where a change for a muscle goes after a session: the session that will
     really train it next. PPL: chest is trained on D1 (Push A) and D4 (Push B).
     Worked out by hand: D1 done, D4 open → D4 this week; D4 done BEFORE D1 →
     no chest day left this week → D1 next week. By index it was D4 this week,
     a day already trained. */
  {
    const a=await boot({lang:'uk',seed:'none',state:"activateMeso(programMeso('ppl6',null,6));"+WC_ANSWERED});
    const nx=await a.value("(function(){const m=ST.mesos.find(x=>x.active),k='chest';"+
      "const chk=function(c){if(!c)throw new Error('the PPL program should train chest on D1 and D4 only')};"+
      "chk(m.days.map((d,i)=>muscleSlots(m,i,k).length>0).join()==='true,false,false,true,false,false');"+
      "const run=d=>{beginDay(m,d,1);ST.draft.entries.forEach(en=>en.sets.forEach(s=>{s.w=40;s.reps=10;s.rir=2;s.done=true}));commitSession(ST.draft,{now:Date.now()})};"+
      "run(0);const a=nextMuscleDay(m,k,1,0);"+
      "ST.sessions=ST.sessions.filter(s=>s.mesoId!==m.id);run(3);run(0);const b=nextMuscleDay(m,k,1,0);"+
      "return{a,b}})()");
    is(nx.a,{week:1,day:3},'D1 done, D4 open: the next chest session is D4 this week');
    is(nx.b,{week:2,day:0},'D4 done before D1: the next chest session is D1 next week, not D4 again');
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
