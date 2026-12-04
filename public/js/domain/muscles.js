/* OVERHUMAN — muscle landmarks
   Weekly set landmarks per muscle: MV, MEV, MAV, MRV.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ---------- RP volume landmarks (DIRECT sets per muscle per week) ----------
   Source: Renaissance Periodization's per-muscle hypertrophy guides
   (rpstrength.com/blogs/articles/<muscle>-hypertrophy-training-tips and the
   same guides in the RP Hypertrophy app help centre), read December 2026.
   RP publishes ranges for "serious, intermediate lifters"; one number per
   landmark is taken from each range by a fixed rule, so nothing here is tuned:

     mv   upper end of RP's maintenance range
     mev  upper end of RP's MEV range — at or above it an average intermediate grows
     mav  upper end of RP's MAV range, which is where RP's MRV range begins
     mrv  upper end of RP's MRV range — the ceiling the engine will not plan past

   RP's rows, MV | MEV | MAV | MRV:
     chest    2-4 | 4-6  | 6-16  | 16-24      triceps  0-4 | 4-6  | 6-16  | 16-20
     traps    0-4 | 0-4  | 4-12  | 12-20      forearm  0-4 | 0-8  | 8-24  | 24-30
     sdelt    2-6 | 6-8  | 8-24  | 24-30      quads    2-4 | 4-6  | 6-14  | 14-18
     rdelt    0-4 | 0-4  | 4-12  | 12-20      calves   2-4 | 4-6  | 6-16  | 16-24
     fdelt    0-2 | 0-2  | 4-8   | 8-12       abs      0-4 | 0-4  | 4-12  | 12-20
     biceps   6-8 | 8-10 | 14-20 | 20-26
   Three guides give MRV by weekly frequency instead of one row:
     back     MV 6, MEV 10, MRV about 20 at two sessions a week, 25 at three
     hams     MV 3, MEV 4,  MRV about 12 at two sessions, 16 at three
     glutes   MEV zero direct sets, MRV about 12 at two sessions, 18 at three
   For those mav is the two-session figure and mrv the three-session one.

   These count DIRECT sets only. RP: a set counts toward a muscle when that
   muscle is the prime mover or is isolated. Indirect work is tracked beside it
   (training.js) and never compared against these numbers.

   opt   RP's MEV range starts at zero: the muscle can grow on indirect work
         alone, so being under MEV in direct sets is not a fault to report.
   prov  NOT an RP landmark. RP publishes no guide for this muscle, so its
         mav/mrv are planning ceilings — the most the engine will schedule —
         and not a measured tolerance. A prov muscle never carries an MEV
         claim, so the coach never reports being under it as a fault.

   The neck's anchor is Conley et al. 1997 (Eur J Appl Physiol, "Specificity
   of resistance training responses in neck muscle size and strength"): head
   extension three days a week for 12 weeks grew neck muscle about 13 % while
   squats, deadlifts and rows without it grew none.

   The six muscles below the neck are provisional for a different reason: RP
   folds each into a larger group, but folding them here would put a set on
   the wrong ledger. Counting a hip adduction toward the glutes inflates glute
   volume and hides the adductors entirely, and that is exactly the mistake
   the import screen forced on anyone whose gym has the machine.

     adduct    Adductor magnus is a hip extensor and takes heavy indirect work
               from squats, lunges and every hinge, so direct sets are a small
               top-up. Ceilings set low on that basis.
     abduct    Gluteus medius and minimus. RP counts these under glutes, which
               is anatomically right and practically useless: abduction work
               and hip thrusts do not interchange. Tracked apart, with low
               ceilings, because the big glute work is counted as glutes.
     obliques  RP folds rotation and lateral flexion into abs. Same reasoning:
               a woodchop is not a crunch. Ceilings follow the abs row, scaled
               down, since the obliques also work on every carry and squat.
     erectors  RP's own position is that the erectors are mostly fatigued by
               compound work rather than trained by direct sets. Low ceilings
               say so: if the number looks small, that is the point.
     cuff      Rotator cuff. Trained for shoulder health, not size. The
               ceiling exists to stop the engine planning it like a muscle
               group; there is no size claim here at all.
     tibialis  No RP guide and little literature. Included because the calf
               raise trains the other side of the shin and nothing else here
               covers it.                                                      */
const MUS={
  chest:  {n:'Груди',          mv:4, mev:6,  mav:16, mrv:24},
  back:   {n:'Спина',          mv:6, mev:10, mav:20, mrv:25},
  traps:  {n:'Трапеції',       mv:0, mev:4,  mav:12, mrv:20, opt:1},
  neck:   {n:'Шия',            mv:0, mev:0,  mav:9,  mrv:16, opt:1, prov:1},
  sdelt:  {n:'Середні дельти', mv:6, mev:8,  mav:24, mrv:30},
  rdelt:  {n:'Задні дельти',   mv:0, mev:4,  mav:12, mrv:20, opt:1},
  fdelt:  {n:'Передні дельти', mv:0, mev:2,  mav:8,  mrv:12, opt:1},
  biceps: {n:'Біцепс',         mv:6, mev:10, mav:20, mrv:26},
  triceps:{n:'Трицепс',        mv:4, mev:6,  mav:16, mrv:20},
  forearm:{n:'Передпліччя',    mv:0, mev:8,  mav:24, mrv:30, opt:1},
  quads:  {n:'Квадрицепс',     mv:4, mev:6,  mav:14, mrv:18},
  hams:   {n:'Біцепс стегна',  mv:3, mev:4,  mav:12, mrv:16},
  glutes: {n:'Сідничні',       mv:0, mev:0,  mav:12, mrv:18, opt:1},
  abduct: {n:'Відвідні',       mv:0, mev:0,  mav:8,  mrv:12, opt:1, prov:1},
  adduct: {n:'Привідні',       mv:0, mev:0,  mav:8,  mrv:12, opt:1, prov:1},
  calves: {n:'Литки',          mv:4, mev:6,  mav:16, mrv:24},
  tibialis:{n:'Гомілка спереду',mv:0,mev:0,  mav:8,  mrv:12, opt:1, prov:1},
  abs:    {n:'Прес',           mv:0, mev:4,  mav:12, mrv:20, opt:1},
  obliques:{n:'Косі',          mv:0, mev:0,  mav:8,  mrv:12, opt:1, prov:1},
  erectors:{n:'Розгиначі спини',mv:0,mev:0,  mav:6,  mrv:10, opt:1, prov:1},
  cuff:   {n:'Ротатори плеча', mv:0, mev:0,  mav:6,  mrv:10, opt:1, prov:1}
};
const mn=k=>MUS[k]?MUS[k].n:k;

/* ---------- groups, for finding a movement ----------
   Twenty-one muscles is the right granularity for counting sets against a
   landmark and the wrong one for a row of chips on a phone: a lifter looking
   for shoulder work does not want to decide between three deltoid heads
   first. These are for the exercise list only — nothing in the planning
   engine reads them, and no landmark is ever summed across a group, because
   RP publishes landmarks per muscle and a group has none.
   Every muscle belongs to exactly one group, which a test enforces: a muscle
   added to MUS and forgotten here would quietly stop being findable. */
const MUS_GROUPS=[
  {k:'chest',    n:'Груди',   mus:['chest']},
  {k:'back',     n:'Спина',   mus:['back','traps','erectors']},
  {k:'shoulders',n:'Плечі',   mus:['fdelt','sdelt','rdelt','cuff']},
  {k:'arms',     n:'Руки',    mus:['biceps','triceps','forearm']},
  {k:'legs',     n:'Ноги',    mus:['quads','hams','glutes','calves','abduct','adduct','tibialis']},
  {k:'core',     n:'Кор',     mus:['abs','obliques']},
  {k:'neck',     n:'Шия',     mus:['neck']}
];
const musGroup=k=>{
  for(let i=0;i<MUS_GROUPS.length;i++)if(MUS_GROUPS[i].mus.indexOf(k)>=0)return MUS_GROUPS[i];
  return null;
};
const musGroupBy=k=>{
  for(let i=0;i<MUS_GROUPS.length;i++)if(MUS_GROUPS[i].k===k)return MUS_GROUPS[i];
  return null;
};

/* Landmarks for one muscle, with the lifter's own MRV where a block has found
   one. RP is explicit that the table is a starting estimate and the real MRV
   is whatever volume the lifter stops recovering from; meso.js records that. */
function lm(k){
  const L=MUS[k]; if(!L)return null;
  /* Numbers the lifter typed in win over the table and over a found ceiling. */
  const set=ST.profile&&ST.profile.lmSet&&ST.profile.lmSet[k];
  if(set&&set.mrv>0)return Object.assign({},L,{mev:set.mev,mav:set.mav,mrv:set.mrv,own:1,set:1});
  const own=ST.profile&&ST.profile.lm&&ST.profile.lm[k];
  /* A ceiling found on a cut is not carried into a gaining block, or back. */
  if(!own||!(own.mrv>0)||(own.goal&&own.goal!==ST.profile.goal))return L;
  return Object.assign({},L,{mrv:own.mrv,mav:Math.min(L.mav,own.mrv),own:1});
}

/* The lifter's own MEV / MAV / MRV for one muscle. They have to rise in that
   order; the table's own numbers are not stored, so "back to the table" is
   simply no entry. Returns false when the three do not make a range. */
function lmSave(k,v){
  if(!MUS[k])return false;
  const a=Math.round(+v.mev),b=Math.round(+v.mav),c=Math.round(+v.mrv);
  if(!(a>=0&&b>a&&c>b&&c<=60))return false;
  ST.profile.lmSet=ST.profile.lmSet||{};
  const T=MUS[k];
  if(a===T.mev&&b===T.mav&&c===T.mrv)delete ST.profile.lmSet[k];
  else ST.profile.lmSet[k]={mev:a,mav:b,mrv:c,date:today()};
  save();return true;
}
function lmReset(k){if(ST.profile.lmSet)delete ST.profile.lmSet[k];save()}
