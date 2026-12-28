/* OVERHUMAN — another stack is not lost strength (statistics audit T9)
   Ivan, 15 Dec: «По всіх неточностях і помилках - треба все виправити». Overhead Cable Extension read
   "down" by two fifths the week the lifter moved to another cable stack. The best of each session, worked by hand
   from test/fixtures/made/hevy-full.csv (working sets, Epley w × (1 + reps/30), no reserve
   logged — the lift trend's own reading, S13 / S15):
     12 May  50 × 13   50 × 43/30 = 71.67         9 Jun  50 × 12    50 × 42/30 = 70.00
     19 May  50 × 13   71.67                     16 Jun  50 × 11    50 × 41/30 = 68.33
     26 May  50 × 6    50 × 36/30 = 60.00        23 Jun  27.5 × 11  27.5 × 41/30 = 37.58
      2 Jun  32.5 × 10 32.5 × 40/30 = 43.33      30 Jun  32.5 × 9   32.5 × 39/30 = 42.25
                                                  7 Jul  27.5 × 12  38.50
   From 23 Jun every session's best (at most 42.25) is under three quarters of the median of the
   five before it (sorted 43.33, 60.00, 68.33, 70.00, 71.67: median 68.33, × 0.75 = 51.25). No
   earlier session starts such a run (70.00 and 68.33 come after 2 Jun). So the lift
   changed equipment on 23 Jun 2025 (LIFT_GEAR, S13), and as of 13 Jul it is read from there:
   fewer sessions than the six the trend needs — no verdict, not "down".
   A lift that only moves within its usual scatter has no step: Barbell Bench Press over the
   whole history never stays under three quarters of its own median from one session on.*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..'), JS=path.join(ROOT,'public','js');
const IDX=fs.readFileSync(path.join(ROOT,'public','index.html'),'utf8');
const FILES=[...IDX.matchAll(/<script[^>]*src="js\/([^"]*)"/g)].map(m=>m[1]).filter(f=>!/^ui\//.test(f)&&f!=='app.js');
const SRC=FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n');
const NAMES=[...new Set([...SRC.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];
/* The page's clock stands on 13 Jul 2025, noon. */
const NOW=new Date('2025-07-13T12:00:00').getTime(), RD=Date;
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
const FX=path.join(__dirname,'fixtures','real'), MADE=path.join(__dirname,'fixtures','made');
const CSV=fs.readFileSync(path.join(MADE,'hevy-full.csv'),'utf8');
A.hevyImport(CSV);
A.measureImport(fs.readFileSync(path.join(MADE,'hevy-measures.csv'),'utf8'));
const sessOn=(d,id)=>A.ST.sessions.find(s=>s.date===d&&s.entries.some(e=>e.exId===id));
const setsOf=(d,id)=>[].concat(...sessOn(d,id).entries.filter(e=>e.exId===id).map(e=>e.sets.filter(x=>!x.warm)));

const O='s_overhead_cable_extension';
t('precondition: the nine sessions of Overhead Cable Extension, 12 May – 7 Jul 2025, are in',()=>{
  ['2025-05-12','2025-05-19','2025-05-26','2025-06-02','2025-06-09','2025-06-16','2025-06-23','2025-06-30','2025-07-07'].forEach(d=>ok(sessOn(d,O),'missing '+d));
  ok(A.today()==='2025-07-13','today '+A.today());
});
t('T9 — Overhead Cable Extension, 13 Jul 2025: the step on 23 Jun is another stack, not "down"',()=>{
  ok(A.liftGear(O,'2025-07-13')==='2025-06-23','step '+A.liftGear(O,'2025-07-13'));
  const r=A.liftTrend(O,'2025-07-13');
  ok(!r||r.state!=='down','read as '+JSON.stringify(r));
});
t('T9 — the progress list carries the step, so a screen can say it: gear 23 Jun 2025, no "down"',()=>{
  const r=A.exProgressList(true).find(x=>x.id===O);
  ok(r,'the row'); ok(r.gear==='2025-06-23','gear '+r.gear); ok(r.dir!=='down','dir '+r.dir);
});
t('T9 — before the step there is nothing to name: 22 Jun 2025 has no step',()=>{
  ok(A.liftGear(O,'2025-06-22')==null,'step '+A.liftGear(O,'2025-06-22'));
});
t('T9 — a lift that only scatters has no step: Barbell Bench Press, any day of the history',()=>{
  const B='s_bench_press', days=A.ST.sessions.filter(s=>s.entries.some(e=>e.exId===B)).map(s=>s.date).sort();
  ok(days.length>=12,'sessions '+days.length);
  const hit=days.filter(d=>A.liftGear(B,d)!=null);
  ok(!hit.length,'steps on '+hit.join(', '));
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
