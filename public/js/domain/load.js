/* OVERHUMAN — how heavy a set actually was
   Layer rule: files under domain/ and core/ never touch the DOM.

   The log stores what the lifter typed. On a weighted pull-up that is the
   belt; on an assisted pull-up it is the stack that takes weight OFF. Neither
   is the load. This file turns a logged set into the load it put on the body,
   and back again, so that the progression engine compares like with like.

   catalog.js holds the fractions and the reasoning behind them (BWF, ASSIST).
   Two rules only:
     weighted   load = bwf × bodyweight + logged
     assisted   load = bwf × bodyweight − logged

   WHERE THIS IS USED, AND WHERE IT IS NOT. It is used everywhere strength is
   compared: the top set, e1RM, the week-on-week margin that decides whether a
   muscle gets another set, the next load to suggest, and the odd-data check.
   It is NOT used for tonnage, nor for the heaviest-weight and best-set
   records, because those answer a different question — what the lifter put on
   the bar — and a pull-up record of 97.5 kg would only confuse.

   BODYWEIGHT CHANGES COUNT. [GUIDE] asked for this outright: if the lifter is
   on a cut, pull-ups genuinely get easier, and this will show up as progress
   rather than being hidden. The reverse is also true and also honest.

   WITH NO WEIGH-IN there is no bodyweight to apply, so the logged number
   stands and the engine behaves exactly as it did before this file existed.
   A missing weigh-in degrades the answer; it never breaks it.               */

/* The weigh-in nearest a date. Nearest, not last-before: an import often
   brings body weight in after the training it belongs to, and the lifter's
   weight on a Tuesday is better described by Wednesday's scale than by one
   from three months earlier. */
function bwOn(date){
  const l=(ST.profile&&ST.profile.bw)||[];
  if(!l.length)return 0;
  if(!date)return l[0].kg;                       // the list is newest first
  /* Each weigh-in's time read once per state (stMemo), not once per set: a
     whole history asks this for every one of its 4 000 sets (perf, 11 Dec). */
  return bwNearest(l,date,stMemo('bwTimes',[],function(){return bwTimes(l)}));
}
/* The weigh-in nearest a day, from a list newest first (the first of two
   equally near wins); `ts` is bwTimes(list), passed in so a caller can keep
   it. Pure: worker/mcp.js uses it on the synced state. */
const bwTimes=l=>l.map(function(x){return new Date(x.date+'T00:00:00').getTime()});
function bwNearest(l,date,ts){
  if(!l||!l.length)return 0;
  if(!date)return l[0].kg||0;
  const t=new Date(date+'T00:00:00').getTime();
  ts=ts||bwTimes(l);
  let best=l[0],bd=Infinity;
  for(let i=0;i<l.length;i++){
    const d=Math.abs(ts[i]-t);
    if(d<bd){bd=d;best=l[i]}
  }
  return best.kg||0;
}

const exBwf =id=>{const e=exById(id);return(e&&e.bwf)||0};
const exAsst=id=>{const e=exById(id);return(e&&e.asst)?1:0};
/* Which side a movement is done on (exSide, domain/training.js, says what the words mean): its `side`, or its name. */
const SIDE_ARM_RE=/single[ _-]?arm|one[ _-]?arm|одн(ією|ою) рук/i;   // cyr-ok a lifter's own name, in their language
const SIDE_LEG_RE=/single[ _-]?leg|one[ _-]?leg|одн(ією|ою) ног/i;   // cyr-ok a lifter's own name, in their language
const SIDE_ANY_RE=/unilateral/i;
function sideOf(e,title){
  if(e.side==='arm'||e.side==='leg'||e.side==='stance')return e.side;
  const n=e.id+' '+(e.name||'')+' '+(title||'');
  if(SIDE_ARM_RE.test(n))return'arm';
  if(SIDE_LEG_RE.test(n))return'leg';
  return SIDE_ANY_RE.test(n)?'side':'';
}
/* How many dumbbells (kettlebells) of the logged weight a movement lifts: 2 for a pair, 1 for everything else. `mode`
   is the lifter's own answer in the logger (settings.wmode): "both together" says there are two, whatever the
   catalogue thinks. `K` is catalog.js, passed in because the Worker imports it. Pure. */
function bellsOf(e,side,mode,K){
  if(!e||!K.BELL_EQ[e.eq]||side==='arm'||side==='side')return 1;
  if(mode==='both')return 2;
  if(side==='leg'||K.ONE_BELL[e.id])return 1;
  return e.custom&&K.ONE_BELL_RE.test((e.name||'')+' '+(e.uk||'')+' '+(e.en||''))?1:2;
}
function exBells(exId){
  const e=exById(exId); if(!e||!BELL_EQ[e.eq])return 1;
  return stMemo('bells',[exId],()=>bellsOf(e,exSide(exId),(ST.settings.wmode||{})[exId],{BELL_EQ,ONE_BELL,ONE_BELL_RE}));
}
/* Tonnage of one set: the weight logged times the reps, and both dumbbells of a pair. On an assisted
   movement the weight logged is the machine's help, which nobody lifted: with
   it counted, 20 kg × 8 and 15 kg × 8 of help added 280 kg to the session and
   more help read as more volume (audit TRK-4). The help counts as nothing, as
   the weight of a bodyweight movement does; the sets, reps and the muscles'
   weekly sets still count it in full. */
const setTon=(exId,x)=>exAsst(exId)?0:(+x.w||0)*(+x.reps||0)*exBells(exId);

/* The part of the load that is the lifter, in kg. Zero for a bar movement,
   and zero when no weigh-in exists. */
function bwPart(exId,date){
  const f=exBwf(exId);
  return f?f*bwOn(date):0;
}

/* An assisted set cannot be allowed to reach zero load: the engine divides by
   load. Assistance at or above the lifter's own weight is a logging mistake
   anyway — the machine would be lifting them off the floor — so it is floored
   at a tenth rather than silently producing an infinity. */
const ASST_FLOOR=0.1;     // @source S165

/* The load one logged set put on the body. */
function loadOf(set,exId,date){
  const f=exBwf(exId);
  return loadFrom((set&&set.w)||0,f,exAsst(exId),f?bwOn(date):0);
}
/* The rule itself, pure: logged weight w, the movement's bodyweight share
   bwf (catalog.js BWF), whether the weight is assistance, and the lifter's
   weight that day. Shared with worker/mcp.js. */
function loadFrom(w,bwf,asst,bodyKg){
  const p=bwf>0?bwf*(bodyKg||0):0;
  if(!p)return w;
  return asst?Math.max(p*ASST_FLOOR,p-w):p+w;
}

/* The same, for a caller that may not know the movement or the day. Without
   a context the logged weight stands. */
function loadIn(set,ctx){
  return(ctx&&ctx.exId)?loadOf(set,ctx.exId,ctx.date):((set&&set.w)||0);
}

/* The inverse: the number to log to put `L` on the body. Negative means the
   movement is already heavier than asked with no weight at all, so it clamps
   at zero — on an unweighted pull-up there is nothing lighter to suggest. */
function extFor(L,exId,date){
  const p=bwPart(exId,date);
  if(!p)return Math.max(0,L);
  return Math.max(0,exAsst(exId)?p-L:L-p);
}

/* Does this movement carry a bodyweight part at all, with a weigh-in to go on?
   The suggestion engine asks, because a movement whose load it cannot lower
   below bodyweight needs a different rule. */
const hasBwPart=(exId,date)=>bwPart(exId,date)>0;

/* The Worker (worker/mcp.js) works out a set's load by these same rules. */
if(typeof module!=='undefined'&&module.exports)module.exports={bwNearest,loadFrom,sideOf,bellsOf};
