/* OVERHUMAN — estimated max now came from a light set eight months old
   Ivan, 15 Dec 2026, Dumbbell Bench Press: the Records block read "Estimated max now" from an April set. The window
   of "now" ran 42 days back from the lift's LAST session, not from today: eight months on, an April set was still "now".
   Worked out by hand from test/fixtures/made/hevy-full.csv (Epley, w × (1 + (reps + RIR)/30)):
   15 Dec 2026: no set of the lift since 24 Apr 2026, so no estimate now; the last day is 24 Apr.
   12 Apr 2026 (window from 1 Mar): 10 Apr 26 × 10 → 34.67 (the latest); 6 Apr 28 × 9 → 36.4; 9 Mar
     28 × 8 → 35.47; 23 Mar 28 × 9 at RPE 8.5 → 10.5 reps, out. So ~36.4 from 6 Apr — the heaviest
     estimate in the window, not the latest set; no RPE logged on it, so it is rough (read as the limit).
   30 Sep 2025 (window from 19 Aug): 3 Sep 32 × 9 at RPE 9.5 → 32 × 39.5/30 = 42.13, then 32 × 8 at RPE 10 the
     same day → 40.53; 14 Jul 36 × 9 (46.8) is before the window. So ~42.1, reserve logged.*/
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
const FX=path.join(__dirname,'fixtures','real'), MADE=path.join(__dirname,'fixtures','made');
const CSV=fs.readFileSync(path.join(MADE,'hevy-full.csv'),'utf8');
A.hevyImport(CSV);
A.measureImport(fs.readFileSync(path.join(MADE,'hevy-measures.csv'),'utf8'));

A.hevyImport(fs.readFileSync(path.join(__dirname,'fixtures','made','hevy-full.csv'),'utf8'));
const DB='s_dumbbell_bench_press', near=(a,b)=>Math.abs(a-b)<0.05;
t('precondition: the clock reads 15 Dec 2026 and the last Dumbbell Bench Press is 24 Apr 2026',()=>{
  ok(A.today()==='2026-12-15');
  const ds=A.ST.sessions.filter(s=>s.entries.some(e=>e.exId===DB)).map(s=>s.date).sort();
  ok(ds[ds.length-1]==='2026-04-24',ds[ds.length-1]);
});
t('estimated max now came from a light set eight months old: today there is no estimate, and the last day is said',()=>{
  const B=A.liftBests(DB);
  ok(B.est===null,'est '+JSON.stringify(B.est)); ok(B.last==='2026-04-24','last '+B.last);
  ok(B.real.w===36&&B.real.reps===9,'real best kept'); ok(B.best&&near(B.best.kg,46.8),'best single kept');
  ok(B.target===null,'no target from an old set');
});
t('on 12 Apr 2026 now is the heaviest estimate in the window (~36.4 from 28 × 9, 6 Apr), not the latest set (10 Apr, 34.67)',()=>{
  const B=A.liftBests(DB,'2026-04-12');
  ok(near(B.est.kg,36.4)&&B.est.date==='2026-04-06'&&B.est.w===28&&B.est.reps===9,JSON.stringify(B.est));
});
t('no reps in reserve logged on that set: the estimate is marked rough',()=>{
  const e=A.liftBests(DB,'2026-04-12').est; ok(e.rir==null&&e.noRir===true,JSON.stringify(e));
});
t('with reserve logged (30 Sep 2025) the estimate is ~42.1 and not marked rough; 14 Jul, before the window, does not count',()=>{
  const e=A.liftBests(DB,'2025-09-30').est;
  ok(near(e.kg,42.13)&&e.rir!=null&&!e.noRir&&e.date>='2025-08-19',JSON.stringify(e));
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
