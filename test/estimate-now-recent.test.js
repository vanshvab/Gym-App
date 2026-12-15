/* OVERHUMAN — estimated max now came from a light set eight months old

   Ivan, 15 Dec 2026, Dumbbell Bench Press: «Я думаю, що 40 кілограмів разів зараз 5–6 вижму», while the
   Records block read "Estimated max now ~39 kg, from 30 × 9, 5 Apr". The window of "now" ran 42 days back
   from the lift's LAST session (9 Apr 2026), not from today: eight months on, an April set was still "now".
   Worked out by hand from test/fixtures/real/hevy-ivan-full-anon.csv (Epley, w × (1 + (reps + RIR)/30)):

   15 Dec 2026: no set of the lift since 9 Apr 2026, so no estimate now; the last day is 9 Apr.
   12 Apr 2026 (window from 1 Mar): 9 Apr 27.5 × 10 → 36.67 (the latest); 5 Apr 30 × 9 → 39.0; 10 Mar
     30 × 8 → 38.0; 22 Mar 30 × 9 at RPE 8.5 → 10.5 reps, out. So ~39 from 5 Apr — the heaviest
     estimate in the window, not the latest set; no RPE logged on it, so it is rough (read as the limit).
   30 Sep 2025 (window from 19 Aug): 23 Sep 40 × 7 at RPE 9.5 → 40 × 37.5/30 = 50.0 and 6 Sep 37.5 × 10
     at RPE 10 → 37.5 × 40/30 = 50.0; 12 Aug 40 × 8 (50.67) is before the window. So ~50, reserve logged.

     node test/estimate-now-recent.test.js                                                          */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..'), JS=path.join(ROOT,'public','js');
const IDX=fs.readFileSync(path.join(ROOT,'public','index.html'),'utf8');
const FILES=[...IDX.matchAll(/<script[^>]*src="js\/([^"]*)"/g)].map(m=>m[1]).filter(f=>!/^ui\//.test(f)&&f!=='app.js');
const SRC=FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n');
const NAMES=[...new Set([...SRC.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];
/* The page's clock stands on 15 Dec 2026, noon: fixed. */
const NOW=new Date('2026-12-15T12:00:00').getTime(), RD=Date;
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
t('precondition: the clock reads 15 Dec 2026 and the last Dumbbell Bench Press is 9 Apr 2026',()=>{
  ok(A.today()==='2026-12-15');
  const ds=A.ST.sessions.filter(s=>s.entries.some(e=>e.exId===DB)).map(s=>s.date).sort();
  ok(ds[ds.length-1]==='2026-04-09',ds[ds.length-1]);
});
t('estimated max now came from a light set eight months old: today there is no estimate, and the last day is said',()=>{
  const B=A.liftBests(DB);
  ok(B.est===null,'est '+JSON.stringify(B.est)); ok(B.last==='2026-04-09','last '+B.last);
  ok(B.real.w===40&&B.real.reps===9,'real best kept'); ok(B.best&&near(B.best.kg,52),'best single kept');
  ok(B.target===null,'no target from an old set');
});
t('on 12 Apr 2026 now is the heaviest estimate in the window (~39 from 30 × 9, 5 Apr), not the latest set (9 Apr, 36.67)',()=>{
  const B=A.liftBests(DB,'2026-04-12');
  ok(near(B.est.kg,39)&&B.est.date==='2026-04-05'&&B.est.w===30&&B.est.reps===9,JSON.stringify(B.est));
});
t('no reps in reserve logged on that set: the estimate is marked rough',()=>{
  const e=A.liftBests(DB,'2026-04-12').est; ok(e.rir==null&&e.noRir===true,JSON.stringify(e));
});
t('with reserve logged (30 Sep 2025) the estimate is ~50 and not marked rough; 12 Aug, before the window, does not count',()=>{
  const e=A.liftBests(DB,'2025-09-30').est;
  ok(near(e.kg,50)&&e.rir!=null&&!e.noRir&&e.date>='2025-08-19',JSON.stringify(e));
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
