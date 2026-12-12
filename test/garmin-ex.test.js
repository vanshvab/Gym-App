/* OVERHUMAN — every catalogue movement has its Garmin code (domain/garmin-ex.js)

   The table is generated from Garmin's FIT SDK profile (scripts/garmin-exercises.js).
   What this holds:
     - coverage: every built-in movement is either mapped or named in GX_NONE
       (the tibialis work, which Garmin has no category for);
     - every code is a real one: the category exists, the exercise name exists
       IN THAT category;
     - by hand, read off the FIT SDK 21.223 profile (types.exerciseCategory and
       types.<category>ExerciseName) on 10 Dec 2026:
         bench_press 0 / barbell_bench_press 1
         squat 28 / barbell_back_squat 6
         pull_up 21 / close_grip_lat_pulldown 5
         deadlift 8 / romanian_deadlift 23
     - the rules' own regressions: "Narrow Stance Leg Press" once matched "row"
       inside "narrow"; the Tate press is triceps work, not a bench press.

     node test/garmin-ex.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js','domain');
const ctx={};vm.createContext(ctx);
vm.runInContext(['catalog.js','garmin-ex.js'].map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+';globalThis.o={CAT,GX_CAT,GX_NAME,GX_MAP,GX_NONE};',ctx);
const {CAT,GX_CAT,GX_NAME,GX_MAP,GX_NONE}=ctx.o;
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+', want '+JSON.stringify(b))}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const catKey=Object.fromEntries(Object.entries(GX_CAT).map(([k,v])=>[v,k]));
const byName=n=>CAT.find(e=>e.name===n).id;

t('the table read the catalogue (a reading that found nothing would pass everything)',()=>{
  ok(CAT.length>500,'catalogue '+CAT.length); ok(Object.keys(GX_MAP).length>500,'map '+Object.keys(GX_MAP).length);
});
t('coverage: every built-in movement is mapped, or named as having no Garmin category',()=>{
  const none=new Set(GX_NONE), miss=CAT.filter(e=>!GX_MAP[e.id]&&!none.has(e.id)).map(e=>e.id);
  is(miss,[]); ok(GX_NONE.every(id=>/tib|dorsiflexion/.test(id)),'GX_NONE holds more than the tibialis: '+GX_NONE.join(','));
});
t('every code is real: the category exists, the exercise name exists in that category',()=>{
  const bad=[];
  for(const [id,m] of Object.entries(GX_MAP)){
    const k=catKey[m[0]]; if(!k){bad.push(id+': category '+m[0]);continue}
    if(m.length>1&&!Object.values(GX_NAME[k]||{}).includes(m[1]))bad.push(id+': '+k+' has no name '+m[1]);
  }
  is(bad,[]);
});
t('by hand, from the FIT SDK profile',()=>{
  is(GX_MAP[byName('Bench Press')],[0,1]);
  is(GX_MAP[byName('Back Squat')],[28,6]);
  is(GX_MAP[byName('Close Grip Lat Pulldown')],[21,5]);
  is(GX_MAP[byName('Romanian Deadlift')],[8,23]);
  is([GX_CAT.benchPress,GX_NAME.benchPress.barbellBenchPress,GX_CAT.squat,GX_NAME.squat.barbellBackSquat],[0,1,28,6]);
});
t('the rules\' regressions: a leg press is a squat, the Tate press is triceps work',()=>{
  is(GX_MAP[byName('Narrow Stance Leg Press')][0],GX_CAT.squat);
  is(GX_MAP[byName('Tate Press')][0],GX_CAT.tricepsExtension);
  /* the Pallof press is an anti-rotation press: Garmin's core / cableCorePress, not a chop (catalogue audit L-R, 12 Dec) */
  is(GX_MAP[byName('Pallof Press')][0],GX_CAT.core);
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
