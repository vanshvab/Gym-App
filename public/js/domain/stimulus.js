/* OVERHUMAN — stimulus
   Stimulating reps: how much of the logged work was close enough to failure
   to count. Replaces tonnage as the headline measure of a session.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ---------- stimulating reps (Chris Beardsley) ----------
   Tonnage cannot tell 100 kg x 10 with four reps left from 100 kg x 10 to
   failure. Beardsley's model can: a rep stimulates growth when the muscle is
   fully recruited AND shortening slowly, and with any load that only happens
   in the last few reps before failure. His working figure is five. With a
   load of about a five-rep-max or heavier, every rep already qualifies.

   Both cases reduce to one line. If a set could have gone R = reps + RIR reps
   to failure, its stimulating reps are reps R-4 to R; the lifter did reps
   1 to `reps`; the overlap is

       stimulating = min(reps, max(0, 5 - RIR))

     100 x 10, RIR 4  ->  1          3 x 3, RIR 0 (a 3RM)  ->  3
     100 x 10, RIR 0  ->  5          4 reps, RIR 3 (a 7RM) ->  2
     any set, RIR 5+  ->  0

   What this number is NOT, so nobody reads more into it than is there:
   - The five is an estimate. Beardsley puts it "probably greater than five,
     less than eight, more likely closer to five" for trained lifters, and the
     hard version of the model is disputed. Failure beat stopping short only
     trivially in Refalo et al. 2023 (Sports Med 53:649, effect size 0.19);
     Robinson et al. 2024 (Sports Med) found growth rising steadily as sets
     end closer to failure, with no step at five; Stronger by Science, "The
     evidence is lacking for effective reps", lays out the case against.
   - RIR is the lifter's own estimate, good to a rep or two.
   So the result is a whole number, never a decimal, and it is an index for
   comparing your own weeks — not a physiological measurement.

   A set logged without RIR and without the failure flag has no known distance
   from failure. It is NOT assumed to have hit the target: it is counted as
   unrated and reported beside the total, so a low number can be told apart
   from a missing one.                                                        */
const STIM_REPS=5;  // @source S08

/* RIR of a logged set, or null when it was never recorded. */
function setRIR(s){
  if(!s)return null;
  if(s.fail)return 0;
  return (typeof s.rir==='number'&&s.rir>=0)?s.rir:null;
}
/* `odd` is a set whose numbers the app could not believe and nobody has
   confirmed yet — a 99999 kg row out of an imported file. It happened, so it
   stays in the diary and on the screen; but until somebody says the numbers
   are real, they are kept out of everything that is counted or compared:
   tonnage, stimulating reps, weekly volume against the landmarks, measured
   performance and the sets it moves. Believing them is the expensive
   mistake — one bad row would become a personal best and then quietly
   rewrite next week's plan. */
/* Reps for a lift; seconds or kilometres for a hold or cardio. */
const isWork=s=>!!(s&&s.done&&!s.warm&&(s.reps>0||s.sec>0||s.km>0)&&!s.odd);
const workSets=en=>((en&&en.sets)||[]).filter(isWork);
/* The sets a COUNT of sets reads: a movement that is volume (exCountsVolume —
   lifts and holds). A timed block of warming up or cardio is a part of the
   session, not a set: Ivan's "Warm Up", one block in 125 of 145 sessions, made
   "Sets" read 188 for 30 days that held 178 working sets, and "RIR not
   logged" counted it every time (audit T6). Volume per muscle already left it
   out. */
const entryCounted=en=>{
  const ex=en&&typeof exById==='function'?exById(en.exId):null;
  return !(ex&&typeof exCountsVolume==='function'&&!exCountsVolume(ex));
};
const countedSets=en=>entryCounted(en)?workSets(en):[];
/* Estimated one-rep max: Epley, w × (1 + reps/30), with the reps left in
   reserve counted as reps the lifter could still have done — 100 kg × 5 at
   RIR 1 is 100 × (1 + 6/30) = 120 kg. A set that was a true single (one rep,
   nothing left) IS the one-rep max: its load, not Epley's w × 31/30 — 125 kg
   × 1 at RIR 0 is 125, not 129.2 (Ivan, 14 Dec; Epley's chart is for sets of
   several reps). The one rule for every 1RM the app and its Claude connector
   show (worker/mcp.js imports this file). */
const EPLEY_REPS=30;   // @source S15
const e1rm=(w,reps,rir)=>{
  if(!(w>0))return 0;
  const r=(+reps||0)+(rir||0);
  return r<=1?w:w*(1+r/EPLEY_REPS);
};

function stimOfSet(s){
  if(!isWork(s))return 0;
  const r=setRIR(s); if(r==null)return null;
  return Math.max(0,Math.min(s.reps,STIM_REPS-Math.round(r)));
}
/* ---------- mini-sets ----------
   A mini-set is a short finisher taken right after a working set: myo-reps
   (a pause of about 15 s, then a few more reps with the same weight) or a
   drop set (the weight down, no pause). It is kept ON the set it finishes,
   `s.mini = [{w, reps}]`, never as a row of its own: a 4-rep mini-set after
   15 s is not a 4-rep max, so it must not pair with last time's set 4, set a
   record or move the next weight — and as a part of its set it cannot.

   Stimulating reps. A mini-set starts with the muscle already fully
   recruited, so every rep of it counts, up to STIM_REPS: min(reps, 5 − RIR)
   with the parent's RIR, min(reps, 5) when none was logged — a mini-set is
   near failure by definition, so here "no RIR" is not "unrated".
     90 × 10 at RIR 0, then 4, 4, 3  ->  5 + 4 + 4 + 3 = 16
   Weekly volume. The set counts 1 and each mini-set half a set, at most one
   more per set: 90 × 10 with three mini-sets counts 2, not 4. Nobody has
   agreed how a cluster counts against set landmarks; this is our convention,
   in the spirit of IND_SET (S20), and the (i) says so.                       */
const MINI_SET=0.5, MINI_CAP=1;   // @source S153
const miniDone=s=>(s&&Array.isArray(s.mini)?s.mini:[]).filter(m=>m&&+m.reps>0);
function miniVol(s){return isWork(s)?Math.min(MINI_CAP,miniDone(s).length*MINI_SET):0}
/* ---------- how much of a set counts ----------
   Ivan, 22 Dec: a home plan of push-ups read as better for growth than a gym
   plan, because every set counted 1 however easy it was for the person. Growth
   falls as sets stop further from failure (Robinson 2024), and RP writes its
   landmarks for sets of 0-4 reps in reserve. So a set counts by how hard it was for this person:

     1            under EFF_EASY reps in reserve as logged, or not known;
     EFF_LOGGED   logged as "5 — easy, five or more left", the end of the scale;
     1 … EFF_MIN  bodyweight with nothing added and no reserve logged, once the
                  person's own best says the set was easy: worked out below.

   Never nothing: easy sets still do a little, and a muscle with thirteen easy
   sets must not read "no sets".

   NOT KNOWN COUNTS IN FULL, and that is most sets without a reserve. The
   weight on a bar was chosen for the reps, and working the reserve out from the
   person's best is no good there: checked against sets with a logged reserve,
   it calls most hard sets easy — the third set is tired, another gym's stack is
   heavier. Bodyweight is the one load nobody chose, so only there is it worked
   out, and only when it is easy past that error (EFF_SLACK).

     best 38 push-ups, a set of 15: 23 left, 14 past the error  ->  0.1
     best 30, a set of 12:          18 left, 9 past it          ->  0.5
     best 20, a set of 12:           8 left, inside it          ->  1     */
const EFF_EASY=5, EFF_LOGGED=0.5, EFF_FULL=4, EFF_STEP=0.1, EFF_MIN=0.1;   // @source S230
const EFF_SLACK=9, EFF_DAYS=84;   // @source S231
/* The loaded lift that says how many reps of a bodyweight movement a person has
   when they have not shown it there: the same movement pattern, both arms or
   legs. `bw` is the share of the lifter the reference lifts beside the bar (a
   squat), where its log holds the bar alone. No entry, no guess. */
const EFF_LIFT={bench:[{id:'s_bench_press'}],close:[{id:'s_close_grip_bench_press'}],row:[{id:'s_barbell_row'}],
  pull:[{id:'s_weighted_pull_up'},{id:'s_weighted_chin_up'},{id:'s_pull_up'},{id:'s_chin_up'}],
  dip:[{id:'s_weighted_dip'},{id:'s_dip'}],squat:[{id:'s_back_squat',bw:0.88}]};   // @source S231
const EFF_REF={s_push_up:EFF_LIFT.bench,s_wide_push_up:EFF_LIFT.bench,s_deficit_push_up:EFF_LIFT.bench,s_ring_push_up:EFF_LIFT.bench,
  s_incline_push_up:EFF_LIFT.bench,s_decline_push_up:EFF_LIFT.bench,s_knee_push_up:EFF_LIFT.bench,s_hand_release_push_up:EFF_LIFT.bench,
  s_staggered_hands_push_up:EFF_LIFT.bench,s_diamond_push_up:EFF_LIFT.close,
  s_inverted_row:EFF_LIFT.row,s_feet_elevated_inverted_row:EFF_LIFT.row,
  s_pull_up:EFF_LIFT.pull,s_chin_up:EFF_LIFT.pull,s_wide_grip_pull_up:EFF_LIFT.pull,s_neutral_grip_pull_up:EFF_LIFT.pull,
  s_dip:EFF_LIFT.dip,s_bench_dip:EFF_LIFT.dip,s_bodyweight_squat:EFF_LIFT.squat,s_heels_elevated_squat:EFF_LIFT.squat};
/* A movement whose load is the lifter: the only kind the reserve is worked out for. */
const effBw=exId=>!!exId&&exBwf(exId)>0&&!exAsst(exId);
/* Every work set of a movement with reps, read once per state. */
function effRows(exId){
  return stMemo('effRows',[exId],function(){
    const out=[];
    ST.sessions.forEach(s=>(s.entries||[]).forEach(en=>{
      if(!en||en.exId!==exId)return;
      workSets(en).forEach(x=>{if(x.reps>0)out.push({date:s.date,w:+x.w||0,L:loadOf(x,exId,s.date),reps:+x.reps,r:setRIR(x)})});
    }));
    return out;
  });
}
const effIn=(exId,date)=>{const from=addDays(date,-EFF_DAYS);return effRows(exId).filter(x=>x.date>=from&&x.date<=date)};
/* The most reps of a bodyweight movement the person has, on `date`: from what
   they did of it in the last EFF_DAYS days, and, unless one of those sets has a
   reserve logged (then they said it themselves), from the reference lift.
   null when nothing says. Kilograms are turned into reps only for the movements
   of EFF_REF, where the lifter is most of the load: 10 kg on a crunch, a quarter
   of the body, would read as dozens of reps. */
function effMaxReps(exId,date){
  return stMemo('effMax',[exId,date],function(){
    const body=bwPart(exId,date), at=L=>body>0?EPLEY_REPS*(L/body-1):null;
    let own=null, said=null;
    effIn(exId,date).forEach(x=>{
      const known=x.r!=null&&x.r<EFF_EASY, n=x.w>0?(EFF_REF[exId]?at(e1rm(x.L,x.reps,x.r)):null):x.reps+(x.r||0);
      if(n==null)return;
      if(own==null||n>own)own=n;
      if(known&&(said==null||n>said))said=n;
    });
    if(said!=null)return said;
    (EFF_REF[exId]||[]).forEach(ref=>{
      if(ref.id===exId)return;
      effIn(ref.id,date).forEach(x=>{
        if(x.reps+(x.r||0)>EST_MAX_REPS)return;
        const n=at(e1rm(x.L+(ref.bw?ref.bw*bwOn(date):0),x.reps,x.r));
        if(n!=null&&n>0&&(own==null||n>own))own=n;
      });
    });
    return own;
  });
}
/* 1 … EFF_MIN for `reps` of a bodyweight movement with nothing added, or null when nothing says. */
function effWorked(exId,reps,date){
  if(!effBw(exId)||!(reps>0))return null;
  const max=effMaxReps(exId,date); if(max==null)return null;
  const left=max-reps-EFF_SLACK;
  return Math.round(clamp(1-(left-EFF_FULL)*EFF_STEP,EFF_MIN,1)*10)/10;
}
/* How much one logged set of exId on `date` counts, 0 when it is no work set.
   A set finished with mini-sets went to failure to earn them: 1. */
function setWorth(s,exId,date){
  if(!isWork(s))return 0;
  const r=setRIR(s);
  if(miniDone(s).length||(r!=null&&r<EFF_EASY))return 1;
  const e=+s.w>0?null:effWorked(exId,s.reps,date);
  return r==null?(e==null?1:e):Math.min(EFF_LOGGED,e==null?1:e);
}
/* How much one planned set counts, by the same rule: the top of its reps
   against what the person can do today. A movement they add weight to counts 1,
   as every loaded one does — the plan picks the load for the reps. */
function planWorth(exId,repHigh,startW){
  if(!effBw(exId)||startW>0||!(repHigh>0))return 1;
  const day=today();
  if(effIn(exId,day).some(x=>x.w>0))return 1;
  const e=effWorked(exId,repHigh,day);
  return e==null?1:e;
}
const slotWorth=sl=>planWorth(sl.exId,sl.repHigh,sl.startW);
/* Sums of tenths and halves, without the float's tail (0.1 + 0.2). */
const volR=n=>Math.round(n*100)/100;
/* What one logged set adds to a count of sets: how much it counts, and its mini-sets. */
const setVolume=(s,exId,date)=>isWork(s)?setWorth(s,exId,date)+miniVol(s):0;
function miniStim(s){
  if(!isWork(s))return 0;
  const r=setRIR(s), top=STIM_REPS-(r==null?0:Math.round(r));
  return miniDone(s).reduce((a,m)=>a+Math.max(0,Math.min(+m.reps,top)),0);
}
/* An imported drop set. Hevy writes a drop set as a row of its own, marked
   "dropset", so the file reads 100 × 8, 80 × 6 as two working sets — one set
   counted twice in volume and in stimulating reps. Here such a row is the
   mini-set of the set before it, counted by the rules above (half a set, its
   reps as a mini-set's). Only when it really is a drop: it follows a working
   set of the same movement at the same or a lower weight (a chain of drops
   each at or under the row before it). Some of Ivan's 57 "dropset" rows are
   heavier than the set before them; those stay ordinary sets, as they always
   counted. Only imported sessions: a drop the logger records is already a
   mini-set (s.mini). The stored sets are never changed — this is a reading.
     100 × 8, drop 80 × 6, drop 60 × 6  ->  one set with two mini-sets: 1.5 sets */
function dropFold(sets,sess){
  if(!(sess&&sess.imp))return sets||[];
  const out=[];let lastW=null;
  (sets||[]).forEach(s=>{
    const p=out[out.length-1], w=+s.w||0;
    if(s.drop&&p&&lastW!=null&&w<=lastW&&+s.reps>0){
      out[out.length-1]=Object.assign({},p,{mini:miniDone(p).concat([{w,reps:+s.reps}])});
    }else out.push(s);
    lastW=w;
  });
  return out;
}
/* { stim, rated, unrated } over any list of sets. A set's mini-sets add
   their stimulating reps to it; they are not sets of their own here. */
function stimOf(sets){
  let stim=0,rated=0,unrated=0;
  (sets||[]).forEach(s=>{
    if(!isWork(s))return;
    const v=stimOfSet(s);
    if(v==null)unrated++; else{stim+=v;rated++}
    stim+=miniStim(s);
  });
  return{stim,rated,unrated};
}
function sessionStim(sess){
  const out={stim:0,rated:0,unrated:0};
  ((sess&&sess.entries)||[]).forEach(en=>{const s=stimOf(dropFold(countedSets(en),sess));out.stim+=s.stim;out.rated+=s.rated;out.unrated+=s.unrated});
  return out;
}
function stimIn(from,to){
  const out={stim:0,rated:0,unrated:0};
  ST.sessions.filter(s=>s.date>=from&&s.date<to).forEach(s=>{const x=sessionStim(s);out.stim+=x.stim;out.rated+=x.rated;out.unrated+=x.unrated});
  return out;
}

/* The Worker (worker/mcp.js) reads a set by these same rules. */
if(typeof module!=='undefined'&&module.exports)module.exports={setRIR,isWork,e1rm};
