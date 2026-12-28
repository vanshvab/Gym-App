/* OVERHUMAN — the watch's data beside the gym log: the week card and Body Battery

   The data: a Hevy export (hevy-full.csv) through the import adapter, and a watch history
   (garmin.json), both in test/fixtures/made. The clock is frozen at Sunday 28 Dec 2025.

   F1. Analytics › Overall › This week counted a watch strength session as cardio.
   The week Mon 22 – Sun 28 Dec 2025 holds, read off the file:
     eleven rides: 27 + 14 + 14.3 + 18 + 32 + 30.2 + 34.6 + 29.9 + 37.1 + 18.9 + 33.5
                   = 289.5 min = 4 h 49.5 min;
     one strength session from the watch, Thu 25 Dec, 82.7 min, on a day Hevy has nothing;
     no Hevy session that week (counted a second time below from the CSV's own dates).
   Right: Strength 1 · Cardio 11 · 4 h 50 min, and not 12 · 6 h 12 min.

   F3. A pushed day ({hi, lo}, no waking value) wiped the archive's waking value for the
   same date. 27 Dec 2025 in the archive: bb {hi 52, lo 8, wake 52}.

     node test/garmin-week-real.test.js                                              */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..'), JS=path.join(ROOT,'public','js'), MADE=path.join(__dirname,'fixtures','made');
const IDX=fs.readFileSync(path.join(ROOT,'public','index.html'),'utf8');
const ALL=[...IDX.matchAll(/<script[^>]*src="js\/([^"]*)"/g)].map(m=>m[1]);
/* every core, domain and data file in the page's order, then the two screens under test */
const FILES=ALL.filter(f=>!/^ui\//.test(f)&&f!=='app.js').concat(['ui/screen-activities.js','ui/screen-garmin.js']);
const SRC=FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n');
const NAMES=[...new Set([...SRC.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];

const NOW=new Date(2025,11,28,12,0,0).getTime();                    // Sun 28 Dec 2025, noon local
class FrozenDate extends Date{constructor(...a){a.length?super(...a):super(NOW)} static now(){return NOW}}
function boot(){
  const mem={};
  const ctx={console,Math,Date:FrozenDate,JSON,Object,Array,String,Number,Intl,Map,WeakMap,Set,isFinite,isNaN,parseFloat,parseInt,RegExp,Promise,Error,
    Blob,Response,Uint8Array,TextEncoder,TextDecoder,URL,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},
    navigator:{languages:['en-US'],onLine:true},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null,documentElement:{setAttribute(){},removeAttribute(){}}},
    window:{addEventListener(){}},location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},
    render(){},renderBg(){},toast(){},tr:s=>s,$:()=>null,sheet(){},closeSheet(){}};
  vm.createContext(ctx);
  vm.runInContext(SRC+'\n;globalThis.__x={'+NAMES.map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v}};',ctx);
  const X=ctx.__x; X.load(); return X;
}
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m?m+': ':'')+'got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* ---------- the two files ---------- */
const addD=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const CSV=fs.readFileSync(path.join(MADE,'hevy-full.csv'),'utf8');
const G=JSON.parse(fs.readFileSync(path.join(MADE,'garmin.json'),'utf8'));
const ACTS=G.acts.map((a,i)=>Object.assign({},a,{id:'g'+i,date:a.date}));
const DAYS={}; Object.keys(G.days).forEach(d=>DAYS[d]=JSON.parse(JSON.stringify(G.days[d])));

/* The CSV's own start dates in the week, read without the importer: none. */
t('precondition: Hevy has no workout from 22 to 28 Dec 2025',()=>{
  const inWeek=[...CSV.matchAll(/"(\d{1,2}) Dec 2025, \d\d:\d\d"/g)].map(m=>+m[1]).filter(d=>d>=22&&d<=28);
  is(inWeek.length,0);
});

const A=boot();
if(!A.importCommit([A.importInspect('workouts.csv',CSV)],{}))throw new Error('the Hevy adapter refused the file');
A.ST.activities=ACTS;
t('a watch strength session on a day Hevy also logged is still counted once, by Hevy',()=>{
  /* Hevy's own session days with a watch strength session the same day: the card counts the Hevy one. */
  const both=A.ST.sessions.filter(A.sessionCounted).map(s=>s.date).filter(d=>ACTS.some(a=>a.type==='strength'&&a.date===d));
  if(!both.length)throw new Error('ASSUMPTION BROKEN: no day with both');
  const d=both[0], all=A.actsIn(d,A.addDays(d,1));
  is(all.filter(a=>a.type==='strength').length,0,d);
});

/* the state as it stood that Sunday: nothing recorded after it */
A.ST.sessions=A.ST.sessions.filter(s=>s.date<='2025-12-28');
A.ST.activities=ACTS.filter(a=>a.date<='2025-12-28'); A.ST.daily=DAYS;

t('28 Dec 2025, This week: a watch strength session with no Hevy session that day is Strength, not Cardio — 1 · 11 · 4 h 50 min',()=>{
  is(A.today(),'2025-12-28','the frozen clock');
  const w=A.actWeek(1)[0];
  is([w.ws,w.st,w.n,Math.round(w.dur*10)/10],['2025-12-22',1,11,289.5],'the week');
  const h=A.actWeekCard();
  const num=[...h.matchAll(/<b class="num">([^<]*)/g)].map(m=>m[1]);
  /* the cardio time with its units (clarity U17): 289.5 min = 4 h 49.5 min → "4 h 50 min" */
  is(num.slice(0,3),['1','11','4 h 50 min'],'Strength · Cardio · Cardio time on the card');
});

t('27 Dec 2025: a pushed Body Battery without the waking value keeps the archive\'s 52',()=>{
  is(A.ST.daily['2025-12-27'].bb,{hi:52,lo:8,wake:52},'the archive');
  A.garminApply([{kind:'stress',source:'garmin_starter',date:'2025-12-27',data:{stress:30,bb:{hi:54,lo:8}}}]);
  is(A.ST.daily['2025-12-27'].bb,{hi:54,lo:8,wake:52},'after the push');
  const r=A.recoveryRead('2025-12-27').metrics.find(m=>m.k==='bb');
  is(r&&r.v,52,'the Body Battery row reads it');
});

console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
