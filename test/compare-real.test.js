/* OVERHUMAN — the comparison rule on a whole training year (domain/compare.js)

   The data: a full Hevy export (test/fixtures/made/hevy-full.csv, 202 workouts,
   14 Apr 2025 – 26 Apr 2026) through the real import adapter, and a Garmin
   history (garmin.json). Only cmpPeriod() is asked; no screen is drawn.

   The expected numbers are worked by hand from the sessions listed in the
   comments (date, working sets) and the calendar. The weekly and
   monthly totals are first counted a second time here, from the CSV's own
   rows, so a change in the importer cannot move both sides at once.

   What the comparisons audit saw (15 Dec 2026), and what the rule says instead,
   each on a day of this year that has the same shape:
     Thu 8 Jan, 1 yr: a few days of a new month against the whole month before.
     Thu 8 Jan, 12 wk: a green rise — against an empty week (22 Dec had none).
     Tue 17 Feb, 12 wk: a Tuesday against a whole week, amber.
     Tue 13 Jan, 12 wk: one good week against one 22-set week, green.
     Tue 12 May, 12 wk: nothing logged for two weeks.

     node test/compare-real.test.js                                         */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..'), MADE=path.join(__dirname,'fixtures','made');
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

const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const addD=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const CSV=fs.readFileSync(path.join(MADE,'hevy-full.csv'),'utf8');

const A=boot();
ok(A.importCommit([A.importInspect('workouts.csv',CSV)],{}),'the Hevy adapter refused the file');
const SS=A.ST.sessions.filter(A.sessionCounted);
/* the series the screens will hand in: a session's working sets on its day */
const SETS=SS.map(s=>({date:s.date,v:A.countSets([s])}));

/* ---------- the totals counted a second time, from the CSV rows ----------
   A working set is a row that is not a warm-up, nor the timed "Warm Up"
   block (audit T6, 15 Dec: one in nearly every session, no muscle), and carries
   reps, seconds or kilometres. The import also sets aside five impossible rows (Chest
   Press, 59–71 reps, 5 Jun 2025, its `odd` list), two of them warm-ups. */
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
  if(r[col('exercise_title')]==='Warm Up')return;   // a timed block, part of the session, not a set (audit T6)
  if(!(+r[col('reps')]>0||+r[col('duration_seconds')]>0||+r[col('distance_km')]>0))return;
  const m=/(\d{1,2}) (\w{3}) (\d{4})/.exec(r[col('start_time')]);
  const d=m[3]+'-'+String(MON.indexOf(m[2])+1).padStart(2,'0')+'-'+m[1].padStart(2,'0');
  byDay[d]=(byDay[d]||0)+1;
});
const csvSum=(a,b)=>Object.keys(byDay).filter(d=>d>=a&&d<=b).reduce((s,d)=>s+byDay[d],0);

t('the weekly sets are the CSV\'s own rows',()=>{
  /* less the one timed Warm Up block of each session (T6): Monday → sets */
  const W={'2025-10-20':88,'2025-10-27':62,'2025-11-03':89,'2025-11-10':87,'2025-11-17':91,'2025-11-24':63,'2025-12-01':95,'2025-12-08':83,'2025-12-15':82,
    '2025-12-22':0,'2025-12-29':22,'2026-01-05':92,'2026-01-12':35,'2026-01-19':85,'2026-01-26':68,'2026-02-02':70,'2026-02-09':47,'2026-02-16':65,
    '2026-02-23':96,'2026-03-02':42,'2026-03-09':86,'2026-03-16':84,'2026-03-23':90,'2026-03-30':62,'2026-04-06':90,'2026-04-13':63,'2026-04-20':68};
  Object.keys(W).forEach(m=>is(csvSum(m,addD(m,6)),W[m],'week of '+m));
  /* and the app's series carries the same */
  Object.keys(W).forEach(m=>is(SETS.filter(p=>p.date>=m&&p.date<=addD(m,6)).reduce((s,p)=>s+p.v,0),W[m],'series, week of '+m));
  /* 2 Jun 2025: of the five impossible rows two are warm-ups (left out above anyway), three are working sets */
  is(csvSum('2025-06-02','2025-06-08'),116,'2 Jun 2025 in the CSV');
  is(SETS.filter(p=>p.date>='2025-06-02'&&p.date<='2025-06-08').reduce((s,p)=>s+p.v,0),113,'and without the three impossible working sets');
});

/* ---------- 8 Jan, 1 year ---------- */
t('8 Jan, 1 yr: January\'s 65 sets in 8 days are held against the first 8 days of the months before, never all of December',()=>{
  const c=A.cmpPeriod({series:SETS,period:'1y',unit:'sets',today:'2026-01-08'});
  is(csvSum('2025-12-01','2025-12-31'),260,'December in the CSV');
  is(c.last,{from:'2025-12-01',to:'2025-12-31',value:260},'the month judged is December, finished');
  is([c.soFar.days,c.soFar.of,c.soFar.value],[8,31,65],'January so far: 4 Jan 22, 5 Jan 24, 8 Jan 19');
  /* the 1st–8th of May…Dec 2025: May 22 + 23 + 22 + 24 = 91 | Jun 24 + 22 + 22 (25 less the three impossible) + 18 + 27 = 113 |
     Jul 15 + 24 + 27 + 19 = 85 | Aug 22 + 26 + 21 + 18 + 18 + 21 + 15 = 141 | Sep 21 + 21 + 24 + 25 + 17 = 108 |
     Oct 22 + 22 + 28 + 24 + 9 = 105 | Nov 23 + 15 + 27 + 24 = 89 | Dec 22 + 20 + 25 + 28 + 18 = 113 → 845 / 8 */
  is(c.soFar.sameN,8);near(c.soFar.sameDaysBefore,845/8);near(c.soFar.delta,65-845/8);
  /* December against the seven months before it, May–Nov 2025 (April is not whole):
     428 + 409 + 416 + 463 + 366 + 357 + 330 = 2769 */
  is(c.baseN,7);near(c.baseAvg,2769/7);near(c.delta,260-2769/7);
  near(c.avg,(2769+260)/8);
  is(c.tone,'neutral','sets are never coloured');
  ok(c.soFar.delta!==65-260&&c.delta!==65-260,'eight days against a whole month is back');
});

/* ---------- 8 Jan, 12 weeks ---------- */
t('8 Jan, 12 wk: the open week is "so far" against Mon–Thu, the empty week is left out, nothing is green',()=>{
  const c=A.cmpPeriod({series:SETS,period:'12w',unit:'sets',today:'2026-01-08'});
  is([c.from,c.to],['2025-10-20','2026-01-11']);
  /* finished weeks with data: 20 Oct 88, 62, 89, 87, 91, 63, 95, 83, 15 Dec 82, 29 Dec 22 = 762
     (22 Dec had none and is left out) */
  is(c.n,10);near(c.avg,762/10);
  is(c.last,{from:'2025-12-29',to:'2026-01-04',value:22});
  is(c.baseN,9);near(c.baseAvg,740/9,'762 − 22 over nine weeks');near(c.delta,22-740/9);
  /* Mon–Thu: 20 Oct 21+21 | 27 Oct 20+25 | 3 Nov 23+15+27 | 10 Nov 20+18 | 17 Nov 19+24 | 24 Nov 19+22 |
     1 Dec 22+20+25 | 8 Dec 18+19 | 15 Dec 23+15 | 29 Dec 0 (trained Sun 4 Jan) → 416 / 10 */
  is([c.soFar.days,c.soFar.value,c.soFar.sameN],[4,43,10]);near(c.soFar.sameDaysBefore,416/10);
  is(c.tone,'neutral');
  ok(!(c.last.value===43&&c.baseAvg===0)&&c.delta!==22,'"▲ 22 sets" against an empty week is back');
});

/* ---------- 17 Feb, 12 weeks ---------- */
t('17 Feb, 12 wk: a Tuesday\'s 42 sets against Mon–Tue of ten weeks, not against a whole 47-set week',()=>{
  const c=A.cmpPeriod({series:SETS,period:'12w',unit:'sets',today:'2026-02-17'});
  /* finished weeks 1 Dec 2025 – 9 Feb: 95, 83, 82, (none), 22, 92, 35, 85, 68, 70, 47 = 679 */
  is(c.n,10);near(c.avg,679/10);
  is(c.last,{from:'2026-02-09',to:'2026-02-15',value:47});
  near(c.baseAvg,632/9);near(c.delta,47-632/9);is(c.dir,'down');is(c.tone,'neutral');
  /* Mon–Tue: 1 Dec 22+20 | 8 Dec 18+19 | 15 Dec 23 | 29 Dec 0 | 5 Jan 24 | 12 Jan 0 | 19 Jan 18+22 |
     26 Jan 22+26 | 2 Feb 22 | 9 Feb 0 → 236 / 10 */
  is([c.soFar.days,c.soFar.value],[2,42]);near(c.soFar.sameDaysBefore,236/10);
  ok(c.soFar.sameDaysBefore!==47,'the part week was held against a whole one');
});
t('17 Jul, 1 yr: the months before tracking began are no baseline, so there is nothing to compare yet',()=>{
  const c=A.cmpPeriod({series:SETS,period:'1y',unit:'sets',today:'2025-07-17'});
  /* the first workout is Mon 14 Apr 2025: April 2025 is not wholly recorded. Left: May 428, Jun 409 */
  is(SS.map(s=>s.date).sort()[0],'2025-04-14');
  is(c.n,2);near(c.avg,418.5);is(c.last.value,409);
  is([c.baseN,c.delta],[0,null],'one month before June: under the floor of three');
  /* 1 Jul 15, 24, 27, 19, 24, 22, 25, 28, 20, 16, 23, 17 Jul 22 */
  is([c.soFar.days,c.soFar.value,c.soFar.sameN,c.soFar.sameDaysBefore],[17,265,2,null],'"265 sets so far", no comparison');
  const w=A.cmpSay(c,v=>v+' sets');
  is([w.vs,w.soFar],[null,'265 sets so far']);
});

/* ---------- 13 Jan and 12 May ---------- */
t('13 Jan, 12 wk: 92 sets against the average of nine weeks, not one 22-set week; 4 wk is too short to compare',()=>{
  const c=A.cmpPeriod({series:SETS,period:'12w',unit:'sets',today:'2026-01-13'});
  /* 27 Oct 62, 89, 87, 91, 63, 95, 83, 15 Dec 82, 29 Dec 22 → 674 / 9; then 5 Jan 92 */
  is(c.last,{from:'2026-01-05',to:'2026-01-11',value:92});
  is(c.baseN,9);near(c.baseAvg,674/9);near(c.delta,92-674/9);is(c.tone,'neutral');
  is(c.soFar,null,'nothing yet in the week of 12 Jan: no "0 so far"');
  const f=A.cmpPeriod({series:SETS,period:'4w',unit:'sets',today:'2026-01-13'});
  /* 29 Dec 22 and 5 Jan 92 finished (22 Dec had none): 92 against one week is under the floor */
  is([f.n,f.baseN,f.delta],[2,0,null]);near(f.avg,114/2);
});
t('12 May, 12 wk: the last week with training is 20 Apr, against the eight weeks with data before it',()=>{
  const c=A.cmpPeriod({series:SETS,period:'12w',unit:'sets',today:'2026-05-12'});
  /* window 23 Feb – 17 May; 23 Feb 96, 42, 86, 84, 90, 62, 90, 13 Apr 63 → 613 / 8; then 20 Apr 68 */
  is(c.last,{from:'2026-04-20',to:'2026-04-26',value:68});
  is(c.baseN,8);near(c.baseAvg,613/8);near(c.delta,68-613/8);
  is(c.soFar,null);
});

/* ---------- Garmin: a daily reading ---------- */
t('8 Jan, Garmin resting pulse (a mean) and steps: weeks with too few readings left out, steps never coloured',()=>{
  const days=JSON.parse(fs.readFileSync(path.join(MADE,'garmin.json'),'utf8')).days;
  /* the watch in a drawer for four days of one week: three readings are too few for a week's mean */
  ['2025-11-10','2025-11-11','2025-11-13','2025-11-14'].forEach(d=>{delete days[d].rhr});
  const rhr=Object.keys(days).filter(d=>days[d]&&days[d].rhr>0).map(d=>({date:d,v:days[d].rhr}));
  const c=A.cmpPeriod({series:rhr,period:'12w',unit:'bpm',agg:'mean',today:'2026-01-08'});
  /* worked here from the days, week by week: a week counts with 4 or more readings */
  const wk=[];for(let m='2025-10-20';m<'2026-01-05';m=addD(m,7)){
    const v=[];for(let i=0;i<7;i++){const d=addD(m,i);if(days[d]&&days[d].rhr>0)v.push(days[d].rhr)}
    if(v.length>=4)wk.push(v.reduce((a,b)=>a+b,0)/v.length)}
  is(wk.length,10,'of eleven finished weeks one has too few');
  const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
  is(c.n,wk.length);near(c.last.value,wk[wk.length-1]);near(c.baseAvg,mean(wk.slice(0,-1)));
  is(c.tone,'neutral','a pulse with no target or rule');
  /* Mon–Thu 5–8 Jan */
  const so=['2026-01-05','2026-01-06','2026-01-07','2026-01-08'].filter(d=>days[d]&&days[d].rhr>0).map(d=>days[d].rhr);
  near(c.soFar.value,mean(so));
  const steps=Object.keys(days).filter(d=>days[d]&&days[d].steps>0).map(d=>({date:d,v:days[d].steps}));
  const s=A.cmpPeriod({series:steps,period:'12w',unit:'steps',agg:'mean',today:'2026-01-08',target:{lo:8000}});
  ok(s&&s.last,'steps have a finished week');
  is(s.tone,'neutral','steps are never coloured, even against a target (Ivan)');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
