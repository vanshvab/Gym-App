/* OVERHUMAN — the comparison rule on Ivan's own history (domain/compare.js)

   Real data: the owner's full Hevy export (hevy-ivan-full-anon.csv, 145
   workouts) through the real import adapter, and his Garmin history
   (garmin-ivan-anon.json), both with their dates put back on the calendar
   (+210 days, the shift the anonymiser applied — test/fixtures/real/README.md).
   The clocks are the comparisons audit's (15 Dec 2026): Thu 3 Dec, Tue 17 Feb,
   Tue 27 Oct and Tue 15 Dec. Only cmpPeriod() is asked; no screen is drawn.

   The expected numbers are worked by hand from the sessions listed in the
   comments (date, working sets), the audit's weekly table — read off the
   screen the app drew, not off compare.js — and the calendar. The weekly and
   monthly totals are first counted a second time here, from the CSV's own
   rows, so a change in the importer cannot move both sides at once.

   What the audit saw, and what the rule says instead:
     3 Dec, 1 yr: "▼ 88 sets vs the month before" — 10 sets in 3 days of
       December against all 98 of November.
     3 Dec, 12 wk: "▲ 10 sets vs the week before", green — against an empty week.
     17 Feb, 12 wk: "20 sets ▼ 58 sets", amber — a Tuesday against a 78-set week.
     27 Oct, 12 wk: "60 sets ▲ 28 sets", green — against one 32-set week.

     node test/compare-real.test.js                                         */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..'), REAL=path.join(__dirname,'fixtures','real');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/private.js','core/lang.js',
  'domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js',
  'domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js',
  'domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js',
  'domain/training.js','domain/distribution.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
  'domain/import-formats.js','domain/imports.js','data/import.js','data/hevy.js','data/strings/cmp.js','domain/compare.js'];
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Set,Map,RegExp,Intl,isNaN,isFinite,Error,
    parseFloat,parseInt,render:()=>{},toast:()=>{},navigator:{languages:['en-GB']},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,'public','js',f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function|async function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST}};',ctx);
  return ctx.__api;
}
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m?m+': ':'')+'got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function near(a,b,m){if(a==null||b==null?a!==b:Math.abs(a-b)>1e-9)throw new Error((m?m+': ':'')+'got '+a+' want '+b)}

/* ---------- the dates put back ---------- */
const SHIFT=210, MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const addD=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const shiftCsv=s=>s.replace(/"(\d{1,2}) (\w{3}) (\d{4}), (\d\d:\d\d)"/g,(m,d,mo,y,hm)=>{
  const dt=new Date(Date.UTC(+y,MON.indexOf(mo),+d));dt.setUTCDate(dt.getUTCDate()+SHIFT);
  return'"'+dt.getUTCDate()+' '+MON[dt.getUTCMonth()]+' '+dt.getUTCFullYear()+', '+hm+'"'});
const CSV=shiftCsv(fs.readFileSync(path.join(REAL,'hevy-ivan-full-anon.csv'),'utf8'));

const A=boot();
ok(A.importCommit([A.importInspect('workouts.csv',CSV)],{}),'the real Hevy adapter refused the real file');
const SS=A.ST.sessions.filter(A.sessionCounted);
/* the series the screens will hand in: a session's working sets on its day */
const SETS=SS.map(s=>({date:s.date,v:A.countSets([s])}));

/* ---------- the totals counted a second time, from the CSV rows ----------
   A working set is a row that is not a warm-up and carries reps, seconds or
   kilometres. The import also sets aside five impossible rows (Machine Chest
   Press, 59–81 reps, 8 Dec 2025, its `odd` list), two of them warm-ups; the
   week of 8 Dec 2025 is checked without the other three. */
function csvRows(s){const out=[];let row=[],f='',q=false;
  for(let i=0;i<s.length;i++){const c=s[i];
    if(q){if(c==='"'&&s[i+1]==='"'){f+='"';i++}else if(c==='"')q=false;else f+=c}
    else if(c==='"')q=true;else if(c===','){row.push(f);f=''}else if(c==='\n'){row.push(f);out.push(row);row=[];f=''}else if(c!=='\r')f+=c}
  if(f||row.length){row.push(f);out.push(row)}return out}
const rows=csvRows(CSV), H=rows[0], col=n=>H.indexOf(n);
const byDay={};
rows.slice(1).forEach(r=>{
  if(r.length<H.length)return;
  if(r[col('set_type')]==='warmup')return;
  if(!(+r[col('reps')]>0||+r[col('duration_seconds')]>0||+r[col('distance_km')]>0))return;
  const m=/(\d{1,2}) (\w{3}) (\d{4})/.exec(r[col('start_time')]);
  const d=m[3]+'-'+String(MON.indexOf(m[2])+1).padStart(2,'0')+'-'+m[1].padStart(2,'0');
  byDay[d]=(byDay[d]||0)+1;
});
const csvSum=(a,b)=>Object.keys(byDay).filter(d=>d>=a&&d<=b).reduce((s,d)=>s+byDay[d],0);

t('the weekly sets of the audit\'s table are the CSV\'s own rows',()=>{
  /* the audit's table (read off the drawn trend): Monday → sets */
  const W={'2025-12-22':19,'2025-12-29':73,'2026-01-05':91,'2026-01-12':95,'2026-01-19':76,'2026-01-26':30,'2026-02-02':98,'2026-02-09':78,
    '2026-08-31':56,'2026-09-07':52,'2026-09-14':46,'2026-09-21':0,'2026-09-28':0,'2026-10-05':50,'2026-10-12':32,'2026-10-19':60,'2026-10-26':21,
    '2026-11-02':58,'2026-11-09':19,'2026-11-16':0,'2026-11-23':0,'2026-11-30':10};
  Object.keys(W).forEach(m=>is(csvSum(m,addD(m,6)),W[m],'week of '+m));
  /* and the app's series carries the same */
  Object.keys(W).forEach(m=>is(SETS.filter(p=>p.date>=m&&p.date<=addD(m,6)).reduce((s,p)=>s+p.v,0),W[m],'series, week of '+m));
  /* 8 Dec 2025: of the five impossible rows two are warm-ups (left out above anyway), three are working sets */
  is(csvSum('2025-12-08','2025-12-14')-3,102,'8 Dec 2025 without the three impossible working sets');
});

/* ---------- 3 Dec, 1 year ---------- */
t('3 Dec, 1 yr: December\'s 10 sets in 3 days are held against the first 3 days of the months before, never all of November',()=>{
  const c=A.cmpPeriod({series:SETS,period:'1y',unit:'sets',today:'2026-12-03'});
  is(csvSum('2026-11-01','2026-11-30'),98,'November in the CSV');
  is(c.last,{from:'2026-11-01',to:'2026-11-30',value:98},'the month judged is November, finished');
  is([c.soFar.days,c.soFar.of,c.soFar.value],[3,31,10],'December so far: 2 Dec, 10 sets');
  /* the 1st–3rd of Jan…Nov 2026: Jan 2 26 | Feb 2 24 + 3 18 = 42 | Mar 1 22 + 2 29 + 3 23 = 74 | Apr 1 29 |
     May 0 | Jun 1 19 + 2 22 = 41 | Jul 1 12 | Aug 1 22 | Sep 1 12 | Oct 0 | Nov 1 21 → 279 / 11 */
  is(c.soFar.sameN,11);near(c.soFar.sameDaysBefore,279/11);near(c.soFar.delta,10-279/11);
  /* November against the ten months before it, Jan–Oct 2026:
     318 + 280 + 547 + 426 + 273 + 265 + 255 + 180 + 128 + 142 = 2814 → 281.4 */
  is(c.baseN,10);near(c.baseAvg,281.4);near(c.delta,98-281.4);
  near(c.avg,(2814+98)/11);
  is(c.tone,'neutral','sets are never coloured');
  ok(c.soFar.delta!==10-98&&c.delta!==10-98,'the audit\'s −88 is back');
});

/* ---------- 3 Dec, 12 weeks ---------- */
t('3 Dec, 12 wk: the open week is "so far" against Mon–Thu, the empty weeks are left out, nothing is green',()=>{
  const c=A.cmpPeriod({series:SETS,period:'12w',unit:'sets',today:'2026-12-03'});
  is([c.from,c.to],['2026-09-14','2026-12-06']);
  /* finished weeks with data: 14 Sep 46, 5 Oct 50, 12 Oct 32, 19 Oct 60, 26 Oct 21, 2 Nov 58, 9 Nov 19
     (21, 28 Sep, 16 and 23 Nov had none and are left out) */
  is(c.n,7);near(c.avg,286/7);
  is(c.last,{from:'2026-11-09',to:'2026-11-15',value:19});
  is(c.baseN,6);near(c.baseAvg,267/6,'(46+50+32+60+21+58)/6');near(c.delta,19-44.5);
  /* Mon–Thu: 14 Sep: 16th 26 | 5 Oct: 6th 17 + 8th 16 | 12 Oct: 12th 16 | 19 Oct: 19th 15 + 20th 17 + 21st 12 |
     26 Oct: 0 (trained Sun 1 Nov) | 2 Nov: 4th 10 + 5th 14 | 9 Nov: 10th 9 + 11th 10 → 162 / 7 */
  is([c.soFar.days,c.soFar.value,c.soFar.sameN],[4,10,7]);near(c.soFar.sameDaysBefore,162/7);
  is(c.tone,'neutral');
  ok(!(c.last.value===10&&c.baseAvg===0),'"▲ 10 sets" against an empty week is back');
});

/* ---------- 17 Feb, 12 weeks and 1 year ---------- */
t('17 Feb, 12 wk: a Tuesday\'s 20 sets against Mon–Tue of eleven weeks, not against a whole 78-set week',()=>{
  const c=A.cmpPeriod({series:SETS,period:'12w',unit:'sets',today:'2026-02-17'});
  /* finished weeks 1 Dec 2025 – 9 Feb: 40, 102, 68, 19, 73, 91, 95, 76, 30, 98, 78 = 770 */
  is(c.n,11);near(c.avg,70);
  is(c.last,{from:'2026-02-09',to:'2026-02-15',value:78});
  near(c.baseAvg,692/10);near(c.delta,78-69.2);is(c.dir,'up');is(c.tone,'neutral');
  /* Mon–Tue: 1 Dec 0 | 8 Dec 22 | 15 Dec 17+28 | 22 Dec 0 | 29 Dec 31+16 | 5 Jan 19+25 | 12 Jan 25+18 | 19 Jan 22 |
     26 Jan 0 | 2 Feb 24+18 | 9 Feb 23 → 288 / 11 */
  is([c.soFar.days,c.soFar.value],[2,20]);near(c.soFar.sameDaysBefore,288/11);
  ok(c.soFar.sameDaysBefore!==78,'the part week was held against a whole one');
});
t('17 Feb, 1 yr: the months before tracking began are no baseline, so there is nothing to compare yet',()=>{
  const c=A.cmpPeriod({series:SETS,period:'1y',unit:'sets',today:'2026-02-17'});
  /* the first workout is Thu 27 Nov 2025: November 2025 is not wholly recorded. Left: Dec 276, Jan 318 */
  is(SS.map(s=>s.date).sort()[0],'2025-11-27');
  is(c.n,2);near(c.avg,297);is(c.last.value,318);
  is([c.baseN,c.delta],[0,null],'one month before January: under the floor of three');
  is([c.soFar.days,c.soFar.value,c.soFar.sameN,c.soFar.sameDaysBefore],[17,196,2,null],'"196 sets so far", no comparison');
  const w=A.cmpSay(c,v=>v+' sets');
  is([w.vs,w.soFar],[null,'196 sets so far']);
});

/* ---------- 27 Oct and 15 Dec ---------- */
t('27 Oct, 12 wk: 60 sets against the average of seven weeks, not one 32-set week; 4 wk is too short to compare',()=>{
  const c=A.cmpPeriod({series:SETS,period:'12w',unit:'sets',today:'2026-10-27'});
  /* 10 Aug 65, 17 Aug 34, 31 Aug 56, 7 Sep 52, 14 Sep 46, 5 Oct 50, 12 Oct 32 → 335 / 7; then 19 Oct 60 */
  is(csvSum('2026-08-10','2026-08-16'),65);is(csvSum('2026-08-17','2026-08-23'),34);
  is(c.last,{from:'2026-10-19',to:'2026-10-25',value:60});
  is(c.baseN,7);near(c.baseAvg,335/7);near(c.delta,60-335/7);is(c.tone,'neutral');
  is(c.soFar,null,'nothing yet in the week of 26 Oct: no "0 so far"');
  const f=A.cmpPeriod({series:SETS,period:'4w',unit:'sets',today:'2026-10-27'});
  /* 5, 12, 19 Oct finished: 60 against two weeks is under the floor */
  is([f.n,f.baseN,f.delta],[3,0,null]);near(f.avg,142/3);
});
t('15 Dec, 12 wk: the last week with training is 30 Nov, against the six weeks with data before it',()=>{
  const c=A.cmpPeriod({series:SETS,period:'12w',unit:'sets',today:'2026-12-15'});
  /* window 28 Sep – 20 Dec; 5 Oct 50, 12 Oct 32, 19 Oct 60, 26 Oct 21, 2 Nov 58, 9 Nov 19 → 240 / 6; then 30 Nov 10 */
  is(c.last,{from:'2026-11-30',to:'2026-12-06',value:10});
  is(c.baseN,6);near(c.baseAvg,40);near(c.delta,-30);
  is(c.soFar,null);
});

/* ---------- Garmin: a daily reading ---------- */
t('3 Dec, Garmin resting pulse (a mean) and steps: weeks with too few readings left out, steps never coloured',()=>{
  const G=JSON.parse(fs.readFileSync(path.join(REAL,'garmin-ivan-anon.json'),'utf8'));
  const days={};Object.keys(G.days).forEach(k=>{days[addD(k,SHIFT)]=G.days[k]});
  const rhr=Object.keys(days).filter(d=>days[d]&&days[d].rhr>0).map(d=>({date:d,v:days[d].rhr}));
  const c=A.cmpPeriod({series:rhr,period:'12w',unit:'bpm',agg:'mean',today:'2026-12-03'});
  /* worked here from the days, week by week: a week counts with 4 or more readings */
  const wk=[];for(let m='2026-09-14';m<'2026-11-30';m=addD(m,7)){
    const v=[];for(let i=0;i<7;i++){const d=addD(m,i);if(days[d]&&days[d].rhr>0)v.push(days[d].rhr)}
    if(v.length>=4)wk.push(v.reduce((a,b)=>a+b,0)/v.length)}
  ok(wk.length>=4,'the fixture has '+wk.length+' full weeks');
  const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
  is(c.n,wk.length);near(c.last.value,wk[wk.length-1]);near(c.baseAvg,mean(wk.slice(0,-1)));
  is(c.tone,'neutral','a pulse with no target or rule');
  /* Mon–Thu 30 Nov – 3 Dec, the last days the export holds */
  const so=['2026-11-30','2026-12-01','2026-12-02','2026-12-03'].filter(d=>days[d]&&days[d].rhr>0).map(d=>days[d].rhr);
  near(c.soFar.value,mean(so));
  const steps=Object.keys(days).filter(d=>days[d]&&days[d].steps>0).map(d=>({date:d,v:days[d].steps}));
  const s=A.cmpPeriod({series:steps,period:'12w',unit:'steps',agg:'mean',today:'2026-12-03',target:{lo:8000}});
  ok(s&&s.last,'steps have a finished week');
  is(s.tone,'neutral','steps are never coloured, even against a target (Ivan)');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
