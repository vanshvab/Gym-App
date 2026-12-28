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

   Worked by hand from test/fixtures/made/hevy-full.csv (Bench Press (Barbell), every
   non-warm-up row, RIR = 10 − RPE where logged, else 0):
     as of 2026-04-14 — real best 97.5 × 1 (2026-03-16); reps ≥ 2: 90 (2025-05-19); ≥ 4: 85
       (2025-05-12); ≥ 8: 82.5 (2026-04-06). Window 2026-03-02…04-13, reps ≤ 10: 82.5 × 9 on 6 and
       13 Apr, 82.5 × 39/30 = 107.25 — the later one is quoted, 13 Apr. 107.25 − 97.5 = +9.75. Target
       (97.5 + 107.25)/2 = 102.375 → 102.5 … 107.25 → 105.
     as of 2026-03-31 — window 2026-02-16…03-30: the single itself, 97.5 (82.5 × 5 on 23 Mar reads 96.25,
       80 × 6 on 30 Mar 96.0): not above the best, no target.
     as of 2025-05-14 — window to 05-12: 70 × 13 on 12 May would read 70 × 43/30 = 100.33,
       but Epley is no longer a fair chart above 10 reps; the estimate is 85 × 4 the same day,
       85 × 34/30 = 96.33. Real best then 85 × 4. Target (85 + 96.33)/2 = 90.67 → 92.5, 96.33 → 95.
   Deadlift (Barbell), one session in the file, 6 Feb 2026: real best 127.5 × 2; estimate 120 × 5,
     120 × 35/30 = 140. On 14 Feb 2026 that is recent: target (127.5 + 140)/2 = 133.75 → 135,
     140: a 135–140 single. On 14 Dec 2026 it is most of a year old: shown, no target.
   Overhead Cable Extension, 16 Dec 2025: 32.5 × 10 at 2 in reserve on
     1 Dec is a 12-rep max and stays out; within 3 Nov…15 Dec the sets of 10 or fewer, reserve
     counted: 32.5 × 9 on 17 Nov and on 15 Dec (no reserve logged) 32.5 × 39/30 = 42.25 is the best, the later
     quoted.
   Skull Crusher, 2 Aug 2025: within 20 Jun…1 Aug the sets of 10 or fewer, reserve
     counted: 35 × 7 at 1 in reserve on 1 Aug, 35 × 38/30 = 44.33, is the best (32.5 × 9 on 11 Jul reads 42.25). An isolation lift gets no "single within reach" line.
*/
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
A.hevyImport(fs.readFileSync(path.join(__dirname,'fixtures','made','hevy-full.csv'),'utf8'));
const BENCH='s_bench_press';
const B=d=>A.liftBests(BENCH,d);

t('real best on 14 Apr 2026 is the 97.5 kg single of 16 Mar 2026, as logged',()=>{
  const r=B('2026-04-14').real;
  ok(r&&r.w===97.5&&r.reps===1&&r.date==='2026-03-16',JSON.stringify(r));
});
t('rep records are the heaviest weight done for at least N reps, dated the first time',()=>{
  const p=B('2026-04-14').reps;
  const want={1:[97.5,'2026-03-16'],2:[90,'2025-05-19'],4:[85,'2025-05-12'],8:[82.5,'2026-04-06']};
  Object.keys(want).forEach(n=>ok(p[n]&&p[n].w===want[n][0]&&p[n].date===want[n][1],n+': '+JSON.stringify(p[n])));
});
t('estimate on 14 Apr 2026 is ~107.25 kg from 82.5 × 9 on 13 Apr, +9.75 kg above the real best',()=>{
  const e=B('2026-04-14').est;
  ok(e&&near(e.kg,107.25)&&e.w===82.5&&e.reps===9&&e.date==='2026-04-13',JSON.stringify(e));
  ok(near(e.above,9.75)&&e.recent===true,JSON.stringify(e));
});
t('the target on 14 Apr 2026 is a 102.5–105 kg single',()=>{
  const g=B('2026-04-14').target;
  ok(g&&g.lo===102.5&&g.hi===105,JSON.stringify(g));
});
t('31 Mar 2026: the estimate is the single itself, 97.5, not above the best, so no target',()=>{
  const b=B('2026-03-31');
  ok(b.est&&near(b.est.kg,97.5)&&b.est.date==='2026-03-16',JSON.stringify(b.est));
  ok(b.target==null,JSON.stringify(b.target));
});
t('a set above 10 reps never feeds the estimate: 14 May 2025 reads 96.3 (85 × 4), not 100.3 (70 × 13)',()=>{
  const b=B('2025-05-14');
  ok(b.est&&near(b.est.kg,85*34/30)&&b.est.reps===4,JSON.stringify(b.est));
  ok(b.real.w===85&&b.real.reps===4&&b.target&&b.target.lo===92.5&&b.target.hi===95,JSON.stringify(b));
});
t('a year on there is no estimate now, only the day the lift was last done, and no target',()=>{
  const b=B('2026-12-14');
  ok(b.est===null&&b.last&&b.target==null,JSON.stringify(b));
});
t('deadlift on 14 Feb 2026: ~140 from 120 × 5 the week before, a 135–140 single within reach',()=>{
  const b=A.liftBests('s_deadlift','2026-02-14');
  ok(b.real.w===127.5&&b.real.reps===2&&near(b.est.kg,120*35/30)&&b.est.reps===5,JSON.stringify(b));
  ok(b.target&&b.target.lo===135&&b.target.hi===140,JSON.stringify(b.target));
});
t('the same deadlift ten months later: no estimate now (last done 6 Feb 2026), no target; the best single stays',()=>{
  const b=A.liftBests('s_deadlift','2026-12-14');
  ok(b.est===null&&b.last==='2026-02-06'&&b.target==null&&b.best&&Math.abs(b.best.kg-120*35/30)<0.05,JSON.stringify(b));
});
t('the 16 Mar 2026 session set a real record: the 97.5 kg single beat 90 × 2',()=>{
  const s=A.ST.sessions.find(x=>x.date==='2026-03-16'&&x.entries.some(e=>e.exId===BENCH));
  const n=A.liftNewBests(BENCH,s);
  ok(n.some(r=>r.kind==='top'&&r.w===97.5&&r.reps===1),JSON.stringify(n));
});
t('13 Apr 2026 repeated 6 Apr\'s 82.5 × 9: equalling a record is not a new one',()=>{
  const s=A.ST.sessions.find(x=>x.date==='2026-04-13'&&x.entries.some(e=>e.exId===BENCH));
  const n=A.liftNewBests(BENCH,s);
  ok(n.length===0,JSON.stringify(n));
});
t('an estimate never makes a record: a session whose sets are all below the real best sets none',()=>{
  const s=A.ST.sessions.find(x=>x.date==='2026-04-20'&&x.entries.some(e=>e.exId===BENCH));
  ok(A.liftBests(BENCH,'2026-04-20').est.kg>97.5,'precondition: estimate above the best that day');
  ok(!A.liftNewBests(BENCH,s).some(r=>r.kind==='top'),JSON.stringify(A.liftNewBests(BENCH,s)));
});
t('cable extension on 16 Dec 2025: ~42.3 from 32.5 × 9 on 15 Dec — not 45.5 from 32.5 × 10 with 2 in reserve',()=>{
  const b=A.liftBests('s_overhead_cable_extension','2025-12-16');
  ok(b.est&&near(b.est.kg,32.5*39/30)&&b.est.date==='2025-12-15',JSON.stringify(b.est));
  ok(b.real.w===60&&b.real.reps===11,JSON.stringify(b.real));
});
t('an isolation lift gets no single to aim for, even with its estimate above every set done',()=>{
  const b=A.liftBests('s_skull_crusher','2025-08-02');
  ok(b.est.recent&&b.est.above>0&&b.target==null,JSON.stringify(b.target));
});
t('a lift never done has no real best and no estimate',()=>{
  const b=A.liftBests('no_such_lift','2026-04-14');
  ok(b.real==null&&b.est==null&&b.target==null,JSON.stringify(b));
});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
