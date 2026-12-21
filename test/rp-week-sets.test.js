/* OVERHUMAN — sets are added per WEEK, an add lands on a day that trains the
   muscle, and the early deload counts RP's muscles (audit TL3, TL9, TL12 against RP Strength, 15 Dec; Ivan, 21 Dec:
   «Да, звісно.» to «Дозволяєш виправити ці помилки в логіці тренувань за
   правилами RP?»)

   What the lifter saw: a muscle trained three times a week gained a set after
   every session — triceps 13 -> 16 in one week — where RP's "Training Volume
   Landmarks for Muscle Growth" says "2s or mix of 1-2: add 1 set next week"
   and "1s on both metrics: add 2-3 sets next week". And neck work added to
   Upper Heavy, a day with no neck in the plan, was reported as "set ceiling"
   and its add dropped.

   Real data: the owner's Hevy export through the real importer; his real
   28 Oct–4 Nov week is week 1 of a five-week block, 11–15 Nov is week 2 (as
   test/rp-same-day.test.js). Expected values by hand from RP's rule.

     node test/rp-week-sets.test.js                                         */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','domain/muscles.js','domain/catalog.js','domain/exercise-names.js',
 'domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js','domain/meso.js','domain/session.js',
 'domain/validate.js','domain/records.js','domain/training.js',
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
const CSV=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8');

/* The owner's block: week 1 = his real 28 Oct–4 Nov days, week 2 = 11–15 Nov. */
const W1=[['2025-10-28',0],['2025-10-30',1],['2025-11-01',2],['2025-11-03',3],['2025-11-04',4],['2025-10-31',5]];
const W2=[['2025-11-11',0],['2025-11-12',1],['2025-11-15',2],['2025-11-13',5]];
const NAMES=['Upper Heavy','Lower Heavy','Upper Light','Lower Light','Arms','Weak Points'];
function block(){
  const A=boot();A.hevyImport(CSV);
  A.ST.sessions=A.ST.sessions.filter(s=>s.date<='2025-11-15');
  const at=d=>{const s=A.ST.sessions.find(x=>x.date===d);ok(s,'ASSUMPTION BROKEN: no real session on '+d);return s};
  const days=W1.map(([d,i])=>({name:NAMES[i],slots:at(d).entries.filter(e=>A.exCountsVolume(A.exById(e.exId))).map(e=>({exId:e.exId,sets:A.workSets(e).length}))}));
  const m=A.newMeso({name:'b',days,weeks:5,startRIR:3,endRIR:0});
  A.ST.mesos.push(m);m.active=true;
  const put=(s,w,di)=>{s.mesoId=m.id;s.week=w;s.dayIdx=di};
  W1.forEach(([d,i])=>put(at(d),1,i));W2.forEach(([d,i])=>put(at(d),2,i));
  return{A,m,at};
}
const exNamed=(A,n)=>{const e=A.CAT.find(x=>x.name===n);ok(e,'ASSUMPTION BROKEN: no '+n);return e};
const sets=(A,en)=>A.workSets(en).map(s=>s.w+'x'+s.reps+(s.rir!=null&&s.rir!==''?'@'+s.rir:''));

const feed=(A,m,s,sore,pump)=>{s.fb={};s.entries.forEach(e=>{const x=A.exById(e.exId);x&&x.pri.forEach(k=>s.fb[k]={sore,pump})});return A.applyFeedback(m,s)};

t('a muscle trained twice a week on "healed well, good pump" answers gains one set a week, not one a session',()=>{
  /* Every muscle of week 2 answered "healed well before this session" (RP's 2)
     with a good pump, sessions read in the order they were done. RP: 2s or a
     mix of 1s and 2s add 1 set next week. So every muscle that was given an
     add at all has exactly one more direct set in week 3 than in week 2. */
  const{A,m,at}=block(), w2=A.plannedDirect(m,2), adds={};
  ['2025-11-11','2025-11-12','2025-11-13','2025-11-15'].forEach(d=>feed(A,m,at(d),1,1).forEach(r=>{if(r.d>0)adds[r.k]=(adds[r.k]||0)+r.d}));
  const ks=Object.keys(adds); ok(ks.length,'ASSUMPTION BROKEN: no muscle was given an add');
  ok(['chest','triceps','back'].some(k=>adds[k]),'ASSUMPTION BROKEN: none of chest, triceps, back trained twice and added');
  const w3=A.plannedDirect(m,3);
  ks.forEach(k=>is(w3[k]-w2[k],1,k+' sets week 2 -> 3'));
});

t('neck work added to Upper Heavy is not reported as a set ceiling, and its set goes to the Weak Points day',()=>{
  /* 11 Nov, Upper Heavy (day 1 of the plan, which has no neck slot): neck
     curl and neck extension, answered "healed well, good pump". Nothing to
     compare with on that day, so performance is unread and the table gives
     +1 for the week. The plan trains neck only on Weak Points (day 6), whose
     week-2 session is done, so the set goes to Weak Points from week 3:
     3 -> 4 direct sets for each of the two neck muscles. */
  const{A,m,at}=block(), w2=A.plannedDirect(m,2);
  const rows=feed(A,m,at('2025-11-11'),1,1).filter(r=>r.k==='neck'||r.k==='neckflex');
  is(rows.length,2,'ASSUMPTION BROKEN: neck rows');
  rows.forEach(r=>{ok(r.why!=='cap','reported as set ceiling');is([r.why,r.d,r.to],['add',1,5],r.k)});
  const w3=A.plannedDirect(m,3);
  is([w3.neck-w2.neck,w3.neckflex-w2.neckflex],[1,1]);
});

t('the early deload is called when 7 of the 13 RP-landmark muscles hit their limit, not held until 9 of all 18',()=>{
  /* His week trains 18 muscles; 5 are provisional — neck, front of the neck,
     adductors, abductors, erectors (no RP guide). RP: deload early when
     "nearly all of your muscles start to hit local MRVs"; the engine's bar is
     half. Half of 13 is 6.5, so 7 RP muscles at MRV call it; under the old
     count 7 of 18 did not (7 x 2 = 14 < 18). 6 do not (12 < 13). */
  const{A,m}=block(), sg0=A.mesoSignals(m);
  is(sg0.trained.length,18,'ASSUMPTION BROKEN: trained muscles');
  is(sg0.trained.filter(k=>A.MUS[k].prov).sort(),['abduct','adduct','erectors','neck','neckflex'],'ASSUMPTION BROKEN: provisional muscles');
  const at=['chest','back','sdelt','triceps','hams','quads'];
  at.forEach(k=>{m.mus=m.mus||{};m.mus[k]={strikes:0,mrv:12,mrvWeek:2,rec:'due'}});
  is(A.mesoSignals(m).endNow,false,'6 of 13');
  m.mus.calves={strikes:0,mrv:12,mrvWeek:2,rec:'due'};
  is(A.mesoSignals(m).endNow,true,'7 of 13');
});

console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
