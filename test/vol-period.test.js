/* OVERHUMAN — the volume card over any stretch of time (domain/vol-period.js)

   Ivan, 28 Dec, on the radar of Analytics: a choice by week, month, year and so on, and a comparison to pick. The
   numbers of every period are counted here again straight from the rows of his real Hevy export, never through the
   app: a row is one set (a warm-up none; a drop at or under the weight before it half a set, at most one more a set),
   for the muscles whose every movement in that file carries a load — the calves and the quads, named by hand below.
   The average week is worked out by hand from the calendar. The clock stands at Sat 18 Apr 2026, noon.

     node test/vol-period.test.js                                            */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/private.js','core/lang.js','domain/muscles.js','domain/catalog.js',
  'data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/load.js',
  'domain/stimulus.js','domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js',
  'domain/training.js','domain/distribution.js','domain/recovery.js','domain/vol-period.js','domain/activities.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js','domain/import-formats.js','domain/imports.js','data/import.js','data/hevy.js'];
const NOW=new Date('2026-04-18T12:00:00').getTime();
class Clock extends Date{constructor(...a){if(a.length)super(...a);else super(NOW)}static now(){return NOW}}
function boot(){
  const mem={}, ctx={console,Math,Date:Clock,JSON,Object,Array,String,Number,Set,Map,WeakMap,RegExp,Intl,isNaN,isFinite,Error,parseFloat,parseInt,
    render(){},openLog(){},toast(){},localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...new Set([...src.matchAll(/^(?:const|let|function|async function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];
  vm.runInContext(src+'\n;globalThis.__api={'+names.map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST}};',ctx);
  return ctx.__api;
}
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

const CSV=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8');
const A=boot(); A.ST.sessions=[]; A.importCommit([A.importInspect('workouts.csv',CSV)],{});
ok(A.ST.sessions.length>=140,'the real history went in: '+A.ST.sessions.length);

/* ---------- the file, read here on its own ---------- */
function rows(csv){
  const out=[];let f=[],x='',q=false;
  for(let i=0;i<csv.length;i++){const c=csv[i];
    if(q){if(c==='"'){if(csv[i+1]==='"'){x+='"';i++}else q=false}else x+=c}
    else if(c==='"')q=true; else if(c===','){f.push(x);x=''} else if(c==='\n'){f.push(x.replace(/\r$/,''));x='';out.push(f);f=[]} else x+=c}
  if(x||f.length){f.push(x);out.push(f)}
  const H=out.shift();return out.filter(r=>r.length===H.length).map(r=>Object.fromEntries(H.map((h,i)=>[h,r[i]])));
}
const MON={Jan:'01',Feb:'02',Mar:'03',Apr:'04',May:'05',Jun:'06',Jul:'07',Aug:'08',Sep:'09',Oct:'10',Nov:'11',Dec:'12'};
const dayOf=s=>{const m=/^(\d+) (\w{3}) (\d{4})/.exec(s);return m[3]+'-'+MON[m[2]]+'-'+m[1].padStart(2,'0')};
const FILE=rows(CSV).map(r=>Object.assign(r,{day:dayOf(r.start_time)}));
const CALVES=['Standing Calf Raise (Smith)','Calf Press (Machine)','Seated Calf Raise'];
const QUADS=['Squat (Smith Machine)','Leg Extension (Machine)','Leg Press (Machine)','Belt Squat (Machine)','Squat (Barbell)','Front Squat','Walking Lunge (Dumbbell)'];
/* {sets, kg, days} of the movements between two days */
function count(names,a,b){
  let sets=0,kg=0,last=null,mini=0;const days={};
  FILE.forEach(r=>{
    if(r.day<a||r.day>b||names.indexOf(r.exercise_title)<0){return}
    const k=r.start_time+r.exercise_title;if(!last||last.k!==k)last=null;
    if(r.set_type==='warmup'||!(+r.reps>0||+r.distance_km>0))return;          // the walking lunges were logged in metres
    const w=+r.weight_kg||0; days[r.start_time]=1; kg+=w*+r.reps;
    if(r.set_type==='dropset'&&last&&w<=last.w){if(mini<1){sets+=.5;mini+=.5}}else{sets++;mini=0}
    last={k,w};
  });
  return{sets,kg,days:Object.keys(days).length};
}
const r1=x=>Math.round(x*10)/10;
const read=(per,off,o,own)=>A.volRead(A.volPeriod(per,off,own),o||{});
/* weeks: the average is over this many, by hand */
function holds(name,P,a,b,weeks){
  t(name,()=>{
    is([P.from,P.end],[a,b],'the days');
    const R=A.volRead(P,{}), K=A.volRead(P,{met:'kg'}), c=count(CALVES,a,b), q=count(QUADS,a,b);
    ok(c.sets+q.sets>0,'the file has nothing for the legs there');
    ok(Math.abs(P.weeks-weeks)<1e-9,'weeks '+P.weeks+' against '+weeks);
    is([R.dir.calves||0,R.dir.quads||0],[r1(c.sets/weeks),r1(q.sets/weeks)],'sets a week');
    is(K.at(['calves']),Math.round(c.kg/weeks),'kilograms a week');
  });
}
/* The movements named here are all that trains these two muscles directly in the file: checked, not assumed. */
t('the calves and the quads are trained by the movements named here, and nothing else in the file',()=>{
  const names={calves:{},quads:{}};
  A.ST.sessions.forEach(s=>s.entries.forEach(en=>{const e=A.exById(en.exId);if(e)['calves','quads'].forEach(k=>{if(e.pri.indexOf(k)>=0)names[k][en.exId]=1})}));
  is([Object.keys(names.calves).length,Object.keys(names.quads).length],[CALVES.length,QUADS.length]);
});

/* ---------- each period ---------- */
holds('a week: 6–12 Apr, the plain count',A.volPeriod('w',1),'2026-04-06','2026-04-12',1);
holds('a month: March, 31 days are 31/7 weeks',A.volPeriod('m',1),'2026-03-01','2026-03-31',31/7);
holds('this month so far: 1–18 Apr, 18 days, not 30',A.volPeriod('m',0),'2026-04-01','2026-04-18',18/7);
holds('three months, this one and the two before: 1 Feb – 18 Apr, 28+31+18 days',A.volPeriod('q',0),'2026-02-01','2026-04-18',77/7);
holds('three months back: 1 Nov – 31 Jan, 30+31+31 days',A.volPeriod('q',1),'2025-11-01','2026-01-31',92/7);
holds('this year: 1 Jan – 18 Apr, 31+28+31+18 days',A.volPeriod('y',0),'2026-01-01','2026-04-18',108/7);
holds('own dates: 5–20 Mar, 16 days',A.volPeriod('d',0,'2026-03-05:2026-03-20'),'2026-03-05','2026-03-20',16/7);
holds('own dates one step back: the 16 days before 5 Dec, 19 Nov – 4 Dec',A.volPeriod('d',1,'2025-12-05:2025-12-20'),'2025-11-19','2025-12-04',16/7);
const FIRST=FILE.reduce((m,r)=>r.day<m?r.day:m,'9999');
t('last year begins with the first workout, not on 1 January: nobody could have trained before it',()=>{
  const P=A.volPeriod('y',1), n=Math.round((Date.UTC(2025,11,31)-Date.parse(FIRST+'T00:00:00Z'))/864e5)+1;
  is([P.from,P.start,P.end,P.days],['2025-01-01',FIRST,'2025-12-31',n]);
  is(read('y',1).dir.quads,r1(count(QUADS,FIRST,'2025-12-31').sets/(n/7)));
});
t('all time runs from the first workout to today',()=>{const P=A.volPeriod('a',3);is([P.from,P.end,P.off],[FIRST,'2026-04-18',0]);
  is(A.volRead(P,{}).dir.calves,r1(count(CALVES,FIRST,'2026-04-18').sets/(P.days/7)))});
t('under seven days are said as they are, not multiplied up to a week',()=>{
  const P=A.volPeriod('d',0,'2026-04-06:2026-04-08'); is(P.weeks,1); is(A.volRead(P,{}).dir.quads||0,count(QUADS,'2026-04-06','2026-04-08').sets)});

/* ---------- what is counted ---------- */
t('a week reads word for word what the card always read (volumeOf of its sessions)',()=>{
  for(let w=0;w<30;w++){const ws=A.addDays('2026-04-13',-7*w), R=read('w',w);is([R.dir,R.ind],[A.weeklyVol(ws),A.weeklyInd(ws)],ws)}});
t('workouts: the days a muscle was trained, a group once a workout however many of its muscles worked',()=>{
  const q=count(QUADS,'2026-03-01','2026-03-31').days, both=count(QUADS.concat(CALVES),'2026-03-01','2026-03-31').days, R=read('m',1,{met:'n'});
  is([R.at(['quads']),R.at(['quads','calves'])],[r1(q/(31/7)),r1(both/(31/7))]);
  ok(both<q+count(CALVES,'2026-03-01','2026-03-31').days,'no workout of March had both, so nothing is told apart')});
t('with the assisting muscles: the direct sets plus the halves',()=>{
  const D=read('w',1), R=read('w',1,{assist:true}); Object.keys(R.val).forEach(k=>is(R.val[k],r1((D.dir[k]||0)+(D.ind[k]||0)),k)); ok(R.val.glutes>0)});

/* ---------- weeks that are empty or not over ---------- */
t('a whole week with no workout is said and counted as zero; the week still going is neither',()=>{
  const have={};FILE.forEach(r=>{have[r.day]=1});
  const empty=(a,b)=>{let n=0;for(let d=a;d<=b;d=A.addDays(d,7)){let any=false;for(let i=0;i<7;i++)any=any||have[A.addDays(d,i)];if(!any)n++}return n};
  is(read('y',0).idle,empty('2026-01-05','2026-04-06'),'from Mon 5 Jan to the week of 6 Apr, the last one over');
  is(read('w',0).idle,0)});
t('Monday morning: the week is empty and says so, and the week before is whole beside it',()=>{
  const keep=A.ST.sessions; A.ST.sessions=keep.filter(s=>s.date<'2026-04-13');
  const P=A.volPeriod('w',0), R=A.volRead(P,{}), W=A.volRead(A.volAgainst(P,'prev'),{});
  is([R.any,P.now],[0,true]); is(W.dir.quads||0,count(QUADS,'2026-04-06','2026-04-12').sets); ok(W.any>0); A.ST.sessions=keep});

/* ---------- what it is held against ---------- */
t('the year before: the same month, and for a week the same weekdays 52 weeks earlier',()=>{
  const v=(per,off,k,own)=>{const C=A.volAgainst(A.volPeriod(per,off,own),k,own);return C&&[C.from,C.to]};
  is(v('m',0,'year'),['2025-04-01','2025-04-30']); is(v('m',2,'year'),['2025-02-01','2025-02-28']);
  is(v('w',0,'year'),['2025-04-14','2025-04-20']); is(v('q',0,'year'),['2025-02-01','2025-04-30']);
  is(v('d',0,'year','2024-02-29:2024-03-02'),['2023-02-28','2023-03-02']);
  is([v('y',0,'year'),v('a',0,'prev')],[null,null]); is(v('y',0,'prev'),['2025-01-01','2025-12-31'])});
t('the usual week: the average week of the year before the period, and nothing under four weeks of record',()=>{
  const C=A.volAgainst(A.volPeriod('m',0),'usual'), n=Math.round((Date.UTC(2026,2,31)-Date.parse(FIRST+'T00:00:00Z'))/864e5)+1;
  is([C.from,C.start,C.end,C.days],['2025-04-01',FIRST,'2026-03-31',n]);
  is(A.volRead(C,{}).dir.quads,r1(count(QUADS,FIRST,'2026-03-31').sets/(n/7)));
  const d=A.addDays(FIRST,20); is(A.volAgainst(A.volPeriod('d',0,d+':'+A.addDays(d,6)),'usual'),null)});

/* ---------- where and in which programme ---------- */
t('one gym, one programme: only their workouts, and offered only when there are two to tell apart',()=>{
  const P=A.volPeriod('m',1), ss=A.volSessions(P); is([A.volHeld(P,'gym'),A.volHeld(P,'prog')],[[],[]]);
  ss.slice(0,2).forEach(s=>{s.gym='g2'}); A.save();
  is(A.volHeld(P,'gym'),['main','g2']); is(A.volRead(P,{gym:'g2'}).any,2); is(A.volRead(P,{gym:'main'}).any,ss.length-2); ss.forEach(s=>{delete s.gym}); A.save()});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
