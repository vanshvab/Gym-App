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
  ohp:    ['Seated Dumbbell Press','Overhead Press'],
  lateral:['Cable Lateral Raise','Lateral Raise','Machine Lateral Raise'],
  rear:   ['Reverse Pec Deck','Face Pull'],
  shrug:  ['Barbell Shrug','Dumbbell Shrug','Trap Bar Shrug'],
  neckx:  ['Neck Extension'],
  neckf:  ['Neck Curl'],
  bicep:  ['Preacher Curl','Incline Dumbbell Curl','Barbell Curl','Hammer Curl','Cable Curl','Dumbbell Curl'],
  tricep: ['Overhead Cable Extension','Triceps Pushdown','Skull Crusher'],
  abs:    ['Cable Crunch','Hanging Leg Raise','Ab Wheel']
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

   The base is an upper/lower week at maintenance. A focus REPLACES the base
   slots of its own muscles and adds the rest: `first` goes to the top of the
   day, `last` to the bottom.

   Neck is the one exception to "priority first", and it is a judgement, not an
   RP rule: neck work is placed last, so the neck is never tired under a bar or
   during a heavy row. RP publishes no neck guidance at all; the dose here —
   two sets, four exposures a week, eight sets in week 1 — sits just under the
   nine a week of Conley et al. 1997 and starts low because the neck is
   usually untrained and gets very sore.                                      */
const P_BASE=[
  ['Верх A',['press',3,6,10],['row',3,6,10],['lateral',3,12,20],['bicep',3,10,15],['tricep',2,10,15]],
  ['Низ A',['squat',3,6,10],['hinge',2,6,10],['calf',2,10,15]],
  ['Верх B',['incline',3,8,12],['pull',3,8,12],['lateral',3,15,25],['bicep',3,10,15],['tricep',2,12,20]],
  ['Низ B',['squat',3,10,15],['legcurl',2,10,15],['calf',2,12,20]]
];
const FOCUS={
  necktraps:{n:'Шия і трапеції',mus:['traps','neck'],days:[
    {first:[['shrug',3,8,12]],last:[['neckx',2,12,20]]},
    {last:[['shrug',3,12,20],['neckf',2,12,20]]},
    {first:[['shrug',3,10,15]],last:[['neckx',2,12,20]]},
    {last:[['neckf',2,12,20]]}]},
  chest:{n:'Груди',mus:['chest'],days:[
    {first:[['press',3,6,10],['fly',2,12,20]]},
    {last:[['press',2,10,15]]},
    {first:[['incline',3,8,12],['fly',2,12,20]]},
    {last:[['fly',2,15,25]]}]},
  back:{n:'Спина',mus:['back'],days:[
    {first:[['row',3,6,10],['pull',3,8,12]]},
    {last:[['lats',2,12,20]]},
    {first:[['pull',3,8,12],['row',3,10,15]]},
    {last:[['row',2,10,15]]}]},
  delts:{n:'Дельти',mus:['sdelt','rdelt'],days:[
    {first:[['lateral',4,12,20],['rear',3,15,25]]},
    {last:[['lateral',3,15,25]]},
    {first:[['lateral',4,15,25],['rear',3,15,25]]},
    {last:[['lateral',3,12,20],['rear',2,15,25]]}]},
  arms:{n:'Руки',mus:['biceps','triceps'],days:[
    {first:[['bicep',4,10,15],['tricep',3,10,15]]},
    {last:[['bicep',3,12,20],['tricep',3,12,20]]},
    {first:[['bicep',4,10,15],['tricep',3,12,20]]},
    {last:[['bicep',3,12,20],['tricep',2,10,15]]}]},
  legs:{n:'Ноги',mus:['quads','hams'],days:[
    {last:[['legext',3,12,20]]},
    {first:[['squat',3,6,10],['hinge',3,6,10],['legext',2,12,20],['legcurl',2,10,15]]},
    {last:[['legcurl',2,12,20]]},
    {first:[['squat',3,10,15],['legcurl',3,10,15],['legext',2,15,25]]}]},
  glutes:{n:'Сідничні',mus:['glutes'],days:[
    {last:[['thrust',3,8,12]]},
    {first:[['thrust',3,8,12]]},
    {},
    {first:[['thrust',3,10,15]]}]}
};
const roleMuscle=r=>{const e=exByName((ROLE[r]||[])[0]);return e?e.pri[0]:null};
function specDays(focus){
  const F=FOCUS[focus]||FOCUS.necktraps;
  return P_BASE.map((d,i)=>{
    const add=F.days[i]||{};
    const keep=d.slice(1).filter(s=>F.mus.indexOf(roleMuscle(s[0]))<0);
    return[d[0]].concat(add.first||[],keep,add.last||[]);
  });
}

const PROGRAMS=[
  {id:'fb3',n:'Все тіло · 3 дні',per:3,freq:3,time:'70–80',
   who:'Три дні на тиждень, кожна група на кожному тренуванні.',
   why:'Кожна група тричі на тиждень. За рівного обʼєму дві сесії на групу дали більше росту, ніж одна (Schoenfeld та ін., 2016); третя тут потрібна, щоб тижневий обʼєм уліз у три дні.'},
  {id:'ul4',n:'Верх / низ · 4 дні',per:4,freq:2,time:'60–70',
   who:'Чотири дні: два на верх, два на низ.',
   why:'Кожна група двічі на тиждень — частота, нижче якої ріст у метааналізі був меншим (Schoenfeld та ін., 2016).'},
  {id:'ppl6',n:'Штовхай / тягни / ноги · 6 днів',per:6,freq:2,time:'45–55',
   who:'Шість коротших тренувань.',
   why:'Ті самі дві сесії на групу, що й у верх/низ, але розкладені на шість днів — тренування коротші, обʼєм той самий.'},
  {id:'uls',n:'Верх / низ зі спеціалізацією · 4 дні',per:4,freq:2,time:'55–70',spec:1,
   who:'Одна обрана зона росте, решта тримається.',
   why:'Спеціалізація за RP: обрана зона тренується 3–4 рази на тиждень і першою в сесії; решта стоїть на підтримувальному обʼємі, щоб відновлення йшло туди, де воно потрібне.'},
  {id:'bro5',n:'Спліт по групах · 5 днів',per:5,freq:1,time:'45–60',weak:1,
   who:'Один день — одна зона. Звичний спліт із залу.',
   why:'Кожна група — раз на тиждень. Це слабший варіант: за рівного обʼєму дві сесії на тиждень дали більше росту, ніж одна (Schoenfeld та ін., 2016). Пізніші аналізи бачать меншу різницю (Pelland та ін., 2024). Бери його, якщо так зручніше жити, а не тому, що так краще росте.'}
];
const progById=id=>PROGRAMS.find(p=>p.id===id)||null;

/* Days of a program, with real movements chosen — as written, or laid out
   again over `per` days a week (rebuild.js). */
function programDays(id,focus,per){
  const raw=id==='fb3'?P_FB3:id==='ul4'?P_UL4:id==='ppl6'?P_PPL6:id==='bro5'?P_BRO5:specDays(focus);
  const used={};
  const days=raw.map(d=>({name:d[0],slots:d.slice(1).map(s=>{
    const ex=pickEx(s[0],used);
    return ex?{exId:ex.id,sets:s[1],repLow:s[2],repHigh:s[3]}:null;
  }).filter(Boolean)}));
  return per&&per!==days.length?rebuildDays(days,per).days:days;
}
/* The same with the account of what the rebuild did. */
function programPlan(id,focus,per){
  const p=progById(id); if(!p)return null;
  const f=p.spec?(FOCUS[focus]?focus:'necktraps'):null;
  return rebuildDays(programDays(id,f),per||p.per);
}
/* A program as a working plan: same object the builder makes, so the engine
   takes it from here. The length comes from the ramp forecast, not a guess. */
function programMeso(id,focus,per){
  const p=progById(id); if(!p)return null;
  const f=p.spec?(FOCUS[focus]?focus:'necktraps'):null;
  const days=programDays(id,f,per);
  return newMeso({name:p.n.split(' · ')[0]+(f?' · '+FOCUS[f].n:''),days,weeks:rampForecast(days).weeks,
    startRIR:3,endRIR:0,kind:'library',tpl:id,focus:f});
}
/* Sessions a week in which each muscle is trained directly. */
function programFrequency(days){
  const out={};
  days.forEach(d=>{const seen={};d.slots.forEach(s=>{const ex=exById(s.exId);if(ex)ex.pri.forEach(k=>seen[k]=1)});
    Object.keys(seen).forEach(k=>out[k]=(out[k]||0)+1)});
  return out;
}
