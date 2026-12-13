/* OVERHUMAN — the starting volume the lifter accepted is where every new block starts,
   and it is learned against the start the plan really had
   (algorithm audit A1, P1-5 and P1-6, claude/qa/algo-audit-program.md)

   What went wrong:
   · P1-6: a block whose back started at 12 sets (the library's Upper/Lower week)
     and broke in week 2 — still sore, or reps down — is evidence the start was
     too high. The learner compared its estimate with RP's table MEV (10), found
     nothing below it to propose ("floor"), and the next block started at 12
     again. The value in force is what the plan starts at, not the table.
   · P1-5: an accepted starting volume was applied only by the quick "repeat the
     block"; a block started from the run screen — the library, the builder,
     the draft, "start again" — all go through startPlan and kept the old start.

   Data: no real history holds an RP block (the owner's Hevy export has none —
   test/fixtures/real/README.md), so the block is the real library week
   (programs.js, ul4) on the real catalogue, two weeks logged with RP's soreness
   answer. Expected values by hand from learn.js's rule: a break at the start
   proposes the start minus at most two sets (LRN.startStep), never under the
   table MEV: back 12 → 10 (MEV 10).

     node test/learn-start-applied.test.js                                  */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
/* The app's own scripts in index.html's order: core, domain and the pure data files. */
const html=fs.readFileSync(path.join(__dirname,'..','public','index.html'),'utf8');
const FILES=[...html.matchAll(/src="js\/([^"]+)"/g)].map(m=>m[1])
  .filter(f=>/^(core|domain)\//.test(f)||/^data\/strings\//.test(f)||f==='data/foods.js');
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,isFinite,RegExp,Set,Map,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    Intl,navigator:{languages:['en-US']},render(){},renderBg(){},toast(){}};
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

/* The library's Upper/Lower block with weeks 1 and 2 logged as planned; week 2's
   soreness answer is `sore2` for every muscle (3 = still sore now, RP's scale). */
function block(A,sore2,start){
  const m=A.programMeso('ul4',null,4);m.goal='bulk';m.start=start;A.ST.mesos.push(m);
  [1,2].forEach(w=>m.days.forEach((d,di)=>{
    const fb={};d.slots.forEach(sl=>A.exById(sl.exId).pri.forEach(k=>{fb[k]={sore:w===2?sore2:1,pump:1}}));
    A.ST.sessions.unshift({id:m.id+'-'+w+'-'+di,date:A.addDays(start,(w-1)*7+di),mesoId:m.id,week:w,dayIdx:di,fb,
      entries:d.slots.map(sl=>({exId:sl.exId,sets:Array.from({length:sl.ws[w-1]},()=>({w:50,reps:10,rir:2,done:true,warm:false}))}))});
  }));
  return m;
}
function fresh(){const A=boot();A.ST.profile.goal='bulk';A.ST.learn={on:true,dec:{}};return A}

t('a block that started back at 12 and broke in week 2 proposes starting lower: 12 → 10',()=>{
  const A=fresh(), m=block(A,3,'2026-10-05');
  is([A.plannedDirect(m,1).back,A.MUS.back.mev],[12,10],'ASSUMPTION BROKEN: the library starts back at 12, MEV 10 ');
  const r=A.learnStart('back');
  is([r.inForce,r.propose,r.dir],[12,10,-1],'in force, proposal, direction: ');
});

t('a block that held at its start proposes nothing down',()=>{
  const A=fresh(); block(A,1,'2026-10-05');
  const r=A.learnStart('back');
  ok(!(r.dir<0),'a held start proposed going down: '+JSON.stringify([r.inForce,r.propose]));
});

t('an accepted start is where a block started from the run screen begins (startPlan)',()=>{
  const A=fresh(); block(A,3,'2026-10-05');
  ok(A.learnDecide('start:back','accept'),'the proposal could not be accepted');
  const days=A.programDays('ul4',null,4);
  is(days.reduce((a,d)=>a+d.slots.filter(s=>A.exById(s.exId).pri[0]==='back').reduce((b,s)=>b+s.sets,0),0),12,'ASSUMPTION BROKEN: the written week holds 12 back sets ');
  const r=A.startPlan({name:'Upper/Lower',days,run:'meso',tpl:'ul4'});
  ok(r.ok,'startPlan refused');
  is(A.plannedDirect(r.meso,1).back,10,'week 1 back sets of the new block: ');
  /* the rest of the plan is as written */
  is(A.plannedDirect(r.meso,1).chest,8,'chest is untouched: ');
});

t('a plan run without a block takes no learned block start',()=>{
  const A=fresh(); block(A,3,'2026-10-05');A.learnDecide('start:back','accept');
  const r=A.startPlan({name:'Plain',days:A.programDays('ul4',null,4),run:'plain'});
  is(A.plannedDirect(r.meso,1).back,12,'plain plan back sets: ');
});

t('a program brought over with its weeks written out keeps the author\'s sets (T50 + P1-5)',()=>{
  /* data/program-import.js hands startPlan each slot's sets for every working
     week as the author wrote them (wk, dlw — PROGF.blockPlan). A learned start
     moves a muscle's sets in every week of a slot (changeMuscleSets), so it
     would flatten the author's ramp. Expected: every slot's weeks exactly as
     written — numbers below set by hand, one more set in weeks 3 and 4. */
  const A=fresh(); block(A,3,'2026-10-05');A.learnDecide('start:back','accept');
  const days=A.programDays('ul4',null,4).map(d=>({...d,slots:d.slots.map(s=>({...s,wk:[s.sets,s.sets,s.sets+1,s.sets+1],dlw:2}))}));
  const want=days.map(d=>d.slots.map(s=>[s.sets,s.sets,s.sets+1,s.sets+1]));
  const r=A.startPlan({name:'Imported guide',days,run:'meso',weeks:4,startRIR:3,endRIR:1,kind:'custom'});
  ok(r.ok,'startPlan refused');
  is(r.meso.days.map(d=>d.slots.map(s=>s.ws)),want,'weeks as written: ');
  is(A.plannedDirect(r.meso,1).back,12,'week 1 back sets as written: ');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
