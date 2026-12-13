/* OVERHUMAN — a true single is its own 1RM (Ivan, 14 Dec, via the coordinator)

   What Ivan saw: his bench single, 125 kg × 1 with nothing left, read as an estimated 1RM of
   129.2 kg. Epley's w × (1 + reps/30) is a chart for sets of several reps; a set of one rep at
   no reserve is the one-rep max itself, so its estimate is its load. (A single with reps in
   reserve — 1 rep at RIR 2 — is still estimated: 1 + 2 = 3 reps.)

   On the owner's real Hevy export (test/fixtures/real/hevy-ivan-full-anon.csv), the app's own
   importer and catalogue, the expected values worked here from the file:
     · the 18 Dec 2025 set, Bench Press 125 kg × 1, no RPE logged (no reserve known -> 0): 125.0;
     · the bench record (prs) is the highest of the rule over every work set: 130.0 (100 × 9);
     · the session's best set (topSet, which liftTrend and the progress list read) and every
       other set keep Epley: 110 × 5 at RIR 0 -> 110 × 35/30 = 128.33.

     node test/e1rm-single.test.js                                                            */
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
const s18=A.ST.sessions.find(s=>s.date==='2025-12-18'&&s.entries.some(e=>e.exId===BENCH));
const en=s18&&s18.entries.find(e=>e.exId===BENCH), single=en&&en.sets.find(x=>x.w===125&&x.reps===1&&!x.warm);

t('precondition: the real 18 Dec 2025 bench single is in the export, no reserve logged',()=>{
  ok(single&&single.done&&A.setRIR(single)==null,JSON.stringify(single));
});
t('125 kg × 1 with nothing left is a 1RM of 125.0, not 129.2',()=>{
  const e=A.e1rm(single.w,single.reps,A.setRIR(single));
  ok(near(e,125),e.toFixed(2));
});
t('a single with reps in reserve is still estimated: 125 × 1 at RIR 2 is 125 × 33/30 = 137.5',()=>{
  ok(near(A.e1rm(125,1,2),137.5),A.e1rm(125,1,2));
});
t('every multi-rep set keeps Epley: 110 × 5 at RIR 0 is 128.33',()=>{ok(near(A.e1rm(110,5,0),110*35/30),A.e1rm(110,5,0))});
t('the bench record is the best of the rule over every real work set: 130.0 (100 × 9)',()=>{
  let best=0,at='';
  A.ST.sessions.forEach(s=>s.entries.filter(e=>e.exId===BENCH).forEach(e=>e.sets.forEach(x=>{
    if(!(x.done&&!x.warm&&!x.odd&&x.reps>0&&x.w>0))return;
    const r=x.reps+(A.setRIR(x)||0), v=r<=1?x.w:x.w*(1+r/30);
    if(v>best){best=v;at=x.w+'×'+x.reps}})));
  const p=A.prs(BENCH).b1;
  ok(near(best,130)&&at==='100×9','precondition by hand: '+best+' '+at);
  ok(near(p,best),'prs b1 '+p);
});
t('the 18 Dec session\'s best set (topSet, read by liftTrend and the progress list) by the same rule',()=>{
  const want=Math.max(...en.sets.filter(x=>x.done&&!x.warm&&!x.odd&&x.reps>0).map(x=>{const r=x.reps+(A.setRIR(x)||0);return r<=1?x.w:x.w*(1+r/30)}));
  const top=A.topSet(en,s18.date);
  ok(near(top.e1rm,want),top.e1rm+' want '+want);
});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
