/* OVERHUMAN — self-learning, the model
   How a number the app learns about one lifter moves away from the science
   default. Pure: plain objects in, plain objects out. It reads no store, no
   clock and no DOM; domain/learn-obs.js gathers the evidence from the store
   and hands it here, the way nutrition.js hands measurements to diet.js.
   Layer rule: files under domain/ and core/ never touch the DOM.

   The first parameter is a muscle's MRV — the weekly direct sets past which
   this lifter stops recovering. RP's table (domain/muscles.js) is the
   starting estimate, and RP itself says it is only that.

   THE METHOD. A Bayesian update on a grid of whole sets, 0 to 60:
     prior        a discrete normal centred on RP's table MRV, with a spread
                  of half the table's MAV-to-MRV gap and never under 2 sets
                  (chest: 24 ± 4). The grid reaches far past the bounds on
                  purpose, so the prior alone has its median exactly on the
                  table value — a grid cut at the bounds would lean it.
     a break      two missed sessions in a row at V direct sets (meso.js, the
                  local MRV rule): evidence that MRV < V, i.e. at most V − 1.
     a hold       a week at V sets with no session scored as a drop: evidence
                  that MRV ≥ V.
   Each piece of evidence is an interval with a soft edge half a set wide
   (a logistic), raised to its weight: 1, or 0.5 when the lifter slept
   badly that night — RP's own advice then is to repeat the volume before
   believing it. The posterior is the product, normalised; the estimate is
   its median, and its 10th and 90th percentiles are what the screen shows
   as "80 % sure between".
   Why half a set and not one: with a one-set edge, a biceps that broke at
   22 sets came out with an estimate of 22 — "you failed at 22, your limit
   is 22" — because a prior far above pushed through the soft edge. At half
   a set the estimate after a break at V stays at or under V − 1, the same
   number meso.js records, and the edge is still soft enough for a weight
   of 0.5 to mean something (a hard edge raised to any power is still 0).

   WHAT IT MAY DO WITH THE ESTIMATE. Never set it. It proposes, and only:
     down  when there is at least one full break's worth of evidence
           (weights summing to 1). Lowering a ceiling on failure is the safe
           direction, and the in-block rule already caps that block.
     up    after at least two separate blocks, two of them showing the
           volume held, and never on a cut — a deficit lowers MRV, and a
           ceiling raised on a gaining block's evidence would not hold there.
   A proposal moves at most LRN.mrvStep sets from the value in force, and
   stays inside [table MAV, table MRV × 1.25], never past 60. RP's own MRV
   range starts at the MAV row, so a learned MRV below it would say
   recovery is being lost outside the gym, which is not a number to plan
   around — the same reasoning meso.js uses for its floor.                   */

const LRN={        // @source S140
  grid:60,          // the grid runs 0..60 direct sets a week
  edge:0.5,         // softness of an interval's edge, in sets (see below)
  mrvStep:2,        // the most one accepted proposal moves MRV, in sets
  mrvTop:1.25,      // the highest a learned MRV may go, × the table MRV
  rirShare:0.7,     // share of a block's work sets for the muscle that must carry a logged RIR
  raiseBlocks:2,    // separate blocks before a raise may be proposed
  raiseHeld:2,      // and how many holds among them
  badSleep:360,     // minutes asleep under which a night is short (recovery.js: RCV_SHORT)
  half:0.5          // weight of a break after a short night or a low HRV
};

/* The range a learned MRV may take for one muscle, from its table row. */
function lrnBounds(T){
  return{lo:T.mav,hi:Math.min(LRN.grid,Math.round(T.mrv*LRN.mrvTop))};
}
const lrnSpread=T=>Math.max(2,(T.mrv-T.mav)/2);
const lrnSig=z=>1/(1+Math.exp(-z));
/* How likely one piece of evidence is if the true MRV were x. */
function lrnLike(o,x){
  return o.kind==='break'?lrnSig((o.v-0.5-x)/LRN.edge):lrnSig((x-(o.v-0.5))/LRN.edge);
}
/* The posterior over 0..max as an array of probabilities, index = value.
   The same method serves every learned parameter: a discrete normal prior
   (mu, sd), and each piece of evidence a soft-edged interval raised to its
   weight. */
function lrnGrid(mu,sd,max,obs,min){
  min=min||0;
  const p=[];
  let tot=0;
  for(let x=min;x<=max;x++){
    let v=Math.exp(-(x-mu)*(x-mu)/(2*sd*sd));
    (obs||[]).forEach(o=>{const w=o&&o.w>0?o.w:0;if(w)v*=Math.pow(lrnLike(o,x),w)});
    p.push(v);tot+=v;
  }
  const out=p.map(v=>v/tot);
  out.lo=min;                          // the value index 0 stands for
  return out;
}
/* MRV's posterior: grid 0..60 around the table value. */
const lrnPosterior=(T,obs)=>lrnGrid(T.mrv,lrnSpread(T),LRN.grid,obs);
/* The smallest x whose cumulative probability reaches q. */
function lrnQuantile(p,q){
  let c=0;const lo=p.lo||0;
  for(let x=0;x<p.length;x++){c+=p[x];if(c>=q-1e-12)return lo+x}
  return lo+p.length-1;
}
const lrnValid=obs=>(obs||[]).filter(o=>o&&(o.kind==='break'||o.kind==='held')&&o.v>0&&o.w>0);
/* From a posterior to an answer, by the one rule every parameter shares:
   down on a full break's worth of evidence, up only after `raiseBlocks`
   separate blocks with `raiseHeld` holds among them and never on a cut, at
   most `step` from the value in force, never outside [lo, hi].
   o: {table, inForce, lo, hi, step, cut, raiseBlocks, raiseHeld}           */
function lrnAnswer(p,obs,o){
  const med=lrnQuantile(p,0.5), lo=lrnQuantile(p,0.1), hi=lrnQuantile(p,0.9);
  const breaks=obs.filter(x=>x.kind==='break'), held=obs.filter(x=>x.kind==='held');
  const blocks=Object.keys(obs.reduce((a,x)=>{a[x.block]=1;return a},{})).length;
  const breakW=breaks.reduce((a,x)=>a+x.w,0), inForce=o.inForce;
  const out={table:o.table,inForce,med,lo,hi,bounds:{lo:o.lo,hi:o.hi},n:obs.length,blocks,
    breaks:breaks.length,held:held.length,propose:null,dir:0,why:'silent'};
  if(!obs.length)return out;
  if(med<inForce){
    if(breakW<1-1e-9){out.why='thin';return out}
    const v=Math.max(med,inForce-o.step,o.lo);
    if(v<inForce){out.propose=v;out.dir=-1;out.why='down'}
    else out.why='floor';
    return out;
  }
  if(med>inForce){
    if(o.cut){out.why='cut';return out}
    if(blocks<o.raiseBlocks||held.length<o.raiseHeld){out.why='thin';return out}
    const v=Math.min(med,inForce+o.step,o.hi);
    if(v>inForce){out.propose=v;out.dir=1;out.why='up'}
    else out.why='ceiling';
    return out;
  }
  out.why='agrees';
  return out;
}

/* Everything the screen needs about one muscle's MRV.
   T        the table row (MUS[k])
   obs      [{kind:'break'|'held', v, w, block}]
   inForce  the MRV the engine uses now (the table, or an accepted value)
   cut      true when the lifter is on a cut
   Returns the estimate and, when one is due, `propose` with its direction. */
function lrnMRV(T,obs,inForce,cut){
  obs=lrnValid(obs);
  const B=lrnBounds(T);
  return lrnAnswer(lrnPosterior(T,obs),obs,{table:T.mrv,inForce,lo:B.lo,hi:B.hi,step:LRN.mrvStep,cut,
    raiseBlocks:LRN.raiseBlocks,raiseHeld:LRN.raiseHeld});
}

/* ---------- block length ----------
   How many accumulation weeks this lifter runs before systemic fatigue ends
   the block. RP runs 4 to 6 (meso.js, MESO_MIN / MESO_MAX) and says the
   block ends when most muscles have reached their local MRV — which is the
   engine's own endNow signal (mesoSignals: half or more of the trained
   muscles, and at least two). So the evidence per finished block is:
     cut short by that signal after a weeks   held a, and a break at a + 1:
                                             a weeks were recoverable, a + 1
                                             was not
     run to its planned W weeks without it   held W
   Prior: centred on 5 weeks with a spread of 1, the middle of RP's window.
   A proposal moves one week at a time and never leaves 4–6.               */
Object.assign(LRN,{weeksMu:5,weeksSd:1,weeksMax:12,weeksStep:1});
function lrnWeeks(obs,inForce,cut){
  obs=lrnValid(obs);
  return lrnAnswer(lrnGrid(LRN.weeksMu,LRN.weeksSd,LRN.weeksMax,obs),obs,
    {table:LRN.weeksMu,inForce,lo:MESO_MIN,hi:MESO_MAX,step:LRN.weeksStep,cut,
     raiseBlocks:LRN.raiseBlocks,raiseHeld:LRN.raiseHeld});
}

/* ---------- the starting volume of a block ----------
   RP starts a block near MEV and reads the first week to see whether that
   was right: recovered easily and sets were added — the start had room;
   still sore, or the reps dropped, or sets came off — the start was too
   much. learn-obs.js turns each block's week 1 into evidence:
     sets were added after week 1 at V   held V + 1 (it could start higher)
     week 2 went as planned at V         held V
     week 2 dropped, or still sore, at V a break at V (start lower)
   Prior: RP's table MEV, spread 2 sets — RP's MEV ranges are about two sets
   wide for most muscles (chest 4–6, biceps 8–10, quads 4–6). The grid runs
   below zero so a muscle whose MEV is 0 is not leaned on by the edge; a
   proposal stays in [table MEV, table MAV] and moves at most 2 sets.       */
Object.assign(LRN,{startSd:2,startStep:2,startMin:-30});
function lrnStart(T,obs,inForce,cut){
  obs=lrnValid(obs);
  const r=lrnAnswer(lrnGrid(T.mev,LRN.startSd,LRN.grid,obs,LRN.startMin),obs,
    {table:T.mev,inForce,lo:T.mev,hi:T.mav,step:LRN.startStep,cut,raiseBlocks:LRN.raiseBlocks,raiseHeld:LRN.raiseHeld});
  r.lo=Math.max(0,r.lo);r.med=Math.max(0,r.med);r.hi=Math.max(0,r.hi);
  return r;
}

/* ---------- how long a muscle takes to recover ----------
   Advice only: nothing here changes a plan. RP's default is each muscle
   about twice a week; the question this answers is whether THIS lifter's
   muscle comes back worse when it is trained again soon.

   A comparison: a session that trains the muscle, against the last time the
   same movement was done (within 21 days), grouped by how long it had been
   since ANY session trained that muscle — the fatigue that could still be in
   it. A comparison is a drop when the top set's estimated 1RM (Epley, with
   the logged reserve, load.js for bodyweight) came in more than 2.5 % under
   the earlier one: one rep at about ten, w·(1 + 10/30) against
   w·(1 + 9/30), is 2.5 %. A session with several movements for the muscle
   is a drop when at least half of them dropped.

   Two groups: under 60 hours and over 72 hours (RP's 48–72 h of recovery
   for most muscles; the gap between is left out rather than forced into
   either side). Each gets its share of drops and a 95 % Wilson interval.
   Something is said only when both groups hold LRN.recMin comparisons and
   the intervals do not overlap — the same "more than noise" standard
   recovery.js holds itself to.                                             */
Object.assign(LRN,{recShort:60,recLong:72,recMin:8,recDrop:0.025,recBase:21,recZ:1.96});
/* Wilson score interval for d drops in n comparisons. */
function lrnWilson(d,n){
  if(!(n>0))return{p:null,lo:0,hi:1};
  const z=LRN.recZ, p=d/n, z2=z*z, den=1+z2/n;
  const mid=(p+z2/(2*n))/den, half=z*Math.sqrt(p*(1-p)/n+z2/(4*n*n))/den;
  return{p,lo:Math.max(0,mid-half),hi:Math.min(1,mid+half)};
}
/* pairs: [{gapH, drop}] → the two groups and a verdict, or 'silent'. */
function lrnRecovery(pairs){
  const S=pairs.filter(x=>x.gapH<LRN.recShort), L=pairs.filter(x=>x.gapH>LRN.recLong);
  const grp=g=>{const n=g.length,d=g.filter(x=>x.drop).length;return Object.assign({n,d},lrnWilson(d,n))};
  const short=grp(S), long=grp(L);
  let why='silent';
  if(short.n>=LRN.recMin&&long.n>=LRN.recMin){
    if(short.lo>long.hi)why='needsLong';
    else if(long.lo>short.hi)why='odd';         // worse after MORE rest: not a recovery finding, said as nothing
    else why='same';
  }else if(short.n||long.n)why='thin';
  return{short,long,why};
}
