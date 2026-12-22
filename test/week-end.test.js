/* OVERHUMAN — ending a week by hand, skipped muscles, taking it back, the
   overdue reminder

   Decided with the owner (2026-12-06):
   · a week ends when every day is done, or by "End week" after a summary of
     what is skipped, with a confirmation;
   · a muscle whose session was skipped does not climb next week: it repeats
     this week's sets;
   · "Take the week back" works until the first set of the new week;
   · seven days into a week with days open, the home screen asks — and closes
     nothing by itself.

   Scenario on the real Full Body 3× program (programs.js P_FB3: every day
   trains every big muscle), through the running app:
     D1 and D2 trained with soreness/pump answers, so the engine adds sets to
     D2 for week 2; D3 skipped → End week → D2's week-2 sets for the muscles D3
     trains are back at week 1's; Take the week back → they are as the engine
     had them; the first set of week 2 makes the way back disappear.
   Expected numbers come from the plan as it stood before End week, read
   before the action, not from the function under test.

     node test/week-end.test.js                                            */
const {boot,must}=require('./probe.js');

let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};

/* Train day d of week 1 with every set done and the after-session answers:
   not sore, a fair pump — the answers that tell the engine to add a set. */
const TRAIN=d=>"(function(){const m=ST.mesos.find(x=>x.active);beginDay(m,"+d+",1);"+
  "ST.draft.entries.forEach(en=>{en.sets.forEach(s=>{s.w=s.w||40;s.reps=10;s.rir=2;s.done=true});"+
  "exById(en.exId).pri.forEach(k=>{ST.draft.fb[k]={sore:0,pump:1}})});"+
  "commitSession(ST.draft,{now:Date.now()});save();TAB='train';NAV=[];render();return 1})()";
/* D2's planned sets for week 1 and week 2, slot by slot, with each slot's muscles. */
const D2="(function(){const m=ST.mesos.find(x=>x.active);return m.days[1].slots.map((sl,si)=>({w1:plannedSets(m,1,si,1),w2:plannedSets(m,1,si,2),pri:exById(sl.exId).pri}))})()";
const D3MUS="(function(){const m=ST.mesos.find(x=>x.active),o={};m.days[2].slots.forEach(sl=>{const e=exById(sl.exId);if(exCountsVolume(e))e.pri.forEach(k=>{if(MUS[k])o[k]=1})});return Object.keys(o)})()";

(async()=>{
  for(const lang of ['uk','en']){
    const a=await boot({lang,seed:'none',state:"activateMeso(programMeso('fb3',null,3));"});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const p=a.page;
    await a.value(TRAIN(0));await a.value(TRAIN(1));
    const before=await a.value(D2), d3=await a.value(D3MUS);
    must(before.some(x=>x.w2>x.w1),'the engine added no set to D2 for week 2, so there is nothing for a skip to hold: '+JSON.stringify(before));

    /* The summary, then the confirmation. */
    await a.screen("TAB='train';NAV=[]",'#endweek');
    await p.click('#endweek');await p.waitForTimeout(150);
    is(await a.value("document.querySelector('#endsum').textContent.indexOf('D3')>=0"),true,lang+': the summary names the skipped day');
    is(await a.value("mesoWeek(ST.mesos.find(m=>m.active))"),1,lang+': nothing ends before the confirmation');
    await p.click('#endweekok');await p.waitForTimeout(150);

    const held=before.map(x=>x.pri.some(k=>d3.indexOf(k)>=0)?x.w1:x.w2);
    is(await a.value("mesoWeek(ST.mesos.find(m=>m.active))"),2,lang+': End week moves the plan to week 2');
    is((await a.value(D2)).map(x=>x.w2),held,lang+': muscles D3 trains repeat week 1\'s sets on D2 in week 2');
    is(await a.value("ST.mesos.find(m=>m.active).skip[1].days"),[2],lang+': the skipped day is kept on the plan, not read as zero sets');

    /* Take it back, after a reload: the engine's numbers return. */
    await p.reload({waitUntil:'load'});await p.waitForTimeout(700);
    await a.screen("TAB='train';NAV=[]",'#reopencard');
    await p.click('#reopencard .btn');await p.waitForTimeout(150);
    is(await a.value("mesoWeek(ST.mesos.find(m=>m.active))"),1,lang+': Take the week back returns to week 1');
    is((await a.value(D2)).map(x=>x.w2),before.map(x=>x.w2),lang+': and D2\'s week-2 sets are the engine\'s again');

    /* End it again and log one set of week 2: no way back any more. */
    await a.value("(endWeek(ST.mesos.find(m=>m.active),1),1)");
    await a.value("(function(){const m=ST.mesos.find(x=>x.active);beginDay(m,0,2);ST.draft.entries[0].sets[0].w=40;ST.draft.entries[0].sets[0].reps=10;ST.draft.entries[0].sets[0].done=true;save();return 1})()");
    is(await a.value("canReopenWeek(ST.mesos.find(m=>m.active))"),0,lang+': after the first set of week 2 the week cannot be taken back');
    await a.value("(ST.draft=null,save(),1)");

    if(!a.clean())console.log('errors: '+a.errors.join(' | '));
    is(a.clean(),true,lang+': nothing threw');
    await a.close();
  }

  /* Overdue: eight days after D1 with two days open, the card asks; the week stays. */
  {
    const a=await boot({lang:'uk',seed:'none',state:"activateMeso(programMeso('fb3',null,3));"});
    await a.value(TRAIN(0));
    await a.screen("TAB='train';NAV=[]",'.hero');
    is(await a.value("!!document.querySelector('#overduecard')"),false,'a week just begun shows no reminder');
    await a.page.clock.setFixedTime(new Date(Date.now()+8*864e5));
    await a.screen("TAB='train';NAV=[]",'#overduecard');
    is(await a.value("({w:mesoWeek(ST.mesos.find(m=>m.active)),t:document.querySelector('#overduecard b').textContent})"),
      {w:1,t:'Тиждень 1 триває 8 днів · не зроблено 2 тренування'},'eight days on: the card says so, and the week is still week 1');
    /* A tester, 21 Dec: "it is not clear how a week ends, the card comes again and again". Ended now, week 2 starts now:
       not late today, nor six days on; late again on the seventh. The way back is a card today, a plain button after. */
    const at=async days=>{await a.page.clock.setFixedTime(new Date(T0+days*864e5));await a.screen("TAB='train';NAV=[]",'.hero');
      return a.value("['#overduecard','#reopencard','#reopenweek'].map(s=>!!document.querySelector(s))")};
    const T0=await a.value('Date.now()');
    await a.page.click('#overduecard .btn:not(.primary)');await a.page.waitForTimeout(150);
    await a.page.click('#endweekok');await a.page.waitForTimeout(150);
    is(await at(0),[false,true,false],'week 1 ended by hand: week 2 is not late the same minute, and the week can be taken back');
    is(await at(6),[false,false,true],'six days on: no card at all, the way back is a button under the days');
    is(await at(8),[true,false,true],'eight days on with nothing done: the card asks about week 2');
    await a.page.click('#reopenweek');await a.page.waitForTimeout(150);
    is(await a.value("mesoWeek(ST.mesos.find(m=>m.active))"),1,'and the button takes week 1 back');
    /* A tester, 21 Dec: "adding a day to the plan is very hidden, it has to be on the main screen". */
    const n=await a.value("ST.mesos.find(m=>m.active).days.length");
    await a.page.click('#addday');await a.page.waitForTimeout(400);
    is(await a.value("[ST.mesos.find(m=>m.active).days.length,NAV.some(x=>x.screen==='mesoEdit'),NAV[NAV.length-1].screen]"),[n+1,true,'search'],'Add a day under the days makes one and asks for its first exercise');
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
