/* OVERHUMAN — program library
   Ready-made plans. Each one is data that becomes an ordinary plan, so the RP
   engine in meso.js drives it exactly as it drives a hand-built one.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ---------- what the prescriptions rest on ----------
   Frequency. Schoenfeld, Ogborn & Krieger 2016 (Sports Med, "Effects of
   resistance training frequency on measures of muscle hypertrophy"), a
   meta-analysis of volume-equated trials: training a muscle twice a week grew
   it more than once a week (effect size 0.49 vs 0.30); whether three beats two
   "remains to be determined". Pelland et al. 2024 (meta-regression, SportRxiv)
   later found frequency's effect on hypertrophy showed "compatibility with
   negligible effects" once weekly volume is modelled. Read together: twice a
   week is the safe default, and more sessions are a way to fit the volume in,
   not a stimulus of their own. So every plan here trains a muscle 2-3 times a
   week except the body-part split, which is offered and labelled as the
   weaker arrangement rather than left out.

   Volume. Pelland et al. 2024 and Schoenfeld, Ogborn & Krieger 2017 (J Sports
   Sci, "Dose-response relationship between weekly resistance training volume
   and increases in muscle mass"): more weekly sets grow more muscle, with
   diminishing returns.
   RP turns that into a method — start a block near the minimum effective
   volume and climb. Week 1 of every plan therefore puts each muscle it means
   to grow between RP's MEV and MAV in DIRECT sets (muscles.js), and the test
   suite checks that arithmetic for every plan and every focus.

   Loading. RP's three zones: heavy 5-10, moderate 10-20, light 20-30, about
   half the week moderate, heavy work first in the session and in the week.
   Rep ranges below sit inside those zones.

   Session size. No muscle gets more than 12 direct sets in a session and no
   session exceeds 25 sets in week 1 (RP's per-session ceilings).

   Exercise choice. A slot names a ROLE, not a movement; the movement is picked
   from the role's candidates by `len` (catalog.js): a movement with trial
   evidence at long muscle length (len 2) is always preferred and may repeat in
   the week; among the rest a geometry-only preference (len 1) leads, but the
   picker moves on to an unused candidate rather than repeat it, since RP asks
   for 2-5 different movements per muscle per week.                           */
const ROLE={
  press:  ['Dumbbell Bench Press','Bench Press','Machine Chest Press'],
  incline:['Incline Dumbbell Press','Incline Barbell Press'],
  fly:    ['Cable Fly','Pec Deck'],
  pull:   ['Lat Pulldown','Pull Up','Chin Up'],
  row:    ['Chest Supported Row','Seated Cable Row','Barbell Row','Single Arm Dumbbell Row'],
  lats:   ['Straight Arm Pulldown'],
  squat:  ['Hack Squat','Back Squat','Leg Press','Bulgarian Split Squat','Smith Machine Squat'],
  legext: ['Leg Extension'],
  hinge:  ['Romanian Deadlift','Deadlift'],
  legcurl:['Seated Leg Curl','Lying Leg Curl'],
  thrust: ['Hip Thrust'],
  calf:   ['Standing Calf Raise','Seated Calf Raise'],
  ohp:    ['Seated Dumbbell Shoulder Press','Overhead Press'],
  lateral:['Cable Lateral Raise','Lateral Raise','Machine Lateral Raise'],
  rear:   ['Reverse Pec Deck','Face Pull'],
  shrug:  ['Barbell Shrug','Dumbbell Shrug','Trap Bar Shrug'],
  neckx:  ['Neck Extension'],
  neckf:  ['Neck Curl'],
  bicep:  ['Machine Preacher Curl','Incline Dumbbell Curl','Barbell Curl','Hammer Curl','Cable Curl','Dumbbell Curl'],
  tricep: ['Overhead Cable Extension','Triceps Pushdown','Skull Crusher'],
  abs:    ['Cable Crunch','Hanging Leg Raise','Ab Wheel'],
  /* ---- home and the yard ----
     The same idea as the roles above — a family of movements, best first —
     but the first choice is one that needs no gym. Kept apart rather than
     added to the lists above so that a gym program never silently turns
     into press-ups because a machine was missing. */
  hpull:  ['Pull Up','Chin Up','Negative Pull Up'],
  hrow:   ['Inverted Row','Feet Elevated Inverted Row'],
  hdip:   ['Dip','Bench Dip'],
  hpush:  ['Push Up','Deficit Push Up','Ring Push Up','Knee Push Up'],
  hohp:   ['Pike Push Up'],
  htri:   ['Diamond Push Up','Bench Dip','Bodyweight Triceps Extension'],
  hsquat: ['Bulgarian Split Squat','Bodyweight Split Squat','Bodyweight Lunge'],
  hquad:  ['Reverse Nordic Curl','Sissy Squat'],
  hham:   ['Nordic Curl'],
  hglute: ['Single Leg Hip Thrust','Single Leg Glute Bridge','Glute Bridge'],
  hcalf:  ['Single Leg Calf Raise','Bodyweight Calf Raise'],
  habs:   ['Hanging Leg Raise','Hanging Knee Raise','Plank'],
  derect: ['Back Extension'],
  /* dumbbells at home: exactly the movements bodyweight cannot reach */
  dlat:   ['Lateral Raise','Seated Lateral Raise'],
  dcurl:  ['Dumbbell Curl','Hammer Curl','Incline Dumbbell Curl'],
  drear:  ['Rear Delt Fly','Seated Rear Delt Fly'],
  dshrug: ['Dumbbell Shrug'],
  drow:   ['Single Arm Dumbbell Row','Bent Over Dumbbell Row'],
  drdl:   ['Dumbbell Single Leg Romanian Deadlift','Dumbbell Romanian Deadlift'],
  dsplit: ['Bulgarian Split Squat','Dumbbell Split Squat'],
  dtri:   ['Overhead Dumbbell Extension','Dumbbell Skull Crusher'],
  dpress: ['Dumbbell Bench Press','Dumbbell Floor Press'],
  dohp:   ['Seated Dumbbell Shoulder Press','Standing Dumbbell Shoulder Press'],
  dcalf:  ['Dumbbell Calf Raise','Single Leg Calf Raise']
};
const exByName=n=>CAT.find(e=>e.name===n)||null;
function pickEx(role,used){
  const c=(ROLE[role]||[]).map((n,i)=>({ex:exByName(n),i})).filter(o=>o.ex);
  if(!c.length)return null;
  const proven=c.filter(o=>o.ex.len===2);
  const pool=(proven.length?proven:c.slice().sort((a,b)=>(b.ex.len-a.ex.len)||(a.i-b.i)));
  const pick=pool.find(o=>!used[o.ex.id])||pool[0];
  used[pick.ex.id]=1;
  return pick.ex;
}

/* A day is [name, [role, sets, repLow, repHigh], ...]. */
const P_FB3=[
  ['Все тіло A',['squat',3,6,10],['press',3,6,10],['row',3,8,12],['legcurl',2,10,15],['lateral',3,12,20],['bicep',3,10,15],['tricep',2,10,15],['calf',2,10,15]],
  ['Все тіло B',['hinge',3,6,10],['pull',4,8,12],['incline',3,8,12],['squat',3,10,15],['lateral',3,12,20],['bicep',3,10,15],['tricep',2,10,15],['calf',2,12,20]],
  ['Все тіло C',['squat',3,8,12],['row',3,8,12],['fly',2,12,20],['legcurl',2,12,20],['lateral',2,15,25],['bicep',4,12,20],['tricep',2,12,20],['calf',2,15,25]]
];
const P_UL4=[
  ['Верх A',['press',4,6,10],['row',3,6,10],['pull',3,8,12],['lateral',4,12,20],['bicep',3,10,15],['bicep',2,12,20],['tricep',3,10,15]],
  ['Низ A',['squat',3,6,10],['hinge',3,6,10],['legext',3,10,15],['legcurl',2,10,15],['calf',3,10,15],['abs',3,10,20]],
  ['Верх B',['incline',4,8,12],['pull',3,8,12],['row',3,10,15],['lateral',4,15,25],['bicep',3,10,15],['bicep',2,12,20],['tricep',3,12,20]],
  ['Низ B',['squat',3,8,12],['legcurl',3,10,15],['legext',2,12,20],['thrust',2,8,12],['calf',3,12,20],['abs',3,10,20]]
];
const P_PPL6=[
  ['Штовхай A',['press',3,6,10],['ohp',3,8,12],['fly',2,12,20],['lateral',4,12,20],['tricep',3,10,15]],
  ['Тягни A',['pull',3,8,12],['row',3,6,10],['rear',2,15,25],['bicep',3,10,15],['bicep',2,12,20],['shrug',2,10,15]],
  ['Ноги A',['squat',3,6,10],['hinge',3,6,10],['legext',2,12,20],['legcurl',2,10,15],['calf',3,10,15],['abs',3,10,20]],
  ['Штовхай B',['incline',3,8,12],['press',2,10,15],['lateral',4,15,25],['tricep',3,12,20]],
  ['Тягни B',['row',3,8,12],['pull',3,10,15],['rear',2,15,25],['bicep',3,10,15],['bicep',2,12,20],['shrug',2,12,20]],
  ['Ноги B',['squat',3,10,15],['legcurl',3,10,15],['legext',2,15,25],['thrust',2,8,12],['calf',3,12,20],['abs',3,10,20]]
];
const P_BRO5=[
  ['Груди',['press',4,6,10],['incline',3,8,12],['fly',3,12,20],['abs',3,10,20]],
  ['Спина',['pull',4,8,12],['row',4,6,10],['row',3,10,15],['shrug',4,10,15]],
  ['Ноги',['squat',4,6,10],['hinge',3,6,10],['legext',3,12,20],['legcurl',3,10,15],['calf',3,10,15],['calf',3,15,25]],
  ['Плечі',['ohp',3,8,12],['lateral',4,12,20],['lateral',4,15,25],['rear',4,15,25]],
  ['Руки',['bicep',4,10,15],['bicep',3,10,15],['bicep',3,12,20],['tricep',3,10,15],['tricep',3,12,20],['abs',3,10,20]]
];

/* ---------- specialization (RP) ----------
   RP gives two sets of landmarks: the ordinary ones, and higher ones that hold
   only "if you prioritize its training and reduce the training for other
   muscles substantially". That is the whole method: the chosen muscles are
   trained 3-4 times a week and first in the session, starting between MEV and
   MAV; everything else drops to maintenance (at or above MV) so recovery is
   spent where it is wanted.

   Nothing in that method names a split. It asks for two things of the week it
   rides on: that the rest of the body can be held at maintenance, and that
   the chosen muscles can be visited three times or more. Three of the
   library's arrangements allow both, so a focus is written on each of them —
   the base is a maintenance week of that arrangement (SPEC_BASE), with the
   same weekly maintenance sets on all three:

     fb3   three whole-body days: every day is a day for the focus
     ul4   upper / lower twice: the focus on its own two days, lighter on the
           other two
     ppl6  push / pull / legs twice: the focus on its own two days and on one
           or two of the others. The maintenance days are short on purpose —
           the same maintenance sets as on four days, spread over six. The
           back is the one difference: eight sets instead of six, a row and a
           pulldown at two sets each, so that a pull day is still a session
           and not one movement and a curl.

   The body-part split (bro5) does NOT take a focus, and that is the training
   logic, not the wiring. What defines that split is one zone per day, once a
   week; a zone that is trained three or four times a week across those days
   is no longer that split, and the method's other half — everything else at
   maintenance — would leave each remaining day with one zone at four to six
   sets. The result is a worse upper/lower. A lifter on five days who wants a
   focus gets the upper/lower version laid out over five (rebuild.js).

   A focus REPLACES the base slots of its own muscles and adds the rest:
   `first` goes to the top of the day, `last` to the bottom. Each table is
   written by hand for its base, day by day, and the test suite holds every
   one of them to the same arithmetic as the ordinary programs.

   Where the lighter visits sit is a judgement, not a rule from RP: on the
   days that are not the muscle's own they go last, so they cost the day's
   main lifts nothing. On three days there is one visit fewer than on four or
   six, so week 1 starts a set or two lower there and the engine adds from it.

   Neck is the one exception to "priority first", and it is a judgement, not an
   RP rule: neck work is placed last, so the neck is never tired under a bar or
   during a heavy row. RP publishes no neck guidance at all; the dose here —
   two sets a visit, eight sets in week 1 on four and six days and six on
   three — sits under the nine a week of Conley et al. 1997 and starts low
   because the neck is usually untrained and gets very sore.                  */
/* Biceps on the bases: RP's biceps maintenance is 8 sets a week (S21, read
   14 Dec 2026; the volume review Ivan took, 14 Dec), so the held week plans 8 —
   4 + 4 on upper/lower and push/pull/legs, 3 + 3 + 2 on full body.           */
const P_BASE=[
  ['Верх A',['press',3,6,10],['row',3,6,10],['lateral',3,12,20],['bicep',4,10,15],['tricep',2,10,15]],
  ['Низ A',['squat',3,6,10],['hinge',2,6,10],['calf',2,10,15]],
  ['Верх B',['incline',3,8,12],['pull',3,8,12],['lateral',3,15,25],['bicep',4,10,15],['tricep',2,12,20]],
  ['Низ B',['squat',3,10,15],['legcurl',2,10,15],['calf',2,12,20]]
];
const P_BASE_FB=[
  ['Все тіло A',['squat',3,6,10],['press',3,6,10],['row',3,8,12],['lateral',2,12,20],['bicep',3,10,15],['calf',2,10,15]],
  ['Все тіло B',['hinge',2,6,10],['incline',3,8,12],['pull',3,8,12],['lateral',2,15,25],['bicep',3,10,15],['tricep',2,10,15]],
  ['Все тіло C',['squat',3,10,15],['legcurl',2,10,15],['lateral',2,12,20],['bicep',2,12,20],['tricep',2,12,20],['calf',2,12,20]]
];
const P_BASE_PPL=[
  ['Штовхай A',['press',3,6,10],['lateral',3,12,20],['tricep',2,10,15]],
  ['Тягни A',['row',2,6,10],['pull',2,8,12],['bicep',4,10,15]],
  ['Ноги A',['squat',3,6,10],['hinge',2,6,10],['calf',2,10,15]],
  ['Штовхай B',['incline',3,8,12],['lateral',3,15,25],['tricep',2,12,20]],
  ['Тягни B',['pull',2,8,12],['row',2,10,15],['bicep',4,10,15]],
  ['Ноги B',['squat',3,10,15],['legcurl',2,10,15],['calf',2,12,20]]
];
/* The programs a focus can ride on, each with its maintenance week. */
const SPEC_BASE={fb3:P_BASE_FB,ul4:P_BASE,ppl6:P_BASE_PPL};
const focusBases=()=>Object.keys(SPEC_BASE);
/* `on` — the focus, day by day, for each base it rides on. */
const FOCUS={
  necktraps:{n:'Шия і трапеції',mus:['traps','neck'],on:{
    ul4:[
      {first:[['shrug',3,8,12]],last:[['neckx',2,12,20]]},
      {last:[['shrug',3,12,20],['neckf',2,12,20]]},
      {first:[['shrug',3,10,15]],last:[['neckx',2,12,20]]},
      {last:[['neckf',2,12,20]]}],
    fb3:[
      {first:[['shrug',3,8,12]],last:[['neckx',2,12,20]]},
      {first:[['shrug',3,12,20]],last:[['neckf',2,12,20]]},
      {first:[['shrug',3,10,15]],last:[['neckx',2,12,20]]}],
    ppl6:[
      {last:[['neckf',2,12,20]]},
      {first:[['shrug',3,8,12]],last:[['neckx',2,12,20]]},
      {last:[['shrug',3,12,20]]},
      {last:[['neckf',2,12,20]]},
      {first:[['shrug',3,10,15]],last:[['neckx',2,12,20]]},
      {}]}},
  chest:{n:'Груди',mus:['chest'],on:{
    ul4:[
      {first:[['press',3,6,10],['fly',2,12,20]]},
      {last:[['press',2,10,15]]},
      {first:[['incline',3,8,12],['fly',2,12,20]]},
      {last:[['fly',2,15,25]]}],
    fb3:[
      {first:[['press',3,6,10],['fly',2,12,20]]},
      {first:[['incline',3,8,12],['fly',2,12,20]]},
      {first:[['press',2,10,15],['fly',2,15,25]]}],
    ppl6:[
      {first:[['press',3,6,10],['fly',2,12,20]]},
      {last:[['press',2,10,15]]},
      {},
      {first:[['incline',3,8,12],['fly',2,12,20]]},
      {last:[['fly',2,15,25]]},
      {}]}},
  back:{n:'Спина',mus:['back'],on:{
    ul4:[
      {first:[['row',3,6,10],['pull',3,8,12]]},
      {last:[['lats',2,12,20]]},
      {first:[['pull',3,8,12],['row',3,10,15]]},
      {last:[['row',2,10,15]]}],
    fb3:[
      {first:[['row',3,6,10],['pull',3,8,12]]},
      {first:[['pull',3,8,12],['row',3,10,15]]},
      {first:[['row',2,10,15],['lats',2,12,20]]}],
    ppl6:[
      {},
      {first:[['row',3,6,10],['pull',3,8,12]]},
      {last:[['lats',2,12,20]]},
      {},
      {first:[['pull',3,8,12],['row',3,10,15]]},
      {last:[['row',2,10,15]]}]}},
  delts:{n:'Дельти',mus:['sdelt','rdelt'],on:{
    ul4:[
      {first:[['lateral',4,12,20],['rear',3,15,25]]},
      {last:[['lateral',3,15,25]]},
      {first:[['lateral',4,15,25],['rear',3,15,25]]},
      {last:[['lateral',3,12,20],['rear',2,15,25]]}],
    fb3:[
      {first:[['lateral',4,12,20],['rear',3,15,25]]},
      {first:[['lateral',4,15,25],['rear',3,15,25]]},
      {first:[['lateral',4,12,20],['rear',2,15,25]]}],
    ppl6:[
      {first:[['lateral',4,12,20]],last:[['rear',2,15,25]]},
      {first:[['rear',3,15,25]],last:[['lateral',3,15,25]]},
      {},
      {first:[['lateral',4,15,25]]},
      {first:[['rear',3,15,25]],last:[['lateral',3,12,20]]},
      {}]}},
  arms:{n:'Руки',mus:['biceps','triceps'],on:{
    ul4:[
      {first:[['bicep',4,10,15],['tricep',3,10,15]]},
      {last:[['bicep',3,12,20],['tricep',3,12,20]]},
      {first:[['bicep',4,10,15],['tricep',3,12,20]]},
      {last:[['bicep',3,12,20],['tricep',2,10,15]]}],
    fb3:[
      {first:[['bicep',4,10,15],['tricep',3,10,15]]},
      {first:[['bicep',4,10,15],['tricep',4,12,20]]},
      {first:[['bicep',4,12,20],['tricep',3,12,20]]}],
    ppl6:[
      {first:[['tricep',3,10,15]],last:[['bicep',3,12,20]]},
      {first:[['bicep',4,10,15]],last:[['tricep',3,12,20]]},
      {},
      {first:[['tricep',3,12,20]],last:[['bicep',3,12,20]]},
      {first:[['bicep',4,10,15]],last:[['tricep',2,10,15]]},
      {}]}},
  /* Hamstrings in this focus come to 8 direct sets a week, RP's MAV top (2-8,
     rpstrength.com hamstring guide; muscles.js, audit TL7): the hinge and
     the last leg curl carry two sets each, where they had three. */
  legs:{n:'Ноги',mus:['quads','hams'],on:{
    ul4:[
      {last:[['legext',3,12,20]]},
      {first:[['squat',3,6,10],['hinge',2,6,10],['legext',2,12,20],['legcurl',2,10,15]]},
      {last:[['legcurl',2,12,20]]},
      {first:[['squat',3,10,15],['legcurl',2,10,15],['legext',2,15,25]]}],
    fb3:[
      {first:[['squat',3,6,10],['legcurl',3,10,15]]},
      {first:[['hinge',3,6,10],['legext',3,12,20]]},
      {first:[['squat',3,10,15],['legcurl',2,12,20],['legext',2,15,25]]}],
    ppl6:[
      {last:[['legext',3,12,20]]},
      {},
      {first:[['squat',3,6,10],['hinge',2,6,10],['legext',2,12,20],['legcurl',2,10,15]]},
      {last:[['legcurl',2,12,20]]},
      {},
      {first:[['squat',3,10,15],['legcurl',2,10,15],['legext',2,15,25]]}]}},
  glutes:{n:'Сідничні',mus:['glutes'],on:{
    ul4:[
      {last:[['thrust',3,8,12]]},
      {first:[['thrust',3,8,12]]},
      {},
      {first:[['thrust',3,10,15]]}],
    fb3:[
      {first:[['thrust',3,8,12]]},
      {first:[['thrust',3,8,12]]},
      {first:[['thrust',3,10,15]]}],
    ppl6:[
      {last:[['thrust',3,8,12]]},
      {},
      {first:[['thrust',3,8,12]]},
      {},
      {},
      {first:[['thrust',3,10,15]]}]}}
};
const roleMuscle=r=>{const e=exByName((ROLE[r]||[])[0]);return e?e.pri[0]:null};
function specDays(focus,base){
  const F=FOCUS[focus]||FOCUS.necktraps, b=SPEC_BASE[base]?base:'ul4';
  return SPEC_BASE[b].map((d,i)=>{
    const add=F.on[b][i]||{};
    const keep=d.slice(1).filter(s=>F.mus.indexOf(roleMuscle(s[0]))<0);
    return[d[0]].concat(add.first||[],keep,add.last||[]);
  });
}

/* ---------- вдома і на майданчику ----------
   HOME-TRAINING.md §11. Спільне для всіх: слот називає родину руху з
   драбиною, вікно повторів належить сходинці, і кожна програма відкрито
   каже, чого вона НЕ тренує. Дірки тут фізичні, а не недогляд: без заліза
   немає махів у сторони, а без гантелі чи гумки — прямих згинань на біцепс.
   Прикидатись, що вони є, гірше, ніж назвати їх. */
const P_YARD3=[
  ['Все тіло A',['hpull',4,5,10],['hdip',3,6,12],['hsquat',3,8,15],['hrow',3,8,15],['hham',2,5,10],['habs',2,8,15],['hcalf',2,10,20],['htri',2,8,15]],
  ['Все тіло B',['hpull',3,6,12],['hpush',3,8,15],['hsquat',3,10,20],['hrow',3,8,15],['hglute',2,10,20],['habs',2,10,20],['hcalf',2,12,25],['htri',2,10,20]],
  ['Все тіло C',['hrow',3,10,20],['hpull',3,8,15],['hdip',3,8,15],['hsquat',3,12,25],['hham',2,6,12],['habs',2,12,25],['hcalf',2,15,25],['htri',2,12,25]]
];
/* A dip is chest AND triceps (S20, the volume review, 14 Dec), so the first push
   day's triceps extension is 2 sets: weeks 3-4 then stay at the triceps MRV of
   18 instead of 19.                                                          */
const P_YARD4=[
  ['Тягни A',['hpull',4,5,10],['hrow',4,8,15],['hham',3,5,10],['habs',3,8,15]],
  ['Штовхай A',['hdip',4,6,12],['hpush',3,8,15],['hsquat',3,8,15],['htri',2,8,15],['hcalf',3,10,20]],
  ['Тягни B',['hpull',3,8,15],['hrow',4,10,20],['hham',3,6,12],['hglute',3,10,20],['habs',3,12,25]],
  ['Штовхай B',['hpush',4,10,20],['hdip',3,8,15],['hsquat',3,12,25],['htri',3,12,25],['hcalf',3,12,25]]
];
const P_DB4=[
  ['Верх A',['dpress',4,6,12],['drow',5,8,12],['dlat',4,12,20],['dcurl',5,10,15],['dtri',3,10,15],['drear',2,15,25]],
  ['Низ A',['dsplit',4,8,12],['drdl',3,8,12],['dcalf',3,10,15],['habs',3,10,20]],
  ['Верх B',['hpush',4,8,15],['drow',5,10,15],['dlat',4,15,25],['dcurl',5,12,20],['dtri',3,12,20],['dshrug',2,10,15]],
  ['Низ B',['dsplit',4,10,15],['hham',3,6,12],['dcalf',3,12,20],['habs',3,12,25]]
];
const P_BW3=[
  ['Все тіло A',['hrow',4,8,15],['hpush',4,8,15],['hsquat',3,8,15],['hham',2,5,10],['habs',3,8,15],['hcalf',2,10,20],['htri',2,8,15]],
  ['Все тіло B',['hrow',4,10,20],['hpush',4,10,20],['hsquat',3,10,20],['hglute',3,10,20],['habs',3,10,20],['hcalf',2,12,25],['htri',2,10,20]],
  ['Все тіло C',['hrow',3,12,25],['hpush',3,12,25],['hsquat',3,12,25],['hham',2,6,12],['habs',3,12,25],['hcalf',2,15,25],['htri',2,12,25]]
];

const PROGRAMS=[
  {id:'fb3',n:'Все тіло · 3 дні',per:3,freq:3,time:'90–125',
   who:'Три дні на тиждень, кожна група на кожному тренуванні.',
   why:'Кожна група тричі на тиждень. За рівного обʼєму дві сесії на групу дали більше росту, ніж одна (Schoenfeld та ін., 2016); третя тут потрібна, щоб тижневий обʼєм уліз у три дні.'},
  {id:'ul4',n:'Верх / низ · 4 дні',per:4,freq:2,time:'75–110',
   who:'Чотири дні: два на верх, два на низ.',
   why:'Кожна група двічі на тиждень — частота, нижче якої ріст у метааналізі був меншим (Schoenfeld та ін., 2016).'},
  {id:'ppl6',n:'Штовхай / тягни / ноги · 6 днів',per:6,freq:2,time:'60–80',
   who:'Шість коротших тренувань.',
   why:'Ті самі дві сесії на групу, що й у верх/низ, але розкладені на шість днів — тренування коротші, обʼєм той самий.'},
  {id:'uls',n:'Фокус на одній зоні · 4 дні',per:4,freq:2,time:'45–100',spec:1,
   who:'Одна обрана зона росте, решта тримається.',
   why:'Спеціалізація за RP: обрана зона тренується 3–4 рази на тиждень і першою в сесії; решта стоїть на підтримувальному обʼємі, щоб відновлення йшло туди, де воно потрібне.'},
  {id:'yard3',n:'Майданчик · все тіло · 3 дні',per:3,freq:3,time:'110–125',home:1,gap:['sdelt','biceps'],part:['hams'],
   who:'Турнік і бруси. Три дні, кожна група на кожному тренуванні.',
   why:'Два найкращі рухи без залу — підтягування й бруси — тут основні. Прогрес іде сходинками руху, а не кілограмами: до відмови без ваги ріст такий самий, як із залізом (Lasevicius та ін., 2018).',
   cover:'Прямо: спина, груди, квадрицепс, сідничні, литки, прес, трицепс. Непрямо: біцепс, передні й задні дельти, трапеції. Біцепс стегна — двічі на тиждень, не тричі: без обтяження його тягне лише нордик, а нордик дає стільки руйнування, що третій такий день за тиждень не встигає відновитись. Не тренує середні дельти — закривається гумкою або будь-яким вантажем.'},
  {id:'yard4',n:'Майданчик · тягни й штовхай · 4 дні',per:4,freq:2,time:'75–95',home:1,gap:['sdelt','biceps'],
   who:'Той самий майданчик, але чотири коротші тренування.',
   why:'Верх ділиться на тягу й жим, ноги розкладено по обох днях: окремий день ніг на майданчику виходить коротким і бідним.',
   cover:'Покриття те саме, що в програмі на три дні: біцепс працює непрямо в підтягуваннях і тягах, прямих згинань немає. Не тренує середні дельти.'},
  {id:'db4',n:'Гантелі вдома · верх і низ · 4 дні',per:4,freq:2,home:1,time:'60–115',
   who:'Пара гантелей. Найближча до залової програма без великих дір.',
   why:'Гантелі закривають рівно те, чого не може власна вага: махи, згинання, розведення, шраги. Ноги — на одній нозі, щоб помірної ваги вистачало.',
   cover:'Без перекладини вертикальної тяги немає: спина тільки тягами в нахилі. Якщо перекладина є — став підтягування замість однієї тяги.'},
  {id:'bw3',n:'Власна вага · все тіло · 3 дні',per:3,freq:3,time:'95–130',home:1,gap:['sdelt','biceps'],part:['hams'],
   who:'Нічого, крім підлоги й місця, за що потягнути: петлі, кільця або край столу.',
   why:'Без точки для тяги це була б програма без спини зовсім. Тяга в горизонталі її закриває; решта — драбина віджимань, одна нога, нордик і прес.',
   cover:'Прямо: груди, спина, квадрицепс, сідничні, литки, прес, трицепс. Біцепс стегна — двічі на тиждень, не тричі: без обтяження його тягне лише нордик, а нордик надто руйнівний, щоб ставити його третій раз. Не тренує середні дельти й не дає прямих згинань на біцепс — перше закривається гумкою, друге перекладиною.'},
  {id:'bro5',n:'Спліт по групах · 5 днів',per:5,freq:1,time:'65–100',weak:1,
   who:'Один день — одна зона. Звичний спліт із залу.',
   why:'Кожна група — раз на тиждень. Це слабший варіант: за рівного обʼєму дві сесії на тиждень дали більше росту, ніж одна (Schoenfeld та ін., 2016). Пізніші аналізи бачать меншу різницю (Pelland та ін., 2024). Бери його, якщо так зручніше жити, а не тому, що так краще росте.'}
];
const progById=id=>PROGRAMS.find(p=>p.id===id)||null;

/* ---------- which written week a request means ----------
   `uls` is the focus program. It has no week of its own: it is a focus on
   whichever base is written for the number of days asked: three on the
   whole-body base, four on upper/lower, six on push/pull/legs. Two and five
   have no table of their own and are rebuilt (rebuild.js) from the nearest
   one that keeps the most of the focus — two from the whole-body week, which
   has the least to cut; five from upper/lower, which keeps the focus at four
   visits where the whole-body week would leave it at three or fewer.
   The other ids are a base named outright, and take a focus when SPEC_BASE
   has a maintenance week for them. */
const RAW={fb3:P_FB3,ul4:P_UL4,ppl6:P_PPL6,bro5:P_BRO5,
  yard3:P_YARD3,yard4:P_YARD4,db4:P_DB4,bw3:P_BW3};
const focusBase=per=>per<=3?'fb3':per>=6?'ppl6':'ul4';
function progSource(id,focus,per){
  const p=progById(id); if(!p)return null;
  if(p.spec)return{base:focusBase(per||p.per),focus:FOCUS[focus]?focus:'necktraps'};
  return{base:id,focus:SPEC_BASE[id]&&FOCUS[focus]?focus:null};
}
/* What a program is called once it is a plan. */
function programName(id,focus){
  const p=progById(id), src=progSource(id,focus); if(!p)return'';
  if(p.spec)return'Фокус · '+FOCUS[src.focus].n;
  return p.n.split(' · ')[0]+(src.focus?' · '+FOCUS[src.focus].n:'');
}
/* The written week, with real movements chosen. */
function writtenDays(src){
  const raw=src.focus?specDays(src.focus,src.base):RAW[src.base], used={};
  return raw.map(d=>({name:d[0],slots:d.slice(1).map(s=>{
    const ex=pickEx(s[0],used);
    return ex?{exId:ex.id,sets:s[1],repLow:s[2],repHigh:s[3]}:null;
  }).filter(Boolean)}));
}
/* Days of a program — as written, or laid out again over `per` days a week
   (rebuild.js). */
function programDays(id,focus,per){
  const src=progSource(id,focus,per); if(!src)return[];
  const days=writtenDays(src);
  return per&&per!==days.length?rebuildDays(days,per).days:days;
}
/* The same with the account of what the rebuild did. */
function programPlan(id,focus,per){
  const p=progById(id); if(!p)return null;
  const days=writtenDays(progSource(id,focus,per||p.per));
  return rebuildDays(days,per||days.length);
}
/* A program as a working plan: same object the builder makes, so the engine
   takes it from here. The length comes from the ramp forecast, not a guess. */
function programMeso(id,focus,per){
  const p=progById(id); if(!p)return null;
  const src=progSource(id,focus,per), days=programDays(id,focus,per);
  return newMeso({name:programName(id,focus),days,weeks:rampForecast(days).weeks,
    startRIR:3,endRIR:0,kind:'library',tpl:id,focus:src.focus});
}
/* Sessions a week in which each muscle is trained directly. */
function programFrequency(days){
  const out={};
  days.forEach(d=>{const seen={};d.slots.forEach(s=>{const ex=exById(s.exId);if(ex)ex.pri.forEach(k=>{seen[musZone(k)]=1})});
    Object.keys(seen).forEach(k=>out[k]=(out[k]||0)+1)});
  return out;
}
