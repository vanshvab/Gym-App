/* OVERHUMAN — popular Garmin exercises the catalogue did not have (T-GX, 11 Dec)

   71 movements picked (a second batch: the first 69 are in catalog-garmin-gap.test.js, and nothing here repeats one of them — see the last test) from Garmin's FIT exercise list (scripts/garmin-exercises.js) that a lifter in a gym
   or on a hypertrophy program really does and the catalogue lacked: the rule was "the prime mover or the
   equipment is different", never a variant that only changes a grip, a tempo or a name Garmin spells another way
   (a ring row is already the inverted row; a push jerk is already the push press).

   The table below is the independent expectation, written down by hand from two sources and never read back from
   the code under test:
     - the English and Ukrainian names and the prime muscle were decided with the pick;
     - the two numbers are the FIT SDK 21.223 profile's own: types.exerciseCategory[category] and
       types.<category>ExerciseName[name], read off the profile on 11 Dec 2026
       (e.g. 28/27 = squat / dumbbell_front_squat).
   Nothing from Garmin's text or images is in the repo — only the numbers every FIT device uses.

   What this holds:
     - every one is in the catalogue exactly once, with the prime mover, a valid type and equipment;
     - every one has a name, a description and setup lines in BOTH languages, and the family it borrows its steps from exists;
     - no name or search word collides with another movement's name (the cause of a wrong search hit);
     - search finds it by its English name and by its Ukrainian name;
     - the export to the watch carries the exact Garmin category and exercise-name codes.

     node test/garmin-popular.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const rd=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
const ctx={console,Math,Date,JSON,Object,Array,String,Number,RegExp,Intl,isNaN,isFinite,Error,Map,Set,
  localStorage:{getItem:()=>null,setItem(){},removeItem(){}}};
vm.createContext(ctx);
vm.runInContext(['core/dates.js','core/store.js','core/drafts.js','core/lang.js','domain/muscles.js','domain/catalog.js',
  'domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/garmin-ex.js','data/ex-images.js'].map(rd).join('\n;\n')+
  ';globalThis.A={CAT,EXN,EXD,EXF,MUS,GX_CAT,GX_NAME,GX_MAP,searchEx,exNameIn,EXIMG};',ctx);
const {CAT,EXN,EXD,EXF,MUS,GX_CAT,GX_NAME,GX_MAP,searchEx,exNameIn,EXIMG}=ctx.A;
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+', want '+JSON.stringify(b))}
const idOf=n=>'s_'+n.toLowerCase().replace(/[^a-z0-9]+/g,'_');
const norm=s=>String(s).toLowerCase().replace(/[^a-z0-9а-яіїєґ]+/g,' ').trim();

/* [English name, Ukrainian name, Garmin category number, Garmin exercise-name number, prime mover] */
const NEW=[
  ["Quarter Squat","Чвертьприсідання зі штангою",28,12,["quads"]],
  ["Heel Elevated Barbell Squat","Присідання зі штангою з підвищеними п’ятами",28,15,["quads"]],
  ["Overhead Dumbbell Squat","Присідання з гантелями над головою",28,43,["quads"]],
  ["Prisoner Squat","Присідання «в’язень»",28,53,["quads"]],
  ["Crossover Step Up","Підйом на бокс навхрест",28,26,["glutes"]],
  ["Front Foot Elevated Barbell Split Squat","Спліт-присідання зі штангою з піднятою передньою ногою",17,26,["quads"]],
  ["Overhead Dumbbell Split Squat","Спліт-присідання з гантеллю над головою",17,41,["quads"]],
  ["Sliding Lateral Lunge","Бічний випад зі ковзанням",17,74,["quads"]],
  ["Overhead Dumbbell Reverse Lunge","Зворотний випад з гантеллю над головою",17,40,["quads"]],
  ["Offset Dumbbell Lunge","Випад з гантеллю в одній руці",17,37,["quads"]],
  ["Single Leg Deadlift to Row","Тяга на одній нозі з тягою до пояса",8,3,["hams"]],
  ["Single Arm Dumbbell Deadlift","Станова тяга з однією гантеллю",8,9,["erectors"]],
  ["Swiss Ball Hip Raise and Leg Curl","Згинання ніг на фітболі з підйомом тазу",15,10,["hams"]],
  ["Single Leg Hip Raise With Foot on Bench","Місток на одній нозі зі стопою на лаві",10,32,["glutes"]],
  ["Quadruped Hip Extension","Розгинання стегна на чотирьох опорах",11,17,["glutes"]],
  ["Swiss Ball Glute Bridge","Місток на фітболі",10,13,["glutes"]],
  ["Single Leg Donkey Calf Raise","Підйом на носок в нахилі на одній нозі",1,12,["calves"]],
  ["Single Leg Dumbbell Calf Raise","Підйом на носок з гантеллю на одній нозі",1,16,["calves"]],
  ["Single Leg Bent Knee Calf Raise","Підйом на носок на одній нозі зі зігнутим коліном",1,9,["calves"]],
  ["One Leg Dumbbell Row","Тяга гантелі на одній нозі",23,14,["back"]],
  ["Rope Cable Row","Тяга блока з канатом сидячи",23,17,["back"]],
  ["Face Pull With External Rotation","Тяга до обличчя з зовнішньою ротацією",23,6,["rdelt"]],
  ["Stiff Leg Deadlift to Row","Тяга на прямих ногах з тягою до пояса",23,0,["back"]],
  ["Single Arm Inverted Row","Тяга лежачи під грифом однією рукою",23,22,["back"]],
  ["Towel Inverted Row","Тяга лежачи на рушниках",23,29,["back"]],
  ["Weighted Inverted Row","Тяга лежачи під грифом з обтяженням",23,50,["back"]],
  ["30 Degree Lat Pulldown","Тяга верхнього блока з нахилом 30 градусів",21,1,["back"]],
  ["Towel Pull Up","Підтягування на рушниках",21,22,["back"]],
  ["Decline Hammer Curl","Молоткові згинання на лаві з нахилом вниз",7,14,["biceps"]],
  ["Hammer Curl to Press","Молоткові згинання з жимом",7,21,["biceps"]],
  ["Close Grip EZ Bar Curl","Згинання з EZ-грифом вузьким хватом",7,11,["biceps"]],
  ["Wide Grip EZ Bar Curl","Згинання з EZ-грифом широким хватом",7,43,["biceps"]],
  ["Reverse EZ Bar Curl","Зворотні згинання з EZ-грифом",7,29,["forearm"]],
  ["Seated Dumbbell External Rotation","Зовнішня ротація плеча з гантеллю сидячи",25,23,["cuff"]],
  ["Side Lying Internal Rotation","Внутрішня ротація плеча лежачи на боку",25,34,["cuff"]],
  ["Band Internal Rotation","Внутрішня ротація плеча з гумою",25,2,["cuff"]],
  ["One Arm Dumbbell Floor Press","Жим гантелі від підлоги однією рукою",0,15,["chest"]],
  ["Swiss Ball Dumbbell Chest Press","Жим гантелей на фітболі",0,23,["chest"]],
  ["Swiss Ball Dumbbell Fly","Розведення гантелей на фітболі",9,7,["chest"]],
  ["Spiderman Push Up","Віджимання «Спайдермен»",22,53,["chest"]],
  ["Hindu Push Up","Віджимання «Хінду»",22,83,["chest"]],
  ["Wall Push Up","Віджимання від стіни",22,90,["chest"]],
  ["Push Up Plus","Віджимання з розведенням лопаток",22,43,["chest"]],
  ["Behind the Back Smith Machine Shrug","Шраги в тренажері Сміта за спиною",26,3,["traps"]],
  ["Double Crunch","Подвійні скручування",6,9,["abs"]],
  ["McGill Curl Up","Скручування Макгілла",6,36,["abs"]],
  ["Weighted Hanging Leg Raise","Підйом ніг у висі з обтяженням",16,2,["abs"]],
  ["Hanging Single Leg Raise","Підйом однієї ноги у висі",16,3,["abs"]],
  ["Leg Lowering Drill","Опускання ніг лежачи",16,6,["abs"]],
  ["Plank With Arm Raise","Планка з підйомом руки",19,54,["abs"]],
  ["Plank With Knee to Elbow","Планка з підтягуванням коліна до ліктя",19,56,["abs"]],
  ["High Plank","Висока планка",19,92,["abs"]],
  ["Negative Sit Up","Негативні підйоми корпусу",27,19,["abs"]],
  ["Butterfly Sit Up","Підйоми корпусу «метелик»",27,4,["abs"]],
  ["GHD Sit Up","Підйоми корпусу на GHD",27,38,["abs"]],
  ["Bent Knee V Up","V-підйоми зі зігнутими колінами",27,2,["abs"]],
  ["Overhead Carry","Ходьба з вантажем над головою",3,4,["abs"]],
  ["Waiter Carry","Ходьба з гантеллю на плечі",3,5,["abs"]],
  ["Overhead Kettlebell Swing","Мах гирею над голову",28,39,["glutes"]],
  ["Barbell Lateral Step Up","Бічний підйом на бокс зі штангою",28,11,["quads"]],
  ["Dumbbell Clean","Підйом гантелей на груди",18,12,["glutes"]],
  ["Swiss Ball Back Extension","Розгинання спини на фітболі",13,31,["erectors"]],
  ["Band Hamstring Curl","Згинання ніг з гумою",37,18,["hams"]],
  ["Band Upright Row","Тяга до підборіддя з гумою",37,46,["sdelt"]],
  ["Band Triceps Kickback","Розгинання руки назад з гумою",37,45,["triceps"]],
  ["Band Glute Bridge","Ягідний місток з гумою",37,17,["glutes"]],
  ["Band Leg Extension","Розгинання ноги з гумою",37,29,["quads"]],
  ["Band Calf Raise","Підйом на носки з гумою",37,4,["calves"]],
  ["Suspension Hamstring Curl","Згинання ніг у підвісних петлях",49,7,["hams"]],
  ["Suspension Face Pull","Тяга до обличчя на підвісних петлях",49,5,["rdelt"]],
  ["Suspension Chest Press","Жим у підвісних петлях",49,1,["chest"]]
];

t('the table was read (a reading that found nothing would pass everything)',()=>{ok(NEW.length>=70,'only '+NEW.length);ok(CAT.length>600,'catalogue '+CAT.length)});
t('every one is in the catalogue once, with its prime mover, a type and equipment',()=>{
  const types=['compound','isolation'],eqs=['barbell','dumbbell','machine','cable','smith','bodyweight','band','kettlebell','plate','other'];
  const bad=[];
  NEW.forEach(([en,,,,pri])=>{
    const m=CAT.filter(e=>e.id===idOf(en));
    if(m.length!==1){bad.push(en+' x'+m.length);return}
    const e=m[0];
    if(e.name!==en)bad.push(en+' named '+e.name);
    if(JSON.stringify(e.pri)!==JSON.stringify(pri))bad.push(en+' prime '+JSON.stringify(e.pri));
    if(!types.includes(e.t))bad.push(en+' type '+e.t);
    if(!eqs.includes(e.eq))bad.push(en+' eq '+e.eq);
    [...e.pri,...e.sec].forEach(k=>{if(!MUS[k])bad.push(en+' muscle '+k)});
    if(e.sec.includes(e.pri[0]))bad.push(en+' lists its prime mover as assisting');
  });
  is(bad,[]);
});
t('no two movements share an id or an English name',()=>{
  const ids={},names={},bad=[];
  CAT.forEach(e=>{if(ids[e.id])bad.push(e.id);ids[e.id]=1;const n=norm(e.name);if(names[n])bad.push(e.name);names[n]=1});
  is(bad,[]);
});
t('both languages: Ukrainian name in Cyrillic, English without, a description and setup lines each',()=>{
  const bad=[];
  NEW.forEach(([en,uk])=>{
    const id=idOf(en),n=EXN[id],d=EXD[id];
    if(!n||n[0]!==uk)bad.push(en+' uk name '+(n&&n[0]));
    if(/[а-яіїєґ]/i.test(en))bad.push(en+' has Cyrillic');
    if(!/[а-яіїєґ]/i.test(uk))bad.push(en+' uk name has no Cyrillic');
    if(!d){bad.push(en+' no detail');return}
    if(!EXF[d[0]])bad.push(en+' family '+d[0]);
    if(!d[1]||d[1].length<20||/[а-яіїєґ]/i.test(d[1]))bad.push(en+' en description');
    if(!d[2]||d[2].length<20||!/[а-яіїєґ]/i.test(d[2]))bad.push(en+' uk description');
    if(!d[3]||!d[3].length||d[3].length!==(d[4]||[]).length)bad.push(en+' setup '+(d[3]||[]).length+'/'+(d[4]||[]).length);
    (d[3]||[]).forEach(s=>{if(/[а-яіїєґ]/i.test(s))bad.push(en+' en setup has Cyrillic')});
    (d[4]||[]).forEach(s=>{if(!/[а-яіїєґ]/i.test(s))bad.push(en+' uk setup has no Cyrillic')});
  });
  is(bad,[]);
});
t('no search word of one movement is another movement\'s name',()=>{
  const names={};CAT.forEach(e=>{names[norm(e.name)]=e.id});
  const bad=[];
  NEW.forEach(([en])=>{const id=idOf(en);(EXN[id][1]||'').split(',').forEach(w=>{const k=norm(w);if(k&&names[k]&&names[k]!==id)bad.push(en+' :: '+w+' is '+names[k])})});
  is(bad,[]);
});
t('search finds each by its English name and by its Ukrainian name',()=>{
  const bad=[];
  NEW.forEach(([en,uk])=>{
    const id=idOf(en);
    [en,uk].forEach(q=>{const r=searchEx(q,CAT).slice(0,5).map(e=>e.id);if(!r.includes(id))bad.push(q+' -> '+r.join(','))});
  });
  is(bad,[]);
});
t('the export carries the exact Garmin category and exercise-name numbers',()=>{
  const bad=[];
  NEW.forEach(([en,,cat,nm])=>{const g=GX_MAP[idOf(en)];if(!g||g[0]!==cat||g[1]!==nm)bad.push(en+' '+JSON.stringify(g)+' want '+cat+'/'+nm)});
  is(bad,[]);
});
t('every one of those numbers is real: the name exists in that very category',()=>{
  const catKey=Object.fromEntries(Object.entries(GX_CAT).map(([k,v])=>[v,k]));
  const bad=[];
  NEW.forEach(([en,,cat,nm])=>{const k=catKey[cat];const names=GX_NAME[k]||{};if(!Object.values(names).includes(nm))bad.push(en+' '+cat+'/'+nm)});
  is(bad,[]);
});
t('photos: the nine new movements the photo set shows as the SAME movement carry it, at the pinned commit',()=>{
  const want={s_band_calf_raise:'Calf_Raises_-_With_Bands',s_band_internal_rotation:'Internal_Rotation_with_Band',s_band_upright_row:'Upright_Row_-_With_Bands',
    s_behind_the_back_smith_machine_shrug:'Smith_Machine_Behind_the_Back_Shrug',s_board_press:'Board_Press',s_close_grip_ez_bar_curl:'Close-Grip_EZ_Bar_Curl',
    s_dumbbell_clean:'Dumbbell_Clean',s_neutral_grip_incline_dumbbell_press:'Hammer_Grip_Incline_DB_Bench_Press',s_single_arm_kettlebell_swing:'One-Arm_Kettlebell_Swings'};
  Object.keys(want).forEach(id=>{ok(CAT.some(e=>e.id===id),id+' is not in the catalogue');is(EXIMG[id],want[id],id+': ')});
  /* the rest of this batch has none, not a near one */
  NEW.forEach(([en])=>{const id=idOf(en);if(!want[id])ok(!EXIMG[id],id+' has a photo that was not checked as the same movement')});
});

t('no duplicates in the whole catalogue: one Garmin code, one English name, one Ukrainian name, no synonym that is another movement\'s name',()=>{
  const seen={};
  Object.keys(GX_MAP).forEach(id=>{const v=GX_MAP[id];if(v.length!==2)return;const k=v.join('/');
    ok(!seen[k],k+' (Garmin category/name) is both '+seen[k]+' and '+id);seen[k]=id});
  const en={},uk={};
  CAT.forEach(e=>{const n=e.name.toLowerCase();ok(!en[n],'English name twice: '+e.name);en[n]=1;
    const u=EXN[e.id]&&EXN[e.id][0];if(u){const k=norm(u);ok(!uk[k],'Ukrainian name twice: '+u);uk[k]=1}});
  const names={};CAT.forEach(e=>{names[norm(e.name)]=e.id});
  CAT.forEach(e=>{((EXN[e.id]&&EXN[e.id][1])||'').split(',').map(norm).filter(Boolean).forEach(sy=>{
    ok(!names[sy]||names[sy]===e.id,e.id+' has the synonym "'+sy+'", which is the name of '+names[sy])})});
});
console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
