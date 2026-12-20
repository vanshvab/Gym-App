/* OVERHUMAN — the "New record" toast says a record once, and says every one (audit 2, TRK-1, TRK-2, TRK-10)

   Ivan, 15 Dec: «рекорди мають вискакувати, коли вони є». Each case replays a real workout of
   test/fixtures/real/hevy-ivan-full-anon.csv set by set, as the live logger ticks them: the sets of
   the workout already done count as «before». Expected values worked out by hand from the CSV.

   TRK-1  10 Jun 2025, Lateral Raise (Dumbbell): 12.5 × 12, 15 × 12, 12.5 × 12. The best for 12 reps
          or more before that day was 10 kg (10 × 15 on 20 May 2025). So 12.5 × 12 and 15 × 12 are
          records; the third set, 12.5 × 12, is lighter than the 15 × 12 done minutes before — the
          app toasted it anyway. 92.5 × 10 ticked three times is one toast, not three.
   TRK-2  20 May 2025, Bench Press (Barbell): before it, 9 May 2025: 110 × 4, 110 × 4, 90 × 8, 80 × 12.
          120 × 2 is the heaviest set ever (110 before): a record, though 2 reps were never done.
   TRK-10 The same day, 100 × 7: the heaviest done for 7 reps or more before was 90 (90 × 8), so
          100 × 7 is the best for 7 reps — the summary did not list it, as 7 had never been done
          exactly. 90 × 9: the best for 9 or more was 80 (80 × 12): a record for 9 reps too.

     node test/record-toast-once.test.js                                                        */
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
const sessOn=(d,id)=>A.ST.sessions.find(s=>s.date===d&&s.entries.some(e=>e.exId===id));
const setsOf=(d,id)=>[].concat(...sessOn(d,id).entries.filter(e=>e.exId===id).map(e=>e.sets.filter(x=>!x.warm)));


/* the workout as the logger holds it: every set not yet done; tick(i,j) marks one done and asks the toast */
function live(date,exId){
  const s=sessOn(date,exId), sets=setsOf(date,exId).filter(x=>A.isWork(x));
  const draft={id:'draft',date:date,entries:[{exId:exId,sets:sets.map(x=>({w:x.w,reps:x.reps,done:false}))}]};
  const before=A.ST.sessions;A.ST.sessions=before.filter(x=>x.date<date);
  const out=draft.entries[0].sets.map(x=>{x.done=true;return A.isPR(exId,x,draft.id,date,draft)});
  A.ST.sessions=before;
  return{sets:draft.entries[0].sets.map(x=>x.w+' × '+x.reps),toast:out,s};
}

t('precondition: the history is in',()=>{ok(A.ST.sessions.length>100,'sessions '+A.ST.sessions.length)});

t('TRK-1 — Lateral Raise, 10 Jun 2025: the third set, 12.5 × 12 after 15 × 12, is no new record',()=>{
  const r=live('2025-06-10','s_lateral_raise');
  ok(r.sets.join(',')==='12.5 × 12,15 × 12,12.5 × 12','sets '+r.sets.join(','));
  ok(r.toast.join(',')==='true,true,false','toasts '+r.toast.join(','));
});
t('TRK-1 — the same weight and reps ticked three times is one toast, not three',()=>{
  const B='s_bench_press', date='2026-12-15';
  const draft={id:'draft',date:date,entries:[{exId:B,sets:[0,1,2].map(()=>({w:150,reps:10,done:false}))}]};
  const out=draft.entries[0].sets.map(x=>{x.done=true;return A.isPR(B,x,draft.id,date,draft)});
  ok(out.join(',')==='true,false,false','toasts '+out.join(','));
});
t('TRK-1 — a set done earlier in the workout but not ticked yet does not count',()=>{
  const B='s_bench_press', date='2026-12-15';
  const draft={id:'draft',date:date,entries:[{exId:B,sets:[{w:150,reps:10,done:false},{w:150,reps:10,done:false}]}]};
  draft.entries[0].sets[1].done=true;
  ok(A.isPR(B,draft.entries[0].sets[1],draft.id,date,draft)===true,'the only done set is a record');
});
t('TRK-2 — Bench Press, 20 May 2025: 120 × 2 is a new record though 2 reps were never done before',()=>{
  const r=live('2025-05-20','s_bench_press');
  ok(r.sets.join(',')==='110 × 4,120 × 2,100 × 7,90 × 9','sets '+r.sets.join(','));
  ok(r.toast[1]===true,'120 × 2: '+r.toast[1]);
});
t('TRK-10 — Bench Press, 20 May 2025: 100 × 7 and 90 × 9 are records (best before for ≥ 7: 90; for ≥ 9: 80)',()=>{
  const r=live('2025-05-20','s_bench_press');
  ok(r.toast[0]===false,'110 × 4 equals 9 May: '+r.toast[0]);
  ok(r.toast[2]===true,'100 × 7: '+r.toast[2]);
  ok(r.toast[3]===true,'90 × 9: '+r.toast[3]);
  const nb=A.liftNewBests('s_bench_press',r.s);
  const reps=nb.filter(x=>x.kind==='reps').map(x=>x.n+':'+x.w);
  ok(reps.indexOf('7:100')>=0,'the summary lists 100 kg for 7 reps: '+reps.join(' '));
  ok(reps.indexOf('9:90')>=0,'the summary lists 90 kg for 9 reps: '+reps.join(' '));
  ok(!nb.some(x=>x.kind==='reps'&&x.n===8),'8 reps: 90 × 9 only ties 90 × 8 of 9 May: '+reps.join(' '));
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
