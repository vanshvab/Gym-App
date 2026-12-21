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
/* What one logged set adds to a count of sets: 1 and its mini-sets. */
const setVolume=s=>isWork(s)?1+miniVol(s):0;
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
