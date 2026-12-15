/* OVERHUMAN — the exercise catalogue audit of 14 Dec 2026, what the lifter would have seen
   (Ivan: «Ще кинь кілька перевірок по вправах наніч. Має бути все чітко і правильно.»)

   Each test is named after what a person saw, and each expected value is written out
   here by hand from the audit (claude scratchpad ex-audit/names.md and data.md), never
   read off what the code returns:
     - the stepping lunge and the static split squat were one movement under two names
       (Ivan: «Випади з гантелями … коли як. Це різні вправи.»);
     - "Dumbbell Shoulder Press" did not say standing in English while the Ukrainian did
       (Ivan: «Жим гантелей над головою — сидячи чи стоячи? Різні вправи»);
     - a neck curl was offered as the stand-in for a neck extension, the opposite muscles;
     - Ukrainian names in Russian forms (корпуса, на четвереньках, гирь, забігання,
       широчайші) and the wrong case («з виса»);
     - a weighted back extension at 0 kg counted no load, and 10 -> 20 kg as doubled;
     - the gym list named a machine the catalogue does not hold (s_machine_row);
     - renamed movements keep their ids, and every Hevy title of the owner's real export
       still lands on the same movement as before the renames.
   Booted through the real files in index.html order, with the real strings.

     node test/catalogue-audit-1214.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js',
 'data/strings/ai.js','data/strings/exd-names.js','data/strings/food.js','data/strings/mus.js','core/private.js',
 'domain/muscles.js','domain/body-map.js','domain/catalog.js','domain/garmin-ex.js','domain/exercise-names.js',
 'domain/exercise-search.js','domain/exercise-detail.js','domain/exercise-text.js','domain/exercise-merge.js',
 'domain/load.js','domain/stimulus.js','domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js',
 'domain/records.js','domain/training.js','domain/distribution.js','domain/food.js','domain/diet.js','domain/bodyfat.js',
 'domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js','domain/activities.js','domain/stations.js',
 'domain/avoid.js','domain/programs.js','domain/rebuild.js','domain/session-time.js','domain/coach.js','domain/explain.js',
 'domain/swap.js','domain/weekly.js','domain/stats.js','domain/draft.js','domain/recovery.js',
 'domain/import-formats.js','domain/imports.js','data/ai-limit.js','data/import.js','data/import-ai.js','data/hevy.js'];

function boot(lang,extra){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Set,Map,RegExp,Error,parseFloat,parseInt,isNaN,isFinite,Intl,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    navigator:{languages:[lang||'en-US']},
    sheet(){},$:()=>null,tr:s=>s,esc:s=>String(s),closeSheet(){},render(){},openLog(){},toast(){},
    api:async()=>null,signedIn:()=>false};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+'\n;'+(extra||'');
  const names=[...src.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST}};',ctx);
  return ctx.__api;
}

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}
function ok(c,m){if(!c)throw new Error(m||'not true')}

const A=boot('en-US');
const uk=id=>A.EXN[id][0];
const card=id=>A.exDetail(id);

t('the stepping lunge and the static split squat are two different movements, in both languages',()=>{
  const L=A.exById('s_dumbbell_lunge'), S=A.exById('s_dumbbell_split_squat');
  ok(L&&S&&L.id!==S.id,'ASSUMPTION BROKEN: both movements are in the catalogue');
  is([L.name,uk(L.id)],['Dumbbell Lunge','Випади вперед з гантелями'],'the lunge: ');
  is([S.name,uk(S.id)],['Dumbbell Split Squat','Спліт-присідання з гантелями'],'the split squat: ');
  /* its card says it steps; the split squat's says the feet stay planted */
  const ld=A.exText('s_dumbbell_lunge'), sd=A.exText('s_dumbbell_split_squat');
  ok(ld&&/stepping forward/i.test(ld.en.d)&&!/stationary|in place/i.test(ld.en.d),'the lunge card does not describe a step: '+(ld&&ld.en.d));
  ok(/крок уперед/i.test(ld.uk.d)&&!/на місці/i.test(ld.uk.d),'the Ukrainian lunge card does not describe a step: '+ld.uk.d);
  ok(sd&&/in place/i.test(sd.en.d)&&/на місці/i.test(sd.uk.d),'the split squat card does not say in place');
  /* searching for the static lunge finds the split squat and not the stepping lunge */
  const words=id=>A.EXN[id][1].toLowerCase().split(',').map(s=>s.trim());
  ok(words('s_dumbbell_split_squat').indexOf('static lunge')>=0,'"static lunge" does not find the split squat');
  ok(words('s_dumbbell_lunge').indexOf('static lunge')<0,'"static lunge" still finds the stepping lunge');
  ok(words('s_dumbbell_lunge').indexOf('випади з гантелями на місці')<0,'the old «на місці» name still finds the stepping lunge');
  /* and Hevy's "Lunge (Dumbbell)", a stepping lunge, lands on the stepping one */
  is(A.matchHevy('Lunge (Dumbbell)').ex.id,'s_dumbbell_lunge');
});

t('seated and standing dumbbell shoulder press are two movements whose names say which, in both languages',()=>{
  const st=A.exById('s_dumbbell_shoulder_press'), se=A.exById('s_seated_dumbbell_press');
  is([st.name,uk(st.id)],['Standing Dumbbell Shoulder Press','Жим гантелей над головою стоячи']);
  is([se.name,uk(se.id)],['Seated Dumbbell Shoulder Press','Жим гантелей над головою сидячи']);
  is([A.exById('s_alternating_dumbbell_shoulder_press').name,uk('s_alternating_dumbbell_shoulder_press')],
     ['Seated Alternating Dumbbell Shoulder Press','Жим гантелей над головою сидячи по черзі']);
  /* Hevy: the seated title to the seated press; "Shoulder Press (Dumbbell)" stays where it was
     (Hevy's own template could not be read from here — unverified, see the PR) */
  is(A.matchHevy('Seated Overhead Press (Dumbbell)').ex.id,'s_seated_dumbbell_press');
  is(A.matchHevy('Shoulder Press (Dumbbell)').ex.id,'s_dumbbell_shoulder_press');
});

t('neck curl is never offered as a swap for neck extension, nor the other way round',()=>{
  const FLEX=['s_neck_curl','s_neck_flexion_machine','s_partner_neck_flexion','s_band_neck_flexion','s_cable_neck_flexion','s_lying_head_lift','s_chin_tuck'];
  const EXT=['s_neck_extension','s_neck_extension_machine','s_partner_neck_extension','s_band_neck_extension','s_cable_neck_extension','s_neck_harness_extension'];
  FLEX.forEach(id=>is([id,A.exById(id).pri],[id,['neckflex']],'flexion row: '));
  EXT.forEach(id=>is([id,A.exById(id).pri],[id,['neck']],'extension row: '));
  const got=A.swapCandidates('s_neck_extension').map(c=>c.id), back=A.swapCandidates('s_neck_curl').map(c=>c.id);
  ok(got.length&&back.length,'ASSUMPTION BROKEN: no stand-in offered at all');
  is(got.filter(id=>FLEX.indexOf(id)>=0),[],'flexion offered for neck extension: ');
  is(back.filter(id=>EXT.indexOf(id)>=0),[],'extension offered for neck curl: ');
});

t('the front of the neck is its own muscle, counted like the neck, lit on the neck, avoided with a sore neck',()=>{
  const N=A.MUS.neck, F=A.MUS.neckflex;
  ok(F,'no neckflex muscle');
  is([F.mv,F.mev,F.mav,F.mrv,F.opt,F.prov],[0,0,9,16,1,1],'landmarks (those of the neck, no source of its own): ');
  is([N.mv,N.mev,N.mav,N.mrv],[0,0,9,16],'the neck did not move: ');
  is(A.musGroup('neckflex').k,'neck');
  is(A.mnIn('neckflex','en'),'Neck, front'); is(A.mnIn('neckflex','uk'),'Шия спереду');
  is(F.n,'Neck, front','the name read in the interface language: ');
  ok(A.INJURY_AREAS.neckA.pri.indexOf('neckflex')>=0,'a sore neck does not avoid neck curls');
  /* 4 neck curls book 4 sets to the front of the neck and none to the back */
  const v=A.volumeOf([{id:'t1',date:'2026-12-14',entries:[{exId:'s_neck_curl',sets:[1,2,3,4].map(()=>({w:10,reps:15,done:true}))}]}]);
  is([v.dir.neckflex,v.dir.neck],[4,undefined],'(front, back): ');
});

t('no Ukrainian name a person reads carries a Russian form or the wrong case',()=>{
  const RU=/широчайш|корпуса(\s|$)|четверень|гирь|забіган|з виса(\s|$)|віслюч|пулловер|гакк/i;
  const bad=A.CAT.filter(e=>A.EXN[e.id]&&RU.test(A.EXN[e.id][0])).map(e=>e.id+': '+A.EXN[e.id][0]);
  is(bad,[]);
  /* the nine ids the audit found, each by hand */
  is(['s_cross_body_lat_pull_around','s_sit_up','s_decline_sit_up','s_rotary_torso_machine','s_donkey_kick','s_fire_hydrant',
      's_kettlebell_chest_press','s_dumbbell_step_up','s_barbell_step_up'].map(uk),
     ['Тяга на найширший м’яз по дузі через тіло','Підйом корпусу','Підйом корпусу на лаві з від’ємним нахилом',
      'Обертання корпусу в тренажері','Відведення ноги назад в упорі на колінах','Відведення коліна вбік в упорі на колінах',
      'Жим двох гир лежачи','Підйом на тумбу з гантелями','Підйом на тумбу зі штангою']);
});

t('one arm is never «розведена» or «зведена», and a lever machine has no pulley',()=>{
  is(uk('s_single_arm_cable_rear_delt_fly'),'Зворотне розведення на блоці однією рукою');
  is(uk('s_single_arm_cable_fly'),'Зведення на блоці однією рукою');
  is(uk('s_reverse_pec_deck'),'Розведення рук у тренажері пек-дек (задня дельта)');
  is(uk('s_iso_lateral_lat_pulldown'),'Вертикальна тяга в тренажері з незалежними важелями');
  is(uk('s_band_pulldown'),'Тяга гуми зверху до грудей');
  /* the old names stay findable */
  ok(/розведення однієї руки на блоці/i.test(A.EXN.s_single_arm_cable_rear_delt_fly[1]),'the old name was lost from search');
  /* a search word that named another movement is gone from the wrong one */
  ok(!/knee push up/i.test(A.EXN.s_incline_push_up[1]),'"knee push up" still finds the incline push up');
  ok(!/cossack/i.test(A.EXN.s_lateral_lunge[1]),'"cossack" still finds the lateral lunge');
  ok(!/single arm cable crossover/i.test(A.EXN.s_cable_fly[1]),'the one-arm crossover still finds the two-arm fly');
  ok(/single arm cable crossover/i.test(A.EXN.s_single_arm_cable_fly[1]),'the one-arm crossover does not find the one-arm fly');
});

t('a weighted back extension at 0 kg still carries the lifter, and 10 -> 20 kg is not a doubled load',()=>{
  /* 0.45 of bodyweight, the bodyweight back extension's own share (sources.md S22, level D) */
  is(A.exById('s_weighted_back_extension').bwf,0.45);
  const bw=80, at=w=>A.loadFrom(w,A.exById('s_weighted_back_extension').bwf,false,bw);
  is([at(0),at(10),at(20)],[36,46,56],'load at 80 kg bodyweight: ');
});

t('the gym list names only machines the catalogue holds',()=>{
  const src=fs.readFileSync(path.join(ROOT,'ui','screen-profile.js'),'utf8');
  const m=/const PROG_MACHINES=\[([\s\S]*?)\];/.exec(src); ok(m,'ASSUMPTION BROKEN: PROG_MACHINES not found');
  const ids=[...m[1].matchAll(/'(s_[a-z0-9_]+)'/g)].map(x=>x[1]);
  is(ids.length,12,'ASSUMPTION BROKEN: twelve machines: ');
  is(ids.filter(id=>!A.CAT.some(e=>e.id===id)),[],'not in the catalogue: ');
  ok(ids.indexOf('s_seated_machine_row')>=0,'the seated machine row is not in the gym list');
});

t('duplicates are folded: each old id and old name reaches the movement it was the same as',()=>{
  const want={s_cable_pallof_press:'s_pallof_press',s_cable_twist_down_to_up:'s_low_to_high_cable_woodchop',
    s_cable_twist_up_to_down:'s_cable_woodchop',s_l_sit:'s_l_sit_hold',s_overhead_cable_curl:'s_high_cable_curl',
    s_pinwheel_curl:'s_cross_body_hammer_curl'};
  Object.keys(want).forEach(old=>{
    is([old,A.exMergedId(old),A.exById(old)&&A.exById(old).id],[old,want[old],want[old]]);
    ok(!A.CAT.some(e=>e.id===old),old+' is still a second entry');
  });
  is(A.exMergedByName('Cable Pallof Press').id,'s_pallof_press');
  is(A.matchHevy('Cable Core Pallof Press').ex.id,'s_pallof_press');
  is(A.exMergedByName('Pinwheel Curl').id,'s_cross_body_hammer_curl');
  /* a logged set on a folded movement moves with it, nothing is lost */
  A.ST.sessions=[{id:'x1',date:'2026-12-01',entries:[{exId:'s_overhead_cable_curl',sets:[{w:10,reps:12,done:true}]}]}];
  A.normalizeExMerged();
  is(A.ST.sessions[0].entries.map(e=>[e.exId,e.sets[0].w,e.sets[0].reps]),[['s_high_cable_curl',10,12]]);
});

/* Hevy titles of the owner's real export and the id each landed on BEFORE the renames
   (origin/main c61aeeb7; «Triceps Dip (Weighted)» lands on s_dip since the volume review
   folded s_triceps_dip into it, PR #80): ids are what history is stored under, so a rename may change
   none of them. No title moves on purpose in this change. */
const BEFORE=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','hevy-title-ids-1213.json'),'utf8'));
/* Moved on purpose since: Ivan, 15 Dec, «Це так само і ми робимо. Тобто ми орієнтуємося на Ніппарда
   і RP» — a grip the catalogue holds as a variant of its own is that exercise. */
const MOVED={'Seated Cable Row - Bar Wide Grip':'s_wide_grip_cable_row','Triceps Rope Pushdown':'s_rope_pushdown'};
t('every Hevy title in the real export still maps, and history ids are unchanged after the renames',()=>{
  const csv=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8');
  /* a plain RFC 4180 reader: quoted fields, "" inside them, commas and newlines in a description */
  const rows=[];let row=[],f='',q=false;
  for(let i=0;i<csv.length;i++){const c=csv[i];
    if(q){if(c==='"'){if(csv[i+1]==='"'){f+='"';i++}else q=false}else f+=c}
    else if(c==='"')q=true; else if(c===','){row.push(f);f=''} else if(c==='\n'){row.push(f);rows.push(row);row=[];f=''} else if(c!=='\r')f+=c}
  if(f||row.length){row.push(f);rows.push(row)}
  const col=rows[0].indexOf('exercise_title'); ok(col>=0,'ASSUMPTION BROKEN: no exercise_title column');
  const titles=new Set(rows.slice(1).map(r=>r[col]).filter(Boolean));
  is(titles.size,Object.keys(BEFORE).length,'ASSUMPTION BROKEN: titles in the export: ');
  const got={},want={};
  [...titles].sort().forEach(tl=>{const r=A.matchHevy(tl);got[tl]=r?r.ex.id:null;want[tl]=MOVED[tl]||BEFORE[tl]});
  is(got,want);
});
t('a renamed movement keeps its id, and its old English name still finds it',()=>{
  const R={s_dumbbell_shoulder_press:['Dumbbell Shoulder Press','Standing Dumbbell Shoulder Press'],
    s_seated_dumbbell_press:['Seated Dumbbell Press','Seated Dumbbell Shoulder Press'],
    s_single_arm_dumbbell_press:['Single Arm Dumbbell Press','Single Arm Dumbbell Shoulder Press'],
    s_preacher_curl:['Preacher Curl','Machine Preacher Curl'],
    s_sumo_squat:['Sumo Squat','Dumbbell Sumo Squat'],
    s_lateral_lunge:['Lateral Lunge','Dumbbell Lateral Lunge'],
    s_barbell_side_lunge:['Barbell Side Lunge','Barbell Lateral Lunge'],
    s_single_leg_romanian_deadlift:['Single Leg Romanian Deadlift','Dumbbell Single Leg Romanian Deadlift'],
    s_barbell_single_leg_deadlift:['Barbell Single Leg Deadlift','Barbell Single Leg Romanian Deadlift'],
    s_cable_row_bar_grip:['Cable Row Bar Grip','Straight Bar Cable Row'],
    s_neck_lateral_machine:['Neck Lateral Machine','Neck Lateral Flexion Machine'],
    s_elevated_feet_plank:['Elevated Feet Plank','Feet Elevated Plank'],
    s_heel_elevated_goblet_squat:['Heel Elevated Goblet Squat','Heels Elevated Goblet Squat'],
    s_captains_chair_leg_raise:['Captains Chair Leg Raise',"Captain's Chair Leg Raise"],
    s_ninety_ninety_external_rotation:['Ninety Ninety External Rotation','90/90 External Rotation'],
    s_alternating_dumbbell_shoulder_press:['Alternating Dumbbell Shoulder Press','Seated Alternating Dumbbell Shoulder Press']};
  Object.keys(R).forEach(id=>{
    const e=A.CAT.find(x=>x.id===id); ok(e,id+' left the catalogue');
    is([id,e.name],[id,R[id][1]]);
    is([R[id][0],A.findExByName(R[id][0])&&A.findExByName(R[id][0]).id],[R[id][0],id],'old name: ');
  });
  /* the Hevy titles that reached them by name before still do */
  is(A.matchHevy('Preacher Curl (Machine)').ex.id,'s_preacher_curl');
  is(A.matchHevy('Single Leg Romanian Deadlift (Dumbbell)').ex.id,'s_single_leg_romanian_deadlift');
  is(A.matchHevy('Seated Cable Row - Bar Grip').ex.id,'s_cable_row_bar_grip');
  /* the bar-grip cable row is a handle of the seated cable row, one history splittable by handle */
  is([A.exById('s_cable_row_bar_grip').varOf,A.exById('s_cable_row_bar_grip').v],['s_seated_cable_row',{handle:'straight'}]);
});

console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
