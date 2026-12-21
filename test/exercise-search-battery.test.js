/* The same movement, typed the way different people type it.

   Ivan, 21 Dec: «чи підбирає коли ти пишеш слова з тайпу, чи підбирає…
   іншу варіацію слова… pec deck, типу тренажер… тяга нижнього блоку чи тяга
   блоку сидячи. Це одне і те ж саме, але люди можуть по-іншому це писати.»

   Every search for a movement — the exercise list, the picker in the plan and
   the logger, swap, the Garmin link — goes through searchEx (domain/exercise-
   search.js). This battery types into it what lifters type: slips of a letter,
   the keyboard left on the other language, one alphabet spelled in the other,
   the Russian word, gym slang, a word in another case or order, the equipment
   first, an abbreviation, a word half typed.

   The movement meant is decided by hand from the catalogue (catalog.js ids,
   exercise-names.js for the Ukrainian name), never read off what the search
   returns. Where one query fairly means any of a few movements, all of them
   are listed. A hit is a movement meant within the first three results — the
   rows a phone shows above the keyboard. Each category must reach its floor,
   every exact name must still come first, and the search must stay cheap. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const D=path.join(__dirname,'..','public','js','domain');
const ctx={console,Math,Object,Array,String,Number,JSON,RegExp,parseInt,parseFloat,isNaN,Map,Set,Date};
vm.createContext(ctx);
['muscles.js','catalog.js','exercise-names.js','exercise-search.js'].forEach(f=>
  vm.runInContext(fs.readFileSync(path.join(D,f),'utf8'),ctx));
vm.runInContext('globalThis.allEx=function(){return CAT};globalThis.exById=function(id){return CAT.find(function(e){return e.id===id})};',ctx);
const searchEx=vm.runInContext('searchEx',ctx), CAT=vm.runInContext('CAT',ctx), EXN=vm.runInContext('EXN',ctx);

const LUNGES='s_bodyweight_lunge|s_dumbbell_lunge|s_walking_lunge|s_reverse_lunge|s_barbell_lunge|s_barbell_walking_lunge';
const DB_PRESS='s_dumbbell_bench_press|s_dumbbell_shoulder_press|s_seated_dumbbell_press|s_incline_dumbbell_press';
const LEG_CURL='s_lying_leg_curl|s_seated_leg_curl';
const BATTERY={
  /* one or two letters wrong, missing, doubled or swapped */
  typo:[
    ['bench perss','s_bench_press'],['benchpress','s_bench_press'],['dumbell curl','s_dumbbell_curl'],
    ['dumbel bench press','s_dumbbell_bench_press'],['barbel row','s_barbell_row'],['lateral raize','s_lateral_raise'],
    ['leg pres','s_leg_press'],['legpress','s_leg_press'],['squatt','s_back_squat'],['front sqaut','s_front_squat'],
    ['romainian deadlift','s_romanian_deadlift'],['pull upp','s_pull_up'],['seated calf rasie','s_seated_calf_raise'],
    ['incline bench pres','s_incline_barbell_press'],['lat pulldwon','s_lat_pulldown'],['skul crusher','s_skull_crusher'],
    ['pec dek','s_pec_deck'],['peck deck','s_pec_deck'],['pack deck','s_pec_deck'],
    ['жим лежачі','s_bench_press'],['жим лежчи','s_bench_press'],['присіданя','s_back_squat'],
    ['підтягуванян','s_pull_up'],['станова тяа','s_deadlift'],['гіперекстензия','s_back_extension'],
    ['гиперекстензія','s_back_extension'],['розгинання ніх','s_leg_extension'],['махи гантелями в строни','s_lateral_raise'],
    ['тяга верхнього блоак','s_lat_pulldown'],['жим нгами','s_leg_press'],['віджимання на брусахх','s_dip'],
    ['румунсская тяга','s_romanian_deadlift']],
  /* the keyboard left on the other language */
  layout:[
    [';bv kt;fxb','s_bench_press'],['ghbcslfyyz','s_back_squat'],['cnfyjdf nzuf','s_deadlift'],
    ['gslnzuedfyyz','s_pull_up'],['heveycmrf nzuf','s_romanian_deadlift'],[';bv yjufvb','s_leg_press'],
    ['dsl;bvfyyz','s_push_up'],['ihfub','s_barbell_shrug'],['vjkjnrb','s_hammer_curl'],
    ['usgthtrcntypsz','s_back_extension'],['gkfyrf','s_plank'],['nzuf dth[ymjuj ,kjre','s_lat_pulldown'],
    ['ahfywepmrbq ;bv','s_skull_crusher'],[';bv kt;f','s_bench_press'],['cnfyjdfz nzuf','s_deadlift'],
    ['gjlnzubdfybz','s_pull_up'],['nzuf yb;ytuj ,kjrf','s_seated_cable_row'],
    ['иутср зкуіі','s_bench_press'],['вуфвдшае','s_deadlift'],['дфе згддвщцт','s_lat_pulldown'],
    ['дуп зкуіі','s_leg_press'],['ійгфе','s_back_squat'],['ршз еркгіе','s_hip_thrust'],['афсу згдд','s_face_pull'],
    ['зус вусл','s_pec_deck'],['кщьфтшфт вуфвдшае','s_romanian_deadlift'],['ыйгфе','s_back_squat'],
    ['иутср зкуыы','s_bench_press'],['ыркгпы','s_barbell_shrug']],
  /* one alphabet spelled in the other */
  translit:[
    ['zhym lezhachy','s_bench_press'],['zhim lezha','s_bench_press'],['prysidannya','s_back_squat'],
    ['prisedaniya','s_back_squat'],['stanova tyaga','s_deadlift'],['stanovaya tyaga','s_deadlift'],
    ['rumunska tyaga','s_romanian_deadlift'],['pidtyaguvannya','s_pull_up'],['podtyagivaniya','s_pull_up'],
    ['vidzhymannya','s_push_up'],['otzhimaniya','s_push_up'],['shragy','s_barbell_shrug'],
    ['giperekstenziya','s_back_extension'],['zhym nogamy','s_leg_press'],
    ['бенч прес','s_bench_press'],['лег прес','s_leg_press'],['фейс пул','s_face_pull'],['скул крашер','s_skull_crusher'],
    ['лат пулдаун','s_lat_pulldown'],['дедліфт','s_deadlift'],['чин ап','s_chin_up'],['пул ап','s_pull_up'],
    ['хіп траст','s_hip_thrust'],['кроссовер','s_cable_fly|s_high_to_low_cable_fly']],
  /* the Russian words people still type */
  russian:[
    ['жим лежа','s_bench_press'],['приседания со штангой','s_back_squat'],['становая тяга','s_deadlift'],
    ['подтягивания','s_pull_up'],['отжимания на брусьях','s_dip'],['тяга верхнего блока','s_lat_pulldown'],
    ['тяга нижнего блока','s_seated_cable_row'],['тяга штанги в наклоне','s_barbell_row'],
    ['жим гантелей лежа','s_dumbbell_bench_press'],['жим ногами','s_leg_press'],['разгибание ног','s_leg_extension'],
    ['сгибание ног лежа','s_lying_leg_curl'],['подъем штанги на бицепс','s_barbell_curl'],
    ['французский жим','s_skull_crusher'],['махи гантелями в стороны','s_lateral_raise'],
    ['армейский жим','s_overhead_press'],['гиперэкстензия','s_back_extension'],
    ['сведение рук в тренажере','s_pec_deck'],['бабочка','s_pec_deck'],['выпады',LUNGES],
    ['ягодичный мост','s_hip_thrust|s_glute_bridge'],['жим арнольда','s_arnold_press'],['скручивания','s_crunch'],
    ['подъем ног в висе','s_hanging_leg_raise'],['икры стоя','s_standing_calf_raise']],
  /* another name for the same movement, the gym's slang */
  synonym:[
    ['pec deck','s_pec_deck'],
    /* the coordinator's check of #272, 21 Dec: «пендек» is said for the pec deck too */
    ['пендек','s_pec_deck'],['butterfly','s_pec_deck'],['метелик','s_pec_deck'],
    ['зведення в тренажері','s_pec_deck'],['зведення рук в тренажері','s_pec_deck'],['chest fly machine','s_pec_deck'],
    ['тяга нижнього блоку','s_seated_cable_row'],['тяга блоку сидячи','s_seated_cable_row'],
    ['тяга блока сидячи','s_seated_cable_row'],['seated cable row','s_seated_cable_row'],['cable row','s_seated_cable_row'],
    ['горизонтальна тяга','s_seated_cable_row'],['lat pulldown','s_lat_pulldown'],['тяга верхнього блоку','s_lat_pulldown'],
    ['вертикальна тяга','s_lat_pulldown'],['тяга до грудей','s_lat_pulldown'],['skull crusher','s_skull_crusher'],
    ['французький жим','s_skull_crusher'],['лобовий жим','s_skull_crusher'],['french press','s_skull_crusher'],
    ['military press','s_overhead_press'],['армійський жим','s_overhead_press'],['жим над головою','s_overhead_press'],
    ['підйом на біцепс','s_barbell_curl'],['кросовер','s_cable_fly|s_high_to_low_cable_fly'],['гравітрон','s_assisted_pull_up'],
    ['турнік','s_pull_up'],['сідничний міст','s_glute_bridge|s_hip_thrust'],['гак присід','s_hack_squat'],
    ['жим платформи','s_leg_press'],['side raises','s_lateral_raise'],['flyes','s_dumbbell_fly'],
    ['chest press','s_machine_chest_press'],['hammer strength row','s_iso_lateral_row'],['hamstring curl',LEG_CURL],
    ['bicep curl','s_barbell_curl|s_dumbbell_curl'],['overhead extension','s_overhead_cable_extension|s_overhead_dumbbell_extension'],
    ['румунська тяга','s_romanian_deadlift']],
  /* word order, plurals, Ukrainian case endings */
  forms:[
    ['press bench','s_bench_press'],['curl hammer','s_hammer_curl'],['raise lateral','s_lateral_raise'],
    ['лежачи жим','s_bench_press'],['тяга румунська','s_romanian_deadlift'],['присідань зі штангою','s_back_squat'],
    ['жиму лежачи','s_bench_press'],['тягу верхнього блоку','s_lat_pulldown'],['румунську тягу','s_romanian_deadlift'],
    ['станову тягу','s_deadlift'],['жим гантелі лежачи','s_dumbbell_bench_press'],['жим гантелями лежачи','s_dumbbell_bench_press'],
    ['махи гантелі в сторону','s_lateral_raise'],['hip thrusts','s_hip_thrust'],['lunges',LUNGES],
    ['squats','s_back_squat'],['deadlifts','s_deadlift'],['dips','s_dip'],['curls','s_barbell_curl|s_dumbbell_curl'],
    ['випадів',LUNGES],['підтягувань','s_pull_up'],['віджимань','s_push_up'],['розгинань ніг','s_leg_extension'],
    ['згинанням ніг лежачи','s_lying_leg_curl']],
  /* the equipment named first */
  equipment:[
    ['гантелі жим',DB_PRESS],['штанга присідання','s_back_squat'],['штанга тяга','s_barbell_row|s_deadlift'],
    ['гантелі біцепс','s_dumbbell_curl'],['блок трицепс','s_triceps_pushdown'],['тренажер зведення','s_pec_deck|s_hip_adduction_machine'],
    ['тренажер для грудей','s_machine_chest_press|s_pec_deck'],['dumbbell press',DB_PRESS],['barbell squat','s_back_squat'],
    ['smith squat','s_smith_machine_squat'],['machine row','s_seated_machine_row'],['гиря мах','s_kettlebell_swing'],
    ['смит присед','s_smith_machine_squat'],['гантели жим лежа','s_dumbbell_bench_press'],['штанга біцепс','s_barbell_curl'],
    ['гантелі розведення','s_dumbbell_fly|s_lateral_raise|s_rear_delt_fly']],
  /* the short forms */
  abbrev:[
    ['rdl','s_romanian_deadlift'],['ohp','s_overhead_press'],['db row','s_single_arm_dumbbell_row|s_bent_over_dumbbell_row'],
    ['bb row','s_barbell_row'],['db curl','s_dumbbell_curl'],['bb curl','s_barbell_curl'],['cgbp','s_close_grip_bench_press'],
    ['sldl','s_stiff_leg_deadlift'],['hlr','s_hanging_leg_raise'],['t2b','s_toes_to_bar'],['kb swing','s_kettlebell_swing'],
    ['dl','s_deadlift'],['rfess','s_bulgarian_split_squat'],['db fly','s_dumbbell_fly'],['ghr','s_glute_ham_raise'],
    ['db shoulder press','s_dumbbell_shoulder_press|s_seated_dumbbell_press'],['bss','s_bulgarian_split_squat']],
  /* a word not finished yet */
  partial:[
    ['bench','s_bench_press'],['dead','s_deadlift'],['romani','s_romanian_deadlift'],['lat pull','s_lat_pulldown'],
    ['pec','s_pec_deck'],['skull','s_skull_crusher'],['face','s_face_pull'],['hip thr','s_hip_thrust'],
    ['жим леж','s_bench_press'],['присід','s_back_squat'],['румун','s_romanian_deadlift'],['підтяг','s_pull_up'],
    ['гіпер','s_back_extension'],['станов','s_deadlift'],['тяга верх','s_lat_pulldown'],['тяга ниж','s_seated_cable_row'],
    ['француз','s_skull_crusher'],['болгар','s_bulgarian_split_squat'],['leg ext','s_leg_extension'],['calf','s_standing_calf_raise']]
};

let pass=0,fail=0;
const ok0=(c,m)=>{if(c){pass++;console.log('PASS '+m)}else{fail++;console.log('FAIL '+m)}};
/* Order, not just the first three (the coordinator's check of #272, 21 Dec).
   «пендек» is the pec deck first, then the Pendlay row it sounds like.
   «жим лежачи» / «жим лежа» is the barbell bench press, then the dumbbell
   one, and the skull crusher — a «французький» press — after both. */
{
  const ids=q=>searchEx(q,CAT).map(e=>e.id);
  const p=ids('пендек');
  ok0(p[0]==='s_pec_deck'&&p.indexOf('s_pendlay_row')>0&&p.indexOf('s_pendlay_row')<3,
    '«пендек» gives the pec deck first and the Pendlay row in the first three ('+p.slice(0,3).join(', ')+')');
  ['жим лежачи','жим лежа'].forEach(q=>{
    const r=ids(q), d=r.indexOf('s_dumbbell_bench_press'), k=r.indexOf('s_skull_crusher');
    ok0(r[0]==='s_bench_press'&&d===1&&(k<0||d<k),'«'+q+'» gives the bench press, then the dumbbell bench press, the skull crusher after both ('+r.slice(0,3).join(', ')+')');
  });
}
const ok=(c,m)=>{if(c){pass++;console.log('PASS '+m)}else{fail++;console.log('FAIL '+m)}};
const REPORT=process.argv.indexOf('--report')>=0;
let total=0,totalHit=0;
const rates={};
Object.keys(BATTERY).forEach(cat=>{
  let hit=0; const miss=[];
  BATTERY[cat].forEach(([q,want])=>{
    const ids=want.split('|');
    ids.forEach(id=>{if(!CAT.some(e=>e.id===id))throw new Error('the battery names a movement that is not in the catalogue: '+id)});
    const top=searchEx(q,CAT).slice(0,3).map(e=>e.id);
    if(top.some(id=>ids.indexOf(id)>=0))hit++;
    else miss.push('"'+q+'" -> '+(top.join(', ')||'nothing'));
  });
  rates[cat]={hit,n:BATTERY[cat].length,miss};
  total+=BATTERY[cat].length; totalHit+=hit;
  console.log(cat+': '+hit+' of '+BATTERY[cat].length+(miss.length?'\n    '+miss.join('\n    '):''));
});
console.log('all: '+totalHit+' of '+total+' ('+Math.round(totalHit*100/total)+'%)');
if(REPORT)process.exit(0);

ok(total>=120,'the battery is '+total+' queries, at least 120');
/* The floor for each kind of query: every one of them, since 21 Dec. A miss
   is printed above with what came back instead. A floor is lowered only with
   the reason written beside it. */
const FLOOR={typo:1,layout:1,translit:1,russian:1,synonym:1,forms:1,equipment:1,abbrev:1,partial:1};
Object.keys(FLOOR).forEach(cat=>{
  const r=rates[cat];
  ok(r.hit/r.n>=FLOOR[cat],cat+': '+r.hit+' of '+r.n+' find the movement meant in the first three (floor '+Math.round(FLOOR[cat]*100)+'%)');
});

/* An exact name still comes first: the English name, and the Ukrainian name
   where there is one, of every movement in the catalogue. Tolerance must never
   push the movement whose name was typed in full below another. */
const wrongFirst=[];
CAT.forEach(e=>{
  const names=[e.name].concat(EXN[e.id]&&EXN[e.id][0]?[EXN[e.id][0]]:[]);
  names.forEach(n=>{
    const r=searchEx(n,CAT);
    /* two movements that carry the very same name are a tie, not a miss */
    const twins=CAT.filter(x=>x.name===n||(EXN[x.id]&&EXN[x.id][0]===n)).map(x=>x.id);
    if(!r.length||twins.indexOf(r[0].id)<0)wrongFirst.push('"'+n+'" -> '+(r[0]?r[0].id:'nothing')+' (wanted '+e.id+')');
  });
});
ok(!wrongFirst.length,'every exact name in the catalogue ('+CAT.length+' movements, both languages) comes back first'+
  (wrongFirst.length?':\n  '+wrongFirst.slice(0,20).join('\n  '):''));

/* Fast on a phone. The search runs again on every pause in typing, and the
   tolerant queries are the slow ones: each word compared letter by letter
   with the words of the catalogue. Time on a shared test machine says more
   about its other jobs than about the search, so the work itself is counted —
   the letter-by-letter comparisons a query costs — and the time is printed
   beside it. Before 21 Dec the battery cost 13 770 comparisons a query on
   average and 92 627 at worst («сведение рук в тренажере»): each movement
   compared the same words afresh. */
const qs=[].concat(...Object.keys(BATTERY).map(c=>BATTERY[c].map(r=>r[0])));
const edits=ctx.editsWithin; let calls=0;
ctx.editsWithin=function(a,b,k){calls++;return edits(a,b,k)};
let worst=0,worstQ='',sum=0;
qs.forEach(q=>{calls=0;searchEx(q,CAT);sum+=calls;if(calls>worst){worst=calls;worstQ=q}});
ctx.editsWithin=edits;
const mean=Math.round(sum/qs.length);
let cpu=0;
qs.forEach(q=>{const a=process.cpuUsage();searchEx(q,CAT);const d=process.cpuUsage(a);cpu+=(d.user+d.system)/1000});
console.log('work: '+mean+' comparisons a query on average, '+worst+' at worst ("'+worstQ+'"); time '+(cpu/qs.length).toFixed(1)+' ms of CPU a query here');
ok(mean<=6000,'a query costs '+mean+' letter comparisons on average, at most 6000');
ok(worst<=45000,'the costliest query costs '+worst+' letter comparisons, at most 45000');

console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
