/* OVERHUMAN — real best and estimated max, two numbers kept apart (Ivan, 14 Dec, via the coordinator)

   What Ivan saw: one "1RM" field mixed what he lifted with what the formula guessed. Every lift
   now has two answers from one selector, liftBests(exId, asOf), read by the exercise page,
   Analytics and the session summary:
     · real best — the heaviest set as logged, and the heaviest weight done for at least N reps,
       each with the day it was first done;
     · estimated max — the best Epley estimate (RIR counted) over sets of 10 reps or fewer in the
       6 weeks up to the lifter's latest session of that lift, with the set it came from.
   A target ("a 127.5–130 single is within reach") only when that estimate is recent (its latest
   session in the 6 weeks before today) and above the real best: lower end the midpoint of the two
   rounded up to 2.5 kg, upper end the estimate rounded down to 2.5 kg, shown only if above the best.

   Worked by hand from test/fixtures/real/hevy-ivan-full-anon.csv (Bench Press (Barbell), every
   non-warm-up row, RIR = 10 − RPE where logged, else 0):
     as of 2026-02-12 — real best 125 × 1 (2025-12-18); reps ≥ 2: 120 (2025-05-20); ≥ 5: 110
       (2025-12-18); ≥ 8: 100 (2025-08-15). Window 2026-01-01…02-12, reps ≤ 10: 100 × 9 on 8 and
       11 Feb, 100 × 39/30 = 130.0 — the later one is quoted, 11 Feb. 130 − 125 = +5. Target
       (125 + 130)/2 = 127.5 → 127.5 … 130.
     as of 2026-05-07 — window 2026-03-26…05-06: best 100 × 7 on 29 Mar, 100 × 37/30 = 123.33,
       below 125: no target.
     as of 2025-08-10 — window 2025-06-29…08-07: 90 × 12 on 7 Aug would read 90 × 42/30 = 126.0,
       but Epley is no longer a fair chart above 10 reps; the estimate is 100 × 6 the same day,
       100 × 36/30 = 120.0. Real best then 120 × 2 (2025-05-20): no target (not above).

   Deadlift (Barbell), one session in the file, 28 Dec 2025: real best 170 × 2; estimate 160 × 5,
     160 × 35/30 = 186.67. On 5 Jan 2026 that is recent: target (170 + 186.67)/2 = 178.33 → 180,
     186.67 → 185: a 180–185 single. On 14 Dec 2026 it is almost a year old: shown, no target.

   Overhead Cable Extension, 12 Feb 2026 (the coordinator's question): 64 × 10 at 2 in reserve on
     12 Jan is a 12-rep max and stays out; within 31 Dec…11 Feb the sets of 10 or fewer, reserve
     counted: 64 × 10 on 2 Feb (no reserve logged) 64 × 40/30 = 85.33 is the best (54 × 9 = 70.2,
     64 × 8 = 81.07). An isolation lift gets no "single within reach" line.

     node test/lift-bests.test.js                                                             */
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
const near=(a,b)=>Math.abs(a-b)<0.005;
A.hevyImport(fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8'));
const BENCH='s_bench_press';
const B=d=>A.liftBests(BENCH,d);

t('real best on 12 Feb 2026 is the 125 kg single of 18 Dec 2025, as logged',()=>{
  const r=B('2026-02-12').real;
  ok(r&&r.w===125&&r.reps===1&&r.date==='2025-12-18',JSON.stringify(r));
});
t('rep records are the heaviest weight done for at least N reps, dated the first time',()=>{
  const p=B('2026-02-12').reps;
  const want={1:[125,'2025-12-18'],2:[120,'2025-05-20'],5:[110,'2025-12-18'],8:[100,'2025-08-15']};
  Object.keys(want).forEach(n=>ok(p[n]&&p[n].w===want[n][0]&&p[n].date===want[n][1],n+': '+JSON.stringify(p[n])));
});
t('estimate on 12 Feb 2026 is ~130 kg from 100 × 9 on 11 Feb, +5 kg above the real best',()=>{
  const e=B('2026-02-12').est;
  ok(e&&near(e.kg,130)&&e.w===100&&e.reps===9&&e.date==='2026-02-11',JSON.stringify(e));
  ok(near(e.above,5)&&e.recent===true,JSON.stringify(e));
});
t('the target on 12 Feb 2026 is a 127.5–130 kg single',()=>{
  const g=B('2026-02-12').target;
  ok(g&&g.lo===127.5&&g.hi===130,JSON.stringify(g));
});
t('7 May 2026: the estimate is the recent 123.3 (100 × 7, 29 Mar), below the best, so no target',()=>{
  const b=B('2026-05-07');
  ok(b.est&&near(b.est.kg,100*37/30)&&b.est.date==='2026-03-29',JSON.stringify(b.est));
  ok(b.target==null,JSON.stringify(b.target));
});
t('a set above 10 reps never feeds the estimate: 10 Aug 2025 reads 120.0 (100 × 6), not 126.0 (90 × 12)',()=>{
  const b=B('2025-08-10');
  ok(b.est&&near(b.est.kg,120)&&b.est.reps===6,JSON.stringify(b.est));
  ok(b.real.w===120&&b.real.reps===2&&b.target==null,JSON.stringify(b));
});
t('a year on there is no estimate now, only the day the lift was last done, and no target',()=>{
  const b=B('2026-12-14');
  ok(b.est===null&&b.last&&b.target==null,JSON.stringify(b));
});
t('deadlift on 5 Jan 2026: ~186.7 from 160 × 5 the week before, a 180–185 single within reach',()=>{
  const b=A.liftBests('s_deadlift','2026-01-05');
  ok(b.real.w===170&&b.real.reps===2&&near(b.est.kg,160*35/30)&&b.est.reps===5,JSON.stringify(b));
  ok(b.target&&b.target.lo===180&&b.target.hi===185,JSON.stringify(b.target));
});
t('the same deadlift a year later: no estimate now (last done 28 Dec 2025), no target; the best single stays',()=>{
  const b=A.liftBests('s_deadlift','2026-12-14');
  ok(b.est===null&&b.last==='2025-12-28'&&b.target==null&&b.best&&Math.abs(b.best.kg-160*35/30)<0.05,JSON.stringify(b));
});
t('the 18 Dec 2025 session set a real record: the 125 kg single beat 120 × 2',()=>{
  const s=A.ST.sessions.find(x=>x.date==='2025-12-18'&&x.entries.some(e=>e.exId===BENCH));
  const n=A.liftNewBests(BENCH,s);
  ok(n.some(r=>r.kind==='top'&&r.w===125&&r.reps===1),JSON.stringify(n));
});
t('11 Feb 2026 repeated 8 Feb\'s 100 × 9: equalling a record is not a new one',()=>{
  const s=A.ST.sessions.find(x=>x.date==='2026-02-11'&&x.entries.some(e=>e.exId===BENCH));
  const n=A.liftNewBests(BENCH,s);
  ok(n.length===0,JSON.stringify(n));
});
t('an estimate never makes a record: a session whose sets are all below the real best sets none',()=>{
  const s=A.ST.sessions.find(x=>x.date==='2026-01-22'&&x.entries.some(e=>e.exId===BENCH));
  ok(A.liftBests(BENCH,'2026-01-22').est.kg>125,'precondition: estimate above the best that day');
  ok(!A.liftNewBests(BENCH,s).some(r=>r.kind==='top'),JSON.stringify(A.liftNewBests(BENCH,s)));
});
t('cable extension on 12 Feb 2026: ~85.3 from 64 × 10 on 2 Feb — not 89.6 from 64 × 10 with 2 in reserve',()=>{
  const b=A.liftBests('s_overhead_cable_extension','2026-02-12');
  ok(b.est&&near(b.est.kg,64*40/30)&&b.est.date==='2026-02-02',JSON.stringify(b.est));
  ok(b.real.w===64&&b.real.reps===14,JSON.stringify(b.real));
});
t('an isolation lift gets no single to aim for, however far the estimate sits above',()=>{
  const b=A.liftBests('s_overhead_cable_extension','2026-02-12');
  ok(b.est.recent&&b.est.above>0&&b.target==null,JSON.stringify(b.target));
});
t('a lift never done has no real best and no estimate',()=>{
  const b=A.liftBests('no_such_lift','2026-02-12');
  ok(b.real==null&&b.est==null&&b.target==null,JSON.stringify(b));
});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
