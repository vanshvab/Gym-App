/* OVERHUMAN — today's budget inside a workout that is already running (Ivan, 24 Dec, over the picture he approved:
   «показувати за будь-якого старту. Один рядок, не блокує старт, раз на день», «У рядку відразу покажи причину»,
   «виконані підходи ніколи не зникають, прибираються лише невиконані робочі, розминкові лишаються. Дія має
   скасовуватися одним дотиком»).

   The same lifter as test/brain-day-card.test.js: Upper Light in week 4 is pulldown 5, incline press 4,
   lateral raise 6, shrug 5 = 20 sets; HRV 41 under the lowest of 30 nights and 5 h 50 of sleep = 2 points =
   one set fewer on each compound, so 18 of 20 before anything is ticked. With all 5 pulldown sets done
   there is nothing left to take there, only 1 of the incline press: 19 of 20.

     node test/ready-line.test.js                                                          */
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


const SETS="ST.draft.entries.filter(en=>!en.wc).map(en=>[en.sets.filter(s=>!s.warm).length,en.sets.filter(s=>s.warm).length,en.sets.filter(s=>s.done).length])";
/* The whole workout; `tgtPlan` emptied by Undo (a value, never deleted) is the same as none. */
const WHOLE="JSON.stringify([ST.draft.entries,ST.draft.plan],(k,v)=>k==='tgtPlan'&&v===null?undefined:v)";
const TG="ST.draft.entries.filter(en=>!en.wc).map(en=>[en.tgt.w,en.tgt.reps,en.tgt.rir,en.tgt.lo])";
const START="(function(){const m=ST.mesos.find(x=>x.active);beginDay(m,2,4);return !!ST.draft})()";
const txt=s=>"(function(){const e=document.querySelector('"+s+"');return e?e.innerText.replace(/\\s+/g,' '):''})()";
(async()=>{
  for(const lang of ['uk','en']){
    const uk=lang==='uk';
    const a=await boot({lang,seed:'lifter',clock:'2026-12-21T09:30:00',state:DAILY+D1});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const p=a.page;
    await a.screen("TAB='train';NAV=[]",'.hero');
    is(await a.value(START),true,lang+': the workout starts at once, nothing asked first');
    await a.screen("NAV=[{screen:'log',params:{}}]",'.exblock');
    must(await a.value("(function(){const n="+SETS+".map(x=>x[0]);return n.join()==='5,4,6,5'})()"),'Upper Light should be 5+4+6+5');
    const row=await a.value(txt('#readyrow'));
    is([/90 %/.test(row),/18/.test(row)&&/20/.test(row),row.includes(uk?'HRV і сон нижче твоєї норми':'HRV and sleep under your usual')],[true,true,true],lang+': one row: 90 %, 18 of 20, and why ('+row+')');
    is(await a.value("(function(){const r=document.querySelector('#readyrow').getBoundingClientRect(),e=document.querySelector('.exblock').getBoundingClientRect();return r.bottom<=e.top&&r.height<=64})()"),true,lang+': it is one low row above the first movement');

    /* Mid-workout: all of the pulldown and one set of the press are done. */
    await a.value("(function(){const e=ST.draft.entries.filter(en=>!en.wc);e[0].sets.forEach(s=>{s.w=50;s.reps=10;s.done=true});const w=e[1].sets.filter(s=>!s.warm)[0];w.w=40;w.reps=9;w.done=true;save();render();return 1})()");
    const before=await a.value(SETS), whole=await a.value(WHOLE), tg=await a.value(TG);
    is(/19/.test(await a.value(txt('#readyrow'))),true,lang+': with the pulldown done only one set can still come off: 19 of 20');
    await p.click('#readyrow');await p.waitForTimeout(250);
    const sh=await a.value(txt('#scrim .sheet'));
    is(sh.includes(uk?'У базових ще й на 1 повтор менше і запас +1, вага та сама':'On the main lifts also 1 rep fewer and 1 more in reserve, the weight stays'),true,lang+': the sheet says the lighter reps before anything is taken');
    is([sh.includes(uk?'Зроблені сети й розминка лишаються':'Sets you have done and the warm-up stay'),/D\)|рівень|level/.test(sh)],[true,false],lang+': the sheet says what stays, and no evidence letter');
    is(await a.value("document.querySelector('#budhow').innerText.trim().split(/[.!?](\\s|$)/).filter(x=>x&&x.trim()).length"),1,lang+': how it counts is one sentence');
    await p.click('#budhow .k-info');await p.waitForTimeout(250);
    is((await a.value(txt('#scrim .sheet'))).includes(uk?'це наше правило, а не доведена формула':'this is our rule, not a proven formula'),true,lang+': its (i) says in words that this is our rule');
    await p.click('#scrim .backlink');await p.waitForTimeout(250);
    await p.click('#bud_take');await p.waitForTimeout(300);
    const after=await a.value(SETS);
    is(after,before.map((x,i)=>i===1?[x[0]-1,x[1],x[2]]:x),lang+': only one set not done yet came off the press; done sets and warm-ups stay');
    /* Two signals: the press, the one main lift still open, also goes 1 rep down with 1 more in reserve; the pulldown is done and stays. */
    must(tg[1][1]-1>=tg[1][3],'the press should have a rep to give: '+JSON.stringify(tg));
    is(await a.value(TG),tg.map((x,i)=>i===1?[x[0],x[1]-1,x[2]+1,x[3]]:x),lang+': two signals: 1 rep fewer and 1 more in reserve on the press, the same weight');
    is((await a.value(txt('#readyon'))).includes(uk?'на 1 сет менше, запас +1':'1 set fewer, 1 more rep in reserve'),true,lang+': the line says both');
    is(await a.value("[!!document.querySelector('#readyrow'),!!document.querySelector('#readyon')]"),[false,true],lang+': the row turns into its line with Undo');
    is(await a.value("routineChanges(ST.draft).filter(c=>c.t==='sets').length"),0,lang+': the finish has no set count to write back');

    await p.reload({waitUntil:'load'});await p.waitForTimeout(800);
    await a.screen("NAV=[{screen:'log',params:{}}]",'#readyundo');
    await p.click('#readyundo');await p.waitForTimeout(300);
    is(await a.value(WHOLE)===whole,true,lang+': after a reload one tap gives everything back exactly as it was');
    is(await a.value("[!!document.querySelector('#readyrow'),!!document.querySelector('#readyon'),ST.learn.dec['budget:'+today()].choice]"),[false,false,'plan'],lang+': answered once, it does not ask again');
    await a.value("(ST.draft=null,save(),"+START+")");
    await a.screen("NAV=[{screen:'log',params:{}}]",'.exblock');
    is(await a.value("!!document.querySelector('#readyrow')"),false,lang+': nor in a second workout that day');

    /* A second plan workout after an unanswered first one: once a day too. */
    await a.value("(ST.draft=null,delete ST.learn.dec['budget:'+today()],save(),"+START+")");
    await a.screen("NAV=[{screen:'log',params:{}}]",'#readyrow');
    await a.value("(ST.sessions.push(Object.assign({},ST.sessions[ST.sessions.length-1],{id:'s_today',date:today(),mesoId:ST.draft.mesoId})),save(),render(),1)");
    is(await a.value("!!document.querySelector('#readyrow')"),false,lang+': a plan workout already saved today, left without an answer, was today\'s one time');
    await a.value("(ST.sessions=ST.sessions.filter(s=>s.id!=='s_today'),save(),render(),1)");

    /* The week at RIR 0 and a movement that keeps RIR 1 (catalogue floor: a barbell that can pin the lifter). */
    await a.value("(function(){const m=ST.mesos.find(x=>x.active);m.rirs=[3,2,1,0];m.days[2].slots[1].exId='s_bench_press';ST.draft=null;save();return "+START+"})()");
    await a.screen("NAV=[{screen:'log',params:{}}]",'#readyrow');
    is(await a.value("[rirFor(ST.mesos.find(x=>x.active),4),ST.draft.entries.filter(en=>!en.wc)[1].tgt.rir]"),[0,1],lang+': the week is RIR 0 and the bench press RIR 1, on purpose');
    await p.click('#readyrow');await p.waitForTimeout(250);
    const n=await a.value(txt('#budnotes'));
    is(/RIR 0/.test(n)&&/RIR 1/.test(n)&&n.includes(uk?'Жим штанги лежачи':'Bench Press'),true,lang+': the sheet says why ('+n+')');
    await a.value("(closeSheet(),1)");

    /* A high resting pulse is said as high: it used to read "resting pulse under your usual". */
    await a.value("(ST.daily[today()].rhr=62,save(),NAV=[{screen:'log',params:{}}],render(),1)");await p.waitForTimeout(200);
    is((await a.value(txt('#readyrow'))).includes(uk?'пульс спокою вище твоєї норми':'resting pulse over your usual'),true,lang+': a high resting pulse is over the usual, not under it');

    /* One signal: the lighter reps, taken and undone. */
    await a.value("(ST.daily[today()]={hrv:41,rhr:51,sleep:{total:440}},ST.draft=null,save(),"+START+")");
    await a.screen("NAV=[{screen:'log',params:{}}]",'#readyrow');
    const T="ST.draft.entries.filter(en=>!en.wc).map(en=>[en.tgt.w,en.tgt.reps,en.tgt.rir])", t0=await a.value(T);
    await p.click('#readyrow');await p.waitForTimeout(250);await p.click('#bud_take');await p.waitForTimeout(300);
    is(await a.value(T),t0.map((x,i)=>i<2?[x[0],x[1]-1,x[2]+1]:x),lang+': one signal: 1 rep fewer and 1 more in reserve on the two main lifts');
    await p.click('#readyundo');await p.waitForTimeout(300);
    is(await a.value(T),t0,lang+': Undo puts the targets back');
    is(a.errors,[],lang+': no page errors');
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('ERROR '+e.stack);process.exit(1)});
