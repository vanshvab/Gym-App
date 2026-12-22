/* OVERHUMAN — a finished workout keeps what the plan asked for

   A plan said four sets of 8–12; three were done and one movement was skipped.
   Saving threw the plan's side away, so neither the lifter nor a coach
   could ever see "planned 4, did 3" again (docs/team/specs/coach-accounts.md
   5.2; order approved by Ivan, 22 Dec: «ок»).

   Through the running app on the real 6-day library program (P_PPL6): the
   expected list is read off the program's own slots, not off the session.

     node test/session-keeps-plan.test.js                                 */
const {boot,must}=require('./probe.js');

let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};

const FILL="ST.draft.entries.forEach(en=>en.sets.forEach(s=>{s.w=s.w||40;s.reps=10;s.rir=2;s.done=true}));";
const PLAN="ST.mesos.find(x=>x.active).days[0].slots.map(s=>({exId:s.exId,sets:s.ws[0],lo:s.repLow,hi:s.repHigh}))";
const KEPT="(ST.sessions[0].rx||[]).map(p=>({exId:p.exId,sets:p.sets,lo:p.lo,hi:p.hi}))";
/* each entry done: its movement, the sets done, and the planned movement its row points at */
const LINKS="ST.sessions[0].entries.filter(e=>!e.wc).map(e=>[e.exId,e.sets.filter(s=>!s.warm).length,e.rx==null?null:ST.sessions[0].rx[e.rx].exId])";

(async()=>{
  const a=await boot({lang:'en',seed:'none',state:"activateMeso(programMeso('ppl6',null,6));"});
  if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const p=a.page;
  const plan=await a.value(PLAN);
  must(plan.length>=4&&plan[0].sets>=2&&plan.every(x=>x.sets>0&&x.lo>0&&x.hi>=x.lo),'the program day should have four movements with sets and reps, got '+JSON.stringify(plan));

  /* One set short on the first, the second swapped, the third skipped, one added in the gym. */
  const ids=await a.value("(function(){const m=ST.mesos.find(x=>x.active);beginDay(m,0,1);"+FILL+
    "const d=ST.draft,by=i=>d.entries.find(e=>e.src===i);"+
    "const live=by(0).sets.filter(s=>!s.warm);live[live.length-1].done=false;"+
    "by(2).sets.forEach(s=>{s.done=false});"+
    "const used=d.entries.map(e=>e.exId), free=CAT.filter(e=>used.indexOf(e.id)<0&&exTrack(e)==='wr').map(e=>e.id);"+
    "const e1=by(1);e1.was=e1.exId;e1.exId=free[0];"+
    "d.entries.push({exId:free[1],src:null,sets:[{w:20,reps:10,rir:2,done:true}],note:'',rest:null,tgt:{}});"+
    "const rir=by(0).tgt.rir;commitSession(d,{now:Date.now()});save();return{swap:free[0],add:free[1],rir}})()");
  must(ids.rir!=null,'the first movement should have a reserve target in week 1');

  is(await a.value(KEPT),plan,'the whole planned day is kept: every movement, its sets and its reps, the skipped one too');
  is(await a.value("ST.sessions[0].rx&&ST.sessions[0].rx[0].rir"),ids.rir,'and the reps in reserve it asked for');
  const want=plan.map((x,i)=>i===0?[x.exId,x.sets-1,x.exId]:i===1?[ids.swap,x.sets,x.exId]:[x.exId,x.sets,x.exId])
    .filter((_,i)=>i!==2).concat([[ids.add,1,null]]);
  is(await a.value(LINKS),want,'planned beside done: one set short, a swap points at the movement it replaced, an added one at nothing');

  await p.reload({waitUntil:'load'});await p.waitForTimeout(700);
  is([await a.value(KEPT),await a.value(LINKS)],[plan,want],'the same after the app is reopened');

  /* The workout corrected on a second phone (a set taken off, stamped as the edit screen stamps it): the
     newer list of exercises wins whole, and the plan's side comes along, whichever copy is merged into which. */
  const merged=await a.value("(function(){const mine=JSON.parse(JSON.stringify(ST)),b=JSON.parse(JSON.stringify(ST));"+
    "b.sessions[0].entries.find(e=>e.rx===0).sets.pop();b.sessions[0].at=stampAt();"+
    "return [syncMerge(mine,b),syncMerge(b,mine)].map(s=>[s.sessions.length,(s.sessions[0].rx||[]).map(r=>r.sets),s.sessions[0].entries.filter(e=>!e.wc).map(e=>[e.sets.filter(x=>!x.warm).length,e.rx==null?null:e.rx])])})()");
  const side=[1,plan.map(x=>x.sets),want.map((x,i)=>[i===0?x[1]-1:x[1],i===0?0:i===1?1:x[2]?i+1:null])];
  is(merged,[side,side],'corrected on a second phone and synced: the correction and the plan are both there');

  /* The backup file (More > Data > Export). */
  const file=await p.evaluate(async()=>{let blob=null;const was=URL.createObjectURL;URL.createObjectURL=b=>{blob=b;return'blob:x'};
    try{exportData()}finally{URL.createObjectURL=was} return blob?await blob.text():'{}'});
  is(((JSON.parse(file).sessions||[{}])[0].rx||[]).map(r=>({exId:r.exId,sets:r.sets,lo:r.lo,hi:r.hi})),plan,'the backup file carries it');

  /* The lifter edits the plan later: the workout already done still says what it was asked that day. */
  await a.value("(function(){const s=ST.mesos.find(x=>x.active).days[0].slots[0];s.ws=s.ws.map(()=>9);s.repLow=1;save();return 1})()");
  is(await a.value(KEPT),plan,'a later change of the plan does not rewrite what was asked that day');

  /* A workout begun before the update: its snapshot has no reps. Nothing is guessed. */
  await a.value("(function(){const m=ST.mesos.find(x=>x.active);beginDay(m,1,1);"+FILL+
    "ST.draft.plan.forEach(r=>{['lo','hi','rir','sec'].forEach(k=>{delete r[k]})});commitSession(ST.draft,{now:Date.now()});save();return 1})()");
  is(await a.value("(function(){const s=ST.sessions.find(x=>x.dayIdx===1);return s.rx.every(r=>r.sets>0&&r.lo===null&&r.hi===null&&r.rir===null)})()"),true,
    'a workout begun before the update saves, with its reps unknown rather than invented');

  /* An empty workout was asked for nothing. */
  await a.value("(function(){ST.draft={id:uid(),date:today(),started:Date.now(),mesoId:null,week:0,dayIdx:0,fb:{},entries:[{exId:'"+ids.add+"',src:null,sets:[{w:20,reps:10,rir:2,done:true}],tgt:{}}],plan:planSnapshot([]),fin:{}};"+
    "window.__id=ST.draft.id;commitSession(ST.draft,{now:Date.now()});save();return 1})()");
  is(await a.value("(function(){const s=ST.sessions.find(x=>x.id===window.__id);return[!!s,'rx' in s,'plan' in s]})()"),[true,false,false],'an empty workout has no plan to keep');

  is(a.clean(),true,'no page errors');
  await a.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
