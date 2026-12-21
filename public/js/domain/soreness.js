/* OVERHUMAN — soreness before training a muscle: how the answer is asked for
   and what it changes
   Layer rule: files under domain/ never touch the DOM.

   The record is the self-learning's (domain/muscle-rest.js): one answer per
   plan day per date in ST.soreLog, written only through soreCheck()
     {id, date, at, mesoId, week, day, ok, sore:{chest:1, quads:2}, strength}
   1 is "a bit", 2 is "strongly"; a muscle of that day not named is fresh; the
   newest answer for a day is the one that stands (soreLogRead). This file
   adds no record of its own — it reads those answers and writes new ones.

   Soreness (DOMS) is a weak sign of recovery; performance is the strong one.
   So an answer CORRECTS the estimate from hours and blocks nothing:
     strongly sore      the muscle counts as recovering, whatever the hours;
     fresh ("all good") the wait is cut to SORE_MIN_H — not below a day:
                        no soreness is not the same as recovered;
     a bit, or no answer   the learned window decides (muscleRestH).
   It is asked BEFORE the muscle is trained — afterwards the feeling is
   coloured by the session — on the home screen (only when the recommended day
   holds a muscle still inside its window) and in the workout, one row before
   the first movement of each muscle. No answer is no data, never "fresh". */

const SORE_MIN_H=24;      // @source S143
const SORE_LOOK_H=72;     /* muscles trained this recently are the ones offered */  // @source S143

/* Today's answers, newest first. */
function soreToday(){
  const d=today();
  return soreLogRead().filter(r=>r.date===d).sort((a,b)=>b.at-a.at);
}
/* What today's newest answer that says anything about muscle k says:
   {level:0|1|2, at, mesoId, week, day} or null. 0 = named fresh (an "all
   good", or a day answer that covers k and does not name it). */
function soreNow(k){
  for(const r of soreToday()){
    const named=r.sore&&r.sore[k];
    if(named)return{level:named,at:r.at,mesoId:r.mesoId,week:r.week,day:r.day};
    const m=(ST.mesos||[]).find(x=>x.id===r.mesoId);
    if(m&&dayMuscles(m,r.day).indexOf(k)>=0)return{level:0,at:r.at,mesoId:r.mesoId,week:r.week,day:r.day};
  }
  return null;
}
/* Strongly sore today, from any answer. */
function soreStrongNow(){
  const seen={}, out=[];
  soreToday().forEach(r=>{Object.keys(r.sore||{}).forEach(k=>{if(seen[k])return;seen[k]=1;if(r.sore[k]===2)out.push(k)})});
  /* A newer answer that covers k without naming it took it back. */
  return out.filter(k=>{const s=soreNow(k);return s&&s.level===2});
}

/* Change today's answer for a plan day: {muscle: 0|1|2}. The day's newest
   answer is carried over and these muscles set on it (0 takes one off), then
   it is stored as a new answer (soreCheck keeps every answer; the newest
   stands). Returns the stored record or false. */
function soreAnswer(m,w,day,change){
  if(!m)return false;
  const d=today(), prev=soreLogRead().find(r=>r.date===d&&r.mesoId===m.id&&r.week===w&&r.day===day);
  const sore=Object.assign({},prev&&prev.sore||{});
  Object.keys(change||{}).forEach(k=>{if(!MUS[k])return;const v=+change[k];if(v>0)sore[k]=v>=2?2:1;else delete sore[k]});
  const named=Object.keys(sore).length;
  return soreCheck({mesoId:m.id,week:w,day:day,ok:!named,sore:named?sore:{},strength:prev?prev.strength:null});
}
/* "All good" for the plan day: every muscle of it fresh. */
function soreAllGood(m,w,day){
  if(!m)return false;
  const prev=soreLogRead().find(r=>r.date===today()&&r.mesoId===m.id&&r.week===w&&r.day===day);
  return soreCheck({mesoId:m.id,week:w,day:day,ok:true,sore:{},strength:prev?prev.strength:null});
}

/* Hours since each muscle was last trained directly, within SORE_LOOK_H. */
function soreHoursSince(now){
  const t=now||Date.now(), out={};
  (ST.sessions||[]).forEach(s=>{const h=(t-sessMs(s))/3600e3; if(h<0||h>SORE_LOOK_H)return;
    Object.keys(sessMuscles(s)).forEach(k=>{if(out[k]==null||h<out[k])out[k]=h})});
  return out;
}
/* The muscles to offer as chips: trained in the last 72 h, most recent first. */
function soreRecent(now){
  const h=soreHoursSince(now);
  return Object.keys(h).sort((a,b)=>h[a]-h[b]);
}
/* Of a plan day's muscles, the ones still inside their recovery window by the
   hours — the only reason the home screen asks at all. */
function soreAskFor(m,d,now){
  if(!m||d<0)return[];
  const h=soreHoursSince(now);
  return dayMuscles(m,d).filter(k=>h[k]!=null&&h[k]<muscleRestH(k));
}

/* Whether muscle k counts as recovering for the choice of day, and why:
   {t:1|0, why:'strong'|'min'|'hours'|'ok'|null}. */
function soreTired(k,hours){
  const s=soreNow(k);
  if(s&&s.level===2)return{t:1,why:'strong'};
  if(hours==null)return{t:0,why:null};
  if(s&&s.level===0)return hours<SORE_MIN_H?{t:1,why:'min'}:{t:0,why:'ok'};
  return hours<muscleRestH(k)?{t:1,why:'hours'}:{t:0,why:null};
}

/* Trained before at all? With no earlier session there is nothing to be sore
   from, and the workout does not ask. */
function soreAskedBefore(k){
  return (ST.sessions||[]).some(s=>(s.entries||[]).some(en=>{const ex=exById(en.exId);return ex&&ex.pri.indexOf(k)>=0&&workSets(en).length}));
}
