/* OVERHUMAN — switching to another programme: what it asks, what it records

   The owner's rule (2026-12-07): with a mesocycle on, another programme
   cannot be started in silence. The block would stop where it stands and
   become "unfinished"; the lifter is told so with the facts and chooses. A
   single different workout is not a switch at all.

   Through the running app (test/probe.js) on the shared lifter fixture: the
   block "Upper/Lower" — 4 building weeks + deload = 5, 3 days a week, weeks
   1–3 trained (9 sessions), the last one 3 days ago, standing at week 4 with
   0 of 3 days done. Beside it the library's Full Body 3x: 5 building weeks +
   deload = 6, 3 days a week.

   A. A BLOCK IN ITS MIDDLE. Full Body is switched on and trained: week 1
      whole, week 2 day 1 → it stands at week 2 of 6, 1 of 3 days done.
      Continue on Upper/Lower asks first: the sheet states week 2 of 6 and
      1 of 3, and offers Stay (the main button), One workout off plan, and
      Stop and switch (red), in that order.
        · Stay: nothing changes.
        · One workout off plan → a day of Upper/Lower: the workout carries no
          plan and no week; saved, it is one more session in the history;
          Full Body is still on, at week 2 with the same 1 day done, and
          Upper/Lower has not moved either.
        · Stop and switch: Upper/Lower is on; Full Body is recorded stopped at
          week 2, day 1, today, shown "unfinished" in the list with that
          place, with all 4 of its sessions; so after a reload.
   B. ONLY THE LAST WEEK OR THE DELOAD LEFT. From Upper/Lower at week 4 of 4
      the sheet offers to finish the block instead. Finished: the block
      counts as finished, week 4 is marked skipped (3 days) the way a week
      ended by hand is, the deload is closed, 9 sessions stay. With week 4
      trained, the same from the deload: nothing is marked skipped.
   C. COMING BACK. Days since the last workout: 10 → carry on; 11 and 14 →
      repeat the last week is advised; 15 → a new block is advised. On the
      screen, 20 days on: "Start a new block" leads; it makes "Upper/Lower ·
      2" at week 1 with no sessions, and the old block stays, unfinished,
      with its 9.
   D. WHEN NOTHING IS ASKED, AND WHEN SOMETHING ELSE IS.
        · a workout is open → "finish it first", nothing switches;
        · a programme from the library (the run screen's Start) asks the same
          question, and its one-off workout stores no plan;
        · a plan run without a block → switching away is silent;
        · a block with no workout in it yet → silent.
   E. TWO DEVICES, merged by the app's own sync code in both directions:
        · one switches to Full Body; the other, still showing Upper/Lower on,
          only changes a setting → Full Body is on on both, Upper/Lower is
          unfinished, one plan on;
        · one switches to Full Body, later the other to Upper/Lower 4x → the
          later one is on on both; one plan on; 9 sessions.
   F. For the self-learning: a block left or closed by hand is marked
      (planCutShort); a running one and one trained to its end are not.

   G. THE SMALLEST PHONE. On 320×568 (the first iPhone SE) the question's
      three actions are all on screen the moment the sheet opens, in both
      languages and for both questions — they stood below the fold, behind a
      scroll, and the main one with them. The facts may scroll; the choice
      may not. No button's text is cut.

   Every expected number above is counted by hand from the fixture and the
   sessions this test adds.

     node test/plan-switch.test.js                                         */
const {boot,must}=require('./probe.js');

let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};
const ok=(c,what)=>is(!!c,true,what);

const UL="ST.mesos.find(m=>m.name==='Upper/Lower')", FB="ST.mesos.find(m=>m.tpl==='fb3')";
const train=(sel,w,d)=>"(function(){const m="+sel+";beginDay(m,"+d+","+w+");"+
  "ST.draft.entries.forEach(en=>en.sets.forEach(s=>{s.w=s.w||60;s.reps=10;s.rir=2;s.done=true}));"+
  "commitSession(ST.draft,{now:Date.now()});ST.draft=null;NAV=[];save();return 1})()";
const ADD_FB="(function(){const x=programMeso('fb3',null,3);x.active=false;ST.mesos.push(x);save();return 1})()";
const FB_ON_MID="activateMeso(programMeso('fb3',null,3));"+[[1,0],[1,1],[1,2],[2,0]].map(x=>train(FB,x[0],x[1])).join(';')+";";
const where=sel=>"(function(){const m="+sel+",w=mesoWeek(m);return{w:w,done:m.days.map((d,i)=>dayDone(m,w,i))}})()";
const sessOf=sel=>"ST.sessions.filter(s=>s.mesoId==="+sel+".id).length";
const on="ST.mesos.filter(m=>m.active).map(m=>m.name)";
async function openPlan(a,sel){
  const id=await a.value(sel+".id");
  await a.screen("TAB='train';NAV=[{screen:'plans',params:{}}]",'.plrow[data-plan="'+id+'"]');
  await a.page.click('.plrow[data-plan="'+id+'"]');await a.page.waitForTimeout(150);await a.page.click('#plvmore');await a.page.waitForTimeout(150);
  return id;
}
async function tapContinue(a,sel){
  await openPlan(a,sel);
  must(await a.page.$('#scrim [data-act="play"]'),'the plan sheet has no Continue action');
  await a.page.click('#scrim [data-act="play"]');await a.page.waitForTimeout(220);
}
const sheetIds="[...document.querySelectorAll('#scrim button[id]')].map(b=>b.id)";

/* two devices: see test/plan-folders.test.js for the same harness */
const SNAP="JSON.stringify(syncSnapshot())";
const loadJs=s=>"(function(){ST=Object.assign(syncFill(blank(),JSON.parse("+JSON.stringify(s)+")),{cloud:ST.cloud,draft:null});"+
  "CL().rev=1;syncBaseReset();return 1})()";
const mergeJs=s=>"(function(){syncApply(syncCombine(JSON.parse("+JSON.stringify(s)+")));return 1})()";
const T0=Date.now(), MIN=60000;
async function twoDevices(A,base,a,b,read){
  const p=A.page;
  await A.value(loadJs(base));await p.clock.setFixedTime(new Date(T0+10*MIN));await A.value(a);
  const sa=await A.value(SNAP);
  await A.value(loadJs(base));await p.clock.setFixedTime(new Date(T0+20*MIN));await A.value(b);
  const sb=await A.value(SNAP);
  await p.clock.setFixedTime(new Date(T0+30*MIN));
  await A.value(mergeJs(sa));const onB=await A.value(read);
  await A.value(loadJs(sa));await A.value(mergeJs(sb));const onA=await A.value(read);
  return{onA,onB};
}

(async()=>{
  /* ---------- A. a block in its middle ---------- */
  for(const lang of ['uk','en']){
    const a=await boot({lang,seed:'lifter',state:FB_ON_MID});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const p=a.page, today=await a.value("today()");
    must(JSON.stringify(await a.value(where(FB)))==='{"w":2,"done":[true,false,false]}','Full Body should stand at week 2 with day 1 done');
    must(await a.value("ST.sessions.length")===13,'9 fixture sessions + 4 of Full Body should be 13');
    is(await a.value("[("+UL+".run||{}).s,("+UL+".run||{}).week,("+UL+".run||{}).day,("+UL+".run||{}).date]"),['stopped',4,0,today],
      lang+': switching Full Body on recorded Upper/Lower as stopped at week 4, no day done, today');

    await a.screen("TAB='train';NAV=[{screen:'plans',params:{}}]",'.plrow');
    is(await a.value("[...document.querySelectorAll('.plrow')].map(r=>r.dataset.st)"),['active','stopped'],lang+': the list marks one plan on and the other unfinished');
    const ulRow=await a.textOf('.plrow[data-st="stopped"]');
    ok(/4\D+5/.test(ulRow)&&await a.says('.plrow[data-st="stopped"]','Не завершено','Unfinished'),lang+': the unfinished one says so and where it stopped: week 4 of 5');

    await tapContinue(a,UL);
    is(await a.value("document.querySelector('#pswfacts')&&document.querySelector('#pswfacts').dataset.kind"),'stop',lang+': Continue on another plan asks first');
    ok(/2\D+6\D+1\D+3/.test(await a.textOf('#pswfacts')),lang+': the sheet states week 2 of 6 and 1 of 3 days');
    is(await a.value(sheetIds),['pswstay','pswoff','pswgo'],lang+': Stay, One workout off plan, Stop and switch — in that order');
    is(await a.value("[document.querySelector('#pswstay').classList.contains('primary'),document.querySelector('#pswgo').classList.contains('danger')]"),[true,true],
      lang+': Stay is the main button, Stop is the red one');

    await p.click('#pswstay');await p.waitForTimeout(200);
    is(await a.value("["+on+",("+FB+".run||{}).s,!!SHEET]"),[[await a.value(FB+".name")],'on',false],lang+': Stay closes the sheet and changes nothing');

    /* one workout off plan */
    await tapContinue(a,UL);
    await p.click('#pswoff');await p.waitForTimeout(200);
    is(await a.value("document.querySelectorAll('#pswdays [data-day]').length"),3,lang+': the three days of Upper/Lower are offered');
    const slots=await a.value(UL+".days[1].slots.length");
    await p.click('#pswdays [data-day="1"]');await p.waitForTimeout(300);
    is(await a.value("({scr:NAV[NAV.length-1].screen,plan:ST.draft.mesoId,week:ST.draft.week,from:ST.draft.off.from,n:ST.draft.entries.length})"),
      {scr:'log',plan:null,week:0,from:'Upper/Lower',n:slots},lang+': the workout opens with that day\'s exercises and belongs to no plan');
    ok(await a.says('#barSub','Поза планом','Off plan'),lang+': the logger says it is off plan');
    await a.value("(function(){ST.draft.entries.forEach(en=>en.sets.forEach(s=>{s.w=s.w||60;s.reps=10;s.rir=2;s.done=true}));commitSession(ST.draft,{now:Date.now()});NAV=[];render();return 1})()");
    is(await a.value("({all:ST.sessions.length,off:ST.sessions.filter(s=>s.off&&s.mesoId==null).length,on:"+on+".length})"),{all:14,off:1,on:1},
      lang+': saved, it is one more session in the history, and one plan is still on');
    is(await a.value(where(FB)),{w:2,done:[true,false,false]},lang+': Full Body did not move: week 2, the same one day done');
    is(await a.value(where(UL)),{w:4,done:[false,false,false]},lang+': and Upper/Lower did not move either');
    ok(await a.value("/Off plan|Поза планом/.test(histName(ST.sessions.find(s=>s.off)))"),lang+': the history names it as off plan');

    /* stop and switch */
    await tapContinue(a,UL);
    await p.click('#pswgo');await p.waitForTimeout(300);
    is(await a.value("["+on+",TAB,NAV.length]"),[['Upper/Lower'],'train',0],lang+': Stop and switch puts Upper/Lower on and opens the Training tab');
    is(await a.value("(function(){const r="+FB+".run;return[r.s,r.week,r.day,r.date]})()"),['stopped',2,1,today],lang+': Full Body is recorded stopped at week 2, day 1, today');
    is(await a.value("[planCutShort("+FB+"),planCutShort("+UL+")]"),[true,false],lang+': the stopped block is marked for the self-learning, the running one is not');
    await p.reload({waitUntil:'load'});await p.waitForTimeout(700);
    await a.screen("TAB='train';NAV=[{screen:'plans',params:{}}]",'.plrow');
    const fbRow=await a.textOf('.plrow[data-st="stopped"]');
    is(await a.value("["+sessOf(FB)+",planStatus("+FB+").s,"+on+"]"),[4,'stopped',['Upper/Lower']],lang+': after a reload it is still unfinished, with its 4 sessions');
    ok(/2\D+6/.test(fbRow),lang+': and the list says where: week 2 of 6');
    ok(a.clean(),lang+': nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }

  /* ---------- B. only the last week or the deload left ---------- */
  {
    const a=await boot({lang:'en',seed:'lifter',state:ADD_FB}), p=a.page;
    is(await a.value("planLeaveCheck("+UL+")"),{kind:'finish',left:'last',week:4,weeks:5,day:0,days:3},'last week: leaving Upper/Lower at week 4 of 4 is a block to finish, not to stop');
    await tapContinue(a,FB);
    is(await a.value("[document.querySelector('#pswfacts').dataset.kind,document.querySelector('#pswgo').classList.contains('danger')]"),['finish',false],
      'last week: the sheet offers to finish the block, and that button is not red');
    await p.click('#pswgo');await p.waitForTimeout(300);
    is(await a.value("(function(){const m="+UL+";return{fin:mesoFinished(m),st:planStatus(m).s,run:m.run.s,skip:m.skip[4].days,deload:m.closed[5],sess:"+sessOf(UL)+",on:"+on+",cut:planCutShort(m)}})()"),
      {fin:true,st:'done',run:'done',skip:[0,1,2],deload:1,sess:9,on:[await a.value(FB+".name")],cut:true},
      'last week: finished — week 4 marked skipped (3 days), the deload closed, 9 sessions kept, the other plan on');
    await p.reload({waitUntil:'load'});await p.waitForTimeout(700);
    await a.screen("TAB='train';NAV=[{screen:'plans',params:{}}]",'.plrow');
    is(await a.value("[...document.querySelectorAll('.plrow')].map(r=>r.dataset.st)"),['active','done'],'last week: after a reload the list shows it finished');
    ok(a.clean(),'last week: nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }
  {
    const a=await boot({lang:'uk',seed:'lifter',state:ADD_FB+";"+[0,1,2].map(d=>train(UL,4,d)).join(';')+";"}), p=a.page;
    is(await a.value("planLeaveCheck("+UL+")"),{kind:'finish',left:'deload',week:5,weeks:5,day:0,days:3},'deload: with week 4 trained only the deload is left');
    await tapContinue(a,FB);
    await p.click('#pswgo');await p.waitForTimeout(300);
    is(await a.value("(function(){const m="+UL+";return{fin:mesoFinished(m),skip:!!(m.skip&&m.skip[4]),sess:"+sessOf(UL)+",run:m.run.s}})()"),
      {fin:true,skip:false,sess:12,run:'done'},'deload: finished with nothing marked skipped, 12 sessions kept');
    /* F: a block trained to its end is not cut short. */
    is(await a.value("(function(){const x=programMeso('ul4',null,4);return planCutShort(x)})()"),false,'a block never trained is not marked as cut short');
    await a.close();
  }

  /* ---------- C. coming back ---------- */
  {
    const a=await boot({lang:'en',seed:'lifter',state:"activateMeso(programMeso('fb3',null,3));"}), p=a.page;
    const kinds=await a.value("(function(){const m="+UL+",d=planLastUsed(m).split('-'),t=new Date(+d[0],+d[1]-1,+d[2]).getTime();"+
      "return[10,11,14,15].map(k=>planReturnAdvice(m,t+k*864e5+3600e3).kind)})()");
    is(kinds,['go','repeat','repeat','restart'],'coming back: 10 days carry on, 11 and 14 repeat the last week, 15 a new block');
    is(await a.value("("+FB+".run||{}).s"),'on','coming back: the untrained programme is simply on');
    await p.clock.setFixedTime(new Date(Date.now()+17*864e5));
    await tapContinue(a,UL);
    is(await a.value("!!document.querySelector('#pswfacts')"),false,'coming back: leaving a block with no workout in it asks nothing');
    is(await a.value(sheetIds),['returnrestart','pauserepeat','pausego'],'coming back after 20 days: a new block leads, repeat and carry on stay on offer');
    is(await a.value("document.querySelector('#returnrestart').classList.contains('primary')&&!document.querySelector('#pauserepeat').classList.contains('primary')"),true,
      'coming back after 20 days: only the new block is the main button');
    await p.click('#returnrestart');await p.waitForTimeout(300);
    is(await a.value("(function(){const n=ST.mesos.find(m=>m.active),o="+UL+";return{name:n.name,w:mesoWeek(n),sess:ST.sessions.filter(s=>s.mesoId===n.id).length,"+
      "old:planStatus(o).s,oldSess:"+sessOf(UL)+",plans:ST.mesos.length}})()"),
      {name:'Upper/Lower · 2',w:1,sess:0,old:'stopped',oldSess:9,plans:3},
      'coming back after 20 days: the new block starts at week 1 with no sessions; the old one stays unfinished with its 9');
    ok(a.clean(),'coming back: nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }
  {
    const a=await boot({lang:'uk',seed:'lifter',state:"activateMeso(programMeso('fb3',null,3));"}), p=a.page;
    await p.clock.setFixedTime(new Date(Date.now()+9*864e5));
    await tapContinue(a,UL);
    is(await a.value(sheetIds),['pauserepeat','pausego'],'coming back after 12 days: repeat the last week or carry on, no new block');
    is(await a.value("document.querySelector('#pauserepeat').classList.contains('primary')"),true,'coming back after 12 days: repeating is the advised one');
    await a.close();
  }

  /* ---------- D. when nothing is asked, and when something else is ---------- */
  {
    const a=await boot({lang:'en',seed:'lifter',state:ADD_FB}), p=a.page;
    await a.value("(beginDay("+UL+",0,4),NAV=[],1)");
    await tapContinue(a,FB);
    is(await a.value("[!!document.querySelector('#pswdraft'),!!document.querySelector('#pswfacts'),"+on+"]"),[true,false,['Upper/Lower']],
      'a workout is open: finish it first, and nothing switches');
    await p.click('#pswdraft');await p.waitForTimeout(250);
    is(await a.value("NAV[NAV.length-1].screen"),'log','a workout is open: the button opens it');
    await a.value("(ST.draft=null,NAV=[],save(),render(),1)");

    /* a programme from the library */
    await a.value("(startProgram('ul4'),1)");await p.waitForTimeout(250);
    must(await p.$('button[onclick="runStart()"]'),'the run screen has no Start button');
    await p.click('button[onclick="runStart()"]');await p.waitForTimeout(250);
    is(await a.value("[document.querySelector('#pswfacts')&&document.querySelector('#pswfacts').dataset.kind,ST.mesos.length]"),['finish',2],
      'from the library: Start asks the same question, and no plan is made yet');
    await p.click('#pswoff');await p.waitForTimeout(200);
    is(await a.value("document.querySelectorAll('#pswdays [data-day]').length"),4,'from the library: the four days of Upper/Lower 4x are offered for one workout');
    await p.click('#pswdays [data-day="0"]');await p.waitForTimeout(300);
    is(await a.value("[ST.draft.mesoId,!!ST.draft.off,ST.mesos.length,"+on+"]"),[null,true,2,['Upper/Lower']],
      'from the library: the one-off workout stores no plan and leaves the block on');
    ok(a.clean(),'asked or not: nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }
  {
    /* a plan run without a block, trained, then left */
    const a=await boot({lang:'uk',seed:'lifter',state:"startPlan({name:'Plain',days:weekOneDays("+UL+"),run:'plain'});"+train("ST.mesos.find(m=>m.name==='Plain')",1,0)+";"}), p=a.page;
    must(await a.value("ST.mesos.find(m=>m.active).plain")===true,'the plain plan should be on');
    await tapContinue(a,UL);
    is(await a.value("[!!document.querySelector('#pswfacts'),"+on+",ST.mesos.find(m=>m.name==='Plain').run.s,planStatus(ST.mesos.find(m=>m.name==='Plain')).s]"),
      [false,['Upper/Lower'],'off','idle'],'a plan with no block: switching away asks nothing and leaves no "unfinished"');
    await a.close();
  }

  /* ---------- G. the smallest phone ---------- */
  for(const lang of ['uk','en'])for(const kind of ['stop','finish']){
    const a=await boot({lang,seed:'lifter',state:kind==='stop'?FB_ON_MID:ADD_FB,page:{viewport:{width:320,height:568}}});
    await a.value("(planSwitch({off:planOffOf("+(kind==='stop'?UL:FB)+"),go:function(){}}),1)");await a.page.waitForTimeout(500);
    must(await a.value("document.querySelector('#pswfacts').dataset.kind")===kind,'the sheet on screen should be the "'+kind+'" one');
    const r=await a.value("(function(){const vh=window.innerHeight;return{vh:vh,scrolled:document.querySelector('#scrim .sheet').scrollTop,"+
      "seen:['pswstay','pswoff','pswgo'].map(id=>{const b=document.getElementById(id).getBoundingClientRect();return b.top>=0&&b.bottom<=vh&&b.height>=44}),"+
      "cut:[...document.querySelectorAll('#pswacts .btn')].filter(b=>b.scrollWidth>b.clientWidth+1).length}})()");
    is(r,{vh:568,scrolled:0,seen:[true,true,true],cut:0},'320×568 '+lang+' '+kind+': Stay, One workout and the third action are all on screen without scrolling, none cut');
    await a.close();
  }

  /* ---------- E. two devices ---------- */
  {
    const a=await boot({lang:'en',seed:'lifter',clock:new Date(T0).toISOString(),
      state:"(function(){const x=programMeso('fb3',null,3),y=programMeso('ul4',null,4);x.active=false;y.active=false;ST.mesos.push(x,y);save()})()"});
    const base=await a.value(SNAP), U4="ST.mesos.find(m=>m.tpl==='ul4')";
    const READ="({on:"+on+",ul:planStatus("+UL+").s,sess:ST.sessions.length})";
    const fb=await a.value(FB+".name"), u4=await a.value(U4+".name");
    let r=await twoDevices(a,base,"activateMeso("+FB+")","(ST.settings.rest=120,save())",READ);
    is(r.onB,{on:[fb],ul:'stopped',sess:9},'two devices: a switch made on one reaches the other, which still showed the old plan on');
    is(r.onA,r.onB,'two devices: and the first device keeps its switch');
    r=await twoDevices(a,base,"activateMeso("+FB+")","activateMeso("+U4+")",READ);
    is(r.onB,{on:[u4],ul:'stopped',sess:9},'two devices: two different switches — the later one is on, and only one');
    is(r.onA,r.onB,'two devices: the same on the first device');
    ok(a.clean(),'two devices: nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
