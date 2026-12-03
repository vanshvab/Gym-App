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
   prov  NOT an RP landmark. RP publishes no neck guide. The only anchor is
         Conley et al. 1997 (Eur J Appl Physiol, "Specificity of resistance
         training responses in neck muscle size and strength"): head extension
         three days a week for 12 weeks grew neck muscle about 13 % while
         squats, deadlifts and rows without it grew none. So neck has no MEV
         claim and its mav/mrv are planning ceilings, not measurements.         */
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
  calves: {n:'Литки',          mv:4, mev:6,  mav:16, mrv:24},
  abs:    {n:'Прес',           mv:0, mev:4,  mav:12, mrv:20, opt:1}
};
const mn=k=>MUS[k]?MUS[k].n:k;

/* Landmarks for one muscle, with the lifter's own MRV where a block has found
   one. RP is explicit that the table is a starting estimate and the real MRV
   is whatever volume the lifter stops recovering from; meso.js records that. */
function lm(k){
  const L=MUS[k]; if(!L)return null;
  const own=ST.profile&&ST.profile.lm&&ST.profile.lm[k];
  /* A ceiling found on a cut is not carried into a gaining block, or back. */
  if(!own||!(own.mrv>0)||(own.goal&&own.goal!==ST.profile.goal))return L;
  return Object.assign({},L,{mrv:own.mrv,mav:Math.min(L.mav,own.mrv),own:1});
}
