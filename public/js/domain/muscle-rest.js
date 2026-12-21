/* OVERHUMAN — how many hours a muscle needs between sessions, and the
   soreness check-in that teaches it
   Layer rule: files under domain/ never touch the DOM.

   THE NUMBER. muscleRestH(k) is what week-flow.js (weekRecDay) and the logger
   ask: how long after training muscle k it should count as still recovering.
   It starts at REC_HOURS (48 h, week-flow.js) — RP's two sessions a week per
   muscle — and becomes 72 h for one lifter's muscle only when that lifter's
   own data says so, by either of two signals judged the same way
   (learn.js, lrnRecovery: at least 8 cases on each side of under 60 h / over
   72 h, 95 % Wilson intervals that do not overlap):
     performance  the top set came back more than 2.5 % weaker after a short
                  gap than after a long one (learn-obs.js, lrnRecoveryPairs)
     soreness     the lifter said the muscle was still sore before a day,
                  more often after a short gap than after a long one
   Nothing here ever makes the number SHORTER than 48 h: RP gives no basis
   for training a muscle sooner, and a "recovers in 30 h" read from a few
   check-ins would only tempt someone into a third session.

   THE CHECK-IN (the logger draws it before a day; this file stores and reads
   it). One record per plan day per date, in ST.soreLog:

     {id, date:'YYYY-MM-DD', at:<ms answered>, mesoId, week, day,
      ok:   true                   "all fine" — every muscle of the day fresh
            false                  something is still sore, see `sore`
      sore: {chest:1, quads:2}     1 a little, 2 clearly; only muscles named
      strength: -1 | 0 | 1 | null  weaker / normal / stronger than usual}

   Write it with soreCheck({mesoId, week, day, ok, sore, strength}). Every
   answer is a record of its own (its own id); answering the same plan day on
   the same date again adds a newer one, and every read takes the newest
   (`at`) per day. Why not replace in place: the sync joins arrays by id and,
   on the same id, keeps this device's copy — a replaced record could lose
   to an older one from another device. Separate records travel whole, and
   "newest wins" is decided where it is read. Nothing is ever deleted.
   A muscle of that day that is not named counts as fresh — the day's
   muscles come from the plan (week-flow.js, dayMuscles) — so "all fine"
   and "only quads" both teach about every muscle the day trains.
   `strength` is kept for the lifter and future use; it is NOT read into
   any number yet: one feeling for the whole body says nothing about which
   muscle, and no rule here was written for it.                             */

const SORE_LEVELS=[1,2];   // @source S144

/* The answers that stand: the newest per plan day per date. */
function soreLogRead(){
  const best={};
  (Array.isArray(ST.soreLog)?ST.soreLog:[]).forEach(r=>{
    if(!r||typeof r!=='object'||typeof r.at!=='number')return;
    const key=[r.date,r.mesoId,r.week,r.day].join('|');
    if(!best[key]||r.at>best[key].at)best[key]=r;
  });
  return Object.keys(best).map(k=>best[k]);
}

/* Store one answer. Returns the stored record, or false for an answer that
   is not one (no plan day, a muscle that does not exist, a level outside
   1–2, "all fine" with sore muscles named). */
function soreCheck(o){
  if(!o||typeof o!=='object')return false;
  const m=(ST.mesos||[]).find(x=>x.id===o.mesoId);
  const day=Math.round(+o.day), week=Math.round(+o.week);
  if(!m||!(day>=0&&day<m.days.length)||!(week>=1))return false;
  const sore={};
  const named=o.sore&&typeof o.sore==='object'?Object.keys(o.sore):[];
  for(const k of named){
    const v=Math.round(+o.sore[k]);
    if(!MUS[k]||SORE_LEVELS.indexOf(v)<0)return false;
    sore[k]=v;
  }
  const ok=!!o.ok;
  if(ok&&named.length)return false;
  if(!ok&&!named.length)return false;           // "still sore" with nothing named teaches nothing
  const st=o.strength==null?null:Math.round(+o.strength);
  if(st!==null&&[-1,0,1].indexOf(st)<0)return false;
  if(!Array.isArray(ST.soreLog))ST.soreLog=[];
  const date=o.date||today();
  /* Strictly after any earlier answer for the same day, even within one
     millisecond, so "newest" is never a tie. */
  const prev=ST.soreLog.filter(r=>r&&r.date===date&&r.mesoId===m.id&&r.week===week&&r.day===day).map(r=>r.at||0);
  const at=Math.max(Date.now(),prev.length?Math.max.apply(null,prev)+1:0);
  const rec={id:uid(),date,at,mesoId:m.id,week,day,ok,sore,strength:st};
  ST.soreLog.push(rec);
  save();
  return rec;
}

/* Every check-in that says something about muscle k: how many hours since a
   session last trained k (before the answer), and whether k was sore. */
function sorePairs(k){
  const out=[];
  soreLogRead().forEach(r=>{
    if(!r||typeof r.at!=='number')return;
    const m=(ST.mesos||[]).find(x=>x.id===r.mesoId);
    const named=r.sore&&typeof r.sore==='object'?r.sore:{};
    const covers=m?dayMuscles(m,r.day).indexOf(k)>=0:false;
    if(!covers&&!named[k])return;
    let last=0;
    (ST.sessions||[]).forEach(s=>{const t=sessMs(s);if(t<r.at&&t>last&&sessMuscles(s)[k])last=t});
    if(!last)return;
    out.push({date:r.date,gapH:(r.at-last)/3600000,drop:!r.ok&&!!named[k]});
  });
  return out;
}

/* The answer for one muscle, with the evidence behind it. Kept between draws
   (stMemo, core/store.js): it walks every session that trains the muscle and
   every check-in, ~11 ms a muscle on the owner's 145 sessions, and the home
   screen asks for it per muscle several times a draw (week-flow.js restH,
   soreness.js soreAskFor / soreTired). A copy goes out, so no caller can
   change what is kept. */
function muscleRestInfo(k){
  return Object.assign({},stMemo('muscleRestInfo',[k],function(){return muscleRestCalc(k)}));
}
function muscleRestCalc(k){
  const base=REC_HOURS;
  if(!MUS[k])return{k,h:base,base,why:'rp',perf:null,sore:null};
  const perf=lrnRecovery(lrnRecoveryPairs(k)), sore=lrnRecovery(sorePairs(k));
  const by=perf.why==='needsLong'?'perf':sore.why==='needsLong'?'sore':'rp';
  return{k,h:by!=='rp'?LRN.recLong:base,base,why:by,perf,sore};
}
const muscleRestH=k=>muscleRestInfo(k).h;
/* Every muscle whose rest the lifter's own data moved, for the screen. */
function learnRecoveryAll(){
  return Object.keys(MUS).map(muscleRestInfo).filter(r=>r.why!=='rp');
}
