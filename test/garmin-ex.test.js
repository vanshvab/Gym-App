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
     - 15 Dec, the table checked name by name (Ivan: «Давай так і зробимо»): an
       exact Garmin name only where it is that very movement — the same equipment,
       the same body position, the same grip family (Ivan, 14 Dec: seated and
       standing are different movements). The words of every exact pair are
       compared below; a pair whose words differ but whose movement is the same
       is listed in WORDS_OK with the reason, read off the movement's own card.

     node test/garmin-ex.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js','domain');
const ctx={};vm.createContext(ctx);
vm.runInContext(['catalog.js','garmin-ex.js'].map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+';globalThis.o={CAT,GX_CAT,GX_NAME,GX_MAP,GX_NONE,GX_ALSO,GX_NEAR};',ctx);
const {CAT,GX_CAT,GX_NAME,GX_MAP,GX_NONE,GX_ALSO,GX_NEAR}=ctx.o;
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+', want '+JSON.stringify(b))}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const catKey=Object.fromEntries(Object.entries(GX_CAT).map(([k,v])=>[v,k]));
const byName=n=>CAT.find(e=>e.name===n).id;

t('the table read the catalogue (a reading that found nothing would pass everything)',()=>{
  ok(CAT.length>500,'catalogue '+CAT.length); ok(Object.keys(GX_MAP).length>500,'map '+Object.keys(GX_MAP).length);
});
t('coverage: every catalogue movement is mapped, or listed in GX_NONE with its reason',()=>{
  const miss=CAT.filter(e=>!GX_MAP[e.id]&&!Object.prototype.hasOwnProperty.call(GX_NONE,e.id)).map(e=>e.id+' ('+e.name+')');
  is(miss,[],'a catalogue movement with no Garmin entry (run scripts/garmin-exercises.js): ');
  const ids=new Set(CAT.map(e=>e.id));
  is(Object.keys(GX_MAP).filter(id=>!ids.has(id)),[],'an entry for a movement the catalogue no longer has: ');
  is(Object.keys(GX_NONE).filter(id=>GX_MAP[id]),[],'both mapped and listed as having no code: ');
  is(Object.entries(GX_NONE).filter(([id,why])=>typeof why!=='string'||why.length<10).map(([id])=>id),[],'no reason given: ');
  ok(Object.keys(GX_NONE).every(id=>/tib|dorsiflexion/.test(id)),'GX_NONE holds more than the tibialis: '+Object.keys(GX_NONE).join(','));
});
t('every code is real: the category exists, the exercise name exists in that category',()=>{
  const bad=[];
  for(const [id,m] of Object.entries(GX_MAP)){
    const k=catKey[m[0]]; if(!k){bad.push(id+': category '+m[0]);continue}
    if(m.length>1&&!Object.values(GX_NAME[k]||{}).includes(m[1]))bad.push(id+': '+k+' has no name '+m[1]);
  }
  is(bad,[]);
});
t('every read-back name is real too, and the movement it names exists',()=>{
  const bad=[], ids=new Set(CAT.map(e=>e.id));
  const real=k=>{const [c,n]=k.split('|');return GX_NAME[c]&&Object.prototype.hasOwnProperty.call(GX_NAME[c],n)};
  Object.entries(GX_ALSO).forEach(([k,id])=>{if(!real(k))bad.push('ALSO '+k);if(!ids.has(id))bad.push('ALSO '+k+' -> '+id)});
  Object.entries(GX_NEAR).forEach(([k,l])=>{if(!real(k))bad.push('NEAR '+k);l.forEach(id=>{if(!ids.has(id))bad.push('NEAR '+k+' -> '+id)})});
  is(bad,[]);
});
t('no Garmin name is claimed by two movements, so a set read back names one movement',()=>{
  const by={};
  const pair=m=>{const c=catKey[m[0]];return c+'|'+Object.keys(GX_NAME[c]).find(n=>GX_NAME[c][n]===m[1])};
  Object.entries(GX_MAP).forEach(([id,m])=>{if(m.length>1)(by[pair(m)]=by[pair(m)]||[]).push(id)});
  Object.entries(GX_ALSO).forEach(([k,id])=>(by[k]=by[k]||[]).push(id));
  is(Object.entries(by).filter(([k,l])=>l.length>1).map(([k,l])=>k+': '+l.join(',')),[]);
});

/* ---------- the words of an exact pair agree ---------- */

/* Garmin's words that name equipment, and what our movement must be for them; a category that is equipment. */
const gw=n=>n.replace(/([a-z0-9])([A-Z])/g,'$1 $2').replace(/([a-zA-Z])([0-9])/g,'$1 $2').toLowerCase().split(' ').map(w=>w==='one'?'single':w);
const ow=n=>n.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim().split(' ').map(w=>w==='one'?'single':w);
const EQW={barbell:e=>e.eq==='barbell',dumbbell:e=>e.eq==='dumbbell',dumbell:e=>e.eq==='dumbbell',cable:e=>e.eq==='cable',
  kettlebell:e=>e.eq==='kettlebell',band:e=>e.eq==='band',banded:e=>e.eq==='band',smith:e=>e.eq==='smith',plate:e=>e.eq==='plate',
  ez:e=>/\bez\b/i.test(e.name),trx:e=>/^suspension\b/i.test(e.name),suspended:e=>/^suspension\b/i.test(e.name),
  swiss:e=>/stability ball|swiss/i.test(e.name),medicine:e=>/\bball\b/i.test(e.name),bosu:()=>false,foam:()=>false,wheelchair:()=>false};
const EQCAT={bandedExercises:e=>e.eq==='band',suspension:e=>/^suspension\b/i.test(e.name),sandbag:()=>false,sled:e=>/\bsled\b/i.test(e.name)};
/* Words of body position, grip and limb: said on one side, they must be said on the other. */
const BOTH=['seated','standing','incline','decline','lying','kneeling','hanging','alternating','single','reverse','close','wide','neutral','underhand','mixed','behind','weighted'];
function wordsDiffer(e,c,n){
  const g=gw(n), o=ow(e.name), out=[];
  if(EQCAT[c]&&!EQCAT[c](e))out.push('category '+c);
  g.forEach(w=>{if(EQW[w]&&!EQW[w](e))out.push('Garmin: '+w)});
  if(/body weight/.test(g.join(' '))&&e.eq!=='bodyweight')out.push('Garmin: body weight');
  if(g.includes('machine')&&!g.includes('smith')&&e.eq!=='machine')out.push('Garmin: machine');
  BOTH.forEach(w=>{
    const gi=g.includes(w), oi=o.includes(w);
    if(gi&&!oi)out.push('Garmin: '+w);
    /* Garmin's name without "seated" is the standing lift where it names a seated twin (seatedDumbbellShoulderPress) */
    if(oi&&!gi&&!(w==='standing'&&Object.prototype.hasOwnProperty.call(GX_NAME[c],'seated'+n[0].toUpperCase()+n.slice(1))))out.push('ours: '+w);
  });
  return out;
}
/* Read by hand off each movement's card (domain/exercise-detail.js): the words differ, the movement is the same. */
const WORDS_OK={
  s_single_arm_dumbbell_row:'one-arm row, other hand and knee on a bench; the palm faces in, the neutral grip of every one-arm dumbbell row',
  s_ab_wheel:'the ab wheel is rolled out from the knees unless it is named standing',
  s_knee_push_up:'a knee push up is the kneeling push up',
  s_wide_grip_cable_row:'"a seated cable row with a wide bar" (its card); the standing one is its own movement',
  s_chest_supported_rear_delt_fly:'chest supported = lying face down on an incline bench; a rear delt fly is a reverse fly',
  s_single_arm_cable_rear_delt_fly:'14 Dec, Ivan\'s watch name for it; a rear delt fly is a reverse fly, done standing at the cable',
  s_ez_bar_curl:'an EZ bar curl is done standing; the catalogue has no seated one',
  s_concentration_curl:'a concentration curl is one arm by definition',
  s_zottman_curl:'14 Dec: the Zottman curl is done standing',
  s_bayesian_curl:'14 Dec: the Bayesian curl is the one-arm cable curl with the arm behind the body',
  s_dumbbell_skull_crusher:'a skull crusher is a lying triceps extension',
  s_cable_skull_crusher:'a skull crusher is a lying triceps extension',
  s_ez_bar_skull_crusher:'a skull crusher is a lying triceps extension',
  s_cable_hip_abduction:'"a standing cable abduction" (its card)',
  s_single_leg_calf_raise:'a standing calf raise on one leg; the seated ones are their own movements',
  s_dumbbell_calf_raise:'"a standing calf raise with dumbbells" (its card)',
  s_barbell_calf_raise:'a standing calf raise with a barbell; there is no seated barbell one',
  s_dumbbell_side_bend:'"a side bend holding one dumbbell" (its card): Garmin says weighted for the loaded side bend',
  s_jumping_lunge:'"a lunge switching legs in a jump" (its card): the legs alternate',
  s_kettlebell_snatch:'the kettlebell snatch is one arm',
  s_snatch_grip_deadlift:'11 Dec: the snatch grip is the wide grip',
  'squat|weightedBackSquats':'14 Dec: Ivan\'s sets under it are 60-100 kg, the loaded back squat',
  'pullUp|standingCablePullover':'14 Dec: the straight-arm pulldown is the standing cable pullover',
  'calfRaise|weightedSeatedCalfRaise':'14 Dec: the seated calf raise, loaded',
  'calfRaise|weightedStandingCalfRaise':'14 Dec: the standing calf raise, loaded',
  'lateralRaise|weightedRingDip':'14 Dec: the ring dip, loaded',
  'row|seatedUnderhandGripCableRow':'"a seated cable row with an underhand grip" (its card)',
  'curl|standingAlternatingDumbbellCurls':'the alternating dumbbell curl is done standing; the seated one is its own movement',
  'lunge|weightedCurtsyLunge':'our curtsy lunge holds dumbbells: the loaded curtsy lunge',
  /* T-GX 2 (22 Dec), each read off the card */
  s_dumbbell_external_rotation:'"seated on a bench … the elbow of the working arm on that knee" (its card): the seated one',
  s_single_leg_dumbbell_calf_raise:'a standing calf raise on one leg with a dumbbell (its card); the seated one is Single Leg Seated Calf Raise',
  'row|ropeHandleCableRow':'a rope on the seated cable row; Garmin says standing where its cable row is (cableRowStanding)',
  'pushUp|wallPushUp':'"the hands on a bench or bar; the higher it is, the easier" (the incline push-up card): a wall is the highest',
  'legRaise|legLoweringDrill':'the leg lowering drill is done lying on the back: the lowering half of the lying leg raise'
};
t('an exact name is the same movement: equipment, body position and grip words agree (Ivan, 14 Dec: seated is not standing)',()=>{
  const bad=[];
  const one=(key,e,c,n)=>{const d=wordsDiffer(e,c,n);if(d.length&&!WORDS_OK[key])bad.push(e.name+' -> '+c+'/'+n+': '+d.join(', '))};
  for(const e of CAT){const m=GX_MAP[e.id];if(!m||m.length<2)continue;const c=catKey[m[0]];one(e.id,e,c,Object.keys(GX_NAME[c]).find(n=>GX_NAME[c][n]===m[1]))}
  for(const [k,id] of Object.entries(GX_ALSO)){const [c,n]=k.split('|');one(k,CAT.find(e=>e.id===id),c,n)}
  is(bad,[]);
  /* an excuse for a pair whose words agree, or that is gone, is stale */
  const used=new Set(); for(const e of CAT){const m=GX_MAP[e.id];if(m&&m.length>1&&WORDS_OK[e.id])used.add(e.id)}
  Object.keys(GX_ALSO).forEach(k=>{if(WORDS_OK[k])used.add(k)});
  is(Object.keys(WORDS_OK).filter(k=>!used.has(k)),[],'WORDS_OK names a pair the table does not hold: ');
});
t('the check itself catches the wrong pairs of before 15 Dec',()=>{
  const by=n=>CAT.find(e=>e.name===n);
  ok(wordsDiffer(by('Seated Alternating Dumbbell Shoulder Press'),'shoulderPress','alternatingDumbbellShoulderPress').length,'seated → standing');
  ok(wordsDiffer(by('Donkey Kick'),'bandedExercises','donkeyKick').length,'bodyweight → banded');
  ok(wordsDiffer(by('Reverse Plank'),'suspension','reversePlank').length,'bodyweight → suspension');
  ok(wordsDiffer(by('Around The World'),'sandbag','aroundTheWorld').length,'dumbbell → sandbag');
  is(wordsDiffer(by('Seated Dumbbell Shoulder Press'),'shoulderPress','seatedDumbbellShoulderPress'),[],'the right pair: ');
  is(wordsDiffer(by('Standing Dumbbell Shoulder Press'),'shoulderPress','dumbbellShoulderPress'),[],'the standing twin of a seated name: ');
});

/* ---------- what the person saw ---------- */

/* Numbers read by hand off the FIT SDK 21.223 profile (types.exerciseCategory, types.<category>ExerciseName):
     shoulder_press 24: alternating_dumbbell_shoulder_press 0, dumbbell_shoulder_press 24, seated_barbell_shoulder_press 16
     hip_stability 11 (banded_exercises 37: donkey_kick 10, fire_hydrant 14)     flye 9 (sandbag 44: around_the_world 0)
     plank 19: plank 43 (suspension 49: reverse_plank 22)                        crunch 6: elbow_to_knee_crunch 11, knees_to_elbow 32, leg_extensions 33
     cardio 2 (core 5: swimming 70)                                              squat 28
     hip_raise 10: barbell_hip_thrust_with_bench 1                               curl 7: incline_dumbbell_biceps_curl 22
     row 23: single_arm_neutral_grip_dumbbell_row 24                             core 5: kneeling_ab_wheel 18 */
t('a seated alternating dumbbell press is no longer sent to the watch as the standing one',()=>{
  is(GX_MAP[byName('Seated Alternating Dumbbell Shoulder Press')],[24]);
  is(GX_MAP[byName('Standing Dumbbell Shoulder Press')],[24,24]);
  is(GX_MAP[byName('Seated Overhead Press')],[24,16]);
});
t('bodyweight donkey kicks and fire hydrants are not sent as banded ones, a reverse plank not as a TRX one',()=>{
  is(GX_MAP[byName('Donkey Kick')],[11]); is(GX_MAP[byName('Fire Hydrant')],[11]);
  is(GX_MAP[byName('Reverse Plank')],[19]);
  is(GX_MAP[byName('Around The World')],[9],'the dumbbell around-the-world, not the sandbag one: ');
});
t('an elbow-to-knee crunch is not sent as hanging knees-to-elbows, a swim not as the Pilates "swimming", a leg extension not as an ab exercise',()=>{
  is(GX_MAP[byName('Elbow to Knee')],[6,11]);
  is(GX_MAP[byName('Swimming')],[2]);
  is(GX_MAP[byName('Leg Extension')],[28]);
});
t('common movements that had only a category now carry Garmin\'s own name',()=>{
  is(GX_MAP[byName('Hip Thrust')],[10,1]);
  is(GX_MAP[byName('Incline Dumbbell Curl')],[7,22]);
  is(GX_MAP[byName('Single Arm Dumbbell Row')],[23,24]);
  is(GX_MAP[byName('Plank')],[19,43]);
  is(GX_MAP[byName('Ab Wheel')],[5,18]);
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
  is(GX_MAP[byName('Pallof Press')][0],GX_CAT.chop);
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
