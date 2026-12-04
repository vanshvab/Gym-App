/* OVERHUMAN — records
   Personal records and per-session aggregates.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ---------- personal records ---------- */
function prs(exId){
  let hw=0,hwD='',b1=0,b1D='',bsv=0,bsvS='',bses=0,bsesD='';
  const byReps={};
  /* Which of these are the logged weight and which are the real load, and why:
     the heaviest weight, the best single set and the reps table are what the
     lifter put on the bar or the belt, and they are shown as numbers to go
     and beat, so they stay as logged — a pull-up record of 97.5 kg would only
     confuse. The estimated 1RM is a strength claim, so it takes the whole
     load, the lifter included (see load.js). */
  ST.sessions.forEach(s=>{
    const en=s.entries.find(e=>e.exId===exId); if(!en)return;
    let sv=0;
    (en.sets||[]).forEach(x=>{
      /* Unconfirmed imported numbers are not records. */
      if(!isWork(x))return;
      sv+=(x.w||0)*x.reps;
      if(x.w>hw){hw=x.w;hwD=s.date}
      const e=e1rm(loadOf(x,exId,s.date),x.reps,setRIR(x)); if(e>b1){b1=e;b1D=s.date}
      const v=(x.w||0)*x.reps; if(v>bsv){bsv=v;bsvS=x.w+' кг × '+x.reps}
      if(!byReps[x.reps]||x.w>byReps[x.reps])byReps[x.reps]=x.w;
    });
    if(sv>bses){bses=sv;bsesD=s.date}
  });
  return{hw,hwD,b1,b1D,bsv,bsvS,bses,bsesD,byReps};
}
function isPR(exId,set,beforeId){
  if(!set.w||!set.reps||set.warm||set.odd)return false;
  let best=0;
  ST.sessions.forEach(s=>{if(s.id===beforeId)return;
    const en=s.entries.find(e=>e.exId===exId);if(!en)return;
    (en.sets||[]).forEach(x=>{if(isWork(x)&&x.reps===set.reps&&x.w>best)best=x.w})});
  return set.w>best&&best>0;
}
/* A session in three numbers: working sets, stimulating reps, and how many of
   those sets had no RIR to judge. `vol` (tonnage) stays only because the
   server's workout row stores it. */
/* Warm-ups in the totals people read — sets and tonnage — are a setting
   (settings.countWarm). They never count toward weekly volume against the
   landmarks, stimulating reps or progression: a warm-up is not a hard set. */
const countWarm=()=>!!(typeof ST!=='undefined'&&ST.settings&&ST.settings.countWarm);
function sessionStats(sess){
  let vol=0,sets=0;
  const cw=countWarm();
  (sess.entries||[]).forEach(en=>((en&&en.sets)||[]).forEach(x=>{
    if(!(isWork(x)||(cw&&x.warm&&x.done!==false&&x.reps>0)))return;
    vol+=(x.w||0)*(x.reps||0);sets++}));
  const st=sessionStim(sess);
  return{vol:Math.round(vol),sets,stim:st.stim,unrated:st.unrated};
}
function sessionMuscles(sess){
  const out={};
  (sess.entries||[]).forEach(en=>{
    const ex=exById(en.exId);if(!ex)return;
    const n=workSets(en).length;
    ex.pri.forEach(k=>out[k]=(out[k]||0)+n);
    (ex.sec||[]).forEach(k=>out[k]=(out[k]||0)+n*0.5);
  });
  return out;
}
