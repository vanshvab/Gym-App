/* OVERHUMAN — how a week of a plan is lived through
   Layer rule: files under domain/ never touch the DOM.

   Decided with the owner (2026-12-06):
   · Weeks only go forward. RIR and volume climb one week after the other, so
     there is no picking a week by hand and no moving a day into the next week.
   · Inside a week the days go in any order. The app recommends one and the
     lifter may take another.
   · A week ends in one of two ways: every day is done, or the lifter ends it
     with a summary of what was skipped.

   A day is "done" when a session of this plan, this week and this day index
   exists (meso.js, dayDone) — the order they were trained in does not matter. */

const REC_HOURS=48;   /* a muscle trained this recently is still recovering */  // @source S162

/* The moment a session was trained: when it was finished, else its date. */
function sessMs(s){
  if(s&&typeof s.ended==='number'&&isFinite(s.ended))return s.ended;
  const p=String((s&&s.date)||'').split('-');
  return p.length===3?new Date(+p[0],+p[1]-1,+p[2],12).getTime():0;
}
/* The muscles a session trained directly, with at least one work set. */
function sessMuscles(s){
  const out={};
  ((s&&s.entries)||[]).forEach(en=>{
    const ex=exById(en.exId); if(!ex||!workSets(en).length)return;
    ex.pri.forEach(k=>{if(MUS[k])out[k]=1});
  });
  return out;
}
/* How many hours a muscle needs between sessions is the self-learning's
   number: muscleRestH(k) in domain/muscle-rest.js (48 h, or 72 h where this
   lifter's own performance or soreness check-ins clearly show the muscle
   needs it). That file loads after this one, so the
   call is made when the week is drawn; REC_HOURS stands in only where it is
   not loaded at all. */
const restH=k=>typeof muscleRestH==='function'?muscleRestH(k):REC_HOURS;
const REC_LOOK_H=72;  /* no muscle is held longer than this */  // @source S162
/* Muscles still recovering now, from any plan: a tired muscle is tired
   whichever plan tired it. Only muscles trained in the last 72 h are asked
   about, so the learned figure is worked out for a handful, not for all. */
function recentMuscles(now){
  const t=now||Date.now(), last={};
  (ST.sessions||[]).forEach(s=>{const ms=sessMs(s);if(t-ms>REC_LOOK_H*3600e3)return;
    Object.keys(sessMuscles(s)).forEach(k=>{if(!last[k]||ms>last[k])last[k]=ms})});
  const out={};
  Object.keys(last).forEach(k=>{if((t-last[k])/3600e3<restH(k))out[k]=1});
  return out;
}
/* The muscles a plan day trains directly. */
function dayMuscles(m,d){
  const out={};
  ((m.days[d]&&m.days[d].slots)||[]).forEach(sl=>{const ex=exById(sl.exId);if(ex&&exCountsVolume(ex))ex.pri.forEach(k=>{if(MUS[k])out[k]=1})});
  return Object.keys(out);
}
/* The days of week w not done yet, in plan order. */
function openDays(m,w){return m.days.map((d,i)=>i).filter(i=>!dayDone(m,w,i))}

/* The day to train next: among the days still open this week, the one with
   the smallest SHARE of its muscles trained in the last 48 hours; on a tie,
   the first in plan order. A share, not a count: counted, a short day always
   looks the most rested, and with everything tired the app recommended the
   shortest day instead of the next one. -1 when the week has nothing open.
   Returns {day, tired:[muscles of that day still recovering]}. */
/* Which muscles count as not recovered right now: the learned window from
   the hours, corrected by what the lifter said today (domain/soreness.js —
   a correction, never a replacement), plus what yesterday's ride or run
   left in the legs (domain/cardio-rest.js). {key: 'hours'|'min'|'strong'|'cardio'}. */
function muscleTiredness(now){
  const h=typeof soreHoursSince==='function'?soreHoursSince(now):null, out={};
  if(!h)Object.keys(recentMuscles(now)).forEach(k=>{out[k]='hours'});
  else{
    const ks=Object.keys(h).concat(soreStrongNow().filter(k=>h[k]==null));
    ks.forEach(k=>{const r=soreTired(k,h[k]);if(r.t)out[k]=r.why});
  }
  return typeof cardioTiredInto==='function'?cardioTiredInto(out,now):out;
}
/* o.noAhead: the choice as it would be with nothing kept for tomorrow (the calendar asks it for a gym day that falls
   after the workout the legs are kept for: by then that workout is behind). */
function weekRecDay(m,w,now,o){
  const open=openDays(m,w); if(!open.length)return{day:-1,tired:[],passed:-1,because:[],sore:false};
  const rec=muscleTiredness(now);
  /* A day whose movements the body blocks today goes behind one that can be trained (avoid.js). */
  const shut=i=>{const sl=m.days[i].slots||[];return typeof bodyBlocked==='function'&&sl.length?sl.filter(s=>bodyBlocked(s.exId)).length/sl.length:0};
  /* The muscles tomorrow's long or hard run or ride, or a start of the next days, will need (domain/one-week.js
     wkoAhead): a day that trains them goes behind one that does not, as a tired muscle does. */
  const rn=typeof wkoRaceNear==='function'?wkoRaceNear():null, ah=typeof wkoAhead==='function'&&!(o&&o.noAhead)?wkoAhead():null,
    kept=i=>{const mus=(ah?ah.mus:[]).concat(rn?rn.mus:[]);return dayMuscles(m,i).filter(k=>mus.indexOf(k)>=0)};
  /* On the day of a start and the day before it no leg day is offered at all: only the days without legs stand to be
     chosen, and where every open day has legs the gym rests (rest: true; planToday says so to the day card). */
  const free=rn?open.filter(i=>!kept(i).length):open, rest=!!rn&&!free.length, pool=rest?open:free;
  let best=pool[0], bestN=Infinity, bestT=[];
  pool.forEach(i=>{
    const all=dayMuscles(m,i), tired=all.filter(k=>rec[k]),
      share=(all.length?(tired.length+kept(i).filter(k=>!rec[k]).length)/all.length:0)+shut(i);
    if(share<bestN){best=i;bestN=share;bestT=tired}
  });
  /* Why not the next day in plan order — said in one line on the home screen. */
  const first=open[0], because=best===first?[]:dayMuscles(m,first).filter(k=>rec[k]);
  /* ahead: what the legs are kept for, when the day passed over trains them (moved) or the day chosen still does (on) */
  const moved=best!==first&&kept(first).length>kept(best).length, on=kept(best).length>0, what=rn?{date:rn.date,sport:rn.sport,kind:'race',mus:rn.mus}:ah;
  return{day:best,tired:bestT,passed:best===first?-1:first,because,sore:because.some(k=>rec[k]==='strong'),rest:rest,ahead:what&&(moved||on)?Object.assign({moved:moved,on:on,rest:rest},what):null};
}
/* The gym rests today for a start: it is today or tomorrow and every day still open trains the legs. {date, sport, left: days
   until the day after the start} or null. */
function weekRaceRest(m,w){
  const r=weekRecDay(m,w); if(!r.rest||!r.ahead)return null;
  return{date:r.ahead.date,sport:r.ahead.sport,left:dayGap(today(),r.ahead.date)+1};
}

/* ---------- rest days ----------
   Every day of the seven that is not a workout is a rest day (Ivan, 22 Dec). Where the workouts stand in the week, by
   how many there are: spread as evenly as the count allows. */
const PLAN_REST={1:[1],2:[1,4],3:[1,3,5],4:[1,2,4,5],5:[1,2,4,5,6],6:[1,2,3,4,5,6],7:[1,2,3,4,5,6,7]};  // @source S268
/* What today is in the plan: {day, rest, done, left}. It counts from the last workout, not from the calendar, so a week
   that began late or lost a day never drifts: `left` days until the next workout, `done` = trained today. */
function planToday(m,w,now){
  const at=PLAN_REST[Math.min(7,Math.max(1,m.days.length))], k=m.days.length-openDays(m,w).length, day=at[Math.min(k,at.length-1)];
  const last=(ST.sessions||[]).reduce((a,s)=>s.mesoId===m.id&&s.date>a?s.date:a,'');
  /* a start today or tomorrow and only leg days open: a day of rest, until the day after the start (weekRaceRest) */
  const d=now==null?today():iso(new Date(now)), rr=d===today()?weekRaceRest(m,w):null;
  const work=rr?{day:day,rest:true,done:false,left:rr.left,race:rr}:{day:day,rest:false,done:false,left:0};
  if(!last)return work;
  const gone=dayGap(last,d), prev=k?at[k-1]:at[at.length-1], gap=k?day-prev:7-prev+at[0];
  if(gone<0||gone>=gap)return work;
  return{day:prev+gone,rest:true,done:gone===0,left:gap-gone};
}

/* ---------- ending a week by hand ----------
   The second of the two ways a week ends. What was skipped is said first, and
   stays on the plan afterwards (m.skip[w]) so nothing reads a skipped session
   as a session with zero sets:
     m.skip[w] = {days:[day indices], mus:[muscles], prev:{'d.si':sets}, at}
   For every muscle whose session was skipped, next week does not climb: its
   slots repeat this week's sets. The sets they had are kept in `prev`, which
   is what "take the week back" puts back. */

/* What ending week w now would skip: the open days, and the muscles they train. */
function weekSkipSummary(m,w){
  const days=openDays(m,w), mus={};
  days.forEach(d=>dayMuscles(m,d).forEach(k=>{mus[k]=1}));
  return{days,mus:Object.keys(mus)};
}

function endWeek(m,w){
  if(!m||mesoWeek(m)!==w)return false;
  const S=weekSkipSummary(m,w), prev={};
  plainExtend(m,w+1);
  /* Next week repeats this week's sets for every muscle that missed a
     session. Not into a deload: the deload's sets are its own. */
  if(w+1<=m.weeks&&!isDeload(m,w+1)){
    m.days.forEach((day,d)=>day.slots.forEach((sl,si)=>{
      const ex=exById(sl.exId); if(!ex||!ex.pri.some(k=>S.mus.indexOf(k)>=0))return;
      const now=plannedSets(m,d,si,w), next=plannedSets(m,d,si,w+1);
      if(next>now){prev[d+'.'+si]=next;setPlanned(m,d,si,w+1,now)}
    }));
  }
  m.skip=m.skip||{};
  m.skip[w]={days:S.days,mus:S.mus,prev,at:stampAt()};
  closeWeek(m,w);
  return true;
}

/* A week ended by mistake can be taken back while the new week is untouched:
   no session and no open workout in it. After the first set, there is no way
   back — the new week has begun on its own numbers. */
function canReopenWeek(m){
  if(!m)return 0;
  const w=mesoWeek(m)-1;
  if(w<1||!(m.closed&&m.closed[w])||!(m.skip&&m.skip[w]))return 0;
  if(ST.sessions.some(s=>s.mesoId===m.id&&s.week>w))return 0;
  if(ST.draft&&ST.draft.mesoId===m.id&&ST.draft.week>w&&ST.draft.entries.some(en=>en.sets.some(x=>x.done)))return 0;
  return w;
}
function reopenWeek(m){
  const w=canReopenWeek(m); if(!w)return false;
  const S=m.skip[w];
  Object.keys(S.prev||{}).forEach(k=>{const p=k.split('.');if(m.days[+p[0]]&&m.days[+p[0]].slots[+p[1]])setPlanned(m,+p[0],+p[1],w+1,S.prev[k])});
  m.skip[w]=null;
  m.closed[w]=0;
  return save();
}

/* ---------- a week that has gone on too long ----------
   The week began with its first session, or, before any, when the week
   before it ended (its last session). Seven days on with days still open,
   the home screen asks; it never closes anything by itself. */
const WEEK_STALE_DAYS=7;
function weekStartMs(m,w){
  const mine=ST.sessions.filter(s=>s.mesoId===m.id);
  const inW=mine.filter(s=>s.week===w).map(sessMs);
  if(inW.length)return Math.min.apply(null,inW);
  /* The week before was ended by hand: this one began at that moment. Counted
     from the last workout it was already "seven days late" as it opened, and
     the same card came back however many weeks were ended (22 Dec). */
  const sk=m.skip&&m.skip[w-1], ended=sk&&m.closed&&m.closed[w-1]&&isFinite(+sk.at)?+sk.at:0;
  const before=mine.filter(s=>s.week<w).map(sessMs).concat(ended||[]);
  if(before.length)return Math.max.apply(null,before);
  return sessMs({date:m.start});
}
/* Whole days week w has been running, or 0 when it is not overdue. */
function weekOverdue(m,w,now){
  if(!m||mesoFinished(m)||!openDays(m,w).length)return 0;
  if(!ST.sessions.some(s=>s.mesoId===m.id))return 0;           // nothing trained in this plan yet: nothing is late
  /* An illness stops the count, and it begins again the day it ends (domain/ill.js). */
  if(typeof illNow==='function'&&illNow())return 0;
  const end=typeof illLastEnd==='function'?illLastEnd():'';
  const d=Math.floor(((now||Date.now())-Math.max(weekStartMs(m,w),end?sessMs({date:end}):0))/864e5);
  return d>=WEEK_STALE_DAYS?d:0;
}

/* Every open day of the week loads a muscle the lifter said is strongly sore:
   then the honest advice is a rest day or an easier one — the lifter still
   chooses. Returns those muscles, or [] when some open day is clear. */
function openDaysAllSore(m,w){
  const strong=typeof soreStrongNow==='function'?soreStrongNow():[];
  if(!strong.length)return[];
  const open=openDays(m,w); if(!open.length)return[];
  const hit={};
  const all=open.every(i=>{const ks=dayMuscles(m,i).filter(k=>strong.indexOf(k)>=0);ks.forEach(k=>{hit[k]=1});return ks.length>0});
  return all?Object.keys(hit):[];
}
