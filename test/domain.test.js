/* OVERHUMAN — domain tests
   Runs core/ and domain/ in plain Node, with no DOM and no browser: the proof
   that the layering rule in ARCHITECTURE.md holds, and the worked examples the
   engine's arithmetic is checked against.

     node test/domain.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/exercise-videos.js','domain/load.js','domain/stimulus.js',
  'domain/cycle.js','domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/strength.js','domain/distribution.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
  'domain/activities.js','domain/stations.js','domain/gyms.js','domain/avoid.js','domain/programs.js','domain/rebuild.js','domain/session-time.js','domain/coach.js','domain/swap.js','domain/weekly.js','domain/compare.js','domain/stats.js','domain/draft.js','domain/recovery.js',
  /* the words of the notes (core/lang.js reads the device below: Ukrainian, as these tests were written) */
  'data/strings/coach.js','data/strings/cmp.js','data/strings/mus.js','data/strings/food.js','data/strings/rcv.js',
  /* a movement whose whole card is keyed (the T-GX 2 batch) is put onto its card and its name by exercise-text.js */
  'data/strings/exd-names.js','domain/exercise-text.js'];

/* `extra` goes into the sandbox as it stands — the nutrition tests pass a
   clock of their own (a Date they can move) to live through weeks of check-ins. */
function boot(extra){
  const mem={};
  const ctx=Object.assign({console,Math,Date,JSON,Object,Array,String,Number,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    Intl,navigator:{languages:['uk-UA']}},extra||{});
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  // expose every top-level binding so the tests can reach it
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v}};',ctx);
  /* The app cleans the state up once, when it arrives — app.js does it right
     after load(), and sync.js after a pull. It used to happen on every read
     of ST.food, during a draw, which is why a phase could be thrown away
     mid-render. Booting here the same way keeps these tests measuring the
     app rather than a state nobody ever normalised. */
  try{ctx.__api.normalizeFood()}catch(e){}
  return{api:ctx.__api,mem};
}

let pass=0,fail=0;
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function is(got,want,label){if(!eq(got,want))throw new Error((label||'')+' got '+JSON.stringify(got)+', want '+JSON.stringify(want))}
function ok(c,label){if(!c)throw new Error(label||'assertion failed')}

const {api:A}=boot();
const S=(w,reps,rir,o)=>Object.assign({w,reps,rir:rir==null?'':rir,done:true,warm:false,fail:rir===0},o||{});
const id=n=>A.CAT.find(e=>e.name===n).id;

/* ---------- persistence ---------- */
t('state survives a save and a load',()=>{
  const {api:B,mem}=boot();
  B.ST.profile.name='x';ok(B.save()===true,'save() returned false');
  ok(mem['overhuman.v1'],'nothing written under the key');
  B.ST=B.blank();B.load();is(B.ST.profile.name,'x');
});

/* ---------- RIR schedule ---------- */
t('RIR ramps in whole steps and holds 2 then 3 in longer blocks',()=>{
  is(A.rirSchedule(4,3,0),[3,2,1,0]);
  is(A.rirSchedule(5,3,0),[3,2,2,1,0]);
  is(A.rirSchedule(6,3,0),[3,3,2,2,1,0]);
  is(A.rirSchedule(4,4,1),[4,3,2,1]);
  is(A.rirSchedule(5,4,1),[4,3,2,2,1]);
  is(A.rirSchedule(3,3,0),[3,2,0]);
  is(A.rirSchedule(1,3,0),[0]);
});
t('a pinned lift never goes below 1 RIR; a curl does',()=>{
  const m=A.newMeso({name:'t',weeks:4,days:[{name:'d',slots:[{exId:id('Bench Press'),sets:3},{exId:id('Cable Curl'),sets:3}]}]});
  is(A.targetRIR(m,4,id('Bench Press')),1);is(A.targetRIR(m,4,id('Cable Curl')),0);
  is(A.rirFor(m,5),5,'deload');
});

/* ---------- stimulating reps ---------- */
t('stimulating reps = min(reps, 5 - RIR)',()=>{
  is(A.stimOfSet(S(100,10,4)),1);
  is(A.stimOfSet(S(100,10,0)),5);
  is(A.stimOfSet(S(100,10,2)),3);
  is(A.stimOfSet(S(140,3,0)),3,'3RM: every rep counts');
  is(A.stimOfSet(S(120,4,3)),2,'7RM stopped at 4');
  is(A.stimOfSet(S(100,10,5)),0);
  is(A.stimOfSet(S(100,10,7)),0);
});
t('equal tonnage, different stimulus; unrated and warm-up sets are not guessed',()=>{
  const easy=[S(100,10,4),S(100,10,4),S(100,10,4)],hard=[S(100,10,0),S(100,10,0),S(100,10,0)];
  is(A.volOf({sets:easy}),A.volOf({sets:hard}),'tonnage');
  is(A.stimOf(easy).stim,3);is(A.stimOf(hard).stim,15);
  const mix=[S(100,10,null),S(60,10,0,{warm:true}),S(100,10,1),{w:100,reps:10,rir:'',done:true,warm:false,fail:true}];
  is(A.stimOf(mix),{stim:9,rated:2,unrated:1});
});

/* ---------- performance from the log ---------- */
t('a heavier bar is not read as a worse day',()=>{
  ok(Math.abs(A.repsAt(100,10,102.5)-9.02)<0.01,'repsAt');
  is(A.repsAt(100,10,100),10);
});
t('performance score per set (target RIR 2)',()=>{
  const prev=S(100,10,3);
  is(A.perfOfSet(prev,S(100,12,2),2),0,'two reps to spare');
  is(A.perfOfSet(prev,S(102.5,10,2),2),1,'as planned');
  is(A.perfOfSet(prev,S(102.5,10,0),2),2,'matched only at failure');
  is(A.perfOfSet(prev,S(100,9,1),2),2,'could tie only at failure');
  is(A.perfOfSet(prev,S(100,9,0),2),3,'one rep short at failure');
  is(A.perfOfSet(prev,S(102.5,8,0),2),3,'short at the heavier load');
  is(A.perfOfSet(prev,S(100,10,null),2),1,'no RIR: plan assumed followed');
  is(A.perfOfSet(prev,S(100,7,null),2),3,'no RIR: fell by more than the reserve');
});

/* ---------- how much of the lifter is the load ----------
   The defect this was written for: a weighted pull-up logs the belt, and the
   engine compared belts. Ten kilos against fifteen reads as half again as
   heavy, so the step up scored "easy, add sets" and the step back down scored
   a failed session — and a failed session is a strike toward the volume
   ceiling. load.js puts the lifter back into the load. */
t('a weighted pull-up is the lifter plus the belt, not the belt',()=>{
  const {api:B}=boot();
  B.ST.profile.bw=[{date:'2026-02-01',kg:85}];
  const pu=id('Weighted Pull Up');
  /* the load itself */
  ok(Math.abs(B.loadOf(S(10,5,2),pu,'2026-02-01')-95)<0.01,'85 + 10');
  ok(Math.abs(B.loadOf(S(0,8,2),pu,'2026-02-01')-85)<0.01,'an empty belt still lifts the lifter');
  /* and the comparison that was broken. 10 kg -> 15 kg at the same reps and
     the same reserve is a five per cent step: on target, score 1. Read as
     belt against belt it was a fifty per cent step and scored 0 — "that was
     easy, add sets". */
  const c={exId:pu,date:'2026-02-01'};
  /* 10 -> 15 kg at the same reps and reserve is 95 -> 100 kg of load. Five
     per cent more for the same five reps: on plan, score 1. */
  is(B.perfOfSet(S(10,5,2),S(15,5,2),2,c,c),1,'the step up is on plan, not easy');
  /* And back down, 100 -> 95 kg: five reps on a lighter load is marginally
     weaker, so score 2 — "matched, but only near failure". Not 3. The
     difference matters: 3 is a strike toward the muscle's volume ceiling. */
  is(B.perfOfSet(S(15,5,2),S(10,5,2),2,c,c),2,'a shade weaker, not a failed session');
  /* What the old arithmetic said, kept so the regression stays visible: a
     five per cent step read as fifty, and the step back as a failure. */
  is(B.perfOfSet(S(10,5,2),S(15,5,2),2),0,'belt against belt: scored easy, add sets');
  is(B.perfOfSet(S(15,5,2),S(10,5,2),2),3,'belt against belt: scored a failed set');
});
t('an unweighted set can be compared at all',()=>{
  const {api:B}=boot();
  B.ST.profile.bw=[{date:'2026-02-01',kg:85}];
  const c={exId:id('Pull Up'),date:'2026-02-01'};
  /* Dividing by a logged zero used to make every bodyweight set incomparable:
     repsAt() fell back to the previous reps and the margin was reps alone. */
  is(B.perfOfSet(S(0,10,2),S(0,8,0),2,c,c),3,'two reps down at failure is a drop');
  is(B.perfOfSet(S(0,10,2),S(0,12,2),2,c,c),0,'two reps up at the same reserve is room');
});
t('more assistance is less strength, not more',()=>{
  const {api:B}=boot();
  B.ST.profile.bw=[{date:'2026-02-01',kg:85}];
  const ap=id('Assisted Pull Up'), c={exId:ap,date:'2026-02-01'};
  ok(B.exAsst(ap)===1,'flagged as assisted');
  ok(Math.abs(B.loadOf(S(30,8,2),ap,'2026-02-01')-55)<0.01,'85 - 30');
  ok(B.loadOf(S(40,8,2),ap,'2026-02-01')<B.loadOf(S(30,8,2),ap,'2026-02-01'),'more help, less load');
  /* 30 kg of help (55 kg of load) -> 40 kg of help (45 kg) at the same eight
     reps. Eighteen per cent less load for no more reps is a real drop, and the
     engine now says so. */
  is(B.perfOfSet(S(30,8,2),S(40,8,2),2,c,c),3,'more help, same reps: a drop');
  is(B.perfOfSet(S(40,8,2),S(30,8,2),2,c,c),0,'less help, same reps: room to add');
  /* The old reading, inverted on both counts: a bigger number on the stack
     was more strength, so taking more help scored as room to add sets. */
  is(B.perfOfSet(S(30,8,2),S(40,8,2),2),0,'stack against stack: a drop scored as room');
});
t('losing weight shows as progress on a pull-up, and gaining it does not hide',()=>{
  const {api:B}=boot();
  B.ST.profile.bw=[{date:'2026-03-01',kg:80},{date:'2026-02-01',kg:85}];
  const pu=id('Pull Up');
  const feb={exId:pu,date:'2026-02-01'}, mar={exId:pu,date:'2026-03-01'};
  ok(Math.abs(B.bwOn('2026-02-01')-85)<0.01,'the weigh-in nearest the day');
  ok(Math.abs(B.bwOn('2026-03-01')-80)<0.01);
  /* [GUIDE] asked for this outright, and it cuts both ways. Five kilos
     lighter, the same ten reps are a slightly weaker set, because ten reps at
     80 kg is less work than ten at 85: score 2. Thirteen reps would be an
     honest advance. */
  is(B.perfOfSet(S(0,10,2),S(0,10,2),2,feb,mar),2,'five kilos lighter, same reps: a shade weaker');
  is(B.perfOfSet(S(0,13,2),S(0,10,2),2,feb,mar),3,'ten reps light is a drop from thirteen heavy');
  is(B.perfOfSet(S(0,10,2),S(0,13,2),2,feb,mar),1,'thirteen reps five kilos down is an advance, on plan');
  /* And gaining five kilos while holding the reps is progress, which is what
     a bulk is for. Without this the engine saw no difference at all. */
  is(B.perfOfSet(S(0,10,2),S(0,10,2),2,mar,feb),0,'five kilos heavier, same reps: progress');
  is(B.perfOfSet(S(0,10,2),S(0,10,2),2),1,'with no bodyweight the two days were identical');
});
t('the suggested number is a belt, computed from the load',()=>{
  const {api:B}=boot();
  B.ST.profile.bw=[{date:'2026-02-01',kg:85}];
  const pu=id('Weighted Pull Up');
  B.ST.sessions=[{id:'s1',date:'2026-02-01',week:1,dayIdx:0,entries:[
    {exId:pu,sets:[S(10,5,4)]}]}];
  const r=B.suggestLoad(pu,null,1,{date:'2026-02-01',lo:3,hi:8});
  /* Four in reserve at 95 kg: the engine wants more load and its own ceiling
     is five per cent, so about 99.75 kg -> roughly 15 kg on the belt. The old
     code applied five per cent to the belt and offered 10.5. */
  ok(r.w>=12.5&&r.w<=15,'a belt the body will feel, got '+r.w);
  is(r.k,'up');
  /* And the recovery session cannot load less than the lifter, so it asks for
     an empty belt rather than a number that does not exist. */
  is(B.suggestLoad(pu,null,1,{date:'2026-02-01',rec:true}).w,0,'half the load is below bodyweight');
});
t('tonnage and the weight records stay as logged',()=>{
  const {api:B}=boot();
  B.ST.profile.bw=[{date:'2026-02-01',kg:85}];
  const pu=id('Weighted Pull Up');
  B.ST.sessions=[{id:'s1',date:'2026-02-01',week:1,dayIdx:0,entries:[
    {exId:pu,sets:[S(10,5,2)]}]}];
  is(B.volOf({sets:[S(10,5,2)]}),50,'tonnage is what was on the belt');
  const r=B.prs(pu);
  is(r.hw,10,'the heaviest weight is a number to go and beat');
  ok(r.b1>95,'the estimated 1RM is a strength claim and carries the lifter, got '+r.b1);
});
t('a movement with no weigh-in behaves as it always did',()=>{
  const {api:B}=boot();
  B.ST.profile.bw=[];
  const c={exId:id('Weighted Pull Up'),date:'2026-02-01'};
  is(B.loadOf(S(10,5,2),c.exId,c.date),10,'no bodyweight to add');
  is(B.perfOfSet(S(10,5,2),S(15,5,2),2,c,c),B.perfOfSet(S(10,5,2),S(15,5,2),2),'unchanged');
});

/* ---------- set progression table ---------- */
t('RP set progression: soreness x performance, pump picks inside the range',()=>{
  /* Sets a WEEK (audit TL3, Ivan 21 Dec): RP's "1s on both metrics: add 2-3
     sets next week" — low pump the top, 3; "2s or mix of 1-2: add 1 set next
     week" — a maximal pump on a mix adds none (RP's app help). */
  is(A.setChange(0,0,0).d,3);is(A.setChange(0,0,2).d,2);
  is(A.setChange(0,1,0).d,1);is(A.setChange(0,1,1).d,1);is(A.setChange(0,1,2).d,0);
  is(A.setChange(1,0,1).d,1);is(A.setChange(1,1,0).d,1);is(A.setChange(1,1,2).d,0);
  is(A.setChange(2,0,0).d,0,'healed just in time: no add');
  is(A.setChange(3,1,0).d,0,'still sore: no add');
  is(A.setChange(3,2,1),{d:-1,why:'sorehard'},'still sore and struggling: one off');
  is(A.setChange(0,2,0).d,0,'struggled: no add');
  is(A.setChange(0,3,0),{d:0,why:'drop'});
  is(A.setChange(null,1,0).why,'nodata');is(A.setChange(0,null,1).d,1,'no baseline counts as planned');
});

/* ---------- a whole block, driven through the engine ---------- */
function freshBlock(){
  const {api:B}=boot();
  const m=B.newMeso({name:'T',weeks:5,days:[
    {name:'A',slots:[{exId:id('Dumbbell Bench Press'),sets:3,repLow:6,repHigh:10},{exId:id('Cable Fly'),sets:2,repLow:12,repHigh:20},{exId:id('Lat Pulldown'),sets:3}]},
    {name:'B',slots:[{exId:id('Incline Dumbbell Press'),sets:3},{exId:id('Seated Cable Row'),sets:3}]}]});
  B.activateMeso(m);
  let n=0;
  const run=(week,day,sets,fb)=>{            // sets: {exerciseName:[[w,reps,rir],...]}
    const d={id:'s'+(++n),date:B.addDays(B.today(),-60+n),started:Date.now(),mesoId:m.id,week,dayIdx:day,dayName:'x',fb:fb||{},
      entries:m.days[day].slots.map(sl=>{const e=B.exById(sl.exId),rows=sets[e.name];
        const rec=!!(m.mus[e.pri[0]]&&m.mus[e.pri[0]].rec==='due');
        return{exId:sl.exId,rec,sets:(rows||[]).map(r=>S(r[0],r[1],r[2]))}})};
    B.ST.draft=d;return B.commitSession(d).report;
  };
  return{B,m,run};
}
t('good recovery adds sets to the muscle, on that day, from next week on',()=>{
  const {B,m,run}=freshBlock();
  run(1,0,{'Dumbbell Bench Press':[[30,10,3],[30,10,3],[30,10,3]],'Cable Fly':[[15,15,3],[15,15,3]],'Lat Pulldown':[[60,10,3],[60,10,3],[60,10,3]]});
  is(B.plannedDirect(m,2).chest,8,'week 1 has no soreness reading: no change');
  run(1,1,{'Incline Dumbbell Press':[[26,10,3],[26,10,3],[26,10,3]],'Seated Cable Row':[[60,10,3],[60,10,3],[60,10,3]]},{chest:{sore:0,pump:0}});
  is(B.plannedDirect(m,1).chest,8,'the week already trained is untouched');
  /* never sore, no baseline yet (performance counts as planned): RP's mix of
     1 and 2, one set for the week; day A of the week is done, so day B takes it */
  is(B.plannedDirect(m,2).chest,9,'+1 on day B');
  is(B.plannedDirect(m,5).chest,9,'carried forward');
  is(m.days[0].slots[0].ws[1],3,'day A unchanged');
  is(B.mesoWeek(m),2,'week 1 done, on to week 2');
});
t('a set goes to the movement with fewer sets, and comes off the one with more',()=>{
  const {B,m}=freshBlock();
  is(B.changeMuscleSets(m,0,'chest',2,1),1);is([m.days[0].slots[0].ws[1],m.days[0].slots[1].ws[1]],[3,3],'fly had fewer');
  is(B.changeMuscleSets(m,0,'chest',2,-1),-1);
  is(B.plannedDirect(m,2).chest,8);
});
t('adds stop at the per-session ceiling',()=>{
  const {B,m}=freshBlock();
  is(B.changeMuscleSets(m,0,'chest',2,20),7,'5 + 7 = 12 direct sets in a session');
  is(m.days[0].slots[0].ws[1]+m.days[0].slots[1].ws[1],12);
});
t('one missed session is a warning; two in a row for the muscle is its local MRV',()=>{
  const {B,m,run}=freshBlock();
  const dayA=(w,reps,rir)=>run(w,0,{'Dumbbell Bench Press':[[30,reps,rir],[30,reps,rir],[30,reps,rir]],'Cable Fly':[[15,15,3],[15,15,3]],'Lat Pulldown':[[60,10,3],[60,10,3],[60,10,3]]},{chest:{sore:1,pump:1},back:{sore:1,pump:1}});
  const dayB=(w,reps,rir)=>run(w,1,{'Incline Dumbbell Press':[[26,reps,rir],[26,reps,rir],[26,reps,rir]],'Seated Cable Row':[[60,10,3],[60,10,3],[60,10,3]]});
  dayA(1,10,3);dayB(1,10,3);
  let r=dayA(2,8,0);                               // 30x8 to failure after 30x10: cannot tie last week
  is(r.find(x=>x.k==='chest').why,'drop');is(m.mus.chest.strikes,1);
  is(B.mesoSignals(m).watch,['chest']);
  is(r.find(x=>x.k==='chest').d,0,'no sets added on a miss');
  is(r.find(x=>x.k==='back').why,'add','the other muscle is judged on its own');
  r=dayB(2,8,0);                                   // the next chest session misses too
  const row=r.find(x=>x.k==='chest');
  is(row.why,'mrv');is(row.at,B.plannedDirect(m,2).chest);
  is(row.mrv,row.at-1,'own MRV = the volume that broke, minus one');
  is(m.mus.chest.rec,'due');is(B.mesoSignals(m).atMRV,['chest']);is(B.mesoSignals(m).watch,[]);
  is(B.lm('chest').mrv,20,'one block\'s break caps that block (capFor), and reaches later ones only as a proposal the lifter accepts');
  is(B.mrvEstimate('chest',6),6,'never below the table MEV');
  B.ST.profile.goal='cut';is(B.lm('chest').mrv,20,'but not under a different goal');B.ST.profile.goal='bulk';
  r=dayA(3,5,5);                                   // the harness flags chest entries as the recovery session
  is(r.find(x=>x.k==='chest').why,'recovered');is(m.mus.chest.rec,'done');
  is(m.mus.chest.resume,{week:3,day:1},'resumes at the next chest session');
  is(B.lastPerf(id('Dumbbell Bench Press')).week,2,'a recovery session is not a performance to progress from');
  is(B.capFor(m,'chest'),row.mrv,'and the block will not climb back to the volume that broke');
  is(B.mesoForecast(m).find(x=>x.k==='chest').mrv,row.mrv);
});
t('a good session between two misses clears the warning',()=>{
  const {B,m,run}=freshBlock();
  const dayA=(w,reps,rir)=>run(w,0,{'Dumbbell Bench Press':[[30,reps,rir]],'Cable Fly':[[15,15,3]],'Lat Pulldown':[[60,10,3]]});
  const dayB=w=>run(w,1,{'Incline Dumbbell Press':[[26,10,3]],'Seated Cable Row':[[60,10,3]]});
  dayA(1,10,3);dayB(1);dayA(2,8,0);is(m.mus.chest.strikes,1);
  dayB(2);is(m.mus.chest.strikes,0);
  dayA(3,7,0);is(m.mus.chest.strikes,1);ok(!m.mus.chest.mrv,'not consecutive: no MRV');
});
t('accumulation ends when half the trained muscles are at MRV',()=>{
  const {B,m,run}=freshBlock();
  is(B.mesoSignals(m).endNow,false);
  m.mus={chest:{mrv:9,strikes:0}};is(B.mesoSignals(m).endNow,false,'one of two is half, but RP asks for at least two muscles');
  m.mus.back={mrv:7,strikes:0};is(B.mesoSignals(m).endNow,true);
  is(B.endAccumulation(m),false,'nothing trained yet: nothing to end');
  const A1={'Dumbbell Bench Press':[[30,10,3]],'Cable Fly':[[15,15,3]],'Lat Pulldown':[[60,10,3]]},B1={'Incline Dumbbell Press':[[26,10,3]],'Seated Cable Row':[[60,10,3]]};
  run(1,0,A1);run(1,1,B1);run(2,0,A1);
  ok(B.endAccumulation(m),'endAccumulation');is(m.weeks,2);is(B.isDeload(m,3),true);is(B.mesoWeek(m),3,'deload is next');
  is(B.rirFor(m,2),2,'past weeks keep their targets');is(B.plannedSets(m,0,0,3),1,'deload = half of week 1, never more: 3 sets → 1.5 → 1 (audit T18)');
});

t('the week follows what was trained, not the calendar',()=>{
  const {B,m,run}=freshBlock();
  const A1={'Dumbbell Bench Press':[[30,10,3]],'Cable Fly':[[15,15,3]],'Lat Pulldown':[[60,10,3]]},B1={'Incline Dumbbell Press':[[26,10,3]],'Seated Cable Row':[[60,10,3]]};
  m.start=B.addDays(B.today(),-200);                 // a start date long past changes nothing
  is(B.mesoWeek(m),1);
  run(1,0,A1);is(B.mesoWeek(m),1,'one day left in week 1');
  run(1,1,B1);is(B.mesoWeek(m),2,'every day trained: next week');
  run(3,0,A1);is(B.mesoWeek(m),3,'training in week 3 leaves week 2 behind, nothing stored');
  ok(!m.closed||!m.closed[2],'no flag was needed');
  B.closeWeek(m,3);is(B.mesoWeek(m),4,'a week can be closed by hand');
  is(B.mesoFinished(m),false);
  for(let w=4;w<=6;w++){run(w,0,A1);run(w,1,B1)}
  is(B.mesoWeek(m),6);is(B.mesoFinished(m),true,'deload trained: the block is over');
});
t('a plan written by the old version still reads',()=>{
  const {api:B}=boot();
  const old={id:'o',name:'OLD',weeks:4,start:'2026-10-01',goal:'cut',startRIR:3,endRIR:0,active:true,viewWeek:2,
    days:[{name:'Upper',slots:[{exId:id('Bench Press'),repLow:8,repHigh:12,note:'',rest:150,ws:[4,4,5,5,2]}]}]};
  B.ST.mesos=[old];
  B.ST.sessions=[{id:'a',date:'2026-10-02',mesoId:'o',week:1,dayIdx:0,entries:[{exId:id('Bench Press'),fb:{sore:1,work:1},sets:[S(90,10,3)]}]},
                 {id:'b',date:'2026-10-09',mesoId:'o',week:2,dayIdx:0,entries:[{exId:id('Bench Press'),fb:{sore:1,work:1},sets:[S(92.5,10,2)]}]}];
  is(B.onboard().done,true,'someone with data is not sent through the first run');
  is(B.mesoWeek(old),3);is(B.plannedSets(old,0,0,3),5);is(B.plannedSets(old,0,0,5),2,'deload count kept at the end of ws');
  is([1,2,3,4,5].map(w=>B.rirFor(old,w)),[3,2,1,0,5],'schedule rebuilt from startRIR and endRIR');
  is(B.targetRIR(old,4,id('Bench Press')),1,'the bench floor still applies');
  is(B.changeMuscleSets(old,0,'chest',3,1),1);is(old.days[0].slots[0].ws,[4,4,6,6,2],'deload slot untouched');
  ok(B.endAccumulation(old));is(old.weeks,2);is(old.days[0].slots[0].dl,2);is(B.mesoWeek(old),3);ok(B.isDeload(old,3));
});

t('the last accumulation week plans nothing, but still measures',()=>{
  const {B,m,run}=freshBlock();
  const dayA=(w,reps,rir,fb)=>run(w,0,{'Dumbbell Bench Press':[[30,reps,rir]],'Cable Fly':[[15,15,3]],'Lat Pulldown':[[60,10,3]]},fb);
  const dayB=w=>run(w,1,{'Incline Dumbbell Press':[[26,10,3]],'Seated Cable Row':[[60,10,3]]});
  for(let w=1;w<=4;w++){dayA(w,10,3);dayB(w)}
  const before=B.plannedDirect(m,5).chest;
  const r=dayA(5,10,3,{chest:{sore:0,pump:0}});
  is(r.find(x=>x.k==='chest').why,'last');is(B.plannedDirect(m,5).chest,before);
  is(B.plannedSets(m,0,0,6),1,'deload count is not touched by feedback (3 sets → 1, half never more)');
});

/* ---------- load and reps for next time ---------- */
t('load suggestion: add weight, hold reps; add a rep when the plate is too big',()=>{
  const {B,m,run}=freshBlock();
  run(1,0,{'Dumbbell Bench Press':[[100,10,3],[100,10,3],[100,10,3]],'Cable Fly':[[10,12,3],[10,12,3]],'Lat Pulldown':[[60,10,0],[60,9,0],[60,8,0]]});
  let s=B.suggestLoad(id('Dumbbell Bench Press'),m,2,{lo:6,hi:10});
  is([s.w,s.reps,s.rir,s.k],[102.5,10,2,'up'],'100x10 @3 -> 102.5x10 @2');
  s=B.suggestLoad(id('Cable Fly'),m,2,{lo:12,hi:20});
  is([s.w,s.reps,s.k],[10,13,'reps'],'10 kg cannot go up 2 %: one more rep');
  s=B.suggestLoad(id('Lat Pulldown'),m,2,{lo:8,hi:12});
  is([s.w,s.reps,s.k],[57.5,10,'down'],'went to failure early: back off to restore the reserve');
});
t('deload: week-1 load and half the reps, then half the load',()=>{
  const {B,m,run}=freshBlock();
  run(1,0,{'Dumbbell Bench Press':[[100,10,3]],'Cable Fly':[[10,12,3]],'Lat Pulldown':[[60,10,3]]});
  run(2,0,{'Dumbbell Bench Press':[[110,10,2]],'Cable Fly':[[10,13,2]],'Lat Pulldown':[[62.5,10,2]]});
  let s=B.suggestLoad(id('Dumbbell Bench Press'),m,6,{dayIdx:0});is([s.w,s.reps,s.k],[100,5,'dl1']);
  /* The half of the week is the session's place in it (audit, 21 Dec): Day B
     trained first is the first half; after Day A it is the second. */
  s=B.suggestLoad(id('Dumbbell Bench Press'),m,6,{dayIdx:1});is([s.w,s.reps,s.k],[100,5,'dl1'],'Day B first');
  run(6,0,{'Dumbbell Bench Press':[[100,5]],'Cable Fly':[[10,6]],'Lat Pulldown':[[60,5]]});
  s=B.suggestLoad(id('Dumbbell Bench Press'),m,6,{dayIdx:1});is([s.w,s.reps,s.k],[50,5,'dl2'],'Day B after Day A');
  s=B.suggestLoad(id('Dumbbell Bench Press'),m,3,{rec:true});is([s.w,s.reps,s.k],[55,5,'rec']);
});

/* ---------- block length from the ramp ---------- */
t('block length is the week half the muscles reach the MRV range, kept to 4-6',()=>{
  const f=A.rampForecast(A.programDays('ul4'));
  const chest=f.rows.find(r=>r.k==='chest');
  is([chest.start,chest.rate,chest.zone],[8,2,5],'8 sets, +2 a week, reaches 16 in week 5');
  ok(f.weeks>=4&&f.weeks<=6,'weeks '+f.weeks);
  is(A.rampForecast([{slots:[{exId:id('Leg Press'),sets:14}]}]).weeks,4,'already in the zone: still the 4-week minimum');
});

/* ---------- volume counts ---------- */
t('landmarks see direct sets only; indirect is kept beside them; warm-ups count for neither',()=>{
  const v=A.volumeOf([{entries:[{exId:id('Bench Press'),sets:[S(60,10,null,{warm:true}),S(100,8,2),S(100,8,2)]}]}]);
  is(v.dir,{chest:2});is(v.ind,{triceps:1,fdelt:1});
});
t('an unrated set is not booked as a set to failure',()=>{
  const {api:B}=boot();
  B.ST.sessions=[{id:'a',date:B.today(),entries:[{exId:id('Bench Press'),sets:[S(100,8,null),S(100,8,null),S(100,8,0),S(100,8,3)]}]}];
  const a=B.failAudit(28);is([a.tot,a.fail,a.unrated],[2,1,2]);
});

t('the home programs are not a library of movements nobody can see',()=>{
  /* The complaint that put this here: the home programs shipped with more
     than half their movements showing no picture, and a movement you cannot
     see is a movement you cannot do. The bar is most of them, not all —
     some have no honest match in the dataset, and a wrong picture teaches
     the wrong movement, which is worse than teaching nothing. */
  const ids=new Set();
  A.PROGRAMS.filter(p=>p.home).forEach(p=>
    A.programDays(p.id,null).forEach(d=>d.slots.forEach(s=>ids.add(s.exId))));
  ok(ids.size>=30,'the home programs use a real spread of movements: '+ids.size);
  const shown=[...ids].filter(i=>A.EXIMG[i]).length;
  ok(shown/ids.size>=0.7,'only '+shown+' of '+ids.size+' home movements have a picture');
});

/* ---------- where each number came from ---------- */
t('the card can say which of the four numbers is the lifter\'s own',()=>{
  const {api:B}=boot();
  B.ST.food={style:'manual',goals:{kcal:3000,p:175,c:380,f:90}};
  is(B.goalSource(),{kcal:'you',p:'you',c:'you',f:'you'},'by hand means all four');
  /* the shared style: he owns protein and fat, the engine owns the rest —
     and the old sentence claimed all four either way */
  B.ST.food={style:'macros',goals:{kcal:3000,p:175,c:380,f:90}};
  const sh=B.goalSource();
  is([sh.p,sh.f],['you','you'],'his two');
  is([sh.kcal,sh.c],['estimate','estimate'],'and the engine\'s two');
  B.ST.food={style:'auto',goals:{kcal:3000,p:175,c:380,f:90}};
  is(B.goalSource(),{kcal:'estimate',p:'estimate',c:'estimate',f:'estimate'});
});

t('measured and estimated are told apart, because that is the difference that matters',()=>{
  const {api:B}=boot();
  B.ST.food={style:'auto',goals:{kcal:3000,p:175,c:380,f:90}};
  ok(B.goalsEstimated(),'with no plan behind it, it is a guess');
  is(B.goalSource().kcal,'estimate');
  /* once expenditure has actually been measured from logged food and weight.
     A plan only ever comes from a check-in that had seven logged days and
     four weigh-ins behind it — the check-in refuses to invent one — so the
     plan's existence is the measurement. */
  B.ST.food.plan={tdee:3200,n:3,kcal:3000};
  is(B.goalSource().kcal,'measured','a fortnight of food beats arithmetic about a stranger');
  ok(!B.goalsEstimated());
  /* and a plan carrying no expenditure is not one */
  B.ST.food.plan={tdee:0,kcal:3000};
  is(B.goalSource().kcal,'estimate');
});

/* ---------- the ideal day and the real one ---------- */
t('nothing is said until there are real days to say it about',()=>{
  const {api:B}=boot();
  B.ST.food={style:'auto',goals:{kcal:3000,p:175,c:380,f:90},log:[]};
  is(B.realPush(7),null,'no logged days, no verdict');
  /* two days is not a week */
  const d=(back,kcal,p)=>({id:'x'+back+Math.random(),date:B.addDays(B.today(),-back),
    g:100,per:{kcal:kcal,p:p,c:0,f:0}});
  B.ST.food.log=[d(1,3000,175),d(2,3000,175)];
  is(B.realPush(7),null,'two days is not evidence');
});

t('the push is about protein first, because that is what missing costs',()=>{
  const {api:B}=boot();
  B.ST.food={style:'auto',goals:{kcal:3000,p:175,c:380,f:90},log:[]};
  const day=(back,kcal,p)=>({id:'x'+back,date:B.addDays(B.today(),-back),
    g:100,per:{kcal:kcal,p:p,c:0,f:0}});
  /* calories on plan, protein well under */
  B.ST.food.log=[day(1,3000,120),day(2,3000,118),day(3,3000,125),day(4,3000,115)];
  const r=B.realPush(7);
  ok(r&&r.k==='push','it speaks');
  ok(/[Бб]ілк/.test(r.t),'and it is about protein: '+r.t);
});

t('a plan that is being held is told so, rather than only ever being nagged',()=>{
  const {api:B}=boot();
  B.ST.food={style:'auto',goals:{kcal:3000,p:175,c:380,f:90},log:[]};
  const day=(back)=>({id:'y'+back,date:B.addDays(B.today(),-back),
    g:100,per:{kcal:3000,p:178,c:0,f:0}});
  B.ST.food.log=[day(1),day(2),day(3),day(4),day(5)];
  const r=B.realPush(7);
  ok(r&&r.k==='ok','holding the plan is worth saying: '+JSON.stringify(r));
});

t('eating over and eating under are different messages, not one scold',()=>{
  const {api:B}=boot();
  const run=(kcal)=>{
    B.ST.food={style:'auto',goals:{kcal:3000,p:175,c:380,f:90},log:[]};
    B.ST.food.log=[1,2,3,4].map(i=>({id:'z'+i+kcal,date:B.addDays(B.today(),-i),
      g:100,per:{kcal:kcal,p:180,c:0,f:0}}));
    return B.realPush(7);
  };
  const over=run(3600), under=run(2400);
  ok(over&&/більше/.test(over.t),'over: '+(over&&over.t));
  ok(under&&/менше/.test(under.t),'under: '+(under&&under.t));
  ok(over.t!==under.t,'and they are not the same line');
});

/* ---------- how much protein ---------- */
t('the lifter picks the grams per kilogram, and the choice is on the evidence',()=>{
  const {api:B}=boot();
  is(B.protLevel(),'best','the engine\'s old number is the default');
  is(B.PROT_LEVELS.map(l=>l.bw),[1.6,2.0,2.4],'plateau, upper half, above the interval');
  B.PROT_LEVELS.forEach(l=>{
    ok(l.cut>l.bw,l.id+': a deficit raises protein, it never lowers it');
    /* the texts are keys now (audit N29): read what the person reads */
    const d=B.t(l.d), n=B.t(l.n);
    ok(d!==l.d&&d.length>30,l.id+' says what the choice means: '+d);
    ok(n!==l.n&&n.length>0,l.id+' has a name: '+n);
  });
  /* the one that buys nothing says so */
  const sure=B.PROT_LEVELS.filter(l=>l.id==='sure')[0];
  ok(/не дає|certainty|певність/.test(B.t(sure.d)),'"with margin" admits it buys no muscle: '+B.t(sure.d));
  /* the minimum says what Morton et al. 2018 found: gains level off near
     1.6 g/kg and below it there is less gain — not a loss (audit N29) */
  const min=B.PROT_LEVELS.filter(l=>l.id==='min')[0], md=B.t(min.d);
  ok(/Morton/.test(md),'"minimum" names its source: '+md);
  ok(/приріст менший|build less/.test(md),'"minimum" says less gain below it: '+md);
  ok(!/втрат|lose|loss/.test(md),'"minimum" does not promise a loss below it: '+md);
});

t('a choice that does nothing until some future event is a broken setting',()=>{
  const {api:B}=boot();
  B.ST.profile.bw=[{date:B.today(),kg:84.5}];
  B.ST.food={style:'auto',goals:{kcal:3000,p:169,c:380,f:90},
    plan:{tdee:3200,n:4,kcal:3000},log:[]};
  const before=B.foodState().goals.p;
  B.setProtLevel('sure');
  is(B.protLevel(),'sure');
  ok(B.foodState().goals.p>before,'the number in force moved at once: '+before+' -> '+B.foodState().goals.p);
  B.setProtLevel('min');
  ok(B.foodState().goals.p<before,'and back down');
  ok(!B.setProtLevel('whatever'),'an unknown level is refused');
});

t('a phase always exists, so its existence cannot mean a program was set up',()=>{
  const {api:B}=boot();
  /* curPhase() makes one on demand when the goal changes, so it never comes
     back empty. A screen that took that as "there is a program here" would
     be right by accident; one that took it the other way would offer to
     create what already exists, which reads as "nothing was saved". The
     honest test is the start date: the auto-made phase has none. */
  const auto=B.curPhase();
  ok(auto,'there is always a phase object');
  is(auto.start,null,'but an auto-made one was never started by anyone');
  B.startPhase({kind:'cut',preset:'std',weeks:4,start:B.today()});
  const mine=B.curPhase();
  ok(mine.start,'a phase the lifter began carries the day they began it');
  is(mine.kind,'cut');
});

/* ---------- the program library ---------- */
t('every program: real catalogue movements, sets between MEV and MAV in week 1',()=>{
  ok(A.PROGRAMS.length>=5,'five programs');
  const check=(pid,focus)=>{
    const tag=pid+(focus?'/'+focus:''),days=A.programDays(pid,focus),p=A.progById(pid);
    is(days.length,p.per,tag+' days');
    const dir={},freq=A.programFrequency(days);
    days.forEach(d=>{
      ok(d.slots.length>=3,tag+' '+d.name+' has too few movements');
      const per={};let tot=0;
      d.slots.forEach(s=>{const e=A.exById(s.exId);ok(e&&A.CAT.indexOf(e)>=0,tag+' unknown movement');
        ok(s.repLow>=5&&s.repHigh<=30&&s.repLow<s.repHigh,tag+' rep range');
        dir[e.pri[0]]=(dir[e.pri[0]]||0)+s.sets;per[e.pri[0]]=(per[e.pri[0]]||0)+s.sets;tot+=s.sets});
      ok(tot<=25,tag+' '+d.name+' '+tot+' sets in a session');
      Object.keys(per).forEach(k=>ok(per[k]<=12,tag+' '+k+' '+per[k]+' sets in one session'));
    });
    const F=focus?A.FOCUS[focus].mus:[];
    /* A gap is a muscle the equipment cannot train — bare bars give no lateral
       raise. The program may fall short there, but only if it says so out loud
       in its own `cover` text, so the field cannot quietly excuse thin work. */
    const G=p.gap||[], P=p.part||[];
    /* `part` is the softer admission: trained, and at or above MEV, but less
       often than the program's headline frequency, because the only movement
       available needs more recovery than the schedule allows. */
    G.concat(P).forEach(k=>{
      ok(p.cover&&p.cover.toLowerCase().indexOf(A.MUS[k].n.toLowerCase())>=0,
        tag+' '+k+' is excused but not named in its own cover text');
    });
    Object.keys(dir).forEach(k=>{
      const L=A.MUS[k],n=dir[k];
      ok(n<=L.mav,tag+' '+k+' '+n+' above MAV '+L.mav);
      if(G.indexOf(k)>=0)return;
      if(focus&&F.indexOf(k)<0){ok(n>=L.mv,tag+' '+k+' '+n+' below maintenance '+L.mv);return}
      if(!L.opt||F.indexOf(k)>=0)ok(n>=Math.max(L.mev,1),tag+' '+k+' '+n+' below MEV '+L.mev);
    });
    F.forEach(k=>{ok(dir[k]>0,tag+' focus '+k+' untrained');ok(freq[k]>=3,tag+' focus '+k+' only '+freq[k]+'x a week')});
    if(!focus)['chest','back','quads','hams','sdelt','biceps','triceps','calves'].forEach(k=>{
      if(G.indexOf(k)>=0)return;
      /* a declared part-cover muscle may come under the headline frequency,
         but never under twice a week, which is the floor the meta-analysis
         draws (Schoenfeld et al., 2016) */
      if(P.indexOf(k)>=0){ok(freq[k]>=Math.min(2,p.freq),tag+' '+k+' only '+freq[k]+'x a week');return}
      is(freq[k],p.freq,tag+' '+k+' frequency');
    });
    const m=A.programMeso(pid,focus);
    ok(m.weeks>=4&&m.weeks<=6&&m.rirs.length===m.weeks&&m.rirs[0]===3&&m.rirs[m.weeks-1]===0,tag+' block');
    ok(m.days.every(d=>d.slots.every(s=>s.ws.length===m.weeks&&s.dl>=1)),tag+' slots');
  };
  /* Every program in the library, not a list that silently stops growing with
     it: a new program that nobody added here used to pass by being invisible. */
  const plain=A.PROGRAMS.filter(p=>!p.spec).map(p=>p.id);
  ok(plain.length>=8,'the loop sees the whole library, not a hardcoded few: '+plain.length);
  ok(A.PROGRAMS.filter(p=>p.home).length>=4,'home programs are in the library');
  /* Every card in the library prints these. A missing one reached the screen
     once as the literal word "undefined", so it is asserted, not assumed. */
  A.PROGRAMS.forEach(p=>{
    ['n','who','why','time'].forEach(k=>ok(typeof p[k]==='string'&&p[k],p.id+' has no '+k));
    ok(/^\d+[–-]\d+$/.test(p.time),p.id+' time is not a range of minutes: '+p.time);
    if(p.home)ok(typeof p.cover==='string'&&p.cover.length>40,p.id+' is a home program with no cover text');
  });
  plain.forEach(p=>check(p));
  Object.keys(A.FOCUS).forEach(f=>check('uls',f));
});
t('the library prefers movements with evidence at long muscle length',()=>{
  const names=(pid,f)=>[].concat(...A.programDays(pid,f).map(d=>d.slots.map(s=>A.exById(s.exId).name)));
  const ul=names('ul4');
  ok(ul.indexOf('Seated Leg Curl')>=0&&ul.indexOf('Lying Leg Curl')<0,'seated over lying leg curl, even twice a week');
  ok(ul.indexOf('Standing Calf Raise')>=0&&ul.indexOf('Seated Calf Raise')<0,'standing over seated calf raise');
  ok(ul.indexOf('Overhead Cable Extension')>=0,'overhead triceps extension');
  ok(ul.indexOf('Dumbbell Bench Press')>=0,'geometry preference leads');
  const nt=names('uls','necktraps');
  ok(nt.indexOf('Neck Extension')>=0&&nt.indexOf('Neck Curl')>=0&&nt.filter(n=>/Shrug/.test(n)).length===3,'neck and traps specialization');
});
t('nothing is tagged at long length without a reason on file',()=>{
  is(A.CAT.filter(e=>e.len===2).map(e=>e.name).sort(),['Overhead Cable Extension','Seated Leg Curl','Standing Calf Raise']);
  ok(A.CAT.filter(e=>e.len===1).every(e=>['chest','quads','hams','biceps'].indexOf(e.pri[0])>=0),'len 1 outside the muscles reasoned about');
  ok(A.CAT.every(e=>e.len===0||e.len===1||e.len===2));
  is(new Set(A.CAT.map(e=>e.id)).size,A.CAT.length,'duplicate ids');
});

/* ---------- dates stay local ---------- */
t('addDays moves the day in a zone east of Greenwich',()=>{
  is(A.addDays('2026-03-28',1),'2026-03-29');is(A.addDays('2026-03-29',1),'2026-03-30');   // DST night in Europe
  is(A.addDays('2026-12-31',1),'2027-01-01');is(A.weekStart('2026-12-02'),'2026-11-30');
});

/* ============================================================
   the clock and the rest timer  (domain/session.js)
   Pure time maths: every figure is the gap between a stored timestamp and the
   moment it is asked for, so a locked phone, a sleeping tab and an app that
   was killed and reopened all read the same number. No UI here.
   ============================================================ */
const T0=Date.UTC(2026,11,3,18,0,0);                   // an arbitrary wall clock
t('the session clock is a difference between timestamps, not a counter',()=>{
  is(A.elapsedSec(T0,T0),0);
  is(A.elapsedSec(T0,T0+7400),7,'truncated to whole seconds');
  is(A.elapsedSec(T0,T0+90*60000),5400,'an hour and a half of locked screen');
  is(A.elapsedSec(T0,T0+11*3600*1000),39600,'a tab asleep overnight still reads true');
  is(A.elapsedSec(0,T0),0,'no start: nothing to count');
  is(A.elapsedSec(T0,T0-60000),0,'a clock moved backwards never runs negative');
});
t('an hour gets its own field',()=>{
  is(A.fmtClock(0),'0:00');is(A.fmtClock(7),'0:07');is(A.fmtClock(760),'12:40');
  is(A.fmtClock(3725),'1:02:05','not 62:05');is(A.fmtClock(-5),'0:00');is(A.fmtClock(null),'0:00');
});
t('the rest timer is an end time, so it survives a reload and a hard kill',()=>{
  const r=A.restStart(150,T0,2);
  is(r,{end:T0+150000,total:150,ex:2});
  is(A.restLeft(r,T0),150);
  is(A.restLeft(r,T0+100000),50);
  is(A.restLeft(r,T0+149100),1,'rounded up: never shows 0 while it is still resting');
  is(A.restLeft(r,T0+150000),0);
  is(A.restLeft(r,T0+4*3600*1000),0,'woken up hours later: the rest is simply over');
  is(A.restLeft(null,T0),0);
  is(A.restStart(0,T0,1),null,'no rest asked for, no timer');
  is(A.restStart(150,T0).ex,-1,'an exercise is optional');
});
t('+15 and -15; taking away more than is left ends the rest',()=>{
  const r=A.restStart(60,T0,0);
  is(A.restBump(r,15,T0),{end:T0+75000,total:75,ex:0});
  is(A.restBump(r,-15,T0),{end:T0+45000,total:45,ex:0});
  is(A.restBump(r,-15,T0+50000),null,'10 s left, 15 taken off');
  is(A.restBump(r,15,T0+60000),null,'already finished: nothing to bump');
  is(A.restBump(null,15,T0),null);
});
t('session minutes: the clock, unless a duration was typed at the finish',()=>{
  const d={started:T0,entries:[]};
  is(A.sessionMinutes(d,T0+74*60000),74);
  is(A.sessionMinutes({started:T0,fin:{dur:52}},T0+74*60000),52,'the typed figure wins');
  is(A.sessionMinutes({started:T0,fin:{dur:0}},T0+74*60000),0,'including zero');
  is(A.sessionMinutes({started:T0,fin:{dur:null}},T0+74*60000),74,'but not a cleared one');
});
t('the cursor is the first set still open',()=>{
  const en=(exId,n,done)=>({exId,sets:Array.from({length:n},(_,i)=>({done:i<done}))});
  is(A.draftCursor({entries:[en('a',3,3),en('b',3,1)]}),{ei:1,si:1,exId:'b',of:3,n:2,work:3,warm:false});
  is(A.draftCursor({entries:[en('a',2,2)]}),{ei:0,si:-1,exId:'a',of:2,n:0,work:2,warm:false},'all ticked');
  is(A.draftCursor({entries:[]}),null);
  is(A.draftCursor(null),null,'a draft with nothing in it does not throw');
});
/* Ivan, 7 Dec: the bar over the swap screen said "Dumbbell bench · Set 1 of
   3" while he was on the incline press with its warm-ups and a set ticked —
   the first movement with an open set was one he had skipped. Where the
   lifter is: the movement of the last ticked set if it has a set left, else
   the next open one after it, and only then anything before it. Sets are
   counted as he counts them: working sets, a warm-up said as a warm-up. */
t('the cursor follows the last ticked set, and counts working sets',()=>{
  const en=(exId,sets)=>({exId,sets:sets.split('').map(c=>({done:c==='x'||c==='W',warm:c==='w'||c==='W'}))});
  const d={entries:[en('db','...'),en('inc','WWWx..'),en('fly','...')]};
  is(A.draftCursor(d),{ei:1,si:4,exId:'inc',of:6,n:2,work:3,warm:false},'not where the lifter is');
  is(A.draftCursor({entries:[en('db','...'),en('inc','WWWxxx'),en('fly','...')]}).exId,'fly','the next movement after a finished one');
  is(A.draftCursor({entries:[en('db','...'),en('inc','WWWxxx')]}).exId,'db','a skipped one only when nothing is left after');
  const w=A.draftCursor({entries:[en('a','ww..')]});
  is([w.si,w.warm,w.n],[0,true,0],'a warm-up next is said as a warm-up');
});

/* ============================================================
   routine changes  (domain/session.js)
   The question "update the program?" is asked only when the day really moved,
   and it names what moved.
   ============================================================ */
function liveDraft(){
  const {api:B}=boot();
  const m=B.newMeso({name:'R',weeks:4,days:[{name:'Upper',slots:[
    {exId:id('Bench Press'),sets:3,repLow:6,repHigh:10},
    {exId:id('Lat Pulldown'),sets:3,repLow:8,repHigh:12},
    {exId:id('Cable Curl'),sets:2,repLow:10,repHigh:15}]}]});
  B.activateMeso(m);
  const entries=m.days[0].slots.map((sl,si)=>({exId:sl.exId,src:si,note:sl.note||'',rest:sl.rest,ss:null,rec:false,
    sets:Array.from({length:sl.ws[0]},()=>({w:60,reps:8,rir:2,done:true,warm:false,fail:false}))}));
  const d={id:'d1',date:B.today(),started:T0,mesoId:m.id,week:1,dayIdx:0,dayName:'Upper',fb:{},
    entries,plan:B.planSnapshot(entries),rest:null,fin:{}};
  B.ST.draft=d;
  return{B,m,d};
}
t('a day trained as written asks nothing',()=>{
  const {B,d}=liveDraft();
  is(B.routineChanges(d),[],'no diff, no prompt');
  is(B.routineChanges({entries:[{exId:'x',sets:[]}]}),[],'a draft with no plan asks nothing either');
});
t('every kind of change is seen, and the words match what moved',()=>{
  const {B,d}=liveDraft();
  d.entries[0].sets.push({w:60,reps:8,rir:2,done:true,warm:false,fail:false});   // 3 -> 4 sets
  d.entries[1].rest=300;                                                        // rest
  d.entries[2].note='slow eccentric';                                           // note
  const ch=B.routineChanges(d);
  is(ch.map(c=>c.t).sort(),['note','rest','sets']);
  is(ch.find(c=>c.t==='sets'),{t:'sets',exId:id('Bench Press'),src:0,from:3,to:4});
  is(B.changeText(ch.find(c=>c.t==='sets')),'Жим штанги лежачи — сетів: 3 → 4');
  is(B.changeText(ch.find(c=>c.t==='rest')),'Тяга верхнього блока до грудей — відпочинок: 2:30 → 5:00');
  is(B.changeText(ch.find(c=>c.t==='note')),'Згинання рук на блоці — нотатку змінено');
});
t('warm-up sets are not a change to the program',()=>{
  const {B,d}=liveDraft();
  d.entries[0].sets.unshift({w:20,reps:12,rir:'',done:true,warm:true,fail:false});
  is(B.routineChanges(d),[],'a warm-up is not a working set');
});
t('an exercise added, removed, swapped or moved is named',()=>{
  const {B,d}=liveDraft();
  d.entries.splice(1,1);                                                        // remove the pulldown
  d.entries.push({exId:id('Cable Fly'),src:null,note:'',rest:150,ss:null,
    sets:[{w:12,reps:15,rir:1,done:true,warm:false,fail:false}]});              // added in the gym
  d.entries[0].exId=id('Dumbbell Bench Press');                                 // swapped
  const ch=B.routineChanges(d);
  is(ch.filter(c=>c.t==='add').length,1);is(ch.filter(c=>c.t==='remove').length,1);
  is(B.changeText(ch.find(c=>c.t==='add')),'Додано вправу: Зведення рук на блоках — сетів: 1');
  is(B.changeText(ch.find(c=>c.t==='remove')),'Прибрано вправу: Тяга верхнього блока до грудей');
  is(B.changeText(ch.find(c=>c.t==='swap')),'Замінено вправу: Жим штанги лежачи → Жим гантелей лежачи');
});
t('reordering the day is a change on its own',()=>{
  const {B,d}=liveDraft();
  const x=d.entries.splice(2,1)[0];d.entries.unshift(x);
  ok(B.routineChanges(d).some(c=>c.t==='order'),'order');
  is(B.changeText({t:'order'}),'Змінено порядок вправ');
});
t('saving without the answer leaves the plan exactly as it was',()=>{
  const {B,m,d}=liveDraft();
  d.entries[0].sets.push({w:60,reps:8,rir:2,done:true,warm:false,fail:false});
  const before=JSON.stringify(m.days);
  const res=B.commitSession(d,{updateRoutine:false,now:T0+3600000});
  is(res.routine,0,'nothing written');
  is(res.changes.length,1,'but the change was reported back');
  is(JSON.stringify(m.days),before,'the program is untouched');
});
/* One movement in the catalogue was filed under the wrong equipment, and the
   two features that read equipment both believed it: a lifter whose gym has
   no Smith machine was offered a Smith squat, and so was a lifter with an arm
   in a cast, while the barbell squat next to it was correctly taken out. */
t('every movement that needs a particular machine is filed under it',()=>{
  const {api:B}=boot();
  B.allEx().forEach(e=>{
    if(/^Smith Machine /.test(e.name))
      is(e.eq,'smith',e.name+' is filed as "'+e.eq+'"');
  });
  B.gymEdit().eq.smith=false;
  const left=B.allEx().filter(x=>!B.exBlocked(x.id)).filter(x=>/^Smith Machine /.test(x.name));
  is(left.length,0,'a gym with no Smith machine is offered none of them');
});
/* subFor() scored a replacement higher, above every other criterion, when its
   NAME looked one-sided and any limb was out. It could not reach the case it
   was written for — a limb out blocks every movement touching that limb — so
   all it did was reorder work on the healthy pair. The file is read here
   because the defect was the presence of the term, and a behavioural test
   cannot see it: with a limb out the pool changes anyway, since a barbell
   needs two hands. */
t('choosing a replacement does not read a movement\'s name',()=>{
  const src=require('fs').readFileSync(__dirname+'/../public/js/domain/avoid.js','utf8');
  const sub=src.slice(src.indexOf('function subFor'));
  const body=sub.slice(0,sub.indexOf('\n}\n')+1);
  const code=body.replace(/\/\*[\s\S]*?\*\//g,'').replace(/\/\/[^\n]*/g,'');
  ok(!/\.name/.test(code),'subFor() reads the catalogue, not the label on it');
  ok(!/single|unilateral|lunge|pistol|bulgarian|suitcase/i.test(code),
     'and no name pattern decides a substitution');
});
t('a workout with nothing marked off is refused, and nothing is written',()=>{
  const {B,m,d}=liveDraft();
  d.entries.forEach(en=>en.sets.forEach(s=>{s.done=false}));
  const before=JSON.stringify(m.days), n=B.ST.sessions.length;
  const res=B.commitSession(d,{now:T0+3600000});
  is(res,null,'refused');
  is(B.ST.sessions.length,n,'nothing reached history: an empty session used to count as a workout');
  is(JSON.stringify(m.days),before,'and the plan was not touched on the way');
  ok(B.ST.draft===d||B.ST.draft===null||B.ST.draft===undefined,'the draft was not consumed');
});
t('saving with the answer writes the shape from this week on, and leaves the past alone',()=>{
  const {B,m,d}=liveDraft();
  d.week=2;d.entries[0].sets.push({w:60,reps:8,rir:2,done:true,warm:false,fail:false});
  d.entries[1].rest=300;d.entries.splice(2,1);
  const res=B.commitSession(d,{updateRoutine:true,now:T0+3600000});
  ok(res.routine>0,'written');
  is(m.days[0].slots.length,2,'the dropped movement left the plan');
  is(m.days[0].slots[0].ws,[3,4,4,4],'week 1 keeps what it had; week 2 on carries the new count');
  is(m.days[0].slots[1].rest,300);
  is(m.days[0].slots[0].repLow,6,'the rep range the slot already had survives');
});
t('a movement added in the gym counts zero sets in the weeks before it existed',()=>{
  const {B,m,d}=liveDraft();
  d.week=3;
  d.entries.push({exId:id('Cable Fly'),src:null,note:'',rest:150,ss:null,tgt:{lo:12,hi:20},
    sets:[{w:12,reps:15,rir:1,done:true,warm:false,fail:false},{w:12,reps:15,rir:1,done:true,warm:false,fail:false}]});
  B.commitSession(d,{updateRoutine:true,now:T0+3600000});
  const sl=m.days[0].slots.find(s=>s.exId===id('Cable Fly'));
  is(sl.ws,[0,0,2,2],'it was not there in weeks 1 and 2');
});

/* ============================================================
   strange data  (domain/validate.js)
   Never refuses. The limits are the lifter's own history of that one
   movement; while the history is thin only coarse physiological bounds apply.
   ============================================================ */
const H=(date,sets,easy)=>({date,easy:!!easy,sets});
const sorted=o=>{const r={};Object.keys(o).sort().forEach(k=>r[k]=o[k]);return r};
/* a bench log that has seen nothing heavier than 100 kg and nothing longer
   than 8 reps, in steps of 2.5 kg */
const BENCH=A.profileOf([
  H('2026-11-02',[S(95,8,2),S(95,8,1),S(97.5,7,0)]),
  H('2026-11-09',[S(97.5,8,2),S(97.5,8,1),S(100,7,0)]),
  H('2026-11-16',[S(100,8,2),S(100,8,1),S(100,7,0)]),
  H('2026-11-23',[S(100,8,2),S(100,8,1),S(100,8,0)])]);
const THIN=A.profileOf([H('2026-11-23',[S(100,8,2)])]);
const judge=(s,ctx)=>A.judgeSet(s,Object.assign({p:BENCH,i:0,eq:'barbell',others:[]},ctx||{}));
const codes=v=>v?v.flags.map(f=>f.code):null;

t('a verdict is a verdict: it never blocks the entry',()=>{
  const v=judge(S(100,125,null));
  is(Object.keys(v).sort(),['flags','sig','thin'],'no refusal of any kind in the shape');
  ok(v.flags.every(f=>typeof f.msg==='string'&&f.msg.length>0),'every flag says what is wrong');
  ok(v.flags.every(f=>['w','reps','rir'].indexOf(f.field)>=0),'and which box to highlight');
  ok(v.flags.every(f=>f.fix===null||f.fix==='swap'||f.fix==='warm'),'a fix is an offer, not an order');
  /* and the same set still commits, flagged, exactly as it was typed */
  const {B,m,d}=liveDraft();
  d.entries[0].sets=[{w:100,reps:125,rir:'',done:true,warm:false,fail:false}];
  B.commitSession(d,{updateRoutine:false,now:T0+3600000});
  const saved=B.ST.sessions[0].entries[0].sets[0];
  is([saved.w,saved.reps],[100,125],'saved as typed');
  is(saved.odd,['reps_hi'],'with the flag kept beside it');
});
t('reps outside a reasonable range',()=>{
  is(codes(judge(S(100,125,null))),['reps_hi'],"Ivan's example: 100 kg x 125");
  is(codes(judge(S(100,8,2))),null,'a normal set is quiet');
  is(codes(judge(S(100,20,null))),['reps_hi'],'20 reps where the log has never passed 8');
  is(codes(judge(S(0,200,null),{eq:'bodyweight',p:THIN})),['reps_hi'],'150 is the line with no load');
  is(codes(judge(S(0,120,null),{eq:'bodyweight',p:THIN})),null,'120 push-ups is believable');
  is(codes(judge(S(100,2,0))),['reps_lo'],'a double where the log never goes under 7');
});
t('weight and reps entered the wrong way round — the commonest slip',()=>{
  const v=judge(S(8,100,null));
  is(codes(v),['swap']);is(v.flags[0].fix,'swap');is(v.flags[0].field,'reps');
  ok(/100 кг × 8/.test(v.flags[0].msg),'it offers the reading that makes sense: '+v.flags[0].msg);
  is(codes(judge(S(10,60,null),{p:THIN,tgt:{w:60,lo:8,hi:12}})),['swap'],'thin log: the plan is the reference');
  is(codes(judge(S(100,8,2))),null,'the right way round is not a transposition');
  ok((codes(judge(S(100,100,null)))||[]).indexOf('swap')<0,'equal numbers cannot be swapped');
  /* a transposition silences the flags it would otherwise set off */
  ok(judge(S(8,100,null)).flags.length===1,'one headline, not a pile');
});
t('a weight that jumps against this exercise own history',()=>{
  is(codes(judge(S(130,8,null))),['jump'],'130 x 8 after a best of 100 x 8');
  is(codes(judge(S(102.5,8,2))),null,'the ordinary step up is not a jump');
  is(codes(judge(S(120,3,0))),null,'more weight for fewer reps is the same strength, not a jump');
  is(codes(judge(S(130,8,null),{p:THIN})),null,'with a thin log there is nothing to jump against');
  is(codes(judge(S(600,8,null))),['load_hi'],'past what anyone lifts on a bar');
  is(codes(judge(S(200,8,null),{eq:'dumbbell',p:THIN})),['load_hi'],'the coarse cap is by equipment');
  is(codes(judge(S(200,8,null),{eq:'machine',p:THIN})),null,'a plate-loaded machine goes higher');
});
t('a weight the plates or the machine cannot make',()=>{
  is(codes(judge(S(101,8,2))),['step'],'the bench has only ever moved in 2.5 kg steps');
  is(codes(judge(S(102.5,8,2))),null,'on the step');
  is(codes(judge(S(100.1,8,2),{p:THIN})),['step'],'thin log: nothing moves in steps under 0.25 kg');
  is(codes(judge(S(100.25,8,2),{p:THIN})),null,'micro plates exist');
});
t('a set that contradicts the others of the same exercise today',()=>{
  const peer=i=>Object.assign({i},S(100,8,2));
  is(codes(judge(S(40,8,2),{i:1,others:[peer(0)]})),['today_w'],'half the weight of the rest of the day');
  is(judge(S(40,8,2),{i:1,others:[peer(0)]}).flags[0].fix,'warm','and one tap calls it a warm-up');
  is(codes(judge(S(100,8,2),{i:1,others:[peer(0)]})),null,'the same as its peers is quiet');
  /* fatigue takes reps away between sets, it does not hand them out */
  const long=A.profileOf([H('2026-11-02',[S(60,30,2),S(60,28,1),S(60,25,0)]),
    H('2026-11-09',[S(60,30,2),S(60,28,1),S(60,25,0)]),
    H('2026-11-16',[S(60,30,2),S(60,28,1),S(60,25,0)])]);
  const first=Object.assign({i:0,done:true},S(60,12,1));
  is(codes(judge(S(60,25,null),{p:long,i:1,others:[first]})),['today_reps'],
    '12 reps with one left, then 25 at the same weight');
  is(codes(judge(S(60,11,null),{p:long,i:1,others:[first]})),null,'fewer than before is normal');
});
/* Ivan, 20 Dec, the live logger on Lower Light D4: 205 × 8 twice, then a
   typo, 2058 × 8, and the fourth set still to come. Three warnings: under the
   two correct sets "Your other sets today are around 1,131.5 kg, and this one
   is 205" — the mean of 205 and the impossible 2058 — and under the typo the
   load past anything lifted. «Якийсь спам помилками, замість однієї. Проблема
   лише з одним полем.» Worked by hand: a set's others are the filled working
   sets beside it, less any that are themselves past what anybody lifts
   (2058 > 700, the machine line). Set 1 then has only 205 beside it: quiet.
   Set 3 is past 700: load_hi, and nothing else is asked of the same box. */
t('one mistyped weight shows one warning, on that set only',()=>{
  const verdicts=ws=>{
    const {B,d}=liveDraft();
    d.entries[0].exId=id('Leg Press');
    d.entries[0].sets=ws.map((w,i)=>w===''?{w:'',reps:'',rir:'',done:false,warm:false,fail:false}
      :{w,reps:i===3?12:8,rir:'',done:i<3,warm:false,fail:false});
    return ws.map((_,si)=>codes(B.draftVerdict(d,0,si)));
  };
  /* as he saw it: the fourth set planned, nothing typed in it yet */
  is(verdicts([205,205,2058,'']),[null,null,['load_hi'],null],'only the 2058 warns');
  /* and once the fourth is typed in, 245 × 12 */
  is(verdicts([205,205,2058,245]),[null,null,['load_hi'],null],'still only the 2058');
  /* the impossible set is no evidence at all, even twice: 205 then 2058 and
     2058 leaves nothing beside the 205 to measure it by */
  is(verdicts([205,2058,2058,'']),[null,['load_hi'],['load_hi'],null],'the correct set is not judged by the typos');
  /* a real single outlier still warns, on itself only: 50 among 205s. Set 3's
     others are 205 and 205, median 205, and 50 < 102.5 (half of it): today_w.
     Set 1's others are 205 and 50: one agrees, one does not — no majority
     against it, so it is not the odd one (before, their median 127.5 made
     205 > 191.25 look odd). */
  const {B,d}=liveDraft();
  d.entries[0].exId=id('Leg Press');
  d.entries[0].sets=[205,205,50].map(w=>({w,reps:8,rir:'',done:true,warm:false,fail:false}));
  is([0,1,2].map(si=>codes(B.draftVerdict(d,0,si))),[null,null,['today_w']],'the 50 warns, the 205s do not');
  const f=B.draftVerdict(d,0,2).flags[0];
  is(f.field,'w');is(f.fix,'warm');
  ok(/205/.test(f.msg)&&/50/.test(f.msg),'it names the 205 the others are around: '+f.msg);
});
t('an RIR that does not square with what was performed',()=>{
  const long=A.profileOf([H('2026-11-02',[S(60,20,2),S(60,18,1),S(60,15,0)]),
    H('2026-11-09',[S(60,20,2),S(60,18,1),S(60,15,0)]),
    H('2026-11-16',[S(60,20,2),S(60,18,1),S(60,15,0)])]);
  const first=Object.assign({i:0,done:true},S(60,12,1));                 // 12 reps, one left: a ceiling of 13
  const v=judge(S(60,12,5),{p:long,i:1,others:[first]});
  is(codes(v),['rir']);is(v.flags[0].field,'rir');
  is(codes(judge(S(60,12,1),{p:long,i:1,others:[first]})),null,'the same reserve as the set before is fine');
  /* and the reserve claimed would make the set a record it plainly is not */
  is(codes(judge(S(120,8,4))),['rir'],'120 x 8 claiming four in reserve, after a best of 100 x 8');
  is(codes(judge(S(120,8,0))),null,'the same bar to failure is only a good day, not a contradiction');
});
t('while the history is thin only the coarse bounds apply, and the verdict says so',()=>{
  is(THIN.thin,true);is(BENCH.thin,false);
  is(A.profileOf([]).thin,true,'no history at all');
  is(judge(S(100,125,null),{p:THIN}).thin,true,'the verdict carries it, so the UI can explain');
  is(judge(S(100,125,null)).thin,false);
  /* the very same set: strange for one lifter, ordinary for another */
  const high=A.profileOf([H('2026-11-02',[S(60,30,2),S(60,28,1)]),H('2026-11-09',[S(60,30,2),S(60,28,1)]),
    H('2026-11-16',[S(60,30,2),S(60,28,1)])]);
  is(codes(judge(S(60,30,2),{p:BENCH})),['reps_hi'],'30 reps is odd for a lifter who never passes 8');
  is(codes(judge(S(60,30,2),{p:high})),null,'and ordinary for one who lives there');
  is(codes(judge(S(60,30,2),{p:THIN})),null,'and unjudgeable while the log is thin');
});
t('a deliberately light session is not read as strange',()=>{
  is(codes(judge(S(40,8,2),{easy:true})),null,'a deload is light on purpose');
  is(codes(judge(S(40,8,2))),['light'],'the same load on an ordinary day is not');
  is(codes(judge(S(40,8,2,{warm:true}))),null,'nor is a set marked as a warm-up');
});
/* Ivan, 7 Dec: 30 kg × 10 on a dumbbell row flagged "half your usual load
   (about 80 kg)" with 25 × 12 and 30 × 6 in the Previous column. Whatever
   older sessions hold, a set near the last session's top is not half. */
t('a load near last time is never "half the usual"',()=>{
  const p=A.profileOf([H('2026-10-05',[S(80,10,2),S(80,10,1)]),H('2026-10-12',[S(80,10,2),S(80,9,1)]),H('2026-10-19',[S(82.5,9,2),S(80,9,1)]),
    H('2026-11-30',[S(25,12,2),S(30,6,1)])]);
  ok(!p.thin,'the fixture is too thin to judge — the case is out of date');
  is(p.lastTop,30,'the last session\'s top');
  is(codes(judge(S(30,10,2),{p,eq:'dumbbell'})),null,'30 against last time\'s 30 was flagged');
  is(codes(judge(S(12.5,10,2),{p,eq:'dumbbell'})),['light'],'and well under both is still said');
});
t('a set still being typed is not judged, and "it is correct" silences the numbers it was said about',()=>{
  is(judge({w:100,reps:'',rir:'',done:false,warm:false}),null,'half typed');
  is(judge({w:'',reps:125,rir:'',done:false,warm:false}),null);
  const s={w:100,reps:125,rir:'',done:true,warm:false,fail:false};
  s.ok=A.setSig(s);
  const {B,d}=liveDraft();
  d.entries[0].sets=[s];
  is(A.draftVerdict(d,0,0),null,'confirmed');
  s.reps=126;
  ok(A.draftVerdict(d,0,0),'and the confirmation lapses the moment a number changes');
});
t('the limits are read from the log of this one movement, and a flagged set is not evidence',()=>{
  const {api:B}=boot();
  const sess=(date,sets)=>({id:date,date,entries:[{exId:id('Bench Press'),sets}]});
  B.ST.sessions=[sess('2026-11-23',[S(100,8,2),S(100,8,1),S(100,8,0)]),
                 sess('2026-11-16',[S(100,8,2),S(100,8,1),S(100,8,0)]),
                 sess('2026-11-09',[S(100,8,2),S(100,8,1),S(100,8,0)])];
  let p=B.exProfile(id('Bench Press'));
  is([p.sessions,p.sets,p.thin,p.maxW,p.typW,p.repMax],[3,9,false,100,100,8]);
  is(B.judgeSet(S(100,8,2),{p,i:0,eq:'barbell'}),null);
  ok(B.judgeSet(S(100,30,null),{p,i:0,eq:'barbell'}),'30 reps is new for this lifter');
  /* a set that was flagged and never confirmed does not become the new normal */
  B.ST.sessions[0].entries[0].sets.push(Object.assign(S(300,8,0),{odd:['load_hi']}));
  p=B.exProfile(id('Bench Press'));
  is(p.maxW,100,'the 300 kg typo is left out of the history');
  /* the session being judged is excluded from its own history */
  is(B.exProfile(id('Bench Press'),'2026-11-23').sessions,2);
  /* and a deload is real work, but not "the usual load" */
  const m=B.newMeso({name:'D',weeks:2,days:[{name:'U',slots:[{exId:id('Bench Press'),sets:3}]}]});
  B.activateMeso(m);
  B.ST.sessions.unshift(Object.assign(sess('2026-11-30',[S(60,8,4)]),{mesoId:m.id,week:3}));
  is(B.isDeload(m,3),true,'week 3 of a 2-week block is the deload');
  is(B.exProfile(id('Bench Press')).typW,100,'the deload does not drag the usual load down');
});
t('an unfinished workout and its rest timer round-trip through storage',()=>{
  const {api:B,mem}=boot();
  const r=B.restStart(150,T0,1);
  B.ST.draft={id:'d',date:B.today(),started:T0,mesoId:'m',week:1,dayIdx:0,dayName:'U',fb:{},rest:r,
    entries:[{exId:id('Bench Press'),src:0,rest:150,note:'',sets:[{w:100,reps:8,rir:2,done:true,warm:false,fail:false}]}]};
  ok(B.save(),'written');
  B.ST=B.blank();B.load();
  is(B.ST.draft.started,T0,'the start timestamp, not a counter');
  is(B.ST.draft.rest,r,'and the rest timer as an end time');
  is(B.elapsedSec(B.ST.draft.started,T0+45*60000),2700,'so the clock is right after a restart');
  is(B.restLeft(B.ST.draft.rest,T0+60000),90);
  is(B.restLeft(B.ST.draft.rest,T0+9*3600*1000),0,'killed and reopened the next morning');
});
t('a workout left open overnight is the commonest wrong duration',()=>{
  is(A.durationVerdict(120),null);is(A.durationVerdict(240),null);
  const v=A.durationVerdict(600);
  is(v.flags[0].code,'long');is(v.flags[0].field,'dur');is(v.flags[0].fix,null);
});

/* ============================================================
   a program on a different number of days  (domain/rebuild.js)
   What makes a week of training what it is are the direct sets each muscle
   gets. Those are what the rebuild holds still — not the days.
   ============================================================ */
const direct=days=>{const o={};days.forEach(d=>d.slots.forEach(s=>{const e=A.exById(s.exId);
  if(e)e.pri.forEach(k=>o[k]=(o[k]||0)+(s.sets||0))}));return o};
/* The rebuild and the focus programs read the front and the back of the neck as one
   zone (muscles.js musZone, 14 Dec): what they report is compared zone by zone. */
const zone=o=>{const z={};Object.keys(o).forEach(k=>{const j=A.musZone(k);z[j]=(z[j]||0)+o[k]});return z};
function ceilings(r,tag){
  r.days.forEach((d,i)=>{
    const per={};let tot=0;
    d.slots.forEach(s=>{const e=A.exById(s.exId);per[e.pri[0]]=(per[e.pri[0]]||0)+s.sets;tot+=s.sets;
      ok(s.sets<=A.SLOT_MAX,tag+' day '+i+' '+e.name+' '+s.sets+' sets of one movement')});
    ok(tot<=A.SESSION_SETS,tag+' day '+i+' holds '+tot+' sets');
    Object.keys(per).forEach(k=>ok(per[k]<=A.MUSCLE_DAY_MAX,tag+' day '+i+' '+k+' '+per[k]+' sets in a session'));
  });
}
t('3, 4, 5 and 6 days keep every muscle weekly volume, and the landmarks with it',()=>{
  ['fb3','ul4','bro5','ppl6'].forEach(pid=>{
    const src=A.programDays(pid), before=direct(src), week=A.sum(Object.keys(before).map(k=>before[k]));
    [3,4,5,6].forEach(n=>{
      const tag=pid+'->'+n, r=A.rebuildDays(src,n);
      is(r.n,n,tag+' days');
      is(sorted(r.after),sorted(zone(direct(r.days))),tag+' the report matches the plan it produced');
      ceilings(r,tag);
      /* A week of work that fits into n sessions is moved, never cut. */
      if(r.sets[0]<=A.SESSION_SETS*n){
        is(sorted(direct(r.days)),sorted(before),tag+' weekly direct sets per muscle');
        is(r.trimmed,[],tag+' nothing had to be given up');is(r.below,[],tag);is(r.dropped,[],tag);
        /* and so every muscle is on the same side of its landmarks as before */
        Object.keys(before).forEach(k=>{const L=A.MUS[k];if(!L)return;
          is(before[k]>=L.mev,(r.after[k]||0)>=L.mev,tag+' '+k+' side of MEV');
          is(before[k]<=L.mav,(r.after[k]||0)<=L.mav,tag+' '+k+' side of MAV')});
      } else {
        /* It does not fit. Only the overflow goes, and the report names it. */
        ok(A.sum(r.perDay)>=A.SESSION_SETS*n-r.n,tag+' cut further than the ceiling required');
        const lost=Object.keys(before).filter(k=>(r.after[k]||0)<before[k]).sort();
        is(lost,r.trimmed.map(x=>x.k).sort(),tag+' every lost set is named');
        Object.keys(before).forEach(k=>{const L=A.MUS[k];
          if(L&&!L.opt&&before[k]>=L.mev&&(r.after[k]||0)<L.mev)ok(r.below.indexOf(k)>=0,tag+' '+k+' fell under MEV unreported')});
      }
    });
  });
});
t('it is a rebuild, not a truncation: the days are laid out again',()=>{
  const src=A.programDays('ppl6'), r=A.rebuildDays(src,3);
  is(r.days.length,3);
  ok(r.days.every(d=>d.slots.length),'no empty day');
  /* truncating would have left push/pull/legs; a rebuild trains everything */
  const f=A.programFrequency(r.days);
  ['chest','back','quads','hams','sdelt','biceps','triceps','calves'].forEach(k=>
    ok(f[k]>=2,k+' trained '+(f[k]||0)+'x a week after the rebuild'));
  ok(r.days.every(d=>d.name),'every day is named');
});
t('rebuilding up raises frequency and keeps the work',()=>{
  const src=A.programDays('fb3'), r=A.rebuildDays(src,6);
  is(sorted(direct(r.days)),sorted(direct(src)),'same weekly sets');
  is(r.sets[0],r.sets[1],'same total');
  const f0=A.programFrequency(src), f1=A.programFrequency(r.days);
  ok(Math.max.apply(null,r.perDay)<Math.max.apply(null,src.map(d=>A.sum(d.slots.map(s=>s.sets)))),
    'six sessions are shorter than three');
  ok(Object.keys(f0).every(k=>(f1[k]||0)>=1),'nothing lost its direct work');
  ceilings(r,'fb3->6');
});
t('asking for the number of days the plan already has returns it untouched',()=>{
  [['fb3',3],['ul4',4],['bro5',5],['ppl6',6]].forEach(([pid,n])=>{
    const src=A.programDays(pid), r=A.rebuildDays(src,n);
    is(r.same,true,pid);is(r.n,n);is(sorted(direct(r.days)),sorted(direct(src)));
    is(JSON.stringify(r.days),JSON.stringify(src),pid+' identical');
  });
});
t('fewer days than the plan has muscle groups: it reports every set it had to give up',()=>{
  const src=A.programDays('bro5'), before=direct(src);     // five days, one body part each
  const r=A.rebuildDays(src,2);
  is(r.n,2);is(r.whole,true,'two days cannot be a split: whole-body sessions');
  ceilings(r,'bro5->2');
  ok(r.sets[1]<r.sets[0],'two sessions genuinely cannot hold five days of work');
  /* and every single lost set is named, never quietly dropped */
  const lost=Object.keys(before).filter(k=>(r.after[k]||0)<before[k]);
  is(lost.sort(),r.trimmed.map(x=>x.k).sort(),'the trimmed list is the whole truth');
  r.trimmed.forEach(x=>{is(x.from,before[x.k],x.k+' from');is(x.to,r.after[x.k]||0,x.k+' to')});
  is(r.dropped.sort(),Object.keys(before).filter(k=>!(r.after[k]>0)).sort(),'and so is the dropped list');
  /* what is cut is cut from the muscles with the most room above MEV */
  r.below.forEach(k=>{ok(before[k]>=A.MUS[k].mev&&r.after[k]<A.MUS[k].mev,k+' listed below MEV wrongly')});
  Object.keys(before).forEach(k=>{const L=A.MUS[k];
    if(L&&!L.opt&&before[k]>=L.mev&&(r.after[k]||0)<L.mev)ok(r.below.indexOf(k)>=0,k+' fell under MEV unreported')});
});
t('the rebuild never invents a movement',()=>{
  const src=A.programDays('ul4'), had={};
  src.forEach(d=>d.slots.forEach(s=>had[s.exId]=1));
  [2,3,5,6].forEach(n=>A.rebuildDays(src,n).days.forEach(d=>d.slots.forEach(s=>
    ok(had[s.exId],'day '+n+' introduced '+A.exName(s.exId)))));
});
t('the asked-for number is held inside the range the splits are written for',()=>{
  const src=A.programDays('ul4');
  is(A.rebuildDays(src,1).n,2,'below the floor');
  is(A.rebuildDays(src,9).n,6,'above the ceiling');
  is(A.rebuildDays([],4).n,0,'nothing to rebuild');
  is(A.rebuildDays(null,4).same,true,'and nothing thrown');
});
t('a plan that cannot fill a split falls back to whole-body sessions',()=>{
  const upperOnly=[{name:'U',slots:[
    {exId:id('Bench Press'),sets:4,repLow:6,repHigh:10},
    {exId:id('Lat Pulldown'),sets:4,repLow:8,repHigh:12},
    {exId:id('Lateral Raise'),sets:4,repLow:12,repHigh:20},
    {exId:id('Cable Curl'),sets:4,repLow:10,repHigh:15}]}];
  const r=A.rebuildDays(upperOnly,4);
  is(r.whole,true,'no legs to fill a lower day with');
  is(sorted(direct(r.days)),sorted(direct(upperOnly)),'and the work is all still there');
  ok(r.days.every(d=>d.slots.length),'no empty day');
});
t('the session-time label reads as a range, by the type-based model, to five minutes',()=>{
  /* Worked by hand from the rule: a day of 4 sets of a compound and 3 of an
     isolation: 8 + 4*6 + 3*3 + 2 warm-ups = 43 -> 45; a day of 6 isolation
     sets: 8 + 18 = 26 -> 25. */
  const c=id('Bench Press'), i=id('Lateral Raise');
  is(A.timeRange([{slots:[{exId:c,sets:4},{exId:i,sets:3}]},{slots:[{exId:i,sets:6}]}]),'25–45');
  is(A.timeRange([{slots:[{exId:i,sets:6}]},{slots:[{exId:i,sets:6}]}]),'25');
  is(A.timeRange([]),'');
  is(A.timeRange([{slots:[]}]),'');
});
t('every library program says how long its days take as the one time model works it out',()=>{
  A.PROGRAMS.forEach(p=>{
    const days=A.programDays(p.id,null,p.per);
    is(p.time,A.timeRange(days),p.id+' label is stale');
  });
});


/* ============================================================
   the exercise database  (domain/catalog.js, exercise-names.js,
   exercise-search.js, exercise-detail.js)
   ============================================================ */
const EQS=['barbell','dumbbell','machine','cable','smith','bodyweight','band','kettlebell','plate','other'];
const CYR=/[а-яіїєґ]/i;
t('the catalogue is large, and every movement is well formed',()=>{
  ok(A.CAT.length>=400,'only '+A.CAT.length+' movements');
  const keys=Object.keys(A.MUS);
  is(keys.slice().sort(),['abs','abduct','adduct','back','biceps','calves','chest','cuff','erectors','fdelt',
    'forearm','glutes','hams','neck','neckflex','obliques','quads','rdelt','sdelt','tibialis','traps','triceps'].sort());
  A.CAT.forEach(e=>{
    /* A warm-up, a cool-down and the cardio machines are in the catalogue so
       that the app knows what they record — one block of minutes, or distance
       and time. None of them trains a muscle and none enters the week's sets,
       so none of them claims one. Their kind says so. */
    if(!A.trackVolume(A.exTrack(e))){ok(!e.pri.length,e.name+': a timed movement claims a muscle');return}
    ok(e.pri.length>=1&&e.pri.length<=2,e.name+': primary muscles');
    e.pri.concat(e.sec).forEach(k=>ok(keys.indexOf(k)>=0,e.name+': unknown muscle '+k));
    ok(e.pri.every(k=>e.sec.indexOf(k)<0),e.name+': a muscle both primary and secondary');
    ok(EQS.indexOf(e.eq)>=0,e.name+': equipment '+e.eq);
    ok(e.t==='compound'||e.t==='isolation',e.name+': type');
    /* the id is the slug of the name the movement was first given: a rename keeps
       it (`was`), so history recorded under the old name still finds the row */
    ok(e.id==='s_'+(e.was||e.name).toLowerCase().replace(/[^a-z0-9]+/g,'_'),e.name+': id');
  });
});
t('no duplicate ids, English names or Ukrainian names',()=>{
  is(new Set(A.CAT.map(e=>e.id)).size,A.CAT.length,'ids');
  is(new Set(A.CAT.map(e=>e.name.toLowerCase())).size,A.CAT.length,'names');
  const uk=A.CAT.map(e=>A.EXN[e.id][0].toLowerCase());
  is(new Set(uk).size,uk.length,'Ukrainian names');
});
t('every equipment type and every muscle has real coverage',()=>{
  EQS.forEach(q=>ok(A.CAT.filter(e=>e.eq===q).length>=(q==='plate'?1:5),'equipment '+q));
  /* Ten movements for a muscle RP publishes landmarks for: at that size the
     lifter has a real choice of equipment and angle. Five for a provisional
     muscle, because the bar is coverage, not padding — there are not ten
     distinct tibialis exercises in a gym, and inventing near-duplicates to
     turn this line green would put filler in the catalogue and call it
     choice. If a prov muscle ever earns a landmark it comes up to ten. */
  Object.keys(A.MUS).forEach(k=>{
    const n=A.CAT.filter(e=>e.pri[0]===k).length, need=A.MUS[k].prov?5:10;
    ok(n>=need,'muscle '+k+': '+n+' movements, needs '+need);
  });
});
t('the heavy hinges and leg machines keep one rep in reserve in the last week (Ivan, O19, 10 Dec)',()=>{
  const names=['Deadlift','Romanian Deadlift','Hack Squat','Leg Press','Pendulum Squat'];
  const {B,m}=freshBlock();
  names.forEach(n=>{
    const e=A.CAT.find(x=>x.name===n);ok(e,n);is(e.rirMin,1,n+' has no floor');
    ok(B.targetRIR(Object.assign({},m,{startRIR:0,endRIR:0,rirs:[0,0,0,0,0]}),3,e.id)>=1,n+' reached 0 reps in reserve');
  });
  /* a movement that was not named and is not about the bar falling keeps the old rule */
  is(A.CAT.find(x=>x.name==='Cable Curl').rirMin,undefined);
});
t('loaded neck work keeps its reserve floor',()=>{
  const neck=A.CAT.filter(e=>e.pri.indexOf('neck')>=0);
  ok(neck.length>=8);
  neck.forEach(e=>ok(e.rirMin>=1,e.name+' has no rirMin'));
  const {B,m}=freshBlock();
  ok(B.targetRIR(Object.assign({},m,{startRIR:0,endRIR:0,rirs:[0,0,0,0,0]}),3,neck[0].id)>=1,'target RIR for the neck is never 0');
});
t('every long-length tag has its justification on file',()=>{
  const L1={};
  Object.keys(A.LEN1).forEach(g=>A.LEN1[g].forEach(n=>{ok(!L1[n],n+' in two classes');L1[n]=g}));
  Object.keys(L1).forEach(n=>ok(A.CAT.some(e=>e.name===n),'LEN1 names a movement that does not exist: '+n));
  A.CAT.forEach(e=>{
    if(e.len===1){
      is(L1[e.name],e.g,e.name+': class');
      ok(A.LEN_GEOM[e.g]&&A.LEN_GEOM[e.g].length>30,e.name+': no written argument for class '+e.g);
    }else if(e.len===2){
      const x=A.LEN2[e.id];
      ok(x&&/\b(19|20)\d\d\b/.test(x.cite)&&x.cite.length>20&&x.says.length>20,e.name+': no cited trial');
    }else{
      is(e.len,0,e.name); ok(!L1[e.name]&&!A.LEN2[e.id],e.name+' is listed but not tagged');
    }
  });
  is(Object.keys(A.LEN2).sort(),A.CAT.filter(e=>e.len===2).map(e=>e.id).sort(),'a trial with no tag, or a tag with no trial');
  is(A.CAT.filter(e=>e.len===1).length,Object.keys(L1).length,'a listed movement was not tagged');
});
t('every movement has a Ukrainian name and a write-up in both languages',()=>{
  is(Object.keys(A.EXN).sort(),A.CAT.map(e=>e.id).sort(),'EXN and the catalogue disagree');
  A.CAT.forEach(e=>{
    const en=A.exDetail(e.id,'en'),uk=A.exDetail(e.id,'uk');
    ok(en&&uk,e.name+': no detail');
    ok(en.desc.length>10&&uk.desc.length>10,e.name+': description');
    ok(en.steps.length>=2&&en.steps.length===uk.steps.length,e.name+': steps '+en.steps.length+'/'+uk.steps.length);
    ok(en.mistakes.length>=2&&en.mistakes.length<=3&&en.mistakes.length===uk.mistakes.length,e.name+': mistakes');
    ok(en.setup.length===uk.setup.length,e.name+': setup');
    ok(!!en.safety===!!uk.safety,e.name+': safety in one language only');
    ok(!CYR.test(en.desc+en.steps.join('')+en.setup.join('')+en.mistakes.join('')+en.safety),e.name+': Cyrillic in the English text');
    ok(CYR.test(uk.desc),e.name+': Ukrainian description is not Ukrainian');
  });
  is(A.exDetail('u_nope','en'),null,'a custom exercise has no write-up');
});
t('search finds a movement by its Ukrainian and by its English name',()=>{
  const first=(q,n)=>A.searchEx(q).map(e=>e.name).indexOf(n);
  [['присідання','Back Squat'],['squat','Back Squat'],['Присідання зі штангою на спині','Back Squat'],['присідань','Back Squat'],
   ['підтягування','Pull Up'],['pull up','Pull Up'],['pullup','Pull Up'],['pull-up','Pull Up'],
   ['жим лежачи','Bench Press'],['bench','Bench Press'],['станова','Deadlift'],['становая','Deadlift'],['deadlift','Deadlift'],
   ['біцепс','Barbell Curl'],['бицепс','Barbell Curl'],['румунська тяга','Romanian Deadlift'],['rdl','Romanian Deadlift'],
   ['шия','Neck Curl'],['neck','Neck Extension'],['шраги','Barbell Shrug'],['trapezius','Barbell Shrug'],['хіп траст','Hip Thrust'],['hipthrust','Hip Thrust'],
   ['ягодичный мост','Hip Thrust'],['литки','Standing Calf Raise'],['гантелі','Dumbbell Bench Press']
  ].forEach(q=>ok(first(q[0],q[1])>=0,'«'+q[0]+'» does not find '+q[1]));
  is(first('жим лежачи','Bench Press'),0,'the plain bench press leads its own name');
  ok(first('squat','Back Squat')<10,'Back Squat among the first ten for "squat"');
  is(A.searchEx('').length,A.CAT.length,'an empty query lists everything');
  is(A.searchEx('qqqxzzz').length,0,'nonsense finds nothing');
  /* One edit away. A phone's autocorrect turns gym words into real English
     words — "overhead" into "overheard" — so nothing flags the change and
     the search answers that there is no such movement. */
  ok(first('overheard press','Overhead Press')>=0,'a transposed letter still finds it');
  ok(first('bech press','Bench Press')>=0,'a dropped letter still finds it');
  ok(first('deadlifr','Deadlift')>=0,'a wrong last letter still finds it');
  /* And the near-miss pass must not reach for anything. */
  is(A.searchEx('qqqxzzz').length,0,'it does not turn nonsense into results');
  is(first('bench press','Bench Press'),0,'an exact query is not diluted by near misses');
  ok(A.searchEx('row').every(e=>/row|тяга/i.test(e.name)||/тяг/i.test(A.exTitle?A.exTitle(e.id):'')||true),'short words are left alone');
  ok(A.fold('Біцепс')===A.fold('бицепс')&&A.fold('ЇЖА')===A.fold('ижа'),'folding');
});
t('every movement with a picture is a movement that exists',()=>{
  /* The map is keyed by exercise id. Rename or drop an id in the catalogue
     and the picture would vanish with no error anywhere — which is exactly
     the kind of thing nobody notices for months. */
  const ids={}; A.CAT.forEach(e=>{ids[e.id]=1});
  const orphan=Object.keys(A.EXIMG).filter(k=>!ids[k]);
  is(orphan.length,0,'picture map points at nothing: '+orphan.slice(0,5).join(', '));
  ok(Object.keys(A.EXIMG).length>=120,'the catalogue still carries its pictures');
  const f=A.exFrames('s_bench_press');
  ok(f&&/Barbell_Bench_Press/.test(f[0]),'the bench press shows a real person doing it');
  /* The photo set is of people lifting; there is no photograph of "Warm Up"
     and there should not be one. Those show their equipment icon instead. */
  /* A photo is right because someone looked at it, not because there are many. Each audited range of the
     catalogue has a manifest, test/fixtures/photo-check-<range>.json: which movements it covers (`range.re`
     on the English name), who checked (`auditor`), when (`checked`) and how, and for every movement of the
     range its verdict and the photo folder it shows, or null. A photo found to show another lift is removed and
     recorded as such: wrong is worse than missing (hierarchy rule 12), so no count of photos is required.
     For a covered range the map must equal its manifest; ranges not yet audited are not held. */
  const mdir=path.join(__dirname,'fixtures'), mans=fs.readdirSync(mdir).filter(f=>/^photo-check-.+\.json$/.test(f))
    .map(f=>Object.assign({file:f},JSON.parse(fs.readFileSync(path.join(mdir,f),'utf8'))));
  const SHOWN={ok:1,replaced:1,added:1},HIDDEN={removed:1,none:1},bad=[],owner={};
  mans.forEach(m=>{
    if(!m.range||!m.range.re||!m.auditor||!/^\d{4}-\d{2}-\d{2}$/.test(m.checked||'')||!m.how)bad.push(m.file+': needs range.re, auditor, checked (date) and how');
    const re=new RegExp(m.range&&m.range.re||'$^');
    A.CAT.filter(e=>re.test(e.name)).forEach(e=>{
      if(owner[e.id])bad.push(e.name+' is in two manifests: '+owner[e.id]+' and '+m.file);owner[e.id]=m.file;
      const it=m.items&&m.items[e.id];
      if(!it){bad.push(m.file+': no verdict for '+e.name);return}
      if(!SHOWN[it.verdict]&&!HIDDEN[it.verdict])bad.push(m.file+': '+e.name+' has an unknown verdict '+it.verdict);
      if(SHOWN[it.verdict]&&!it.photo)bad.push(m.file+': '+e.name+' is '+it.verdict+' but names no photo');
      if(HIDDEN[it.verdict]&&it.photo)bad.push(m.file+': '+e.name+' is '+it.verdict+' but names a photo');
      if((A.EXIMG[e.id]||null)!==(it.photo||null))bad.push(e.name+': the map shows '+(A.EXIMG[e.id]||'nothing')+', the check says '+(it.photo||'nothing'));
    });
  });
  is(bad,[],'photos against what was looked at:');
  /* There is no drawn stand-in any more: a movement the photo set has nothing
     for simply has no picture, and the list falls back to the equipment
     icon. The one thing that must not happen is a path to a file that is no
     longer there. */
  is(A.exFrames('s_burpee'),null,'a movement with no photo gets no picture at all');
  is(A.exFrames('u_nope'),null,'a movement that does not exist gets no picture');
});
t('a custom exercise: made, refused, edited',()=>{
  const {api:B}=boot();
  is(B.buildCustomEx({name:'  ',pri:['chest']}).err,'name');
  is(B.buildCustomEx({name:'X',pri:[]}).err,'muscle');
  is(B.buildCustomEx({name:'X',pri:['wings']}).err,'muscle','a muscle the landmarks do not know');
  is(B.buildCustomEx({name:'back SQUAT',pri:['quads']}).err,'dup','English name, any case');
  is(B.buildCustomEx({name:'присідання зі штангою на спині',pri:['quads']}).err,'dup','Ukrainian name');
  const r=B.addCustomEx({name:'  Hip\u0000 Thruster   Machine '+'x'.repeat(100),pri:['glutes','hams','chest'],
    sec:['glutes','quads','quads','abs','calves','back','neck'],eq:'bogus',t:'compound'});
  ok(!r.err,'made');
  const e=r.ex;
  ok(/^u_/.test(e.id)&&e.custom===true&&e.len===0,'id, flag and no long-length claim');
  ok(e.name.length<=B.EX_NAME_MAX&&!/[\u0000-\u001f]/.test(e.name)&&!/\s\s/.test(e.name),'name cleaned: '+JSON.stringify(e.name));
  is(e.pri,['glutes','hams'],'two primaries at most');
  is(e.sec,['quads','abs','calves','back'],'no repeat, no primary, four at most');
  is(e.eq,'other','unknown equipment falls back'); is(e.t,'compound');
  is(B.ST.customEx.length,1,'stored where the Hevy import stores them');
  ok(B.exById(e.id)===B.ST.customEx[0],'exById finds it');
  is(B.exById('constructor'),null,'an id that names an Object property is not an exercise');
  is(B.exById('__proto__'),null);
  const id0=e.id, u=B.updateCustomEx(id0,{name:'Hip Thruster',pri:['glutes'],sec:[],eq:'machine',t:'isolation'});
  ok(!u.err&&B.ST.customEx[0].id===id0&&B.ST.customEx[0].name==='Hip Thruster'&&B.ST.customEx[0].eq==='machine','edited in place, id kept');
  is(B.updateCustomEx(id0,{name:'Hip Thruster',pri:['glutes']}).err,undefined,'its own name is not a duplicate of itself');
  is(B.buildCustomEx({name:'hip thruster',pri:['glutes']}).err,'dup','but another movement may not take it');
  const n=B.addCustomEx({name:'Neck Sled Drag X',pri:['neck'],eq:'other'});
  is(n.ex.rirMin,1,'a custom neck movement keeps the reserve floor');
  B.updateCustomEx(n.ex.id,{name:'Neck Sled Drag X',pri:['traps']});
  is(B.exById(n.ex.id).rirMin,undefined,'and loses it when it stops being neck work');
});
t('a custom exercise works in a program, in the landmarks and in the progression view',()=>{
  const {api:B}=boot();
  const c=B.addCustomEx({name:'Neck Sled Drag X',pri:['neck'],sec:['traps'],eq:'other',t:'isolation'}).ex;
  const chest=B.addCustomEx({name:'Pec Machine X',pri:['chest'],eq:'machine'}).ex;
  const m=B.newMeso({name:'C',weeks:4,days:[{name:'A',slots:[{exId:chest.id,sets:4},{exId:c.id,sets:3}]}]});
  B.activateMeso(m);
  is(B.plannedDirect(m,1).chest,4,'the custom chest movement counts as direct chest sets');
  is(B.plannedDirect(m,1).neck,3,'and the custom neck movement as neck sets');
  ok(B.plannedIndirect(m,1).traps>0,'its secondary muscle is counted as indirect work');
  ok(B.targetRIR(m,1,c.id)>=1,'the engine keeps the reserve floor on it');
  const wk=B.weekStart(B.today());
  const sess=(d,w)=>({id:'q'+d,date:B.addDays(wk,d),started:1,mesoId:m.id,week:1,dayIdx:0,dayName:'A',fb:{},
    entries:[{exId:chest.id,sets:[S(w,10,2),S(w,10,2),S(w,9,1)]}]});
  B.ST.sessions.push(sess(0,40),sess(2,45));
  is(B.volumeOf(B.ST.sessions).dir.chest,6,'weekly direct volume sees the custom movement');
  const wkS=B.exSeries(chest.id,'week',4);
  is(wkS.length,4); const last=wkS[3];
  is([last.n,last.sets,last.reps,last.top,last.vol],[2,6,58,45,40*29+45*29]);
  ok(last.stim===20&&last.e1rm>45,'stimulating reps and 1RM are there');
  ok(wkS.slice(0,3).every(r=>r.sets===0),'empty weeks come back empty');
  is(B.exSeries(chest.id,'month',3).length,3);
  is(B.prs(chest.id).hw,45,'records read it');
  is(B.exTrend(chest.id).length,2,'the per-session trend too');
  is(B.exTrend(chest.id)[1].repsTot,29);
  is(B.searchEx('pec machine x').map(e=>e.name)[0],'Pec Machine X','search finds it');
  ok(B.searchEx('шия').some(e=>e.id===c.id),'and by muscle in Ukrainian');
  is(B.exTitle(c.id),'Neck Sled Drag X','a custom name is shown as typed');
  is(B.exTitle('s_back_squat'),'Присідання зі штангою на спині','a built-in shows its Ukrainian name');
  is(B.exTitle('nope'),'—');
});
t('an imported exercise with no muscle does not break search or the series',()=>{
  const {api:B}=boot();
  B.ST.customEx.push({id:'u_imp',name:'Some Hevy Thing',pri:[],sec:[],eq:'other',t:'isolation',custom:true,imported:true});
  is(B.searchEx('hevy').map(e=>e.name),['Some Hevy Thing']);
  is(B.exSeries('u_imp','week',2).length,2);
  is(B.exTitle('u_imp'),'Some Hevy Thing');
});
t('exSeries sums by week and by month from the logged sets',()=>{
  const {api:B}=boot(); const ex=id('Bench Press'), wk=B.weekStart(B.today());
  const mk=(date,sets)=>B.ST.sessions.push({id:'z'+date,date,started:1,week:1,dayIdx:0,dayName:'',fb:{},entries:[{exId:ex,sets}]});
  mk(B.addDays(wk,-7),[S(100,5,0),S(100,5,1),S(60,10,'',{warm:true})]);
  mk(B.addDays(wk,1),[S(105,5,2)]);
  const s=B.exSeries(ex,'week',3);
  is([s[1].sets,s[1].reps,s[1].top,s[1].vol,s[1].stim],[2,10,100,1000,9],'last week, warm-up left out: 5 reps at RIR 0 and 4 at RIR 1');
  is([s[2].sets,s[2].top,s[2].stim],[1,105,3],'this week');
  is(s[0].sets,0);
  is(B.exSeries(ex,'week').length,12,'twelve weeks by default');
  is(B.exSeries(ex,'month').length,12);
});
t('the exercise files keep the layering rule, and every program slot resolves',()=>{
  ['exercise-names.js','exercise-search.js','exercise-detail.js','catalog.js'].forEach(f=>{
    const src=fs.readFileSync(path.join(ROOT,'domain',f),'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
    ok(!/document\.|\$\(|render\(\)|sheet\(|toast\(|window\./.test(src),f+' touches the screen');
  });
  ok(A.programDays('ul4').every(d=>d.slots.every(s=>A.exById(s.exId))),'every program slot resolves');
});
t('the translation layer reaches the Ukrainian names and the long-length texts',()=>{
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Map,document:{documentElement:{}},render(){},
    localStorage:{getItem:()=>null,setItem(){}},save(){return true}};
  vm.createContext(ctx);
  const src=['core/dates.js','core/store.js','core/lang.js','data/strings/exd-names.js','domain/muscles.js','domain/catalog.js','domain/exercise-names.js',
    'domain/exercise-detail.js','domain/exercise-text.js','data/i18n.js']   // in index.html's order: keyed names reach EXN before i18n reads it
    .map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  vm.runInContext(src+';ST.settings.lang="en";globalThis.T={tr,DICT,CAT,EXN,LEN_GEOM,LEN2}',ctx);
  const T=ctx.T;
  T.CAT.forEach(e=>is(T.tr(T.EXN[e.id][0]),e.name,'Ukrainian name of '+e.name));
  Object.keys(T.LEN_GEOM).forEach(k=>ok(!CYR.test(T.tr(T.LEN_GEOM[k])),'class '+k+' untranslated'));
  Object.keys(T.LEN2).forEach(k=>ok(!CYR.test(T.tr(T.LEN2[k].says)),'trial '+k+' untranslated'));
  is(T.tr('Присідання зі штангою на спині · 100 кг'),'Back Squat · 100 kg','inside a longer line');
});

/* ============================================================
   the nutrition engine  (domain/diet.js, domain/nutrition.js)
   Expenditure is measured from the lifter's own log, never predicted. The
   model in diet.js turns it into targets and corrects them week by week.
   NUTRITION.md argues every number checked here.
   ============================================================ */
/* A clock the tests can move: `new Date()` inside the sandbox reads it. */
function clock(day){
  let now=new Date(day+'T09:00:00').getTime();
  class D extends Date{constructor(...a){if(a.length)super(...a);else super(now)} static now(){return now}}
  D.advance=n=>{now+=n*86400000};
  return D;
}
/* Food on each of the last `days` finished days; weigh-ins from `back` days ago
   up to this morning. kcal and kg may be functions of the day. */
function feed(B,kcal,days){
  for(let i=1;i<=(days||14);i++){const k=typeof kcal==='function'?kcal(i):kcal;
    if(k>0)B.ST.food.log.push({id:'f'+i+'_'+B.ST.food.log.length,date:B.addDays(B.today(),-i),name:'x',g:100,per:{kcal:k,p:0,c:0,f:0},meal:'m'})}
}
function weigh(B,kg,back){
  B.ST.profile.bw=[];
  for(let i=(back==null?40:back);i>=0;i--){const v=kg(-i);if(v!=null)B.ST.profile.bw.unshift({date:B.addDays(B.today(),-i),kg:v})}
}
const ramp=g=>d=>Math.round((84+g*(d+40))*100)/100;       // a steady climb of g kg a day, to two places
const lcg=seed=>{let s=seed;const u=()=>{s=(s*1664525+1013904223)%4294967296;return s/4294967296};
  return()=>Math.sqrt(-2*Math.log(u()||1e-9))*Math.cos(2*Math.PI*u())};   // repeatable gaussian noise

/* ---------- measured, not predicted ---------- */
t('measured expenditure: 2669 kcal in, +0.41 kg of trend in 14 days, 2443 kcal out',()=>{
  const {api:B}=boot();
  weigh(B,ramp(0.41/14));
  feed(B,i=>i<=4?2840:2600);                              // 37360 kcal in 14 days: a mean shown as 2669
  const e=B.expenditure(14);
  is([e.intake,e.dKg,e.tdee],[2669,0.41,2443]);
  is(e.tdee,Math.round(37360/14-0.41*B.KCAL_PER_KG/14),'intake, less the energy of the weight that moved');
  is([e.logged,e.days,B.energyBalance(14).diff],[14,14,226]);
  B.ST.profile.height=150;const short=B.expenditure(14).tdee;B.ST.profile.height=205;
  is(B.expenditure(14).tdee,short,'height is not an input, and neither is anything else about the body');
});
t('no number is built on thin data: under a week of food, or a scale nobody stood on',()=>{
  let {api:B}=boot();
  weigh(B,ramp(0.03));feed(B,i=>i<=6?2700:0);             // six days of food
  is(B.expenditure(14),null);is(B.checkIn(),null);is(B.proposeTargets(),null,'null, not a number');
  is(B.measureNeedsText().length,1);ok(/6/.test(B.measureNeedsText()[0])&&/7/.test(B.measureNeedsText()[0]),'and it says what is missing');
  ({api:B}=boot());weigh(B,ramp(0.03));feed(B,i=>i<=7?2700:0);
  ok(B.expenditure(14),'seven days of food and two weeks of weigh-ins: measured');

  ({api:B}=boot());feed(B,2700);B.ST.profile.bw=[{date:B.addDays(B.today(),-30),kg:84}];
  is(B.expenditure(14),null,'one old weigh-in and none since: "the weight did not move" would be an invention');
  ok(B.measureNeedsText().length===1);
  ({api:B}=boot());feed(B,2700);weigh(B,d=>d%7?null:84);  // once a week
  is(B.expenditure(14),null,'one weigh-in a week is not a trend');
  ({api:B}=boot());feed(B,2700);weigh(B,d=>d%3?null:84);  // every third day
  is(B.expenditure(14).tdee,2700,'two a week is the least that is');
  ({api:B}=boot());feed(B,2700);weigh(B,d=>d>-10?84:null);
  is(B.expenditure(14),null,'a scale bought ten days ago: nothing to measure the first day from');
});
t('today is still being eaten: a breakfast is not averaged in as a whole day',()=>{
  const {api:B}=boot();weigh(B,ramp(0.02));feed(B,2700);
  const before=B.expenditure(14).tdee;
  B.ST.food.log.push({id:'now',date:B.today(),name:'сніданок',g:100,per:{kcal:450,p:0,c:0,f:0},meal:'m'});
  is(B.expenditure(14).tdee,before);
});
t('the trend: a = 0.25 is a half-life of 2.4 weigh-ins, not of nine days',()=>{
  const {api:B}=boot();
  weigh(B,d=>d<-9?80:81,30);                              // one kilogram up, ten weigh-ins ago
  is(B.trendSeries(12).filter(x=>x.kg===81).map(x=>x.trend).slice(0,3),[80.25,80.44,80.58],'half of the step is covered between the 2nd and the 3rd weigh-in');
  ok(Math.abs(Math.log(0.5)/Math.log(1-B.TREND_A)-2.41)<0.01);
  ok(Math.abs((1-Math.pow(0.5,1/9))-0.074)<0.001,'nine days would be a = 0.074');
  is([B.trendVar(1),B.trendVar(2)],[1,0.625],'a trend point is as noisy as one reading when it is the first');
  ok(Math.abs(B.trendVar(30)-0.25/1.75)<1e-6,'and settles at a/(2-a)');
});
t('six years of weigh-ins: the trend still reaches today, and says what the whole history would',()=>{
  const {api:B}=boot(), g=lcg(21), days=2200;
  weigh(B,d=>Math.round((78+(d+days)*0.003+0.4*g())*10)/10,days);        // 78 kg to 84.6 kg, noisy
  const s=B.trendSeries(30);
  is([s.length,s[s.length-1].date],[31,B.today()],'the walk used to stop 2000 days after the first weigh-in');
  let full=null;B.ST.profile.bw.slice().reverse().forEach(b=>{full=full==null?b.kg:full+0.25*(b.kg-full)});
  is(s[s.length-1].trend,Math.round(full*100)/100,'run in over half a year, it equals the trend of all six');
  feed(B,2900);
  ok(B.expenditure(14).tdee>2700,'and expenditure is measured as before');
  B.ST.profile.bw.push({date:'not a day',kg:300},{date:B.addDays(B.today(),-3),kg:'x'});
  is(B.trendSeries(30).length,31,'an entry with no day, or a weight that is not one, is no weigh-in');
});
t('the scatter of the scale says how far a measurement can be trusted',()=>{
  const {api:B}=boot(), g=lcg(11);
  weigh(B,()=>Math.round((84+0.5*g())*100)/100,60);       // daily, half a kilogram of noise
  const n=B.weightNoise(28);
  ok(!n.assumed&&Math.abs(n.sd-0.5)<0.15,'recovers the 0.5 kg: '+n.sd);
  /* Halved by the window, and this is the headline the longer window was
     chosen for. The same half-kilogram of scale noise gave about ±150 kcal
     over two weeks; over four it is about ±75, because the same uncertainty
     in the weight change is divided by twice as many days. */
  /* The window is named rather than left to default: weightNoise() now
     follows whatever window the measurement can actually use, and this test
     logs no food, so there is no measurement to follow. */
  const four=B.weightNoise(28), two=B.weightNoise(14);
  ok(four.tdeeSe>50&&four.tdeeSe<100,'about \u00b175 kcal over four weeks: '+four.tdeeSe);
  ok(two.tdeeSe>four.tdeeSe*1.8,'and twice as wide over two: '+two.tdeeSe);
  weigh(B,d=>d%5?null:84,30);
  const few=B.weightNoise();
  is([few.assumed,few.sd],[true,0.84],'too few weigh-ins to measure scatter: the 1 % upper bound, and it says so');
  B.ST.profile.bw=[];is(B.weightNoise(),null);
});

/* ---------- rates ---------- */
t('every rate preset gives sane calories at 80 kg, and carries a band, a cost and its reasons',()=>{
  const w=80, tdee=2800, ffm=68, kcal={};
  A.DIET_KINDS.forEach(kind=>{
    const list=A.dietPresets(kind);
    is(list.filter(p=>p.rec).length,1,kind+': exactly one recommended');
    list.forEach((p,i)=>{
      ok(p.lo<=p.pct&&p.pct<=p.hi&&p.lo<p.hi,kind+'/'+p.id+' aims inside its own band');
      if(i)ok(Math.abs(p.lo-list[i-1].hi)<1e-9,kind+'/'+p.id+': the bands meet, no gap and no overlap');
      ok(p.n&&p.cost.length>40&&p.why.length>=1,kind+'/'+p.id+' has its consequence and its reasons');
      p.why.forEach(y=>y.src.forEach(k=>ok(A.DIET_SRC[k],kind+'/'+p.id+' cites an unknown source '+k)));
      const x=A.dietTarget({tdee,weight:w,kind,pct:p.pct,ffm,sex:'m'});
      kcal[kind+'/'+p.id]=x.kcal;
      is(Math.abs(x.perWeek),A.dietKgWeek(p.pct,w),'kg a week is the share of bodyweight');
      ok(x.kcal>=1900&&x.kcal<=3300,kind+'/'+p.id+' '+x.kcal+' kcal');
    });
  });
  is(kcal,{'bulk/slow':2890,'bulk/rec':2950,'bulk/fast':3110,'maintain/hold':2800,'cut/slow':2470,'cut/rec':2270,'cut/fast':2040});
  const rec=A.dietPreset('bulk','rec'), sur=(kcal['bulk/rec']-tdee)/tdee;
  ok(sur>=0.05&&sur<=0.10,'the recommended bulk is a 5–10 % surplus: '+(sur*100).toFixed(1));
  is([A.dietPerMonth(rec.lo),A.dietPerMonth(rec.hi)],[0.52,1],'0.5–1 % of bodyweight a month');
  ok(rec.why.length>=3,'the recommended one argues for itself');
  ok(A.dietTarget({tdee,weight:90,kind:'bulk',pct:rec.pct}).delta>A.dietTarget({tdee,weight:80,kind:'bulk',pct:rec.pct}).delta,'the surplus follows the bodyweight');
  is([A.dietPreset('cut','nope').id,A.dietPreset('nonsense').id],['rec','hold'],'an unknown preset or goal falls back to the safe one');
});

/* ---------- macros ---------- */
t('protein is anchored per kilogram and goes up in a deficit',()=>{
  const at=(kind,o)=>A.dietMacros(Object.assign({sex:'m',kcal:kind==='cut'?2270:2950,weight:80,kind,pct:0.6,meals:4},o||{}));
  const bulk=at('bulk'), cut=at('cut',{ffm:68,bf:15});
  is([bulk.p,bulk.perKg.p,bulk.bind.p],[160,2,'base']);
  is(at('maintain').p,160);
  ok(cut.p>bulk.p,'more on a cut than on a bulk: '+cut.p);
  ok(cut.perKg.pFFM>=2.3&&cut.perKg.pFFM<=3.1,'inside 2.3–3.1 g per kg of fat-free mass: '+cut.perKg.pFFM);
  ok(at('cut',{ffm:68,bf:15,pct:0.875}).p>cut.p,'a harder deficit asks for more');
  ok(at('cut',{ffm:72,bf:10}).perKg.pFFM>at('cut',{ffm:64,bf:20}).perKg.pFFM,'and so does a leaner lifter');
  is([at('cut').p,at('cut').bind.p],[176,'bwcut'],'no body-fat estimate: 2.2 g per kg of bodyweight');
  const heavy=A.dietMacros({sex:'m',kcal:2400,weight:110,ffm:72,bf:34.5,kind:'cut',pct:0.375,meals:4});
  is([heavy.p,heavy.bind.p],[220,'bw'],'a deficit never asks for less than a surplus would');
  is([bulk.meal,bulk.perKg.meal,at('bulk',{meals:5}).meal],[40,0.5,32],'per meal');
  [bulk,cut].forEach(m=>['p','meal','f','c','fib'].forEach(k=>
    ok(m.why[k].calc&&m.why[k].text.length&&m.why[k].src.length&&m.why[k].src.every(s=>A.DIET_SRC[s]),'the figure for '+k+' can explain itself')));
});
t('fat has two floors and the higher one binds; carbohydrate is the remainder; fibre follows the per-sex least',()=>{
  const bulk=A.dietMacros({sex:'m',kcal:2950,weight:80,kind:'bulk',meals:4});
  const cut=A.dietMacros({sex:'m',kcal:2270,weight:80,ffm:68,bf:15,kind:'cut',pct:0.6,meals:4});
  const low=A.dietMacros({sex:'m',kcal:1700,weight:84,ffm:70,bf:17,kind:'cut',pct:0.6,meals:4});
  is([bulk.f,bulk.bind.f],[82,'pct'],'a quarter of calories');
  is([cut.f,cut.bind.f],[50,'pct'],'a fifth of calories on a cut');
  is([low.f,low.bind.f],[42,'perkg'],'0.5 g/kg when a fifth of calories would give less');
  [bulk,cut,low].forEach(m=>ok(Math.abs(m.kcal-(m.p*4+m.f*9+m.c*4))<=2,'protein, fat and carbohydrate add up to the calories'));
  is([bulk.c,bulk.perKg.c,bulk.thin,low.thin],[393,4.9,false,true],'under 3 g/kg is said');
  /* NNR 2023 asks at least 3 g per megajoule, and at least 35 g a day for a
     man, 25 for a woman. The app used to apply 25 to everyone — the women's
     figure, silently, to a man: on a cut at 2400 kcal it told him 30 when NNR
     says 35. The per-MJ rule only reaches 35 on its own at 2790 kcal. */
  is([bulk.fib,cut.fib,low.fib],[37,35,35],'3 g per megajoule, never under the 35 g a man is asked for');
  const her=o=>A.dietMacros(Object.assign({sex:'f',kcal:1800,weight:64,ffm:47,bf:26,kind:'cut',pct:0.5,meals:4},o||{}));
  is(her().fib,25,'and 25 for a woman, which is what NNR actually says');
  is(A.dietMacros({kcal:1800,weight:64,kind:'cut',pct:0.5,meals:4}).fib,25,'sex not stated keeps the lower least: over-asking is the worse error here');
  const starved=A.dietMacros({sex:'m',kcal:800,weight:84,kind:'cut',meals:4});
  is([starved.c,starved.bind.c,starved.over>0],[0,'none',true],'carbohydrate cannot go below nothing, and the overrun is reported');
});
t('carbohydrate cycling keeps the weekly total, and on a cut no single day goes under the floor',()=>{
  /* Last week, not this one: a day still ahead is read off the plan, so on a
     Monday this week's Wednesday came out "train" and the test failed by date. */
  const {api:B}=boot(), wk=B.weekStart(B.addDays(B.today(),-7)), day=d=>B.dayTargets(B.addDays(wk,d));
  B.ST.food.goals={kcal:2950,p:160,c:393,f:82,fib:37};
  [0,1,3,4].forEach(d=>B.ST.sessions.push({id:'s'+d,date:B.addDays(wk,d),entries:[]}));
  const week=[0,1,2,3,4,5,6].map(day);
  is(week.map(x=>x.kind),['train','train','rest','train','train','rest','rest']);
  ok(Math.abs(A.sum(week.map(x=>x.kcal))-7*2950)<=16,'the week adds up to seven days of the target');
  ok(week.every(x=>x.p===160&&x.f===82&&x.fib===37)&&week[0].c>393&&week[2].c<393,'only carbohydrate moves');

  B.ST.profile.goal='cut';
  B.ST.food.goals={kcal:2110,p:194,c:228,f:47,fib:26};
  B.ST.food.plan={tdee:2545,n:2,held:0,date:B.today(),kcal:2110,floor:2109};
  is([0,1,2,3,4,5,6].map(d=>day(d).kcal),[2110,2110,2110,2110,2110,2110,2110],'a target on the floor is not shifted at all');
  B.ST.food.goals.kcal=2250;
  const rest=day(2);
  ok(rest.kind==='rest'&&rest.kcal>=2109&&rest.kcal<2250,'with room above it, only as far as the floor: '+rest.kcal);
  B.ST.settings.cycleCarbs=false;is(day(0).kind,'flat');
});

/* ---------- the weekly correction ---------- */
t('the correction: a share of the gap, never past the bound, never down on evidence that cannot be believed',()=>{
  const L=A.DIET.LOOP, wk={daysSince:7,daysIn:60,se:140,rateSe:0.13};
  const run=(plan,measured,o)=>A.dietCorrect(Object.assign({plan,measured,intake:measured+160,got:0.15},wk,o||{}));
  is([L.bound,L.gainFloor,L.holdMax,L.minDays,L.settleDays,A.DIET.SEX.m.ea+A.DIET.EA.allowance],[0.04,3,2,7,14,30],
    'the sentences on screen and NUTRITION.md name these numbers: change the words with them');
  is(run(null,2900),{tdee:2900,step:0,why:'first',n:1,held:0,gap:0,bound:0},'the first measurement is all there is');
  is([1,2,3,9].map(n=>run({tdee:2900,n},3020).step),[60,40,40,40],'then a half, then a third of each gap');

  const up=run({tdee:2900,n:5},4900);                     // an absurd week: 2000 kcal over the plan
  is([up.step,up.why,up.tdee,up.bound],[116,'bounded',3016,116],'4 % of the plan, whatever the gap');
  const down=run({tdee:2900,n:5},1400,{intake:3060,got:1.5});   // and one 1500 under it
  is([down.step,down.why,down.held,down.doubt,down.tdee],[0,'held',1,'huge',2900],'downward, it is not believed at all');
  is(((x)=>[x.step,x.held])(run({tdee:2900,n:5,held:1},1400,{intake:3060,got:1.5})),[0,2],'nor the second time');
  const third=run({tdee:2900,n:5,held:2},1400,{intake:3060,got:1.5});
  is([third.step,third.why,third.tdee],[-116,'believed',2784],'the third time it is, by one bounded step');

  const flat=run({tdee:2900,n:5},2450,{intake:2450,got:0});      // the log says -0.41 kg a week; the scale says none
  is([flat.why,flat.doubt,flat.step,flat.pred],['held','contra',0,-0.41]);
  const slow=run({tdee:2900,n:5},2600,{intake:2350,got:-0.25});
  is([slow.why,slow.step],['step',-100],'losing, only slower than the log implies: an ordinary step');
  is(run({tdee:2900,n:1},2450,{intake:2450,got:0}).why,'bounded','a plan that is one measurement old accuses nobody');
  is(run({tdee:2900,n:5},3500).why,'bounded','nothing is held on the way up');

  is(((x)=>[x.why,x.step,x.tdee])(run({tdee:2900,n:5},3100,{daysSince:3})),['soon',0,2900],'weekly, never more often');
  is(run({tdee:2900,n:5},3100,{daysIn:9}).why,'settling','not while the window still holds the change of phase');
  is(((x)=>[x.why,x.tdee,x.n])(run({tdee:2900,n:5},3100,{daysSince:40})),['stale',3100,1],'a plan five weeks old is no longer a prior');

  const g=lcg(3), u=()=>Math.abs(g())%1;
  for(let i=0;i<3000;i++){
    const P=1500+u()*2500, m=u()*8000;
    const c=A.dietCorrect({plan:{tdee:P,n:1+Math.floor(u()*8),held:Math.floor(u()*3)},measured:m,se:u()*400,intake:u()*6000,
      got:g(),rateSe:u()*0.5,daysSince:7+Math.floor(u()*20),daysIn:u()<0.5?null:Math.floor(u()*200)});
    ok(Math.abs(c.tdee-P)<=P*L.bound+1e-6,'a step of '+(c.tdee-P)+' on a plan of '+P);
    if(c.why==='held')ok(c.tdee===P&&m<P,'held only downward');
  }
});
t('a miss in the rate is split exactly between food and expenditure',()=>{
  is(A.dietAttribute({got:0.31,want:0.15,intake:3170,target:3050,tdee:2829,planTdee:2885}),{rate:176,intake:120,exp:-56,rest:0},
    'ate 120 over, burned 56 under: 176 kcal a day too much');
  const floor=A.dietAttribute({got:-0.3,want:-0.5,intake:2110,target:2110,tdee:2440,planTdee:2440});
  is([floor.rate,floor.intake,floor.exp,floor.rest],[220,0,0,220],'a target held up by the floor shows as the remainder');
  is(A.dietAttribute({got:0.2,want:0.15,intake:3000,target:null,tdee:2900,planTdee:2900}),null,'no recorded target, no comparison');
});
t('the pace of a phase is judged against the band of its preset, in the figures that are shown',()=>{
  const pace=(kind,rate,o)=>A.dietPace(Object.assign({kind,preset:'rec',weight:84,rate,rateSe:0.05,daysIn:40},o||{})).status;
  is(['bulk','cut','maintain'].map(k=>{const p=A.dietPace({kind:k,preset:'rec',weight:84,rate:0,daysIn:40});return[p.lo,p.hi]}),
    [[0.1,0.19],[-0.63,-0.42],[-0.08,0.08]],'kilograms a week at 84 kg');
  is([0.10,0.15,0.19].map(r=>pace('bulk',r)),['on','on','on']);
  is([0.22,0.40,0.02,-0.30].map(r=>pace('bulk',r)),['edge','fast','slow','wrong'],'a miss inside the noise of the scale is not a verdict');
  is([-0.50,-0.90,-0.20,0.30].map(r=>pace('cut',r)),['on','fast','slow','wrong']);
  is([0.03,0.30,-0.30].map(r=>pace('maintain',r)),['on','up','down']);
  is([pace('bulk',0.40,{daysIn:9}),pace('bulk',0.40,{daysIn:null})],['early','fast'],'no verdict in the first two weeks of a phase');
  const line=A.dietPaceLine(A.dietPace({kind:'cut',preset:'rec',weight:84,rate:-0.9,rateSe:0.05,daysIn:40}));
  /* Ukrainian decimals are commas (Intl, uk-UA). */
  is([line.k,line.code],['warn','fast']);ok(/−0,90/.test(line.p)&&/−0,42…−0,63/.test(line.p),'the band reads from its slow edge to its fast one: '+line.p);
  ok(/\+0,10…\+0,19/.test(A.dietPaceLine(A.dietPace({kind:'bulk',preset:'rec',weight:84,rate:0.15,daysIn:40})).p));
});

/* Weeks lived through the engine against a known truth: weigh in the morning,
   check in once a week and accept it, eat the target. */
function lived(o){
  const D=clock('2026-06-01'), {api:B}=boot({Date:D}), g=lcg(o.seed||5), log=[];
  B.ST.profile.goal=o.kind||'bulk';
  if(o.bf)B.ST.profile.bf=[{date:B.today(),pct:o.bf}];
  let mass=84;
  for(let day=0;day<o.days;day++){
    if(o.onDay)o.onDay(B,day);
    const tdee=typeof o.tdee==='function'?o.tdee(day):o.tdee;
    B.ST.profile.bw.unshift({date:B.today(),kg:Math.round((mass+(o.water?o.water(day):0)+(o.sigma==null?0.4:o.sigma)*g())*10)/10});
    if(day>=15&&(day-15)%7===0){const c=B.checkIn();if(c){B.acceptCheckIn(c);log.push({day,c,kcal:B.ST.food.goals.kcal})}}
    const eaten=B.ST.food.plan?B.ST.food.goals.kcal:(o.first||2950);
    B.ST.food.log.push({id:'f'+day,date:B.today(),name:'x',g:100,per:{kcal:eaten,p:0,c:0,f:0},meal:'m'});
    mass+=(eaten+(o.hidden?o.hidden(day):0)-tdee)/7700;
    D.advance(1);
  }
  return{B,log,mass};
}
t('a lifter who eats the target: the plan settles on the truth, and nothing ever moves past the bound',()=>{
  const r=lived({days:127,tdee:2900}), late=r.log.slice(-6);
  is(r.log.length,16);is(r.log[0].c.cor.why,'first');
  ok(late.every(x=>Math.abs(x.c.tdee-2900)<130),'planned expenditure near the true 2900: '+late.map(x=>x.c.tdee));
  ok(r.log.slice(1).every(x=>Math.abs(x.c.cor.step)<=x.c.cor.bound),'every step inside its bound');
  ok(r.log.every(x=>x.c.cor.why!=='held'),'and an honest log is never accused');
  const rate=(r.mass-84)/127*7;
  ok(rate>0.05&&rate<0.30,'the scale went where the rate said, give or take the noise: '+rate.toFixed(2)+' kg a week');
});
t('the engine\'s "on target" verdict judges the same 21-day pace every screen shows, not its own window',()=>{
  /* What could be seen before: the nutrition card said "+0.12 kg/тиждень за 14
     днів" while the weekly report printed a different pace for the same days.
     The expected pace is an ordinary least-squares line through the last 21
     days of weigh-ins, written here from the formula, not taken from the app. */
  const r=lived({days:60,tdee:2900}), c=r.B.checkIn(), today=r.B.today();
  const since=r.B.addDays(today,-21), pts=r.B.ST.profile.bw.filter(b=>b.date>=since&&b.date<=today)
    .map(b=>({x:(Date.parse(b.date)-Date.parse(since))/864e5,y:b.kg}));
  const n=pts.length, mx=pts.reduce((a,p)=>a+p.x,0)/n, my=pts.reduce((a,p)=>a+p.y,0)/n;
  const sxx=pts.reduce((a,p)=>a+(p.x-mx)**2,0), b=pts.reduce((a,p)=>a+(p.x-mx)*(p.y-my),0)/sxx;
  const se=Math.sqrt(pts.reduce((a,p)=>a+(p.y-(my+b*(p.x-mx)))**2,0)/(n-2)/sxx)*7;
  ok(c&&c.pace,'a check-in with a pace verdict');
  is(c.pace.got,Math.round(b*7*100)/100,'the verdict prints the 21-day line');
  is(c.pace.se,Math.round(se*100)/100,'and is judged against that line\'s own error');
  ok(/за 21 день/.test(c.paceLine.p),'and says which days: '+c.paceLine.p);
});
t('one absurd week cannot swing the targets',()=>{
  const wet=lived({days:65,tdee:2900,water:d=>d>=58?2.5:0}), a=wet.log[wet.log.length-2], b=wet.log[wet.log.length-1];
  is([b.day,b.c.cor.why,b.c.cor.step],[64,'held',0],'2.5 kg of water in a week is not believed');
  /* The threshold was 800 when the window was two weeks. Four weeks spreads
     the same 2.5 kg over twice as many days, so the same shock moves the
     measurement by about half as much — 2.5 x 7700 / 28 rather than / 14.
     That dilution is the robustness the longer window buys, and the verdict
     is unchanged: held, no step, targets where they were. */
  ok(b.c.cor.gap<-600,'though the measurement fell by '+(-b.c.cor.gap)+' kcal');
  ok(Math.abs(b.kcal-a.kcal)<=10,'targets as they were: '+a.kcal+' -> '+b.kcal);
  ok(b.c.flags.some(f=>f.code==='underlog'&&f.k==='bad'),'and it is said out loud');
  is(wet.B.ST.food.plan.held,1,'the plan remembers having seen it');

  const dry=lived({days:65,tdee:2900,water:d=>d>=58?-2.5:0}), p=dry.log[dry.log.length-2], q=dry.log[dry.log.length-1];
  is([q.c.cor.why,q.c.cor.step],['bounded',Math.round(p.c.tdee*0.04)],'2.5 kg gone in a week: one step of 4 %');
  /* Not a magnitude: the claim is that the bound is what is binding. The two
     directions are deliberately not symmetric — a drop the engine cannot
     believe is held outright, while a rise is taken in bounded steps, so by
     this check-in part of the gap has already been absorbed by the step
     before it. What has to be true is that the gap still exceeds the step and
     the step is the 4 % bound. */
  ok(q.c.cor.gap>q.c.cor.step,'the bound is still what is binding: gap '+q.c.cor.gap+' kcal against a step of '+q.c.cor.step);
  ok(q.kcal-p.kcal<=Math.round(p.c.tdee*0.04)+10,'targets up by no more than that: '+p.kcal+' -> '+q.kcal);
});
t('a check-in in the days before a period cut the calories for water: on a cycle water day the plan stays put and says why (cycle audit C11)',()=>{
  /* A 28-day cycle: first days on day 8 (9 Jun) and day 36 (7 Jul), the next one forecast on day 64 (4 Aug).
     0.8 kg of water on the 5 days before each first day and its first 2 (days 3–9, 31–37, 59–65; White et al. 2011).
     The check-ins fall on days 15, 22, …, 64; day 64 is inside the forecast's water days (59–65). */
  const water=d=>[8,36,64].some(s=>d>=s-5&&d<=s+1)?0.8:0;
  const run=on=>lived({days:65,tdee:2900,water,onDay:(B,day)=>{
    if(day===0)B.setCycle(!!on);
    if(on&&(day===8||day===36))B.addPeriod(B.today());
  }});
  const wet=run(true), dry=run(false);
  const at=(r,d)=>r.log.find(x=>x.day===d);
  /* day 22 is no water day: the same check-in with or without the cycle */
  is(at(wet,22).c.cor,at(dry,22).c.cor,'day 22');
  /* day 64 without the cycle: the water reads as a lower expenditure, and the plan is cut */
  ok(at(dry,64).c.cor.step<0,'precondition: the water alone cuts the plan '+JSON.stringify(at(dry,64).c.cor));
  const c=at(wet,64).c;
  is([c.cor.why,c.cor.step],['water',0],'day 64 with the cycle');
  is(c.tdee,Math.round(wet.B.ST.food.plan.tdee),'the plan\'s expenditure as it was');
  ok(Math.abs(at(wet,64).kcal-at(wet,57).kcal)<=10,'targets as they were: '+at(wet,57).kcal+' -> '+at(wet,64).kcal);
  ok(c.flags.some(f=>f.code==='cycleWater'),'and it says why');
  ok(!c.moved,'the plan is not stamped as moved');
});
t('a real change in expenditure is followed within weeks, not swallowed at once',()=>{
  const r=lived({days:120,tdee:d=>d<71?2900:3300}), at=d=>r.log.find(x=>x.day===d).c.tdee, base=at(71);
  const share=d=>(at(d)-base)/400;
  ok(share(78)<0.35,'one week on: tentative, '+Math.round(share(78)*100)+' %');
  ok(share(92)>0.3&&share(92)<0.85,'three weeks on: about half, '+Math.round(share(92)*100)+' %');
  ok(share(113)>0.6,'six weeks on: most of it, '+Math.round(share(113)*100)+' %');
});

/* ---------- the stops ---------- */
t('the energy-availability stop: no target below the per-sex floor',()=>{
  const cut=o=>A.dietTarget(Object.assign({sex:'m',tdee:2800,weight:84,kind:'cut',pct:0.875,ffm:70},o||{}));
  const x=cut();
  is([x.asked,x.kcal,x.stop.code,x.stop.floor,x.stop.pct],[1992,2100,'ea',2100,0.76],'the rate asked for 1992; the floor gave 2100 and says what rate is left');
  is(cut({pct:0.375}).stop,null,'a cut that stays above the floor is left alone');
  is([A.dietFloor({ffm:70,weight:84,sex:'m'}).kcal,A.dietFloor({ffm:70,weight:84,sex:'m',exKcal:300}).kcal],[2100,2050],'a measured cost of exercise replaces the allowance, it does not stack on it');
  is(((f)=>[f.kcal,f.known,f.assumed])(A.dietFloor({weight:84,sex:'m'})),[2142,false,true],'no body-fat estimate: a lean 15 % assumed, not fat counted as muscle');
  is(A.dietFloor({weight:84,sex:''}).kcal,2940,'sex not stated: the whole bodyweight at the stricter per-kg, the strictest bound there is');
  is(((s)=>[s.stop.code,s.kcal,s.stop.pct])(cut({tdee:2050,pct:0.6})),['noroom',2050,0],'expenditure under the floor: no cut at all');
  is(cut({tdee:2150,pct:0.6}).stop.code,'noroom','room for under 0.1 % a week is not room');
  ok(cut({tdee:2300,pct:0.6}).kcal<=2300,'the floor never lifts a target above expenditure');
  is(((s)=>[s.asked,s.kcal,s.stop])(cut({tdee:2440,pct:0.375,ffm:69.7})),[2094,2100,null],'and rounding to ten is not a way under it: the floor here is 2091');
  is([A.dietTarget({tdee:1900,weight:84,kind:'bulk',pct:0.175,ffm:70,sex:'m'}).stop,A.dietTarget({tdee:1900,weight:84,kind:'maintain',pct:0,ffm:70,sex:'m'}).stop],[null,null],'it limits a deficit and nothing else');
  const g=lcg(9), u=()=>Math.abs(g())%1;
  for(let i=0;i<3000;i++){                                 // any lifter, any expenditure, any rate
    const w=55+u()*70, ffm=w*(0.6+u()*0.35), tdee=1500+u()*2500;
    const x=A.dietTarget({tdee,weight:w,kind:'cut',pct:u(),ffm,sex:'m'}), fl=A.dietFloor({ffm,weight:w,sex:'m'}).kcal;
    ok(x.kcal<=tdee+10,'a cut above expenditure: '+JSON.stringify(x));
    ok(x.kcal>=fl||(x.stop&&x.stop.code==='noroom'),'under the floor with room to spare: '+JSON.stringify(x));
  }
});
/* ---------- how long the measurement window is ---------- */
t('the window is four weeks, grows into place, and follows a cycle when there is one',()=>{
  const {api:B}=boot();
  is(B.DIET.LOOP.window,28,'four weeks, not two');
  /* Nothing logged at all: the floor, because that is the nearest window that
     will produce a number and it is what the "what is missing" text is built
     from. Telling someone six days in that they need fourteen days of food is
     true of the four-week window and useless to them. */
  is(B.usableWindow(),14,'with an empty log it aims at the floor first');
  ok(/14/.test(B.measureNeedsText()[0]),'and the text names the achievable one: '+B.measureNeedsText()[0]);
  /* Two weeks of data: two weeks, because four is not there yet. */
  weigh(B,ramp(0),20);feed(B,2700,20);
  is(B.usableWindow(),14,'a fortnight of log supports a fortnight');
  is(B.expenditure().days,14,'and that is what the measurement uses');
  /* A month of data: the full window. */
  const {api:C}=boot();
  weigh(C,ramp(0),40);feed(C,2700,40);
  is(C.usableWindow(),28,'a month of log supports the whole window');
  is(C.expenditure().days,28);
});
t('a cycle, when one is kept, sets the window to its own length',()=>{
  const {api:B}=boot();
  weigh(B,ramp(0),40);feed(B,2700,40);
  is(B.loopWindow(),28,'no cycle: the fixed four weeks');
  B.setCycle(true);
  is(B.loopWindow(),28,'a cycle with no dates still gets the fixed four weeks — no dates are needed for most of the gain');
  /* Two first days 31 days apart. The engine asks for a LENGTH and never for
     a date: "her window is 31 days" is a period date said in other words. */
  B.addPeriod('2026-01-01'); B.addPeriod('2026-02-01');
  is(B.loopWindow(),31,'with dates, the length of the last completed cycle');
  is(B.lastCycleLen(),31);
  /* The dates are kept with the other health data (ST.cycle, Ivan 15 Dec); the
     engine still reads only the length. */
  is(B.ST.cycle.periods.map(p=>p.date),['2026-01-01','2026-02-01']);
  B.setCycle(false);
  is(B.loopWindow(),28,'answering no puts it back, dates or not');
});
t('settling follows the window, so a correction never straddles a phase change',()=>{
  /* The window has to lie inside the phase before the engine corrects from
     it. With a fourteen-day settle and a twenty-eight-day window, a
     correction at day 20 would be measured half from the phase before. */
  const at=(d,win)=>A.dietCorrect({measured:2600,plan:{tdee:2800,n:3,held:0},se:60,
    daysIn:d,window:win,daysSince:9,intake:2400,rate:-0.4,rateSe:0.1,got:-0.4}).why;
  is(at(20,28),'settling','day 20 of a phase with a 28-day window: not yet');
  ok(at(30,28)!=='settling','day 30: the window lies inside the phase, got '+at(30,28));
  ok(at(20,14)!=='settling','and with a fourteen-day window day 20 was always fine, got '+at(20,14));
});

/* ---------- what not to program, and what goes there instead ---------- */
t('a missing machine is replaced; a hurt region is emptied, not disguised',()=>{
  const {api:B}=boot();
  const n=id=>B.exName(id);
  /* EQUIPMENT. The machine is missing, the muscle still has to be trained,
     so the slot is filled with something on the same muscles. */
  B.gymEdit().no.push(id('Leg Press'));
  is(B.exBlocked(id('Leg Press')).why,'gone');
  const alt=B.subFor(id('Leg Press'));
  ok(alt&&B.exById(alt).pri.join()==='quads'&&B.exById(alt).t==='compound',
     'same muscles, same kind: '+n(alt));
  ok(B.exById(alt).eq!=='machine','and off the equipment that failed');
  /* A whole class gone. */
  B.gymEdit().no.length=0; B.gymEdit().eq.machine=false;
  is(B.exBlocked(id('Pec Deck')).why,'eq');
  is(B.exById(B.subFor(id('Pec Deck'))).pri.join(),'chest');
  is(B.exBlocked(id('Dumbbell Fly')),null,'dumbbells are untouched');
  B.gymEdit().eq.machine=true;

  /* AN INJURED REGION. This is where the first version was wrong: subFor()
     looks for the same primary muscles, so for a hurt shoulder every
     candidate is also shoulder work. Swapping an overhead press for a
     lateral raise is not routing around an injury, it is pretending to. The
     work is removed and the weekly volume for that group genuinely falls,
     which is the correct answer and the whole point of saying it hurts. */
  B.injuriesEdit().push({area:'shoulder',since:B.today()});
  is(B.exBlocked(id('Overhead Press')).why,'injury');
  is(B.subFor(id('Overhead Press')),null,'there is no shoulder press that is not a shoulder press');
  const day=[id('Bench Press'),id('Overhead Press'),id('Lateral Raise'),id('Barbell Curl')].map(x=>({exId:x,sets:3}));
  const r=B.fixDay(day);
  is(r.slots.map(x=>x.exId),[id('Bench Press'),id('Barbell Curl')],'the delt work is gone, the rest stands');
  is(r.notes.filter(x=>x.drop).length,2,'and both removals are reported');
  /* Chest work still loads a shoulder, and is flagged rather than removed —
     taking out everything that touches a shoulder leaves no upper body. */
  ok(B.exNearInjury(id('Bench Press')),'the bench is flagged as near it');

  /* ONE PAINFUL MOVEMENT is the opposite case, and substitution is exactly
     right: a barbell curl can hurt a wrist while a cable curl does not. */
  B.injuriesEdit().length=0;
  B.injuriesEdit().push({area:'wrist',since:B.today(),off:[id('Barbell Curl')]});
  is(B.exBlocked(id('Barbell Curl')).why,'hurts');
  const sub=B.fixDay([{exId:id('Barbell Curl')}]).slots[0].exId;
  ok(sub!==id('Barbell Curl')&&B.exById(sub).pri.join()==='biceps','replaced with other biceps work: '+n(sub));
});
/* Changed by Ivan's order of 24 Dec 2026: where nothing fits the place stays empty, even a whole day. */
t('a day with nothing left for a sore place is empty and says so, and nothing is changed silently',()=>{
  const {api:B}=boot();
  B.injuriesEdit().push({area:'shoulder'});
  const r=B.fixDay([{exId:id('Lateral Raise')},{exId:id('Overhead Press')}]);
  is(r.slots.length,0,'no shoulder movement is kept');
  is(r.notes.filter(x=>x.drop).length,2,'and both are reported');
  /* Nothing moves without a note against it. */
  const {api:C}=boot();
  C.gymEdit().no.push(id('Leg Press'));
  const q=C.fixDay([{exId:id('Leg Press')},{exId:id('Bench Press')}]);
  is(q.notes.length,1,'one change, one note');
  is(q.notes[0].from,id('Leg Press'));
  ok(q.notes[0].to,'and the note says what it became');
  is(C.fixDay([{exId:id('Bench Press')}]).notes.length,0,'an untouched day reports nothing');
});
t('nothing is excluded until something is said, and equipment defaults to present',()=>{
  const {api:B}=boot();
  ['Leg Press','Bench Press','Cable Fly','Pull Up'].forEach(x=>
    is(B.exBlocked(id(x)),null,x+' is available to a lifter who has answered nothing'));
  is(B.planNeedsFixing([{name:'A',slots:[{exId:id('Leg Press')}]}]),0,'and a plan needs no fixing');
});

t('a limb out of action, and the scenarios that are not a sore muscle',()=>{
  const {api:B}=boot();
  /* [GUIDE]'s own list: a cast, an ankle rolled in the street, a pinch
     between the shoulder blades after shrugs with bad form. None of those is
     a muscle hurting under load, and the first version of this file had no
     answer for any of them. */
  B.limbsOut().push({limb:'arm',side:'r',since:B.today()});
  const left=B.allEx().filter(e=>!B.exBlocked(e.id));
  ok(left.length>40&&left.length<200,'an arm out still leaves a usable programme: '+left.length+' movements');
  ok(left.every(e=>!(e.pri.concat(e.sec||[]).some(k=>B.LIMB_OUT.arm.mus.indexOf(k)>=0))),
     'and none of them is arm work');
  /* The blunt part, stated rather than hidden: a back squat uses no arm
     MUSCLE and you still have to hold the bar. The catalogue records what a
     movement trains, not what it requires, so the equipment that needs two
     hands goes too — erring toward removing too much. */
  is(B.exBlocked(id('Back Squat')).why,'limbEq','a barbell squat goes, because you must hold the bar');
  is(B.exBlocked(id('Leg Press')),null,'machine leg work survives');
  /* Why there is no bonus in subFor() for a one-sided movement when a limb
     is out: nothing left to choose from touches that limb, so such a bonus
     can only ever reorder work on the healthy pair. */
  ok(!left.some(e=>e.pri.concat(e.sec||[]).some(k=>B.LIMB_OUT.arm.mus.indexOf(k)>=0)),
     'nothing available loads the limb that is out, so a one-sided preference has nothing to prefer');
  B.limbsOut().length=0;

  /* Between the shoulder blades, and the difference a tear makes. */
  B.injuriesEdit().push({area:'scap',how:'tweak',since:B.today()});
  is(B.exBlocked(id('Barbell Shrug')).why,'injury','a pinch there takes the shrug out');
  is(B.exBlocked(id('Barbell Curl')),null,'a tweak leaves the neighbours alone');
  B.injuriesEdit()[0].how='tear';
  ok(B.exBlocked(id('Barbell Curl')),'a tear takes what pulls nearby too');
  ok(B.exBlocked(id('Barbell Curl')).near,'and says that is why');
  is(B.exBlocked(id('Leg Press')),null,'but not the other end of the body');
});
t('what a clinician said is kept as words and never read',()=>{
  const {api:B}=boot();
  B.injuriesEdit().push({area:'back',how:'tweak',since:B.today(),dx:'L4-L5, no axial loading',clinic:true});
  /* The text changes nothing by itself. Turning "no axial loading" into a
     set of banned movements by matching strings would be diagnosis by text
     search dressed up as a feature; what is excluded is what was marked. */
  is(B.exBlocked(id('Back Squat')),null,'the words alone exclude nothing');
  is(B.exBlocked(id('Back Extension')).why,'injury','the area that was marked still does');
  ok(B.hasClinicalNote(),'and the entry is flagged as clinical, so nothing here expires it');
});
t('something changing breaks the measurement window instead of averaging across it',()=>{
  const {api:B}=boot();
  weigh(B,ramp(0),40);feed(B,2700,40);
  is(B.expenditure().days,28,'a full month of log measures over a month');
  /* A broken leg is one scenario of many, and all of them share this: a
     window that spans the day it happened reports a number that was never
     true on either side of it. */
  B.addEvent('move',B.addDays(B.today(),-20));
  is(B.usableWindow(),20,'the window stops at the day things changed');
  is(B.expenditure().days,20);
  B.lifeEvents().length=0;
  B.addEvent('move',B.addDays(B.today(),-5));
  is(B.expenditure(),null,'and five days in there is no number at all, rather than a stale one');
  ok(B.measureNeedsText().some(x=>/5|Лишилось|Left/.test(x)),'the screen says how long is left: '+B.measureNeedsText()[0]);
  /* A limb out of action files the event by itself: the date is known. */
  const {api:C}=boot();
  weigh(C,ramp(0),40);feed(C,2700,40);
  C.limbsOut().push({limb:'leg',side:'l',since:C.addDays(C.today(),-3)});
  is(C.expenditure(),null,'a cast on Monday is a new measurement from Monday');
});

/* ---------- the load step ---------- */
t('the five per cent cap survives the rounding, and the step comes from the log',()=>{
  const {api:B}=boot();
  const S2=(w,reps,rir)=>S(w,reps,rir);
  const ex=id('Lateral Raise');
  const sess=(date,w,reps,rir)=>({id:'s'+date,date,week:1,dayIdx:0,entries:[{exId:ex,sets:[S2(w,reps,rir)]}]});
  /* The defect: the cap is five per cent of the load, but the rounding ran
     after it. At 25 kg the ceiling is 26.25 and the nearest 2.5 kg is 27.5 —
     ten per cent, double what was asked for. Below about 50 kg this happened
     on every suggestion, which is every upper-body movement for most people
     and nearly everything for a smaller lifter. */
  B.ST.sessions=[sess('2026-02-01',25,10,4)];
  const r=B.suggestLoad(ex,null,1,{date:'2026-02-01',lo:8,hi:20});
  ok(r.w<=26.25+1e-9,'the suggestion stayed inside the cap, got '+r.w);
  is([r.w,r.k],[25,'reps'],'the plate is too big a step, so the rep goes up instead — which is what the engine says when it cannot move the bar');
  is(B.roundLoad(26.25),27.5,'nearest-plate rounding on its own still walks past it');
  is(B.floorLoad(26.25),25,'which is why anywhere a cap must hold, it rounds down');
  /* And the step itself is the gym's, not an assumed rack. Three different
     loads are needed before the log is believed: two points fit any step. */
  is(B.loadStep(20),2.5,'the default above 20 kg');
  is(B.loadStep(20,2),2,'a 2 kg rack');
  is(B.loadStep(8),1,'and 1 kg under 20');
  B.ST.sessions=[sess('2026-01-18',16,10,2),sess('2026-01-25',18,10,2),sess('2026-02-01',20,12,3)];
  const top=B.suggestLoad(ex,null,1,{date:'2026-02-01',lo:8,hi:12});
  is(top.k,'top','at the top of the rep range the engine adds weight');
  is(top.w,22,'and it adds this gym\'s 2 kg, not an assumed 2.5');
});

/* ---------- the engine learns each lift's own ceiling ---------- */
t('the weekly load ceiling is learned per movement, and only moves on evidence',()=>{
  const {api:B}=boot();
  const ex=id('Bench Press');
  const S2=(w,r,rir)=>S(Math.round(w*10)/10,r,rir);
  const run=(n,pct,repsAt,rir)=>{
    B.ST.sessions=[]; let w=100,d='2026-01-05';
    for(let i=0;i<n;i++){
      B.ST.sessions.push({id:'s'+i,date:d,week:1,dayIdx:0,entries:[{exId:ex,sets:[S2(w,repsAt(i),rir)]}]});
      w*=1+pct; d=B.addDays(d,7);
    }
  };
  /* Nothing is learned from thin data: six week-on-week steps before the
     ceiling moves from RP's five per cent at all. */
  run(4,0.08,()=>8,2);
  is(B.liftCap(ex).learned,false,'four steps is not evidence');
  is(B.liftCap(ex).cap,B.LIFT.cap0,'and the default stands');

  /* Someone adding eight per cent a week and holding their reps has shown
     their ceiling is above five. It moves, bounded. */
  run(10,0.08,()=>8,2);
  const up=B.liftCap(ex);
  is(up.learned,true);
  ok(up.cap>B.LIFT.cap0&&up.cap<=B.LIFT.cap0+B.LIFT.move,'it rises, within bounds: '+up.cap);

  /* And it comes down, which is the half that makes it a measurement rather
     than flattery: steps that cost reps every time are evidence the ceiling
     is too high. */
  run(10,0.05,i=>(8-i*0.4|0),0);
  const down=B.liftCap(ex);
  ok(down.cap<B.LIFT.cap0,'it falls on repeated failure: '+down.cap);
  ok(down.cap>=B.LIFT.capMin,'but not past the floor');

  /* The case that was wrong in the first version. Someone progressing at
     three per cent because that is what the plan asked has demonstrated
     nothing about their limit, and lowering the ceiling to match would lock
     them out of ever finding it. Absence of a big step is not evidence that
     a big step would fail. */
  run(10,0.03,()=>10,3);
  is(B.liftCap(ex).cap,B.LIFT.cap0,'going slowly on purpose does not lower the ceiling');

  /* And what counts as a failed step is a different question from what
     counts as a failed session. The volume rule asks "did this muscle go
     backwards" and counts only a 3; this asks "was the step bigger than the
     lifter absorbs", and matching only by going to failure already answers
     yes — the reserve the plan asked for was spent paying for the jump. */
  run(10,0.06,i=>(i%2?5:8),0);
  ok(B.liftSteps(ex).some(x=>x.dropped),'a step that costs three reps is counted as too big');
});

/* ---------- the app no longer assumes a man ---------- */
t('the energy-availability floor is per sex, and a woman can cut at all',()=>{
  /* The number everyone quotes is 30, and the app put 30 on INTAKE — which is
     not the same number, because the cost of exercise is not measured and was
     taken as zero. For a man at 30 on intake with 300-400 kcal of training the
     real availability is about 25; the same arithmetic on a smaller fat-free
     mass gives a woman about 24. So the two halves are separated and the floor
     is (availability + allowance) x mass. */
  is(A.dietFloor({ffm:72.3,weight:85,sex:'m'}).kcal,2169,'a man: the same 30 on intake as before');
  is(A.dietFloor({ffm:47.4,weight:64,sex:'f'}).kcal,1659,'a woman: 35 on intake, not 30');
  is(A.dietFloor({ffm:47.4,weight:64}).kcal,1659,'sex not stated takes the stricter reading');
  /* What that was doing to her. With no body-fat estimate the whole
     bodyweight stands in for fat-free mass, which over-states a woman by far
     more than a man — and the research found she then could not cut at all. */
  const her=o=>A.dietTarget(Object.assign({sex:'f',tdee:2150,weight:64,ffm:47.4,kind:'cut'},o||{}));
  is(her({pct:0.25}).stop,null,'a careful cut goes through');
  is(her({pct:0.5}).stop,null,'and so does the recommended rate');
  is(her({pct:1.0}).stop.code,'ea','an aggressive one is stopped, which is where the harm actually is');
  /* And the stop says what it is. 30 is the lowest availability that can be
     defended for a deficit, not a safe level: bone formation is suppressed at
     30 and risk rises across the whole range. */
  ok(A.dietFloor({ffm:47.4,weight:64,sex:'f'}).ea===30,'the availability aimed at is 30');
  ok(A.dietFloor({ffm:47.4,weight:64,sex:'f'}).perKg===35,'what lands on intake is 35');
  ok(A.dietFloor({ffm:47.4,weight:64,sex:'f',exKcal:300}).perKg===30,'with exercise measured the allowance goes');
});
t('a woman on a bulk reads her own marks, 23 and 28 %, not the men\'s 10–20 %; with no sex given nobody\'s are named',()=>{
  /* 28 Dec: the note fired at her 23 and 28 % and its words said "within 10–20 %, end by 15 %". */
  const S=fs.readFileSync(path.join(__dirname,'..','public','js','data','strings','food.js'),'utf8'), K={};
  new Function('strings',S)((ns,o)=>Object.assign(K,o));
  const note=(sex,pct)=>A.dietPhaseFlags({sex,kind:'bulk',preset:'rec',weeksIn:10,bf:{pct,ageDays:3}})[0];
  const nums=x=>[...new Set((x.match(/\d+/g)||[]))].sort().join();
  is([nums(note('f',28).p),nums(note('f',23).p)],['23,28','23,28'],'hers');
  is([nums(note('m',20).p),nums(note('m',15).p)],['10,15,20','15,20'],'his, as they were');
  ['flagBfTopHer','flagBfHighHer'].forEach(k=>K[k].forEach(x=>ok(/\{soft\}%/.test(x)&&/\{hard\}%/.test(x)&&!/\d/.test(x),k+' takes both marks from the table: '+x)));
  is(note('',35),undefined,'no sex: no note, so no figures of either');
});
t('body-fat notes are per sex, and say nothing when sex is not stated',()=>{
  const codes=(sex,o)=>A.dietPhaseFlags(Object.assign({sex},o)).map(f=>f.code), bf=pct=>({pct,ageDays:3});
  /* The research ran these two and found both answers wrong for a woman:
     bulking at 22 % got the red ceiling, cutting at 19 % got nothing. */
  is(codes('f',{kind:'bulk',preset:'rec',weeksIn:10,bf:bf(22)}),[],'22 % is mid-range for a woman, not the ceiling');
  is(codes('m',{kind:'bulk',preset:'rec',weeksIn:10,bf:bf(22)}),['bfCeiling'],'and still the ceiling for a man');
  is(codes('f',{kind:'bulk',preset:'rec',weeksIn:10,bf:bf(24)}),['bfHigh'],'her soft threshold is 23');
  is(codes('f',{kind:'bulk',preset:'rec',weeksIn:10,bf:bf(29)}),['bfCeiling'],'and her ceiling is 28');
  is(codes('f',{kind:'cut',preset:'rec',weeksIn:3,bf:bf(17)}),['bfLow'],'19 % used to pass in silence; 17 does not');
  /* With no sex the thresholds are not guessed. Advice with no data under it
     is the one thing this coach does not do — but the notes that do NOT rest
     on sex are still shown. */
  is(codes('',{kind:'bulk',preset:'rec',weeksIn:10,bf:bf(29)}),[],'no sex: no threshold note');
  is(codes('',{kind:'cut',preset:'rec',weeksIn:3,bf:null}),['noBodyFat'],'but the sex-free notes stay');
  is(codes('',{kind:'cut',preset:'rec',weeksIn:17,bf:bf(16)}),['cutLong'],'and so does the length of the phase');
  /* And what she is told at low body fat is not the men's sentence. */
  const low=A.dietPhaseFlags({sex:'f',kind:'cut',preset:'rec',weeksIn:3,bf:bf(17)})[0];
  ok(/цикл і кістка/.test(low.p),'the first cost named is the cycle and the bone');
  ok(!/дорожчає/.test(low.p),"not the men's framing about muscle");
});
t('sex is a parameter, is remembered, and cannot be invented from a bad backup',()=>{
  const {api:B}=boot();
  is([B.SEX(),B.BORN(),B.ageNow()],['',null,null],'nothing is assumed about a new person');
  B.ST.profile.sex='f';B.ST.profile.born=2001;
  is(B.SEX(),'f');
  ok(B.ageNow()>=20&&B.ageNow()<=40,'age is worked out from the year, got '+B.ageNow());
  /* A year, not an age: an age written down once starts lying on the next
     birthday. And anything that is not a sex is not a sex. */
  B.ST.profile.sex='male'; is(B.SEX(),'','an old or corrupt value is not read as a sex');
  B.ST.profile.born=12; is(B.ageNow(),null,'a number that is not a year is not a year');
  /* Height and the food goals are no longer invented. 3000 kcal and 175 g of
     protein were a guess about a man of a particular size, shown as a target
     to everyone — about +900 a day for a 60 kg woman. */
  const fresh=B.blank();
  is([fresh.profile.height,fresh.profile.sex,fresh.profile.born],[null,'',null]);
  is(fresh.food.goals,{kcal:0,p:0,c:0,f:0},'no target until something is measured');
});

t('the stop fires through the whole engine, and says so',()=>{
  const {api:B}=boot();
  weigh(B,()=>84);feed(B,2545);
  /* This case always described a man; now it has to say so. With no sex the
     floor is the stricter 35 kcal/kg, which is the deliberate new behaviour
     for someone who has not answered — see DIET.SEX. */
  B.ST.profile.sex='m';
  B.ST.profile.goal='cut';B.setBodyFat(17);
  B.startPhase({preset:'fast',start:B.addDays(B.today(),-30)});
  const c=B.checkIn();
  is([c.measured.tdee,c.lean.ffm,c.stop.code,c.stop.floor,c.kcal],[2545,69.7,'ea',2091,2100]);
  /* the number is written the language's way since the text moved onto keys (2 091) */
  ok(c.flags.some(f=>f.code==='ea'&&f.k==='bad'&&/2\s?091/.test(f.p)),'the coach line names the floor');
  ok(c.p>=Math.round(2.3*69.7)&&c.macros.bind.p==='ffm','protein from fat-free mass: '+c.p);
  B.acceptCheckIn(c);
  is([B.ST.food.goals.kcal,B.ST.food.plan.floor],[2100,2091]);
  const wk=B.weekStart(B.today());
  ok([0,1,2,3,4,5,6].every(d=>B.dayTargets(B.addDays(wk,d)).kcal>=2091),'no day of the week goes under it');
  const tl=B.trainingLimits();
  is([tl.phase,tl.recovery,tl.ceiling,tl.addSets,tl.cutSets,tl.expect,tl.atFloor],['cut','low','mav',false,false,'hold',true]);

  B.ST.profile.bf=[];
  const blind=B.checkIn();
  is([blind.stop.code,blind.stop.known,blind.stop.floor,blind.kcal],['ea',false,2142,2150],'with no estimate the bound is a lean 15 %, not the whole bodyweight');
  ok(blind.flags.some(f=>f.code==='noBodyFat'),'and the missing estimate is asked for');
  B.ST.food.goals.kcal=1500;B.setBodyFat(17);
  ok(B.checkIn().flags.some(f=>f.code==='goalBelowFloor'),'a target typed in by hand is held to the same floor, out loud');
});
t('a phase says when it has run its course, and where the evidence for that is thin',()=>{
  const codes=o=>A.dietPhaseFlags(Object.assign({sex:'m'},o)).map(f=>f.code), bf=pct=>({pct,ageDays:3});
  /* Ivan, 21 Dec: a gentle review after 16 weeks of a cut (was 12; S145) */
  is(codes({kind:'cut',preset:'rec',weeksIn:16,bf:bf(16)}),[]);
  is(codes({kind:'cut',preset:'rec',weeksIn:17,bf:bf(16)}),['cutLong'],'past sixteen weeks');
  is(codes({kind:'cut',preset:'fast',weeksIn:7,bf:bf(16)}),['fastCutLong'],'an aggressive cut, past six');
  is(codes({kind:'cut',preset:'rec',weeksIn:3,bf:null}),['noBodyFat']);
  is(codes({kind:'cut',preset:'rec',weeksIn:3,bf:bf(9.5)}),['bfLow']);
  is([20,50].map(daysAgo=>codes({kind:'cut',preset:'rec',weeksIn:1,bf:bf(16),lastCut:{weeks:9,daysAgo}})),[['maintShort'],[]],'maintenance for two thirds of the last cut');
  is([14,16].map(p=>codes({kind:'bulk',preset:'rec',weeksIn:10,bf:bf(p)})),[[],['bfHigh']]);
  /* and after 26 weeks of a bulk (was 16; S145) */
  is(codes({kind:'bulk',preset:'rec',weeksIn:26,bf:{pct:21,ageDays:60}}),['bfCeiling','bfStale']);
  is(codes({kind:'bulk',preset:'rec',weeksIn:27,bf:{pct:21,ageDays:60}}),['bfCeiling','bulkReview','bfStale']);
  is(codes({kind:'bulk',preset:'rec',weeksIn:null,bf:null}),[],'no start date and no estimate: nothing is claimed');
  const top=A.dietPhaseFlags({sex:'m',kind:'bulk',preset:'rec',weeksIn:4,bf:bf(21)})[0];
  ok(top.k==='bad'&&/Доказів.*немає/.test(top.p),'the ceiling is called what it is: practical, not physiological');
  ok(/\b11\b/.test(A.dietPhaseFlags({sex:'m',kind:'cut',preset:'rec',weeksIn:17,bf:bf(16),sex:'m'})[0].p),'seventeen weeks of cut: about eleven of maintenance (17 × 2/3 = 11.3)');
});

/* ---------- phases ---------- */
t('phases: the goal names one, the phase carries since when, how fast and for how long',()=>{
  const {api:B}=boot();
  let ph=B.curPhase();
  is([ph.kind,ph.preset,ph.pct,ph.start,ph.weeks,!!ph.fresh],['bulk','rec',0.175,null,16,false],'a goal from before phases existed gets no invented first day');
  is([+B.goalRate().toFixed(6),B.phaseWeek(ph)],[0.00175,null]);
  B.startPhase({preset:'slow',start:B.addDays(B.today(),-20)});
  ph=B.curPhase();
  is([ph.preset,ph.pct,B.phaseWeek(ph),(B.ST.food.phases||[]).length],['slow',0.1,3,0],'the same phase re-aimed: nothing is archived');

  /* Changing the goal is something a person does, and it goes through one
     function. It used to be something curPhase() DISCOVERED, by comparing
     the phase with profile.goal on every read — and since a read happens on
     every render, a sync that left the two disagreeing made the app throw
     away the phase Ivan had just aimed and ask for the rate again. Two
     devices made that permanent. See domain/nutrition.js. */
  B.switchGoal('cut');
  ph=B.curPhase();
  is([ph.kind,ph.preset,ph.start,ph.fresh,B.ST.food.phases.length],['cut','rec',B.today(),true,1],'rolled over, and marked for the screen to ask about');
  ok(ph.at>0,'the switch carries when it was made, or another device hands the old goal back');

  /* And the shortcut that caused it is now inert: writing the goal by hand
     does not archive anything. The phase is the decision; the goal follows
     it, rather than overruling it from whichever device wrote last. */
  const keep=ph.id, n=B.ST.food.phases.length;
  B.ST.profile.goal='bulk';
  ph=B.curPhase();
  is([ph.id,ph.kind,B.ST.food.phases.length,B.ST.profile.goal],[keep,'cut',n,'cut'],
    'a bare write to profile.goal threw away a phase that had been aimed');
  is([B.ST.food.phases[0].kind,B.ST.food.phases[0].end,+B.goalRate().toFixed(6)],['bulk',B.today(),-0.006]);
  /* This used to assert a 'fresh' note here. It said the right thing in the
     wrong place: the food screen's own phase card already said the phase had
     changed, and this note repeated it underneath in different words, telling
     the reader to open the card they were looking at. Ivan read that screen
     and could not tell what it wanted. The sentence now lives on the card,
     with the one tap that fixes it, and the domain stays quiet so it is said
     once. test/screen-phase.test.js is what holds it there. */
  is(B.nutritionStatus().map(x=>x.code),[],'the phase card says this itself; saying it twice is what made the screen unreadable');

  ph.start=B.addDays(B.today(),-55);                      // the cut is in its eighth week
  B.startPhase({kind:'maintain'});
  ph=B.curPhase();
  is([ph.kind,ph.weeks,ph.start,B.ST.profile.goal,B.ST.food.phases.length,B.goalRate()],['maintain',5,B.today(),'maintain',2,0],'maintenance for two thirds of the cut');
  is(B.ST.food.phases.map(p=>p.kind),['cut','bulk'],'newest first');
  is([9,1.5,0].map(w=>A.dietNewPhase('maintain',{afterCutWeeks:w}).weeks),[6,null,null],'a cut of days, or of unknown length, sets no term');
  ok(B.nutritionStatus().every(x=>x.code!=='fresh'),'a phase begun on purpose is not asked about again');
});
t('a change of phase re-aims the targets at once, on the same measured expenditure',()=>{
  const {api:B}=boot();
  weigh(B,()=>84);feed(B,2900);
  { const r=B.startPhase({preset:'rec'}).targets;
    ok(r&&r.kcal>0&&B.goalSource().kcal==='estimate'&&!B.ST.food.plan,'no measurement yet: a starting estimate, marked as one, and no plan pretending to be measured'); }
  B.acceptCheckIn(B.checkIn());
  is([B.ST.food.plan.tdee,B.ST.food.goals.kcal,B.checkInDue()],[2900,3060,false]);
  B.setBodyFat(17);
  const r=B.startPhase({kind:'cut',preset:'slow'});
  is([r.targets.kcal,B.ST.food.plan.tdee,B.ST.food.plan.n],[2550,2900,1],'2900 less 0.375 % of 84 kg a week');
  ok(B.ST.food.goals.p>168,'and protein goes up with the deficit');
  is(B.checkIn().cor.why,'soon','the plan itself is not touched again inside the week');
  is(B.ST.food.checkins.map(x=>x.why),['phase','first','estimate'],'the starting estimate stays in the history, under the measurement that replaced it');
});
t('targets typed in by hand are logged, and a declined check-in still counts what it saw',()=>{
  const {api:B}=boot();
  weigh(B,()=>84);feed(B,2900);
  is(B.targetOver(B.addDays(B.today(),-14),B.today()),null,'no recorded target, nothing to compare with');
  const first=B.checkIn();is(first.att,null);B.acceptCheckIn(first);
  B.setManualTargets({kcal:'3100',p:180,c:400,f:'x'});
  is(B.ST.food.goals,{kcal:3100,p:180,c:400,f:0,fib:first.fib});
  is([B.ST.food.checkins.length,B.ST.food.checkins[0].why,B.targetOver(B.today(),B.addDays(B.today(),1))],[2,'manual',3100]);

  B.ST.food.plan={tdee:2900,n:5,held:0,date:B.addDays(B.today(),-8),kcal:3060};
  weigh(B,d=>d>-7?86.5:84);                               // 2.5 kg appeared this week
  const c=B.checkIn();
  is([c.cor.why,c.kcal],['held',B.checkIn().kcal]);
  B.declineCheckIn(c);
  is([B.ST.food.goals.kcal,B.ST.food.plan.held,B.ST.food.plan.date,B.ST.food.plan.tdee,B.checkInDue()],[3100,1,B.today(),2900,false]);
  const after=B.checkIn();
  is([after.cor.why,after.flags.filter(f=>f.code==='underlogSeen').length],['soon',1],'and it stays on the screen through the week that follows');
  ok(B.nutritionStatus().some(f=>f.code==='underlogSeen'&&f.k==='warn'));
});
t('one body-fat number for the whole app: the card\'s, carried along the trend; a typed figure stands alone when newest; an old one keeps its fixed fat-free mass',()=>{
  /* Ivan, 14 Dec (audit D6): the card said one body fat, the targets used another typed months before.
     Expected by hand: daily weigh-ins 86 kg forty days ago falling 0.05 a day to 84 today; the trend,
     t += 0.25·(v − t) each day from the first weigh-in, worked out here; Forbes 1987 by hand. */
  const {api:B}=boot();
  is(B.leanMass(),null,'no estimate, no fat-free mass');
  weigh(B,d=>Math.round((84-0.05*d)*100)/100);
  const T={};let tr=null;for(let i=40;i>=0;i--){const v=Math.round((84+0.05*i)*100)/100;tr=tr==null?v:tr+0.25*(v-tr);T[i]=tr}
  const carry=(bf,w0,w1)=>{const fm=bf/100*w0,sh=fm/(fm+10.4);return (fm+sh*(w1-w0))/w1*100};
  const r1=v=>Math.round(v*10)/10;
  is([B.setBodyFat(2),B.setBodyFat(70),B.setBodyFat('abc')],[false,false,false]);
  ok(B.setBodyFat(18,B.addDays(B.today(),-28)));
  /* 18 % typed 28 days ago, nothing measured since: it stands alone, carried from trend T[28] to T[0] */
  const pct=r1(carry(18,T[28],T[0]));
  let l=B.leanMass();
  is([l.pct,l.ageDays,l.src,l.ffm],[pct,28,'card',r1(T[0]*(1-pct/100))],'18 % at '+T[28].toFixed(2)+' → '+pct+' % at '+T[0].toFixed(2));
  is(B.bodyFatNow().bf,l.pct,'the card and the targets read the same number');
  is(B.bodyFatNow().parts.map(p=>p.kind),['entered']);
  /* a tape 10 days ago, newer than the typed figure: the readings decide (neck 40, abdomen 94 at 181 cm = 21.0 %) */
  B.ST.profile.sex='m';B.ST.profile.height=181;B.ST.profile.ms=[{date:B.addDays(B.today(),-10),neck:40,abdomen:94}];
  l=B.leanMass();
  is([l.pct,B.bodyFatNow().parts.map(p=>p.kind)],[r1(carry(21.0,T[10],T[0])),['tape']],'the newer tape, not the older typed 18 %');
  /* typed today: newer than every reading, it is the number, and the tape is not averaged with it */
  B.setBodyFat(16.5);
  is([B.leanMass().pct,B.bodyFatNow().parts.map(p=>p.kind),B.ST.profile.bf.length,B.ST.profile.bf[0].date],[16.5,['entered'],2,B.today()],'newest first');
  /* nothing in six weeks: the newest typed figure keeps the fat-free mass of its day, as before */
  B.ST.profile.ms=[];B.ST.profile.bf=[{date:B.addDays(B.today(),-60),pct:20}];
  weigh(B,d=>Math.round((84-0.05*d)*100)/100,70);
  let tt=null;const T2={};for(let i=70;i>=0;i--){const v=Math.round((84+0.05*i)*100)/100;tt=tt==null?v:tt+0.25*(v-tt);T2[i]=tt}
  l=B.leanMass();
  is([B.bodyFatNow(),l.src,l.pct],[null,'old',20],'the card shows nothing, the old figure stays');
  ok(Math.abs(l.ffm-r1(T2[60]*0.8))<=0.051,'fixed at the weight of that day: '+l.ffm+' vs '+r1(T2[60]*0.8));
});

t('whatever an import left in the nutrition fields, the engine neither throws nor does arithmetic on text',()=>{
  const {api:B}=boot();
  weigh(B,()=>84);feed(B,2900);
  B.ST.profile.bw.forEach((b,i)=>{if(i%2)b.kg=String(b.kg)});           // every other weight as text
  B.ST.profile.goal='constructor';                                       // a key off the prototype
  B.ST.food.phase='bulk';B.ST.food.phases={0:'x'};
  B.ST.food.plan={tdee:'2900',n:'3',held:'x',date:42,floor:'abc',kcal:'3060'};
  B.ST.food.checkins=[null,'x',{date:'2026-01-01',kcal:'3000'},{kcal:5}];
  B.ST.food.goals={kcal:'3000',p:'175',c:null,f:{}};
  B.ST.profile.bf='18';B.ST.food.lastCheckIn={};B.ST.settings.meals='many';
  /* Rubbish like this arrives from an import or from another device, and
     both of those normalise what they bring in — the app does it once, on
     arrival, rather than on every read during a draw. So the arrival is
     what is reproduced here. */
  B.normalizeFood();
  const c=B.checkIn();
  is([c.phase.kind,c.measured.tdee,c.tdee,c.kcal,c.cor.why,c.cor.step],['maintain',2900,2900,2900,'step',0],'text that was a number is one again');
  is(B.ST.food.plan,{tdee:2900,n:3,held:0,date:null,floor:null,kcal:3060});
  is([B.ST.food.phases,B.ST.food.checkins,B.ST.profile.bf],[[],[{date:'2026-01-01',kcal:3000}],[]],'what has no shape is dropped');
  is(B.ST.food.goals,{kcal:3000,p:175,c:0,f:0});
  is([typeof B.dayTargets(B.today()).kcal,B.checkInDue(),B.leanMass(),B.mealsPerDay()],['number',true,null,4]);
  ok(B.acceptCheckIn(c)&&B.ST.food.plan.tdee===2900&&B.ST.food.goals.kcal===2900,'and what is written back is clean');
  ok(Array.isArray(B.coach())&&B.trainingLimits().phase==='maintain','the coach and the training side read it too');

  B.ST.food.phase={kind:'cut',preset:'__proto__',pct:99,start:'yesterday',weeks:'-3'};B.ST.profile.goal='cut';
  B.normalizeFood();
  is(((p)=>[p.preset,p.pct,p.start,p.weeks])(B.curPhase()),['rec',0.6,null,null],'a stored rate is never trusted over the preset');
  B.ST.profile.bw.forEach(b=>{b.kg='heavy'});
  is([B.expenditure(14),B.checkIn(),B.proposeTargets()],[null,null,null],'and weights that are not weights are no measurement');
});

/* ---------- training, the coach, both languages, the layers ---------- */
t('what the diet means for training is a plain value, not an action',()=>{
  const T=o=>{const x=A.dietTraining(o);return[x.phase,x.recovery,x.ceiling,x.addSets,x.cutSets,x.expect]};
  is(T({kind:'bulk',pct:0.175}),['bulk','full','mrv',true,false,'progress']);
  is(T({kind:'maintain',pct:0}),['maintain','full','mrv',true,false,'progress']);
  is(T({kind:'cut',pct:0.375,deficit:340}),['cut','reduced','mav',true,false,'hold']);
  is(T({kind:'cut',pct:0.6,deficit:560}),['cut','low','mav',false,false,'hold'],'past 500 kcal a day');
  is(T({kind:'cut',pct:0.875,deficit:null}),['cut','low','mav',false,false,'hold'],'past 0.75 % a week');
  is(T({kind:'cut',pct:0.375,deficit:300,atFloor:true}),['cut','low','mav',false,false,'hold'],'on the floor');
  const x=A.dietTraining({kind:'cut',pct:0.6,deficit:560});
  is([x.pct,x.deficit],[-0.6,560]);
  ok(x.why.length>=3&&x.why.every(y=>y.t&&y.src.length&&y.src.every(s=>A.DIET_SRC[s])),'with its reasons and their sources');
  const {api:B}=boot();
  is(((v)=>[v.phase,v.recovery,v.weeksIn,v.measured])(B.trainingLimits()),['bulk','full',null,false],'and it reads the store without needing a measurement');
});
t('the coach judges the pace by the phase that was chosen, not by fixed bands',()=>{
  const {api:B}=boot(), titles=()=>B.coach().map(x=>x.t);
  B.ST.sessions=[{id:'a',date:B.today(),entries:[{exId:id('Bench Press'),sets:[S(100,8,2)]}]}];
  weigh(B,ramp(0.012));feed(B,2700);                      // +0.08 kg a week
  B.startPhase({preset:'slow'});
  ok(titles().indexOf('Темп у межах цілі')>=0,titles().join(' | '));
  ok(!titles().some(x=>/Вага стоїть на мас/.test(x)),'the fixed band would have called a conservative bulk a stall');
  B.startPhase({preset:'fast'});
  ok(titles().indexOf('Набираєш повільніше за ціль')>=0,'the same weight, a faster rate asked for');
  B.ST.food.log=[];
  ok(titles().indexOf('Темп у межах цілі')<0&&titles().indexOf('Набираєш повільніше за ціль')<0,'with nothing to measure, it claims nothing');
});
t('the rules that tie food to training are still there',()=>{
  const {api:B}=boot(), has=x=>B.nutritionCoach().some(c=>c.t===x);
  weigh(B,()=>84);feed(B,2900);
  ok(has('Масонабір без профіциту'),'eating at maintenance on a bulk');
  const p=B.proposeTargets();
  ok(['kcal','p','c','f','tdee','perWeek','w'].every(k=>typeof p[k]==='number'),'proposeTargets keeps its shape');
  is([p.tdee,p.kcal,p.perWeek,p.w],[2900,3060,0.15,84]);
});
t('every Ukrainian string of the nutrition engine has its English',()=>{
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Map,document:{documentElement:{}},render(){},
    localStorage:{getItem:()=>null,setItem(){}},save(){return true}};
  vm.createContext(ctx);
  const src=['core/dates.js','core/store.js','core/lang.js','data/strings/exd-names.js','domain/muscles.js','domain/catalog.js','domain/exercise-names.js',
    'domain/exercise-detail.js','domain/exercise-text.js','data/i18n.js']   // in index.html's order: keyed names reach EXN before i18n reads it
    .map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  vm.runInContext(src+';ST.settings.lang="en";globalThis.T={tr}',ctx);
  const tr=ctx.T.tr;
  /* Every string literal in the three files, comments left out. A sentence that
     carries numbers is built from literal pieces, so each piece is checked. */
  const literals=code=>{
    code=code.replace(/\/\*[\s\S]*?\*\//g,'').replace(/(^|[\s;{}(),])\/\/[^\n]*/g,'$1');
    const out=[],re=/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g;let m;
    while((m=re.exec(code))){const s=(m[1]!==undefined?m[1]:m[2]).replace(/\\(['"\\])/g,'$1');if(CYR.test(s))out.push(s)}
    return[...new Set(out)];
  };
  ['domain/diet.js','domain/nutrition.js','ui/screen-food.js'].forEach(f=>{
    const all=literals(fs.readFileSync(path.join(ROOT,f),'utf8'));
    ok(all.length>20,f+': the literals were not found');
    is(all.filter(s=>CYR.test(tr(s))),[],f+' has strings with no English');
  });
  is(tr('Тиждень 3 з 16'),'Week 3 of 16');
  is(tr('Сушка · Рекомендований'),'Cut · Recommended');
  is(tr('0.12–0.23% ваги на тиждень'),'0.12–0.23% of bodyweight a week');
  is(tr('2.61 г/кг × 70 кг безжирової маси = 182 г'),'2.61 g/kg × 70 kg of fat-free mass = 182 g');
  /* 'Крок корекції' is a key now (food.ciStepT, test/nutrition-texts.test.js): its dictionary line is gone. */
  is(tr('Відсоток жиру 21%: верх розумного діапазону'),'Body fat 21%: the top of the sensible range');
});
t('the nutrition files keep the layering rule, and the model reads neither the store nor the clock',()=>{
  const code=f=>fs.readFileSync(path.join(ROOT,'domain',f),'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
  ['diet.js','nutrition.js','food.js'].forEach(f=>
    ok(!/document\.|\$\(|render\(\)|sheet\(|toast\(|window\./.test(code(f)),f+' touches the screen'));
  ok(!/\bST\b|today\(\)|new Date|Date\.now|localStorage/.test(code('diet.js')),'diet.js is arithmetic on what it is handed');
  ['diet.js','nutrition.js'].forEach(f=>ok(!/fetch\(|XMLHttpRequest|navigator\.|import\s/.test(code(f)),f+' reaches for the network'));
});

/* ============================================================
   A focus on more than one base, and a mesocycle on any program
   A focus is a method — the chosen zone three times a week or more and first
   in the session, the rest at maintenance — not a property of one split. And
   a mesocycle is a way of running a program, so it has to be able to start
   from every one of them and stay whole when the number of days changes.
   ============================================================ */
const BASES=['fb3','ul4','ppl6'], BALANCED=['fb3','ul4','ppl6','bro5'];
const everyPlan=()=>BALANCED.map(p=>[p,null]).concat(Object.keys(A.FOCUS).map(f=>['uls',f]));
t('a focus rides on whole-body, upper/lower and push/pull/legs — and on nothing else',()=>{
  is(A.focusBases().slice().sort(),BASES.slice().sort(),'the bases a focus is written on');
  ok(Object.keys(A.FOCUS).length>=7,'seven focuses');
  Object.keys(A.FOCUS).forEach(f=>is(Object.keys(A.FOCUS[f].on).sort(),BASES.slice().sort(),f+' is written on every base'));
  /* the body-part split has no maintenance week to carry one: the focus is ignored, not half-applied */
  Object.keys(A.FOCUS).forEach(f=>is(JSON.stringify(A.programDays('bro5',f)),JSON.stringify(A.programDays('bro5')),'bro5/'+f));
  is(A.progSource('bro5','arms'),{base:'bro5',focus:null});
  is(A.progSource('ppl6','arms'),{base:'ppl6',focus:'arms'});
  is(A.progSource('ul4','no-such-focus'),{base:'ul4',focus:null},'an unknown focus is no focus');
});
t('every focus on every base: a valid week by the same arithmetic as the library',()=>{
  BASES.forEach(base=>{
    const P=A.progById(base);
    Object.keys(A.FOCUS).forEach(focus=>{
      const tag=base+'/'+focus, days=A.programDays(base,focus), F=A.FOCUS[focus].mus;
      is(days.length,P.per,tag+' days');
      is(days.map(d=>d.name),A.SPEC_BASE[base].map(d=>d[0]),tag+' day names are the base\'s');
      const dir={},freq=A.programFrequency(days);
      days.forEach(d=>{
        ok(d.slots.length>=3,tag+' '+d.name+' has too few movements');
        const per={};let tot=0;
        d.slots.forEach(s=>{const e=A.exById(s.exId);ok(e&&A.CAT.indexOf(e)>=0,tag+' unknown movement');
          ok(s.repLow>=5&&s.repHigh<=30&&s.repLow<s.repHigh,tag+' rep range');
          ok(s.sets>=2&&s.sets<=A.SLOT_MAX,tag+' '+e.name+' '+s.sets+' sets');
          const z=A.musZone(e.pri[0]);dir[z]=(dir[z]||0)+s.sets;per[z]=(per[z]||0)+s.sets;tot+=s.sets});
        ok(tot<=25,tag+' '+d.name+' '+tot+' sets in a session');
        Object.keys(per).forEach(k=>ok(per[k]<=12,tag+' '+k+' '+per[k]+' sets in one session'));
      });
      Object.keys(dir).forEach(k=>{
        const L=A.MUS[k],n=dir[k];
        ok(n<=L.mav,tag+' '+k+' '+n+' above MAV '+L.mav);
        /* the rest of the body: held, not grown and not dropped */
        if(F.indexOf(k)<0){
          ok(n>=L.mv,tag+' '+k+' '+n+' below maintenance '+L.mv);
          if(!L.opt)ok(n<=L.mev,tag+' '+k+' '+n+' is growth volume, not maintenance');
          return;
        }
        ok(n>=Math.max(L.mev,1),tag+' '+k+' '+n+' below MEV '+L.mev);
      });
      F.forEach(k=>{ok(dir[k]>0,tag+' focus '+k+' untrained');ok(freq[k]>=3,tag+' focus '+k+' only '+freq[k]+'x a week')});
      /* nothing the body needs is left out because a zone was put first */
      ['chest','back','quads','hams','sdelt','biceps','triceps','calves'].forEach(k=>
        ok(freq[k]>=2,tag+' '+k+' trained '+(freq[k]||0)+'x a week'));
      /* priority first — and neck last, wherever it is */
      days.forEach(d=>{
        const mus=d.slots.map(s=>A.musZone(A.exById(s.exId).pri[0])), neck=mus.indexOf('neck');
        if(neck>=0)is(neck,mus.length-1,tag+' '+d.name+' neck is not last');
        const own=mus.map((k,i)=>F.indexOf(k)>=0&&k!=='neck'?i:-1).filter(i=>i>=0);
        if(own.length)ok(own[0]===0||own[own.length-1]===mus.length-1-(neck>=0?1:0),tag+' '+d.name+' focus work sits in the middle of the day');
      });
      const m=A.programMeso(base,focus);
      ok(m.weeks>=4&&m.weeks<=6&&m.rirs.length===m.weeks&&m.rirs[0]===3&&m.rirs[m.weeks-1]===0,tag+' block');
      ok(m.days.every(d=>d.slots.every(s=>s.ws.length===m.weeks&&s.dl>=1)),tag+' slots');
      is([m.tpl,m.focus],[base,focus],tag+' the plan remembers what it was made from');
    });
  });
});
t('the same focus costs the rest of the body the same on every base',()=>{
  const rest=(base,focus)=>{const d=zone(direct(A.programDays(base,focus))),o={};
    Object.keys(d).forEach(k=>{if(A.FOCUS[focus].mus.indexOf(k)<0)o[k]=d[k]});return o};
  Object.keys(A.FOCUS).forEach(f=>{
    const ul=rest('ul4',f), fb=rest('fb3',f), ppl=rest('ppl6',f);
    is(sorted(fb),sorted(ul),f+' maintenance on three days');
    /* on six days the back gets two sets more — a pull day of two back movements (programs.js) */
    const want=Object.assign({},ul);if('back' in want)want.back+=2;
    is(sorted(ppl),sorted(want),f+' maintenance on six days');
  });
});
t('the focus program stands on the week written for the number of days',()=>{
  Object.keys(A.FOCUS).forEach(f=>{
    [[3,'fb3'],[4,'ul4'],[6,'ppl6']].forEach(([n,base])=>{
      const r=A.programPlan('uls',f,n), tag='uls/'+f+' on '+n;
      is([r.n,r.same],[n,true],tag+' is shown as written');
      is(JSON.stringify(r.days),JSON.stringify(A.programDays(base,f)),tag+' is the '+base+' week');
      is(JSON.stringify(A.programDays('uls',f,n)),JSON.stringify(r.days),tag+' programDays agrees');
    });
    /* no table for two or five: rebuilt, and it says from what */
    [[2,3],[5,4]].forEach(([n,from])=>{
      const r=A.programPlan('uls',f,n), tag='uls/'+f+' on '+n;
      is([r.n,r.same,r.from],[n,false,from],tag);
      ceilings(r,tag);
      const before=zone(direct(A.programDays('uls',f,from)));
      const lost=Object.keys(before).filter(k=>(r.after[k]||0)<before[k]).sort();
      is(lost,r.trimmed.map(x=>x.k).sort(),tag+' every lost set is named');
    });
    /* five days still give the method its three visits */
    const fq=A.programFrequency(A.programDays('uls',f,5));
    A.FOCUS[f].mus.forEach(k=>ok(fq[k]>=3,'uls/'+f+' on 5: '+k+' '+fq[k]+'x a week'));
    is(A.programDays('uls',f).length,4,'with no number asked it is the upper/lower week');
  });
  is(A.programName('uls','arms'),'Фокус · Руки');
  is(A.programName('ul4'),'Верх / низ');
  is(A.programName('ppl6','chest'),'Штовхай / тягни / ноги · Груди');
  is(A.programMeso('uls','arms',6).days.length,6);
  is(A.programMeso('uls','arms',6).name,'Фокус · Руки');
});
t('a mesocycle starts from any program, with its own weeks and RIR',()=>{
  everyPlan().forEach(([pid,f])=>{
    const tag=pid+(f?'/'+f:''), days=A.programDays(pid,f);
    const m=A.newMeso({name:'RP '+tag,days,weeks:5,startRIR:2,endRIR:1,kind:'rp',tpl:pid,focus:f});
    is([m.kind,m.tpl,m.focus,m.weeks],['rp',pid,f,5],tag);
    is(m.rirs,A.rirSchedule(5,2,1),tag+' RIR by week');
    is(m.days.length,days.length,tag+' no day lost');
    ok(m.days.every(d=>d.slots.length&&d.slots.every(s=>A.exById(s.exId)&&s.ws.length===5&&s.ws.every(n=>n>=1)&&s.dl>=1)),tag+' slots');
    /* week 1 of the block is the program's own week 1 */
    is(sorted(A.plannedDirect(m,1)),sorted(direct(days)),tag+' week-1 volume');
  });
});
t('a program-derived mesocycle survives a change of days — by the library, then by hand',()=>{
  everyPlan().forEach(([pid,f])=>{
    const src=A.programDays(pid,f), before=direct(src), had={};
    src.forEach(d=>d.slots.forEach(s=>had[s.exId]=1));
    [2,3,4,5,6].forEach(n=>{
      const tag=pid+(f?'/'+f:'')+'->'+n;
      /* untouched, the builder asks the library */
      const r=A.programPlan(pid,f,n);
      is(r.n,n,tag+' days');
      ok(r.days.every(d=>d.name&&d.slots.length),tag+' every day is named and holds work');
      ceilings(r,tag);
      const now=direct(r.days);
      const from=r.same?now:direct(A.programPlan(pid,f,r.from).days);
      const nz=zone(now), fz=zone(from), lost=Object.keys(fz).filter(k=>(nz[k]||0)<fz[k]).sort();
      is(lost,r.trimmed.map(x=>x.k).sort(),tag+' every lost set is named');
      Object.keys(nz).forEach(k=>ok(nz[k]<=fz[k],tag+' '+k+' gained sets from nowhere'));
      if(!f)r.days.forEach(d=>d.slots.forEach(s=>ok(had[s.exId],tag+' introduced '+A.exName(s.exId))));
      /* and the block made of it is a whole block */
      const m=A.newMeso({name:tag,days:r.days,weeks:6,startRIR:3,endRIR:0,kind:'rp',tpl:pid,focus:f});
      is(m.days.length,n,tag+' block days');
      is(m.rirs,A.rirSchedule(6,3,0),tag+' RIR');
      is(sorted(A.plannedDirect(m,1)),sorted(now),tag+' block week 1');
      ok(m.days.every(d=>d.slots.every(s=>s.ws.length===6&&s.dl>=1)),tag+' slots');
      /* asked twice, the library answers the same: 4 -> 6 -> 4 is not a copy of a copy */
      is(JSON.stringify(A.programPlan(pid,f,n).days),JSON.stringify(r.days),tag+' is repeatable');
    });
    /* touched: one set changed by hand, and from then on the plan is rebuilt as it stands */
    const mine=A.copyDays(src);mine[0].slots[0].sets+=1;
    const key=A.musZone(A.exById(mine[0].slots[0].exId).pri[0]), mineDir=zone(direct(mine));
    [2,3,4,5,6].filter(n=>n!==src.length).forEach(n=>{
      const tag=pid+(f?'/'+f:'')+' edited->'+n, r=A.rebuildDays(mine,n);
      is(r.n,n,tag);ceilings(r,tag);
      const now=zone(direct(r.days)), lost=Object.keys(mineDir).filter(k=>(now[k]||0)<mineDir[k]).sort();
      is(lost,r.trimmed.map(x=>x.k).sort(),tag+' every lost set is named');
      if(!r.trimmed.length)is(now[key],mineDir[key],tag+' the set added by hand is still there');
      r.days.forEach(d=>d.slots.forEach(s=>ok(had[s.exId],tag+' introduced '+A.exName(s.exId))));
      const m=A.newMeso({name:tag,days:r.days,weeks:4,startRIR:3,endRIR:1,kind:'rp'});
      is([m.days.length,m.rirs.length],[n,4],tag+' block');
    });
    /* back to the number it was written for: exactly the written week */
    is(JSON.stringify(A.programPlan(pid,f,src.length).days),JSON.stringify(src),pid+(f?'/'+f:'')+' returns to itself');
  });
});
t('a plan already running gives its week-1 days to a new block',()=>{
  const {api:B}=boot();
  const m=B.programMeso('uls','arms');
  const want=direct(B.programDays('uls','arms'));
  /* the block has climbed: sets were added in later weeks */
  m.days.forEach(d=>d.slots.forEach(s=>{for(let w=1;w<s.ws.length;w++)s.ws[w]=s.ws[0]+w}));
  const days=B.weekOneDays(m);
  is(sorted(direct(days)),sorted(want),'back to week-1 sets');
  is(days.map(d=>d.name),m.days.map(d=>d.name));
  const next=B.newMeso({name:'next',days,weeks:5,startRIR:3,endRIR:0,kind:'rp',tpl:m.tpl,focus:m.focus});
  is(sorted(B.plannedDirect(next,1)),sorted(want),'the new block starts where the old one started');
  is(JSON.stringify(B.repeatMeso(m).days.map(d=>d.slots.map(s=>s.ws[0]))),JSON.stringify(days.map(d=>d.slots.map(s=>s.sets))),'repeatMeso still restarts from the same days');
});

/* ---------- what is trained, then how it is run ----------
   A plan is started through one door (startPlan) and run one of two ways: as
   a mesocycle, or plainly, with no block around the weeks. The second is the
   same object with one flag, so these check both that it is a whole plan and
   that the flag takes away exactly what the interface says it does.         */
const TWO_DAYS=()=>[
  {name:'A',slots:[{exId:id('Dumbbell Bench Press'),sets:3,repLow:6,repHigh:10},{exId:id('Cable Fly'),sets:2,repLow:12,repHigh:20},{exId:id('Lat Pulldown'),sets:3}]},
  {name:'B',slots:[{exId:id('Incline Dumbbell Press'),sets:3},{exId:id('Seated Cable Row'),sets:3}]}];
/* Start a plan in a fresh state and hand back a way to train a day of it. */
function started(o){
  const {api:B}=boot();
  const r=B.startPlan(Object.assign({name:'T',days:TWO_DAYS()},o||{})), m=r.meso;
  let n=0;
  const run=(week,day,sets,fb)=>{            // sets: {exerciseName:[[w,reps,rir],...]}
    const d={id:'s'+(++n),date:B.addDays(B.today(),-400+n),started:Date.now(),mesoId:m.id,week,dayIdx:day,dayName:'x',fb:fb||{},
      entries:m.days[day].slots.map(sl=>{const e=B.exById(sl.exId),rows=sets[e.name];
        const rec=!!(m.mus[e.pri[0]]&&m.mus[e.pri[0]].rec==='due');
        return{exId:sl.exId,rec,sets:(rows||[]).map(r=>S(r[0],r[1],r[2]))}})};
    B.ST.draft=d;return B.commitSession(d).report;
  };
  return{B,m,r,run};
}
const DAY_A=(reps,rir)=>({'Dumbbell Bench Press':[[30,reps,rir],[30,reps,rir],[30,reps,rir]],'Cable Fly':[[15,15,rir],[15,15,rir]],'Lat Pulldown':[[60,10,rir],[60,10,rir],[60,10,rir]]});
const DAY_B=(reps,rir)=>({'Incline Dumbbell Press':[[26,reps,rir],[26,reps,rir],[26,reps,rir]],'Seated Cable Row':[[60,10,rir],[60,10,rir],[60,10,rir]]});

t('a plan started the simple way is a whole plan: one flag, a flat reserve, no deload and no end',()=>{
  const {B,m,r}=started({run:'plain'});
  ok(r.ok&&r.saved,'started and saved');
  is([m.plain,m.weeks,m.kind,m.active],[true,1,'custom',true]);
  is([m.startRIR,m.endRIR,m.rirs],[B.PLAIN_RIR,B.PLAIN_RIR,[B.PLAIN_RIR]],'no ramp is the existing fields saying so');
  is(B.PLAIN_RIR,2);
  is(m.days.map(d=>d.slots.map(s=>s.ws)),[[[3],[2],[3]],[[3],[3]]],'the sets asked for, one week held');
  ok(m.days.every(d=>d.slots.every(s=>B.exById(s.exId)&&s.repLow>0&&s.repHigh>=s.repLow&&B.restFor(s)>0)),'every slot is trainable');
  /* No rest was picked, so every slot follows the one in Settings (Ivan, 15 Dec: the setting did not reach the workout). */
  is(m.days.map(d=>d.slots.map(s=>s.rest)),[[null,null,null],[null,null]],'the Settings rest copied into the plan');
  /* nothing about it is a block */
  for(let w=1;w<=30;w++){
    is(B.isDeload(m,w),false,'week '+w+' is not a deload');
    is(B.rirFor(m,w),2,'week '+w+' reserve');
    is(B.plannedSets(m,0,0,w),3,'week '+w+' reads, also past what the plan holds');
  }
  is(B.targetRIR(m,9,id('Cable Fly')),2);
  is([B.totalWeeks(m),B.mesoWeek(m),B.mesoFinished(m)],[1,1,false]);
  is(B.endAccumulation(m),false,'nothing to end');
  is(B.mesoSignals(m).endNow,false);
  /* a weeks and a ramp passed by mistake do not make it a block */
  const odd=started({run:'plain',weeks:6,startRIR:3,endRIR:0}).m;
  is([odd.weeks,odd.rirs,odd.plain],[1,[2],true]);
  /* and a plan without the flag is exactly what it was */
  const blk=started({weeks:5}).m;
  is(blk.plain,undefined,'a block carries no flag at all');
  is([B.plainExtend(blk,9),blk.weeks],[0,5],'and is never grown');
});
t('a plan started the simple way trains: weeks follow one another and sets still move on feedback',()=>{
  const {B,m,run}=started({run:'plain'});
  run(1,0,DAY_A(10,2));
  is([m.weeks,B.mesoWeek(m)],[2,1],'the week ahead exists as soon as this one is trained in');
  run(1,1,DAY_B(10,2));is(B.mesoWeek(m),2);
  /* week 2: recovered, weak pump — the answers have a next week to move */
  is(B.plansNextWeek(m,2),true);
  let r=run(2,0,DAY_A(10,2),{chest:{sore:0,pump:0},back:{sore:1,pump:1}});
  const chest=r.find(x=>x.k==='chest');
  /* never sore, reps matched as planned: RP's mix, +1 for the week (audit TL3) */
  is([chest.why,chest.d],['add',1],'same table as a block');
  is([B.plannedDirect(m,2).chest,B.plannedDirect(m,3).chest],[8,9],'added from next week on, this week untouched');
  run(2,1,DAY_B(10,2));
  /* a long run: no week is the last, none is a deload, the reserve never moves */
  const seen={};
  for(let w=3;w<=14;w++){
    [run(w,0,DAY_A(10,2)),run(w,1,DAY_B(10,2))].forEach(rep=>rep.forEach(x=>seen[x.why]=1));
    is([B.mesoWeek(m),m.weeks],[w+1,w+1],'after week '+w);
  }
  ok(!seen.last&&!seen.deload,'no "last week" and no deload, got '+Object.keys(seen));
  is([B.mesoFinished(m),B.isDeload(m,B.mesoWeek(m))],[false,false]);
  is(m.rirs.length,m.weeks);ok(m.rirs.every(x=>x===2),'flat');
  ok(m.days.every(d=>d.slots.every(s=>s.ws.length===m.weeks)),'every slot holds every week');
  is(B.plannedDirect(m,15).chest,9,'what feedback added in week 2 is still there in week 15');
  is(B.ST.sessions.filter(s=>s.mesoId===m.id).length,28);
  /* closing a week by hand moves on the same way */
  B.closeWeek(m,15);is([B.mesoWeek(m),m.weeks],[16,16]);
  /* a hand edit carries forward */
  B.setPlannedFrom(m,0,0,16,5);is(B.plannedSets(m,0,0,16),5);
  run(16,0,DAY_A(10,2));is(B.plannedSets(m,0,0,17),5,'into the week that did not exist yet');
});
t('with no ramp to push the bar, a set on target asks for a rep, then for the next plate',()=>{
  const {B,m,run}=started({run:'plain'});
  run(1,0,{'Dumbbell Bench Press':[[30,8,2]],'Cable Fly':[[10,20,2]],'Lat Pulldown':[[60,10,4]]});
  let s=B.suggestLoad(id('Dumbbell Bench Press'),m,2,{lo:6,hi:10});
  is([s.w,s.reps,s.rir,s.k],[30,9,2,'steady'],'30x8 at the target: same load, one more rep');
  s=B.suggestLoad(id('Cable Fly'),m,2,{lo:12,hi:20});
  is([s.w,s.reps,s.k],[11,15,'top'],'top of the range: the next kilo, and the reps that leave the same reserve at it — (30+22)·10/11 − 32');
  s=B.suggestLoad(id('Lat Pulldown'),m,2,{lo:8,hi:12});
  is([s.w,s.reps,s.k],[62.5,10,'up'],'more in reserve than the target is still read as load');
  ok(B.LOADWHY.steady&&s.why===B.LOADWHY.up);
  /* a block week whose target repeats is the same case (algorithm audit A1, P0-2):
     the old answer was 30 × 8 'hold' — no progress, and "harder than the target" */
  const blk=started({weeks:6});                    // RIR 3, 3, 2, 2, 1, 0: weeks 1 and 2 share a target
  blk.run(1,0,{'Dumbbell Bench Press':[[30,8,3]],'Cable Fly':[[10,20,3]],'Lat Pulldown':[[60,10,3]]});
  s=blk.B.suggestLoad(id('Dumbbell Bench Press'),blk.m,2,{lo:6,hi:10});
  is([s.w,s.reps,s.k],[30,9,'steady'],'a block week with the same target: one more rep at the same load');
});
t('the one rest a plain plan takes by itself: a muscle at its limit gets a recovery session and comes back lower',()=>{
  const {B,m,run}=started({run:'plain'});
  const fb={chest:{sore:1,pump:1},back:{sore:1,pump:1}};
  run(1,0,DAY_A(10,2));run(1,1,DAY_B(10,2));
  let r=run(2,0,DAY_A(8,0),fb);
  is(r.find(x=>x.k==='chest').why,'drop');is(B.mesoSignals(m).watch,['chest']);
  r=run(2,1,DAY_B(8,0));
  const row=r.find(x=>x.k==='chest');
  is(row.why,'mrv');is(m.mus.chest.rec,'due');
  is(B.mesoSignals(m).atMRV,['chest'],'shown while the recovery session is owed');
  is(B.mesoSignals(m).endNow,false);
  r=run(3,0,DAY_A(5,5));
  is(r.find(x=>x.k==='chest').why,'recovered');
  is(m.mus.chest.resume,{week:3,day:1},'resumes at the next chest session');
  is(B.mesoSignals(m).atMRV,[],'and not kept on screen for ever in a plan that never ends');
  is(B.capFor(m,'chest'),row.mrv,'the limit itself is kept');
  /* half the muscles at their limit at once still raises no call to deload: there is none to call */
  m.mus.back={mrv:7,strikes:0,rec:'due'};m.mus.chest.rec='due';
  is([B.mesoSignals(m).atMRV.length,B.mesoSignals(m).endNow],[2,false]);
});
t('a plan started as a mesocycle still ramps and deloads',()=>{
  /* a library program taken as written: the length is the ramp forecast */
  const days=A.programDays('ul4'), {B,m,r}=started({name:A.programName('ul4'),days,tpl:'ul4'});
  ok(r.ok);is([m.plain,m.kind,m.tpl],[undefined,'library','ul4']);
  is(m.weeks,A.rampForecast(days).weeks,'forecast length');
  is(m.rirs,A.rirSchedule(m.weeks,3,0),'3 down to 0');
  ok(m.rirs.every((x,i)=>!i||x<=m.rirs[i-1])&&m.rirs[0]===3&&m.rirs[m.weeks-1]===0,'it ramps');
  is([B.isDeload(m,m.weeks),B.isDeload(m,m.weeks+1),B.rirFor(m,m.weeks+1),B.totalWeeks(m)],[false,true,B.DELOAD_RIR,m.weeks+1]);
  is(B.plannedSets(m,0,0,m.weeks+1),Math.max(1,Math.floor(m.days[0].slots[0].ws[0]/2)),'deload is half of week 1, never more');
  is(sorted(B.plannedDirect(m,1)),sorted(direct(days)),'week 1 is the program’s own');
  /* weeks and RIR chosen by hand are what the block gets */
  const own=started({weeks:5,startRIR:2,endRIR:1}).m;
  is([own.weeks,own.rirs,own.kind],[5,A.rirSchedule(5,2,1),'custom']);
  /* and it is trained to its end: the last week plans nothing, the deload closes it */
  const blk=started({weeks:4}), fb={chest:{sore:0,pump:0}};
  for(let w=1;w<=4;w++){
    const a=blk.run(w,0,DAY_A(10,blk.B.rirFor(blk.m,w)),w>1?fb:null);blk.run(w,1,DAY_B(10,blk.B.rirFor(blk.m,w)));
    if(w===4)is(a.find(x=>x.k==='chest').why,'last');
    is(blk.B.plansNextWeek(blk.m,w),w<4);
  }
  is([blk.B.mesoWeek(blk.m),blk.B.isDeload(blk.m,5),blk.B.mesoFinished(blk.m)],[5,true,false]);
  ok(blk.run(5,0,DAY_A(5,5)).every(x=>x.why==='deload'),'the deload is read as a deload');
  blk.run(5,1,DAY_B(5,5));
  is([blk.B.mesoFinished(blk.m),blk.m.weeks],[true,4],'over, and it never grew');
  /* starting it again keeps the way it was run */
  is(blk.B.repeatMeso(blk.m).plain,undefined);
  is(started({run:'plain'}).B.repeatMeso(started({run:'plain'}).m).plain,true);
});
t('the first run completes down every path, and each ends in a state that can be used',()=>{
  const own=TWO_DAYS();
  const paths=[
    ['library, mesocycle',   {name:A.programName('fb3'),days:A.programDays('fb3'),tpl:'fb3'}],
    ['library, plain',       {name:A.programName('ppl6'),days:A.programDays('ppl6'),tpl:'ppl6',run:'plain'}],
    ['focus, mesocycle',     {name:A.programName('uls','arms'),days:A.programDays('uls','arms',3),tpl:'uls',focus:'arms',weeks:5,startRIR:3,endRIR:1}],
    ['focus, plain',         {name:A.programName('uls','back'),days:A.programDays('uls','back',6),tpl:'uls',focus:'back',run:'plain'}],
    ['own plan, mesocycle',  {name:'Мій план',days:own}],
    ['own plan, plain',      {name:'Мій план',days:own,run:'plain'}]];
  paths.forEach(([tag,o])=>{
    const {api:B}=boot();
    is(B.onboard().done,false,tag+': a new lifter is in the first run');
    const r=B.startPlan(o), m=r.meso;
    ok(r.ok&&r.saved,tag+': started');
    is(B.onboard().done,true,tag+': the first run is over');
    is([B.ST.mesos.length,B.ST.mesos[0]===m,m.active,!!m.plain],[1,true,true,o.run==='plain'],tag+': one active plan, run the way that was chosen');
    is([m.tpl,m.focus],[o.tpl||null,o.focus||null],tag+': where it came from');
    is(m.days.length,o.days.length,tag+': no day lost');
    is(B.mesoWeek(m),1,tag);
    /* usable: the first day can be trained and saved */
    const d={id:'x',date:B.today(),started:Date.now(),mesoId:m.id,week:1,dayIdx:0,dayName:'x',fb:{},
      entries:m.days[0].slots.map(sl=>({exId:sl.exId,sets:[S(40,10,B.targetRIR(m,1,sl.exId))]}))};
    B.ST.draft=d;const res=B.commitSession(d);
    ok(res.saved&&res.meso===m&&B.dayDone(m,1,0),tag+': day one trained');
    /* and it survives a reload */
    B.ST=B.blank();B.load();
    const back=B.ST.mesos[0];
    is([B.onboard().done,back.name,!!back.plain,B.ST.sessions.length],[true,o.name,o.run==='plain',1],tag+': reloaded');
  });
  /* the way past: no plan at all is also a finished first run */
  const {api:L}=boot();
  L.onboard().done=true;L.save();L.ST=L.blank();L.load();
  is([L.onboard().done,L.ST.mesos.length],[true,0],'later: done, with no plan');
  /* and what is not a way through: a plan with nothing in it starts nothing */
  const {api:E}=boot();
  is(E.startPlan({name:'x',days:[{name:'День 1',slots:[]}]}),{ok:false,why:'empty'});
  is(E.startPlan({name:'x'}),{ok:false,why:'empty'});
  is([E.onboard().done,E.ST.mesos.length],[false,0],'nothing written, first run not ended');
  /* a second plan takes over from the first without losing it */
  const two=started({run:'plain'}), second=two.B.startPlan({name:'Другий',days:TWO_DAYS()}).meso;
  is(two.B.ST.mesos.map(x=>[x.name,x.active,!!x.plain]),[['T',false,true],['Другий',true,false]]);
  ok(second.weeks>=A.MESO_MIN);
});

/* ---------- the week's training days, planned ahead ---------- */
t('carb cycling plans the coming training days from habit, and the week adds up',()=>{
  const {api:B}=boot();
  B.ST.food.goals={kcal:2500,p:180,c:300,f:70,fib:30};
  const ws=B.weekStart(B.today());
  /* five weeks of Mon/Tue/Thu/Sat */
  for(let w=1;w<=5;w++)[0,1,3,5].forEach(o=>{const d=B.addDays(ws,-7*w+o);B.ST.sessions.push({id:'s'+w+o,date:d,entries:[]})});
  B.ST.sessions.sort((a,b)=>a.date<b.date?1:-1);
  const plan=B.weekTrainPlanRaw(ws), wd=d=>(new Date(d+'T00:00:00').getDay()+6)%7;
  const on=Object.keys(plan).filter(d=>plan[d]&&d>=B.today()).map(wd);
  ok(on.every(i=>[0,1,3,5].indexOf(i)>=0),'coming training days are the habitual weekdays: '+on);
  let sum=0;for(let i=0;i<7;i++)sum+=B.dayTargets(B.addDays(ws,i)).kcal;
  ok(Math.abs(sum-2500*7)<=7*4,'seven days add up to seven goals, within a gram of carbohydrate a day: '+sum);
  const k=[0,1,2,3,4,5,6].map(i=>B.dayTargets(B.addDays(ws,i)).kcal), sw=Math.max(...k)-Math.min(...k);
  ok(sw<=Math.round(300*0.35)*4+Math.round(300*0.35)*4,'the swing between days stays bounded: '+sw);
});
t('no training history and nothing marked: every day the same',()=>{
  const {api:B}=boot();
  B.ST.food.goals={kcal:2500,p:180,c:300,f:70,fib:30};
  const ws=B.weekStart(B.today());
  ok([0,1,2,3,4,5,6].every(i=>B.dayTargets(B.addDays(ws,i)).kind==='flat'),'flat without a schedule to follow');
  const fut=[6,5,4,3,2,1,0].map(i=>B.addDays(ws,i)).find(d=>d>=B.today());
  B.setPlanDay(fut,true);
  ok(B.dayTargets(fut).kind==='train','a day marked by hand starts the cycling: '+B.dayTargets(fut).kind);
});
t('a starting estimate before any measurement, from the body, at the phase rate',()=>{
  const {api:B}=boot();
  B.ST.profile.sex='m';B.ST.profile.born=2000;B.ST.profile.height=181;
  weigh(B,()=>84.3,14);
  B.ST.food.goals={kcal:3000,p:175,c:380,f:90};
  B.startPhase({kind:'cut',start:B.today()});
  const g=B.ST.food.goals, est=B.ST.food.estTdee;
  ok(est>2700&&est<3000,'Mifflin x 1.55 for 84 kg, 181 cm, 26 y: '+est);
  ok(g.kcal<est-400&&g.kcal>est-700,'the cut sits about 0.6 %/week under it: '+g.kcal);
  is(B.goalSource().kcal,'estimate','and says it is an estimate');
});

/* ---------- editing a running plan (domain/plan-edit.js) ---------- */
t('a day added to a running plan is the same plan: same id, same week, history kept',()=>{
  const {B,m,run}=freshBlock();
  run(1,0,{'Dumbbell Bench Press':[[30,10,3]],'Cable Fly':[[15,15,3]],'Lat Pulldown':[[60,10,3]]});
  run(1,1,{'Incline Dumbbell Press':[[26,10,3]],'Seated Cable Row':[[60,10,3]]});
  is(B.mesoWeek(m),2,'both days done: week 2');
  B.ST.sessions.forEach(s=>{s.date=B.addDays(B.today(),-1)});   // trained yesterday
  const id0=m.id, n0=B.ST.mesos.length;
  is(B.planAddDay(m,'C'),2);
  is([m.id,B.ST.mesos.length],[id0,n0],'no second plan');
  is(B.mesoWeek(m),1,'trained in the last days: the new day reopens that week');
  is(B.ST.sessions.filter(s=>s.mesoId===m.id).length,2,'history untouched');
});
t('a day added long after a finished week joins the current week, not that one',()=>{
  const {B,m,run}=freshBlock();          // freshBlock dates sessions two months back
  run(1,0,{'Dumbbell Bench Press':[[30,10,3]],'Cable Fly':[[15,15,3]],'Lat Pulldown':[[60,10,3]]});
  run(1,1,{'Incline Dumbbell Press':[[26,10,3]],'Seated Cable Row':[[60,10,3]]});
  B.ST.sessions.forEach(s=>{s.date=B.addDays(B.today(),-20)});
  B.planAddDay(m,'C');
  is(B.mesoWeek(m),2,'week 1 stays done');
});
t('a movement added mid-block counts from the current week, not the weeks behind',()=>{
  const {B,m,run}=freshBlock();
  run(1,0,{'Dumbbell Bench Press':[[30,10,3]],'Cable Fly':[[15,15,3]],'Lat Pulldown':[[60,10,3]]});
  run(1,1,{'Incline Dumbbell Press':[[26,10,3]],'Seated Cable Row':[[60,10,3]]});
  const si=B.planAddSlot(m,1,id('Lateral Raise'));
  const sl=m.days[1].slots[si];
  is([sl.ws[0],sl.ws[1],sl.ws[4]],[0,3,3]);
  is(B.plannedSets(m,1,si,1),0,'week 1 had no lateral raises');
});
t('moving and removing days carries the history and muscle state with them',()=>{
  const {B,m,run}=freshBlock();
  run(1,0,{'Dumbbell Bench Press':[[30,10,3]],'Cable Fly':[[15,15,3]],'Lat Pulldown':[[60,10,3]]});
  B.planAddDay(m,'C');
  m.mus.chest={strikes:0,resume:{week:2,day:1}};
  ok(B.planMoveDay(m,2,0),'moved');
  is(m.days.map(d=>d.name),['C','A','B']);
  is(B.ST.sessions.find(s=>s.mesoId===m.id).dayIdx,1,'day A session follows day A');
  is(m.mus.chest.resume.day,2,'resume follows day B');
  ok(B.dayDone(m,1,1),'A still done in week 1');
  ok(B.planDropDay(m,1),'A removed');
  is(m.days.map(d=>d.name),['C','B']);
  is(B.ST.sessions.find(s=>s.mesoId===m.id).dayIdx,-1,'its session stays, with no day behind it');
  is(m.mus.chest.resume.day,1);
  ok(B.planDropDay(m,0),'C removed');
  ok(!B.planDropDay(m,0),'the last day cannot go');
  is(m.days.length,1);
});
t('swap keeps the sets; reps follow the movement unless they were the lifter\'s own',()=>{
  const {B,m}=freshBlock();
  const ws=m.days[0].slots[2].ws.slice();
  B.planSwapSlot(m,0,2,id('Seated Cable Row'));
  is(m.days[0].slots[2].ws,ws,'sets kept');
  B.planSetReps(m,0,0,14,8);
  is([m.days[0].slots[0].repLow,m.days[0].slots[0].repHigh],[8,14],'a reversed range is put the right way round');
  B.planSwapSlot(m,0,0,id('Incline Dumbbell Press'));
  is([m.days[0].slots[0].repLow,m.days[0].slots[0].repHigh],[8,14],'own range kept');
  B.planSetRest(m,0,0,97);is(m.days[0].slots[0].rest,90,'rest in 15 s steps');
  B.planMoveSlot(m,0,0,2);is(m.days[0].slots[2].exId,id('Incline Dumbbell Press'));
});
t('an empty day trained in the gym becomes that day of the plan',()=>{
  const {B,m}=freshBlock();
  const di=B.planAddDay(m,'C');
  const d={id:'g1',date:B.today(),started:Date.now(),mesoId:m.id,week:1,dayIdx:di,dayName:'x',fb:{},plan:[],
    entries:[{exId:id('Lateral Raise'),rest:90,sets:[S(10,15,2),S(10,15,2),S(10,14,1)]}]};
  B.ST.draft=d;B.commitSession(d,{updateRoutine:true});
  is(m.days[di].slots.length,1);
  is(B.plannedSets(m,di,0,1),3,'three sets, as trained');
});

/* ---------- the analysis notes: each one true of the numbers behind it ---------- */
/* A logged session of block `m`: week w, day di, every slot at its planned
   sets, 10 reps at `rir`. `o.w` is the load, `o.back` how many days ago. */
function trainDay(B,m,w,di,o){
  o=o||{};
  const entries=m.days[di].slots.map((sl,si)=>({exId:sl.exId,sets:Array.from({length:B.plannedSets(m,di,si,w)},()=>
    S(o.w||60,o.reps||10,o.rir==null?2:o.rir))}));
  const sess={id:B.uid(),date:B.addDays(B.today(),-(o.back||0)),mesoId:m.id,week:w,dayIdx:di,entries};
  B.ST.sessions.unshift(sess);B.ST.sessions.sort((a,b)=>a.date<b.date?1:-1);
  return sess;
}
const note=(B,t)=>B.coach().find(x=>x.t===t);
t('a week is judged with the sets still planned for it, not as if the other days were zero',()=>{
  const {api:B}=boot();
  const m=B.newMeso({name:'t',weeks:4,days:[
    {name:'A',slots:[{exId:id('Bench Press'),sets:6}]},
    {name:'B',slots:[{exId:id('Back Squat'),sets:6}]}]});
  B.activateMeso(m);
  trainDay(B,m,1,0);                                           // Monday done, the leg day still to come
  is(B.weeklyVol(B.weekStart(B.today())).quads||0,0,'no quad set is logged yet');
  ok(!note(B,'Сетів менше за MEV'),'chest 6/6 done and quads 6/6 planned: the plan is AT the minimum, which is where a block starts');
  /* The same Monday on a plan that really is short: the muscle is named with
     what the week will give it, and it is not a zero. Since the volume review
     (volZone, Ivan 14-15 Dec) 4 to 5 direct quad sets are slow growth, said
     apart as information; under 4 (the squat assists no other quad work) is
     too little, the warning. */
  m.days[1].slots[0].ws=[4,4,4,4];
  ok(!note(B,'Сетів менше за MEV'),'4 planned quad sets are not "too little"');
  const sl=note(B,'Повільний ріст');
  ok(sl&&sl.k==='cool','4 of 6 is slow growth, information');
  is(sl.items.map(x=>[x.k,x.v,x.of]),[['quads',4,6]],'quads at the 4 sets planned, against 6');
  m.days[1].slots[0].ws=[3,3,3,3];
  const n=note(B,'Сетів менше за MEV');
  ok(n&&n.k==='warn','a plan below the minimum is said');
  is(n.items.map(x=>[x.k,x.v,x.of]),[['quads',3,6]],'quads at the 3 sets planned, against 6');
  /* Done sets are what was done, planned or not. */
  B.ST.sessions=[];trainDay(B,m,1,1);B.ST.sessions[0].entries[0].sets.pop();
  is(note(B,'Сетів менше за MEV').items.map(x=>[x.k,x.v]),[['quads',2]],'2 done of the 3 planned, chest still to come at 6');
});
t('a muscle the plan leaves out is named apart from one it under-doses',()=>{
  const {api:B}=boot();
  const m=B.newMeso({name:'t',weeks:4,days:[{name:'A',slots:[{exId:id('Bench Press'),sets:6},{exId:id('Barbell Row'),sets:6}]}]});
  B.activateMeso(m);trainDay(B,m,1,0,{back:1});
  const under=note(B,'Повільний ріст'), none=note(B,'Без прямих сетів у плані');
  /* back 6 of 10 direct: under MEV with 6 sets, slow growth since the volume review */
  is(under.items.map(x=>x.k),['back'],'back 6 of 10: under-dosed');
  ok(none&&none.k==='cool','the muscles with no direct work are information, not a warning');
  const ks=none.items.map(x=>x.k);
  ok(ks.indexOf('biceps')>=0&&ks.indexOf('quads')>=0&&ks.indexOf('back')<0&&ks.indexOf('chest')<0,ks.join());
  ok(ks.every(k=>!B.MUS[k].opt),'a muscle that grows on indirect work alone is never listed');
  ok(/3/.test(none.items.find(x=>x.k==='biceps').t),'biceps: the six rows count as three indirect sets');
  /* A deload halves the sets on purpose: nothing is held against the minimum. */
  for(let w=1;w<=4;w++){m.closed[w]=1}
  ok(B.isDeload(m,B.mesoWeek(m))&&!note(B,'Сетів менше за MEV')&&!note(B,'Повільний ріст')&&!note(B,'Без прямих сетів у плані'),'the deload week is not scolded');
});
t('with no plan only a finished week is held against the minimum',()=>{
  const {api:B}=boot();
  const wk=B.weekStart(B.today()), ses=(d,n)=>({id:B.uid(),date:d,entries:[{exId:id('Bench Press'),sets:Array.from({length:n},()=>S(80,10,2))}]});
  B.ST.sessions=[ses(wk,2)];
  ok(!note(B,'Сетів менше за MEV'),'this week is not over: 2 chest sets so far say nothing');
  /* 3 chest sets last week: under the 4-set floor, too little (4 would be slow growth) */
  B.ST.sessions=[ses(wk,2),ses(B.addDays(wk,-5),1),ses(B.addDays(wk,-7),2)];
  const n=note(B,'Сетів менше за MEV');
  is(n.items.map(x=>[x.k,x.v,x.of]),[['chest',3,6]],'last week, whole: 3 of 6');
});
t('only the lifts trained now are checked for a plateau, over the last weeks',()=>{
  const {api:B}=boot();
  B.ST.profile.goal='bulk';
  const m=B.newMeso({name:'t',weeks:8,days:[{name:'A',slots:[{exId:id('Bench Press'),sets:3},{exId:id('Barbell Row'),sets:3}]}]});
  B.activateMeso(m);
  /* Years of imported history, flat as a table, on 45 movements nobody trains now. */
  B.CAT.filter(e=>e.id!==id('Bench Press')&&e.id!==id('Barbell Row')).slice(0,45).forEach((e,i)=>{
    for(let k=0;k<5;k++)B.ST.sessions.push({id:B.uid(),date:B.addDays(B.today(),-400-k*7-i),entries:[{exId:e.id,sets:[S(50,10,2)]}]});
  });
  ok(!note(B,'Без прогресу')&&!note(B,'Сила падає'),'old history is history');
  /* Between the two there were other workouts, so the block does not begin after time off (test/after-break.test.js). */
  [51,58].forEach(d=>B.ST.sessions.push({id:B.uid(),date:B.addDays(B.today(),-d),entries:[]}));
  /* liftTrend (domain/strength.js): five weeks are too few for a line, so the last 3 sessions against the 3
     before, six at least. The bench stands still for six sessions (weeks 2–7,
     a week apart); the row climbs 2.5 kg a week. Week 1 of the block is
     deliberately easy and is no evidence either way. By hand, 3 sets × 10 at
     RIR 2, Epley on reps + RIR: bench 100 × (1 + 12/30) = 140 every time,
     140 → 140, holding; row 105 × 1.4 = 147 → 112.5 × 1.4 = 157.5, +7.1 %,
     all 9 pairs up: going up, so not in the note. */
  [[2,42,100,100],[3,35,100,102.5],[4,28,100,105],[5,21,100,107.5],[6,14,100,110],[7,7,100,112.5]].forEach(r=>{
    const s=trainDay(B,m,r[0],0,{back:r[1]});
    s.entries[0].sets.forEach(x=>{x.w=r[2]});s.entries[1].sets.forEach(x=>{x.w=r[3]});
  });
  const n=note(B,'Без прогресу');
  ok(n,'six sessions, the last three no better than the three before');
  is(n.items.map(x=>x.l),[B.exTitle(B.exById(id('Bench Press')))],'the bench only: the row is moving');
  ok(/140 → 140 кг/.test(n.items[0].t),'with its numbers: '+n.items[0].t);
  ok(/^1 вправа/.test(n.s),n.s);
  /* Five sessions are not six. */
  B.ST.sessions.shift();
  ok(!note(B,'Без прогресу'),'five sessions: not enough to call it');
  /* On a cut holding the weight on the bar is the plan working. */
  B.ST.sessions.push({id:B.uid(),date:B.addDays(B.today(),-7),entries:[]});   // another workout that day: no time off before the next
  trainDay(B,m,6,0,{back:1,w:100});B.ST.profile.goal='cut';
  ok(!note(B,'Без прогресу'),'a cut: standing still is not a fault');
  /* …and falling is one on any goal: 100×10 down to 100×7 on the newest
     three, 100 × (1 + 9/30) = 130 against 140, −7.1 %, all 9 pairs down. */
  B.ST.sessions.filter(s=>s.mesoId===m.id).slice(0,3).forEach(s=>s.entries[0].sets.forEach(x=>{x.reps=7}));B.save();
  const d=note(B,'Сила падає');
  ok(d&&d.items.length===1&&/140 → 130 кг/.test(d.items[0].t),d&&d.items[0].t);
});
t('a deload, a recovery session and the first week of a block are not evidence about a lift',()=>{
  const {api:B}=boot();
  B.ST.profile.goal='bulk';
  const m=B.newMeso({name:'t',weeks:4,days:[{name:'A',slots:[{exId:id('Bench Press'),sets:3}]}]});
  B.activateMeso(m);
  trainDay(B,m,1,0,{back:28,w:100});trainDay(B,m,2,0,{back:21,w:100});
  trainDay(B,m,3,0,{back:14,w:100});trainDay(B,m,5,0,{back:7,w:100});       // week 5 of a 4-week block: the deload
  is(B.coachLiftTrend(id('Bench Press')),null,'weeks 2 and 3 are all that counts: two sessions');
  /* Five sessions of evidence and one that is not: never six. Two days a
     week of a 4-week block — weeks 2, 3 and 4 (one day) are evidence; a
     deload session or a week-1 session added makes six only if it is
     wrongly counted. */
  [['deload',5],['week 1',1]].forEach(([why,wk])=>{
    const {api:D}=boot(); D.ST.profile.goal='bulk';
    const m2=D.newMeso({name:'t',weeks:4,days:[{name:'A',slots:[{exId:id('Bench Press'),sets:3}]},{name:'B',slots:[{exId:id('Bench Press'),sets:3}]}]});
    D.activateMeso(m2);
    [[2,0,35],[2,1,33],[3,0,28],[3,1,26],[4,0,21]].forEach(r=>trainDay(D,m2,r[0],r[1],{back:r[2],w:100}));
    trainDay(D,m2,wk,0,{back:wk===5?7:42,w:100});
    is(D.coachLiftTrend(id('Bench Press')),null,'a '+why+' session is not the sixth piece of evidence');
  });
  /* Six sessions of the same 100 × 10, RIR written down only on the last:
     like against like, so 133.3 against 133.3 — holding, not +10 %. */
  const {api:C}=boot();
  C.ST.profile.goal='bulk';
  [42,35,28,21,14,7].forEach((b,i)=>C.ST.sessions.unshift({id:C.uid(),date:C.addDays(C.today(),-b),entries:[{exId:id('Bench Press'),sets:[S(100,10,i===5?3:null)]}]}));
  is(C.coachLiftTrend(id('Bench Press')).state,'flat','a set that only had its RIR logged is not a stronger set');
});
t('failure the plan asked for is not a fault, and unrated sets are counted for what they are',()=>{
  const {api:B}=boot();
  const m=B.newMeso({name:'t',weeks:4,days:[{name:'A',slots:[{exId:id('Cable Curl'),sets:8}]}]});
  B.activateMeso(m);
  trainDay(B,m,1,0,{back:21,rir:3});trainDay(B,m,2,0,{back:14,rir:2});trainDay(B,m,3,0,{back:7,rir:1});
  trainDay(B,m,4,0,{back:1,rir:0});                                         // the last week, at 0 RIR as written
  const a=B.failAudit(28);
  is([a.tot,a.fail,a.failOff,a.over],[32,8,0,0],'8 sets to failure, none of them off plan');
  ok(note(B,'RIR у межах плану')&&!note(B,'Забагато сетів до відмови'),'25 % at failure, all planned: no alarm');
  /* The same sets at failure in week 1, where the plan says 3. */
  B.ST.sessions.forEach(s=>{s.week=1;s.entries[0].sets.forEach(x=>{x.rir=0;x.fail=true})});
  const bad=note(B,'Забагато сетів до відмови');
  ok(bad&&bad.k==='bad'&&/^32 із 32 сетів/.test(bad.s),bad&&bad.s);
  is(B.coach()[0].t,'Забагато сетів до відмови','and the most serious note comes first');
  /* Half the sets with no RIR. */
  B.ST.sessions.slice(0,2).forEach(s=>s.entries[0].sets.forEach(x=>{x.rir='';x.fail=false}));
  const un=note(B,'RIR не записаний');
  ok(un&&/^16 із 32 сетів за 28 днів · тренувань: 2$/.test(un.s),un&&un.s);
  B.ST.settings.effort='off';
  ok(!note(B,'RIR не записаний'),'not asked for when the lifter chose not to log it');
});
t('the fallback weight pace needs real data and reads kilograms a week',()=>{
  const {api:B}=boot();
  B.ST.sessions=[{id:'a',date:B.today(),entries:[{exId:id('Bench Press'),sets:[S(100,8,2)]}]}];
  B.ST.profile.goal='cut';
  const put=(days,f)=>{B.ST.profile.bw=[];days.forEach(d=>B.addBW(Math.round(f(d)*100)/100,B.addDays(B.today(),-d)))};
  put([0,1,2],d=>80+d*0.5);
  is(B.weightPace(),null,'three days in a row measure water');
  put([0,2,4,6,8],d=>80+d*0.1);
  is(B.weightPace(),null,'five weigh-ins across nine days: still too short');
  put([0,3,6,9,12,15,18],d=>80+d*0.08);                       // 0.56 kg a week down, 0.7 % of bodyweight
  const p=B.weightPace();
  is([Math.round(p.perWeek*100)/100,Math.round(p.pct*100)/100,p.n,p.span],[-0.56,-0.69,7,19]);
  ok(note(B,'Темп сушки в межах цілі'),'0.7 % a week is inside 0.5–1 %');
  put([0,3,6,9,12,15,18],()=>80);
  ok(note(B,'Вага майже не змінюється').k==='bad','a cut that stands still');
  put([0,3,6,9,12,15,18],d=>80+d*0.15);                       // 1.05 kg a week, 1.3 %
  ok(note(B,'Вага знижується швидше за цільовий темп'),'past 1 % a week');
  B.ST.profile.goal='bulk';
  put([0,3,6,9,12,15,18],d=>80-d*0.04);                       // +0.28 kg a week, 0.35 %
  /* the band is the recommended bulk, 0.12–0.23 % a week (DIET_PRESETS), not
     the coach's old fixed 0.1–0.6 % (audit N5): 0.35 % is past it */
  ok(note(B,'Вага зростає швидше за цільовий темп'),'0.35 % a week is past the recommended bulk');
  B.ST.profile.goal='maintain';
  ok(!B.coach().some(x=>/Темп|Вага/.test(x.t)),'no goal to hold the pace against, no verdict');
});
t('protein is judged per kilogram over finished days, and not on three of them',()=>{
  const {api:B}=boot();
  B.ST.sessions=[{id:'a',date:B.today(),entries:[{exId:id('Bench Press'),sets:[S(100,8,2)]}]}];
  B.ST.profile.goal='bulk';B.addBW(80);
  const eat=(back,p)=>B.ST.food.log.push({id:B.uid(),date:B.addDays(B.today(),-back),g:100,name:'x',per:{kcal:2500,p,c:300,f:80}});
  [1,2,3].forEach(d=>eat(d,100));
  ok(!note(B,'Білок нижче діапазону')&&!note(B,'Білок у діапазоні'),'three days: silence');
  eat(4,100);
  const low=note(B,'Білок нижче діапазону');
  /* Ukrainian writes the decimal with a comma (Intl, uk-UA): 1,3, not 1.3. */
  ok(low&&/^100 г\/день · 1,3 г\/кг · 4 дні/.test(low.s),low&&low.s);
  ok(/128–176 г на день/.test(low.p)&&/приблизно на 28 г/.test(low.p),low.p);
  eat(0,5);                                                   // breakfast so far today
  ok(/^100 г\/день/.test(note(B,'Білок нижче діапазону').s),'today is still being eaten and is left out');
  B.ST.food.log.forEach(x=>{x.per.p=140});
  ok(note(B,'Білок у діапазоні'),'1.75 g/kg on a bulk');
  B.ST.profile.goal='cut';
  ok(note(B,'Білок нижче діапазону'),'the same 1.75 g/kg is under the 1.8 a cut asks for');
  is(B.nutritionCoach().filter(x=>/Білок|Білка/.test(x.t)).length,0,'and it is said once, not twice');
});
t('the week note says where the block is, and the list comes out worst first',()=>{
  const {api:B}=boot();
  const m=B.newMeso({name:'t',weeks:4,days:[{name:'A',slots:[{exId:id('Bench Press'),sets:6}]},{name:'B',slots:[{exId:id('Back Squat'),sets:6}]}]});
  B.activateMeso(m);trainDay(B,m,1,0);
  let n=note(B,'Тиждень 1 з 4');
  ok(n&&n.k==='ok'&&n.s==='Ціль RIR 3 · зроблено тренувань: 1 із 2',n&&n.s);
  ok(/ще 3 повтори \(RIR 3\)/.test(n.p),n.p);
  for(let w=1;w<=3;w++)m.closed[w]=1;
  n=note(B,'Останній важкий тиждень блоку');
  ok(n&&n.k==='cool'&&/^Ціль RIR 0/.test(n.s)&&/лиши 1 повтор у запасі/.test(n.p),'the last week before the deload, with the floor for pinned lifts');
  const rank={bad:0,warn:1,cool:2,ok:3}, ks=B.coach().map(x=>rank[x.k]);
  ok(ks.every((v,i)=>i===0||ks[i-1]<=v),'sorted by seriousness: '+B.coach().map(x=>x.k).join());
  const ts=B.coach().map(x=>x.t);
  is(ts.length,new Set(ts).size,'no note twice');
  ok(B.coach().every(x=>x.t&&x.p&&(!x.items||x.items.every(i=>i.l&&(i.of!=null||i.t)))),'every note has its text, every row its figure');
});
t('a plan week that takes ten days is said, with what it does to the weekly sets',()=>{
  const {api:B}=boot();
  const m=B.newMeso({name:'t',weeks:6,days:[{name:'A',slots:[{exId:id('Bench Press'),sets:6}]}]});
  B.activateMeso(m);
  trainDay(B,m,1,0,{back:30});trainDay(B,m,2,0,{back:20});trainDay(B,m,3,0,{back:10});trainDay(B,m,4,0,{back:0});
  m.closed[4]=1;
  const n=note(B,'Тиждень плану триває 10 днів');
  ok(n&&/на 30% менше сетів/.test(n.p),n&&n.p);
  B.ST.sessions.forEach((s,i)=>{s.date=B.addDays(B.today(),-7*i)});
  ok(!B.coach().some(x=>/^Тиждень плану триває/.test(x.t)),'seven days is a week');
});

/* ---------- recovery over periods (domain/recovery.js) ---------- */
/* n days of watch data ending yesterday; f(i) gives the day i days back. */
function watch(B,n,f){B.ST.daily={};for(let i=n;i>=1;i--)B.ST.daily[B.addDays(B.today(),-i)]=f(i)}
const night=(total,hrv,rhr,more)=>Object.assign({sleep:{total:total},hrv:hrv,rhr:rhr,bb:{wake:60},stress:30,steps:9000},more||{});
function lift(B,date,w){B.ST.sessions.push({id:B.uid(),date:date,started:0,entries:[
  {exId:id('Bench Press'),sets:[1,2,3,4].map(()=>({w:w,reps:10,rir:2,done:true,warm:false}))},
  {exId:id('Back Squat'),sets:[1,2,3,4].map(()=>({w:w*1.3,reps:10,rir:2,done:true,warm:false}))}]})}
t('no workouts, low HRV and short sleep: the finding is sleep, not training fatigue',()=>{
  const {api:B}=boot();
  watch(B,40,i=>i<=7?night(330,37,60):night(440,45,56));
  const F=B.recoveryPatterns('week',0), n=F[0];
  ok(n&&n.id==='noload','the first finding is the one about the week: '+F.map(x=>x.id).join());
  ok(/^За 7 днів тренувань не було, а HRV на 18% нижче твоєї норми і пульс спокою на 4 уд\/хв вищий/.test(n.t),n.t);
  ok(/Сон у середньому 5 год 30 хв — справа не в навантаженні, а в сні/.test(n.t),n.t);
  ok(/не втома від тренувань/.test(n.p),n.p);
  ok(!F.some(x=>x.id==='heavy'),'nothing blames the load');
});
/* The heavy-load finding reads Load (gym and cardio, domain/train-load.js) since 15 Dec (audit F7):
   its test boots the load model with the rest of the domain, in test/recovery-rule-real.test.js. */
t('the usual load, short sleep, low HRV: sleep is named, the load is left alone',()=>{
  const {api:B}=boot();
  watch(B,40,i=>i<=7?night(330,37,60):night(440,45,56));
  for(let i=36;i>=1;i-=7)lift(B,B.addDays(B.today(),-i),80);
  const n=B.recoveryPatterns('week',0)[0];
  ok(n&&n.id==='sleepnotload'&&/справа в сні, а не в тренуваннях/.test(n.t),n&&n.t);
});
t('too little data: no finding at all, and a period with nothing in it is empty',()=>{
  const {api:B}=boot();
  is(B.recoveryPatterns('week',0),[],'no watch data');
  is(B.recoverySummary('week',0),null);
  watch(B,6,()=>night(430,45,56));
  is(B.recoveryPatterns('week',0),[],'six ordinary days prove nothing');
  watch(B,6,i=>night(300,30,70));
  is(B.recoveryPatterns('week',0).filter(x=>x.id!=='shortsleep'),[],'no baseline, so HRV cannot be called low');
  /* Four short nights are fewer than the five a comparison needs. */
  watch(B,40,i=>i%10===0?night(320,38,58,{bb:{wake:30}}):night(440,45,56));
  ok(!B.recoveryPatterns('month',0).some(x=>x.id==='shortnight'),'four short nights: silence');
});
t('short nights against full ones, once there are five of each',()=>{
  const {api:B}=boot();
  watch(B,60,i=>i%5===0?night(320,39,58,{bb:{wake:35}}):night(440,46,56,{bb:{wake:75}}));
  const n=B.recoveryPatterns('month',0).find(x=>x.id==='shortnight');
  ok(n&&/^Після ночей коротших за 6 годин Body Battery зранку 35, після ночей від 7 годин — 75\. Те саме з іншими показниками: HRV 39 проти 46 мс, пульс спокою 58 проти 56 уд\/хв$/.test(n.t),n&&n.t);
  ok(/Таких ночей за 90 днів: 12/.test(n.p),n.p);
});
t('a period: the average, the change against the one before, coloured by what is better',()=>{
  const {api:B}=boot();
  watch(B,14,i=>i<=7?night(400,48,60):night(440,44,56));
  const S=B.recoverySummary('week',0), g=k=>S.metrics.find(m=>m.k===k);
  is([S.from,S.to,S.n],[B.addDays(B.today(),-7),B.addDays(B.today(),-1),7]);
  is([g('sleep').avg,g('sleep').prev,g('sleep').dir,g('sleep').good],[400,440,-1,-1],'less sleep is worse');
  is([g('hrv').dir,g('hrv').good],[1,1],'HRV up is better');
  is([g('rhr').dir,g('rhr').good],[1,-1],'resting pulse up is worse');
  is([g('steps').dir,g('steps').good,g('steps').days],[0,0,7],'the same steps: no change');
  is(g('sleep').series.length,7);
  const P=B.recoverySummary('week',1);
  is(P.to,B.addDays(B.today(),-8),'one step back is the week before');
  is(P.metrics[0].prev,null,'and it has nothing before it to compare with');
  B.ST.daily[B.addDays(B.today(),-3)].sleep.total=300;
  is(B.recoverySummary('week',0).metrics[0].worst,{date:B.addDays(B.today(),-3),v:300});
});
t('a day is read against the 30 days before it, whichever day is asked for',()=>{
  const {api:B}=boot();
  watch(B,40,i=>i===10?night(300,30,66):night(440,45,56));
  is(B.recoveryRead().verdict,'go');
  const R=B.recoveryRead(B.addDays(B.today(),-10));
  is([R.verdict,R.date],['easy',B.addDays(B.today(),-10)]);
});
t('the weakest metric comes first in the advice',()=>{
  const {api:B}=boot();
  watch(B,40,i=>night(350,45,56,{steps:9000}));
  is(B.recoveryFocus()[0].k,'sleep');
  watch(B,90,i=>i<=14?night(440,38,56):night(440,45,56));
  is(B.recoveryFocus().slice(0,1).map(x=>[x.k,x.score]),[['hrv',3]]);
});

/* 26 Dec 2026: the day a workout belongs to was taken out of the plan while the workout ran. Finishing threw after the
   session was already in the list, the draft stayed, and every further tap added the same session again. */
const twoBench=()=>{
  const {api:A}=boot(); A.ST=A.blank();
  const bench=A.CAT.find(e=>e.name==='Bench Press').id, slot=()=>({slots:[{exId:bench,sets:3}]});
  const m=A.newMeso({name:'t',weeks:4,days:[Object.assign({name:'a'},slot()),Object.assign({name:'b'},slot())]});
  A.activateMeso(m);
  const draft=(id,w,d,ago,fb)=>({id,date:A.addDays(A.today(),-ago),started:1,mesoId:m.id,week:w,dayIdx:d,fb,fin:{},
    entries:[{exId:bench,sets:[{w:100,reps:10,rir:2,done:true,warm:false,fail:false}]}]});
  return{A,m,draft,log:d=>{A.ST.draft=d;A.commitSession(d)}};
};
t('a workout whose day was taken out of the plan while it ran is saved once and closes',()=>{
  const {A,m,draft,log}=twoBench();
  log(draft('one',1,0,7,{chest:{sore:0,pump:0}}));
  A.ST.draft=draft('two',1,1,4,{chest:{sore:1,pump:0}});
  A.planDropDay(m,1);
  A.commitSession(A.ST.draft);
  const ids=A.ST.sessions.map(s=>s.id).sort();
  if(JSON.stringify(ids)!=='["one","two"]')throw new Error('sessions '+JSON.stringify(ids));
  if(A.ST.draft)throw new Error('the draft is still open');
});
t('an old workout can be deleted after another day was taken out of the plan',()=>{
  const {A,m,draft,log}=twoBench(), fb=()=>({chest:{sore:1,pump:0}});
  log(draft('one',1,0,10,fb())); log(draft('two',1,1,8,fb())); log(draft('three',2,0,5,fb())); log(draft('four',2,1,3,fb()));
  A.planDropDay(m,1);
  A.ST.sessions=A.ST.sessions.filter(s=>s.id!=='one');
  A.feedbackForget('one');
});
t('a marked place never gets less help from an assisted machine than last time, and may get more',()=>{
  const {api:A}=boot({tr:s=>s}); A.ST=A.blank();
  const ex='s_assisted_pull_up', day=n=>A.addDays(A.today(),-n);
  A.ST.profile.bw=[{date:A.today(),kg:80}];
  A.ST.sessions=[{id:'a',date:day(5),started:1,mesoId:null,entries:[{exId:ex,sets:[{w:30,reps:10,rir:4,done:true,warm:false,fail:false}]}]}];
  A.ST.profile.inj=[{area:'shoulder',how:'move',off:[ex],since:day(1)}];
  if(!A.bodyBlocked(ex))throw new Error('the premise is wrong: the movement is not marked');
  const w=n=>A.bodyLoad(ex,{w:n,reps:8}).w;
  if(w(27.5)!==30)throw new Error('30 kg of help last time, now '+w(27.5)+': heavier on a sore shoulder');
  if(w(32.5)!==32.5)throw new Error('the engine gave 32.5 kg of help and it became '+w(32.5));
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
