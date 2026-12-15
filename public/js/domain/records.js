/* OVERHUMAN — records
   Personal records and per-session aggregates.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ---------- personal records ---------- */
function prs(exId){
  let hw=0,hwD='',b1=0,b1D='',bsv=0,bsvS='',bses=0,bsesD='',bsw=null,bsr=0;
  const byReps={}, asst=exAsst(exId);
  /* Which of these are the logged weight and which are the real load, and why:
     the heaviest weight, the best single set and the reps table are what the
     lifter put on the bar or the belt, and they are shown as numbers to go
     and beat, so they stay as logged — a pull-up record of 97.5 kg would only
     confuse. The estimated 1RM is a strength claim, so it takes the whole
     load, the lifter included (see load.js). */
  ST.sessions.forEach(s=>{
    const en=exEntryOf(s,exId); if(!en)return;   /* every entry of it that session (audit T10) */
    let sv=0;
    (en.sets||[]).forEach(x=>{
      /* Unconfirmed imported numbers are not records. */
      if(!isWork(x))return;
      sv+=(x.w||0)*x.reps;
      if(asst?(hwD===''||x.w<hw):x.w>hw){hw=x.w;hwD=s.date}
      const e=e1rm(loadOf(x,exId,s.date),x.reps,setRIR(x)); if(e>b1){b1=e;b1D=s.date}
      /* an assisted movement logs the help: the least help is the better set, then more reps (audit T1) */
      const v=(x.w||0)*x.reps;
      if(asst?(v>0&&(bsw==null||x.w<bsw||(x.w===bsw&&x.reps>bsr))):v>bsv){bsw=x.w;bsr=x.reps;bsv=v;bsvS=x.w+' кг × '+x.reps}
      if(byReps[x.reps]==null||(asst?x.w<byReps[x.reps]:x.w>byReps[x.reps]))byReps[x.reps]=x.w;
    });
    if(sv>bses){bses=sv;bsesD=s.date}
  });
  return{hw,hwD,b1,b1D,bsv,bsvS,bses,bsesD,byReps};
}
/* ---------- real best and estimated max (Ivan, 14 Dec) ----------
   Two answers, never one field: what was actually lifted, and what the formula
   says could be lifted once today. The exercise page, Analytics and the session
   summary all read this one selector, so the three show the same numbers.
   · real — the heaviest set as logged (ties: more reps, then the first day);
     reps[N] — the heaviest weight done for at least N reps, dated the first time.
   · est — the best estimate (e1rm, RIR counted) over sets of EST_MAX_REPS reps or
     fewer counting the reps left in reserve, in the LIFT_RECENT days up to the latest session of the lift; given
     back in logged weight (extFor) so it compares with the real best. `recent`
     when that latest session is within LIFT_RECENT days of asOf.
   · target — a compound lift only, when the estimate is recent and above the real best: from the
     midpoint of the two rounded up, to the estimate rounded down, in load steps.
   Records and medals are for real lifts only; the estimate is never one.
   o.add — sessions not yet saved (the summary's draft), counted as if they were;
   o.skip — a session id left out (the one being edited or summed up).
   An assisted movement (exAsst) logs the help the machine gave, so there less
   is better: the real best is the least help, a rep record the least help for
   N reps, and the estimate the least help one rep would need (audit T1: the
   most help, 20 kg × 8, the weakest set of its day, read as the record). */
const EST_MAX_REPS=10;   // @source S16
function liftBests(exId,asOf,o){
  const day=asOf||today(), sets=[], skip=o&&o.skip;
  (ST.sessions||[]).concat((o&&o.add)||[]).forEach(s=>{
    if(!s||!s.date||s.date>day||(skip&&s.id===skip&&(!o.add||o.add.indexOf(s)<0)))return;
    (s.entries||[]).forEach(en=>{if(en&&en.exId===exId)(en.sets||[]).forEach(x=>{
      if(isWork(x)&&x.reps>0&&x.w>=0)sets.push({x,date:s.date});
    })});
  });
  const out={real:null,reps:{},est:null,target:null};
  if(!sets.length)return out;
  const first=(a,b)=>a.date<b.date, asst=exAsst(exId), beats=(a,b)=>asst?a<b:a>b;
  sets.forEach(({x,date})=>{
    const r=out.real, w=x.w||0;
    if(!r||beats(w,r.w)||(w===r.w&&(x.reps>r.reps||(x.reps===r.reps&&first({date},r)))))out.real={w,reps:x.reps,date};
  });
  const ns=[...new Set(sets.map(o=>o.x.reps))].sort((a,b)=>a-b);
  ns.forEach(n=>sets.forEach(({x,date})=>{
    if(x.reps<n)return;
    const p=out.reps[n], w=x.w||0;
    if(!p||beats(w,p.w)||(w===p.w&&date<p.date))out.reps[n]={w,reps:x.reps,date};
  }));
  const last=sets.reduce((m,o)=>o.date>m?o.date:m,''), from=addDays(last,-LIFT_RECENT);
  let ek=0;
  sets.forEach(({x,date})=>{
    if(date<from||x.reps+setRIR(x)>EST_MAX_REPS)return;   /* reps in reserve count: 10 × RIR 2 reads as a 12-rep max */
    const full=e1rm(loadOf(x,exId,date),x.reps,setRIR(x)), kg=extFor(full,exId,date), e=out.est;
    /* assisted: the least help, compared before extFor stops it at 0 (with no weigh-in, the help itself) */
    const p=asst?bwPart(exId,date):0, key=asst?(p?p-full:kg):-kg;
    if(!e||key<ek-1e-9||(Math.abs(key-ek)<=1e-9&&date>e.date)){out.est={kg,w:x.w||0,reps:x.reps,rir:setRIR(x),date};ek=key}
  });
  const e=out.est, r=out.real;
  if(e){
    e.above=e.kg-r.w;
    e.recent=last>=addDays(day,-LIFT_RECENT);
    const ex=exById(exId);
    if(e.recent&&e.above>0&&!exAsst(exId)&&ex&&ex.t==='compound'){   /* a single is a goal on a main lift, not on an isolation one */
      const q=loadStep(e.kg,0), lo=Math.ceil((r.w+e.kg)/2/q-1e-9)*q, hi=Math.floor(e.kg/q+1e-9)*q;
      if(hi>r.w&&lo<=hi)out.target={lo:Math.max(lo,r.w+q),hi};
    }
  }
  return out;
}
/* What one session set as real records against everything before it: a new
   heaviest set, and each rep count whose best weight it raised. A first time
   is not a record (there was nothing to beat), as in isPR. */
function liftNewBests(exId,sess){
  const day=sess.date, before=liftBests(exId,day,{skip:sess.id}), after=liftBests(exId,day,{add:[sess],skip:sess.id});
  const out=[];
  if(!before.real||!after.real)return out;
  const better=exAsst(exId)?(a,b)=>a<b:(a,b)=>a>b;   /* assisted: less help (audit T1) */
  if(better(after.real.w,before.real.w))out.push({kind:'top',w:after.real.w,reps:after.real.reps});
  Object.keys(after.reps).forEach(n=>{const a=after.reps[n],b=before.reps[n];
    if(b&&better(a.w,b.w))out.push({kind:'reps',n:+n,w:a.w})});
  return out;
}
function isPR(exId,set,beforeId){
  if(!set.w||!set.reps||set.warm||set.odd)return false;
  /* assisted: a record is less help than ever before for these reps (audit T1);
     every entry of the movement in a session counts (audit T10) */
  if(exAsst(exId)){
    let least=null;
    ST.sessions.forEach(s=>{if(s.id===beforeId)return;
      const en=exEntryOf(s,exId);if(!en)return;
      (en.sets||[]).forEach(x=>{const w=x.w||0;if(isWork(x)&&x.reps===set.reps&&(least==null||w<least))least=w})});
    return least!=null&&set.w<least;
  }
  let best=0;
  ST.sessions.forEach(s=>{if(s.id===beforeId)return;
    const en=exEntryOf(s,exId);if(!en)return;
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
