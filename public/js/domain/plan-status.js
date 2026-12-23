/* OVERHUMAN — where a programme stands: on, left unfinished, finished — and
   what leaving one or coming back to one means.
   Layer rule: files under domain/ never touch the DOM.

   The record itself (m.run) is written where a plan is switched on, in
   meso.js beside activateMeso. This file reads it, decides what switching
   away would do, and keeps `active` true to the records when a state arrives
   from another device.

   Archived is not one of the states. It says where a programme is shown, not
   how far it got: a block left in week 3 and then put away is still a block
   left in week 3 the day it is taken back out. */

/* ---------- the state of one programme ----------
   {s, week, weeks, day, days, date}
     s      'active'    the one that is on
            'done'      a block whose deload is over, or closed by hand
            'stopped'   a block left before its end, with training in it
            'idle'      anything else that is off: never trained, or a plan
                        run without a block, which has no end to miss
     week, weeks   the week it stands in, of how many (weeks is null for a
                   plan with no block)
     day, days     days of that week trained, of how many
     date          'stopped': the day it was left — as recorded, or, for a
                   block left before records were kept, its last workout
   The place is always read off the sessions, never off the record: a workout
   logged on another device after the block was left still counts. */
function planStatus(m){
  const w=mesoWeek(m), fin=mesoFinished(m), r=m.run&&typeof m.run==='object'?m.run:null;
  const out={s:'idle',week:w,weeks:m.plain?null:totalWeeks(m),
    day:m.days.filter((d,i)=>dayDone(m,w,i)).length,days:m.days.length,date:null};
  if(m.active)out.s='active';
  else if(fin)out.s='done';
  else if(!m.plain&&ST.sessions.some(s=>s.mesoId===m.id)){
    out.s='stopped';
    out.date=(r&&r.s==='stopped'&&r.date)||planLastUsed(m);
  }
  return out;
}
/* For the self-learning (domain/learn-obs.js): a block that was left before
   its end, or closed by hand before its last week or deload was trained, is
   not a block that ran its length. Only the mark lives here; what to do with
   it is the model's. */
function planCutShort(m){
  if(!m||m.plain)return false;
  if(m.run&&m.run.s==='done')return true;
  return planStatus(m).s==='stopped';
}

/* ---------- leaving the plan that is on ----------
   What switching to another programme would do to it:
     {kind:'free'}     nothing to lose: no plan on, a plan with no block, a
                       finished block, a block with no workout in it yet
     {kind:'finish'}   only the last building week or the deload is left —
                       the block can be closed as finished instead
                       (left: 'last' | 'deload')
     {kind:'stop'}     it would be left unfinished
   with week, weeks, day, days as in planStatus. */
function planLeaveCheck(m){
  if(!m||m.plain||mesoFinished(m)||!ST.sessions.some(s=>s.mesoId===m.id))return{kind:'free'};
  const st=planStatus(m), base={week:st.week,weeks:st.weeks,day:st.day,days:st.days};
  if(st.week>=m.weeks)return Object.assign({kind:'finish',left:isDeload(m,st.week)?'deload':'last'},base);
  return Object.assign({kind:'stop'},base);
}
/* Close a block that has only its last week or its deload left: it counts as
   finished. Every week still open is ended the way the lifter ends a week by
   hand (week-flow.js, endWeek), so a building week closed with days missing
   is marked skipped for the self-learning exactly as it would be there; the
   deload is simply closed. The sessions stay as they are. */
function planFinishEarly(m){
  if(planLeaveCheck(m).kind!=='finish')return false;
  const st=planStatus(m), rec={s:'done',at:stampAt(),week:st.week,day:st.day,date:today()};
  for(let guard=0;!mesoFinished(m)&&guard<4;guard++){
    const w=mesoWeek(m);
    if(isDeload(m,w))closeWeek(m,w); else if(!endWeek(m,w))break;
  }
  if(!mesoFinished(m))return false;
  m.active=false;m.run=rec;
  return save();
}

/* ---------- coming back to a block ----------
   A block switched away from keeps its exact place, and for a short break
   that place is still the right one. For a long one it is not: the block's
   later weeks are high volume close to failure, built on the weeks before
   them, and after weeks away neither the fatigue they assume nor the
   tolerance they rely on is there.

   The direction is RP's: after time away, come back at low volume and far
   from failure and build again (Israetel, "The Safe & Effective Gym-Return
   Guide", rpstrength.com) — which is what week 1 of a block is. The exact
   day counts are this app's judgement, not a published number:
     up to PAUSE_DAYS (10)      carry on, no question — a deload is a week,
                                and this is about as long
     up to RETURN_RESTART (14)  ask: repeat the last week (advised) or carry on
     longer                     advise a new block from week 1; repeating the
                                last week or carrying on stay on offer
   A plan run without a block has no climb to fall off: it simply carries on.
     {kind:'go'|'repeat'|'restart', gap, week, canRepeat} */
const RETURN_RESTART_DAYS=14;
function planReturnAdvice(m,now){
  const gap=planPauseDays(m,now), week=m?mesoWeek(m):1, canRepeat=planCanRepeatWeek(m);
  if(!m||m.plain||mesoFinished(m)||gap<=PAUSE_DAYS)return{kind:'go',gap,week,canRepeat};
  if(gap>RETURN_RESTART_DAYS)return{kind:'restart',gap,week,canRepeat};
  return{kind:canRepeat?'repeat':'go',gap,week,canRepeat};
}

/* The same question for the plan that is on, before a day of it is started (Ivan, 23 Dec: «Коли після довгої перерви
   починаєш тренування, показувати вікно»): planReturnAdvice, or null when there is nothing to ask. Somebody who kept
   training off the plan had no break, so a workout of any kind in the last PAUSE_DAYS counts, unless it is itself one
   of the first after time off. The answer is kept once per break, ST.learn.dec['back:<block>:<last day trained>'] =
   {choice, at}: a decision like the others there, so neither a reload nor the other device asks again. */
const planBackKey=m=>'back:'+m.id+':'+planLastUsed(m);
function planBackDue(m,now){
  const adv=planReturnAdvice(m,now); if(adv.kind==='go'||!m.active)return null;
  if(learnRead().dec[planBackKey(m)])return null;
  const day=iso(new Date(now||Date.now())), from=addDays(day,-PAUSE_DAYS);
  return ST.sessions.some(s=>s&&s.date>=from&&s.date<=day)&&!afterBreak(day)?null:adv;
}
function planBackDecide(m,choice){learnState().dec[planBackKey(m)]={choice:choice,at:stampAt()}}

/* ---------- one plan on, whatever arrived ----------
   Two devices can each switch a different programme on while apart. Joined,
   the state can hold two plans marked on, or a plan still marked on that the
   other device has since left. The records settle it: the latest 'on' is the
   plan that is on, and a plan whose record says anything else is not. A plan
   with no record is left as the merge left it unless a record elsewhere says
   which plan is on. An archived plan is never on.

   A plan that lost — still recorded 'on', by an earlier switch — was left the
   moment the later switch was made, so its record is rewritten as left at
   that moment: the same on every device, which is what lets two devices
   settle on one state, and it stops an old 'on' from switching its plan back
   on the day the winner is deleted.

   Run where a state arrives — at boot and after a sync — never on a read
   (CLAUDE.md, State). Returns true when it changed something. */
function normalizePlans(){
  const ms=Array.isArray(ST.mesos)?ST.mesos:[];
  const rec=m=>(m.run&&typeof m.run==='object'&&typeof m.run.at==='number'&&isFinite(m.run.at))?m.run:null;
  let on=null;
  ms.forEach(m=>{const r=rec(m);if(r&&r.s==='on'&&!m.archived&&(!on||r.at>rec(on).at))on=m});
  let moved=false;
  /* A plan from before 15 Dec holds the rest setting copied into every slot:
     taken back once, so the plan follows Settings (session.js restOwnPlan). */
  ms.forEach(m=>{if(m&&typeof restOwnPlan==='function'&&restOwnPlan(m))moved=true});
  /* Priority muscles chosen on one device, the days kept by another (plan-prio.js). */
  ms.forEach(m=>{if(m&&typeof prioSettle==='function'&&prioSettle(m))moved=true});
  ms.forEach(m=>{
    const r=rec(m), want=on?m===on:(m.active&&!m.archived&&!(r&&r.s!=='on'));
    if(!!m.active!==!!want){m.active=!!want;moved=true}
    if(on&&m!==on&&r&&r.s==='on'){
      const at=rec(on).at, left=runLeft(m,at);
      if(left.date)left.date=iso(new Date(at));
      m.run=left;moved=true;
    }
  });
  return moved;
}
