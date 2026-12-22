/* OVERHUMAN — the legs after cardio and today's budget on the Sport day card, in the running app
   (Ivan, 21 Dec: «Окей, тоді так і робимо» — B variant 1, C variant 2; domain in test/day-budget.test.js).

   The lifter fixture (Upper Heavy 5 movements, Lower Heavy 3, Upper Light 4; week 4 of 4), D1
   trained this morning 06:30–07:30, a run yesterday 18:40 of 78 min and 14 km at effort 7 —
   Load 7's rate, 100 an hour (train-load.js, Foster 2001): 78/60 × 100 = 130, over 100 on a run →
   48 h (S43). It ended at 19:58, so the legs are ready tomorrow at 19:58 → "~20:00".
   Next in order is D2 Lower; its legs are in the run's window, so D3 Upper Light is recommended.

   30 nights of baseline (HRV 49–62, resting HR 47–53, sleep 6 h 55 – 7 h 55), and last night
   HRV 41 (under the lowest of the 30), sleep 5 h 50 (under 6 h), resting HR 51 (inside its band):
   2 points → one set fewer on each compound of Upper Light.

     node test/brain-day-card.test.js                                                     */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};

const DAILY=`(function(){ST.daily=ST.daily||{};const hv=[52,58,55,61,49,56,60,54,57,53,59,55,50,62,56,54,58,57,51,55,60,53,56,59,52,57,55,61,54,56];
for(let i=1;i<=30;i++){const d=addDays(today(),-i);ST.daily[d]={hrv:hv[i-1],rhr:[48,51,50,53,49,52,50,47,51,50][i%10],sleep:{total:445+((i*37)%60)-30}}}
ST.daily[today()]={hrv:41,rhr:51,sleep:{total:350}};})();`;
const RUN=`ST.activities=(ST.activities||[]).concat([{id:'a_run1',type:'run',date:addDays(today(),-1),t:'18:40',dur:78,dist:14,rpe:7,source:'manual'}]);`;
const D1=`(function(){const m=ST.mesos.find(x=>x.active);beginDay(m,0,4);ST.draft.date=addDays(today(),-2);ST.draft.started=new Date(addDays(today(),-2)+'T06:30:00').getTime();
ST.draft.entries.forEach(en=>en.sets.forEach(s=>{s.w=s.w||40;s.reps=10;s.rir=2;s.done=true}));commitSession(ST.draft,{now:new Date(addDays(today(),-2)+'T07:30:00').getTime()});ST.draft=null;NAV=[];})();`;

(async()=>{
  for(const lang of ['uk','en']){
    const a=await boot({lang,seed:'lifter',clock:'2026-12-21T09:30:00',state:DAILY+RUN+D1});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const p=a.page;
    await a.screen("TAB='train';NAV=[]",'.hero');
    must(await a.value("(function(){const m=ST.mesos.find(x=>x.active);return mesoWeek(m)===4&&weekRecDay(m,4).day===2})()"),'the fixture should recommend D3 in week 4');

    /* B1: why the day moved, with the run's figures. */
    const why=await a.value("document.querySelector('#legswhy')&&document.querySelector('#legswhy').textContent");
    is(!!why&&['18:40','14','78','130','~20:00','Upper Light','Lower Heavy'].every(x=>why.indexOf(x)>=0),true,lang+': the day card says Upper Light, not Lower Heavy, with the run of 18:40 · 14 km · 78 min · Load 130, legs ready ~20:00');
    is(await a.value("!!document.querySelector('#legswhy .k-info')"),true,lang+': the Load has its (i)');
    is(await a.value("!!document.querySelector('#recwhy')"),false,lang+': the old one-line reason is not said twice');

    /* C: the row, its sheet, and the answer. */
    const row=await a.value("document.querySelector('#budrow')&&document.querySelector('#budrow').textContent");
    /* Upper Light in week 4: pulldown 5, incline press 4, lateral raise 6, shrug 5 = 20. Sets are added a
       WEEK since audit TL3 (RP: "2s or mix of 1-2: add 1 set next week"): chest and back each get +1 a week
       on the first of their two days (bench, row), the second day's add is already given, so the pulldown
       and the incline press keep week 2's 5 and 4 (they were 7 and 6 when every session added one).
       Two points take one set off each compound: 18 of 20, 18 / 20 = 90 %. */
    is(!!row&&/18/.test(row)&&/20/.test(row)&&/90/.test(row),true,lang+': the row says 90 % · 18 of 20 sets (Upper Light 5 + 4 + 6 + 5, one fewer on the pulldown and the incline press)');
    await p.click('#budrow');await p.waitForTimeout(250);
    is(await a.value("['#bud_plan','#bud_take'].every(s=>!!document.querySelector('#scrim '+s))&&document.querySelectorAll('#budrows .budline').length"),3,lang+': the sheet lists HRV, sleep and resting HR, with both choices');
    is(await a.value("!!document.querySelector('#budrows .k-info')"),true,lang+': HRV has its (i)');
    await p.click('#bud_take');await p.waitForTimeout(250);
    is(await a.value("(function(){const d=ST.learn.dec['budget:'+today()];return d&&[d.choice,d.pts,d.at>0]})()"),['take',2,true],lang+': "Take" is kept as the person\'s decision with its time');

    /* It survives a real reload. */
    await p.reload({waitUntil:'load'});await p.waitForTimeout(800);
    await a.screen("TAB='train';NAV=[]",'#budrow');
    is(await a.value("ST.learn.dec['budget:'+today()].choice"),'take',lang+': after a reload the decision is still there');

    /* Start the recommended day: one set fewer on the two compounds, never written back into the plan. */
    await a.value("(function(){const m=ST.mesos.find(x=>x.active);startDay(m.id,2,4);return 1})()");
    await p.waitForTimeout(250);
    const got=await a.value("(function(){const m=ST.mesos.find(x=>x.active),d=ST.draft;return{sets:d.entries.filter(en=>!en.wc).map(en=>en.sets.filter(s=>!s.warm).length),"+
      "plan:m.days[2].slots.map((sl,si)=>plannedSets(m,2,si,4)),back:routineChanges(d).filter(c=>c.t==='sets').length}})()");
    is(got.sets.reduce((s,n)=>s+n,0),got.plan.reduce((s,n)=>s+n,0)-2,lang+': the workout starts with 2 working sets fewer than the plan ('+JSON.stringify(got)+')');
    is(got.back,0,lang+': and the finish has no set count to write back');
    await a.value("(ST.draft=null,save(),NAV=[],1)");

    /* B2: start the leg day anyway. */
    await a.screen("TAB='train';NAV=[]",'.hero');
    await a.value("(function(){const m=ST.mesos.find(x=>x.active);startDay(m.id,1,4);return 1})()");await p.waitForTimeout(300);
    is(await a.value("['#legs_plan','#legs_rir','#legs_other'].every(s=>!!document.querySelector('#scrim '+s))&&document.querySelectorAll('#legsrows .budline').length"),2,
      lang+': starting Lower asks first, with the squat and the Romanian deadlift, and Another day');
    is(await a.value("!ST.draft"),true,lang+': nothing is started before the answer');
    await p.click('#legs_rir');await p.waitForTimeout(300);
    const L=await a.value("(function(){const d=ST.draft;return{dec:ST.learn.dec['legs:'+today()].choice,"+
      "rows:d.entries.filter(en=>!en.wc).map(en=>[en.exId,en.tgtPlan?[en.tgtPlan.reps-en.tgt.reps,en.tgt.rir-en.tgtPlan.rir,en.tgt.w===en.tgtPlan.w]:null])}})()");
    is(L.dec,'rir',lang+': "Lighter legs" is kept as the decision');
    is(L.rows,[['s_back_squat',[1,1,true]],['s_romanian_deadlift',[1,1,true]],['s_standing_calf_raise',null]],lang+': the two compounds 1 rep fewer, 1 more in reserve, same weight; the calf raise as planned');
    is(a.errors,[],lang+': no page errors');
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('ERROR '+e.stack);process.exit(1)});
