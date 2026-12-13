/* OVERHUMAN — what one workout does for each muscle, against its week

   The "Muscles this session" sheet opened before the first set said only
   "No completed sets yet": it counted ticked sets and nothing else. What the
   lifter wants to know at that moment is the plan — which muscles today
   trains, how many sets each, and where that leaves the week.

   Counting is the one rule used everywhere (domain/training.js volumeOf):
   a set counts 1 for every muscle the movement is FOR and 0.5 for every
   muscle it also uses; warm-ups, sets marked odd and movements that are not
   hypertrophy volume (cardio, timed work) count nothing. A set is planned
   when it is in the workout, done when it is ticked with reps.

   The week is the plan's week (the sessions logged in this block week), or,
   for a workout outside any plan, the calendar week from Monday. This
   workout itself is never counted twice: it is not in ST.sessions until it
   is finished, and its id is excluded in case it already is.

   Layer rule: domain. No DOM. */

/* {muscle: {plan, done, ind}} for the workout. plan and done are DIRECT sets — a set counts
   1 for each muscle the movement is for; ind is the half set for each muscle it also uses.
   Only the direct count is held against the landmarks (training.js, the rule at volumeOf):
   adding the half sets made the sheet say "past MRV" for weeks every other screen shows inside
   the range (audit A1 P0-1, A5 X3: 13 of 665 of the owner's real muscle-weeks). */
function sessPlanVolume(d){
  const out={}, row=k=>out[k]||(out[k]={plan:0,done:0,ind:0});
  ((d&&d.entries)||[]).forEach(function(en){
    const ex=exById(en.exId); if(!ex||!exCountsVolume(ex))return;
    const sets=(en.sets||[]).filter(function(s){return s&&!s.warm&&!s.odd});
    if(!sets.length)return;
    const plan=sets.length, done=sets.filter(isWork).length;
    (ex.pri||[]).forEach(function(k){const o=row(k);o.plan+=plan;o.done+=done});
    (ex.sec||[]).forEach(function(k){if((ex.pri||[]).indexOf(k)<0)row(k).ind+=plan*0.5});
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
   {k, plan, done, before, now, after, mev, mrv, over, ind:{before, today}}
     before  DIRECT sets for k earlier this week
     now     before + direct sets already done today
     after   before + every direct set planned today
     over    after goes past MRV — the landmarks' own rule, volStatus(k, after) === 'above'
     ind     the half sets, beside the count and never in it */
function sessMuscleRows(d){
  const today=sessPlanVolume(d), v=volumeOf(sessWeekOthers(d));
  return Object.keys(today).filter(function(k){return MUS[k]}).map(function(k){
    const L=lm(k)||{}, before=v.dir[k]||0, t=today[k];
    const mev=+L.mev||0, mrv=+L.mrv||0, after=before+t.plan;
    return{k:k,plan:t.plan,done:t.done,before:before,now:before+t.done,after:after,
      mev:mev,mrv:mrv,over:mrv>0&&volStatus(k,after)==='above',ind:{before:v.ind[k]||0,today:t.ind}};
  }).sort(function(a,b){return b.plan-a.plan||b.before-a.before||(b.ind.today-a.ind.today)||(a.k<b.k?-1:1)});
}
