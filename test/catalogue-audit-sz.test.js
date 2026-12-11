/* OVERHUMAN — catalogue audit, S to Z: the data part (Ivan, 11 Dec: "every exercise checked fully").

   Every movement whose English name starts with S to Z was read by hand: the muscles that go into the week's
   sets against MEV/MRV, the type (it sets the rep range), equipment, station, what a set records, the
   bodyweight share and the Garmin code. This file holds the corrections; the photo manifest and the
   technique of the range join it once the shared text mechanism for the catalogue is in main.

   What was wrong, and fails here if it comes back:
     - bracing counted as ab sets on one-arm presses and the Z press (half a set of abs per set of presses);
     - Windshield Wiper counted as abs although the movement is trunk rotation; Spiderman counted glutes;
       Sit Up counted quads (hip flexors helping); Toes to Bar counted forearms (a grip, as for the hanging leg raise);
     - the safety bar squat counted lats ('back') for the load the spinal erectors carry; swings likewise;
     - shrugs typed compound (5–10 reps) though they are one joint action; a hip thrust and a press typed isolation;
     - Garmin codes from the wrong category: a seated or one-arm dumbbell press sent to the watch as a bench press,
       swimming as a Pilates floor drill, sled work as a squat, Shoulder Taps as a crunch;
     - a standing cable row asked for the seated low-row station, the Spoto press for no bench at all.
   Expected values are written by hand; the Garmin numbers are read off Garmin's FIT SDK profile 21.223
   (types.exerciseCategory, types.<category>ExerciseName), not off our table.

     node test/catalogue-audit-sz.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const JS=path.join(__dirname,'..','public','js');
const ctx={console,Math,Object,Array,String,Number,JSON,RegExp,parseInt,parseFloat,isNaN,Set,Map};
vm.createContext(ctx);
['domain/muscles.js','domain/catalog.js','domain/exercise-search.js','domain/garmin-ex.js','domain/stations.js']
  .forEach(f=>vm.runInContext(fs.readFileSync(path.join(JS,f),'utf8'),ctx));
vm.runInContext('globalThis.__o={CAT,GX_MAP,exTrack,trackVolume,stationNeed,repRange};',ctx);
const A=ctx.__o;
const byId={};A.CAT.forEach(e=>byId[e.id]=e);
const RANGE=A.CAT.filter(e=>/^[S-Z]/i.test(e.name));

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

t('the range is read (a reading that found nothing would pass everything)',()=>ok(RANGE.length>=171,'S-Z movements: '+RANGE.length));

t('every S-Z movement counts toward some muscle, or records time or distance',()=>{
  is(RANGE.filter(e=>!e.pri.length&&A.trackVolume(A.exTrack(e))).map(e=>e.name),[]);
});

t('bracing is not counted as ab sets on one-arm presses',()=>{
  ['s_single_arm_cable_chest_press','s_single_arm_dumbbell_bench_press','s_single_arm_dumbbell_press',
   's_single_arm_incline_dumbbell_press','s_z_press'].forEach(id=>ok(byId[id].pri.concat(byId[id].sec).indexOf('abs')<0,id+' counts abs'));
});

t('muscles read by hand from the movement',()=>{
  is(byId.s_windshield_wiper.pri,['obliques'],'windshield wiper is rotation');
  is(byId.s_spiderman.sec,['abs'],'spiderman: no glutes');
  is(byId.s_sit_up.sec,[],'sit up: hip flexors are not quads');
  is(byId.s_toes_to_bar.sec,[],'toes to bar: grip is not forearm volume');
  is(byId.s_safety_bar_squat.sec,['glutes','erectors'],'safety bar squat');
  is(byId.s_single_arm_kettlebell_swing.sec,['hams','erectors'],'swing');
  is(byId.s_shoulder_taps.sec,['obliques','fdelt'],'shoulder taps resist rotation');
});

t('one joint action is isolation, a press or a thrust is compound — which sets the rep range',()=>{
  is(A.repRange(byId.s_trap_bar_shrug),[10,20],'trap bar shrug');
  is(A.repRange(byId.s_wide_grip_barbell_shrug),[10,20],'wide grip shrug');
  is(byId.s_squeeze_press.t,'compound'); is(byId.s_single_leg_dumbbell_hip_thrust.t,'compound');
});

t('bodyweight movements carry their share of bodyweight',()=>{
  is([byId.s_shrimp_squat.bwf,byId.s_single_leg_box_squat.bwf,byId.s_staggered_hands_push_up.bwf,byId.s_sternum_pull_up.bwf],[0.88,0.88,0.69,1]);
});

t('Garmin codes match the movement (numbers from the FIT SDK profile, by hand)',()=>{
  /* shoulderPress 24 / seatedDumbbellShoulderPress 17, singleArmDumbbellShoulderPress 18; plank 19 / sidePlank 66,
     straightArmPlankWithShoulderTouch 94; cardio 2; warmUp 31; sled 45 / push 4; tricepsExtension 30 / tricepsPressdown 39. */
  const want={s_seated_dumbbell_press:[24,17],s_single_arm_dumbbell_press:[24,18],s_side_plank:[19,66],s_shoulder_taps:[19,94],
    s_swimming:[2],s_warm_up:[31],s_sled_push:[45,4],s_sled_pull:[45],s_triceps_pushdown:[30,39]};
  Object.keys(want).forEach(id=>is(A.GX_MAP[id],want[id],id));
});

t('stations: a standing cable row needs any pulley, the Spoto press a bench-press bench',()=>{
  is(A.stationNeed(byId.s_standing_cable_row),['cable']);
  is(A.stationNeed(byId.s_single_arm_cable_row_with_rotation),['cable']);
  is(A.stationNeed(byId.s_seated_cable_row),['lowrow'],'the seated row still needs the low row');
  is(A.stationNeed(byId.s_spoto_press),['barbell','benchpress']);
  is(A.stationNeed(byId.s_single_leg_seated_calf_raise),['dumbbell','bench']);
});

console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
