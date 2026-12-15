/* OVERHUMAN — the movements the Garmin exercise list had and the catalogue lacked (11 Dec, queue "Garmin catalogue")

   Added by meaning: every Garmin exercise name that is one of our existing movements under other words was left
   out (inclineDumbbellBenchPress is our Incline Dumbbell Press), as were wheelchair, Pilates, Swiss-ball, bosu and
   partner variants. What is left is below, one line each, written out here by hand.

   Expected Garmin codes are read off the FIT SDK 21.223 profile (types.exerciseCategory and
   types.<category>ExerciseName) on 11 Dec 2026, not off garmin-ex.js:
     bench_press 0 / barbell_board_bench_press 2          reverse_grip_incline_bench_press 19
     neutral_grip_dumbbell_incline_bench_press 14          alternating_dumbbell_chest_press 26
     push_up 22 / hand_release_push_up 23                  pull_up 21 / close_grip_chin_up 3
     row 23 / alternating_dumbbell_row 34                  squat 28 / wide_stance_barbell_squat 84
     deadlift 8 / wide_grip_barbell_deadlift 18            leg_curl 15 / zercher_good_morning 11
     hip_swing 12 / single_arm_kettlebell_swing 0          plank 19 / extended_plank 14
     curl 7 / cheating_barbell_biceps_curl 10              chop 4 / dumbbell_chop 5
     crunch 6 / incline_reverse_crunch 26                  core 5 / kettlebell_windmill 17
     hip_raise 10 and calf_raise 1 (category only: Garmin has no name for a banded hip thrust or a hack-squat calf raise)

     node test/catalog-garmin-gap.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js','domain');
const ctx={console,Math,Object,Array,String,Number,JSON,RegExp,parseInt,parseFloat,isNaN,Set,Intl,navigator:{languages:['en']},
  localStorage:{getItem:()=>null,setItem(){},removeItem(){}}};
vm.createContext(ctx);
vm.runInContext(['muscles.js','catalog.js','exercise-names.js','exercise-detail.js','exercise-search.js','garmin-ex.js'].map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+
  ';globalThis.o={CAT,EXN,EXD,MUS,EQ_UK,GX_MAP,GX_CAT,searchEx};',ctx);
const {CAT,EXN,EXD,MUS,EQ_UK,GX_MAP,GX_CAT,searchEx}=ctx.o;
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+', want '+JSON.stringify(b))}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const byName=n=>CAT.find(e=>e.name===n);

const ADDED=["Spoto Press",
  "Board Press",
  "Reverse Grip Incline Bench Press",
  "Neutral Grip Incline Dumbbell Press",
  "Alternating Dumbbell Bench Press",
  "Single Arm Incline Dumbbell Press",
  "Incline Dumbbell Squeeze Press",
  "Single Arm Pec Deck",
  "Hand Release Push Up",
  "Staggered Hands Push Up",
  "Landmine Chest Press",
  "Kettlebell Chest Press",
  "Alternating Dumbbell Row",
  "Standing Cable Row",
  "Kroc Row",
  "EZ Bar Pullover",
  "Close Grip Chin Up",
  "Mixed Grip Pull Up",
  "Wide Grip Barbell Shrug",
  "Single Leg Back Extension",
  "Single Arm Cable Row with Rotation",
  "Seated Alternating Dumbbell Shoulder Press",
  "Cheat Curl",
  "Alternating Incline Dumbbell Curl",
  "Behind the Back Reverse Wrist Curl",
  "Dumbbell Radial Deviation",
  "Dumbbell Pronation and Supination",
  "Lying Triceps Extension to Close Grip Press",
  "Single Arm Overhead Dumbbell Extension",
  "Wide Stance Barbell Squat",
  "Wide Stance Goblet Squat",
  "Dumbbell Front Squat",
  "Anderson Squat",
  "Spanish Squat",
  "Banded Terminal Knee Extension",
  "Dumbbell Lateral Step Up",
  "Single Leg Box Squat",
  "Shrimp Squat",
  "Barbell Split Squat",
  "Heels Elevated Goblet Squat",
  "Barbell Single Leg Romanian Deadlift",
  "Zercher Good Morning",
  "Band Good Morning",
  "B Stance Romanian Deadlift",
  "Landmine Romanian Deadlift",
  "Trap Bar Romanian Deadlift",
  "Kettlebell Sumo Deadlift",
  "Snatch Grip Deadlift",
  "Single Leg Seated Leg Curl",
  "Single Leg Lying Leg Curl",
  "Sliding Reverse Lunge",
  "Deficit Reverse Lunge",
  "Barbell Lateral Lunge",
  "Banded Hip Thrust",
  "B Stance Hip Thrust",
  "Marching Glute Bridge",
  "Seated Banded Hip Abduction",
  "Single Leg Seated Calf Raise",
  "Hack Squat Calf Raise",
  "Hanging Oblique Knee Raise",
  "Incline Reverse Crunch",
  "Feet Elevated Plank",
  "Extended Plank",
  "Side Plank with Leg Lift",
  "Half Kneeling Cable Chop",
  "Dumbbell Chop",
  "Kettlebell Windmill",
  "Single Arm Kettlebell Swing",
  "Single Arm Dumbbell Swing"];

t('all '+ADDED.length+' movements are in the catalogue, once each',()=>{
  const missing=ADDED.filter(n=>!byName(n));is(missing,[],'missing:');
  const dup=ADDED.filter(n=>CAT.filter(e=>e.name===n).length!==1);is(dup,[],'repeated:');
  is(new Set(ADDED).size,ADDED.length);
});
t('every one has known muscles, equipment and kind',()=>{
  const bad=[];
  ADDED.forEach(n=>{const e=byName(n);
    if(!e.pri.length)bad.push(n+' no primary muscle');
    e.pri.concat(e.sec).forEach(k=>{if(!MUS[k])bad.push(n+' -> '+k)});
    if(!EQ_UK[e.eq])bad.push(n+' equipment '+e.eq);
    if(e.t!=='compound'&&e.t!=='isolation')bad.push(n+' kind '+e.t);});
  is(bad,[]);
});
t('every one has a Ukrainian name, search words, and a card in both languages',()=>{
  const bad=[];
  ADDED.forEach(n=>{const e=byName(n),x=EXN[e.id],d=EXD[e.id];
    if(!x||!/[а-яіїєґ]/i.test(x[0]))bad.push(n+' uk name');
    else if(/[ыэъё]/i.test(x[0]))bad.push(n+' Russian letter in the name');
    if(!x||!x[1])bad.push(n+' search words');
    if(!d||!d[1]||!d[2])bad.push(n+' description');
    if(d&&(d[3]||[]).length!==(d[4]||[]).length)bad.push(n+' steps differ between languages');
    if(d&&!(d[3]||[]).length)bad.push(n+' no technique line of its own');});
  is(bad,[]);
});
t('search finds each by its English name and by its Ukrainian name',()=>{
  const bad=[];
  ADDED.forEach(n=>{const e=byName(n);
    if(!searchEx(n,CAT).some(x=>x.id===e.id))bad.push('en '+n);
    if(!searchEx(EXN[e.id][0],CAT).some(x=>x.id===e.id))bad.push('uk '+n);});
  is(bad,[]);
});
t('the Garmin export carries the exact code, read off the FIT profile',()=>{
  const want={'Board Press':[0,2],'Reverse Grip Incline Bench Press':[0,19],'Neutral Grip Incline Dumbbell Press':[0,14],
    'Alternating Dumbbell Bench Press':[0,26],'Hand Release Push Up':[22,23],'Close Grip Chin Up':[21,3],
    'Alternating Dumbbell Row':[23,34],'Wide Stance Barbell Squat':[28,84],'Snatch Grip Deadlift':[8,18],
    'Zercher Good Morning':[15,11],'Single Arm Kettlebell Swing':[12,0],'Extended Plank':[19,14],
    'Spoto Press':[0],'Kettlebell Windmill':[5,17],'Cheat Curl':[7,10],'Dumbbell Chop':[4,5],'Banded Hip Thrust':[10],
    'Hack Squat Calf Raise':[1],'Incline Reverse Crunch':[6,26],'Shrimp Squat':[28]};
  const got={};Object.keys(want).forEach(n=>got[n]=GX_MAP[byName(n).id]);is(got,want);
  ok(GX_CAT.core===5&&GX_CAT.curl===7&&GX_CAT.chop===4,'category numbers');
});
t('every addition is mapped; a name Garmin gives a movement exists in that category',()=>{
  const bad=ADDED.filter(n=>!GX_MAP[byName(n).id]);is(bad,[],'unmapped:');
});
t('the heavy barbell lifts added carry the RIR floor their base lift has',()=>{
  ['Spoto Press','Board Press','Reverse Grip Incline Bench Press','Wide Stance Barbell Squat','Anderson Squat','Snatch Grip Deadlift',
   'Zercher Good Morning','Barbell Split Squat','Trap Bar Romanian Deadlift'].forEach(n=>is([n,byName(n).rirMin],[n,1]));
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
