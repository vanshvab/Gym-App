/* OVERHUMAN — "Muscles this session" holds a muscle against MEV and MRV in DIRECT sets
   (algorithm audit A1, P0-1, claude/qa/algo-audit-program.md)

   What the lifter saw: the sheet added the half sets a muscle gets as a helper
   into the week it compares with MRV, so it said "past MRV" when the muscle was
   inside it. RP's landmarks count a set only for the muscle that is the prime
   mover or is isolated ("Training Volume Landmarks for Muscle Growth",
   rpstrength.com) — the indirect work is already inside the numbers — and
   every other place in the app compares direct sets only (training.js).

   Real data: the owner's full Hevy export (test/fixtures/real/hevy-ivan-full-anon.csv,
   dates moved back 210 days) through the real importer. The expected numbers are
   counted here by a separate rule — every done, non-warm-up, non-odd set of an
   exercise whose catalogue primary muscle is the muscle — not with volumeOf().

   Week of 22 Dec 2025 (moved dates), the last workout of it (28 Dec, "Weak
   Points") opened as the running one: triceps 17 direct sets that week against a
   table MRV of 18 — inside it. The old sheet said 24 and "past MRV".

     node test/session-muscles-direct.test.js                               */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','domain/muscles.js','domain/catalog.js','domain/exercise-names.js',
 'domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js','domain/meso.js','domain/session.js',
 'domain/validate.js','domain/records.js','domain/training.js','domain/session-volume.js',
 'domain/import-formats.js','domain/imports.js','data/strings/ai.js','data/ai-limit.js','data/import.js','data/import-ai.js','data/hevy.js','data/strings/food.js'];
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,RegExp,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    Intl,navigator:{languages:['en-US']},sheet(){},$:()=>null,tr:s=>s,esc:s=>String(s),closeSheet(){},render(){},
    api:async()=>null,signedIn:()=>false,toast(){}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST}};',ctx);
  return ctx.__api;
}
let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
const is=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+', want '+JSON.stringify(b))};
const ok=(c,m)=>{if(!c)throw new Error(m||'not true')};

const A=boot();
A.hevyImport(fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8'));
ok(A.ST.sessions.length===145,'ASSUMPTION BROKEN: the real export imports 145 workouts');

/* The separate rule: direct work sets per muscle over a list of sessions. */
const work=x=>!!(x&&x.done&&!x.warm&&!x.odd&&(x.reps>0||x.sec>0||x.km>0));
/* What a movement's rows count as sets, worked out here apart from the app (S153): each working row 1; an imported
   "dropset" row at the same or a lower weight than the row before is that set's mini-set, half a set, at most one
   more per set (test/hevy-drop-guard.test.js). */
function rowSets(sets,sess,work){
  let n=0,lastW=null,extra=0;
  (sets||[]).filter(work).forEach(x=>{const w=+x.w||0;
    if(sess&&sess.imp&&x.drop&&lastW!=null&&w<=lastW&&n>0){if(extra<1){extra+=0.5;n+=0.5}}else{n++;extra=0}
    lastW=w});
  return n;
}
function direct(ss){
  const o={};
  ss.forEach(s=>(s.entries||[]).forEach(en=>{const e=A.exById(en.exId);if(!e||!A.exCountsVolume(e))return;
    /* every target muscle takes the set whole: a dip is chest and triceps (S20), a close-grip bench triceps and chest (S24) */
    const n=rowSets(en.sets,s,work);if(n)e.pri.forEach(k=>{o[k]=(o[k]||0)+n})}));
  return o;
}
/* A logged workout opened again as the running one: the same entries, nothing in ST.sessions under its id. */
/* The running workout was never imported, so its rows are counted as the logger's (imp:null): an imported "dropset" row
   is folded only in history (dropFold, S153). */
const asDraft=s=>Object.assign(JSON.parse(JSON.stringify(s)),{id:'draft-'+s.id,imp:null});
const weekOf=ws=>A.ST.sessions.filter(s=>s.date>=ws&&s.date<A.addDays(ws,7));

t('the week of 22 Dec 2025: triceps 17 direct sets, inside its MRV of 18 — not "past MRV"',()=>{
  const ss=weekOf('2025-12-22').sort((a,b)=>a.date<b.date?-1:1);
  is(ss.map(s=>s.date),['2025-12-22','2025-12-25','2025-12-26','2025-12-28'],'the real week: ');
  const last=ss[ss.length-1], d=asDraft(last);
  A.ST.sessions.splice(A.ST.sessions.indexOf(last),1);
  try{
    const want=direct(ss);
    is(want.triceps,17,'independent count: ');
    const row=A.sessMuscleRows(d).find(r=>r.k==='triceps');
    ok(row,'no triceps row');
    is([row.after,row.mrv,row.over],[17,18,false],'triceps row (after, mrv, over): ');
  }finally{A.ST.sessions.push(last)}
});

t('every real week: each row\'s week figure is its direct sets, and "over" is direct sets past MRV',()=>{
  const mondays={};A.ST.sessions.forEach(s=>{mondays[A.weekStart(s.date)]=1});
  let rows=0;
  Object.keys(mondays).sort().forEach(ws=>{
    const ss=weekOf(ws).sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0), last=ss[ss.length-1];
    A.ST.sessions.splice(A.ST.sessions.indexOf(last),1);
    try{
      const want=direct(ss.slice(0,-1).concat([asDraft(last)])), before=direct(ss.slice(0,-1));
      A.sessMuscleRows(asDraft(last)).forEach(r=>{rows++;
        const L=A.lm(r.k);
        is([r.before,r.after,r.over],[before[r.k]||0,want[r.k]||0,(want[r.k]||0)>L.mrv],ws+' '+r.k+' (before, after, over): ');
      });
    }finally{A.ST.sessions.push(last)}
  });
  ok(rows>200,'ASSUMPTION BROKEN: only '+rows+' rows checked');
});

t('the help a muscle gets as a helper is kept, apart: triceps from the week\'s presses',()=>{
  /* Half a set for each set in which the muscle assists (training.js, Pelland et al. 2024) —
     shown beside, never added into the landmark comparison. */
  const ss=weekOf('2025-12-22'), last=ss.sort((a,b)=>a.date<b.date?-1:1)[ss.length-1];
  const ind={};ss.forEach(s=>s.entries.forEach(en=>{const e=A.exById(en.exId);if(!e||!A.exCountsVolume(e))return;
    const n=rowSets(en.sets,s,work);(e.sec||[]).forEach(k=>{if(e.pri.indexOf(k)<0)ind[k]=(ind[k]||0)+n*0.5})}));
  A.ST.sessions.splice(A.ST.sessions.indexOf(last),1);
  try{
    const r=A.sessMuscleRows(asDraft(last)).find(x=>x.k==='triceps');
    ok(ind.triceps>0,'ASSUMPTION BROKEN: no indirect triceps work that week');
    is(r.ind,ind.triceps,'indirect triceps, the whole week with today: ');
  }finally{A.ST.sessions.push(last)}
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
