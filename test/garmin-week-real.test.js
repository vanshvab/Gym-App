/* OVERHUMAN — the watch's data on Ivan's own history: the week card and Body Battery

   Real data: the owner's full Hevy export (hevy-ivan-full-anon.csv) through the real
   import adapter, and his Garmin history (garmin-ivan-anon.json), both put back on the
   calendar (+210 days, the shift the anonymiser applied — test/fixtures/real/README.md).
   The clock is frozen at Sunday 26 Oct 2025, the day of the statistics audit (15 Dec 2026).

   F1. Analytics › Overall › This week read "Strength 0 · Cardio 12 · Cardio time 5.3 h".
   The week Mon 20 – Sun 26 Oct 2025 holds, from the fixture (dates −210 d: 24–30 Mar 2025):
     eleven rides: 12.7 + 25.4 + 14.4 + 23.6 + 13.2 + 14.1 + 14.6 + 13.8 + 26.9 + 13.4 + 24.4
                   = 196.5 min = 3.275 h → "3.3 h";
     one strength session from the watch, Thu 23 Oct, 121.5 min, on a day Hevy has nothing;
     no Hevy session that week (counted a second time below from the CSV's own dates).
   Right: Strength 1 · Cardio 11 · 3.3 h. The 121.5 min (318 − 196.5) were the 2 h of 5.3.

   F3. A pushed day ({hi, lo}, no waking value) wiped the archive's waking value for the
   same date. 26 Oct 2025 in the archive: bb {hi 35, lo 5, wake 35} (fixture 2025-03-30).

     node test/garmin-week-real.test.js                                              */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..'), JS=path.join(ROOT,'public','js'), REAL=path.join(__dirname,'fixtures','real');
const IDX=fs.readFileSync(path.join(ROOT,'public','index.html'),'utf8');
const ALL=[...IDX.matchAll(/<script[^>]*src="js\/([^"]*)"/g)].map(m=>m[1]);
/* every core, domain and data file in the page's order, then the two screens under test */
const FILES=ALL.filter(f=>!/^ui\//.test(f)&&f!=='app.js').concat(['ui/screen-activities.js','ui/screen-garmin.js']);
const SRC=FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n');
const NAMES=[...new Set([...SRC.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];

const NOW=new Date(2025,9,26,12,0,0).getTime();                    // Sun 26 Oct 2025, noon local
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

/* ---------- the dates put back ---------- */
const SHIFT=210, MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const addD=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const shiftCsv=s=>s.replace(/"(\d{1,2}) (\w{3}) (\d{4}), (\d\d:\d\d)"/g,(m,d,mo,y,hm)=>{
  const dt=new Date(Date.UTC(+y,MON.indexOf(mo),+d));dt.setUTCDate(dt.getUTCDate()+SHIFT);
  return'"'+dt.getUTCDate()+' '+MON[dt.getUTCMonth()]+' '+dt.getUTCFullYear()+', '+hm+'"'});
const RAW=fs.readFileSync(path.join(REAL,'hevy-ivan-full-anon.csv'),'utf8'), CSV=shiftCsv(RAW);
const G=JSON.parse(fs.readFileSync(path.join(REAL,'garmin-ivan-anon.json'),'utf8'));
const ACTS=G.acts.map((a,i)=>Object.assign({},a,{id:'g'+i,date:addD(a.date,SHIFT)}));
const DAYS={}; Object.keys(G.days).forEach(d=>DAYS[addD(d,SHIFT)]=JSON.parse(JSON.stringify(G.days[d])));

/* The CSV's own start dates in the week, read without the importer: none. */
t('precondition: Hevy has no workout from 20 to 26 Oct 2025',()=>{
  const inWeek=[...CSV.matchAll(/"(\d{1,2}) Oct 2025, \d\d:\d\d"/g)].map(m=>+m[1]).filter(d=>d>=20&&d<=26);
  is(inWeek.length,0);
});

const A=boot();
if(!A.importCommit([A.importInspect('workouts.csv',CSV)],{}))throw new Error('the real Hevy adapter refused the real file');
A.ST.activities=ACTS;
t('a watch strength session on a day Hevy also logged is still counted once, by Hevy',()=>{
  /* Hevy's own session days with a watch strength session the same day: the card counts the Hevy one. */
  const both=A.ST.sessions.filter(A.sessionCounted).map(s=>s.date).filter(d=>ACTS.some(a=>a.type==='strength'&&a.date===d));
  if(!both.length)throw new Error('ASSUMPTION BROKEN: no day with both');
  const d=both[0], all=A.actsIn(d,A.addDays(d,1));
  is(all.filter(a=>a.type==='strength').length,0,d);
});

/* the state as it stood that Sunday: nothing recorded after it */
A.ST.sessions=A.ST.sessions.filter(s=>s.date<='2025-10-26');
A.ST.activities=ACTS.filter(a=>a.date<='2025-10-26'); A.ST.daily=DAYS;

t('26 Oct 2025, This week: a watch strength session with no Hevy session that day is Strength, not Cardio — 1 · 11 · 3.3 h',()=>{
  is(A.today(),'2025-10-26','the frozen clock');
  const w=A.actWeek(1)[0];
  is([w.ws,w.st,w.n,Math.round(w.dur*10)/10],['2025-10-20',1,11,196.5],'the week');
  const h=A.actWeekCard();
  const num=[...h.matchAll(/<b class="num">([^<]*)/g)].map(m=>m[1]);
  /* the cardio time with its units (clarity U17): 196.5 min = 3 h 16.5 min → "3 h 17 min" */
  is(num.slice(0,3),['1','11','3 h 17 min'],'Strength · Cardio · Cardio time on the card');
});

t('26 Oct 2025: a pushed Body Battery without the waking value keeps the archive\'s 35',()=>{
  is(A.ST.daily['2025-10-26'].bb,{hi:35,lo:5,wake:35},'the archive');
  A.garminApply([{kind:'stress',source:'garmin_starter',date:'2025-10-26',data:{stress:30,bb:{hi:36,lo:5}}}]);
  is(A.ST.daily['2025-10-26'].bb,{hi:36,lo:5,wake:35},'after the push');
  const r=A.recoveryRead('2025-10-26').metrics.find(m=>m.k==='bb');
  is(r&&r.v,35,'the Body Battery row reads it');
});

console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
