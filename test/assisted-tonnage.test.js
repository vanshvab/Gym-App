/* "More help on the assisted pull-up read as more volume" (audit TRK-4, 15 Dec).

   The weight logged on an assisted movement is the machine's help, which
   nobody lifted. Counted as tonnage, 20 kg × 8 and 15 kg × 8 of help added
   280 kg to the session (History "4.5 t", Statistics "Volume") and the
   exercise page read "Volume in a session 280 kg". The help is now nothing,
   as the weight of a bodyweight movement is; the sets still count.

   Worked by hand from test/fixtures/real/hevy-ivan-full-anon.csv, 10 Jun 2025,
   every non-warm-up row (weight × reps):
     Seated Cable Row 73×12 + 86×8 + 86×7 = 876 + 688 + 602 = 2166
     Seated Shoulder Press 72×7 + 63×9 + 59×10 = 504 + 567 + 590 = 1661
     Lateral Raise 12.5×12 + 15×12 + 12.5×12 = 150 + 180 + 150 = 480
     Face Pull 41×15 + 54×14 + 41×14 + 32×16 + 59×15 + 41×12 + 32×14
       = 615 + 756 + 574 + 512 + 885 + 492 + 448 = 4282
     Shrug 60×20 + 60×20 + 80×20 + 100×14 + 60×20 = 1200·4 − 1200 + 1600 + 1400 = 6600
     a pair of dumbbells counts twice (Ivan, 23 Dec 2026): Lateral Raise 480 × 2 = 960
     total 2166 + 1661 + 960 + 4282 + 6600 = 15669 kg
     Pull Up (Assisted) 13.6×9 + 13.6×8 + 20×8 = 391.2 kg of help — not in it.
     node test/assisted-tonnage.test.js                                       */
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
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error(m+': got '+x+', expected '+y)}
A.hevyImport(fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8'));
const S=A.ST.sessions.find(s=>s.date==='2025-06-10');
const asstEn=S&&S.entries.find(en=>A.exAsst(en.exId));

t('the 10 Jun 2025 session is there, with its assisted pull-up',()=>{
  if(!S)throw new Error('no session on 2025-06-10');
  if(!asstEn)throw new Error('no assisted entry');
  eq(A.workSets(asstEn).map(x=>[x.w,x.reps]),[[13.6,9],[13.6,8],[20,8]],'assisted sets as logged');
});
t('session tonnage is 15669 kg: the 391.2 kg of help is not lifted weight',()=>{
  eq(A.sessionStats(S).vol,15669,'sessionStats vol');
});
/* Counted by hand off the same rows: Seated Cable Row 3, Seated Shoulder Press 3,
   Pull Up (Assisted) 3, Lateral Raise 3, Face Pull 7, Shrug 5 = 24 working sets.
   The session's "Warm Up" is a timed block of 413 s, not a set (audit T6,
   entryCounted), so it is not among them; without the three assisted sets it
   would read 21. */
t('every set still counts, the assisted ones included: 24 working sets',()=>{
  eq(A.sessionStats(S).sets,24,'sets');
});
t('the exercise page\'s "volume in a session" of the assisted pull-up is 0, not 391',()=>{
  eq(A.volOf(asstEn),0,'volOf assisted');
});
t('a loaded movement keeps its tonnage: Shrug 6600 kg',()=>{
  const en=S.entries.find(en=>/shrug/i.test(en.exId)||/shrug/i.test((A.exById(en.exId)||{}).name||''));
  eq(A.volOf(en),6600,'volOf shrug');
});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
