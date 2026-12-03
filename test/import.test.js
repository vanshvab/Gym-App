/* OVERHUMAN — imports
   The import layer touches the lifter's whole history, and undo deletes. Both
   are checked here against synthetic exports shaped like the real ones.

     node test/import.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','domain/muscles.js','domain/catalog.js','domain/exercise-names.js',
 'domain/exercise-search.js','domain/exercise-detail.js','domain/stimulus.js','domain/meso.js','domain/session.js',
 'domain/validate.js','domain/records.js','domain/training.js','domain/food.js','domain/diet.js','domain/nutrition.js',
 'domain/activities.js','domain/programs.js','domain/rebuild.js','domain/coach.js','data/hevy.js'];

function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,RegExp,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    LOC:()=>'uk-UA',
    /* the sheet is the UI's; here it is only a sink so the import can finish */
    sheet(){},$:()=>null,tr:s=>s,esc:s=>String(s),closeSheet(){},render(){}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST}};',ctx);
  return ctx.__api;
}

let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}
  catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* Four shrugs on four machines, the trap the old matcher fell into, plus a
   movement the catalogue does not have. */
const WORKOUTS=['title,start_time,end_time,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_kg,reps,rpe',
 'Day A,"1 Mar 2026, 18:00","1 Mar 2026, 19:00",Shrug (Smith Machine),,,0,normal,120,10,8',
 'Day A,"1 Mar 2026, 18:00","1 Mar 2026, 19:00",Shrug (Cable),,,0,normal,40,12,8',
 'Day A,"1 Mar 2026, 18:00","1 Mar 2026, 19:00",Shrug (Dumbbell),,,0,normal,30,12,8',
 'Day A,"1 Mar 2026, 18:00","1 Mar 2026, 19:00",Shrug (Machine),,,0,normal,80,10,8',
 'Day A,"1 Mar 2026, 18:00","1 Mar 2026, 19:00",Standing Calf Raise (Smith),,,0,normal,100,15,8',
 'Day A,"1 Mar 2026, 18:00","1 Mar 2026, 19:00",Preacher Curl (Barbell),,,0,normal,30,10,8',
 'Day A,"1 Mar 2026, 18:00","1 Mar 2026, 19:00",Hip Adduction (Machine),,,0,normal,50,15,8',
 'Day A,"1 Mar 2026, 18:00","1 Mar 2026, 19:00",Warm Up,,,0,normal,0,1,',
 'Day A,"1 Mar 2026, 18:00","1 Mar 2026, 19:00",Totally Invented Lift,,,0,normal,20,10,8',
 'Day B,"3 Mar 2026, 18:00","3 Mar 2026, 19:00",Bench Press (Barbell),,,0,normal,100,5,9'].join('\n');

const MEASURES=['"date","weight_kg","fat_percent","neck_cm","waist_cm","left_bicep_cm","right_bicep_cm"',
 '"1 Mar 2026, 00:00",85,,40,84,37,37',
 '"2 Mar 2026, 00:00",85.2,,,,,',
 '"3 Mar 2026, 00:00",79.0,,,,,',      // the typo: neighbours say about 85
 '"4 Mar 2026, 00:00",85.1,,,,,'].join('\n');

t('Hevy names resolve to the catalogue, and equipment is not thrown away',()=>{
  const A=boot();
  A.hevyImport(WORKOUTS);
  const byName={};
  A.ST.sessions.forEach(s=>s.entries.forEach(e=>{
    const ex=A.exById(e.exId); byName[ex.name]=(byName[ex.name]||0)+1;
  }));
  ['Smith Machine Shrug','Cable Shrug','Dumbbell Shrug','Machine Shrug'].forEach(n=>
    ok(byName[n],'four shrugs must stay four movements, missing '+n));
  ok(byName['Smith Machine Calf Raise'],'the Smith calf raise must not become the machine one');
  ok(byName['Barbell Preacher Curl'],'the barbell preacher curl must not become the machine one');
  ok(byName['Hip Adduction Machine'],'hip adduction must reach the adductor movement');
});

t('only what the catalogue lacks becomes the lifterʼs own exercise',()=>{
  const A=boot();
  A.hevyImport(WORKOUTS);
  const own=A.ST.customEx.map(e=>e.name).sort();
  is(own,['Totally Invented Lift','Warm Up'],'own exercises: ');
  const warm=A.ST.customEx.find(e=>e.name==='Warm Up');
  ok(warm.nomus,'Warm Up is not a movement and must not be asked about');
});

t('measurements import, weight and tape land in their own places',()=>{
  const A=boot();
  A.measureImport(MEASURES);
  is(A.ST.profile.bw.length,4,'weight days: ');
  is(A.ST.profile.ms.length,1,'tape days: ');
  is(A.ST.profile.ms[0].waist,84,'waist: ');
  ok(A.ST.profile.ms[0].bicepL===37&&A.ST.profile.ms[0].bicepR===37,'sides are stored apart');
});

t('a weight that contradicts its neighbours is reported, not corrected',()=>{
  const A=boot();
  A.measureImport(MEASURES);
  const odd=A.bwOddities();
  is(odd.length,1,'one oddity: ');
  is(odd[0].date,'2026-03-03','the odd day: ');
  ok(A.ST.profile.bw.some(b=>b.date==='2026-03-03'&&b.kg===79),'the number itself must be left alone');
});

t('importing the same file twice changes nothing',()=>{
  const A=boot();
  A.hevyImport(WORKOUTS); A.measureImport(MEASURES);
  const before=JSON.stringify([A.ST.sessions.length,A.ST.customEx.length,A.ST.profile.bw.length,A.ST.profile.ms.length]);
  A.hevyImport(WORKOUTS); A.measureImport(MEASURES);
  is(JSON.stringify([A.ST.sessions.length,A.ST.customEx.length,A.ST.profile.bw.length,A.ST.profile.ms.length]),before);
});

t('undo takes back exactly one import and nothing else',()=>{
  const A=boot();
  const snap=()=>[A.ST.sessions.length,A.ST.customEx.length,A.ST.profile.bw.length,A.ST.profile.ms.length];
  const empty=JSON.stringify(snap());
  A.hevyImport(WORKOUTS);
  const afterWorkouts=JSON.stringify(snap());
  A.measureImport(MEASURES);
  const m=A.ST.imports.find(b=>b.kind==='measures'), w=A.ST.imports.find(b=>b.kind==='workouts');
  ok(m&&w,'both imports are on the ledger');
  A.undoImport(m.id);
  is(JSON.stringify(snap()),afterWorkouts,'undoing the measurements must leave the workouts alone: ');
  A.undoImport(w.id);
  is(JSON.stringify(snap()),empty,'undoing both must return to where we started: ');
  is(A.ST.imports.length,0,'the ledger empties with them: ');
});

t('undo leaves a session the lifter logged afterwards alone',()=>{
  const A=boot();
  A.hevyImport(WORKOUTS);
  A.ST.sessions.push({id:'mine',date:'2026-03-05',entries:[],dayName:'Своє'});
  const b=A.ST.imports.find(x=>x.kind==='workouts');
  A.undoImport(b.id);
  is(A.ST.sessions.map(s=>s.id),['mine'],'only the lifterʼs own session survives: ');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
