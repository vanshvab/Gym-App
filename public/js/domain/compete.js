/* OVERHUMAN — friend competitions: who leads, by how much, and where you stand

   Ivan, 15 Dec (the fairness rules, kept): competitions must be winnable by
   women and weaker people — the board measures each person against their OWN
   plan and their OWN past, never raw kilos; raw kilos only in the 1-on-1
   Compare. Ivan, 20 Dec: Compare A (plain words, two number columns, no bars),
   Board B with «План тижня» and «Ріст сили» (percent only), every place
   numbered in the full list («Номер місця кожному») — ties share a place and
   a person with nothing this week has no place at all, never "last".

   The measures:
     week   working sets done this calendar week ÷ the week's goal. The goal is
            the person's plan (planned working sets of the week) when they let
            friends see it (consent `plan`, Ivan 20 Dec «Лише за згодою.»),
            otherwise their usual week: the mean working sets of the
            CP_USUAL_WEEKS weeks before it, when at least CP_USUAL_MIN of them
            had training. Both are "the share of your own week", so one board
            ranks them together; each row says which it is.
     grow   for each base lift trained in both windows, best estimated 1RM
            (Epley, e1rm()) in the last CP_GROW_DAYS days ÷ the best in the
            CP_GROW_DAYS before, minus 1; the person's growth is the mean.
            Relative, so 40 kg → 44 kg counts the same as 200 → 220.

   A workout here has the shape friends receive (worker/compete.js):
     {d:'YYYY-MM-DD', x:[[exId, [[w, reps, pr], …], asst]]} — working sets only.

   No DOM (ARCHITECTURE.md). The words are keys in data/strings/compete.js. */

/* Bench, squat, deadlift, overhead press, barbell row: the five lifts Ivan's
   Compare lists first (mockup r3, 20 Dec). */
const CP_BASE=['s_bench_press','s_back_squat','s_deadlift','s_overhead_press','s_barbell_row'];   // the list: docs/science/sources.md S132
const CP_GROW_DAYS=28;                   // @source S132
const CP_USUAL_WEEKS=4;                  // @source S132
const CP_USUAL_MIN=2;                    // @source S132
const CP_PLATE=2.5;                      // @source S132
const CP_FULL=100;                       // @source S132

/* A date `n` days from an ISO day, without the DOM-free layer's clock. */
function cpDay(s,n){const d=new Date(s+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
function cpMonday(s){const d=new Date(s+'T00:00:00Z');return cpDay(s,-((d.getUTCDay()+6)%7))}

/* ---------- Compare: the heaviest set of each lift ---------- */
/* {exId: kg} — the heaviest working set with at least one rep. An assisted
   movement's weight is help, so it is left out; a body-weight one counts the
   added kilos and only when there were some. */
function cpBest(W){
  const out={};
  (W||[]).forEach(function(w){(w.x||[]).forEach(function(e){
    if(e[2])return;
    (e[1]||[]).forEach(function(r){if(r[1]>0&&r[0]>0&&!(out[e[0]]>=r[0]))out[e[0]]=r[0]});
  })});
  return out;
}
/* One lift, two people: who leads and by how many percent of the lighter. */
function cpLead(a,b){
  if(a==null||b==null)return{lead:null,pct:0,none:a==null?0:1};
  if(a===b)return{lead:-1,pct:0};
  return{lead:a>b?0:1,pct:Math.round((Math.max(a,b)/Math.min(a,b)-1)*100)};
}
/* mine, theirs: {exId: kg}. Base lifts always, in their order ("—" where
   missing); then every other lift both have; `rest` is every lift only one of
   the two has. `ahead`/`behind` count base lifts where both have a number. */
function cpVs(mine,theirs){
  mine=mine||{};theirs=theirs||{};
  const row=function(id){const a=mine[id]!=null?mine[id]:null,b=theirs[id]!=null?theirs[id]:null;return Object.assign({id:id,a:a,b:b},cpLead(a,b))};
  const base=CP_BASE.map(row);
  const more=Object.keys(mine).filter(function(id){return CP_BASE.indexOf(id)<0&&theirs[id]!=null}).map(row);
  const rest=Object.keys(Object.assign({},mine,theirs)).filter(function(id){return CP_BASE.indexOf(id)<0&&(mine[id]==null)!==(theirs[id]==null)}).map(row);
  const both=base.filter(function(r){return r.a!=null&&r.b!=null});
  return{base:base,more:more,rest:rest,both:both.length,ahead:both.filter(function(r){return r.lead===0}).length,behind:both.filter(function(r){return r.lead===1}).length};
}

/* ---------- the week ---------- */
/* Working sets and workouts between two days, both included. */
function cpSets(W,a,b){
  let s=0,n=0;
  (W||[]).forEach(function(w){if(w.d<a||w.d>b)return;n++;(w.x||[]).forEach(function(e){s+=(e[1]||[]).length})});
  return{sets:s,sessions:n};
}
/* The usual week before the week starting `ws`: mean sets and workouts of the
   weeks that had training among the CP_USUAL_WEEKS before it, or null when
   fewer than CP_USUAL_MIN of them did. A week with no training at all (before
   the person started, a holiday, an illness) is not a usual week: counting it
   as zero made 51 sets after two empty weeks read as «300 %» of 17. */
function cpUsual(W,ws){
  let s=0,n=0,on=0;
  for(let i=1;i<=CP_USUAL_WEEKS;i++){const a=cpDay(ws,-7*i),x=cpSets(W,a,cpDay(a,6));if(!x.sessions)continue;s+=x.sets;n+=x.sessions;on++}
  if(on<CP_USUAL_MIN)return null;
  return{sets:Math.round(s/on),sessions:Math.max(1,Math.round(n/on))};
}
/* One person's week: done, the goal and where it came from, the percent.
   plan: {weekStart: {s, n}} as the server holds it (consent `plan`). */
function cpWeek(W,plan,ws){
  const done=cpSets(W,ws,cpDay(ws,6)), p=plan&&plan[ws];
  let goal=null,kind=null;
  if(p&&p.s>0){goal={sets:p.s,sessions:Math.max(1,p.n|0)};kind='plan'}
  else{goal=cpUsual(W,ws);kind=goal&&goal.sets>0?'usual':null;if(!kind)goal=null}
  return{done:done.sets,sessions:done.sessions,goal:goal,kind:kind,pct:goal?Math.round(done.sets/goal.sets*100):null};
}
/* Weeks in a row, ending with the week before `ws`, that reached the goal.
   Counts only as far back as the data reaches (`from`). */
function cpStreak(W,plan,ws,from){
  let n=0;
  for(let a=cpDay(ws,-7);a>=from;a=cpDay(a,-7)){const k=cpWeek(W,plan,a);if(k.pct!=null&&k.pct>=CP_FULL)n++;else break}
  return n;
}
/* Lifts with a record in the week (the pr mark each set carries, the logger's rule). */
function cpRecords(W,a,b){
  const out=[];
  (W||[]).forEach(function(w){if(w.d<a||w.d>b)return;(w.x||[]).forEach(function(e){
    const top=(e[1]||[]).filter(function(r){return r[2]}).sort(function(x,y){return y[0]-x[0]})[0];
    if(top&&!out.some(function(o){return o.id===e[0]}))out.push({id:e[0],w:top[0]});
  })});
  return out;
}

/* ---------- strength growth ---------- */
function cpTopE1(W,id,a,b){
  let best=null;
  (W||[]).forEach(function(w){if(w.d<a||w.d>b)return;(w.x||[]).forEach(function(e){
    if(e[0]!==id||e[2])return;
    (e[1]||[]).forEach(function(r){const v=r[0]>0&&r[1]>0?e1rm(r[0],r[1],0):0;if(v>0&&(!best||v>best.e))best={e:v,w:r[0],r:r[1]}});
  })});
  return best;
}
/* {pct, lifts:[{id, before, now, w, r}]} or null when no base lift was trained in both windows. */
function cpGrowth(W,day){
  const a2=cpDay(day,-(CP_GROW_DAYS-1)), b1=cpDay(a2,-1), a1=cpDay(a2,-CP_GROW_DAYS);
  const lifts=[];
  CP_BASE.forEach(function(id){
    const was=cpTopE1(W,id,a1,b1), now=cpTopE1(W,id,a2,day);
    if(was&&now)lifts.push({id:id,before:was.e,now:now.e,w:now.w,r:now.r,g:now.e/was.e-1});
  });
  if(!lifts.length)return null;
  const g=lifts.reduce(function(s,l){return s+l.g},0)/lifts.length;
  return{pct:Math.round(g*100),lifts:lifts};
}
/* What it takes to grow `pts` more percentage points: on the first base lift,
   the kilos at the same reps (Epley), rounded up to a plate step. */
function cpGrowNeed(gr,pts){
  if(!gr||!(pts>0))return null;
  const l=gr.lifts[0], k=gr.lifts.length;
  const target=l.before*(1+l.g+pts*k/100), dE=target-l.now, per=l.r<=1?1:1+l.r/EPLEY_REPS;
  return{id:l.id,kg:Math.max(CP_PLATE,Math.ceil(dE/per/CP_PLATE)*CP_PLATE)};
}

/* ---------- places ---------- */
/* people: [{…, v:number|null}] → the same, sorted, each with `place`: 1 + how
   many have more (ties share it); no number → no place, after everyone. */
function cpRank(people){
  const has=people.filter(function(p){return p.v!=null}).sort(function(a,b){return b.v-a.v});
  const none=people.filter(function(p){return p.v==null});
  has.forEach(function(p){p.place=1+has.filter(function(q){return q.v>p.v}).length});
  none.forEach(function(p){p.place=null});
  return has.concat(none);
}
/* The next place up for the row `me`: the nearest value above it and the place
   that value holds. Null for first place or no number. */
function cpNext(ranked,me){
  if(!me||me.v==null)return null;
  const up=ranked.filter(function(p){return p.v!=null&&p.v>me.v});
  if(!up.length)return null;
  const tgt=up[up.length-1];
  return{v:tgt.v,place:tgt.place};
}
/* Sets and workouts to reach `pct` of the goal this week. */
function cpWeekNeed(wk,pct){
  if(!wk||!wk.goal)return null;
  const sets=Math.max(0,Math.ceil(pct/100*wk.goal.sets)-wk.done);
  const per=Math.max(1,Math.round(wk.goal.sets/wk.goal.sessions));
  return{sets:sets,sessions:Math.max(1,Math.ceil(sets/per))};
}

if(typeof module!=='undefined'&&module.exports)
  module.exports={CP_BASE,CP_GROW_DAYS,CP_USUAL_WEEKS,CP_USUAL_MIN,CP_PLATE,CP_FULL,cpDay,cpMonday,cpBest,cpLead,cpVs,cpSets,cpUsual,cpWeek,cpStreak,cpRecords,cpGrowth,cpGrowNeed,cpRank,cpNext,cpWeekNeed};
