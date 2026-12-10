/* OVERHUMAN — program movements the catalogue did not know by name (T56)
   The 69 names are verbatim from the two real programs Ivan imported
   (claude/program-import-missing-movements.md, found by check.js: no exact
   and no similar catalogue match). Each is the same movement as one catalogue
   exercise (the author's wording for it) or a movement of its own; the id
   beside it was settled by hand — prime mover and equipment — NOT read back
   from the code. What the slot does with it (tempo, pause, partials) stays in
   the slot.

     node test/ex-synonyms.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','domain/muscles.js','domain/catalog.js','domain/exercise-names.js',
 'domain/exercise-search.js','domain/exercise-detail.js','domain/import-formats.js','domain/imports.js','data/hevy.js',
 'domain/set-spec.js','domain/program-text.js','data/ex-match.js'];
const mem={};
const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,RegExp,Set,Map,
  localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
  LOC:()=>'uk-UA',tr:s=>s,esc:s=>String(s),toast(){},render(){},sheet(){},closeSheet(){},$:()=>null};
vm.createContext(ctx);
vm.runInContext(FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+';load();globalThis.A={matchExercise,exById};',ctx);
const A=ctx.A;
let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}

const NAMES=[
  ["1-Arm Half Kneeling Lat Pulldown","single_arm_lat_pulldown"],
  ["1-Arm Lat Pull-In","single_arm_lat_pulldown"],
  ["45° Hyperextension","back_extension"],
  ["Arm-Out Single-Arm DB Row","single_arm_dumbbell_row"],
  ["Bent-Over Cable Pec Flye (w/ Integrated Partials)","cable_fly"],
  ["Bent-Over Reverse DB Flye","rear_delt_fly"],
  ["Cable Crossover Ladder","cable_fly"],
  ["Cable Reverse Flye (Mechanical Dropset)","cable_rear_delt_fly"],
  ["Close-Grip Barbell Incline Press","close_grip_incline_barbell_press"],
  ["Close-Grip DB Incline Press","close_grip_incline_dumbbell_press"],
  ["Close-Grip Seated Cable Row","seated_cable_row"],
  ["Concentration Cable Curl","single_arm_cable_curl"],
  ["Copenhagen Hip Adduction","copenhagen_hip_adduction"],
  ["Corpse Crunch","crunch"],
  ["Cross-Body Cable Y-Raise","cross_body_cable_y_raise"],
  ["Cross-Body Cable Y-Raise (Side Delt)","cross_body_cable_y_raise"],
  ["Cross-Body Lat Pull-Around","cross_body_lat_pull_around"],
  ["Cuffed Behind-The-Back Lateral Raise","behind_the_back_cable_lateral_raise"],
  ["DB Calf Jumps","dumbbell_calf_jump"],
  ["DB Floor Skull Crusher","dumbbell_skull_crusher"],
  ["DB Rear Delt Swing","rear_delt_fly"],
  ["DB Scott Curl","dumbbell_preacher_curl"],
  ["Decline Plate Weighted Crunch","decline_crunch"],
  ["Decline Plate-Weighted Crunch","decline_crunch"],
  ["Dual-Cable Triceps Press","triceps_pushdown"],
  ["Dual-Handle Lat Pulldown (Mid-back + Lats)","lat_pulldown"],
  ["EZ-Bar Modified Bicep 21's","21s_bicep_curl"],
  ["Egyptian Cable Lateral Raise","cable_lateral_raise"],
  ["Elbows-In 1-Arm DB Row","single_arm_dumbbell_row"],
  ["Flat-To-Incline DB Flye","dumbbell_fly"],
  ["Half-Kneeling 1-Arm Lat Pulldown","single_arm_lat_pulldown"],
  ["Hammer Cheat Curl","hammer_curl"],
  ["High-Bar Box Squat","box_squat"],
  ["High-Incline Smith Machine Press","smith_machine_incline_press"],
  ["Inverse DB Zottman Curl","zottman_curl"],
  ["Inverse Zottman Curl","zottman_curl"],
  ["Kroc Row","single_arm_dumbbell_row"],
  ["LLPT Plank","plank"],
  ["Larsen Press","feet_up_bench_press"],
  ["Lat-Focused Cable Row","seated_cable_row"],
  ["Lean-In Constant Tension DB Lateral Raise","leaning_lateral_raise"],
  ["Leg Press Calf Jumps","leg_press_calf_jump"],
  ["Low Incline Machine Press","incline_machine_press"],
  ["Low Incline Smith Machine Press","smith_machine_incline_press"],
  ["Med-Ball Close Grip Pushup","diamond_push_up"],
  ["N1-Style Cross-Body Triceps Extension","single_arm_cable_pushdown"],
  ["Omni-Direction Face Pull","face_pull"],
  ["Omni-Grip Lat Pulldown","lat_pulldown"],
  ["Omni-Grip Machine Chest-Supported Row","seated_machine_row"],
  ["Omni-Grip Pull-Up","pull_up"],
  ["Overhand Lat Pulldown","lat_pulldown"],
  ["Overhand Machine Row","seated_machine_row"],
  ["Plate Shrug","dumbbell_shrug"],
  ["Press-Around","cable_chest_press"],
  ["Rear Delt 45° Cable Flye","cable_rear_delt_fly"],
  ["Reverse Cable Flye","cable_rear_delt_fly"],
  ["Reverse-Grip EZ-Bar Curl","reverse_curl"],
  ["Roman Chair Leg Raise","captains_chair_leg_raise"],
  ["Seated DB French Press","overhead_dumbbell_extension"],
  ["Single-Arm Cable Tricep Kickback","cable_kickback"],
  ["Single-Arm Tricep Pressdown","single_arm_cable_pushdown"],
  ["Slow-Eccentric DB Scott Curl","dumbbell_preacher_curl"],
  ["Standing DB Arnold Press","arnold_press"],
  ["Standing Dumbbell Arnold Press","arnold_press"],
  ["Straight-Bar Lat Prayer","straight_arm_pulldown"],
  ["Super-ROM Overhand Cable Row","wide_grip_cable_row"],
  ["Triceps Diverging Pressdown (Long Rope or 2 Ropes)","rope_pushdown"],
  ["Wide-Grip Band-Assisted Pull-Up","band_assisted_pull_up"],
  ["Wide-Grip T-Bar Row","t_bar_row"]
];

t('all 69 missing names are known now, each to the movement it is',()=>{
  const bad=[];
  for(const [name,id] of NAMES){
    const m=A.matchExercise(name);
    if(m.status!=='exact'||!m.ex||m.ex.id!=='s_'+id)bad.push(name+' → '+(m.ex?m.ex.id:m.status)+' (want s_'+id+')');
  }
  if(bad.length)throw new Error(bad.length+' wrong:\n  '+bad.join('\n  '));
});
t('every target id exists in the catalogue',()=>{
  for(const [,id] of NAMES)if(!A.exById('s_'+id))throw new Error('no s_'+id);
});
t('a name that is not a synonym is still not matched exactly',()=>{
  const m=A.matchExercise('Zercher Good Morning With Pause');
  if(m.status==='exact')throw new Error('exact: '+m.ex.id);
});
t('the way of doing it does not make a name unknown',()=>{
  const m=A.matchExercise('Kroc Row 3-1-1 tempo');
  if(m.status==='exact'&&m.ex.id!=='s_single_arm_dumbbell_row')throw new Error(m.ex.id);
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
