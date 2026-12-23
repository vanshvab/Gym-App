/* OVERHUMAN — cardio and the muscles it leaves recovering (B1 2.5, Task P2)

   Spec: docs/redesign/load-model.md 2.5 (source: Sporer & Wenger 2003 —
   leg strength down at 4 and 8 h after cycling, back by 24 h; bench press
   unchanged). The table the expected values below come from, by hand:

     bike, spin, run, treadmill, hike, walk, ski, snowboard
        → quads, hams, glutes, calves
          Load 20 to under 50 → 8 h · 50 to 100 → 24 h · over 100 → 48 h
          (48 h for run and hike only; any other leg sport stays at 24 h)
     swim → back, sdelt, fdelt, triceps, chest
          Load 30 to 60 → 8 h · over 60 → 24 h

   Each activity carries a Load through its effort only (RPE 7 = 100 an hour,
   train-load.js section 2.1, Foster 2001), so a Load of L is L/100 hours of
   it: the Load is set by the duration, the expectation by the table.

     node test/cardio-rest.test.js                                         */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js',
  'domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
  'domain/activities.js','domain/stations.js','domain/gyms.js','domain/avoid.js','domain/programs.js','domain/rebuild.js','domain/coach.js','domain/swap.js','domain/recovery.js',
  'domain/week-flow.js','domain/soreness.js','domain/thresholds.js','domain/train-load.js','domain/cardio-rest.js',
  'domain/deload.js','domain/learn.js','domain/learn-obs.js','domain/muscle-rest.js','domain/day-ready.js'];

function boot(skip){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,RegExp,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    Intl,navigator:{languages:['uk-UA']},sheet(){},$:()=>null,tr:s=>s,esc:s=>String(s),closeSheet(){},render(){},
    api:async()=>null,signedIn:()=>false,toast(){}};
  vm.createContext(ctx);
  const src=FILES.filter(f=>f!==skip).map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v}};',ctx);
  return ctx.__api;
}

let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function ok(c,label){if(!c)throw new Error(label||'assertion failed')}
function is(got,want,label){if(JSON.stringify(got)!==JSON.stringify(want))throw new Error((label||'')+' got '+JSON.stringify(got)+', want '+JSON.stringify(want))}

const H=3600e3, pad=n=>String(n).padStart(2,'0');
const NOW=new Date(2026,11,10,18,0).getTime();      /* 10 Dec 2026, 18:00 local */
const LEGS=['calves','glutes','hams','quads'], UPPER=['back','chest','fdelt','sdelt','triceps'];
/* An activity of Load L that ended `ago` hours before NOW. */
function act(type,L,ago,o){
  const min=L/100*60, start=new Date(NOW-ago*H-min*60000);
  return Object.assign({id:type+L+'_'+ago,type,date:start.getFullYear()+'-'+pad(start.getMonth()+1)+'-'+pad(start.getDate()),
    t:pad(start.getHours())+':'+pad(start.getMinutes()),dur:min,rpe:7},o||{});
}
function fresh(A,acts){A.ST=A.blank();A.ST.sessions=[];A.ST.mesos=[];A.ST.activities=acts||[];return A.ST}
const tiredAt=(A,acts,ago)=>{fresh(A,acts);return Object.keys(A.cardioTired(NOW)).sort()};

const A=boot();

t('the Load is the one train-load.js gives (the fixture\'s own premise)',()=>{
  fresh(A);
  const L=A.loadOfAct(act('run',30,6)).load;
  ok(Math.abs(L-30)<1e-9,'Load '+L);
  is(A.loadOfAct(act('run',30,6)).src,'rpe');
});
t('a run of 30 ended 6 h ago: legs recovering; 9 h ago: nothing (window 8 h)',()=>{
  is(tiredAt(A,[act('run',30,6)]),LEGS);
  is(tiredAt(A,[act('run',30,9)]),[]);
});
t('Load 60: recovering at 20 h, clear at 25 h (window 24 h)',()=>{
  is(tiredAt(A,[act('run',60,20)]),LEGS);
  is(tiredAt(A,[act('run',60,25)]),[]);
});
t('a run of 120: still recovering at 40 h (48 h), clear at 49 h',()=>{
  is(tiredAt(A,[act('run',120,40)]),LEGS);
  is(tiredAt(A,[act('run',120,49)]),[]);
});
t('a hike over 100 reaches 48 h too; a ride, a treadmill run, a ski day over 100 stop at 24 h',()=>{
  is(tiredAt(A,[act('hike',150,40)]),LEGS);
  is(tiredAt(A,[act('bike',120,23)]),LEGS,'bike 120 at 23 h');
  is(tiredAt(A,[act('bike',120,25)]),[],'bike 120 at 25 h — 48 h is run and hike only');
  is(tiredAt(A,[act('treadmill',120,25)]),[]);
  is(tiredAt(A,[act('ski',120,25)]),[]);
});
t('swim 40: back, delts, triceps, chest at 6 h, nothing in the legs; swim 70 at 20 h; swim 25 nothing',()=>{
  is(tiredAt(A,[act('swim',40,6)]),UPPER);
  is(tiredAt(A,[act('swim',40,9)]),[]);
  is(tiredAt(A,[act('swim',70,20)]),UPPER);
  is(tiredAt(A,[act('swim',25,1)]),[]);
});
t('the bounds: legs 19 nothing, 20 → 8 h, 50 → 24 h, 100 → 24 h even on a run; swim 29 nothing, 30 → 8 h, 60 → 8 h',()=>{
  const h=A.cardioRestH;
  is([h('run',19),h('run',20),h('run',49.9),h('run',50),h('run',100),h('run',100.1)],[0,8,8,24,24,48]);
  is([h('swim',29.9),h('swim',30),h('swim',60),h('swim',60.1)],[0,8,8,24]);
  is([h('strength',200),h('other',200),h('run',null),h('run',0)],[0,0,0,0]);
});
t('load 15 says nothing; a gym session from the watch is not cardio; "other" is not mapped',()=>{
  is(tiredAt(A,[act('run',15,1)]),[]);
  is(tiredAt(A,[act('strength',80,2)]),[]);
  is(tiredAt(A,[act('other',80,2)]),[]);
});
t('an activity with no Load source (no pulse, no effort) is left out, never guessed',()=>{
  const a=act('run',60,2);delete a.rpe;
  is(tiredAt(A,[a]),[]);
});
t('an activity that has not ended by `now` is not counted yet; the window starts at its end, not its start',()=>{
  /* 3-hour hike of Load 300 (48 h), started 50 h ago → ended 47 h ago: still recovering */
  is(tiredAt(A,[act('hike',300,47)]),LEGS);
  fresh(A,[act('run',30,-1)]);
  is(Object.keys(A.cardioTired(NOW)),[],'a run ending after now');
});
t('two activities: each muscle keeps the window that ends last, and says which activity',()=>{
  fresh(A,[act('run',30,6),act('bike',60,10)]);
  const c=A.cardioTired(NOW);
  is(c.quads.act,'bike60_10');
  is(c.quads.until,NOW-10*H+24*H);
  ok(Math.abs(c.quads.load-60)<1e-9);
});
t('no time of day: the activity is taken to start at noon',()=>{
  const a=act('run',30,0);a.date='2026-12-10';delete a.t;     /* 12:00 + 18 min → ends 12:18, 5.7 h before 18:00 */
  is(tiredAt(A,[a]),LEGS);
  a.date='2026-12-09';
  is(tiredAt(A,[a]),[]);
});

/* ---------- muscleTiredness(): the new reason, and nothing else moved ---------- */
const id=n=>A.CAT.find(e=>e.name===n).id;
const S=(w,reps,rir)=>({w,reps,rir:rir==null?'':rir,done:true,warm:false,fail:rir===0});
function gym(B,hoursAgo,names){
  const ended=NOW-hoursAgo*H, d=new Date(ended);
  return{id:'g'+hoursAgo,date:B.iso(d),started:ended-3600e3,ended,entries:names.map(n=>({exId:B.CAT.find(e=>e.name===n).id,sets:[S(60,10,2),S(60,10,2)]}))};
}
t('no activities: muscleTiredness is exactly what it was without this file',()=>{
  const B0=boot('domain/cardio-rest.js');
  const cases=[[],[gym(A,10,['Dumbbell Bench Press'])],[gym(A,30,['Back Squat']),gym(A,70,['Lat Pulldown'])]];
  cases.forEach((ss,i)=>{
    [A,B0].forEach(B=>{fresh(B);B.ST.sessions=JSON.parse(JSON.stringify(ss))});
    is(A.muscleTiredness(NOW),B0.muscleTiredness(NOW),'case '+i);
  });
  /* and the independent expectation for case 1: chest trained 10 h ago, under 48 h */
  fresh(A);A.ST.sessions=[gym(A,10,['Dumbbell Bench Press'])];
  is(A.muscleTiredness(NOW).chest,'hours');
  is(A.muscleTiredness(NOW).quads,undefined);
});
t('a run yesterday: the legs are "cardio"; a muscle the gym already tired keeps its own reason',()=>{
  fresh(A,[act('run',60,12)]);
  A.ST.sessions=[gym(A,10,['Leg Extension'])];
  const m=A.muscleTiredness(NOW);
  is(m.quads,'hours','quads trained 10 h ago keep "hours"');
  is([m.hams,m.glutes,m.calves],['cardio','cardio','cardio']);
  is(m.chest,undefined);
});
t('weekRecDay steers away from a legs day the morning after a long run',()=>{
  fresh(A,[act('run',120,14)]);
  const m=A.newMeso({name:'UL',weeks:4,goal:'bulk',days:[
    {name:'Legs',slots:[{exId:id('Back Squat'),sets:3}]},
    {name:'Upper',slots:[{exId:id('Dumbbell Bench Press'),sets:3}]}]});
  A.activateMeso(m);
  const r=A.weekRecDay(m,1,NOW);
  is([r.day,r.passed],[1,0]);
  ok(r.because.indexOf('quads')>=0,'because: '+JSON.stringify(r.because));
  fresh(A,[]);A.ST.mesos=[m];
  is(A.weekRecDay(m,1,NOW).day,0,'with no run the plan order stands');
});

/* ---------- learning: a break right after cardio weighs half ---------- */
function block(B){
  const id=n=>B.CAT.find(e=>e.name===n).id;
  const m=B.newMeso({name:'Block 1',weeks:5,goal:'bulk',days:[
    {name:'A',slots:[{exId:id('Dumbbell Bench Press'),sets:3,repLow:6,repHigh:10},{exId:id('Cable Fly'),sets:2,repLow:12,repHigh:20},{exId:id('Lat Pulldown'),sets:3}]},
    {name:'B',slots:[{exId:id('Incline Dumbbell Press'),sets:3},{exId:id('Seated Cable Row'),sets:3}]}]});
  B.activateMeso(m);
  let n=0;
  const run=(week,day,sets,fb)=>{
    const d={id:'s'+(++n),date:B.addDays(B.today(),-120+n),started:Date.now(),mesoId:m.id,week,dayIdx:day,dayName:'x',fb:fb||{},
      entries:m.days[day].slots.map(sl=>{const e=B.exById(sl.exId),rows=sets[e.name];
        const rec=!!(m.mus[e.pri[0]]&&m.mus[e.pri[0]].rec==='due');
        return{exId:sl.exId,rec,sets:(rows||[]).map(r=>S(r[0],r[1],r[2]))}})};
    B.ST.draft=d;return{d,report:B.commitSession(d).report};
  };
  const dayA=(w,reps,rir)=>run(w,0,{'Dumbbell Bench Press':[[30,reps,rir],[30,reps,rir],[30,reps,rir]],'Cable Fly':[[15,15,3],[15,15,3]],'Lat Pulldown':[[60,10,3],[60,10,3],[60,10,3]]},{chest:{sore:1,pump:1},back:{sore:1,pump:1}});
  const dayB=(w,reps,rir)=>run(w,1,{'Incline Dumbbell Press':[[26,reps,rir],[26,reps,rir],[26,reps,rir]],'Seated Cable Row':[[60,10,3],[60,10,3],[60,10,3]]},{});
  dayA(1,10,3);dayB(1,10,3);dayA(2,8,0);
  const r=dayB(2,8,0);
  return{m,broke:r.d,row:r.report.find(x=>x.k==='chest')};
}
/* The session that broke starts at T0; the activity ends `ago` hours before. */
function breakAfter(type,L,ago){
  const B=boot(); fresh(B);
  const k=block(B);
  is(k.row.why,'mrv','the fixture did not reach the local-MRV rule');
  const s=B.ST.sessions.find(x=>x.id===k.broke.id), T0=new Date(s.date+'T09:00:00').getTime();
  s.started=T0;
  if(type){
    const min=L/100*60, st=new Date(T0-ago*H-min*60000);
    B.ST.activities=[{id:'c1',type,date:B.iso(st),t:pad(st.getHours())+':'+pad(st.getMinutes()),dur:min,rpe:7}];
  }
  return B.learnMRV('chest').obs.find(o=>o.kind==='break');
}
t('a chest break 4 h after a swim of 40 weighs half, as after a bad night',()=>{
  const br=breakAfter('swim',40,4);
  is([br.w,br.cardio,br.bad],[0.5,true,false]);
});
t('the same break with no cardio, after a run (legs only), or 10 h after the swim weighs 1',()=>{
  is([breakAfter(null).w,breakAfter(null).cardio],[1,false]);
  is(breakAfter('run',40,4).w,1,'a run does not tire the chest');
  is(breakAfter('swim',40,10).w,1,'past the 8 h window');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
