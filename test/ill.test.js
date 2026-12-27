/* "I'm ill" for the gym: the plan waits, coming back is easier, and the block stays whole.

   Ivan, 15 Dec (docs/team/queue.md, core promise 4): an illness pauses progression, proposes rest and then an easier first
   week, each accepted by the person. 26 Dec, to the mock-up: «Це ок до поки він його не ламає».

   Before: five days ill changed nothing in the gym; the squat was asked for 115 × 11 after 115 × 10, and two weaker
   workouts after it became the muscle's limit.

   Expected values, by hand from the agreed numbers (a tenth less weight, the same reps, two thirds of the sets):
     bench 90 → 81, on 2.5 kg plates 80 · row 85 → 76.5 → 77.5 · press 52.5 → 47.25 → 47.5; sets 6,6,5,5,5 → 4,4,3,3,3 (27 → 17).
   Through the running app, with a real reload. */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};
const T0='2026-12-21T09:30:00', M="const m=ST.mesos.find(x=>x.active);";
const ev=(a,js)=>a.value('(function(){'+M+js+'})()');
const PLAN="return{n:m.weeks,w:mesoWeek(m),rir:m.rirs.slice(0,m.weeks),ws:m.days.map(d=>d.slots.map(s=>s.ws.slice(0,m.weeks))),dl:m.days.map((d,i)=>d.slots.map((s,k)=>plannedSets(m,i,k,totalWeeks(m))))}";
const DRAFT="return ST.draft&&ST.draft.entries.filter(e=>e.src!=null&&!e.wc).map(e=>[e.tgt.w,e.sets.filter(s=>!s.warm).length])";
const third=n=>Math.max(1,Math.round(n*2/3));
async function open(lang,state){
  const a=await boot({lang:lang||'en',seed:'lifter',clock:T0,state:state||''});
  if(!a){console.log('SKIP: playwright is not installed here');console.log('0 passed, 0 failed');process.exit(0)}
  must(await ev(a,"return mesoWeek(m)===4&&m.weeks===4&&!m.plain&&m.days.every((d,i)=>!dayDone(m,4,i))"),'week 4 of 4, none of its days trained');
  await a.value("(TAB='train',NAV=[],render(),1)");return a;
}
const later=async(a,d)=>{await a.page.clock.setFixedTime(new Date(Date.parse(T0)+d*864e5));await a.value('(render(),1)')};
const click=async(a,s)=>{await a.page.click(s);await a.page.waitForTimeout(200)};
const reload=async a=>{await a.page.reload({waitUntil:'load'});await a.page.waitForTimeout(700)};
/* Finish the running workout with every set done as asked. */
const FIN="const d=ST.draft;d.entries.forEach(e=>e.sets.forEach(s=>{s.done=true;if(!s.warm){s.w=e.tgt.w||s.w;s.reps=e.tgt.reps||10;s.rir=5}}));const r=commitSession(d);return r.report";

(async()=>{
  for(const lang of ['uk','en']){
    const a=await open(lang), was=await ev(a,PLAN);
    await click(a,'#illrow button');
    is(await a.value("[!!illNow(),!!document.querySelector('#illcard'),!!document.querySelector('#illrow')]"),[true,true,false],lang+': one tap marks it and the rest card stands in place of the day');
    await later(a,9);
    is([await ev(a,PLAN),await ev(a,"return weekOverdue(m,4)"),await a.value("!!document.querySelector('#overduecard')")],[was,0,false],lang+': nine days ill, the plan has not moved and nothing says it is late');
    await later(a,5);await reload(a);await a.value("(TAB='train',NAV=[],render(),1)");
    await click(a,'#illbetter');
    is(await ev(a,PLAN),was,lang+': the question on screen changes nothing');
    await a.value('(closeSheet(),1)');
    is(await a.value('!!illNow()'),true,lang+': closed without an answer, the illness still stands');
    await click(a,'#illbetter');
    is(await a.value("document.querySelectorAll('#illrows .k-row').length"),5,lang+': the sheet lists the next workout');
    await click(a,'#ill_light');await reload(a);
    const now=await ev(a,PLAN);
    is([now.n,now.w],[5,4],lang+': the block is a week longer and stands at the easier week, kept after a reload');
    is(now.ws.map(d=>d.map(s=>[s[0],s[1],s[2],s[4]])),was.ws,lang+': every week of the block is there as it was, the easier one beside them');
    is(now.ws.map(d=>d.map(s=>s[3])),was.ws.map(d=>d.map(s=>third(s[3]))),lang+': the easier week has two thirds of the sets');
    is([now.rir.slice(0,3).concat(now.rir[4]),now.dl],[was.rir,was.dl],lang+': the reserve of each week and the deload are as they were');
    is(await a.value("ST.profile.events.map(e=>[e.kind,e.date,e.end])"),[['ill','2026-12-21','2026-12-26']],lang+': one record holds when it began and ended');
    await ev(a,"startDay(m.id,0,4);return 1");
    is((await ev(a,DRAFT)).slice(0,3),[[80,4],[77.5,4],[47.5,3]],lang+': bench 80, row 77.5, press 47.5, with fewer sets');
    is(a.errors,[],lang+': no page errors');
    await a.close();
  }

  /* the easier week trained, and what comes after it */
  let a=await open('en'), was=await ev(a,PLAN);
  await click(a,'#illrow button');await later(a,5);await click(a,'#illbetter');await click(a,'#ill_light');
  let plan=await ev(a,PLAN);
  await ev(a,"startDay(m.id,0,4);return 1");
  is(await ev(a,FIN),[],'an easier workout gives no verdict on the sets');
  is((await ev(a,PLAN)).ws,plan.ws,'and moves no set count of the plan');
  is(await ev(a,"return ST.sessions[0].entries.every(e=>e.lite===2)"),true,'its sets are marked as lighter on purpose');
  for(const d of [1,2]){await ev(a,"startDay(m.id,"+d+",4);return 1");await ev(a,FIN)}
  is(await ev(a,"return[mesoWeek(m),illLight(m,5)]"),[5,null],'its days done, the week the illness stopped is next and is not eased');
  is(await ev(a,"const g=suggestLoad('s_bench_press',m,5,{dayIdx:0,lo:6,hi:12});return g.w>=90"),true,'the bench goes on from the 90 kg before the illness, not from 80');
  await a.close();

  /* one to three days */
  a=await open('en');was=await ev(a,PLAN);
  await click(a,'#illrow button');await later(a,2);await click(a,'#illbetter');await click(a,'#ill_light');
  is(await ev(a,PLAN),was,'two days ill: the plan stays as it is');
  await ev(a,"startDay(m.id,0,4);return 1");
  is((await ev(a,DRAFT))[0],[80,4],'only the first workout is easier');
  is(await ev(a,"ST.draft.entries.filter(e=>e.src!=null)[0].sets.push({w:80,reps:10,rir:5,done:true,warm:false});return routineChanges(ST.draft).length"),0,'an added set there is not offered to the plan');
  await ev(a,FIN);await ev(a,"startDay(m.id,1,4);return 1");
  is((await ev(a,DRAFT))[0],[115,was.ws[1][0][3]],'the second is the plan again, squat 115 with all its sets');
  await a.close();

  /* as planned, and training while ill */
  a=await open('en');was=await ev(a,PLAN);
  await click(a,'#illrow button');
  await ev(a,"startDay(m.id,0,4);return 1");
  is(await a.value("[!!ST.draft,!!document.querySelector('#illasktrain')]"),[false,true],'Start from elsewhere asks first');
  await click(a,'#illasktrain');
  is(await a.value("[!!ST.draft,!!illNow()]"),[true,true],'training all the same starts it and the mark stays');
  await a.value("(closeSheet(),ST.draft=null,NAV=[],TAB='train',render(),1)");await later(a,5);await click(a,'#illbetter');await click(a,'#ill_plan');
  is([await ev(a,PLAN),await a.value('!!illNow()'),await ev(a,'return illLight(m,4)')],[was,false,null],'carry on as planned: nothing is eased and the plan is untouched');
  await a.close();

  /* a long one: the last workout was three days before, so 17 days in all */
  a=await open('en');was=await ev(a,PLAN);const old=await ev(a,'return m.id');
  await click(a,'#illrow button');await later(a,14);await click(a,'#illbetter');await click(a,'#ill_new');
  is(await ev(a,"return[m.id!=="+JSON.stringify(old)+",mesoWeek(m),!!planBackDue(m),plannedSets(m,0,0,1)===illPlanned(m,0,0,1)]"),[true,1,false,true],'a new block at week 1, its sets not cut again, and Start asks no second question');
  await ev(a,"startDay(m.id,0,1);return 1");
  is((await ev(a,DRAFT))[0][0],80,'its first week is a tenth lighter');
  is(await a.value("(function(){const m=ST.mesos.find(x=>x.id==="+JSON.stringify(old)+");return[m.weeks,m.days.map(d=>d.slots.map(s=>s.ws.slice(0,4)))]})()"),[4,was.ws],'the block left behind is as it was');
  await a.close();

  /* week 4 half done when the illness came; and a workout deleted after the block was moved */
  a=await open('en');
  await ev(a,"beginDay(m,0,4);return 1");await ev(a,FIN);
  was=await ev(a,PLAN);
  await a.value("(ST.profile.events=[{kind:'ill',date:addDays(today(),-5),end:null}],illEnd(illNow(),'light'),1)");
  let half=await ev(a,PLAN);
  is([half.ws[0].map(s=>s[3]),half.ws[1].map(s=>s[3])],[was.ws[0].map(s=>s[3]),was.ws[1].map(s=>third(s[3]))],'the day already trained keeps its sets, the open ones are eased');
  is(await ev(a,"return[dayDone(m,4,0),openDays(m,4)]"),[true,[1,2]],'and it stays done');
  await a.close();

  a=await boot({lang:'en',clock:T0,seed:'lifter'});
  is(await a.value(`(function(){ST.mesos=[];ST.sessions=[];const m=newMeso({name:'B',weeks:5,goal:'gain',startRIR:3,endRIR:0,days:[{name:'A',slots:[{exId:'s_bench_press',sets:4,lo:6,hi:12}]}]});ST.mesos.push(m);activateMeso(m);
    const go=(w,ago)=>{const s={id:'x'+w,date:addDays(today(),-ago),started:0,mesoId:m.id,week:w,dayIdx:0,fb:{chest:{sore:0,pump:0,load:0}},entries:[{exId:'s_bench_press',sets:Array.from({length:4},()=>({w:100,reps:10,rir:4,done:true}))}]};ST.sessions.unshift(s);applyFeedback(m,s)};
    go(1,14);const a0=JSON.stringify(m.days[0].slots[0].ws);go(2,7);const a1=JSON.stringify(m.days[0].slots[0].ws);
    illAddWeek(m,3);ST.sessions=ST.sessions.filter(s=>s.id!=='x2');feedbackForget('x2');
    const ws=m.days[0].slots[0].ws.slice();ws.splice(2,1);return[a0!==a1,JSON.stringify(ws.slice(0,5))===JSON.stringify(JSON.parse(a0).slice(0,5))]})()`),[true,true],'a workout deleted after the easier week was put in still takes back what it added');

  /* two weaker workouts after a short illness are not the muscle's limit */
  const limit=ill=>`(function(){ST.mesos=[];ST.sessions=[];ST.profile.events=${ill}?[{kind:'ill',date:addDays(today(),-14),end:addDays(today(),-9)}]:[];
    const m=newMeso({name:'B',weeks:6,goal:'gain',startRIR:3,endRIR:0,days:[{name:'A',slots:[{exId:'s_bench_press',sets:4,lo:6,hi:12}]}]});ST.mesos.push(m);activateMeso(m);
    const go=(w,ago,r,rir)=>{const s={id:uid(),date:addDays(today(),-ago),started:0,mesoId:m.id,week:w,dayIdx:0,fb:{},entries:[{exId:'s_bench_press',sets:Array.from({length:4},()=>({w:100,reps:r,rir:rir,done:true}))}]};ST.sessions.unshift(s);return applyFeedback(m,s).find(x=>x.k==='chest').why};
    go(1,15,8,2);return[go(2,7,7,0),go(3,0,6,0),m.mus.chest.mrv||0]})()`;
  is((await a.value(limit(0))).slice(0,2),['drop','mrv'],'with no illness two drops are the limit, as before');
  is(await a.value(limit(1)),['back','back',0],'after five days ill they are the illness');
  is(await a.value("(ST.profile.events=[{kind:'ill',date:addDays(today(),-3)}],[illNow(),illBackDates('2020-01-01',today()).length])"),[null,0],'a mark from before this change stops no plan');

  /* the other device: the later answer about the list wins whole, the end of the illness included */
  is(await a.value(`(function(){const A=JSON.parse(JSON.stringify(ST)),B=JSON.parse(JSON.stringify(ST)),k=syncPickKey(['profile','events']),d=today();
    A.profile.events=[{kind:'ill',date:d,note:'',end:null}];A.stamps=Object.assign({},A.stamps,{[k]:1000});
    B.profile.events=[{kind:'ill',date:d,note:'',end:d}];B.stamps=Object.assign({},B.stamps,{[k]:2000});
    return[syncMerge(A,B),syncMerge(B,A)].map(x=>x.profile.events.map(e=>e.end))})()`),[['2026-12-21'],['2026-12-21']],'ended on one device, it ends on the other');
  is(a.errors,[],'no page errors');
  await a.close();
  console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+(e&&e.stack||e));console.log(pass+' passed, '+(fail+1)+' failed');process.exit(1)});
