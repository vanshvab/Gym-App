/* "More help on the assisted pull-up read as more volume" (audit TRK-4, 15 Dec).
   The weight logged on an assisted movement is the machine's help, which
   nobody lifted. Counted as tonnage, 22.5 kg × 8 of help added to the session
   (History, Statistics "Volume") and the exercise page read it as "Volume in a
   session". The help is now nothing, as the weight of a bodyweight movement is;
   the sets still count.
   Worked by hand from test/fixtures/made/hevy-full.csv, 19 Jun 2025,
   every non-warm-up row (weight × reps):
     Incline Bench Press (Barbell) 60×8 + 60×7 + 60×7 = 1320
     Iso-Lateral Row 80×8 + 80×7 + 80×7 = 1760
     Dumbbell Bench Press 28×11 + 28×9 + 28×10 = 840
     Single Arm Lateral Raise (Cable) 6.8×12 + 6.8×12 + 6.8×11 = 238
     Triceps Pushdown 30×9 + 30×8 + 30×8 = 750
     Shrug 80×14 × 3 = 3360
     a pair of dumbbells counts twice (Ivan, 23 Dec 2026): Dumbbell Bench Press 840 × 2 = 1680
     total 1320 + 1760 + 1680 + 238 + 750 + 3360 = 9108 kg
     Pull Up (Assisted) 16×9 + 16×8 + 22.5×8 = 452 kg of help — not in it.*/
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
A.hevyImport(fs.readFileSync(path.join(__dirname,'fixtures','made','hevy-full.csv'),'utf8'));
const S=A.ST.sessions.find(s=>s.date==='2025-06-19');
const asstEn=S&&S.entries.find(en=>A.exAsst(en.exId));

t('the 19 Jun 2025 session is there, with its assisted pull-up',()=>{
  if(!S)throw new Error('no session on 2025-06-19');
  if(!asstEn)throw new Error('no assisted entry');
  eq(A.workSets(asstEn).map(x=>[x.w,x.reps]),[[16,9],[16,8],[22.5,8]],'assisted sets as logged');
});
t('session tonnage is 9108 kg: the 452 kg of help is not lifted weight',()=>{
  eq(A.sessionStats(S).vol,9108,'sessionStats vol');
});
/* Counted by hand off the same rows: seven movements of three working sets = 21,
   the assisted pull-up among them; without its three sets it would read 18. */
t('every set still counts, the assisted ones included: 21 working sets',()=>{
  eq(A.sessionStats(S).sets,21,'sets');
});
t('the exercise page\'s "volume in a session" of the assisted pull-up is 0, not 452',()=>{
  eq(A.volOf(asstEn),0,'volOf assisted');
});
t('a loaded movement keeps its tonnage: Shrug 3360 kg',()=>{
  const en=S.entries.find(en=>/shrug/i.test(en.exId)||/shrug/i.test((A.exById(en.exId)||{}).name||''));
  eq(A.volOf(en),3360,'volOf shrug');
});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
