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

const LRN={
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
/* The posterior over 0..60 as an array of probabilities, index = sets. */
function lrnPosterior(T,obs){
  const sd=lrnSpread(T), p=[];
  let tot=0;
  for(let x=0;x<=LRN.grid;x++){
    let v=Math.exp(-(x-T.mrv)*(x-T.mrv)/(2*sd*sd));
    (obs||[]).forEach(o=>{const w=o.w>0?o.w:0;if(w)v*=Math.pow(lrnLike(o,x),w)});
    p.push(v);tot+=v;
  }
  return p.map(v=>v/tot);
}
/* The smallest x whose cumulative probability reaches q. */
function lrnQuantile(p,q){
  let c=0;
  for(let x=0;x<p.length;x++){c+=p[x];if(c>=q-1e-12)return x}
  return p.length-1;
}

/* Everything the screen needs about one muscle's MRV.
   T        the table row (MUS[k])
   obs      [{kind:'break'|'held', v, w, block}]
   inForce  the MRV the engine uses now (the table, or an accepted value)
   cut      true when the lifter is on a cut
   Returns the estimate and, when one is due, `propose` with its direction. */
function lrnMRV(T,obs,inForce,cut){
  obs=(obs||[]).filter(o=>o&&(o.kind==='break'||o.kind==='held')&&o.v>0&&o.w>0);
  const B=lrnBounds(T), p=lrnPosterior(T,obs);
  const med=lrnQuantile(p,0.5), lo=lrnQuantile(p,0.1), hi=lrnQuantile(p,0.9);
  const breaks=obs.filter(o=>o.kind==='break'), held=obs.filter(o=>o.kind==='held');
  const blocks=Object.keys(obs.reduce((a,o)=>{a[o.block]=1;return a},{})).length;
  const breakW=breaks.reduce((a,o)=>a+o.w,0);
  const out={table:T.mrv,inForce,med,lo,hi,bounds:B,n:obs.length,blocks,
    breaks:breaks.length,held:held.length,propose:null,dir:0,why:'silent'};
  if(!obs.length)return out;
  if(med<inForce){
    if(breakW<1-1e-9){out.why='thin';return out}
    const v=Math.max(med,inForce-LRN.mrvStep,B.lo);
    if(v<inForce){out.propose=v;out.dir=-1;out.why='down'}
    else out.why='floor';
    return out;
  }
  if(med>inForce){
    if(cut){out.why='cut';return out}
    if(blocks<LRN.raiseBlocks||held.length<LRN.raiseHeld){out.why='thin';return out}
    const v=Math.min(med,inForce+LRN.mrvStep,B.hi);
    if(v>inForce){out.propose=v;out.dir=1;out.why='up'}
    else out.why='ceiling';
    return out;
  }
  out.why='agrees';
  return out;
}
