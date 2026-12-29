/* A planned workout as it is run: which step it is, worked out from the clock and from what the person tapped, never from a
   counter (Ivan, 28 Dec: «просто запускається таймер»). Expected values are added up by hand from the steps written here.

     node test/step-play.test.js                                                              */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js',
  'data/ex-images.js','domain/exercise-names.js','domain/load.js','domain/stimulus.js','domain/meso.js','domain/activities.js','domain/endur-stats.js',
  'domain/thresholds.js','domain/train-load.js','domain/fuel.js','domain/workout-build.js','domain/swim-drills.js','domain/calendar.js','domain/sport-modes.js','domain/cardio.js','domain/step-play.js','domain/snow-runs.js','domain/import-tracks.js','domain/gps-live.js'];
let NOW=new Date(2026,11,28,10,22,0).getTime();
class FakeDate extends Date{constructor(...a){if(a.length)super(...a);else super(NOW)}static now(){return NOW}}
const mem={}, ctx={console,Math,Date:FakeDate,JSON,Object,Array,String,Number,Intl,encodeURIComponent,decodeURIComponent,navigator:{languages:['en-US']},
  localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
vm.createContext(ctx);
const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
const names=[...new Set([...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];
vm.runInContext(src+'\n;globalThis.__a={'+names.map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST},set ST(v){ST=v}};',ctx);
const A=ctx.__a;
let pass=0,fail=0;
const t=(n,f)=>{try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}};
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)};
const S=(k,min)=>({k,dur:{t:'time',v:min*60},tgt:{m:'power',lo:95,hi:100}}), D=(k,m)=>({k,dur:{t:'dist',v:m},tgt:null}), R=(n,...steps)=>({k:'rep',n,steps});
const at=(flat,sec,go)=>{const p=A.plrAt(flat,go,sec*1000);return[p.i,p.sec,p.left]};
/* 10 min, twice (20 min hard, 5 easy), 10 min: ends at 600, 1800, 2100, 3300, 3600, 4200 seconds */
const TWO=[S('warm',10),R(2,S('work',20),S('rest',5)),S('cool',10)];

t('by time the workout moves on by itself, to the second',()=>{
  const f=A.plrFlat(TWO); is(f.map(o=>o.s.k),['warm','work','rest','work','rest','cool']);
  is(at(f,0),[0,0,600]); is(at(f,599),[0,599,1]); is(at(f,600),[1,0,1200]); is(at(f,2099),[2,299,1]); is(at(f,2100),[3,0,1200]); is(at(f,3601),[5,1,599]);
  const p=A.plrAt(f,null,4200e3); is([p.i,p.sec,p.left,p.end],[6,0,null,true]); is(A.plrAt(f,null,4260e3).sec,60,'the time goes on after the plan');
});
t('repeats inside repeats: 2 sets of (3 × (1 min, 1 min), 4 min) are 14 steps, and each knows its set and its round',()=>{
  const f=A.plrFlat([R(2,R(3,S('work',1),S('rest',1)),S('rest',4))]); is(f.length,14);
  /* the second set begins after 3 × 2 + 4 = 10 minutes; its third hard minute after 4 more */
  const p=A.plrAt(f,null,14*60e3+5e3); is([p.i,p.sec],[11,5]); is(f[p.i].rounds,[[2,2],[3,3]]); is(f[6].rounds,[[1,2]]);
});
t('a step by distance or until Lap waits for the person; the next one starts from that tap',()=>{
  const f=A.plrFlat([S('warm',10),D('work',1000),{k:'rest',dur:{t:'lap',v:0},tgt:null},S('cool',5)]);
  is(at(f,600+3000),[1,3000,null],'50 minutes on it is still the kilometre');
  is(at(f,900,{i:2,at:850e3}),[2,50,null]); is(at(f,1000,{i:3,at:900e3}),[3,100,200]);
  is(A.plrLeft(f,A.plrAt(f,null,0)),{sec:900,open:true}); is(A.plrLeft(f,A.plrAt(f,{i:3,at:0},0)),{sec:300,open:false});
});

const run=(steps,sport)=>{A.ST=A.blank();A.ST.activities=[];A.ST.sessions=[];A.ST.settings.sportRun='';
  const e=A.calPut({date:A.today()},{id:'w1',name:'',sport:sport||'bike',steps:A.stwIds(steps)}); if(!e)throw new Error('not planned');
  A.cardioStart('bike',{plan:e.id}); return e};
const now=()=>{const o=A.plrNow();return o&&[o.pos.i,Math.round(o.pos.sec)]}, min=m=>{NOW+=m*60000};
t('a pause does not count, on whichever step it falls',()=>{
  run(TWO); min(8); A.cardioPause(); min(45); is(now(),[0,480],'paused'); A.cardioGo(); min(3); is(now(),[1,60]);
});
t('the phone locked for an hour, the app reloaded: the right step, not the first and not a counted one',()=>{
  run(TWO); min(1); const kept=JSON.parse(JSON.stringify(A.ST)); min(59); A.ST=kept; is(now(),[5,0],'60 minutes in is the cool-down');
});
t('Next and Back: the steps after it follow from the tap, a pause included',()=>{
  run(TWO); min(2); A.plrHop(1); is(now(),[1,0]); min(20); is(now(),[2,0]); min(1);
  A.plrHop(-1); is(now(),[2,0],'later than 3 seconds: this step again'); A.plrHop(-1); is(now(),[1,0],'at its start: the one before');
  A.cardioPause(); min(5); A.plrHop(1); is(now(),[2,0]); min(5); A.cardioGo(); min(1); is(now(),[2,60]);
  for(let i=0;i<4;i++)A.plrHop(1); is(A.plrNow().pos.end,true); is(A.plrHop(1),false); A.plrHop(-1); is(now(),[5,0]);
  is(Math.round(A.plrMs(A.smoRun())/60000),24,'2 + 20 + 1 + 1 minutes were ridden, whatever was skipped');
});
t('the load moves the targets of power by 5 %, from 50 to 120, and stays with the session; a pulse is not shifted',()=>{
  run(TWO); A.plrLoad(-1); is(A.plrNow().load,95); is(A.plrTgt({m:'power',lo:100,hi:200},95),{m:'power',lo:95,hi:190});
  A.cardioPause(); A.cardioGo(); A.plrHop(1); is(A.plrNow().load,95); for(let i=0;i<20;i++)A.plrLoad(1); is(A.plrNow().load,120); for(let i=0;i<30;i++)A.plrLoad(-1); is(A.plrNow().load,50);
  is(A.plrTgt({m:'hr',lo:80,hi:90},50),{m:'hr',lo:80,hi:90}); is(A.calGet(A.smoRun().c.plan).steps[0].tgt.lo,95,'the plan is as it was');
  is(A.plrZone({tgt:{m:'power',lo:95,hi:100}},100)>A.plrZone({tgt:{m:'power',lo:95,hi:100}},50),true);
});
t('a session written before 28 December still reads, and one that follows no plan is the plain clock',()=>{
  run(TWO); const id=A.smoRun().c.plan, t0=NOW-700000;
  A.ST.settings.sportRun='bike@'+t0+'@0@c:airbike:gym:'+t0+':::'+id; is(now(),[1,100]); is(A.smoRun().c.go,null);
  A.plrHop(1); A.cardioPause(NOW); const r=A.smoRun(); is([r.c.k,r.c.plan,r.c.go,r.tp],['airbike',id,{i:2,at:700000,load:100},NOW]);
  A.ST.settings.sportRun='bike@'+t0+'@0@c:airbike:gym:'+t0+':::'; is(A.plrNow(),null);
  A.ST.settings.sportRun='bike@'+t0+'@0@c:airbike:gym:'+t0+':::gone'; is(A.plrNow(),null,'the plan was removed');
});
t('a simple plan is one step of its length; a race has none',()=>{
  run(TWO); const put=o=>A.calPut(Object.assign({date:A.today(),sport:'bike'},o));
  is(A.plrSteps(put({kind:'easy',dur:60})).map(s=>s.dur),[{t:'time',v:3600}]); is(A.plrSteps(put({kind:'long',dist:40})).map(s=>s.dur),[{t:'dist',v:40000}]);
  is(A.plrSteps(put({kind:'race',dist:40})),[]); is(A.plrSteps(put({kind:'easy'})),[]);
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
