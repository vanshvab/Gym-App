/* OVERHUMAN — records read the right way round, and every entry of a movement in a session
   Ivan, 15 Dec: «По всіх неточностях і помилках - треба все виправити». The statistics audit found two of
   them in the records (domain/records.js, training.js, meso.js):
   T1 — Assisted Pull Up read its weakest set as "Real best", with a "New record" toast on it and an estimated max of
   a few kilograms. On an assisted machine the logged weight is the HELP, so the most help is the weakest set.
   Worked by hand from test/fixtures/made/hevy-full.csv, "Pull Up (Assisted)", working sets only:
     8 May 2025  16 × 9, 16 × 10, 16 × 9
     15 May      16 × 10, 16 × 9, 16 × 8
     22 May      16 × 8,  16 × 9,  16 × 10
     19 Jun      16 × 9,  16 × 8,  22.5 × 8
   · real best = least help, then more reps, then the first day: 16 × 10, 8 May 2025.
   · rep records 8, 9, 10: 16 kg each, first done (for at least that many reps) 8 May 2025.
   · 22.5 × 8 on 19 Jun is no record: 16 × 8 was done on 15 May with less help. 19 Jun sets
     nothing new.
   · estimate, with the weigh-in nearest each day (76.8 kg on 11 May, 78.9 kg on 2 Jul 2025, hevy-measures.csv;
     the lifter's whole weight on the bar, BWF 1): load = weight − help, Epley with no reserve logged.
       16 × 10: 60.8 × 40/30 = 81.07 kg   → help 76.8 − 81.07 < 0, shown as 0
       16 × 9:  60.8 × 39/30 = 79.04      16 × 8: 60.8 × 38/30 = 77.01
       22.5 × 8: 56.4 × 38/30 = 71.44     → help 7.46 (what the page used to show)
     The least help is from 16 × 10; of its three equal days the latest, 22 May 2025, is quoted.
     ~0 kg: one rep would need no help.
   · best single set: the least help, then more reps — 16 × 10, not 22.5 × 8.
   · the month report (month.js monthPRs: the month's best per rep count against everything
     outside the month). June 2025 is 19 Jun alone: least help for 8 reps 16, for 9 reps 16;
     outside June 16 × 8 and 16 × 9 (May) — not less, so June has no record of it. May 2025: 10 reps
     were never done outside May, so 16 × 10, first on 8 May, is the record; 8 and 9 reps were
     matched (16) in June, so they are not.
   T10 — Seated Cable Row on the exercise page left out half of some sessions.
   Two Hevy titles, "Seated Cable Row - V Grip (Cable)" and "Seated Cable Row - Bar Wide Grip",
   are one movement, and many sessions hold both; the page, its chart, the record check and last
   time's numbers read only the first. 8 Sep 2025, by hand (RIR = 10 − RPE):
     V Grip    71 × 8 @RPE 10, 57 × 13 @RPE 8
     Bar Wide  72 × 7 @RPE 9, 57 × 13 @RPE 9, 57 × 11 @RPE 8
   · 5 working sets, 8 + 13 + 7 + 13 + 11 = 52 reps,
     tonnage 71·8 + 57·13 + 72·7 + 57·13 + 57·11 = 568 + 741 + 504 + 741 + 627 = 3181 kg.
   · top set by estimated max: 72 × 7 at 1 in reserve, 72 × (1 + 8/30) = 91.2
     (71 × 8 at 0 = 89.93; 57 × 13 at 2 = 85.5; 57 × 13 at 1 = 83.6; 57 × 11 at 2 = 81.7).
   · the record check: 71 × 9 on 15 Sep 2025 (V Grip) is no record — 72 × 9 was done with the
     Bar Wide Grip on 14 Jul 2025.
   · September 2025 by month: every working set of both titles that month (counted from the file
     here, independently of the app).*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..'), JS=path.join(ROOT,'public','js');
const IDX=fs.readFileSync(path.join(ROOT,'public','index.html'),'utf8');
const FILES=[...IDX.matchAll(/<script[^>]*src="js\/([^"]*)"/g)].map(m=>m[1]).filter(f=>!/^ui\//.test(f)&&f!=='app.js');
const SRC=FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n');
const NAMES=[...new Set([...SRC.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];
const mem={}, ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,Map,WeakMap,Set,isFinite,isNaN,parseFloat,parseInt,RegExp,Promise,
  Blob,Response,Uint8Array,btoa,atob,URL,TextEncoder,TextDecoder,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},
  navigator:{languages:['en-US'],onLine:true},localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
  document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null,documentElement:{setAttribute(){},removeAttribute(){}}},
  window:{addEventListener(){}},location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},
  render(){},renderBg(){},toast(){},tr:s=>s,$:()=>null,sheet(){},closeSheet(){},fetch:async()=>{throw new Error('offline')}};
vm.createContext(ctx);
vm.runInContext(SRC+'\n;globalThis.__x={'+NAMES.map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST}};',ctx);
const A=ctx.__x;
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const near=(a,b,d)=>Math.abs(a-b)<(d||0.005);
const FX=path.join(__dirname,'fixtures','real'), MADE=path.join(__dirname,'fixtures','made');
const CSV=fs.readFileSync(path.join(MADE,'hevy-full.csv'),'utf8');
A.hevyImport(CSV);
A.measureImport(fs.readFileSync(path.join(MADE,'hevy-measures.csv'),'utf8'));

const AP='s_assisted_pull_up', ROW='s_seated_cable_row';
const sessOn=(d,id)=>A.ST.sessions.find(s=>s.date===d&&s.entries.some(e=>e.exId===id));

t('precondition: the assisted pull-up is an assisted movement, its four days are in, a weigh-in near them',()=>{
  ok(A.exAsst(AP)===1,'exAsst');
  ['2025-05-08','2025-05-15','2025-05-22','2025-06-19'].forEach(d=>ok(sessOn(d,AP),'missing '+d));
  ok(A.bwOn('2025-06-19')===78.9&&A.bwOn('2025-05-08')===76.8,'weigh-in '+A.bwOn('2025-06-19'));
});
t('Assisted Pull Up: the real best is the least help, 16 kg × 10 on 8 May 2025, not 22.5 kg × 8',()=>{
  const r=A.liftBests(AP,'2025-06-30').real;
  ok(r&&r.w===16&&r.reps===10&&r.date==='2025-05-08',JSON.stringify(r));
});
t('Assisted Pull Up: rep records are the least help for 8, 9 and 10 reps — 16 kg, first on 8 May 2025',()=>{
  const p=A.liftBests(AP,'2025-06-30').reps;
  [8,9,10].forEach(n=>ok(p[n]&&p[n].w===16&&p[n].date==='2025-05-08',n+': '+JSON.stringify(p[n])));
  ok(Object.keys(p).length===3,JSON.stringify(p));
});
t('Assisted Pull Up: 22.5 kg × 8 on 19 Jun 2025 is no "New record" toast; 19 Jun sets nothing new',()=>{
  const s=sessOn('2025-06-19',AP), en=s.entries.find(e=>e.exId===AP), sets=A.workSets(en);
  const big=sets.find(x=>x.w===22.5&&x.reps===8);
  ok(big,'22.5 × 8 missing');
  ok(A.isPR(AP,big,s.id)===false,'isPR(22.5 × 8) says record');
  sets.forEach(x=>ok(A.isPR(AP,x,s.id)===false,'isPR '+x.w+' × '+x.reps));
  ok(A.liftNewBests(AP,s).length===0,JSON.stringify(A.liftNewBests(AP,s)));
});
t('Assisted Pull Up: less help than before for the same reps is a record',()=>{
  /* against the history: 14 kg of help for 10 reps would beat 16 × 10; 17 kg would not */
  ok(A.isPR(AP,{w:14,reps:10,done:true},'none')===true,'14 × 10');
  ok(A.isPR(AP,{w:17,reps:10,done:true},'none')===false,'17 × 10');
});
t('Assisted Pull Up: the estimate is the least help one rep would need — ~0 kg from 16 × 10 (22 May), not ~7.5 kg',()=>{
  const e=A.liftBests(AP,'2025-06-30').est;
  ok(e&&e.kg===0&&e.w===16&&e.reps===10&&e.date==='2025-05-22',JSON.stringify(e));
});
t('Assisted Pull Up: the best single set is 16 kg × 10',()=>{
  const P=A.prs(AP);
  ok(/^16 /.test(P.bsvS)&&/ 10$/.test(P.bsvS),P.bsvS);
  ok(P.byReps[8]===16&&P.byReps[9]===16&&P.byReps[10]===16,JSON.stringify(P.byReps));
});
t('the June 2025 month report lists no assisted pull-up record; May 2025 lists 16 kg × 10 (8 May)',()=>{
  const jun=A.monthPRs('2025-06').filter(p=>p.id===AP), may=A.monthPRs('2025-05').filter(p=>p.id===AP);
  ok(jun.length===0,'June: '+JSON.stringify(jun));
  ok(may.length===1&&may[0].w===16&&may[0].reps===10&&may[0].date==='2025-05-08','May: '+JSON.stringify(may));
});
t('bench press is unchanged: the heaviest is still the best (97.5 × 1, 16 Mar 2026)',()=>{
  const r=A.liftBests('s_bench_press','2026-04-14').real;
  ok(r&&r.w===97.5&&r.reps===1&&r.date==='2026-03-16',JSON.stringify(r));
});

t('precondition: 8 Sep 2025 holds the seated cable row twice (V Grip and Bar Wide Grip)',()=>{
  const s=sessOn('2025-09-08',ROW);
  ok(s&&s.entries.filter(e=>e.exId===ROW).length===2,'entries '+(s&&s.entries.filter(e=>e.exId===ROW).length));
});
t('Seated Cable Row, 8 Sep 2025 on the exercise page: 5 sets, 52 reps, 3181 kg — both grips',()=>{
  const r=A.exTrend(ROW,400).find(x=>x.date==='2025-09-08');
  ok(r&&r.sets===5&&r.repsTot===52&&r.vol===3181,JSON.stringify(r));
});
t('Seated Cable Row, 8 Sep 2025: the top set is 72 × 7 of the wide grip, ~91.2 kg',()=>{
  const r=A.exTrend(ROW,400).find(x=>x.date==='2025-09-08');
  ok(r&&r.w===72&&r.reps===7&&near(r.e1rm,91.2),JSON.stringify(r));
  /* The chart point is read without the reserve, as every point of this lift's chart is
     (some of its sessions have none logged; audit T8, wave 2): 71 × 8 → 71 × 38/30 = 89.9,
     above 72 × 7 → 72 × 37/30 = 88.8. */
  ok(r.e1bare===true&&r.e1c===89.9,'chart '+r.e1c);
});
t('Seated Cable Row: 71 × 9 on 15 Sep 2025 is no record — 72 × 9 was done with the wide grip',()=>{
  const s=sessOn('2025-09-15',ROW), x=s.entries.filter(e=>e.exId===ROW).flatMap(e=>A.workSets(e)).find(x=>x.w===71&&x.reps===9);
  ok(x,'71 × 9 missing');
  ok(A.isPR(ROW,x,s.id)===false,'isPR says record');
});
t('Seated Cable Row: last time\'s numbers read both grips — after 8 Sep 2025 the top is 72 × 7',()=>{
  const all=A.ST.sessions;
  try{
    A.ST.sessions=all.filter(s=>s.date<='2025-09-08');
    const p=A.lastPerf(ROW);
    ok(p&&p.date==='2025-09-08'&&p.top&&p.top.w===72&&p.top.reps===7,JSON.stringify(p&&p.top));
    ok(A.workSets(p.entry).length===5,'sets '+A.workSets(p.entry).length);
  }finally{A.ST.sessions=all}
});
t('Seated Cable Row, September 2025 by month: every working set of both grips',()=>{
  /* counted from the file, independently: both titles, not warm-ups, in September 2025 */
  const lines=CSV.split('\n').slice(1).filter(l=>/Seated Cable Row - (V Grip \(Cable\)|Bar Wide Grip)/.test(l)&&/ Sep 2025,/.test(l)&&/,normal,/.test(l));
  const reps=lines.reduce((a,l)=>{const m=l.split(',normal,')[1].split(',');return a+(+m[1])},0);
  const now=new Date(), n=(now.getFullYear()-2025)*12+now.getMonth()-8+1;
  const row=A.exSeries(ROW,'month',n).find(r=>r.a==='2025-09-01');
  ok(lines.length>=10,'precondition: '+lines.length+' sets in the file');
  ok(row&&row.sets===lines.length&&row.reps===reps,JSON.stringify(row)+' want '+lines.length+' sets, '+reps+' reps');
});
t('an entry read as one is a copy: the stored session is untouched',()=>{
  const s=sessOn('2025-09-08',ROW), before=JSON.stringify(s);
  A.exTrend(ROW,400);A.prs(ROW);A.exEntryOf(s,ROW);
  ok(JSON.stringify(s)===before,'the session changed');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
