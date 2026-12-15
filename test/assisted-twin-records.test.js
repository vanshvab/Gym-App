/* OVERHUMAN — records read the right way round, and every entry of a movement in a session

   Ivan, 15 Dec: «Чи всі данні рахуються вірно. Чи вся статистика правильна і зрозуміла» and
   «По всіх неточностях і помилках - треба все виправити». The statistics audit found two of
   them in the records (domain/records.js, training.js, meso.js):

   T1 — what Ivan saw: Assisted Pull Up, "Real best 20 kg × 8", a "New record" toast on it and
   "Estimated max ~1.9 kg". On an assisted machine the logged weight is the HELP, so 20 kg was
   the most help, the weakest set of its day. Worked by hand from
   test/fixtures/real/hevy-ivan-full-anon.csv, "Pull Up (Assisted)", working sets only:
     3 May 2025  13.6 × 10, 13.6 × 10, 13.6 × 10
     12 May      13.6 × 10, 13.6 × 10, 13.6 × 9
     20 May      13.6 × 8,  13.6 × 9,  13.6 × 10
     10 Jun      13.6 × 9,  13.6 × 8,  20 × 8
   · real best = least help, then more reps, then the first day: 13.6 × 10, 3 May 2025.
   · rep records 8, 9, 10: 13.6 kg each, first done (for at least that many reps) 3 May 2025.
   · 20 × 8 on 10 Jun is no record: 13.6 × 8 was done on 20 May with less help. 10 Jun sets
     nothing new.
   · estimate, with the one weigh-in near these days (88 kg, 13 May 2025, hevy-measures-anon.csv;
     the lifter's whole weight on the bar, BWF 1): load = 88 − help, Epley with no reserve logged.
       13.6 × 10: 74.4 × 40/30 = 99.2 kg   → help 88 − 99.2 < 0, shown as 0
       13.6 × 9:  74.4 × 39/30 = 96.72     13.6 × 8: 74.4 × 38/30 = 94.24
       20 × 8:    68 × 38/30   = 86.13     → help 1.87 (the "~1.9 kg" Ivan was shown)
     The least help is from 13.6 × 10; of its three equal days the latest, 20 May 2025, is quoted.
     ~0 kg: one rep would need no help.
   · best single set: the least help, then more reps — 13.6 × 10, not 20 × 8.
   · the month report (month.js monthPRs: the month's best per rep count against everything
     outside the month). June 2025 is 10 Jun alone: least help for 8 reps 13.6, for 9 reps 13.6;
     outside June 13.6 × 8 (20 May) and 13.6 × 9 (12 May) — not less, so June has no record
     of it (it listed "20 kg × 8"). May 2025: 10 reps were never done outside May, so 13.6 × 10,
     first on 3 May, is the record; 8 and 9 reps were matched (13.6) in June, so they are not.

   T10 — what Ivan saw: Seated Cable Row on the exercise page left out half of some sessions.
   Two Hevy titles, "Seated Cable Row - V Grip (Cable)" and "Seated Cable Row - Bar Wide Grip",
   then landed on one movement, and the page read only the first entry. Ivan, 15 Dec: «Це так
   само і ми робимо. Тобто ми орієнтуємося на Ніппарда і RP» — a grip is an exercise of its own
   for records and progression: the wide grip is Wide Grip Cable Row (the catalogue's variant of
   Seated Cable Row), and both still count the same muscles for volume. 15 Sep 2025, by hand
   (RIR = 10 − RPE):
     V Grip    79 × 9 @RPE 10, 66 × 12 @RPE 8
     Bar Wide  80 × 8 @RPE 9, 66 × 12 @RPE 9, 66 × 12 @RPE 8
   · Seated Cable Row: 2 working sets, 9 + 12 = 21 reps, 79·9 + 66·12 = 711 + 792 = 1503 kg;
     top 79 × 9 at 0 in reserve, 79 × (1 + 9/30) = 102.7 (66 × 12 at 2 = 96.8).
   · Wide Grip Cable Row: 3 sets, 8 + 12 + 12 = 32 reps, 640 + 792 + 792 = 2224 kg;
     top 80 × 8 at 1, 80 × (1 + 9/30) = 104.0.
   · the record check: 79 × 10 on 23 Sep 2025 (V Grip) IS a 10-rep record of Seated Cable Row —
     no V Grip set before it reached 79 kg for 10 reps (the 80 × 10 of 7 Jul, 14 Jul and 6 Sep
     2025 were the wide grip, another exercise now).
   · September 2025 by month, from the file: V Grip 6 sets 55 reps; Bar Wide Grip 9 sets 88 reps.

     node test/assisted-twin-records.test.js                                                   */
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
const FX=path.join(__dirname,'fixtures','real');
const CSV=fs.readFileSync(path.join(FX,'hevy-ivan-full-anon.csv'),'utf8');
A.hevyImport(CSV);
A.measureImport(fs.readFileSync(path.join(FX,'hevy-measures-anon.csv'),'utf8'));

const AP='s_assisted_pull_up', ROW='s_seated_cable_row';
const sessOn=(d,id)=>A.ST.sessions.find(s=>s.date===d&&s.entries.some(e=>e.exId===id));

t('precondition: the assisted pull-up is an assisted movement, its four days are in, 88 kg weigh-in near them',()=>{
  ok(A.exAsst(AP)===1,'exAsst');
  ['2025-05-03','2025-05-12','2025-05-20','2025-06-10'].forEach(d=>ok(sessOn(d,AP),'missing '+d));
  ok(A.bwOn('2025-06-10')===88&&A.bwOn('2025-05-03')===88,'weigh-in '+A.bwOn('2025-06-10'));
});
t('Assisted Pull Up: the real best is the least help, 13.6 kg × 10 on 3 May 2025, not 20 kg × 8',()=>{
  const r=A.liftBests(AP,'2025-06-30').real;
  ok(r&&r.w===13.6&&r.reps===10&&r.date==='2025-05-03',JSON.stringify(r));
});
t('Assisted Pull Up: rep records are the least help for 8, 9 and 10 reps — 13.6 kg, first on 3 May 2025',()=>{
  const p=A.liftBests(AP,'2025-06-30').reps;
  [8,9,10].forEach(n=>ok(p[n]&&p[n].w===13.6&&p[n].date==='2025-05-03',n+': '+JSON.stringify(p[n])));
  ok(Object.keys(p).length===3,JSON.stringify(p));
});
t('Assisted Pull Up: 20 kg × 8 on 10 Jun 2025 is no "New record" toast; 10 Jun sets nothing new',()=>{
  const s=sessOn('2025-06-10',AP), en=s.entries.find(e=>e.exId===AP), sets=A.workSets(en);
  const big=sets.find(x=>x.w===20&&x.reps===8);
  ok(big,'20 × 8 missing');
  ok(A.isPR(AP,big,s.id)===false,'isPR(20 × 8) says record');
  sets.forEach(x=>ok(A.isPR(AP,x,s.id)===false,'isPR '+x.w+' × '+x.reps));
  ok(A.liftNewBests(AP,s).length===0,JSON.stringify(A.liftNewBests(AP,s)));
});
t('Assisted Pull Up: less help than before for the same reps is a record',()=>{
  /* against the real history: 12 kg of help for 10 reps would beat 13.6 × 10; 14 kg would not */
  ok(A.isPR(AP,{w:12,reps:10,done:true},'none')===true,'12 × 10');
  ok(A.isPR(AP,{w:14,reps:10,done:true},'none')===false,'14 × 10');
});
t('Assisted Pull Up: the estimate is the least help one rep would need — ~0 kg from 13.6 × 10 (20 May), not ~1.9 kg',()=>{
  const e=A.liftBests(AP,'2025-06-30').est;
  ok(e&&e.kg===0&&e.w===13.6&&e.reps===10&&e.date==='2025-05-20',JSON.stringify(e));
});
t('Assisted Pull Up: the best single set is 13.6 kg × 10',()=>{
  const P=A.prs(AP);
  ok(/^13\.6 /.test(P.bsvS)&&/ 10$/.test(P.bsvS),P.bsvS);
  ok(P.byReps[8]===13.6&&P.byReps[9]===13.6&&P.byReps[10]===13.6,JSON.stringify(P.byReps));
});
t('the June 2025 month report lists no assisted pull-up record; May 2025 lists 13.6 kg × 10 (3 May)',()=>{
  const jun=A.monthPRs('2025-06').filter(p=>p.id===AP), may=A.monthPRs('2025-05').filter(p=>p.id===AP);
  ok(jun.length===0,'June: '+JSON.stringify(jun));
  ok(may.length===1&&may[0].w===13.6&&may[0].reps===10&&may[0].date==='2025-05-03','May: '+JSON.stringify(may));
});
t('bench press is unchanged: the heaviest is still the best (125 × 1, 18 Dec 2025)',()=>{
  const r=A.liftBests('s_bench_press','2026-02-12').real;
  ok(r&&r.w===125&&r.reps===1&&r.date==='2025-12-18',JSON.stringify(r));
});

const WIDE='s_wide_grip_cable_row';
t('precondition: 15 Sep 2025 holds each grip once — Seated Cable Row (V Grip) and Wide Grip Cable Row',()=>{
  const s=sessOn('2025-09-15',ROW);
  ok(s&&s.entries.filter(e=>e.exId===ROW).length===1&&s.entries.filter(e=>e.exId===WIDE).length===1,
    'entries '+JSON.stringify(s&&s.entries.map(e=>e.exId)));
});
t('both grips count the same muscles for volume',()=>{
  const r=A.CAT.find(e=>e.id===ROW), w=A.CAT.find(e=>e.id===WIDE);
  ok(JSON.stringify([r.pri,r.sec])===JSON.stringify([w.pri,w.sec]),JSON.stringify([r.pri,r.sec,w.pri,w.sec]));
});
t('Seated Cable Row, 15 Sep 2025 on the exercise page: the V Grip alone, 2 sets, 21 reps, 1503 kg, top 79 × 9 ~102.7',()=>{
  const r=A.exTrend(ROW,400).find(x=>x.date==='2025-09-15');
  ok(r&&r.sets===2&&r.repsTot===21&&r.vol===1503&&r.w===79&&r.reps===9&&near(r.e1rm,102.7,0.05),JSON.stringify(r));
});
t('Wide Grip Cable Row, 15 Sep 2025: 3 sets, 32 reps, 2224 kg, top 80 × 8 ~104',()=>{
  const r=A.exTrend(WIDE,400).find(x=>x.date==='2025-09-15');
  ok(r&&r.sets===3&&r.repsTot===32&&r.vol===2224&&r.w===80&&r.reps===8&&near(r.e1rm,104),JSON.stringify(r));
});
t('Seated Cable Row, 15 Sep 2025: the chart point is read without the reserve, 79 × 9 → 79 × 39/30 = 102.7',()=>{
  /* every point of this lift's chart is read that way, some of its sessions have none logged (audit T8, wave 2) */
  const r=A.exTrend(ROW,400).find(x=>x.date==='2025-09-15');
  ok(r&&r.e1bare===true&&r.e1c===102.7,'chart '+JSON.stringify(r));
});
t('Seated Cable Row: 79 × 10 on 23 Sep 2025 is a record — the 80 × 10 sets were the wide grip',()=>{
  const s=sessOn('2025-09-23',ROW), x=s.entries.filter(e=>e.exId===ROW).flatMap(e=>A.workSets(e)).find(x=>x.w===79&&x.reps===10);
  ok(x,'79 × 10 missing');
  ok(A.isPR(ROW,x,s.id)===true,'isPR says no record');
});
t('Seated Cable Row: last time\'s numbers are the V Grip\'s — after 15 Sep 2025 the top is 79 × 9 of 2 sets',()=>{
  const all=A.ST.sessions;
  try{
    A.ST.sessions=all.filter(s=>s.date<='2025-09-15');
    const p=A.lastPerf(ROW);
    ok(p&&p.date==='2025-09-15'&&p.top&&p.top.w===79&&p.top.reps===9,JSON.stringify(p&&p.top));
    ok(A.workSets(p.entry).length===2,'sets '+A.workSets(p.entry).length);
  }finally{A.ST.sessions=all}
});
t('September 2025 by month: each grip its own working sets (V 6 / 55, wide 9 / 88)',()=>{
  /* counted from the file, independently: each title, not warm-ups, in September 2025 */
  const count=re=>{const l=CSV.split('\n').slice(1).filter(x=>re.test(x)&&/ Sep 2025,/.test(x)&&/,normal,/.test(x));
    return[l.length,l.reduce((a,x)=>a+(+x.split(',normal,')[1].split(',')[1]),0)]};
  const now=new Date(), n=(now.getFullYear()-2025)*12+now.getMonth()-8+1;
  [[ROW,/Seated Cable Row - V Grip \(Cable\)/,[6,55]],[WIDE,/Seated Cable Row - Bar Wide Grip/,[9,88]]].forEach(([id,re,want])=>{
    const c=count(re), row=A.exSeries(id,'month',n).find(r=>r.a==='2025-09-01');
    ok(JSON.stringify(c)===JSON.stringify(want),'file '+JSON.stringify(c));
    ok(row&&row.sets===c[0]&&row.reps===c[1],id+' '+JSON.stringify(row)+' want '+c);
  });
});
t('an entry read as one is a copy: the stored session is untouched',()=>{
  const s=sessOn('2025-09-15',ROW), before=JSON.stringify(s);
  A.exTrend(ROW,400);A.prs(ROW);A.exEntryOf(s,ROW);
  ok(JSON.stringify(s)===before,'the session changed');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
