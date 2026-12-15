/* How a person actually types a movement into the search, and whether the
   movement they meant comes back near the top.

   Ivan, 15 Dec, after a friend typed "triceps extentio" and got "Nothing
   found": «воно повинно шукати все» — typos, a word half typed, another
   name for the lift, abbreviations, Ukrainian, Russian, English in Cyrillic.
   The search already knew aliases, transliteration and one-letter typos;
   this corpus is how the remaining holes are found rather than guessed.

   Each line is a query as it gets typed and the movement meant, written by
   hand from the catalogue (catalog.js ids). A hit is the movement within the
   first three results — the rows a phone shows above the keyboard. The rate
   is printed; every line must hit. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const D=path.join(__dirname,'..','public','js','domain');
const ctx={console,Math,Object,Array,String,Number,JSON,RegExp,parseInt,parseFloat,isNaN,Map,Set,Date};
vm.createContext(ctx);
['muscles.js','catalog.js','exercise-names.js','exercise-search.js'].forEach(f=>
  vm.runInContext(fs.readFileSync(path.join(D,f),'utf8'),ctx));
vm.runInContext('globalThis.allEx=function(){return CAT};globalThis.exById=function(id){return CAT.find(function(e){return e.id===id})};',ctx);
const searchEx=vm.runInContext('searchEx',ctx), CAT=vm.runInContext('CAT',ctx);

const CORPUS=[
  /* typos, whole and half typed */
  ['triceps extentio','s_bodyweight_triceps_extension|s_suspension_triceps_extension|s_triceps_extension_machine|s_band_overhead_triceps_extension|s_overhead_cable_extension|s_overhead_dumbbell_extension|s_overhead_ez_bar_extension'],
  ['triceps extention','s_bodyweight_triceps_extension|s_suspension_triceps_extension|s_triceps_extension_machine|s_band_overhead_triceps_extension|s_overhead_cable_extension|s_overhead_dumbbell_extension|s_overhead_ez_bar_extension'],
  ['bench pres','s_bench_press'],
  ['bnech press','s_bench_press'],
  ['benhc','s_bench_press'],
  ['deadlfit','s_deadlift'],
  ['dedlift','s_deadlift'],
  ['squta','s_back_squat'],
  ['romanain deadlift','s_romanian_deadlift'],
  ['romainan dead','s_romanian_deadlift'],
  ['lateral rasie','s_lateral_raise'],
  ['latteral raise','s_lateral_raise'],
  ['hammer crul','s_hammer_curl'],
  ['preacher crul','s_preacher_curl'],
  ['pullup','s_pull_up'],
  ['pul up','s_pull_up'],
  ['chinup','s_chin_up'],
  ['chin-up','s_chin_up'],
  ['push-up','s_push_up'],
  ['press up','s_push_up'],
  ['bulgarain split','s_bulgarian_split_squat'],
  ['bulgarian splt squat','s_bulgarian_split_squat'],
  ['overhaed press','s_overhead_press'],
  ['overheard press','s_overhead_press'],
  ['shoulder pres','s_overhead_press|s_dumbbell_shoulder_press|s_machine_shoulder_press|s_seated_dumbbell_press'],
  ['leg extention','s_leg_extension'],
  ['leg extensio','s_leg_extension'],
  ['hip trust','s_hip_thrust'],
  ['hip thurst','s_hip_thrust'],
  ['facepull','s_face_pull'],
  ['face pul','s_face_pull'],
  ['tricep pushdwn','s_triceps_pushdown'],
  ['tricpes pushdown','s_triceps_pushdown'],
  ['calf rasies','s_standing_calf_raise'],
  ['goblet sqaut','s_goblet_squat'],
  ['kettlebell swnig','s_kettlebell_swing'],
  ['kettelbell swing','s_kettlebell_swing'],
  ['hack sqat','s_hack_squat'],
  ['concentraton curl','s_concentration_curl'],
  ['seated cabel row','s_seated_cable_row'],
  /* other names and abbreviations */
  ['ohp','s_overhead_press'],
  ['military press','s_overhead_press'],
  ['rdl','s_romanian_deadlift'],
  ['skull crushers','s_skull_crusher'],
  ['skullcrusher','s_skull_crusher'],
  ['french press','s_skull_crusher'],
  ['lat pull down','s_lat_pulldown'],
  ['pulldown','s_lat_pulldown'],
  ['db bench','s_dumbbell_bench_press'],
  ['incline db press','s_incline_dumbbell_press'],
  ['kb swing','s_kettlebell_swing'],
  ['pec fly machine','s_pec_deck'],
  ['shrugs','s_barbell_shrug'],
  ['ab roller','s_ab_wheel'],
  ['farmer carry','s_farmers_walk'],
  ['hyperextension','s_back_extension'],
  ['one arm row','s_single_arm_dumbbell_row'],
  ['reverse fly','s_rear_delt_fly'],
  ['upright row','s_barbell_upright_row'],
  /* Ukrainian, Russian, English in Cyrillic, with and without typos */
  ['жим лежачи','s_bench_press'],
  ['жим лажа','s_bench_press'],
  ['присідання','s_back_squat'],
  ['присидання','s_back_squat'],
  ['румунська тяга','s_romanian_deadlift'],
  ['румунська тяг','s_romanian_deadlift'],
  ['румынская тяга','s_romanian_deadlift'],
  ['підтягування','s_pull_up'],
  ['підтягуваня','s_pull_up'],
  ['віджимання','s_push_up'],
  ['віджиманя','s_push_up'],
  ['бруси','s_dip'],
  ['шраги','s_barbell_shrug'],
  ['махи в сторони','s_lateral_raise'],
  ['французький жим','s_skull_crusher'],
  ['французкий жим','s_skull_crusher'],
  ['тяга верхнього блоку','s_lat_pulldown'],
  ['литки','s_standing_calf_raise'],
  ['бенч','s_bench_press'],
  ['дедлифт','s_deadlift'],
  ['планка','s_plank'],
  ['станова тяга','s_deadlift'],
  ['станова тяга сумо','s_sumo_deadlift'],
  ['гуд морнінг','s_good_morning'],
  ['кранчі','s_crunch'],
  ['мертва тяга','s_stiff_leg_deadlift'],
  ['пуловер з гантеллю','s_dumbbell_pullover'],
  ['пуловер','s_dumbbell_pullover'],
  ['extnesoin','s_leg_extension|s_back_extension|s_bodyweight_triceps_extension|s_triceps_extension_machine|s_suspension_triceps_extension'],
  ['tricpes extnesion','s_bodyweight_triceps_extension|s_suspension_triceps_extension|s_triceps_extension_machine|s_band_overhead_triceps_extension|s_overhead_cable_extension|s_overhead_dumbbell_extension|s_overhead_ez_bar_extension'],
  ['concentrtion curl','s_concentration_curl'],
  ['hamstrnig curl','s_lying_leg_curl|s_seated_leg_curl'],
];

let hits=0; const miss=[];
CORPUS.forEach(([q,want])=>{
  const ids=want.split('|');
  ids.forEach(id=>{if(!CAT.some(e=>e.id===id))throw new Error('the corpus names a movement that is not in the catalogue: '+id)});
  const top=searchEx(q,CAT).slice(0,3).map(e=>e.id);
  if(top.some(id=>ids.indexOf(id)>=0))hits++;
  else miss.push('"'+q+'" -> '+(top.join(', ')||'nothing'));
});
console.log('corpus: '+hits+' of '+CORPUS.length+' hit ('+Math.round(hits*100/CORPUS.length)+'%)');
let pass=0,fail=0;
if(CORPUS.length<60){console.log('FAIL the corpus has '+CORPUS.length+' queries, fewer than 60');fail++}
else{console.log('PASS the corpus is '+CORPUS.length+' queries');pass++}
if(miss.length){console.log('FAIL every messy query finds the movement meant in the first three:\n  '+miss.join('\n  '));fail++}
else{console.log('PASS every messy query finds the movement meant in the first three');pass++}
console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
