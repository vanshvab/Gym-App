/* OVERHUMAN — the block length "in force" is the length this lifter's blocks run (brains audit, 21 Dec 2026, a2)

   Learn › Proposals shows the block length as "{from} → {to} weeks". `from` was always RP's middle, 5,
   whatever the lifter's blocks ran. So a lifter whose blocks run 4 weeks, cut short by the systemic
   fatigue signal at week 2, was offered "5 → 4" — the length they already had — and Accept would have
   pinned 4 over every later forecast; one whose blocks run 6 was offered "5 → 4" too, two weeks down
   at once from what they run. Now `from` is the accumulation weeks of the latest block of the goal
   group (lrnWeeksNow, learn-obs.js), held to RP's 4–6; 5 only when no block has run.

   The block is the one learn.test.js drives through the engine (chest and back both reach local MRV in
   week 2, the systemic signal; endAccumulation). Its evidence is held 2, break 3, and the independent
   numbers in learn.test.js give the estimate 3 (10th–90th 3–4). The rule (learn.js lrnAnswer) by hand:
     blocks of 4:  3 < 4, a full break → max(3, 4 − 1, floor 4) = 4 = in force: no proposal ("floor")
     blocks of 6:  max(3, 6 − 1, 4) = 5 → "6 → 5"
     the old code: in force 5 for both → "5 → 4"

     node test/learn-weeks-in-force.test.js                                                            */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js',
  'domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
  'domain/activities.js','domain/stations.js','domain/gyms.js','domain/avoid.js','domain/programs.js','domain/rebuild.js','domain/coach.js','domain/swap.js','domain/recovery.js',
  'domain/week-flow.js','domain/deload.js','domain/learn.js','domain/learn-obs.js','domain/muscle-rest.js','domain/day-ready.js','domain/fit.js','domain/snow-runs.js','domain/act-merge.js','domain/garmin.js',
  'domain/import-formats.js','domain/imports.js','data/import.js','data/import-ai.js','data/hevy.js'];

function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,RegExp,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    Intl,navigator:{languages:['uk-UA']},sheet(){},$:()=>null,tr:s=>s,esc:s=>String(s),closeSheet(){},render(){},
    api:async()=>null,signedIn:()=>false,toast(){}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v}};',ctx);
  return{api:ctx.__api,mem};
}

let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function is(got,want,label){if(!eq(got,want))throw new Error((label||'')+' got '+JSON.stringify(got)+', want '+JSON.stringify(want))}
function ok(c,label){if(!c)throw new Error(label||'assertion failed')}
const S=(w,reps,rir)=>({w,reps,rir:rir==null?'':rir,done:true,warm:false,fail:rir===0});

/* One block of `weeks` accumulation weeks, cut short at week 2 by the systemic signal. */
function cutShort(B,weeks,name,startOffset){
  const id=n=>B.CAT.find(e=>e.name===n).id;
  const m=B.newMeso({name,weeks,goal:'bulk',days:[
    {name:'A',slots:[{exId:id('Dumbbell Bench Press'),sets:3},{exId:id('Lat Pulldown'),sets:3}]},
    {name:'B',slots:[{exId:id('Incline Dumbbell Press'),sets:3},{exId:id('Seated Cable Row'),sets:3}]}]});
  if(startOffset!=null)m.start=B.addDays(B.today(),startOffset);
  B.activateMeso(m);
  let n=0;
  const run=(w,day,reps,rir)=>{
    const d={id:name+(++n),date:B.addDays(B.today(),(startOffset||-60)+n),started:Date.now(),mesoId:m.id,week:w,dayIdx:day,dayName:'x',
      fb:{chest:{sore:1,pump:1},back:{sore:1,pump:1}},
      entries:m.days[day].slots.map(sl=>({exId:sl.exId,rec:false,sets:[S(day?26:30,reps,rir),S(day?26:30,reps,rir),S(day?26:30,reps,rir)]}))};
    B.ST.draft=d;return B.commitSession(d).report;
  };
  run(1,0,10,3);run(1,1,10,3);run(2,0,8,0);run(2,1,8,0);
  is(B.mesoSignals(m).endNow,true,'precondition: the systemic signal');
  ok(B.endAccumulation(m));
  return m;
}

t('no block yet: the block length in force is RP\'s middle, 5 weeks',()=>{
  const {api:B}=boot();
  is(B.learnWeeks().inForce,5);
});
t('a lifter whose blocks run 4 weeks is not offered "5 → 4": in force 4, nothing to propose',()=>{
  const {api:B}=boot();
  cutShort(B,4,'Four');
  const r=B.learnWeeks();
  is(r.obs.map(o=>[o.kind,o.v]),[['held',2],['break',3]],'precondition: what the block taught');
  is([r.med,r.lo,r.hi],[3,3,4],'precondition: the independent estimate');
  is([r.inForce,r.propose,r.why],[4,null,'floor']);
});
t('a lifter whose blocks run 6 weeks is offered one week down from 6, "6 → 5", not "5 → 4"',()=>{
  const {api:B}=boot();
  cutShort(B,6,'Six');
  const r=B.learnWeeks();
  is([r.inForce,r.propose,r.dir],[6,5,-1]);
});
t('the latest block of the goal group decides, and an accepted length still outranks it',()=>{
  const {api:B}=boot();
  cutShort(B,6,'Old',-120);
  /* Trained on between the two, so the second does not begin after time off (test/after-break.test.js). */
  for(let d=-112;d<-60;d+=7)B.ST.sessions.push({id:'mid'+d,date:B.addDays(B.today(),d),entries:[]});
  cutShort(B,4,'New',-60);
  is(B.learnWeeks().inForce,4,'the older block decided');
  B.ST.learn={on:true,dec:{'weeks:gain':{choice:'accept',v:5,n:1,from:6,at:1}}};
  is(B.learnWeeks().inForce,5,'an accepted length was ignored');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
