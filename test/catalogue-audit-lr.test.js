/* OVERHUMAN — catalogue audit, range L–R (11–12 Dec 2026, Ivan: "every exercise checked in full").
   This file holds the audit's DATA corrections for the movements whose English name starts with L to R: what each
   one trains, how it is loaded, where it is done and which Garmin exercise it is. Each expected value below was
   worked out from the movement (its joint actions, its equipment, the FIT SDK 21.223 profile), not read off the code.
   The technique text and the photos of the range follow on the shared mechanism (coordinator, 12 Dec) and extend
   this file then.

     node test/catalogue-audit-lr.test.js                                                                          */
const fs=require('fs'),path=require('path'),vm=require('vm');
const JS=path.join(__dirname,'..','public','js');
const ctx={console,Math,Date,JSON,Object,Array,String,Number,RegExp,Intl,isNaN,Error,Set,Map,
  localStorage:{getItem:()=>null,setItem(){},removeItem(){}},navigator:{languages:['en']}};
vm.createContext(ctx);
vm.runInContext(['domain/muscles.js','domain/catalog.js','domain/exercise-search.js','domain/stations.js','domain/garmin-ex.js']
  .map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n')+
  ';globalThis.A={CAT,GX_MAP,GX_CAT,GX_NAME,exTrack,trackVolume,stationNeed};',ctx);
const A=ctx.A;
const RANGE=A.CAT.filter(e=>/^[l-r]/i.test(e.name));
const by=n=>{const e=RANGE.find(x=>x.name===n);if(!e)throw new Error('no movement '+n);return e};

let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m?m+': ':'')+'got '+x+' want '+y)}

t('the range is what the audit read: 134 movements, every one trains a muscle or is not counted as sets',()=>{
  ok(RANGE.length>=134,'L–R has '+RANGE.length);
  const bad=RANGE.filter(e=>!e.pri.length&&A.trackVolume(A.exTrack(e))).map(e=>e.name);
  is(bad,[],'counted as sets with no muscle');
});

t('what each corrected movement trains (prime mover first, then the muscles that get half a set)',()=>{
  /* a plank to push-up is a trunk hold that moves the arms by turns: abs first, never direct triceps volume */
  is(by('Plank Push Up').pri,['abs']); is(by('Plank Push Up').sec,['triceps','fdelt','chest']);
  /* turning the trunk against a pad is rotation, as every other rotation row */
  is(by('Rotary Torso Machine').pri,['obliques']); is(by('Rotary Torso Machine').sec,['abs']);
  /* palm down the brachioradialis leads, as in Reverse Curl */
  is(by('Reverse Grip Concentration Curl').pri,['forearm']); is(by('Reverse Grip Concentration Curl').sec,['biceps']);
  /* a hinge or a low-bar squat loads the spinal erectors; the lats only hold the bar */
  is(by('Romanian Deadlift').sec,['glutes','erectors']);
  is(by('Low Bar Squat').sec,['glutes','hams','erectors']);
  /* from the knee up only the hip moves: the hip extensors lift, the lats and upper back hold the bar isometrically */
  is(by('Rack Pull').pri,['glutes']); is(by('Rack Pull').sec,['hams','erectors','traps']);
  /* every press with the arm in front of the body moves the front delt; every rear delt fly lists the traps */
  is(by('Machine Chest Press').sec,['triceps','fdelt']);
  is(by('Machine Triceps Dip').sec,['chest','fdelt']);
  is(by('One Arm Push Up').sec,['triceps','fdelt','abs']);
  is(by('Reverse Pec Deck').sec,['traps']);
  /* a muscle-up is a pull first: the elbow flexors work as in a pull-up */
  ok(by('Muscle Up').sec.indexOf('biceps')>=0,'Muscle Up pulls with the biceps');
  /* a side lunge is a deep knee-dominant squat on the bent leg, as Lateral Squat; the trailing adductors stretch */
  is(by('Lateral Lunge').pri,['quads']); is(by('Lateral Lunge').sec,['glutes','adduct']);
  /* an L-sit holds the legs up with the hip flexors and the quads, not the front delts */
  is(by('L Sit').sec,['quads']); is(by('L-Sit Hold').sec,['quads']);   // the elbows are locked: no triceps moment
  ok(by('Partial Glute Bridge').sec.indexOf('hams')>=0,'a bridge uses the hamstrings as hip extensors');
  /* a muscle that only holds a position is not credited half a set (independent review, 12 Dec) */
  is(by('Nordic Curl').sec,[]); is(by('Overhead Dumbbell Lunge').sec,['glutes']); is(by('Ring Push Up').sec,['triceps','fdelt']);
  is(by('Landmine 180').sec,['abs']); is(by('Landmine Rotation').sec,['abs']); is(by('Marching Glute Bridge').sec,['hams']);
  ok(by('Renegade Row').sec.indexOf('obliques')>=0&&by('Renegade Row').sec.indexOf('abs')<0,'anti-rotation is obliques work');
  ok(by('Push Press').sec.indexOf('sdelt')>=0,'the press of a push press is the overhead press');
  /* one joint system turning the trunk: isolation, the moderate rep range, as Landmine 180 */
  is(by('Landmine Rotation').t,'isolation');
});

t('a bar over the face or overhead keeps a rep in reserve, as the catalogue rule says',()=>{
  is(by('Lying Triceps Extension to Close Grip Press').rirMin,1);
  is(by('Overhead Squat').rirMin,1);
  /* the standing barbell press is the RP rule's own example; the rack pull is a heavy hinge (Ivan, O19); the machine
     squat is the one leg machine that lacked it; a failed Olympic lift is a missed bar */
  ['Overhead Press','Rack Pull','Machine Squat','Power Clean','Power Snatch'].forEach(n=>is(by(n).rirMin,1,n));
});

t('every bodyweight movement of the range has its share of bodyweight, so its load is never read as zero',()=>{
  const want={'Mixed Grip Pull Up':1,'Ring Pull Up':1,'Muscle Up':1,'Ring Dip':1,'One Arm Push Up':0.69,'Plank Push Up':0.65,
    'L-Sit Hold':0.32,'Leg Raise Parallel Bars':0.32,'Lying Knee Raise':0.2,'Lateral Box Jump':0.88,'Lateral Squat':0.88,
    'Marching Glute Bridge':0.5,'Reverse Plank':0.6};
  Object.keys(want).forEach(n=>is(by(n).bwf,want[n],n));
});

t('where each corrected movement is done',()=>{
  /* the bent-over rear delt fly is done standing; the lying extension needs a bench */
  is(A.stationNeed(by('Rear Delt Fly')),['dumbbell']);
  is(A.stationNeed(by('Lying Triceps Extension to Close Grip Press')),['barbell','bench']);
});

/* Garmin: category and exercise name by their keys in the FIT profile. */
const gx=id=>{const v=A.GX_MAP[id];if(!v)return null;const c=Object.keys(A.GX_CAT).find(k=>A.GX_CAT[k]===v[0]);
  return v.length>1?c+'/'+Object.keys(A.GX_NAME[c]).find(k=>A.GX_NAME[c][k]===v[1]):c};
t('the Garmin exercise each corrected movement is sent to the watch as',()=>{
  const want={s_l_sit_hold:'core',s_mountain_climber:'plank/mountainClimber',s_press_under:'olympicLift',
    s_reverse_plank:'plank/lyingReversePlank',s_plank_push_up:'plank',s_prone_t_raise:'shoulderStability/inclineTRaise',
    s_prone_y_raise:'shoulderStability/inclineYRaise',s_rear_delt_row:'row',s_rotary_torso_machine:'core',s_machine_pullover:'pullUp',
    s_plate_front_raise:'shoulderPress/weightPlateFrontRaise',s_russian_twist:'core/russianTwist',
    s_ninety_ninety_external_rotation:'shoulderStability/90DegreeCableExternalRotation',s_lateral_lunge:'lunge/dumbbellSideLunge',
    s_lying_leg_raise:'legRaise/lyingStraightLegRaise',s_lying_lateral_raise:'lateralRaise/sideLyingLateralRaise',
    s_rear_delt_fly:'lateralRaise/bentOverLateralRaise',s_overhead_cable_extension:'tricepsExtension/cableOverheadTricepsExtension',s_pallof_press:'core/cableCorePress',
    s_overhead_dumbbell_extension:'tricepsExtension/overheadDumbbellTricepsExtension',
    s_overhead_ez_bar_extension:'tricepsExtension/ezBarOverheadTricepsExtension',
    s_reverse_grip_pushdown:'tricepsExtension/reverseGripTricepsPressdown',s_rope_pushdown:'tricepsExtension/ropePressdown',
    s_rope_hammer_curl:'curl/cableHammerCurl',s_reverse_curl:'curl/reverseGripBarbellBicepsCurl',s_reverse_crunch:'crunch/reverseCrunch',
    s_reverse_grip_lat_pulldown:'pullUp/reverseGripPulldown',s_neutral_grip_dumbbell_press:'benchPress/neutralGripDumbbellBenchPress',
    s_muscle_up:'lateralRaise/barMuscleUp',s_pull_up:'pullUp/pullUp',s_push_up:'pushUp/pushUp',s_plank:'plank/plank'};
  Object.keys(want).forEach(id=>is(gx(id),want[id],id));
});
t('no Garmin exercise name is claimed by two movements — a shared name would be read back as neither',()=>{
  const seen={},bad=[];
  Object.keys(A.GX_MAP).forEach(id=>{const v=A.GX_MAP[id];if(v.length<2)return;const k=v.join('|');if(seen[k])bad.push(seen[k]+' and '+id);seen[k]=id});
  is(bad,[]);
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
