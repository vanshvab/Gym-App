/* "An imported Hevy drop set counted as two sets" (Ivan, 21 Dec: «все, що є
   професійним, все, що має сенс, треба додати»; spec
   docs/redesign/training-ideas-2026-12-21.md §4, the guard on a history).

   Hevy writes a drop set as a row of its own, so 32.5 × 9 then a drop to 30 × 10
   and 22.5 × 6 read as three working sets. Now such a row is the mini-set of the
   set before it (domain/stimulus.js dropFold, counted by S153) — only when it
   is a drop: at the same or a lower weight than the row before it. A
   "dropset" row heavier than that, or with no working set before it, stays an
   ordinary set, as it always counted.

   Worked by hand from test/fixtures/made/hevy-full.csv:
     24 rows are "dropset". Walking each movement's rows in order (warm-ups and
     rows with no reps skipped): 22 follow a working set at the same or a lower
     weight, 1 is heavier than the row before, 1 has no working set before it.
     17 Nov 2025, Overhead Triceps Extension (Cable): 30 × 13, 32.5 × 9,
       drop 30 × 10, drop 22.5 × 6, no RPE logged.
       sets: 1 + (1 + min(1, 2 × 0.5)) = 3, not 4.
       stimulating reps: the two main sets have no RIR (unrated); the drops are
       mini-sets, min(10, 5) + min(6, 5) = 10, and 2 sets stay unrated, not 4.
     23 Jun 2025, Face Pull: 30 × 15, drop 35 × 14 (heavier: a set), drop 25 × 12
       (a mini-set of the 35) -> 1 + 1 + 0.5 = 2.5 sets, not 3.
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
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error(m+': got '+x+', expected '+y)}
A.hevyImport(fs.readFileSync(path.join(__dirname,'fixtures','made','hevy-full.csv'),'utf8'));
const NAME=id=>{const e=A.exById(id);return e?e.name:''};
function entryOf(date,re){
  const S=A.ST.sessions.find(s=>s.date===date);if(!S)throw new Error('no session on '+date);
  const en=S.entries.find(e=>re.test(NAME(e.exId)));if(!en)throw new Error('no '+re+' on '+date);
  return{S,en};
}
/* the count of one movement in one session, as the week counts it */
const volOne=(S,en)=>{const v=A.volumeOf([{date:S.date,imp:S.imp,entries:[en]}]).dir;return v[A.exById(en.exId).pri[0]]||0};

t('22 of the 24 imported "dropset" rows are drops: folded into the set before',()=>{
  let n=0;
  A.ST.sessions.forEach(S=>S.entries.forEach(en=>{const w=A.workSets(en);n+=w.length-A.dropFold(w,S).length}));
  eq(n,22,'rows folded');
});
t('Overhead Cable Extension (Hevy: Overhead Triceps Extension (Cable)), 17 Nov 2025: 3 sets, not 4',()=>{
  const{S,en}=entryOf('2025-11-17',/^Overhead Cable Extension/);
  eq(A.workSets(en).map(x=>[x.w,x.reps,!!x.drop]),[[30,13,false],[32.5,9,false],[30,10,true],[22.5,6,true]],'the rows as imported');
  eq(volOne(S,en),3,'sets');
});
t('its drops are a mini-set\'s stimulating reps: 10, with 2 sets unrated, not 4',()=>{
  const{S}=entryOf('2025-11-17',/^Overhead Cable Extension/);
  const one={date:S.date,imp:S.imp,entries:S.entries.filter(e=>/^Overhead Cable Extension/.test(NAME(e.exId)))};
  const st=A.sessionStim(one);
  eq([st.stim,st.unrated],[10,2],'stim, unrated');
});
t('Face Pull, 23 Jun 2025: a heavier "dropset" row stays a set — 2.5, not 3',()=>{
  const{S,en}=entryOf('2025-06-23',/^Face Pull/);
  eq(A.workSets(en).map(x=>[x.w,x.reps]),[[30,15],[35,14],[25,12]],'the rows as imported');
  eq(volOne(S,en),2.5,'sets');
});
t('a drop the logger recorded is not folded: the same rows, not imported, count 4',()=>{
  const{S,en}=entryOf('2025-11-17',/^Overhead Cable Extension/);
  eq(A.volumeOf([{date:S.date,entries:[en]}]).dir[A.exById(en.exId).pri[0]],4,'sets');
});
t('reading does not change the stored sets',()=>{
  const{S,en}=entryOf('2025-11-17',/^Overhead Cable Extension/);
  const before=JSON.stringify(en.sets);A.dropFold(A.workSets(en),S);A.volumeOf([S]);A.sessionStim(S);
  eq(JSON.stringify(en.sets),before,'sets');
});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
