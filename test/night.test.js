/* OVERHUMAN — a short night and the lighter-day offer (Ivan, 14 Dec; spec claude/tasks/poor-night-readiness-spec.md)

   On the owner's real Garmin nights (test/fixtures/real/garmin-ivan-anon.json, 938 days) and real Hevy
   export, worked by hand with a separate script over the raw files (the rule as the spec gives it:
   a night of 3 h or more; 30 nights before, at least 14 of them full; short = under 360 min or
   90 min or more under their median; body = ln HRV under mean − 1 SD of the 30 nights, or resting
   HR over mean + 1 SD; flag = short AND body):
     · 876 nights can be read, 54 of them are flagged — about one morning in 16, far from "every
       sixth" of the old 7-day rule;
     · 14 Oct 2025: 306 min (5 h 06) against a 421-min median; HRV 56 against its 66 (not under the
       52 floor); resting HR 54 over its 53 ceiling (mean 51) — flagged, the second night running;
     · the first 14 days of the file have no 14-night baseline: nothing is said;
     · of his gym sessions only 5 follow a flagged night with a lift that has a usual to compare
       (8 needed), so his own history does not yet prove the cost: no offer, and the 14 Oct
       session would have got none.

     node test/night.test.js                                                                 */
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
const G=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','garmin-ivan-anon.json'),'utf8'));
const DAYS=JSON.stringify(G.days);
const fresh=()=>{A.ST.daily=JSON.parse(DAYS)};
A.hevyImport(fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8'));
fresh();

t('876 of the real nights can be read and 54 are flagged (one in 16)',()=>{
  let el=0,fl=0;Object.keys(A.ST.daily).forEach(d=>{const n=A.nightOf(d,true);if(n.ok){el++;if(n.flag)fl++}});
  ok(el===876&&fl===54,el+' / '+fl);
});
t('14 Oct 2025: 5 h 06 against a 7 h 01 median, resting HR 54 over its 53 — flagged, second night running',()=>{
  const n=A.nightOf('2025-10-14');
  ok(n.ok&&n.short&&n.flag&&n.sleep.v===306&&n.sleep.median===421,JSON.stringify(n.sleep));
  ok(n.rhr.high&&n.rhr.v===54&&n.rhr.ceil===53&&n.hrv&&!n.hrv.low&&n.run===2,JSON.stringify([n.rhr,n.hrv,n.run]));
});
t('a short night with a calm body is not flagged: the sleep alone decides nothing',()=>{
  const n=A.nightOf('2025-10-14');A.ST.daily['2025-10-14'].rhr=50;
  const m=A.nightOf('2025-10-14');fresh();
  ok(n.flag&&m.short&&!m.flag,JSON.stringify(m));
});
t('the vendor sleep score never counts: a score of 10 on a 8 h 23 night is no short night',()=>{
  const d='2025-10-19';A.ST.daily[d].sleep.score=10;const n=A.nightOf(d);fresh();
  ok(n.ok&&!n.short,JSON.stringify(n.sleep));
});
t('the first 14 days of the file have no baseline: nothing is said',()=>{
  const n=A.nightOf('2023-10-26');ok(!n.ok&&n.why==='base',JSON.stringify(n));
});
t('no night synced this morning: nothing is said',()=>{
  const n=A.nightOf('2026-05-09');ok(!n.ok&&n.why==='nosync',JSON.stringify(n));
});
t('a night under 3 h is a watch off or a nap: nothing is said',()=>{
  A.ST.daily['2025-10-14'].sleep.total=150;const n=A.nightOf('2025-10-14');fresh();
  ok(!n.ok&&n.why==='nonight',JSON.stringify(n));
});
t('a time-zone move in the last 48 h: nothing is said',()=>{
  for(let i=1;i<=30;i++){const p=A.ST.daily[A.addDays('2025-10-14',-i)];if(p&&p.sleep)p.sleep.o=3600}
  A.ST.daily['2025-10-13'].sleep.o=7200;
  const n=A.nightOf('2025-10-14');
  A.ST.daily['2025-10-13'].sleep.o=3600;A.ST.daily['2025-10-14'].sleep.o=3600;const m=A.nightOf('2025-10-14');fresh();
  ok(!n.ok&&n.why==='tz'&&m.ok&&m.flag,JSON.stringify([n,m.flag]));
});
t('his own history: 5 flagged sessions with a usual to compare, 8 needed — not proven, no offer',()=>{
  const p=A.nightProof('2026-05-08');
  ok(p.n===5&&p.need===8&&p.ok===false,JSON.stringify(p));
  ok(A.nightOffer('2025-10-14',Date.parse('2025-10-14T17:00:00Z'),false)===null,'offer shown without proof');
});
/* The offer's own gates, past the proof. His history does not prove it yet, so the proof is
   answered as if it did (a stand-in for one function of ours, the only one replaced). */
t('once proven: the 14 Oct evening gets the offer, second night running; never on a deload week',()=>{
  const real=ctx.nightProof;ctx.nightProof=()=>({n:9,need:8,ok:true,drop:0.04,noise:0.02});
  try{
    const o=A.nightOffer('2025-10-14',Date.parse('2025-10-14T17:00:00Z'),false);
    ok(o&&o.run===2&&o.soft===false&&o.proof.drop===0.04,JSON.stringify(o&&{run:o.run,soft:o.soft}));
    ok(A.nightOffer('2025-10-14',Date.parse('2025-10-14T17:00:00Z'),true)===null,'offered in a deload week');
    /* woke at 05:26 UTC (sleep end 1760420410): a session at 07:00 is inside 3 h — the softer wording */
    ok(A.nightOffer('2025-10-14',Date.parse('2025-10-14T07:00:00Z'),false).soft===true,'not soft 1.5 h after waking');
    ok(A.nightOffer('2025-10-20',Date.parse('2025-10-20T17:00:00Z'),false)===null||A.nightOf('2025-10-20').flag,'offered on an unflagged night');
  }finally{ctx.nightProof=real}
});
t('property: 2000 nights drawn around a steady baseline almost never flag (< 1 %)',()=>{
  let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
  const gauss=()=>Math.sqrt(-2*Math.log(rnd()))*Math.cos(2*Math.PI*rnd());
  const D={};for(let i=0;i<2030;i++){const d=A.addDays('2020-01-01',i);
    D[d]={sleep:{total:Math.round(450+30*gauss())},hrv:Math.round(60*Math.exp(0.1*gauss())),rhr:Math.round(52+2*gauss())}}
  A.ST.daily=D;let n=0,f=0;Object.keys(D).forEach(d=>{const x=A.nightOf(d,true);if(x.ok){n++;if(x.flag)f++}});fresh();
  /* independent: P(short) = P(z < -3) = 0.0013 for a 30-min spread, P(body) <= 0.32: rate <= 0.0005 */
  ok(n>1900&&f/n<0.01,f+' of '+n);
});
t('lighter: a compound lift loses a rep and gains one in reserve, at the same load; isolation untouched',()=>{
  const a=A.nightLighter('s_bench_press',{w:100,reps:8,rir:2});
  ok(a.w===100&&a.reps===7&&a.rir===3,JSON.stringify(a));
  const b={w:12,reps:12,rir:1};ok(A.nightLighter('s_lateral_raise',b)===b,'isolation changed');
  const c={w:140,reps:1,rir:1};ok(A.nightLighter('s_bench_press',c)===c,'a single lost its rep');
});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
