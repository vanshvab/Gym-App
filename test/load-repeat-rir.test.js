/* OVERHUMAN — a block week whose RIR target repeats still asks for progress
   (algorithm audit A1, P0-2, claude/qa/algo-audit-program.md)

   What the lifter saw: in a block of five weeks or more the RIR schedule holds a
   level for two weeks (rirSchedule: 5 weeks 3,2,2,1,0; 6 weeks 3,3,2,2,1,0 —
   RP: "milk out 3 and 2 RIRs for a couple of weeks each"). Having landed exactly
   on the target, the next week with the same target was handed the same weight
   and the same reps, with the reason "last time was harder than the target" —
   false, and no progress for that week. RP's rule for a week is to keep the reps
   and add weight, and "if you can't realistically add weight, you can add reps"
   (rpstrength.com, bicep hypertrophy guide). The app already does exactly that
   in a plan run without a block ('steady'); a block week whose target did not
   move is the same case.

   Real data: the owner's full Hevy export (test/fixtures/real/hevy-ivan-full-anon.csv)
   through the real importer — his own movements, loads and reps, and his gym's
   increments as the log shows them (exProfile). Expected values are by hand:
     · on target at an unchanged target: the same load, one rep more (RP above);
     · on target and the target falls a level: the load that leaves the new
       reserve at the same reps (Epley, the engine's own published formula);
     · over a whole 6-week block of landing on target, every week moves:
       heavier, or the same load with more reps — never the same set twice.

     node test/load-repeat-rir.test.js                                      */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','domain/muscles.js','domain/catalog.js','domain/exercise-names.js',
 'domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js','domain/meso.js','domain/session.js',
 'domain/validate.js','domain/records.js','domain/training.js',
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
    ',get ST(){return ST}};',ctx);
  return ctx.__api;
}
let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
const is=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+', want '+JSON.stringify(b))};
const ok=(c,m)=>{if(!c)throw new Error(m||'not true')};
const CSV=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8');

/* A block of `weeks` on one of the owner's movements, started from his last real
   top set (load and reps), the lifter landing exactly on each week's target. */
function block(name,weeks){
  const A=boot();A.hevyImport(CSV);
  const ex=A.CAT.find(e=>e.name===name); ok(ex,'ASSUMPTION BROKEN: no '+name);
  const p=A.lastPerf(ex.id); ok(p&&p.top&&p.top.w>0,'ASSUMPTION BROKEN: no real top set of '+name);
  const rr=A.repRange(ex), lo=rr[0], hi=rr[1];
  const m=A.newMeso({name:'b',weeks,startRIR:3,endRIR:0,days:[{name:'d',slots:[{exId:ex.id,sets:3,repLow:lo,repHigh:hi}]}]});
  A.ST.mesos.push(m);m.active=true;
  const out=[];let w=p.top.w,reps=Math.min(hi,Math.max(lo,p.top.reps));
  for(let wk=1;wk<=weeks;wk++){
    const tgt=A.targetRIR(m,wk,ex.id);let k='start';
    if(wk>1){const s=A.suggestLoad(ex.id,m,wk,{lo,hi,date:A.addDays('2026-06-01',wk*7)});w=s.w;reps=s.reps;k=s.k}
    out.push({wk,tgt,w,reps,k});
    const sets=[0,1,2].map(()=>({w,reps,rir:tgt,done:true,warm:false,fail:tgt===0}));
    A.ST.sessions.unshift({id:'b'+wk,date:A.addDays('2026-06-01',wk*7),started:wk,mesoId:m.id,week:wk,dayIdx:0,fb:{},entries:[{exId:ex.id,sets}]});
  }
  return{A,ex,out,first:p.top};
}

t('Smith Machine Squat, 6-week block (RIR 3,3,2,2,1,0): week 2 keeps the load and asks for one more rep',()=>{
  const {out,first}=block('Smith Machine Squat',6);
  is(out.map(x=>x.tgt),[3,3,2,2,1,0],'the schedule: ');
  /* his last real top set is the start: 100 kg × 10 (export, 8 Apr 2026 moved back) */
  is([first.w,first.reps],[100,10],'ASSUMPTION BROKEN: the real top set ');
  is([out[1].w,out[1].reps,out[1].k],[100,11,'steady'],'week 2, same target as week 1, landed on it: ');
});

t('every movement of the owner\'s with a block of 5, 6 and 8 weeks: no week repeats the set before it',()=>{
  const names=['Smith Machine Squat','Seated Cable Row','Dumbbell Bench Press','Seated Leg Curl','Incline Barbell Press','Overhead Cable Extension'];
  let weeks=0;
  names.forEach(n=>[5,6,8].forEach(W=>{
    const {out}=block(n,W);
    for(let i=1;i<out.length;i++){weeks++;
      const a=out[i-1],b=out[i];
      ok(b.w>a.w||(b.w===a.w&&b.reps>a.reps)||(b.w>0&&b.reps<a.reps&&b.w>a.w),
        n+' '+W+' weeks, week '+b.wk+' (target '+b.tgt+'): '+a.w+'×'+a.reps+' → '+b.w+'×'+b.reps+' ('+b.k+')');
      ok(b.k!=='hold','week '+b.wk+' of '+n+' was told "harder than the target" after landing on it');
    }
  }));
  ok(weeks>=80,'ASSUMPTION BROKEN: only '+weeks+' weeks checked');
});

t('a set harder than the target still holds the load — only that case says so',()=>{
  const A=boot();A.hevyImport(CSV);
  const ex=A.CAT.find(e=>e.name==='Smith Machine Squat');
  const m=A.newMeso({name:'b',weeks:6,startRIR:3,endRIR:0,days:[{name:'d',slots:[{exId:ex.id,sets:3,repLow:8,repHigh:12}]}]});
  A.ST.mesos.push(m);
  /* week 1 asked for RIR 3; he had 2 left at 100 × 10. Week 2 asks 3 again:
     (30+12)·100/(30+10+3) = 97.7 → the next plate down, 97.5, 'down' */
  A.ST.sessions.unshift({id:'h1',date:'2026-06-08',started:1,mesoId:m.id,week:1,dayIdx:0,fb:{},
    entries:[{exId:ex.id,sets:[{w:100,reps:10,rir:2,done:true,warm:false}]}]});
  const s=A.suggestLoad(ex.id,m,2,{lo:8,hi:12});
  ok(s.k==='down'||s.k==='hold','harder than the target: lighter or held, got '+s.k+' '+s.w+'×'+s.reps);
  ok(s.w<=100,'never heavier after a set harder than asked');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
