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
     mrv  MIDDLE of RP's MRV range — the ceiling the engine will not plan past

   Why the middle for MRV alone (December 2026, the owner's decision). The
   upper end of the MRV range is where it stops being true for most lifters,
   so planning everyone to it took an average lifter to the edge of what the
   guide calls typical — chest to 24 sets when RP's range is 16–24. The
   middle is the guide's best single guess for someone it knows nothing
   about; the lifter's own blocks move it from there (domain/learn.js) and
   numbers typed by hand win over both (lmSet). MEV and MAV stay at the upper
   end: the program library and its specialisation focus are built on them
   (a chest focus runs 14 sets, inside MAV 16), and taking their middles as
   well would have pushed about fifty planned weeks outside their own rules.
   Every MRV range below has a whole-number middle.

   RP's rows, MV | MEV | MAV | MRV:
     chest    2-4 | 4-6  | 6-16  | 16-24      triceps  0-4 | 4-6  | 6-16  | 16-20
     traps    0-4 | 0-4  | 4-12  | 12-20      forearm  0-4 | 0-8  | 8-24  | 24-30
     sdelt    2-6 | 6-8  | 8-24  | 24-30      quads    2-4 | 4-6  | 6-14  | 14-18
     rdelt    0-4 | 0-4  | 4-12  | 12-20      calves   2-4 | 4-6  | 6-16  | 16-24
     fdelt    0-2 | 0-2  | 4-8   | 8-12       abs      0-4 | 0-4  | 4-12  | 12-20
     biceps   6-8 | 8-10 | 14-20 | 20-26
     glutes   2-6 | 6-8  | 8-24  | 24-30      (RP's current glute guide)
     hams     0-2 | 2-4  | 2-8   | 8-14       (rpstrength.com hamstring guide, read 15 Dec 2026)
   The hamstrings used to come from the help centre's page, which gives MRV by
   weekly frequency (12 at two sessions, 16 at three) and could not be opened
   to check; the planner then went to 16 sets, past the guide's MRV top of 14
   (audit TL7). They follow the guide and the rule like every other row now.
   The back guide on rpstrength.com has no table, so back stays on the help
   centre's figures: MV 6, MEV 10, MRV about 20 at two sessions a week, 25 at
   three; mav is the two-session figure and mrv the three-session one. That
   row is unverified (sources.md, S21).

   MV follows the same rule as the rest, the upper end of RP's maintenance
   range (audit TL7: rear delts, traps and abs read 0 where the rule gives 4,
   forearms 0 for 4, front delts 0 for 2). It is the floor the time trim keeps
   every muscle's DIRECT sets at (rebuild.js, audit TL8), so a 0 there let a
   rear delt go from 9 sets a week to 2.

   Glutes (Ivan, 14 Dec: "Ок по нових нормах для сідничних", then "Беремо всі
   мої рекомендації по об'єму? — Так"). The row is RP's current guide (mv 6,
   mev 8, mav 24, mrv 27 by the rule above). The same guide says glutes grow
   from quad and hamstring work alone, and RP's MEV for them is zero direct
   sets when squats, leg presses or deadlifts are in the week, six to eight
   otherwise. So `mev` stays 0 — the week WITH that work — and `mevAlone` is
   the MEV of a week without it (8, the top of 6-8). mevFor() (training.js)
   picks between them; nothing else reads mevAlone.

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
// @source S21 — RP volume landmarks, read 14 Dec 2026 (hamstrings and every MV 15 Dec) (docs/science/sources.md)
const MUS={
  chest:  {n:'Груди',          mv:4, mev:6,  mav:16, mrv:20},
  back:   {n:'Спина',          mv:6, mev:10, mav:20, mrv:25},
  traps:  {n:'Трапеції',       mv:4, mev:4,  mav:12, mrv:16, opt:1},
  neck:   {n:'Шия',            mv:0, mev:0,  mav:9,  mrv:16, opt:1, prov:1},
  /* The front of the neck — flexion (neck curl, head lift, chin tuck) — apart from
     `neck`, its back and sides, so a swap never offers the opposite movement and
     the two are not summed against one ceiling (catalogue audit, 14 Dec). No
     landmark of its own has a source: it is counted exactly like `neck`. Its
     name is read from data/strings/mus.js in the reader's language. */
  neckflex:{get n(){const e=typeof STR!=='undefined'&&STR['mus.name.neckflex'];
              return e?((typeof LANGUAGE==='function'?LANGUAGE():'en')==='uk'?e.uk:e.en):'neckflex'},
            mv:0, mev:0,  mav:9,  mrv:16, opt:1, prov:1},
  sdelt:  {n:'Середні дельти', mv:6, mev:8,  mav:24, mrv:27},
  rdelt:  {n:'Задні дельти',   mv:4, mev:4,  mav:12, mrv:16, opt:1},
  fdelt:  {n:'Передні дельти', mv:2, mev:2,  mav:8,  mrv:10, opt:1},
  biceps: {n:'Біцепс',         mv:8, mev:10, mav:20, mrv:23},
  triceps:{n:'Трицепс',        mv:4, mev:6,  mav:16, mrv:18},
  forearm:{n:'Передпліччя',    mv:4, mev:8,  mav:24, mrv:27, opt:1},
  quads:  {n:'Квадрицепс',     mv:4, mev:6,  mav:14, mrv:16},
  hams:   {n:'Біцепс стегна',  mv:2, mev:4,  mav:8,  mrv:11},
  glutes: {n:'Сідничні',       mv:6, mev:0,  mav:24, mrv:27, opt:1, mevAlone:8},
  abduct: {n:'Відвідні',       mv:0, mev:0,  mav:8,  mrv:12, opt:1, prov:1},
  adduct: {n:'Привідні',       mv:0, mev:0,  mav:8,  mrv:12, opt:1, prov:1},
  calves: {n:'Литки',          mv:4, mev:6,  mav:16, mrv:20},
  tibialis:{n:'Гомілка спереду',mv:0,mev:0,  mav:8,  mrv:12, opt:1, prov:1},
  abs:    {n:'Прес',           mv:4, mev:4,  mav:12, mrv:16, opt:1},
  obliques:{n:'Косі',          mv:0, mev:0,  mav:8,  mrv:12, opt:1, prov:1},
  erectors:{n:'Розгиначі спини',mv:0,mev:0,  mav:6,  mrv:10, opt:1, prov:1},
  cuff:   {n:'Ротатори плеча', mv:0, mev:0,  mav:6,  mrv:10, opt:1, prov:1}
};
const mn=k=>MUS[k]?MUS[k].n:k;
/* The muscle's name in the reader's language (data/strings/mus.js), for text
   that is not drawn through tr(). Falls back to the Ukrainian name, which tr()
   still translates, if the strings are not loaded. */
const mnIn=(k,lang)=>{const key='mus.name.'+k;
  if(typeof STR==='undefined'||!STR[key])return mn(k);
  const e=STR[key];return(lang||LANGUAGE())==='uk'?e.uk:e.en};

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
  {k:'neck',     n:'Шия',     mus:['neck','neckflex']}
];
/* Where a program reads a muscle as one zone: the front and the back of the neck
   are one place to train (programs.js, rebuild.js, draft.js), so splitting them
   for the swap and the volume count changed no program — a day with either half
   is a visit to the neck, and its sets are the neck's, as before 14 Dec. */
const MUS_ZONE={neckflex:'neck'};
const musZone=k=>MUS_ZONE[k]||k;
const musGroup=k=>{
  for(let i=0;i<MUS_GROUPS.length;i++)if(MUS_GROUPS[i].mus.indexOf(k)>=0)return MUS_GROUPS[i];
  return null;
};
const musGroupBy=k=>{
  for(let i=0;i<MUS_GROUPS.length;i++)if(MUS_GROUPS[i].k===k)return MUS_GROUPS[i];
  return null;
};

/* Landmarks for one muscle. Three sources, in this order:
     1. numbers the lifter typed in (lmSet) — they win over everything;
     2. an MRV the app learned from this lifter's blocks and the lifter
        accepted (domain/learn-obs.js) — kept per goal group, because a
        ceiling found in a deficit does not govern a gaining block, or back;
     3. RP's table, which RP itself calls a starting estimate.
   A ceiling found inside a running block caps that block by itself
   (capFor in meso.js); it reaches later blocks only as a proposal the
   lifter accepts — one break is a reason to ask, not a fact to impose. */
function lmLearned(k){
  const L=ST.learn; if(!L||!L.dec)return null;
  const d=L.dec['mrv:'+k+':'+(ST.profile.goal==='cut'?'cut':'gain')];
  if(!(d&&d.choice==='accept'&&d.v>0))return null;
  /* Held to the same bounds the proposal was made inside (learn.js,
     lrnBounds: table MAV to table MRV × 1.25, never past 60) — a backup
     edited by hand or an old device cannot hand the engine a ceiling the
     model would never have proposed. learn.test.js checks the two agree. */
  const T=MUS[k];
  return Math.max(T.mav,Math.min(Math.round(T.mrv*1.25),60,Math.round(d.v)));
}
/* What applies when the lifter has typed nothing: the learned MRV if one was
   accepted, else the table. lmSave and the wheel sheet's reset use it too,
   so "back to default" always means the numbers that will actually apply. */
function lmDefault(k){
  const L=MUS[k]; if(!L)return null;
  const v=lmLearned(k);
  if(!(v>0))return L;
  return Object.assign({},L,{mrv:v,mav:Math.min(L.mav,v-1),own:1,learned:1});
}
function lm(k){
  const L=MUS[k]; if(!L)return null;
  const set=ST.profile&&ST.profile.lmSet&&ST.profile.lmSet[k];
  if(set&&!set.off&&set.mrv>0)return Object.assign({},L,{mev:set.mev,mav:set.mav,mrv:set.mrv,own:1,set:1});
  return lmDefault(k);
}

/* The lifter's own MEV / MAV / MRV for one muscle. They have to rise in that
   order. Going back to the table is written as {off:true}, never as a
   deleted entry: a deletion cannot travel to another device, where the old
   numbers would read straight back in (CLAUDE.md, "every choice is kept").
   Each answer carries `at`, so syncMerge takes the newer one whole instead
   of joining one device's MEV to another's MRV. Returns false when the
   three do not make a range. */
function lmSave(k,v){
  if(!MUS[k])return false;
  const a=Math.round(+v.mev),b=Math.round(+v.mav),c=Math.round(+v.mrv);
  if(!(a>=0&&b>a&&c>b&&c<=60))return false;
  ST.profile.lmSet=ST.profile.lmSet||{};
  /* Numbers equal to what would apply anyway are not "mine": going back to
     the default. Compared with lmDefault, not the table — with a learned MRV
     accepted, picking the table's numbers is a real choice of its own. */
  const T=lmDefault(k);
  if(a===T.mev&&b===T.mav&&c===T.mrv)ST.profile.lmSet[k]={off:true,at:Date.now()};
  else ST.profile.lmSet[k]={mev:a,mav:b,mrv:c,date:today(),at:Date.now()};
  save();return true;
}
/* Hand landmarks written before they carried `at` (December 2026). They were
   the lifter's own decisions, made at a time nobody recorded, so they are
   stamped as the oldest possible: any decision made since — on this device
   or another — wins over them, and between two old copies nothing changes.
   Run once where state ARRIVES (boot, after a sync), never during a read. */
function normalizeLandmarks(){
  const set=ST.profile&&ST.profile.lmSet; if(!set||typeof set!=='object')return false;
  let n=0;
  Object.keys(set).forEach(k=>{const r=set[k];if(r&&typeof r==='object'&&typeof r.at!=='number'){r.at=0;n++}});
  return n>0;
}
function lmReset(k){
  if(!MUS[k])return false;
  ST.profile.lmSet=ST.profile.lmSet||{};
  ST.profile.lmSet[k]={off:true,at:Date.now()};
  save();return true;
}
