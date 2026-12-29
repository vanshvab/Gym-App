/* OVERHUMAN — more of Garmin's strength list, each one movement once (T-GX 2: 11 Dec, ported onto today's catalogue 22 Dec)

   71 names picked from Garmin's FIT exercise list (scripts/garmin-exercises.js) that a lifter in a gym or on a
   hypertrophy program really does, after the first 69 (catalog-garmin-gap.test.js). Ivan, 13 Dec: «Не має бути
   дублікатів» — one movement is one catalogue entry. So each of the 71 was read against the whole catalogue first:
     - 54 are movements the catalogue did not have (other equipment, another body position, one side, a combination;
       an EZ bar where the catalogue keeps the EZ bar and the straight bar apart, as EZ Bar Curl and Barbell Curl):
       added, with all their text as keys (data/strings/exd-names.js);
     - 16 are one of ours under other words (a grip, a handle, a tempo, the arms, the lean): no entry of their own;
       the Garmin code reads back as our movement and the Garmin name finds it in search;
     - 1 (Garmin's decline hammer curl) is left out: what the movement is could not be told for certain, and a
       card that describes the wrong lift is worse than none.

   The tables below are the independent expectation, written by hand and never read back from the code under test:
   the names, the prime mover and which of ours a name is were decided with the pick; the two numbers are the FIT SDK
   21.223 profile's own, types.exerciseCategory[category] and types.<category>ExerciseName[name], read off the profile
   on 11 Dec 2026 (e.g. 28/12 = squat / barbell_quarter_squat). Nothing of Garmin's text or images is in the repo.

     node test/garmin-popular.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/private.js','core/lang.js','data/strings/exd-names.js',
  'domain/muscles.js','domain/catalog.js','domain/exercise-names.js','domain/exercise-search.js',
  'domain/exercise-detail.js','domain/exercise-text.js','domain/load.js','domain/stimulus.js','domain/meso.js','domain/plan-edit.js',
  'domain/session.js','domain/validate.js','domain/records.js','domain/training.js',
  'domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
  'data/api.js','data/sync.js',
  'domain/garmin-ex.js','domain/snow-runs.js','domain/garmin.js','domain/import-formats.js','domain/imports.js','data/hevy.js',
  'domain/set-spec.js','domain/program-text.js','domain/program-format.js','data/program-import.js','data/ex-match.js','data/new-exercise.js',
  'domain/garmin-link.js','data/garmin-link.js','domain/stations.js'];
const mem={};
const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,isFinite,RegExp,Promise,Map,Set,Error,Intl,
  Blob,Response,Uint8Array,btoa,atob,setTimeout:()=>0,clearTimeout(){},
  localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
  navigator:{languages:['en-US']},
  document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null},
  window:{addEventListener(){}},location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},
  render(){},toast(){},tr:s=>s,esc:s=>String(s),$:()=>null,sheet(){},closeSheet(){},LOC:()=>'en-GB',
  fetch:()=>Promise.reject(new Error('no network in this test'))};
vm.createContext(ctx);
vm.runInContext(FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+
  ';load();globalThis.A={CAT,EXN,MUS,GX_CAT,GX_NAME,GX_MAP,GX_ALSO,searchEx,exDetail,exNameIn,exSide,gxResolve,stationNeed,EXIMG:typeof EXIMG!=="undefined"?EXIMG:{}};',ctx);
const {CAT,EXN,MUS,GX_CAT,GX_NAME,GX_MAP,GX_ALSO,searchEx,exDetail,exNameIn,gxResolve,stationNeed}=ctx.A;
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+', want '+JSON.stringify(b))}
const idOf=n=>'s_'+n.toLowerCase().replace(/[^a-z0-9]+/g,'_');
const norm=s=>String(s).toLowerCase().replace(/[’'`ʼ]/g,'').replace(/[^a-z0-9а-яіїєґ]+/g,' ').trim();
const CYR=/[а-яіїєґ]/i;
const byId=id=>CAT.filter(e=>e.id===id);
const catKey=Object.fromEntries(Object.entries(GX_CAT).map(([k,v])=>[v,k]));
const nameKey=(c,n)=>{const t=GX_NAME[catKey[c]]||{};return Object.keys(t).find(k=>t[k]===n)};
const snake=s=>String(s).replace(/([A-Z])/g,'_$1').replace(/^_/,'').toUpperCase();   // the watch's own spelling: BENT_KNEE_V_UP

/* Added. [English name, Ukrainian name, Garmin category number, Garmin exercise-name number, prime mover, equipment] */
const NEW=[
  ['Quarter Squat','Чверть-присідання зі штангою',28,12,['quads'],'barbell'],
  ['Heels Elevated Barbell Squat','Присідання зі штангою з піднятими п’ятами',28,15,['quads'],'barbell'],
  ['Overhead Dumbbell Squat','Присідання з гантелями над головою',28,43,['quads'],'dumbbell'],
  ['Dumbbell Crossover Step Up','Підйом на тумбу навхрест з гантелями',28,26,['quads'],'dumbbell'],
  ['Front Foot Elevated Barbell Split Squat','Спліт-присідання зі штангою з піднятою передньою ногою',17,26,['quads'],'barbell'],
  ['Overhead Dumbbell Split Squat','Спліт-присідання з гантеллю над головою',17,41,['quads'],'dumbbell'],
  ['Sliding Lateral Lunge','Бічний випад на слайдері',17,74,['quads'],'bodyweight'],
  ['Overhead Dumbbell Reverse Lunge','Зворотні випади з гантеллю над головою',17,40,['quads'],'dumbbell'],
  ['Offset Dumbbell Lunge','Випади з однією гантеллю',17,37,['quads'],'dumbbell'],
  ['Single Leg Deadlift to Row','Румунська тяга на одній нозі з тягою гантелі',8,3,['hams'],'dumbbell'],
  ['Single Arm Dumbbell Deadlift','Станова тяга з однією гантеллю',8,9,['hams'],'dumbbell'],
  ['Stiff Leg Deadlift to Row','Тяга на прямих ногах з тягою до пояса',23,0,['back'],'barbell'],
  ['Single Leg Foot Elevated Glute Bridge','Сідничний міст на одній нозі зі стопою на лаві',10,32,['glutes'],'bodyweight'],
  ['Stability Ball Glute Bridge','Сідничний міст з ногами на фітболі',10,13,['glutes'],'bodyweight'],
  ['Band Glute Bridge','Сідничний міст з гумою',37,17,['glutes'],'band'],
  ['Single Leg Donkey Calf Raise','Підйом на носок у нахилі на одній нозі',1,12,['calves'],'bodyweight'],
  ['Single Leg Dumbbell Calf Raise','Підйом на носок на одній нозі з гантеллю',1,16,['calves'],'dumbbell'],
  ['Single Leg Bent Knee Calf Raise','Підйом на носок на одній нозі із зігнутим коліном',1,9,['calves'],'bodyweight'],
  ['Band Calf Raise','Підйом на носки з гумою',37,4,['calves'],'band'],
  ['Single Leg Dumbbell Row','Тяга гантелі однією рукою стоячи на одній нозі',23,14,['back'],'dumbbell'],
  ['Single Arm Inverted Row','Тяга лежачи під грифом однією рукою',23,22,['back'],'bodyweight'],
  ['Weighted Inverted Row','Тяга лежачи під грифом з обтяженням',23,50,['back'],'bodyweight'],
  ['Suspension Face Pull','Тяга до обличчя на підвісних петлях',49,5,['rdelt'],'other'],
  ['Hammer Curl to Press','Молотки з жимом над головою',7,21,['biceps'],'dumbbell'],
  ['Close Grip EZ Bar Curl','Згинання рук з EZ-грифом вузьким хватом',7,11,['biceps'],'barbell'],
  ['Wide Grip EZ Bar Curl','Згинання рук з EZ-грифом широким хватом',7,43,['biceps'],'barbell'],
  ['Reverse EZ Bar Curl','Згинання рук з EZ-грифом хватом зверху',7,29,['forearm'],'barbell'],
  ['Side Lying Internal Rotation','Внутрішня ротація плеча лежачи на боці',25,34,['cuff'],'dumbbell'],
  ['Band Internal Rotation','Внутрішня ротація плеча з гумою',25,2,['cuff'],'band'],
  ['Single Arm Dumbbell Floor Press','Жим гантелі лежачи на підлозі однією рукою',0,15,['chest'],'dumbbell'],
  ['Stability Ball Dumbbell Press','Жим гантелей лежачи на фітболі',0,23,['chest'],'dumbbell'],
  ['Stability Ball Dumbbell Fly','Розведення гантелей лежачи на фітболі',9,7,['chest'],'dumbbell'],
  ['Suspension Chest Press','Жим від грудей на підвісних петлях',49,1,['chest'],'other'],
  ['Spiderman Push Up','Віджимання «Спайдермен»',22,53,['chest'],'bodyweight'],
  ['Hindu Push Up','Віджимання «Хінду»',22,83,['chest'],'bodyweight'],
  ['Push Up Plus','Віджимання з дотиском лопаток',22,43,['chest'],'bodyweight'],
  ['Behind the Back Smith Machine Shrug','Шраги в машині Сміта за спиною',26,3,['traps'],'smith'],
  ['Band Upright Row','Тяга гуми до підборіддя',37,46,['sdelt'],'band'],
  ['Band Triceps Kickback','Розгинання руки назад з гумою',37,45,['triceps'],'band'],
  ['Double Crunch','Подвійні скручування',6,9,['abs'],'bodyweight'],
  ['McGill Curl Up','Скручування Макгілла',6,36,['abs'],'bodyweight'],
  ['Weighted Hanging Leg Raise','Підйом ніг у висі з обтяженням',16,2,['abs'],'bodyweight'],
  ['Hanging Single Leg Raise','Підйом однієї ноги у висі',16,3,['abs'],'bodyweight'],
  ['Plank with Arm Raise','Планка з підйомом руки',19,54,['abs'],'bodyweight'],
  ['GHD Sit Up','Підйом корпусу на GHD',27,38,['abs'],'bodyweight'],
  ['Bent Knee V Up','V-подібні підйоми із зігнутими колінами',27,2,['abs'],'bodyweight'],
  ['Overhead Carry','Ходьба з вантажем над головою',3,4,['abs'],'dumbbell'],
  ['Waiter Carry','Хода офіціанта з гантеллю',3,5,['abs'],'dumbbell'],
  ['Barbell Lateral Step Up','Бічний підйом на тумбу зі штангою',28,11,['quads'],'barbell'],
  ['Dumbbell Clean','Взяття гантелей на груди',18,12,['glutes'],'dumbbell'],
  ['Stability Ball Back Extension','Розгинання спини на фітболі',13,31,['erectors'],'bodyweight'],
  ['Band Leg Curl','Згинання ніг з гумою',37,18,['hams'],'band'],
  ['Band Leg Extension','Розгинання ноги з гумою',37,29,['quads'],'band'],
  ['Suspension Leg Curl','Згинання ніг на підвісних петлях',49,7,['hams'],'other']
];
/* Mapped, not added. [Garmin's name in English, the catalogue movement it is, category number, exercise-name number] */
const SAME=[
  ['Swiss Ball Hip Raise and Leg Curl','s_stability_ball_leg_curl',15,10],
  ['Prisoner Squat','s_bodyweight_squat',28,53],
  ['Quadruped Hip Extension','s_glute_kickback_on_floor',11,17],
  ['Rope Cable Row','s_seated_cable_row',23,17],
  ['Face Pull With External Rotation','s_face_pull',23,6],
  ['Towel Inverted Row','s_inverted_row',23,29],
  ['30 Degree Lat Pulldown','s_lat_pulldown',21,1],
  ['Towel Pull Up','s_pull_up',21,22],
  ['Seated Dumbbell External Rotation','s_dumbbell_external_rotation',25,23],
  ['Wall Push Up','s_incline_push_up',22,90],
  ['Leg Lowering Drill','s_lying_leg_raise',16,6],
  ['Plank With Knee to Elbow','s_spiderman',19,56],
  ['High Plank','s_plank',19,92],
  ['Negative Sit Up','s_sit_up',27,19],
  ['Butterfly Sit Up','s_sit_up',27,4],
  ['Overhead Kettlebell Swing','s_kettlebell_swing',28,39]
];

t('the tables were read (a reading that found nothing would pass everything): 54 added, 16 mapped, 70 of the 71',()=>{
  is([NEW.length,SAME.length],[54,16]);ok(CAT.length>650,'catalogue '+CAT.length);
  is(new Set(NEW.map(r=>r[0]).concat(SAME.map(r=>r[0]))).size,70,'a name listed twice');
});
t('every added one is in the catalogue once, with its prime mover, equipment, a type and known muscles',()=>{
  const bad=[];
  NEW.forEach(([en,,,,pri,eq])=>{
    const m=byId(idOf(en));
    if(m.length!==1){bad.push(en+' x'+m.length);return}
    const e=m[0];
    if(e.name!==en)bad.push(en+' named '+e.name);
    if(JSON.stringify(e.pri)!==JSON.stringify(pri))bad.push(en+' prime '+JSON.stringify(e.pri));
    if(e.eq!==eq)bad.push(en+' eq '+e.eq);
    if(['compound','isolation'].indexOf(e.t)<0)bad.push(en+' type '+e.t);
    [...e.pri,...e.sec].forEach(k=>{if(!MUS[k])bad.push(en+' muscle '+k)});
    if(e.sec.includes(e.pri[0]))bad.push(en+' lists its prime mover as assisting');
    if(e.eq==='bodyweight'&&!(e.bwf>0))bad.push(en+' carries the lifter but has no share of bodyweight');
    stationNeed(e).forEach(s=>{if(!s)bad.push(en+' station '+s)});
  });
  is(bad,[]);
});
t('a mapped Garmin name is no entry of its own: no id, no English name, no Ukrainian name of the catalogue is it',()=>{
  const names=new Set(CAT.map(e=>norm(e.name)));
  const bad=SAME.filter(([en])=>byId(idOf(en)).length||names.has(norm(en))).map(r=>r[0]);
  is(bad,[]);
  SAME.forEach(([,id])=>is(byId(id).length,1,id+' is in the catalogue: '));
});
t('both languages: the Ukrainian name, a description, steps and mistakes in each, nothing glued across',()=>{
  const bad=[];
  NEW.forEach(([en,uk])=>{
    const id=idOf(en);
    if(exNameIn(id,'uk')!==uk)bad.push(en+' uk name '+exNameIn(id,'uk'));
    if(exNameIn(id,'en')!==en)bad.push(en+' en name '+exNameIn(id,'en'));
    const a=exDetail(id,'en'),b=exDetail(id,'uk');
    if(!a||!b){bad.push(en+' no detail');return}
    if(a.desc.length<30||CYR.test(a.desc))bad.push(en+' en description');
    if(b.desc.length<30||!CYR.test(b.desc))bad.push(en+' uk description');
    if(a.steps.length<3||a.steps.length!==b.steps.length)bad.push(en+' steps '+a.steps.length+'/'+b.steps.length);
    if(a.mistakes.length<2||a.mistakes.length>3||a.mistakes.length!==b.mistakes.length)bad.push(en+' mistakes');
    if(!!a.safety!==!!b.safety)bad.push(en+' safety in one language');
    a.steps.concat(a.mistakes).forEach(s=>{if(CYR.test(s))bad.push(en+' en text has Cyrillic')});
    b.steps.concat(b.mistakes).forEach(s=>{if(!CYR.test(s))bad.push(en+' uk text has no Cyrillic')});
  });
  is(bad,[]);
});
t('search finds each added one by its English and its Ukrainian name, among the first five',()=>{
  const bad=[];
  NEW.forEach(([en,uk])=>{const id=idOf(en);
    [en,uk].forEach(q=>{const r=searchEx(q,CAT).slice(0,5).map(e=>e.id);if(!r.includes(id))bad.push(q+' -> '+r.join(','))})});
  is(bad,[]);
});
t('search finds the movement a mapped Garmin name is, by that name, first',()=>{
  const bad=[];
  SAME.forEach(([en,id])=>{const r=searchEx(en,CAT).map(e=>e.id);if(r[0]!==id)bad.push(en+' -> '+r.slice(0,3).join(','))});
  is(bad,[]);
});
t('the export to the watch carries the exact Garmin category and exercise-name numbers',()=>{
  const bad=[];
  NEW.forEach(([en,,c,n])=>{const g=GX_MAP[idOf(en)];if(!g||g[0]!==c||g[1]!==n)bad.push(en+' '+JSON.stringify(g)+' want '+c+'/'+n)});
  /* two movements that carried only a category have Garmin's own name for them now */
  [['s_dumbbell_external_rotation',25,23],['s_glute_kickback_on_floor',11,17]].forEach(([id,c,n])=>{
    const g=GX_MAP[id];if(!g||g[0]!==c||g[1]!==n)bad.push(id+' '+JSON.stringify(g))});
  is(bad,[]);
});
t('every one of those numbers is real: the name exists in that very category',()=>{
  const bad=NEW.concat(SAME.map(r=>[r[0],null,r[2],r[3]])).filter(([,,c,n])=>!nameKey(c,n)).map(r=>r[0]+' '+r[2]+'/'+r[3]);
  is(bad,[]);
});
t('read back from the watch: each of the 70 Garmin codes is exactly one movement of ours, the mapped ones the movement they are',()=>{
  const bad=[];
  const back=(c,n)=>gxResolve({cat:snake(catKey[c]),sub:snake(nameKey(c,n))});
  NEW.forEach(([en,,c,n])=>{const r=back(c,n);if(r.status!=='exact'||r.id!==idOf(en))bad.push(en+' '+JSON.stringify(r))});
  SAME.forEach(([en,id,c,n])=>{const r=back(c,n);if(r.status!=='exact'||r.id!==id)bad.push(en+' '+JSON.stringify(r))});
  is(bad,[]);
});
t('one side at a time where the name does not say it',()=>{
  const want={s_dumbbell_crossover_step_up:'stance',s_barbell_lateral_step_up:'stance',s_front_foot_elevated_barbell_split_squat:'stance',
    s_overhead_dumbbell_split_squat:'stance',s_sliding_lateral_lunge:'stance',s_overhead_dumbbell_reverse_lunge:'stance',s_offset_dumbbell_lunge:'stance',
    s_side_lying_internal_rotation:'arm',s_band_internal_rotation:'arm',s_band_triceps_kickback:'arm',s_waiter_carry:'arm',
    s_single_leg_dumbbell_row:'arm',s_band_leg_extension:'leg'};
  is(Object.keys(want).filter(id=>ctx.A.exSide(id)!==want[id]).map(id=>id+' '+ctx.A.exSide(id)),[]);
});
t('the stations: a ball, a GHD, a bench, a box, the Smith machine, the straps where the movement stands on one',()=>{
  const need=n=>stationNeed(CAT.find(e=>e.name===n));
  is(need('Stability Ball Dumbbell Press'),['dumbbell','ball']);
  is(need('Stability Ball Dumbbell Fly'),['dumbbell','ball']);
  is(need('Stability Ball Back Extension'),['ball']);
  is(need('Stability Ball Glute Bridge'),['ball']);
  is(need('GHD Sit Up'),['ghd']);
  is(need('Single Leg Foot Elevated Glute Bridge'),['bench']);
  is(need('Barbell Lateral Step Up'),['barbell','rack','box']);
  is(need('Behind the Back Smith Machine Shrug'),['smith']);
  is(need('Suspension Leg Curl'),['trx']);
  is(need('Weighted Hanging Leg Raise'),['pullbar']);
});
t('photos: none of the added ones shows one, since none was looked at against the movement',()=>{
  is(NEW.map(r=>idOf(r[0])).filter(id=>ctx.A.EXIMG[id]),[]);
});
t('no duplicates in the whole catalogue: one Garmin code, one English name, one Ukrainian name',()=>{
  const seen={},bad=[];
  Object.keys(GX_MAP).forEach(id=>{const v=GX_MAP[id];if(v.length!==2)return;const k=v.join('/');if(seen[k])bad.push(k+' '+seen[k]+' '+id);seen[k]=id});
  Object.keys(GX_ALSO).forEach(k=>{const [c,n]=k.split('|');const p=GX_CAT[c]+'/'+GX_NAME[c][n];if(seen[p])bad.push(p+' '+seen[p]+' also '+GX_ALSO[k]);seen[p]=GX_ALSO[k]});
  const en={},uk={};
  CAT.forEach(e=>{const n=norm(e.name);if(en[n])bad.push('English twice: '+e.name);en[n]=1;
    const u=EXN[e.id]&&EXN[e.id][0];if(u){const k=norm(u);if(uk[k])bad.push('Ukrainian twice: '+u);uk[k]=1}});
  is(bad,[]);
});
console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
