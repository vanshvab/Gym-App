/* OVERHUMAN — heart-rate anchors kept per date and sport (domain/thresholds.js
   hrOn → hrCalc), on the owner's real Garmin history with nothing typed, so
   every anchor is read off the history itself (third-highest maximum of 24
   months, 30-morning resting pulse).

   What is held: the kept answer is always the answer worked out afresh; no
   edit leaves a stale one behind, whichever way it arrives (a save, a state
   replaced by a sync, a list that grew); and the history is read once per
   date and sport instead of once per activity.

     node test/hr-memo.test.js                                                */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js',
  'data/ex-images.js','domain/exercise-names.js','domain/load.js','domain/stimulus.js','domain/meso.js',
  'domain/activities.js','domain/endur-stats.js','domain/thresholds.js','domain/train-load.js'];
const FIX=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','garmin-ivan-anon.json'),'utf8'));
let ctx;
function boot(){
  const mem={};
  ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,navigator:{languages:['en-US']},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v}};',ctx);
  return ctx.__api;
}
let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function ok(c,label){if(!c)throw new Error(label||'assertion failed')}
function is(got,want,label){if(JSON.stringify(got)!==JSON.stringify(want))throw new Error((label||'')+' got '+JSON.stringify(got)+', want '+JSON.stringify(want))}

const A=boot();
const clone=x=>JSON.parse(JSON.stringify(x));
function load(){
  A.ST=A.blank(); A.ST.sessions=[]; A.ST.mesos=[]; A.ST.thr={}; A.ST.profile={};
  A.ST.activities=clone(FIX.acts).map((a,i)=>Object.assign({id:'r'+i},a));
  A.ST.daily=clone(FIX.days);
}
/* the answer worked out afresh, past the memo */
const fresh=(d,sp)=>A.hrCalc(d,sp||'all');
const END=FIX.to;   // 2026-05-07: max 192 (202 and 199 are spikes), rest 59.9

t('the kept answer is the fresh one, for every activity\'s date and sport',()=>{
  load();
  A.ST.activities.forEach(a=>{const sp=A.loadSportKey(a.type);is(A.hrOn(a.date,sp),fresh(a.date,sp),a.date+' '+sp)});
  is(A.hrOn(END),{rest:59.9,max:192,thr:59.9+0.85*(192-59.9),sex:'m',est:true},'end of history, by hand');
});
t('the whole history is read once per date and sport: 518 for 765 activities, and nothing the second time',()=>{
  load();
  /* by hand off the fixture: 765 activities last longer than 0 min, on 518
     different (date, sport) pairs — sport as loadSportKey: bike/spin → bike,
     run/treadmill → run, swim, everything else → all */
  let calls=0; const real=ctx.hrCalc;
  ctx.hrCalc=function(){calls++;return real.apply(this,arguments)};
  try{
    A.loadSeries(FIX.from,END); is(calls,518,'first read');
    calls=0; A.loadSeries(FIX.from,END); A.loadState(END); is(calls,0,'second read');
  }finally{ctx.hrCalc=real}
});
t('a maximum typed and switched off again (through save) moves every answer at once',()=>{
  load();
  is(A.hrOn(END).max,192);
  const r=A.thrSet('max','all',186,'2023-01-01');
  is(A.hrOn(END).max,186,'typed'); is(A.hrOn(END),fresh(END),'typed, fresh');
  A.thrOff(r.id);
  is(A.hrOn(END).max,192,'switched off');
});
t('an activity edited in place and saved: the new maximum counts at once',()=>{
  load();
  is(A.hrOn(END).max,192);
  /* the 192 of 2025-01-25 read as 195: the third highest becomes 195 */
  A.ST.activities.find(a=>a.hrMax===192).hrMax=195; A.save();
  is(A.hrOn(END).max,195);
});
t('a resting pulse edited in place and saved moves the mean',()=>{
  load();
  is(A.hrOn(END).rest,59.9);
  /* the 30 mornings sum to 1797; one of them 30 higher → 1827/30 = 60.9 */
  A.ST.daily[END].rhr+=30; A.save();
  is(A.hrOn(END).rest,60.9);
});
t('without a save: an activity added, the days or the whole state replaced (a sync arriving) — never the old answer',()=>{
  load();
  is(A.hrOn(END).max,192);
  ['2026-05-01','2026-05-02','2026-05-03'].forEach((d,i)=>A.ST.activities.push({id:'n'+i,type:'run',date:d,dur:30,hrMax:200}));
  is(A.hrOn(END).max,200,'three new maxima of 200');
  const days=clone(A.ST.daily); days[END].rhr+=30; A.ST.daily=days;
  is(A.hrOn(END).rest,60.9,'days replaced');
  load();
  is(A.hrOn(END),fresh(END),'state replaced');
});
t('the profile: a birthday saved where the history has no maximum',()=>{
  A.ST=A.blank(); A.ST.thr={}; A.ST.activities=[]; A.ST.daily={}; A.ST.profile={};
  is(A.hrOn(END).max,null);
  /* born 1996-05-08: 29 on 2026-05-07 → 208 − 0.7·29 = 187.7 (Tanaka) */
  A.ST.profile.bday='1996-05-08'; A.save();
  ok(Math.abs(A.hrOn(END).max-187.7)<1e-9,'max '+A.hrOn(END).max);
});
t('what hrOn returns is a copy: changing it changes nothing kept',()=>{
  load();
  const p=A.hrOn(END); p.max=1; p.thr=1;
  is(A.hrOn(END).max,192);
});
t('reading writes nothing to the state',()=>{
  load(); const before=JSON.stringify(A.ST);
  A.loadSeries(FIX.from,END); A.hrOn(END,'bike');
  is(JSON.stringify(A.ST)===before,true);
});

console.log('\n'+pass+' passed, '+fail+' failed');
if(fail)process.exit(1);
