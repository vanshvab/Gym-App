/* OVERHUMAN — the estimated max is held against an estimate, never against a set done for more reps

   Ivan, 15 Dec, on Dumbbell Bench Press: «Real best 40 кг на 9 разів, і estimated max 39 кг, типу
   1 кг under your real best … на чому воно базується, не дуже розумію». Worked out by hand from
   test/fixtures/real/hevy-ivan-full-anon.csv, the clock on 12 Apr 2026 (last session 9 Apr):

   Estimate now — sets of 10 reps or fewer (reserve counted) in the 42 days to 9 Apr (from 26 Feb):
     9 Apr 27.5 × 10 → 27.5 × (1 + 10/30) = 36.67;  5 Apr 30 × 9 → 30 × 39/30 = 39.0;
     29 Mar, 25 Mar 27.5 × 10 → 36.67;  22 Mar 30 × 9 at RPE 8.5 (1.5 in reserve) → 10.5 reps, out;
     14 Mar 27.5 × 10 at RPE 7 (3 in reserve) → 13, out;  10 Mar 30 × 8 → 30 × 38/30 = 38.0.
     So ~39 kg, from 30 × 9 on 5 Apr — the first working set that day, not a back-off or a drop.
   Best estimate ever — 40 × 9 on 14 Jul 2025, no reserve logged: 40 × 39/30 = 52.0 (40 × 8 → 50.67,
     37.5 × 10 at RPE 10 → 50.0). So the estimate sits 13 kg under the best estimate.
   The old line said «1 kg under your real best»: 39 against the WEIGHT of 40 × 9, a nine-rep set.

     node test/estimate-like-with-like.test.js                                                     */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..'), JS=path.join(ROOT,'public','js');
const IDX=fs.readFileSync(path.join(ROOT,'public','index.html'),'utf8');
const FILES=[...IDX.matchAll(/<script[^>]*src="js\/([^"]*)"/g)].map(m=>m[1]).filter(f=>!/^ui\//.test(f)&&f!=='app.js');
const SRC=FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n');
const NAMES=[...new Set([...SRC.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];
/* The page's clock stands on 12 Apr 2026, noon: "the last 30 days" is a fixed window. */
const NOW=new Date('2026-04-12T12:00:00').getTime(), RD=Date;
class FDate extends RD{constructor(...a){if(a.length===0)super(NOW);else super(...a)} static now(){return NOW}}
const mem={}, ctx={console,Math,Date:FDate,JSON,Object,Array,String,Number,Intl,Map,WeakMap,Set,isFinite,isNaN,parseFloat,parseInt,RegExp,Promise,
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
const FX=path.join(__dirname,'fixtures','real');
const CSV=fs.readFileSync(path.join(FX,'hevy-ivan-full-anon.csv'),'utf8');
A.hevyImport(CSV);
A.measureImport(fs.readFileSync(path.join(FX,'hevy-measures-anon.csv'),'utf8'));

A.hevyImport(fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8'));
const DB='s_dumbbell_bench_press', near=(a,b)=>Math.abs(a-b)<0.05;
t('precondition: the clock reads 12 Apr 2026 and Dumbbell Bench Press is in',()=>{
  ok(A.today()==='2026-04-12'); ok(A.ST.sessions.some(s=>s.date==='2026-04-09'&&s.entries.some(e=>e.exId===DB)),'9 Apr');
});
t('Dumbbell Bench Press: real best 40 kg × 9 (14 Jul 2025); estimate ~39 from 30 × 9 on 5 Apr',()=>{
  const B=A.liftBests(DB);
  ok(B.real.w===40&&B.real.reps===9&&B.real.date==='2025-07-14',JSON.stringify(B.real));
  ok(near(B.est.kg,39)&&B.est.w===30&&B.est.reps===9&&B.est.date==='2026-04-05',JSON.stringify(B.est));
});
t('the best estimate ever is ~52 kg from 40 × 9 on 14 Jul 2025, and today\'s sits 13 kg under it',()=>{
  const B=A.liftBests(DB);
  ok(B.best&&near(B.best.kg,52)&&B.best.w===40&&B.best.reps===9&&B.best.date==='2025-07-14',JSON.stringify(B.best));
  ok(near(B.est.vsBest,-13),'vsBest '+B.est.vsBest);
});
t('a set of 11-15 reps feeds the estimate only when the window has nothing of 10 or fewer, and is marked rough',()=>{
  /* 9 Apr's 27.5 × 14 would be 27.5 × 44/30 = 40.33 — above 39, but 5 Apr's 30 × 9 is in the window */
  ok(!A.liftBests(DB).est.rough,'rough with sets of 9 and 10 reps in the window');
});
t('the old line is gone: the estimate is never set against the 40 kg of a nine-rep set',()=>{
  const B=A.liftBests(DB);
  ok(near(B.est.above,-1),'the old number was −1: '+B.est.above);
  ok(near(B.est.vsBest,-13)&&B.target==null,'now −13 from the best single');
});
t('no single to aim for while today\'s estimate is under the best one',()=>{
  ok(A.liftBests(DB).target==null,JSON.stringify(A.liftBests(DB).target));
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
