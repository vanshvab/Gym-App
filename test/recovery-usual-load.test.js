/* OVERHUMAN — Patterns says "your usual load" only when there is a usual (brains audit, 21 Dec 2026, a1)

   Health › Patterns, when HRV or resting pulse is off for a week, says what the week's training load
   was against the usual: "Load {a} a week against your usual {u}" (heavy), or "The load is your usual
   (…)" (it is the sleep, or nothing explains it). "Usual" was the Load of the 28 days before the week
   divided by 4 — whatever those days held. So:

     a lifter who began twelve days before was told their steady first week was heavy:
       "Load 303 a week against your usual 60" — the 28 days held five days of training;
     a lifter back after four weeks off was told "the load is your usual" against a usual of 0.

   Now the load is compared only when the history reaches back all 28 days (RCV_USUAL_DAYS, S161) and
   there is a usual to compare with; otherwise the load is not named at all — too little data is
   silence (CLAUDE.md). The rest of Patterns is untouched.

   Real data: Ivan's Garmin nights (test/fixtures/real/garmin-ivan-anon.json) and his real Hevy history
   (hevy-ivan-full-anon.csv), dates moved as in recovery-rule-real.test.js. The week ending 9 Nov 2026
   reads HRV 39 ms against 48 (a 30-night ln mean), "bad". The densest 12 days of the Hevy history,
   1–12 Mar 2026 (nine sessions), are moved to end on that day.

   The threshold itself (RCV_MIN.heavy 1.2, heavyAbs 15) is pinned by hand numbers: one bench-and-squat
   session at RIR 2 is 4 × 3.0 + 4 × 4.5 = 30 Load (S07), four a week is 120, so a week of 144 is
   1.2 × the usual and 24 over (heavy), 138 is 1.15 × and 18 over (not heavy — but it would be at 1.0).

     node test/recovery-usual-load.test.js                                                            */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..'), JS=path.join(ROOT,'public','js'), REAL=path.join(__dirname,'fixtures','real');
const IDX=fs.readFileSync(path.join(ROOT,'public','index.html'),'utf8');
const ALL=[...IDX.matchAll(/<script[^>]*src="js\/([^"]*)"/g)].map(m=>m[1]);
/* every core, domain and data file in the page's order, then the two screens under test */
const FILES=ALL.filter(f=>!/^ui\//.test(f)&&f!=='app.js').concat(['ui/screen-activities.js','ui/screen-garmin.js']);
const SRC=FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n');
const NAMES=[...new Set([...SRC.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];

function boot(y,m,d){
  const NOW=new Date(y,m-1,d,12,0,0).getTime();
  class FrozenDate extends Date{constructor(...a){a.length?super(...a):super(NOW)} static now(){return NOW}}
  const mem={};
  const ctx={console,Math,Date:FrozenDate,JSON,Object,Array,String,Number,Intl,Map,WeakMap,Set,isFinite,isNaN,parseFloat,parseInt,RegExp,Promise,Error,
    Blob,Response,Uint8Array,TextEncoder,TextDecoder,URL,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},
    navigator:{languages:['en-US'],onLine:true},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null,documentElement:{setAttribute(){},removeAttribute(){}}},
    window:{addEventListener(){}},location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},
    render(){},renderBg(){},toast(){},tr:s=>s,$:()=>null,sheet(){},closeSheet(){},uiInfoGlyph:()=>'',icon:()=>''};
  vm.createContext(ctx);
  vm.runInContext(SRC+'\n;globalThis.__x={'+NAMES.map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v}};',ctx);
  const X=ctx.__x; X.load(); return X;
}
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m?m+': ':'')+'got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const SHIFT=210, MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const addD=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const shiftCsv=s=>s.replace(/"(\d{1,2}) (\w{3}) (\d{4}), (\d\d:\d\d)"/g,(m,d,mo,y,hm)=>{
  const dt=new Date(Date.UTC(+y,MON.indexOf(mo),+d));dt.setUTCDate(dt.getUTCDate()+SHIFT);
  return'"'+dt.getUTCDate()+' '+MON[dt.getUTCMonth()]+' '+dt.getUTCFullYear()+', '+hm+'"'});
const RAW=fs.readFileSync(path.join(REAL,'hevy-ivan-full-anon.csv'),'utf8'), CSV=shiftCsv(RAW);
const G=JSON.parse(fs.readFileSync(path.join(REAL,'garmin-ivan-anon.json'),'utf8'));
const ACTS=G.acts.map((a,i)=>Object.assign({},a,{id:'g'+i,date:addD(a.date,SHIFT)}));
const DAYS={}; Object.keys(G.days).forEach(d=>DAYS[addD(d,SHIFT)]=JSON.parse(JSON.stringify(G.days[d])));
const until=(A,day)=>{A.ST.daily={};Object.keys(DAYS).filter(d=>d<=day).forEach(d=>A.ST.daily[d]=JSON.parse(JSON.stringify(DAYS[d])))};

const SAYS_LOAD=['heavy','sleepnotload','unexplained'];   // the three findings that name the week's load
const DAY='2026-11-09', FROM='2026-03-01', TO='2026-03-12';
const gap=Math.round((new Date(DAY+'T12:00:00Z')-new Date(TO+'T12:00:00Z'))/864e5);
/* The clock on the morning after DAY, the watch up to DAY, the real sessions picked by `keep`
   (dates in the shifted frame) moved by `gap` days. */
function scene(keep){
  const A=boot(2026,11,10); until(A,DAY); A.ST.activities=[];
  if(!A.importCommit([A.importInspect('workouts.csv',CSV)],{}))throw new Error('the real Hevy adapter refused the real file');
  A.ST.sessions=A.ST.sessions.filter(s=>keep(s.date)).map(s=>Object.assign({},s,{date:addD(s.date,gap),started:0}));
  return A;
}
function pre(A){
  const P=A.recoveryPeriod('week',0);
  is([P.from,P.to],['2026-11-03',DAY],'precondition: the week');
  const hv=A.rcvVals('hrv',P.from,P.to).map(x=>x.v), H=A.readPeriod('hrv',hv,P.from);
  is([H.lvl,Math.round(H.v),Math.round(H.base)],['bad',39,48],'precondition: the week reads HRV low');
  return P;
}
const loadDaysIn=(A,a,b)=>Object.keys(A.loadDays(a,b)).length;

t('a new lifter\'s first steady week is not called heavy: twelve days of training, and Patterns names no "usual" load',()=>{
  const A=scene(d=>d>=FROM&&d<=TO), P=pre(A);
  is(A.ST.sessions.length,9,'precondition: nine real sessions');
  is(A.ST.sessions.map(s=>s.date).sort()[0],addD(FROM,gap),'precondition: the first record twelve days back');
  ok(loadDaysIn(A,A.addDays(P.from,-28),A.addDays(P.from,-1))<28,'precondition: the 28 days before the week are not all history');
  const F=A.recoveryPatterns('week',0);
  ok(!F.some(x=>SAYS_LOAD.indexOf(x.id)>=0),F.map(x=>x.id+': '+x.t).join(' | '));
  ok(!F.some(x=>/usual \d/.test(x.t)),'a usual load was named: '+F.map(x=>x.t).join(' | '));
});
t('the same twelve days with the lifter\'s months of history behind them: the load is compared again',()=>{
  const A=scene(d=>d<=TO), P=pre(A);
  ok(A.ST.sessions.map(s=>s.date).sort()[0]<=A.addDays(P.from,-28),'precondition: history reaches back 28 days');
  const F=A.recoveryPatterns('week',0);
  ok(F.some(x=>SAYS_LOAD.indexOf(x.id)>=0),'the load finding went silent with a full history: '+F.map(x=>x.id).join(', '));
});
t('back after four weeks off: Patterns does not say "the load is your usual" against a usual of 0',()=>{
  /* the week itself, and the history from more than 28 days before it — nothing between */
  const A=scene(d=>(d>=addD(DAY,-gap-6)&&d<=TO)||d<addD(DAY,-gap-6-28)), P=pre(A);
  ok(A.ST.sessions.some(s=>s.date>=P.from),'precondition: sessions this week');
  is(loadDaysIn(A,A.addDays(P.from,-28),A.addDays(P.from,-1)),0,'precondition: four weeks with no load');
  ok(A.ST.sessions.map(s=>s.date).sort()[0]<A.addDays(P.from,-28),'precondition: older history');
  const F=A.recoveryPatterns('week',0);
  ok(!F.some(x=>SAYS_LOAD.indexOf(x.id)>=0),F.map(x=>x.id+': '+x.t).join(' | '));
});

/* ---------- the threshold, by hand ---------- */
function liftWeeks(A,thisWeek){
  const T=A.today(), id=n=>A.CAT.find(e=>e.name===n).id, D={};
  for(let i=40;i>=1;i--)D[A.addDays(T,-i)]=i<=7?{sleep:{total:440},hrv:37,rhr:60}:{sleep:{total:440},hrv:45,rhr:56};
  A.ST.daily=D; A.ST.activities=[]; A.ST.sessions=[];
  const S=n=>[...Array(n)].map(()=>({w:80,reps:10,rir:2,done:true,warm:false}));
  const lift=(d,bench,squat)=>A.ST.sessions.push({id:A.uid(),date:d,started:0,entries:[
    bench&&{exId:id('Bench Press'),sets:S(bench)},squat&&{exId:id('Back Squat'),sets:S(squat)}].filter(Boolean)});
  /* the four weeks before: four sessions each, on days 35, 33, 31, 29, 28, 26, … 8 days back */
  for(let w=0;w<4;w++)[0,2,4,6].forEach(o=>lift(A.addDays(T,-(35-7*w-o)),4,4));
  [7,5,3,1].forEach(i=>lift(A.addDays(T,-i),4,4));
  thisWeek(i=>A.addDays(T,-i),lift);
  const L=k=>{const o=A.loadDays(k[0],k[1]);return Math.round(Object.keys(o).reduce((s,d)=>s+o[d].total,0))};
  return{usual:L([A.addDays(T,-35),A.addDays(T,-8)])/4,week:L([A.addDays(T,-7),A.addDays(T,-1)])};
}
t('a week at 1.2 × the usual Load and 24 over is heavy: Load 144 a week against your usual 120',()=>{
  const A=boot(2025,10,26), n=liftWeeks(A,(d,lift)=>lift(d(6),2,4));   // + 2 × 3.0 + 4 × 4.5 = 24
  is([n.usual,n.week],[120,144],'precondition: the hand numbers');
  const F=A.recoveryPatterns('week',0);
  ok(F[0]&&F[0].id==='heavy'&&/^Load 144 a week against your usual 120/.test(F[0].t),F.map(x=>x.id+': '+x.t).join(' | '));
});
t('a week at 1.15 × the usual Load is not heavy, though it is 18 over: Load 138 against 120',()=>{
  const A=boot(2025,10,26), n=liftWeeks(A,(d,lift)=>lift(d(6),0,4));   // + 4 × 4.5 = 18
  is([n.usual,n.week],[120,138],'precondition: the hand numbers');
  const F=A.recoveryPatterns('week',0);
  ok(!F.some(x=>x.id==='heavy'),F.map(x=>x.id+': '+x.t).join(' | '));
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
