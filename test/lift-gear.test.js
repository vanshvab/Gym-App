/* OVERHUMAN — another stack is not lost strength (statistics audit T9)

   Ivan, 15 Dec: «По всіх неточностях і помилках - треба все виправити». What he saw: Overhead
   Cable Extension "down −41.8 %" on 14 Jul 2025. The best of each session, worked by hand from
   test/fixtures/real/hevy-ivan-full-anon.csv (working sets, Epley w × (1 + reps/30), no reserve
   logged — the lift trend's own reading, S13 / S15):
     29 May  64 × 14   64 × 44/30 = 93.87        13 Jun  64 × 14  93.87
      2 Jun  64 × 7    64 × 37/30 = 78.93        21 Jun  64 × 11  64 × 41/30 = 87.47
      9 Jun  41 × 10   41 × 40/30 = 54.67        28 Jun  36 × 10  36 × 40/30 = 48.00
                                                  3 Jul  41 × 10  54.67
                                                  9 Jul  36 × 11  36 × 41/30 = 49.20
   From 28 Jun every session's best (at most 54.67) is under three quarters of the median of the
   five before it (sorted 54.67, 78.93, 87.47, 93.87, 93.87: median 87.47, × 0.75 = 65.60). No
   earlier session starts such a run (93.87 and 87.47 come after 2 Jun and 9 Jun). So the lift
   changed equipment on 28 Jun 2025 (LIFT_GEAR, S13), and as of 14 Jul it is read from there:
   three sessions, fewer than the six the trend needs — no verdict, not "down".
   A lift that only moves within its usual scatter has no step: Barbell Bench Press over the
   whole history never stays under three quarters of its own median from one session on.

     node test/lift-gear.test.js                                                               */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..'), JS=path.join(ROOT,'public','js');
const IDX=fs.readFileSync(path.join(ROOT,'public','index.html'),'utf8');
const FILES=[...IDX.matchAll(/<script[^>]*src="js\/([^"]*)"/g)].map(m=>m[1]).filter(f=>!/^ui\//.test(f)&&f!=='app.js');
const SRC=FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n');
const NAMES=[...new Set([...SRC.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];
/* The page's clock stands on 14 Jul 2025, noon, the day Ivan read the lift. */
const NOW=new Date('2025-07-14T12:00:00').getTime(), RD=Date;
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
const sessOn=(d,id)=>A.ST.sessions.find(s=>s.date===d&&s.entries.some(e=>e.exId===id));
const setsOf=(d,id)=>[].concat(...sessOn(d,id).entries.filter(e=>e.exId===id).map(e=>e.sets.filter(x=>!x.warm)));

const O='s_overhead_cable_extension';
t('precondition: the eight sessions of Overhead Cable Extension, 29 May – 9 Jul 2025, are in',()=>{
  ['2025-05-29','2025-06-02','2025-06-09','2025-06-13','2025-06-21','2025-06-28','2025-07-03','2025-07-09'].forEach(d=>ok(sessOn(d,O),'missing '+d));
  ok(A.today()==='2025-07-14','today '+A.today());
});
t('T9 — Overhead Cable Extension, 14 Jul 2025: the step on 28 Jun is another stack, not "down −41.8 %"',()=>{
  ok(A.liftGear(O,'2025-07-14')==='2025-06-28','step '+A.liftGear(O,'2025-07-14'));
  const r=A.liftTrend(O,'2025-07-14');
  ok(!r||r.state!=='down','read as '+JSON.stringify(r));
});
t('T9 — the progress list carries the step, so a screen can say it: gear 28 Jun 2025, no "down"',()=>{
  const r=A.exProgressList(true).find(x=>x.id===O);
  ok(r,'the row'); ok(r.gear==='2025-06-28','gear '+r.gear); ok(r.dir!=='down','dir '+r.dir);
});
t('T9 — before the step there is nothing to name: 27 Jun 2025 has no step',()=>{
  ok(A.liftGear(O,'2025-06-27')==null,'step '+A.liftGear(O,'2025-06-27'));
});
t('T9 — a lift that only scatters has no step: Barbell Bench Press, any day of the history',()=>{
  const B='s_bench_press', days=A.ST.sessions.filter(s=>s.entries.some(e=>e.exId===B)).map(s=>s.date).sort();
  ok(days.length>=12,'sessions '+days.length);
  const hit=days.filter(d=>A.liftGear(B,d)!=null);
  ok(!hit.length,'steps on '+hit.join(', '));
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
