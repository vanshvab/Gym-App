/* OVERHUMAN — what one workout does for each muscle, against its week

   The "Muscles this session" sheet opened before the first set said only
   "No completed sets yet": it counted ticked sets and nothing else. What the
   lifter wants to know at that moment is the plan — which muscles today
   trains, how many sets each, and where that leaves the week.

   Counting is the one rule used everywhere (domain/training.js volumeOf):
   a set counts 1 for the muscle the movement is FOR, and that DIRECT count
   is the only one held against MEV and MRV — RP's landmarks count a set
   only where the muscle is the prime mover or is isolated, with the help it
   gets from other lifts already inside the numbers. A muscle the movement
   also uses gets half a set, kept apart as `ind` and shown beside, never
   added in: it did, and the sheet called triceps "past MRV" on 24 when the
   week held 17 direct sets against 18 (algorithm audit A1, P0-1).
   Warm-ups, sets marked odd and movements that are not hypertrophy volume
   (cardio, a timed block such as a warm-up) count nothing; a hold — a plank,
   a hang — is a set like any other (exCountsVolume). A set is planned when it is in the
   workout, done when it is ticked with reps.

   The week is the plan's week (the sessions logged in this block week), or,
   for a workout outside any plan, the calendar week from Monday. This
   workout itself is never counted twice: it is not in ST.sessions until it
   is finished, and its id is excluded in case it already is.

   Layer rule: domain. No DOM. */

/* {muscle: {plan, done, iplan, idone}} for the workout: direct sets, and the
   half sets a muscle gets as a helper, apart. */
function sessPlanVolume(d){
  const out={};
  ((d&&d.entries)||[]).forEach(function(en){
    const ex=exById(en.exId); if(!ex||!exCountsVolume(ex))return;
    const sets=(en.sets||[]).filter(function(s){return s&&!s.warm&&!s.odd});
    if(!sets.length)return;
    /* a mini-set logged today is half a set more, planned and done (S153) */
    const date=d.date||today(), hi=en.tgt&&en.tgt.hi;
    const done=volR(sum(sets.map(function(s){return setVolume(s,en.exId,date)})));
    /* a set still ahead counts as the plan counts it (planWorth), a done one as it was done */
    const plan=volR(sum(sets.map(function(s){return isWork(s)?setVolume(s,en.exId,date):planWorth(en.exId,hi,+s.w||0)})));
    const row=function(k){return out[k]||(out[k]={plan:0,done:0,iplan:0,idone:0})};
    (ex.pri||[]).forEach(function(k){const o=row(k);o.plan=volR(o.plan+plan);o.done=volR(o.done+done)});
    (ex.sec||[]).forEach(function(k){if((ex.pri||[]).indexOf(k)>=0)return;const o=row(k);o.iplan+=plan*IND_SET;o.idone+=done*IND_SET});
  });
  return out;
}

/* The workout's own sets, each counted once: {plan, done}. Per muscle a set
   is counted for every muscle it trains, so the muscle rows do not add up to
   this and must not be summed for it. */
function sessSetCount(d){
  let plan=0,done=0;
  ((d&&d.entries)||[]).forEach(function(en){(en.sets||[]).forEach(function(s){
    if(!s||s.warm||s.odd)return; plan++; if(isWork(s))done++;
  })});
  return{plan:plan,done:done};
}

/* The other sessions of this workout's week. */
function sessWeekOthers(d){
  if(!d)return[];
  if(d.mesoId)return ST.sessions.filter(function(s){return s.mesoId===d.mesoId&&s.week===d.week&&s.id!==d.id});
  return weekSessions(weekStart(d.date||today())).filter(function(s){return s.id!==d.id});
}

/* One row per muscle the workout trains or uses, most direct sets first:
   {k, plan, done, before, now, after, mev, mrv, over, ind, iplan}
     plan, done  direct sets of this workout
     before      direct sets for k earlier this week
     now         before + what is already done today
     after       before + everything planned today
     over        after goes past MRV
     ind         half sets k gets as a helper this week, today's planned ones included
     iplan       of those, today's */
function sessMuscleRows(d){
  const today=sessPlanVolume(d), v=volumeOf(sessWeekOthers(d));
  return Object.keys(today).filter(function(k){return MUS[k]}).map(function(k){
    const L=lm(k)||{}, before=v.dir[k]||0, t=today[k];
    const mev=+L.mev||0, mrv=+L.mrv||0;
    return{k:k,plan:t.plan,done:t.done,before:before,now:volR(before+t.done),after:volR(before+t.plan),
      mev:mev,mrv:mrv,over:mrv>0&&before+t.plan>mrv,ind:(v.ind[k]||0)+t.iplan,iplan:t.iplan};
  }).sort(function(a,b){return b.plan-a.plan||b.before-a.before||b.iplan-a.iplan||(a.k<b.k?-1:1)});
}
