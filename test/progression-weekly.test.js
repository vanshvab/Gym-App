/* OVERHUMAN — the block's progression on the owner's real weeks (audit 2,
   training logic TL1–TL10, TL12, tracking TRK-5).

   Real data: the owner's full Hevy export (test/fixtures/real/hevy-ivan-full-anon.csv,
   dates moved back) through the real importer. The plan is his own six days,
   built from the week of 28 Oct – 4 Nov 2025 as he trained it (Upper Heavy
   28 Oct, Lower Heavy 30 Oct, Upper Light 1 Nov, Lower Light 3 Nov, Arms
   4 Nov, Weak Points 31 Oct), five weeks at RIR 3, 2, 2, 1, 0. Week 1 is that
   week; week 2 is what he logged the week after (11, 12, 15 and 13 Nov).
   Every expected number below is read off the CSV rows quoted next to it and
   worked out by hand, or taken from rpstrength.com's published rule.

     node test/progression-weekly.test.js                                     */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const STRINGS=fs.readdirSync(path.join(ROOT,'data','strings')).filter(f=>/\.js$/.test(f)).map(f=>'data/strings/'+f);
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js'].concat(STRINGS,[
 'domain/muscles.js','domain/catalog.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js',
 'domain/load.js','domain/stimulus.js','domain/meso.js','domain/week-flow.js','domain/session.js','domain/plates.js',
 'domain/validate.js','domain/records.js','domain/training.js','domain/session-volume.js','domain/programs.js','domain/rebuild.js',
 'domain/import-formats.js','domain/imports.js','data/ai-limit.js','data/import.js','data/import-ai.js','data/hevy.js']);
function boot(){
  const mem={}, NOW=new Date('2025-11-16T12:00:00').getTime(), RealDate=Date;
  class FDate extends RealDate{constructor(...a){if(a.length===0)super(NOW);else super(...a)} static now(){return NOW}}
  const ctx={console,Math,Date:FDate,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,isFinite,RegExp,Set,Map,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    Intl,navigator:{languages:['en-US']},sheet(){},$:()=>null,tr:s=>s,esc:s=>String(s),closeSheet(){},render(){},
    api:async()=>null,signedIn:()=>false,toast(){},setTimeout:()=>0,clearTimeout(){}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST}};',ctx);
  const A=ctx.__api;
  A.hevyImport(fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8'));
  ctx.trainingLimits=null;                         // no diet in this state: the diet's say is tested in diet-hold
  return A;
}
let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
const is=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+', want '+JSON.stringify(b))};
const ok=(c,m)=>{if(!c)throw new Error(m||'not true')};

const W1=[['2025-10-28',0],['2025-10-30',1],['2025-11-01',2],['2025-11-03',3],['2025-11-04',4],['2025-10-31',5]];
const W2=[['2025-11-11',0],['2025-11-12',1],['2025-11-15',2],['2025-11-13',5]];
const NAMES=['Upper Heavy','Lower Heavy','Upper Light','Lower Light','Arms','Weak Points'];
/* A fresh state, the plan, and a way to log a day of it with the lifter's
   answers (sore 1 = healed well before this session, pump 1 = some). */
function setup(){
  const A=boot(), ST=A.ST;
  ST.sessions=ST.sessions.filter(s=>s.date<='2025-11-15');
  const byDate=d=>ST.sessions.find(s=>s.date===d);
  const days=W1.map(([d],i)=>({name:NAMES[i],slots:byDate(d).entries
    .filter(e=>A.exCountsVolume(A.exById(e.exId))).map(e=>({exId:e.exId,sets:A.workSets(e).length}))}));
  const m=A.newMeso({name:'Ivan',days,weeks:5,startRIR:3,endRIR:0});
  ST.mesos.push(m);m.active=true;
  const log=(d,w,di,fb)=>{const s=byDate(d);s.mesoId=m.id;s.week=w;s.dayIdx=di;s.fb={};
    s.entries.forEach(e=>{const ex=A.exById(e.exId);ex&&ex.pri.forEach(k=>{s.fb[k]=fb||{sore:1,pump:1}})});
    return A.applyFeedback(m,s)};
  const id=n=>{const ex=A.CAT.find(e=>e.name===n);if(!ex)throw new Error('no '+n);return ex.id};
  const slot=(di,n)=>m.days[di].slots.findIndex(s=>s.exId===id(n));
  return{A,ST,m,log,byDate,id,slot};
}

/* ---- TL1: the target and its score read the same day ----
   Smith Machine Shrug in the CSV:
     31 Oct (Weak Points, week 1)  110x20 @1, 90x20 @3, 90x22 @2
     13 Nov (Weak Points, week 2)  110x18 @2, 110x18 @1, 80x20 @1
     15 Nov (Upper Light, week 2)  80x20 @0, 80x20 @0, 60x20
   The weak-points day's next target was built on 15 Nov's 80 kg, because it
   was the newest session; its score then compared with 110 kg and read a
   miss. The same day's newest is 13 Nov, 110 kg.
   Week 3 is at RIR 2. Weak Points: top 110x18 @2 was at RIR 2 already, so
   110 x (30+18+2)/(30+18+2) = 110 kg. Upper Light: 80x20 @0, so
   80 x (30+20+0)/(30+20+2) = 76.9, the Smith bar's next load 77.5 kg. */
t('the weak-points shrug target comes from the weak-points day (110 kg), not the light day (80 kg)',()=>{
  const {A,m,log,id}=setup();
  W1.forEach(([d,i])=>log(d,1,i));W2.forEach(([d,i])=>log(d,2,i));
  const lp=A.lastPerf(id('Smith Machine Shrug'),null,{mesoId:m.id,dayIdx:5});
  is([lp.date,lp.top.w,lp.sameDay],['2025-11-13',110,true]);
  const g=A.suggestLoad(id('Smith Machine Shrug'),m,3,{lo:10,hi:20,dayIdx:5,date:'2025-11-18'});
  is(g.w,110,'weak-points target');
  const lt=A.suggestLoad(id('Smith Machine Shrug'),m,3,{lo:10,hi:20,dayIdx:2,date:'2025-11-18'});
  is(lt.w,77.5,'light-day target');
});

/* ---- TL2: like sets with like, same day ----
   Hammer Curl on the 13 Nov weak-points day had no weak-points session
   before it (31 Oct has none): there is nothing to compare with, so no score.
   It used to be compared with 4 Nov's arms day, 22.5 kg x 9, and read a miss. */
t('hammer curls on the weak-points day are not scored against the arms day',()=>{
  const {A,m,log,byDate,id}=setup();
  W1.forEach(([d,i])=>log(d,1,i));W2.forEach(([d,i])=>log(d,2,i));
  const s=byDate('2025-11-13'), en=s.entries.find(e=>e.exId===id('Hammer Curl'));
  is(A.perfBaseline(m,s,id('Hammer Curl')),null);
  is(A.perfOfEntry(m,s,en),null);
});
/* Smith Machine Shrug, weak-points day, week 2 against week 1, by kind:
     top   110x18 @2 (13 Nov, e1RM by reps+RIR 20)  vs 110x20 @1 (31 Oct, 21)
     back  110x18 @1, 80x20 @1                      vs 90x20 @3, 90x22 @2
   The top set is one rep-in-reserve short of last week's (20 vs 21) at the
   same load: a real shortfall, not a lighter set paired with a heavier one.
   The back-off sets are paired among themselves, in order. Four sets of the
   week before, three of this: three pairs, each scored once. */
t('the shrug score pairs top set with top set and back-off sets in order',()=>{
  const {A,m,log,byDate,id}=setup();
  W1.forEach(([d,i])=>log(d,1,i));W2.forEach(([d,i])=>log(d,2,i));
  const s=byDate('2025-11-13'), en=s.entries.find(e=>e.exId===id('Smith Machine Shrug'));
  const base=A.perfBaseline(m,s,id('Smith Machine Shrug'));
  is(base.sess.date,'2025-10-31');
  const k=A.setKinds(en,s.date);
  is([k.top.map(x=>x.w+'x'+x.reps),k.back.map(x=>x.w+'x'+x.reps)],[['110x18'],['110x18','80x20']]);
  is(A.perfOfEntry(m,s,en).scores.length,3);
});
/* A drop set is never a failure: 15 Sep's Face Pull is 45x12, then drops
   to 45x18 and 36x10. It is one set (RP counts a drop set with the set it
   continues), and the score never sees the drops. */
t('the face pull drop sets of 15 Sep count as one set and are never scored',()=>{
  const {A,ST,id}=setup();
  const sess=ST.sessions.find(x=>x.date==='2025-09-15');
  const en=sess.entries.find(e=>e.exId===id('Face Pull'));
  is(en.sets.filter(x=>!x.warm).map(x=>(x.drop?'D':'')+x.w+'x'+x.reps),['45x12','D45x18','D36x10']);
  is(A.setsCounted(en),1);
  const k=A.setKinds(en,sess.date);
  is(k.top.length+k.ramp.length+k.back.length,1,'only the first set is a scored set');
});

/* ---- TL3: one change per muscle per WEEK ----
   rpstrength.com, "Training Volume Landmarks for Muscle Growth": "2s or mix of
   1-2: Add 1 set next week". Ivan answered "healed well, some pump" every
   time. Triceps is trained on three days of week 1 (Upper Heavy, Upper Light,
   Arms) and used to take an add at each: 11 -> 13. Week 2 is the week's 11
   plus one = 12; chest 12 -> 13; back 17 -> 18. A muscle met for the first time
   only in week 1 has no earlier session to have been sore from. */
t('triceps trained on three days of the week gets one set more next week, not three',()=>{
  const {A,m,log}=setup();
  const p1=A.plannedDirect(m,1);
  W1.forEach(([d,i])=>log(d,1,i));
  const p2=A.plannedDirect(m,2);
  is([p1.triceps,p1.chest,p1.back],[11,12,17]);
  is([p2.triceps,p2.chest,p2.back],[12,13,18]);
  Object.keys(p2).forEach(k=>ok(p2[k]-p1[k]<=1,k+' rose by '+(p2[k]-p1[k])+' in one week'));
});
/* Week 2, chest: Upper Heavy (11 Nov) reads +1, Upper Light (15 Nov) reads its
   reps short at the reserve ("hard", no add). The week's change is the most
   careful of its answers, so the add the first session made is taken back:
   chest stays at week 2's 13 for week 3. */
t('a later session of the week that struggled takes back the week\'s add for chest',()=>{
  const {A,m,log}=setup();
  W1.forEach(([d,i])=>log(d,1,i));
  W2.forEach(([d,i])=>log(d,2,i));
  is(A.plannedDirect(m,3).chest,13);
});

/* ---- TL9: the add goes to a day that trains the muscle ----
   Neck is answered on 11 Nov's Upper Heavy day (he did neck work there),
   but only Weak Points has neck in the plan. The add used to be dropped
   ("no slot"); it now goes to the Weak Points neck slot: 3 -> 4. */
t('the neck add asked on the upper day lands on the weak-points neck slot',()=>{
  const {A,m,log,slot}=setup();
  W1.forEach(([d,i])=>log(d,1,i));
  const si=slot(5,'Neck Extension'), n2=A.plannedSets(m,5,si,2);
  log('2025-11-11',2,0);
  is(A.plannedSets(m,5,si,3),n2+1);
});

/* ---- TL4, TL5: loads the gym actually has ----
   Dumbbell Bench Press: 35 kg dumbbells. The rack goes 35, 37.5, 40 (2.5 kg
   steps from 10 kg); the old step from the log gave 36.5. */
t('the dumbbell bench press steps from 35 kg to 37.5 kg, not 36.5',()=>{
  const {A,id}=setup();
  const q=A.loadLadder(id('Dumbbell Bench Press'));
  is(A.stepUp(35,q),37.5);
  is(A.roundLoad(36.5,q)%2.5,0);
});
/* Romanian Deadlift, barbell: two of the smallest plates (1.25 kg) make the
   step 2.5 kg. 110 + 5 % = 115.5 is the cap, and 112.5 is the next load; the
   log's 10 kg plates used to make it 120 (+9 %). */
t('the romanian deadlift goes up by 2.5 kg, not by 10 kg',()=>{
  const {A,id}=setup();
  is(A.stepUp(110,A.loadLadder(id('Romanian Deadlift'))),112.5);
});
/* No float noise (TL5): the Cable Fly target in week 5 read 14.600000000000001
   kg, Math.round(146) x 0.1 in floating point. Rounded to the step's grams it
   is 14.6. And every load the plan suggests is a whole number of grams. */
t('the cable fly target reads 14.6 kg, not 14.600000000000001',()=>{
  const {A}=setup();
  is(A.roundLoad(14.6,0.1),14.6);
});
t('every load the plan suggests is a clean number',()=>{
  const {A,m,log}=setup();
  W1.forEach(([d,i])=>log(d,1,i));
  m.days.forEach((d,di)=>d.slots.forEach(sl=>{
    const g=A.suggestLoad(sl.exId,m,2,{lo:sl.repLow,hi:sl.repHigh,dayIdx:di,date:'2025-11-10'});
    if(g&&g.w)ok(Math.abs(g.w*1000-Math.round(g.w*1000))<1e-6,A.exById(sl.exId).name+' '+g.w);
  }));
});

/* ---- TL6: fewer reps follow the load ----
   Wrist Curl, 4 Nov: 16 kg x 40 @0. Past any rep range, so the load goes
   up: 16 x 1.05 = 16.8 is under the next dumbbell, 17.5, which is taken as one
   step. At 17.5 kg the reps are worked from Epley's 1RM, not left at 40:
     e1RM = 16 x (1 + 40/30) = 37.33;  reps + RIR at 17.5 = 30 x (37.33/17.5 - 1) = 34
   so at week 2's RIR 2, 34 - 2 = 32 reps. */
t('the wrist curl at 17.5 kg asks for 32 reps, not the 40 done at 16 kg',()=>{
  const {A,m,log,id}=setup();
  W1.forEach(([d,i])=>log(d,1,i));
  const g=A.suggestLoad(id('Wrist Curl'),m,2,{lo:12,hi:20,dayIdx:4,date:'2025-11-10'});
  is([g.w,g.reps],[17.5,32]);
});

/* ---- TL7: hamstrings, rpstrength.com hamstring guide ----
   "MV 0-2, MEV 2-4, MAV 2-8, MRV 8-14": upper ends for MV/MEV/MAV, the
   middle of the MRV range, the file's rule. */
t('hamstrings landmarks are RP\'s 2 / 4 / 8 / 11',()=>{
  const {A}=setup();
  const h=A.MUS.hams;is([h.mv,h.mev,h.mav,h.mrv],[2,4,8,11]);
});

/* ---- TL8: fitting the six days into three keeps every muscle's direct sets ----
   Rear delts are Face Pull 4 + Single Arm Cable Rear Delt Fly 5 = 9 direct
   sets. Trimmed for time they fell to 2; RP's MV for rear delts is 0-4
   ("Rear Delt Training Tips for Hypertrophy"), so the floor is 4. Triceps
   keep RP's MEV of 6 over the whole week (direct + half of each pressing set). */
t('three days keep rear delts at 4 direct sets, not 2',()=>{
  const {A,byDate}=setup();
  const days=W1.map(([d],i)=>({name:NAMES[i],slots:byDate(d).entries
    .filter(e=>A.exCountsVolume(A.exById(e.exId))).map(e=>({exId:e.exId,sets:A.workSets(e).length}))}));
  const r=A.rebuildDays(days,3), dir={}, frac={};
  r.days.forEach(d=>d.slots.forEach(s=>{const ex=A.exById(s.exId);
    ex.pri.forEach(k=>{dir[k]=(dir[k]||0)+s.sets;frac[k]=(frac[k]||0)+s.sets});
    (ex.sec||[]).forEach(k=>{if(ex.pri.indexOf(k)<0)frac[k]=(frac[k]||0)+s.sets/2})}));
  ok(dir.rdelt>=4,'rear delts '+dir.rdelt);
  ok(frac.triceps>=6,'triceps whole week '+frac.triceps);
});

/* ---- TL12: the neck does not vote to end the block ----
   Ivan's plan trains 18 muscles, 5 with no RP landmark (neck, neck flexors,
   adductors, abductors, erectors). With chest and back at MRV, 2 of the 13 RP
   muscles have hit it; the neck and both hip muscles at MRV too make 5 of
   18 — still not half either way. Six RP muscles is not half of 13 (6 x 2 = 12
   < 13); seven is. The prov muscles are never counted. */
t('the neck and hip muscles at MRV do not end the block early',()=>{
  const {A,m}=setup();
  const at=ks=>{m.mus={};ks.forEach(k=>{m.mus[k]={mrv:10,strikes:0}});return A.mesoSignals(m).endNow};
  const rp=['chest','back','sdelt','triceps','hams','quads','calves'];
  const prov=['neck','neckflex','adduct','abduct','erectors'];
  is(at(rp.slice(0,6).concat(prov)),false);       // 11 of 18 at MRV, but only 6 of 13 RP muscles
  is(at(rp),true);
});

/* ---- TRK-5: deleting a workout takes back what it did ---- */
t('deleting the arms workout takes back the sets it added to the plan',()=>{
  const {A,ST,m,log,byDate}=setup();
  W1.slice(0,4).forEach(([d,i])=>log(d,1,i));
  const before=JSON.stringify(m.days.map(d=>d.slots.map(s=>s.ws)));
  const mus=JSON.stringify(m.mus);
  log('2025-11-04',1,4);
  ok(JSON.stringify(m.days.map(d=>d.slots.map(s=>s.ws)))!==before,'the arms day changed nothing to take back');
  const id=byDate('2025-11-04').id;
  ST.sessions=ST.sessions.filter(s=>s.id!==id);
  is(A.feedbackForget(id),true);
  is(JSON.stringify(m.days.map(d=>d.slots.map(s=>s.ws))),before);
  is(JSON.stringify(m.mus),mus);
});
/* Deleting an earlier workout: what is left is exactly the plan the remaining
   workouts make on their own, read in the same order. */
t('deleting the upper-light workout leaves the plan the other days make without it',()=>{
  const X=setup();
  W1.forEach(([d,i])=>X.log(d,1,i));
  const sid=X.byDate('2025-11-01').id;
  X.ST.sessions=X.ST.sessions.filter(s=>s.id!==sid);
  is(X.A.feedbackForget(sid),true);
  const Y=setup();
  Y.ST.sessions=Y.ST.sessions.filter(s=>s.date!=='2025-11-01');
  W1.filter(([d])=>d!=='2025-11-01').forEach(([d,i])=>Y.log(d,1,i));
  is(X.m.days.map(d=>d.slots.map(s=>s.ws)),Y.m.days.map(d=>d.slots.map(s=>s.ws)));
  is(JSON.stringify(X.A.plannedDirect(X.m,2)),JSON.stringify(Y.A.plannedDirect(Y.m,2)));
});
/* A miss that was a second strike only because of the deleted workout: after
   the delete it is a first strike again, and no MRV is left behind. */
t('deleting a missed workout takes back the strike it counted',()=>{
  const {A,ST,m,log,byDate}=setup();
  W1.forEach(([d,i])=>log(d,1,i));
  const s=byDate('2025-11-12');
  log('2025-11-12',2,1);
  const st=m.mus.adduct;
  ok(st&&st.strikes===1,'adductors were not scored a miss on 12 Nov: '+JSON.stringify(st));
  ST.sessions=ST.sessions.filter(x=>x.id!==s.id);
  A.feedbackForget(s.id);
  is(m.mus.adduct.strikes||0,0);
});

/* ---- the week ended early ----
   Ivan logs Upper Heavy, Lower Heavy and Upper Light and ends the week. Arms,
   Lower Light and Weak Points are skipped: a muscle trained only there (rear
   delts, abs, forearms, neck) gets no more sets next week than it had. */
t('ending the week with three days skipped adds no sets for the muscles of those days',()=>{
  const {A,m,log}=setup();
  W1.slice(0,3).forEach(([d,i])=>log(d,1,i));
  const p1=A.plannedDirect(m,1);
  is(A.endWeek(m,1),true);
  const p2=A.plannedDirect(m,2);
  ['rdelt','abs','forearm','neck','neckflex','traps','fdelt'].forEach(k=>is(p2[k],p1[k],k));
});

console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
