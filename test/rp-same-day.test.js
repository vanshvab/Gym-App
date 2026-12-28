/* OVERHUMAN — the load target and the performance score read the same session
   (audit TL1, TL2 against RP Strength, 15 Dec; Ivan, 21 Dec: «Да, звісно.» to
   «Дозволяєш виправити ці помилки в логіці тренувань за правилами RP?»)

   What the lifter saw: the Smith Machine Shrug is done on two days of the
   week — Weak Points at 100, Upper Heavy at 80. The logger worked the next
   Weak Points target from the newer 80 kg day, and the scorer then measured
   that set against the 100 kg day: doing exactly what the app asked was scored
   "could not match last week". RP: "add enough weight to get your target RIR
   with the same reps as last week" — the same movement in the same session.

   The data: a Hevy export (test/fixtures/made/hevy-full.csv)
   through the real importer; its six-day week of 4–9 Aug 2025 is
   week 1 of a five-week block, the sessions of 11–16 Aug are week 2 and that
   of 18 Aug the first of week 3. Expected values by
   hand from RP's rule and the engine's published formulas, in each test.

     node test/rp-same-day.test.js                                          */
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
const CSV=fs.readFileSync(path.join(__dirname,'fixtures','made','hevy-full.csv'),'utf8');

/* The block: week 1 = the days of 4–9 Aug, week 2 = 11–16 Aug. */
const W1=[['2025-08-04',0],['2025-08-05',1],['2025-08-06',2],['2025-08-07',3],['2025-08-08',4],['2025-08-09',5]];
const W2=[['2025-08-11',0],['2025-08-12',1],['2025-08-13',2],['2025-08-16',5]];
const NAMES=['Upper Heavy','Lower Heavy','Upper Light','Lower Light','Arms','Weak Points'];
function block(){
  const A=boot();A.hevyImport(CSV);
  A.ST.sessions=A.ST.sessions.filter(s=>s.date<='2025-08-18');
  const at=d=>{const s=A.ST.sessions.find(x=>x.date===d);ok(s,'ASSUMPTION BROKEN: no session on '+d);return s};
  const days=W1.map(([d,i])=>({name:NAMES[i],slots:at(d).entries.filter(e=>A.exCountsVolume(A.exById(e.exId))).map(e=>({exId:e.exId,sets:A.workSets(e).length}))}));
  const m=A.newMeso({name:'b',days,weeks:5,startRIR:3,endRIR:0});
  A.ST.mesos.push(m);m.active=true;
  const put=(s,w,di)=>{s.mesoId=m.id;s.week=w;s.dayIdx=di};
  W1.forEach(([d,i])=>put(at(d),1,i));W2.forEach(([d,i])=>put(at(d),2,i));put(at('2025-08-18'),3,0);
  return{A,m,at};
}
const exNamed=(A,n)=>{const e=A.CAT.find(x=>x.name===n);ok(e,'ASSUMPTION BROKEN: no '+n);return e};
const sets=(A,en)=>A.workSets(en).map(s=>s.w+'x'+s.reps+(s.rir!=null&&s.rir!==''?'@'+s.rir:''));

if(process.argv[2]==='--show'){
  const{A,m,at}=block();
  ['2025-08-09','2025-08-16','2025-08-18','2025-08-08'].forEach(d=>{const s=at(d);console.log(d,'day',s.dayIdx,'week',s.week);
    s.entries.forEach(en=>{const e=A.exById(en.exId);console.log('  ',e&&e.name,'|',sets(A,en).join(' '))})});
  process.exit(0);
}

t('doing exactly the suggested shrug weight is not scored couldn\'t-match',()=>{
  /* By hand. Weak Points (day 6) did the shrug in week 2 at 100 x 15 @RIR 2,
     100 x 15 @1, 80 x 17 @1; Upper Heavy (day 1) did 80 x 18 two days later.
     The best set of the Weak Points session is 100 x 15 with 2 in reserve.
     Week 3 of a five-week block asks RIR 2 (3,2,2,1,0): the same reserve as
     last time, so RP's step is the same load and one more rep — 100 x 16. */
  const{A,m}=block(), sh=exNamed(A,'Smith Machine Shrug');
  is(A.rirFor(m,3),2,'ASSUMPTION BROKEN: week 3 RIR');
  const sg=A.suggestLoad(sh.id,m,3,{dayIdx:5,date:'2025-08-23'});
  ok(sg,'no target');
  is([sg.w,sg.reps,sg.k],[100,16,'steady'],'Weak Points week 3 shrug target');
  /* The lifter does exactly that, three sets at RIR 2, and the session is
     scored. Against the same day's 100 x 15 @2: reps at 100 kg = 15, margin
     = 16 + 2 - 15 = 3, inside [target 2, target + 2) — score 1, "as planned". */
  const s={id:'w3d5',date:'2025-08-23',mesoId:m.id,week:3,dayIdx:5,entries:[{exId:sh.id,sets:[0,1,2].map(()=>({w:100,reps:16,rir:2,done:true}))}]};
  A.ST.sessions.unshift(s);
  const p=A.perfOfEntry(m,s,s.entries[0]);
  ok(p,'no score');
  is(p.scores,[1,1,1],'shrug scores');
});

t('hammer curls and overhead extensions on the Weak Points day are not scored against the Arms day',()=>{
  /* Week 1's Weak Points day had neither movement; the Arms day did. A
     different day of the plan is a different session: nothing to compare, so
     no score at all (before, biceps was marked "drop" from the Arms day). */
  const{A,m,at}=block(), s=at('2025-08-16');
  ['Hammer Curl','Overhead Cable Extension'].forEach(n=>{
    const en=s.entries.find(e=>e.exId===exNamed(A,n).id); ok(en,'ASSUMPTION BROKEN: no '+n+' on 16 Aug');
    is(A.perfOfEntry(m,s,en),null,n);
  });
});

t('a heavier lateral raise set after a lighter one is not scored couldn\'t-match',()=>{
  /* Same day, week 1: 6.8 x 14 @2, 6.8 x 14 @1, 6.8 x 11 @2 — best by 1RM
     with the reserve is 6.8 x 14 @2. Week 2: 6.8 x 14, 9 x 7 @0, 6.8 x 9 @0,
     4.5 x 14 @1, 4.5 x 13 @2 — best is 9 x 7 @0 (9 x (1 + 7/30) = 11.1 against
     6.8 x 14 with no reserve logged, 10.0). Last week's 14 reps carried to
     9 kg: (30 + 14) x 6.8 / 9 - 30 = 3.2; margin 7 + 0 - 3.2 = 3.8, inside
     [2, 4) — 1, three times (three sets on both sides). Set by set, the third
     (6.8 x 9 @0 against 6.8 x 11 @2) read as a 3. */
  const{A,m,at}=block(), s=at('2025-08-16'), en=s.entries.find(e=>e.exId===exNamed(A,'Cable Lateral Raise').id);
  is(A.perfOfEntry(m,s,en).scores,[1,1,1]);
});

t('lowering the shrug weight for the last set is not scored couldn\'t-match',()=>{
  /* Same day, week 1: 100 x 17 @1, 90 x 17 @3, 90 x 19 @2 — best 100 x 17 @1.
     Week 2: 100 x 15 @2, 100 x 15 @1, 80 x 17 @1 — best 100 x 15 @2. Margin
     15 + 2 - 17 = 0: matched only inside the planned reserve of 2 — 2, three
     times. Set by set, 80 x 17 @1 against 90 x 19 @2 read as a 3. */
  const{A,m,at}=block(), s=at('2025-08-16'), en=s.entries.find(e=>e.exId===exNamed(A,'Smith Machine Shrug').id);
  is(A.perfOfEntry(m,s,en).scores,[2,2,2]);
});

console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
