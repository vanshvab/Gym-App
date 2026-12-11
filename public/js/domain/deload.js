/* OVERHUMAN — going into the deload early: the decision, before and after, undo
   Layer rule: files under domain/ never touch the DOM.

   RP ends accumulation when most muscles have reached their local MRV — the
   engine's endNow signal (meso.js, mesoSignals: at least two muscles and at
   least half of those trained). endAccumulation (meso.js) already does the
   cut. What this file adds is what the lifter needs to decide and to change
   their mind:

     deloadAdvice(m)   null, or the case for deloading now (why 'mrv': which
                       muscles hit their ceiling; why 'systemic': strength
                       held lower and recovery worse, deload-signal.js), and the coming week as it is planned
                       (BEFORE) next to the deload week that would replace it
                       (AFTER) — every slot's sets and reserve, and the total
     deloadStart(m)    end accumulation now (endAccumulation), remembering
                       what it changed so it can be put back
     deloadCanUndo(m)  true while the deload has not been trained yet
     deloadUndo(m)     the planned weeks back exactly as they were

   The deload week itself is the engine's: half of week 1's sets per slot
   (newMeso, `dl`), reserve DELOAD_RIR, and week 1's load for the first half
   of the week and half of it for the second (meso.js, suggestLoad [GUIDE]).
   Nothing here invents a deload of its own.

   THE RECORD. endAccumulation writes m.ended = {planned, at:<week>, date}.
   Here that becomes a decision like any other, so it survives the sync:
     m.ended = {planned, week, at:<ms decided>, date, closedBefore, undone, why}
   `at` is the moment the lifter decided (syncMerge takes the newer record
   whole) and `week` the last accumulation week. An old record, whose `at`
   still held the week, is rewritten once where state arrives
   (normalizeDeload) with at 0: decided, at an unknown time, older than any
   decision since. Undo is not a null — a null loses every merge and the
   deload would come back on the next sync — but {undone:true, at:<ms>}.
   `weeks` and `closed` are plain fields that merge field by field, so
   wherever state arrives they are brought into line with the ended record:
   it is the one source of truth for whether this block is cut short.
   Undo is refused once a session of the deload week exists: by then the
   deload has happened, and taking it back would leave a trained week out of
   its own block.                                                           */
const isEnded=m=>!!(m&&m.ended&&typeof m.ended==='object'&&!m.ended.undone);
const endedWeek=m=>isEnded(m)?(m.ended.week!=null?m.ended.week:m.ended.at):null;

/* The case for deloading now, or null when there is none. Two reasons, the
   first that holds: 'mrv' — most muscles at their ceiling (the engine's
   endNow); 'systemic' — strength held lower on several movements while
   recovery is worse (deload-signal.js), with its evidence. */
function deloadAdvice(m,now){
  if(!m||m.plain||isEnded(m))return null;
  const sg=mesoSignals(m);
  let why=null, evidence=null;
  if(sg.endNow)why='mrv';
  else if(typeof deloadSignal==='function'){evidence=deloadSignal(m,now);if(evidence)why='systemic'}
  if(!why)return null;
  const w=mesoWeek(m);
  const last=ST.sessions.some(s=>s.mesoId===m.id&&s.week===w)?w:w-1;
  if(last<1||last>=m.weeks)return null;          // the deload is the next week anyway
  const next=last+1, days=[], perMus={};
  let before=0, after=0;
  m.days.forEach((d,di)=>{
    const rows=d.slots.map((sl,si)=>{
      const b=plannedSets(m,di,si,next), a=sl.dl!==undefined?sl.dl:Math.max(1,Math.round(sl.ws[0]/2));
      const ex=exById(sl.exId), counts=!!ex&&exCountsVolume(ex);
      if(counts){before+=b;after+=a;
        ex.pri.forEach(k=>{if(!MUS[k])return;const p=perMus[k]=perMus[k]||{before:0,after:0};p.before+=b;p.after+=a})}
      return{exId:sl.exId,before:{sets:b,rir:rirFor(m,next)},after:{sets:a,rir:DELOAD_RIR},counts};
    });
    days.push({name:d.name,rows});
  });
  const out={week:last,next,planned:m.weeks,atMRV:sg.atMRV.slice(),trained:sg.trained.slice(),days,
    sets:{before,after},muscles:perMus,why};
  if(why==='systemic')out.evidence=evidence;
  return out;
}
/* Go into the deload now. Returns false when there is no case for it. */
function deloadStart(m,now){
  const A=deloadAdvice(m,now); if(!A)return false;
  const closedBefore=Object.assign({},m.closed||{});
  if(!endAccumulation(m))return false;
  const e=m.ended;
  m.ended={planned:e.planned,week:e.at,at:Date.now(),date:e.date,closedBefore,undone:false,why:A.why};
  return save();
}
function deloadCanUndo(m){
  if(!isEnded(m)||!m.ended.closedBefore||!(m.ended.planned>endedWeek(m)))return false;
  const dw=endedWeek(m)+1;
  return!ST.sessions.some(s=>s.mesoId===m.id&&s.week>=dw);
}
/* Put the planned weeks back. Returns false when it is too late. */
function deloadUndo(m){
  if(!deloadCanUndo(m))return false;
  const e=m.ended;
  m.weeks=e.planned;
  m.closed=Object.assign({},e.closedBefore);
  m.ended={planned:e.planned,week:e.week,at:Math.max(Date.now(),(e.at||0)+1),date:e.date,closedBefore:e.closedBefore,undone:true,why:e.why||null};
  return save();
}
/* Run once where state arrives (boot, after a sync): old records into the
   new shape, and weeks/closed in line with the newest decision. Returns
   true when anything changed. */
function normalizeDeload(){
  let n=0;
  (ST.mesos||[]).forEach(m=>{
    const e=m&&m.ended; if(!e||typeof e!=='object')return;
    if(e.week==null&&typeof e.at==='number'&&e.at<1000){e.week=e.at;e.at=0;n++}
    if(!e.undone&&e.week>=1&&m.weeks!==e.week){m.weeks=e.week;m.closed=m.closed||{};for(let i=1;i<=e.week;i++)m.closed[i]=1;n++}
    if(e.undone&&e.planned>0&&m.weeks!==e.planned){m.weeks=e.planned;if(e.closedBefore)m.closed=Object.assign({},e.closedBefore);n++}
  });
  return n>0;
}
