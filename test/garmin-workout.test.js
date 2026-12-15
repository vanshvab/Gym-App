/* OVERHUMAN — a plan day as Garmin workout steps (domain/garmin-workout.js)

   The steps are the FIT protocol's workout_step messages (FIT SDK profile):
   intensity 0 active / 1 rest; duration_type 29 reps (value = reps), 0 time
   (value in ms), 6 repeat until steps complete (value = first step to repeat,
   target_value = times); exercise_weight in kilograms, as the FIT SDK's Encoder
   takes it (checked by encoding these steps with the official SDK and decoding
   them back: 80 kg comes back as 80). The codes are the real
   catalogue's (domain/garmin-ex.js): bench press 0/1, back squat 28/6, barbell
   curl category 7 (curl), rope pushdown category 30 (triceps extension), plank
   category 19.

   Every expected step below is written out by hand from those rules.

     node test/garmin-workout.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js','domain');
const ctx={};vm.createContext(ctx);
vm.runInContext(['catalog.js','garmin-ex.js','garmin-workout.js'].map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+
  ';globalThis.o={gwDay,gwFitSteps,gwHash,CAT};',ctx);
const {gwDay,gwFitSteps,gwHash,CAT}=ctx.o;
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+'\n got  '+JSON.stringify(a)+'\n want '+JSON.stringify(b))}
const nameOf=id=>CAT.find(e=>e.id===id).name;

/* Upper day: bench 3 × (suggested 80 kg × 8) rest 120 s; back squat 2 × 5–8, no
   load yet, rest 180 s; curl 3 + rope pushdown 2 as a superset, rest 60 s. */
const SLOTS=[{exId:'s_bench_press',repLow:6,repHigh:10,rest:120},{exId:'s_back_squat',repLow:5,repHigh:8,rest:180},
  {exId:'s_barbell_curl',repLow:10,repHigh:15,rest:60,ss:'a'},{exId:'s_rope_pushdown',repLow:12,repHigh:15,rest:60,ss:'a'}];
const SETS=[3,2,3,2];
const O={sets:i=>SETS[i],name:nameOf,load:id=>id==='s_bench_press'?{w:80,reps:8}:null,timed:()=>0};

/* by hand from the FIT SDK 21.223 profile: curl 7 / barbellBicepsCurl 3; triceps_extension 30 / rope_pressdown 19
   (named since 14 Dec; before, both went with the category alone). */
t('the day\'s FIT steps, by hand: exercise, rest, a repeat pointing back; a superset repeats as one',()=>{
  is(gwFitSteps(gwDay('Upper A',SLOTS,O)),[
    {messageIndex:0,intensity:0,wktStepName:'Bench Press',durationType:29,durationValue:8,exerciseCategory:0,exerciseName:1,exerciseWeight:80},
    {messageIndex:1,intensity:1,durationType:0,durationValue:120000},
    {messageIndex:2,durationType:6,durationValue:0,targetValue:3},
    {messageIndex:3,intensity:0,wktStepName:'Back Squat',durationType:29,durationValue:5,exerciseCategory:28,exerciseName:6},
    {messageIndex:4,intensity:1,durationType:0,durationValue:180000},
    {messageIndex:5,durationType:6,durationValue:3,targetValue:2},
    {messageIndex:6,intensity:0,wktStepName:'Barbell Curl',durationType:29,durationValue:10,exerciseCategory:7,exerciseName:3},
    {messageIndex:7,intensity:0,wktStepName:'Rope Pushdown',durationType:29,durationValue:12,exerciseCategory:30,exerciseName:19},
    {messageIndex:8,intensity:1,durationType:0,durationValue:60000},
    {messageIndex:9,durationType:6,durationValue:6,targetValue:3}]);
});
t('a held movement goes by time; one set needs no repeat; a slot with no sets this week is left out',()=>{
  const m=gwDay('Core',[{exId:'s_plank',rest:45},{exId:'s_bench_press',repLow:8,repHigh:8,rest:90}],
    {sets:i=>[1,0][i],name:nameOf,timed:id=>id==='s_plank'?60:0,load:()=>null});
  /* plank 19 / plank 43 in the FIT SDK 21.223 profile: since 15 Dec the plank carries Garmin's own name, not the category alone */
  is(gwFitSteps(m),[{messageIndex:0,intensity:0,wktStepName:'Plank',durationType:0,durationValue:60000,exerciseCategory:19,exerciseName:43},
    {messageIndex:1,intensity:1,durationType:0,durationValue:45000}]);
});
t('the lifter\'s own movement goes with its name only; the range is kept on the step for the screen',()=>{
  const m=gwDay('Own',[{exId:'c_mine',repLow:8,repHigh:12,rest:60}],{sets:()=>2,name:()=>'Kettlebell thing',load:()=>null,timed:()=>0});
  is(m.steps[0].steps[0],{kind:'exercise',exId:'c_mine',name:'Kettlebell thing',cat:null,sub:null,reps:8,range:[8,12]});
  is(gwFitSteps(m)[0],{messageIndex:0,intensity:0,wktStepName:'Kettlebell thing',durationType:29,durationValue:8});
});
t('the fingerprint moves when the plan moves, and only then',()=>{
  const a=gwHash(gwDay('Upper A',SLOTS,O)), b=gwHash(gwDay('Upper A',SLOTS,O));
  const c=gwHash(gwDay('Upper A',SLOTS,Object.assign({},O,{sets:i=>[4,2,3,2][i]})));
  is([a===b,a===c],[true,false]);
});
t('more than 100 steps is refused rather than cut',()=>{
  const many=Array.from({length:40},(_,i)=>({exId:'s_bench_press',repLow:8,repHigh:8,rest:60}));
  is(gwFitSteps(gwDay('Too long',many,{sets:()=>3,name:nameOf,load:()=>null,timed:()=>0})),null);
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
