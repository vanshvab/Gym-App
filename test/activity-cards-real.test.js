/* OVERHUMAN — the activity cards on Ivan's own history (audit of 15 Dec 2026)

   Ivan, 15 Dec: «Чи вся статистика правильна і зрозуміла», «Всі неточності чи помилки
   теж виправити по всіх аналізах». The audit found (health/findings.md, clarity):
   F10  Triathlon · 90 days in Ukrainian on the English screen, "3 разів", swim in km.
   F15  "Steps a day" under "This week" was the last 7 days, today's unfinished count in it.
   U25  A week with nothing: a row of zeros.
   F16  "Pace" for km/h; a snowboard day's speed with the lift time in it.
   U17  "27:18" beside a date reads as a time of day.
   latent  "Recent" trusted the stored order of the activities.

     node test/activity-cards-real.test.js                                          */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..'), JS=path.join(ROOT,'public','js'), REAL=path.join(__dirname,'fixtures','real');
const IDX=fs.readFileSync(path.join(ROOT,'public','index.html'),'utf8');
const ALL=[...IDX.matchAll(/<script[^>]*src="js\/([^"]*)"/g)].map(m=>m[1]);
/* every core, domain and data file in the page's order, then the two screens under test */
const FILES=ALL.filter(f=>!/^ui\//.test(f)&&f!=='app.js').concat(['ui/sport-hue.js','ui/screen-activities.js','ui/screen-garmin.js']);
const SRC=FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n');
const NAMES=[...new Set([...SRC.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];

let LANG='en-US';
function boot(y,m,d,lang){
  LANG=lang||'en-US';
  const NOW=new Date(y,m-1,d,12,0,0).getTime();
  class FrozenDate extends Date{constructor(...a){a.length?super(...a):super(NOW)} static now(){return NOW}}
  const mem={};
  const ctx={console,Math,Date:FrozenDate,JSON,Object,Array,String,Number,Intl,Map,WeakMap,Set,isFinite,isNaN,parseFloat,parseInt,RegExp,Promise,Error,
    Blob,Response,Uint8Array,TextEncoder,TextDecoder,URL,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},
    navigator:{languages:[LANG],onLine:true},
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
const until=(A,day)=>{A.ST.daily={};Object.keys(DAYS).filter(d=>d<=day).forEach(d=>A.ST.daily[d]=JSON.parse(JSON.stringify(DAYS[d])))};

/* ---------- the cards ---------- */
const CYR=/[Ѐ-ӿ]/;
t('Triathlon · 90 days on 11 Dec 2025 was Ukrainian in English and said "3 разів": now English, 3 times, swim in metres',()=>{
  /* by hand (Python on the fixture, dates + 210): 12 Sep – 11 Dec 2025 — swim 3 × 1.66 km = 1 660 m,
     bike 85, run 6 (27.13 km) */
  const A=boot(2025,12,11); A.ST.activities=ACTS.slice();
  const h=A.triCard().replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
  ok(!CYR.test(h),'no Ukrainian in the English card: '+h);
  ok(/Triathlon · 90 days/.test(h),h);
  ok(/1,660 m 3 times/.test(h),'swim in metres, counted: '+h);
  ok(/27\.1 km 6 times/.test(h),'run: '+h);
  ok(/85 times/.test(h),'bike: '+h);
  ok(/All three disciplines covered in 90 days\./.test(h),h);
  const U=boot(2025,12,11,'uk-UA'); U.ST.activities=ACTS.slice();
  const u=U.triCard().replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
  ok(/3 рази/.test(u)&&/6 разів/.test(u)&&/85 разів/.test(u),'Ukrainian plural (3 рази, 6 разів, 85 разів): '+u);
  ok(!/3 разів/.test(u),u);
});
t('Steps a day under "This week" were the last 7 days with today\'s unfinished count: now the 7 finished days, and it says so',()=>{
  /* by hand: 26 Nov – 2 Dec 2026 steps 5673 7660 5844 1056 1657 8359 6999 → 5321.1 (with 3 Dec instead: 5290) */
  const A=boot(2026,12,3); until(A,'2026-12-03'); A.ST.activities=ACTS.filter(a=>a.date<='2026-12-03');
  const h=A.actWeekCard();
  const txt=h.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
  ok(/Steps a day, last 7 days 5,321/.test(txt),txt);
});
t('a week with nothing in it was "Strength 0 · Cardio 0 · Cardio time 0h": now one line',()=>{
  /* Monday 30 Nov 2026: no session and no activity yet (fixture: nothing on 30 Nov) */
  const A=boot(2026,11,30); until(A,'2026-11-30'); A.ST.activities=ACTS.filter(a=>a.date<='2026-11-30'); A.ST.sessions=[];
  const txt=A.actWeekCard().replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
  ok(/Nothing yet this week/.test(txt),txt);
  ok(!/\b0\b/.test(txt.replace(/Steps a day, last 7 days [\d,]+/,'')),'no zeros: '+txt);
});
t('the activity sheet said "Pace 10.5 km/h" for a ride and gave a snowboard day a speed with the lifts in it',()=>{
  const A=boot(2026,12,3);
  /* real rows: a ride of 4.8 km in 27.3 min → 10.549 km/h; a run of 2.67 km in 27.3 min → 613.5 s/km = 10:13;
     a snowboard day of 42.52 km in 166.9 min (lifts included) → no speed at all */
  const bike=ACTS.find(a=>a.type==='bike'&&a.dist===4.8&&a.dur===27.3), run=ACTS.find(a=>a.type==='run'&&a.dist===2.67&&a.dur===27.3),
        sb=ACTS.find(a=>a.type==='snowboard'&&a.dist===42.52);
  ok(bike&&run&&sb,'the three real rows are in the fixture');
  is([A.paceKind(bike),A.paceOf(bike)],['speed','10.5 km/h']);
  is([A.paceKind(run),A.paceOf(run)],['pace','10:13 /km']);
  is([A.paceKind(sb),A.paceOf(sb)],['','']);
});
t('a duration beside a date read as a clock time ("10 May · 27:18"): now with its units',()=>{
  const A=boot(2026,12,3);
  /* 27.3 min = 27 min 18 s; 64 min = 1 h 04 min; 196.5 min = 3 h 16.5 → 3 h 17 min; 59.9 min = 59 min 54 s → 1 h 00;
     in the sheet a snowboard day of 166.9 min = 2 h 46 min 54 s → 2 h 47 min (seconds only under an hour) */
  is([A.actTime(27.3),A.actTime(27.3,1),A.actTime(64),A.actTime(196.5),A.actTime(59.9),A.actTime(166.9,1)],
     ['27 min','27 min 18 s','1 h 04 min','3 h 17 min','1 h 00 min','2 h 47 min']);
  const U=boot(2026,12,3,'uk-UA');
  is([U.actTime(27.3),U.actTime(64)],['27 хв','1 год 04 хв']);
});
t('"Recent" took the first five of the stored list: after a merge the newest come first anyway',()=>{
  const A=boot(2026,12,3); A.ST.activities=ACTS.slice().reverse();      // oldest first, as a merge can leave it
  const r=A.sportActs(A.ST.activities,'bike').slice(0,5).map(a=>a.date);
  const want=ACTS.filter(a=>a.type==='bike'||a.type==='spin').map(a=>a.date).sort().reverse().slice(0,5);
  is(r,want);
  is(A.actsSorted()[0].date,ACTS.map(a=>a.date).sort().reverse()[0]);
});

console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
