/* OVERHUMAN — the weights the plan suggests, after the read-only audit of 21 Dec
   (training engine: domain/meso.js suggestLoad, slotStartW, perfOfEntry;
   domain/deload-signal.js; the swaps in plan-edit.js, session.js, swap.js).

   What the lifter saw, one test each:
     1. A Hevy routine set up in pounds (135 lb = 61.235 kg) started the bench
        at 61.235 kg, and from then on every suggestion was to the gram (68.18):
        the log learnt a plate step of 0.02 kg. A history imported in pounds
        (hevy.js keeps 145 lb as 65.77) taught a step of 0.01 kg the same way.
     2. Swapping the bench for a fly kept the bench's 100 kg starting weight.
     3. A plank that got shorter (60 s, then 30 s) scored "easy" — and an easy
        muscle is given more sets.
     4. A bad week at 40 kg suggested 35 kg, more than the ten per cent a week
        the engine allows down.
     5. a) Training the deload's Day 4 first gave it the second half's half
        load; b) a recovery session opened at the full starting weight.

   Real data: the owner's Hevy export (test/fixtures/real/hevy-ivan-full-anon.csv)
   through the real importer, read as pounds by Hevy's own column name; the real
   catalogue. Expected values are worked out by hand in each test; 1 lb is
   0.45359237 kg by definition.

     node test/plan-load-audit.test.js                                      */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js',
  'domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
  'domain/activities.js','domain/stations.js','domain/gyms.js','domain/avoid.js','domain/programs.js','domain/rebuild.js','domain/coach.js','domain/swap.js','domain/recovery.js',
  'domain/week-flow.js','domain/soreness.js','domain/thresholds.js','domain/train-load.js',
  'domain/deload.js','domain/deload-signal.js','domain/learn.js','domain/learn-obs.js','domain/muscle-rest.js','domain/day-ready.js',
  'domain/import-formats.js','domain/imports.js','data/strings/ai.js','data/ai-limit.js','data/import.js','data/import-ai.js','data/hevy.js','data/strings/food.js'];
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,RegExp,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    Intl,navigator:{languages:['en-US']},sheet(){},$:()=>null,tr:s=>s,esc:s=>String(s),closeSheet(){},render(){},
    api:async()=>null,signedIn:()=>false,toast(){}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v}};',ctx);
  return ctx.__api;
}
let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
const is=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+', want '+JSON.stringify(b))};
const ok=(c,m)=>{if(!c)throw new Error(m||'not true')};
const CSV=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8');
/* on the 0.25 kg grid, in hundredths so float noise cannot pass for a plate */
const onGrid=(w,step)=>Math.abs(Math.round(w*100)%Math.round(step*100))===0&&Math.abs(w*100-Math.round(w*100))<1e-6;
const ex=(A,name)=>{const e=A.CAT.find(x=>x.name===name);ok(e,'ASSUMPTION BROKEN: no '+name+' in the catalogue');return e};
const sess=(id,date,mesoId,week,dayIdx,exId,sets)=>({id,date,mesoId,week,dayIdx,entries:[{exId,sets:sets.map(s=>Object.assign({done:true},s))}]});

/* ---------- 1. pounds ---------- */
t('a Hevy start of 135 lb is stored as 60 kg, not 61.235', ()=>{
  const A=boot(); A.ST=A.blank(); const b=ex(A,'Bench Press');
  /* 135 lb = 61.235 kg; on the 2.5 kg step: 61.235 / 2.5 = 24.49 -> 24 -> 60 */
  const m=A.newMeso({name:'h',weeks:5,days:[{name:'A',slots:[{exId:b.id,sets:3,repLow:8,repHigh:12,startW:61.235}]}]});
  is(m.days[0].slots[0].startW,60,'stored');
  A.ST.mesos.push(m);
  is(A.slotStartW(m.days[0].slots[0]),60,'offered');
});
t('a plan stored with 61.235 before the rule still opens at 60 kg', ()=>{
  const A=boot(); A.ST=A.blank(); const b=ex(A,'Bench Press');
  const m=A.newMeso({name:'h',weeks:5,days:[{name:'A',slots:[{exId:b.id,sets:3,repLow:8,repHigh:12}]}]});
  m.days[0].slots[0].startW=61.235; A.ST.mesos.push(m);
  is(A.slotStartW(m.days[0].slots[0]),60);
});
t('after a Hevy start in pounds every suggestion is a weight on the plates, never 68.18', ()=>{
  const A=boot(); A.ST=A.blank(); const b=ex(A,'Bench Press');
  const m=A.newMeso({name:'h',weeks:5,days:[{name:'A',slots:[{exId:b.id,sets:3,repLow:8,repHigh:12,startW:61.235}]}]});
  A.ST.mesos.push(m);
  let w=A.slotStartW(m.days[0].slots[0]); const seen=[w];
  for(let wk=1;wk<=4;wk++){
    A.ST.sessions.unshift(sess('s'+wk,'2026-11-0'+wk,m.id,wk,0,b.id,[1,2,3].map(()=>({w,reps:10,rir:A.rirFor(m,wk)}))));
    const g=A.suggestLoad(b.id,m,wk+1,{lo:8,hi:12,date:'2026-11-1'+wk});
    ok(g&&g.w>0,'a suggestion for week '+(wk+1)); w=g.w; seen.push(w);
  }
  /* the lifter's own step: 60, and from there 2.5 kg at a time */
  seen.forEach(x=>ok(onGrid(x,2.5),'off the 2.5 kg plates: '+JSON.stringify(seen)));
});
t('a Hevy history in pounds (135, 140, 145 lb) suggests 65 kg, not 65.77 to the gram', ()=>{
  const A=boot(); A.ST=A.blank(); const b=ex(A,'Bench Press');
  /* hevy.js keeps lb x 0.45359237 to 0.01 kg: 61.23, 63.50, 65.77 */
  [[1,61.23],[2,63.5],[3,65.77]].forEach(([i,w])=>A.ST.sessions.unshift(sess('p'+i,'2026-11-0'+i,null,null,null,b.id,[{w,reps:10,rir:2}])));
  /* Only 63.50 is on the 0.25 kg grid: one load, no step learnt -> 2.5 kg.
     No plan: target RIR 2 (PLAIN_RIR). Last 65.77 x 10 at RIR 2, exactly on
     target: 65.77 x (30+12)/(30+10+2) = 65.77 -> nearest 2.5 = 65. */
  const g=A.suggestLoad(b.id,null,0,{lo:8,hi:12,date:'2026-11-10'});
  is(g.w,65);
});
t('the owner\'s whole Hevy export read as pounds is suggested on the plates', ()=>{
  const A=boot(); A.ST=A.blank();
  const lines=CSV.split('\n'); ok(/(^|,)weight_kg(,|$)/.test(lines[0]),'ASSUMPTION BROKEN: no weight_kg column');
  lines[0]=lines[0].replace('weight_kg','weight_lbs');
  A.hevyImport(lines.join('\n'));
  let n=0;
  A.CAT.forEach(e=>{
    const p=A.lastPerf(e.id); if(!p||!p.top||!(p.top.w>=20)||e.eq!=='barbell')return;
    const g=A.suggestLoad(e.id,null,0,{lo:6,hi:12}); if(!g||!(g.w>0))return;
    /* the weight lifted last time stands as it was: it was lifted */
    n++; ok(g.w===p.top.w||onGrid(g.w,0.25),e.name+': '+g.w+' kg ('+g.k+') cannot be put on a bar');
  });
  ok(n>=3,'ASSUMPTION BROKEN: only '+n+' barbell movements with a history');
});

/* ---------- 2. swap ---------- */
t('swapping the bench for a fly drops the bench\'s 100 kg starting weight', ()=>{
  const A=boot(); A.ST=A.blank(); const b=ex(A,'Bench Press'), f=ex(A,'Dumbbell Fly');
  const m=A.newMeso({name:'h',weeks:4,days:[{name:'A',slots:[{exId:b.id,sets:3,repLow:8,repHigh:12,startW:100}]}]});
  A.ST.mesos.push(m);
  A.planSwapSlot(m,0,0,f.id);
  is(m.days[0].slots[0].startW,0,'written as a value');
  ok('startW' in m.days[0].slots[0],'not deleted');
  is(A.slotStartW(m.days[0].slots[0]),null);
});
t('a movement swapped in the workout and kept in the plan drops the old starting weight', ()=>{
  const A=boot(); A.ST=A.blank(); const b=ex(A,'Bench Press'), f=ex(A,'Dumbbell Fly');
  const m=A.newMeso({name:'h',weeks:4,days:[{name:'A',slots:[{exId:b.id,sets:3,repLow:8,repHigh:12,startW:100}]}]});
  A.ST.mesos.push(m);
  const d={dayIdx:0,week:1,plan:[{exId:b.id,sets:3}],entries:[{exId:f.id,src:0,rest:90,sets:[1,2,3].map(()=>({w:14,reps:10,done:true}))}]};
  A.applyRoutineChanges(m,d);
  is(m.days[0].slots[0].exId,f.id,'ASSUMPTION BROKEN: the swap was not kept');
  is(m.days[0].slots[0].startW,0);
});
t('"not in the gym" and Undo give the bench its 100 kg starting weight back', ()=>{
  const A=boot(); A.ST=A.blank(); const b=ex(A,'Bench Press'), f=ex(A,'Dumbbell Fly');
  const m=A.newMeso({name:'h',weeks:4,days:[{name:'A',slots:[{exId:b.id,sets:3,repLow:8,repHigh:12,startW:100}]}]});
  A.ST.mesos.push(m);
  const rec=A.swapGone(m,b.id,f.id);
  is([m.days[0].slots[0].exId,m.days[0].slots[0].startW],[f.id,0],'swapped');
  A.swapGoneUndo(m,rec);
  is([m.days[0].slots[0].exId,m.days[0].slots[0].startW],[b.id,100],'undone');
});

/* ---------- 3. holds ---------- */
t('a plank that got shorter (60 s, then 30 s) is not scored easy', ()=>{
  const A=boot(); A.ST=A.blank(); const p=ex(A,'Plank');
  ok(!A.trackHasReps||!A.trackHasReps(A.exTrack(p)),'ASSUMPTION BROKEN: the plank counts reps');
  const m=A.newMeso({name:'h',weeks:4,days:[{name:'A',slots:[{exId:p.id,sets:2}]}]}); A.ST.mesos.push(m);
  const s1=sess('w1','2026-11-02',m.id,1,0,p.id,[{w:0,reps:'',sec:60},{w:0,reps:'',sec:60}]);
  const s2=sess('w2','2026-11-09',m.id,2,0,p.id,[{w:0,reps:'',sec:30},{w:0,reps:'',sec:30}]);
  A.ST.sessions=[s2,s1];
  const r=A.perfByMuscle(m,s2);
  /* no reps on either side: nothing to compare, so no score — not 0 ("easy") */
  is(r.abs,undefined,'abs scored');
});
t('a plank that got shorter is not counted as strength held in the deload signal', ()=>{
  const A=boot(); A.ST=A.blank(); const p=ex(A,'Plank');
  const ref={s:{date:'2026-11-02',week:1},en:{exId:p.id,sets:[{w:0,reps:'',sec:60,done:true}]}};
  const cur={s:{date:'2026-11-09',week:2},en:{exId:p.id,sets:[{w:0,reps:'',sec:30,done:true}]}};
  is(A.dlsCompare(ref,cur),{drops:0,n:0});
});

/* Main's best-set scoring (audit TL2) with #277's rule that a hold is not a
   rep: the coordinator's combination, 21 Dec. */
t('a side made only of holds gives the movement no score', ()=>{
  const A=boot(); A.ST=A.blank(); const b=ex(A,'Bench Press');
  const m=A.newMeso({name:'h',weeks:4,startRIR:3,endRIR:0,days:[{name:'A',slots:[{exId:b.id,sets:2}]}]}); A.ST.mesos.push(m);
  const s1=sess('w1','2026-11-02',m.id,1,0,b.id,[{w:100,reps:10,rir:2},{w:100,reps:10,rir:2}]);
  const s2=sess('w2','2026-11-09',m.id,2,0,b.id,[{w:100,reps:'',sec:30},{w:100,reps:'',sec:30}]);
  A.ST.sessions=[s2,s1];
  /* no set with reps this week: no 1RM to compare, so null, not a score */
  is(A.perfOfEntry(m,s2,s2.entries[0]),null);
});
t('a hold beside a set with reps: only the set with reps is scored, once', ()=>{
  const A=boot(); A.ST=A.blank(); const b=ex(A,'Bench Press');
  const m=A.newMeso({name:'h',weeks:4,startRIR:3,endRIR:0,days:[{name:'A',slots:[{exId:b.id,sets:2}]}]}); A.ST.mesos.push(m);
  is(A.targetRIR(m,2,b.id),2,'ASSUMPTION BROKEN: week 2 asks RIR 2');
  const s1=sess('w1','2026-11-02',m.id,1,0,b.id,[{w:100,reps:10,rir:2},{w:100,reps:10,rir:2}]);
  const s2=sess('w2','2026-11-09',m.id,2,0,b.id,[{w:100,reps:11,rir:2},{w:100,reps:'',sec:30}]);
  A.ST.sessions=[s2,s1];
  /* By hand: best with reps 100 x 10 @2 last week, 100 x 11 @2 now; reps at
     the same load 10, margin 11 + 2 - 10 = 3, inside [2, 4): 1. Sets with
     reps on both sides: min(2, 1) = 1, so one score. */
  is(A.perfOfEntry(m,s2,s2.entries[0]).scores,[1]);
});

/* ---------- 4. the floor ---------- */
t('a bad week at 40 kg suggests 37.5, not 35', ()=>{
  const A=boot(); A.ST=A.blank(); const b=ex(A,'Bench Press');
  A.ST.sessions=[sess('a','2026-11-02',null,null,null,b.id,[{w:40,reps:6,rir:0}])];
  /* reps to failure 6; asked 12 at RIR 2: 40 x 36/44 = 32.7, under the floor
     40 x 0.9 = 36; the nearest 2.5 is 35 (-12.5 %), the next up 37.5 (-6.25 %) */
  const g=A.suggestLoad(b.id,null,0,{lo:12,hi:15,date:'2026-11-09'});
  is([g.w,g.k],[37.5,'down']);
});
t('across many cases a week never moves the weight more than -10 % or +5 %', ()=>{
  const A=boot(); A.ST=A.blank(); const b=ex(A,'Bench Press');
  let seed=7; const rnd=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648;
  let n=0;
  /* 2500 draws: since #322 a week past the top of the rep range is a 'top' step (RP: back into the range,
     past the 5 % cap) and is skipped here, about a third of the draws; the threshold below stays. */
  for(let i=0;i<2500;i++){
    const L0=Math.round((20+rnd()*180)*4)/4, reps=1+Math.floor(rnd()*20), rir=Math.floor(rnd()*5);
    const lo=[3,5,6,8,10,12,15][Math.floor(rnd()*7)], hi=lo+[2,3,4,5,8][Math.floor(rnd()*5)];
    A.ST.sessions=[sess('c','2026-11-02',null,null,null,b.id,[{w:L0,reps,rir}])];
    const g=A.suggestLoad(b.id,null,0,{lo,hi,date:'2026-11-09'});
    /* 'top' is one plate up from the top of the rep range — a step, not the cap */
    if(!g||g.k==='top')continue; n++;
    ok(g.w>=L0*0.9-1e-9&&g.w<=L0*1.05+1e-9,L0+' kg x '+reps+' @'+rir+' ('+lo+'-'+hi+') -> '+g.w+' '+g.k);
    /* 2.5 kg plates, 1 kg under 20 kg (loadStep) */
    ok(onGrid(g.w,g.w<20?1:2.5),L0+' -> '+g.w+' is not on the plates');
  }
  ok(n>1000,'ASSUMPTION BROKEN: only '+n+' capped cases');
});

/* ---------- 5. deload order, recovery ---------- */
function dlBlock(A){
  const b=ex(A,'Bench Press');
  const m=A.newMeso({name:'h',weeks:4,days:[0,1,2,3].map(i=>({name:'D'+(i+1),slots:[{exId:b.id,sets:3,repLow:8,repHigh:12}]}))});
  A.ST.mesos.push(m);
  ok(A.isDeload(m,5)&&!A.isDeload(m,4),'ASSUMPTION BROKEN: week 5 is not the deload');
  A.ST.sessions=[sess('w1','2026-11-02',m.id,1,0,b.id,[{w:100,reps:10,rir:3}])];
  return{m,b};
}
t('the deload\'s Day 4 trained first gets week 1\'s load, not half of it', ()=>{
  const A=boot(); A.ST=A.blank(); const {m,b}=dlBlock(A);
  /* first session of the deload week: first half -> week 1's 100 kg, reps 10/2 = 5 */
  const g=A.suggestLoad(b.id,m,5,{dayIdx:3,lo:8,hi:12,date:'2026-12-01'});
  is([g.w,g.reps,g.k],[100,5,'dl1']);
});
t('the deload\'s Day 1 trained third gets half of week 1\'s load', ()=>{
  const A=boot(); A.ST=A.blank(); const {m,b}=dlBlock(A);
  A.ST.sessions.unshift(sess('d4','2026-12-01',m.id,5,3,b.id,[{w:100,reps:5}]));
  A.ST.sessions.unshift(sess('d3','2026-12-02',m.id,5,2,b.id,[{w:100,reps:5}]));
  /* two days of four done: the second half -> 100 / 2 = 50 */
  const g=A.suggestLoad(b.id,m,5,{dayIdx:0,lo:8,hi:12,date:'2026-12-03'});
  is([g.w,g.k],[50,'dl2']);
});
t('a recovery session opens at half the starting weight', ()=>{
  const A=boot(); A.ST=A.blank(); const b=ex(A,'Bench Press');
  const m=A.newMeso({name:'h',weeks:4,days:[{name:'A',slots:[{exId:b.id,sets:3,startW:60}]}]}); A.ST.mesos.push(m);
  /* 60 / 2 = 30 */
  is(A.slotStartW(m.days[0].slots[0],true),30);
  is(A.slotStartW(m.days[0].slots[0]),60);
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
