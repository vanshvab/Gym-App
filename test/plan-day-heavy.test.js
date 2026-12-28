/* OVERHUMAN — a plan day that loads one muscle past MUSCLE_DAY_MAX sets in one workout says so (oddity 8, 27 Dec).

   What was seen: Ivan's «Upper Heavy» day, 14 exercises and 45 sets, with no word from the app. Here the plan day is
   built from the real export (test/fixtures/real/hevy-ivan-full-anon.csv, through the verified importer): the «Upper
   Heavy» workout with the most work sets, each exercise one slot with the work sets it had. The expected load is
   counted here from the catalogue's own rows: 1 for a target muscle, 0.5 for an assisting one (Remmert et al. 2025).

     node test/plan-day-heavy.test.js                                        */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/private.js','core/lang.js','domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js',
  'domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/strength.js','domain/distribution.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
  'domain/activities.js','domain/stations.js','domain/gyms.js','domain/avoid.js','domain/programs.js','domain/rebuild.js','domain/coach.js','domain/explain.js','domain/swap.js','domain/weekly.js','domain/recovery.js',
  'domain/import-formats.js','domain/imports.js','data/import.js','data/import-ai.js','data/hevy.js','data/strings/coach.js','data/strings/mus.js','data/strings/train.js'];
const CSV=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8');
function bootAt(day,lang){
  const RD=Date, fixed=new RD(day+'T12:00:00').getTime(), mem={};
  class FD extends RD{constructor(...a){if(a.length)super(...a);else super(fixed)} static now(){return fixed}}
  const ctx={console,Math,Date:FD,JSON,Object,Array,String,Number,Set,Map,RegExp,Intl,isNaN,isFinite,Error,render:()=>{},openLog:()=>{},toast:()=>{},
    navigator:{languages:[lang==='uk'?'uk-UA':'en-US']},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function|async function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST}};',ctx);
  const A=ctx.__api;
  try{A.normalizeFood()}catch(e){}
  if(!A.importCommit([A.importInspect('workout_data.csv',CSV)],{}))throw new Error('the verified Hevy adapter refused the real export');
  return A;
}
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}
const DAY='2026-12-14';
const work=s=>s.entries.map(e=>({exId:e.exId,n:e.sets.filter(x=>x.done&&!x.warm&&!x.odd).length})).filter(x=>x.n>0);
const total=s=>work(s).reduce((x,y)=>x+y.n,0);
/* The plan day from the `k` heaviest «Upper Heavy» workouts of the export, put together as one day. */
function plan(A,k){
  const ss=A.ST.sessions.filter(s=>/Upper Heavy/.test(s.dayName||'')).sort((a,b)=>total(b)-total(a)).slice(0,k);
  ok(ss.length===k,'fewer than '+k+' Upper Heavy workouts in the export');
  const slots=[].concat(...ss.map(work)).map(x=>({exId:x.exId,sets:x.n}));
  const m=A.newMeso({name:'Heavy',days:[{name:'Upper Heavy',slots}],weeks:4,plain:true,kind:'custom'});
  /* one workout outside the plan, so the coach has something to read */
  A.ST.sessions=[Object.assign({},ss[0],{id:'x',date:A.addDays(DAY,-1),mesoId:null})]; A.ST.mesos=[m]; m.active=true;
  return{m,slots,sets:slots.reduce((a,s)=>a+s.sets,0),dates:ss.map(s=>s.date)};
}
/* Independent: the catalogue's own rows, 1 for a target, 0.5 for an assisting muscle. */
function load(A,slots){
  const out={};
  slots.forEach(sl=>{const e=A.exById(sl.exId); if(!e||!A.exCountsVolume(e))return;
    (e.pri||[]).forEach(k=>out[k]=(out[k]||0)+sl.sets);
    (e.sec||[]).forEach(k=>{if((e.pri||[]).indexOf(k)<0)out[k]=(out[k]||0)+sl.sets*0.5*A.slotWorth(sl)})});
  return out;
}
t('the heaviest real «Upper Heavy» workout loads no muscle past 12 in one workout, and gets no note',()=>{
  const A=bootAt(DAY,'en'), P=plan(A,1), want=load(A,P.slots);
  console.log('   '+P.dates[0]+': '+P.slots.length+' exercises, '+P.sets+' sets; '+Object.keys(want).sort((a,b)=>want[b]-want[a]).map(k=>k+' '+want[k]).join(', '));
  ok(Object.keys(want).every(k=>want[k]<=A.MUSCLE_DAY_MAX),'a muscle past the line: '+JSON.stringify(want));
  is(A.dayOverload(P.m,0,1),[],'overload');
  ok(!A.coach().some(x=>x.code==='dayheavy'),'note on a day within the line');
});
t('two of those workouts as one day name every muscle past 12 sets, most first, with their sets',()=>{
  const A=bootAt(DAY,'en'), P=plan(A,2), want=load(A,P.slots);
  const over=Object.keys(want).filter(k=>want[k]>A.MUSCLE_DAY_MAX).sort((a,b)=>want[b]-want[a]);
  ok(over.length,'nothing past the line: '+JSON.stringify(want));
  is(A.dayOverload(P.m,0,1).map(o=>o.k),over,'muscles');
  is(A.dayOverload(P.m,0,1).map(o=>o.v),over.map(k=>A.volR(want[k])),'sets');
});
t('the coach says it in both languages, with the day, the muscle, its sets and the ceiling',()=>{
  ['en','uk'].forEach(lang=>{
    const A=bootAt(DAY,lang), P=plan(A,2), top=A.dayOverload(P.m,0,1)[0];
    const n=A.coach().find(x=>x.code==='dayheavy');
    ok(n,lang+': no note; '+A.coach().map(x=>x.code).join());
    is(n.items.length,A.dayOverload(P.m,0,1).length,lang+' items');
    is(n.items[0].v,top.v,lang+' first item');
    is(n.items[0].l,'Upper Heavy · '+A.mnIn(top.k,lang),lang+' label');
    ok(n.p.indexOf(String(top.v).replace('.',lang==='uk'?',':'.'))>=0&&n.p.indexOf('12')>=0,lang+': '+n.p);
    /* 27 Dec, Ivan: «не зрозуміло, що є 12… звідки воно бере» — the sheet names the limit as recommended, how many over, and its sources */
    ok((lang==='en'?/^Recommended: up to 12 sets/:/^Рекомендовано: до 12 сетів/).test(n.p),lang+' limit first: '+n.p);
    ok(n.p.indexOf(String(A.volR(top.v-12)).replace('.',lang==='uk'?',':'.'))>=0,lang+' how many over: '+n.p);
    ok((lang==='en'?/a common guideline[^;]*8–12 sets[^;]*;.*2025.*stricter guideline is 6–8/:/поширеним орієнтиром[^;]*8–12 сетів[^;]*;.*2025.*суворіший орієнтир — 6–8/).test(n.p),lang+' sources: '+n.p);
    const x=A.explainTemplate(n); ok(A.explainable(n)&&x&&x.do.length===2&&x.do.every(d=>!/^coach\./.test(d)),lang+' why/what: '+JSON.stringify(x));
    /* 27 Dec, Ivan: «щоб його було легше сканувати… розділений на блоки» — limit, plan, why, what to do, each its own block */
    is(n.blocks.map(b=>b.h),lang==='en'?['Recommended','In your plan','Why 12','What to do']:['Рекомендовано','У твоєму плані','Чому 12','Що робити'],lang+' blocks');
    ok(n.blocks[1].t[0].indexOf(String(top.v).replace('.',lang==='uk'?',':'.'))>=0&&n.blocks[2].t.length===4,lang+' plan/why: '+JSON.stringify(n.blocks));
    is(A.dayHeavyNote(P.m,0,1).items.length,A.dayOverload(P.m,0,1).length,lang+' one-day note');
  });
});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
