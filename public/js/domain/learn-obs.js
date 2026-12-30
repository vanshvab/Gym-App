/* OVERHUMAN — self-learning, the evidence and the decisions
   Reads the store for what the model in domain/learn.js needs, and keeps the
   one thing about learning that is stored: what the lifter decided.
   Layer rule: files under domain/ and core/ never touch the DOM.

   NOTHING LEARNED IS STORED. Every estimate is worked out again from the
   training log whenever it is asked for — the log is small, the answer is
   reproducible, and a session corrected later corrects the estimate (the
   same reasoning as liftCap in meso.js). Two devices therefore have nothing
   to disagree about. What IS stored is the lifter's answer to a proposal,
   as a value with the moment it was given (`at`), so syncMerge takes the
   newer answer whole:

     ST.learn = {on: true,
                 dec: {'mrv:chest:gain': {choice:'accept', v:22, n:3, from:24, at:1733350000000}}}

     choice  accept  the engine uses v from now on (muscles.js lm())
             reject  not now; the proposal stays hidden until there is more
                     evidence than there was when it was declined (n)
             reset   back to the science default; learning goes on
     on      always true. Learning is on for everyone (Ivan, 2026-12-07);
             there is no switch. Older app versions read on:false as "off",
             so a stored false is written back as true where state arrives
             (normalizeLearn), never deleted.

   WHERE THE EVIDENCE COMES FROM. Only blocks run in this app: they are the
   only history with the planned volume, the per-muscle drop rule and the
   week structure behind them. An imported Hevy history has none of that —
   and the real one this was built against carries no RIR on a single set —
   so it teaches the MRV nothing, and the screen says so instead of
   pretending. A block counts for a muscle only when at least LRN.rirShare of
   that muscle's work sets carry a logged RIR: without the reserve, "matched
   last week's reps" and "went to failure to match them" look the same.

   One block gives at most one break and one hold per muscle. Weeks inside a
   block are not independent — the same fatigue runs through all of them —
   and counting each week as fresh evidence would let one block speak four
   times.                                                                     */

const lrnGroup=goal=>goal==='cut'?'cut':'gain';
const lrnKey=(k,g)=>'mrv:'+k+':'+g;
/* Reading never writes (CLAUDE.md): the reader gets the defaults when the
   record is missing or broken, and only a writer attaches it. */
function learnRead(){
  const L=ST.learn;
  if(!L||typeof L!=='object')return{on:true,dec:{}};
  return(L.dec&&typeof L.dec==='object')?L:{on:true,dec:{}};
}
function learnState(){
  if(!ST.learn||typeof ST.learn!=='object')ST.learn={on:true,dec:{}};
  if(!ST.learn.dec||typeof ST.learn.dec!=='object')ST.learn.dec={};
  return ST.learn;
}
/* A learn.on:false left by the old switch, written back as true once, where
   state arrives (boot, sync) — not on every read. Nothing in this version
   reads the field; it is kept true so an app still on an older version,
   which does read it, learns too. Returns whether anything changed. */
function normalizeLearn(){
  const L=ST.learn; if(!L||typeof L!=='object'||L.on===true)return false;
  L.on=true; return true;
}

/* A night after which a missed session says less about volume: short
   sleep, or HRV more than one standard deviation under the lifter's own
   previous 30 days (at least ten readings to judge by). */
function lrnBadNight(date){
  const d=dayRead(date); if(!d)return false;
  const sl=d.sleep&&+d.sleep.total;
  if(sl>0&&sl<LRN.badSleep)return true;
  const h=+d.hrv; if(!(h>0))return false;
  const vals=[];
  for(let i=1;i<=30;i++){const x=dayRead(addDays(date,-i));if(x&&+x.hrv>0)vals.push(+x.hrv)}
  if(vals.length<10)return false;
  const m=avg(vals), sd=Math.sqrt(sum(vals.map(v=>(v-m)*(v-m)))/(vals.length-1));
  return h<m-sd;
}
/* A session that started while cardio still had this muscle recovering
   (domain/cardio-rest.js): a drop then says less about the muscle's volume,
   as after a bad night. */
const lrnAfterCardio=(s,k)=>typeof cardioTired==='function'&&!!cardioTired(lrnTime(s))[k];
/* Movements that are not hypertrophy volume (cardio by distance, anything
   logged only by duration) never count as evidence about a muscle: the
   app's one rule for it, exCountsVolume (exercise-search.js). */
const lrnLifts=ex=>!!ex&&exCountsVolume(ex);
const lrnHits=(en,k)=>{const ex=exById(en.exId);return!!(ex&&!en.rec&&lrnLifts(ex)&&ex.pri.indexOf(k)>=0)};

/* ---------- one reading of the log ----------
   Everything learned is worked out for each muscle from each block, and every one of those questions used to walk the
   whole log and score the session again: 26 blocks, 529 workouts, 7,900 sets cost 40 ms on a computer after every save,
   each finished set included (22 Dec). While learnAll works, a block's sessions, a session's sets per muscle and its
   scores are read once and shared. Kept only until it returns, so nothing here can be older than the log. */
let LRN_PASS=null;
function lrnPass(calc){
  if(LRN_PASS)return calc();
  LRN_PASS={by:null,work:new Map(),perf:new Map()};
  try{return calc()}finally{LRN_PASS=null}
}
function lrnSessions(m){
  if(!LRN_PASS)return ST.sessions.filter(s=>s.mesoId===m.id);
  if(!LRN_PASS.by){
    const by=LRN_PASS.by=new Map();
    ST.sessions.forEach(s=>{const l=by.get(s.mesoId);if(l)l.push(s);else by.set(s.mesoId,[s])});
  }
  return LRN_PASS.by.get(m.id)||[];
}
/* The work sets of a session for one muscle, one list per movement that is evidence about it (lrnHits). */
function lrnWork(s,k){
  let by=LRN_PASS&&LRN_PASS.work.get(s);
  if(!by){
    by={};
    (s.entries||[]).forEach(en=>{
      const ex=en.rec?null:exById(en.exId); if(!ex||!lrnLifts(ex))return;
      const w=workSets(en);
      new Set(ex.pri).forEach(p=>{(by[p]=by[p]||[]).push(w)});
    });
    if(LRN_PASS)LRN_PASS.work.set(s,by);
  }
  return by[k]||[];
}
function lrnPerf(m,s){
  if(!LRN_PASS)return perfByMuscle(m,s);
  if(!LRN_PASS.perf.has(s))LRN_PASS.perf.set(s,perfByMuscle(m,s));
  return LRN_PASS.perf.get(s);
}

/* The evidence one block holds about one muscle: [] or up to one break and
   one hold, plus why a block was left out. */
/* ---------- weeks that are not evidence ----------
   A week the lifter ended by hand with this muscle's session skipped
   (m.skip[w], domain/week-flow.js) carried less than its plan: read as a
   full week its sets would look like what the muscle held, which they were
   not. Such a week is no data — not zero, not a smaller "held". A week put
   in by "repeat the last week" after a pause (m.pauseWeeks, plan-list.js)
   rebuilt what the break took; it is no evidence of how long a block can
   climb. */
const lrnSkipped=(m,w,k)=>{const S=m.skip&&m.skip[w];return !!(S&&(!k||(S.mus||[]).indexOf(k)>=0))};
const lrnPauseWeeks=m=>(Array.isArray(m.pauseWeeks)?m.pauseWeeks:[]).length;
function lrnBlockObs(m,k){
  const ss=lrnSessions(m).filter(s=>s.week>=1&&!isDeload(m,s.week)&&!s.peak&&lrnWork(s,k).some(w=>w.length));
  if(!ss.length)return{obs:[],skip:null};
  let all=0,rir=0;
  ss.forEach(s=>lrnWork(s,k).forEach(w=>w.forEach(x=>{all++;if(setRIR(x)!=null)rir++})));
  if(!all||rir/all<LRN.rirShare)return{obs:[],skip:'rir',share:all?rir/all:0};
  const st=(m.mus||{})[k]||{}, out=[];
  if(st.mrv>0){
    const wk=st.mrvWeek||null;
    /* The session that broke: the last one in that week to work the muscle. */
    const last=ss.filter(s=>wk==null||s.week===wk).sort((a,b)=>a.date<b.date?1:-1)[0];
    const bad=!!(last&&lrnBadNight(last.date)), cardio=!!(last&&lrnAfterCardio(last,k));
    /* A limit found in the first days back after time off measured the days off (training.js, BACK): no evidence. */
    if(!last||!afterBreak(last.date))out.push({kind:'break',v:st.mrv,w:bad||cardio?LRN.half:1,block:m.id,name:m.name,date:last?last.date:null,bad,cardio});
  }
  /* The most a whole week carried with no drop in it, before any break. */
  const weeks={};
  ss.forEach(s=>{if(st.mrvWeek&&s.week>=st.mrvWeek)return;if(lrnSkipped(m,s.week,k))return;(weeks[s.week]=weeks[s.week]||[]).push(s)});
  let best=0,bestW=null;
  Object.keys(weeks).forEach(w=>{
    const list=weeks[w], scores=list.map(s=>{const p=lrnPerf(m,s)[k];return p?p.score:null}).filter(x=>x!=null);
    if(!scores.length||scores.indexOf(3)>=0)return;
    const v=sum(list.map(s=>sum(lrnWork(s,k).map(w=>w.length))));
    if(v>best){best=v;bestW=+w}
  });
  if(best>0)out.push({kind:'held',v:best,w:1,block:m.id,name:m.name,week:bestW});
  return{obs:out,skip:null};
}
/* How much of one block's work carries a logged reserve, muscle by muscle: {k:{all,rir}} over the muscles it
   worked, counted exactly as lrnBlockObs counts them (no deload, no peak week), so the screen can show how far
   a block is from LRN.rirShare before the block ends. Reads only. */
function learnRirBlock(m){
  const out={};
  if(!m)return out;
  lrnSessions(m).filter(s=>s.week>=1&&!isDeload(m,s.week)&&!s.peak).forEach(s=>Object.keys(MUS).forEach(k=>
    lrnWork(s,k).forEach(w=>w.forEach(x=>{const o=out[k]=out[k]||{all:0,rir:0};o.all++;if(setRIR(x)!=null)o.rir++}))));
  return out;
}
/* Every block's evidence for one muscle under one goal group.

   MIGRATION. Before December 2026 a local MRV was written straight into
   ST.profile.lm[k] = {mrv: volume − 1, meso: block name, goal} and governed
   every later block at once. That record is no longer read as a ceiling.
   Where its block still exists, the block itself is the evidence (above) and
   the old record adds nothing. Where the block was deleted, the record is
   the only trace of what the engine measured, so it counts as the break it
   was — at mrv + 1, weight 1 — and the lifter is asked, instead of the
   ceiling either vanishing or being imposed without a question. Read only:
   nothing is rewritten. */
function lrnObs(k,g){
  const obs=[], skipped=[];
  (ST.mesos||[]).forEach(m=>{
    if(lrnGroup(m.goal)!==g)return;
    const r=lrnBlockObs(m,k);
    if(r.skip)skipped.push({block:m.id,name:m.name,why:r.skip,share:r.share});
    r.obs.forEach(o=>obs.push(o));
  });
  const old=ST.profile&&ST.profile.lm&&ST.profile.lm[k];
  if(old&&+old.mrv>0&&lrnGroup(old.goal)===g&&
     !(ST.mesos||[]).some(m=>m.name===old.meso&&m.mus&&m.mus[k]&&m.mus[k].mrv>0))
    obs.push({kind:'break',v:Math.round(+old.mrv)+1,w:1,block:'legacy:'+k,name:old.meso||'',legacy:true,date:old.date||null});
  return{obs,skipped};
}

/* One muscle's learned MRV, ready for the screen. null for a muscle with no
   RP landmark behind it (prov): its ceilings are planning limits, not a
   tolerance anyone measured, so there is nothing to learn them towards. */
function learnMRV(k){
  const T=MUS[k]; if(!T||T.prov)return null;
  const g=lrnGroup(ST.profile.goal), key=lrnKey(k,g), d=learnRead().dec[key]||null;
  const set=ST.profile.lmSet&&ST.profile.lmSet[k];
  const hand=!!(set&&!set.off&&set.mrv>0);
  const acc=lrnAccepted(d);
  const inForce=acc||T.mrv;
  const E=lrnObs(k,g), r=lrnMRV(T,E.obs,inForce,g==='cut');
  Object.assign(r,{type:'mrv',k,key,group:g,obs:E.obs,skipped:E.skipped,dec:d,accepted:acc,hand});
  return lrnHold(r,d,hand);
}
/* Numbers typed in by hand win over anything learned, so nothing is
   proposed over them. Any answer — declined or accepted — waits for new
   evidence before the next proposal: otherwise the same one block, accepted
   three times in an evening, would walk the number three steps and the
   one-step-per-block bound would mean nothing. */
function lrnHold(r,d,hand){
  if(hand){r.propose=null;r.dir=0;r.why='hand'}
  else if(r.propose!=null&&d&&(d.choice==='reject'||d.choice==='accept')&&(d.n||0)>=r.n){
    if(d.choice==='reject')r.rejected=true;
    r.propose=null;r.dir=0;r.why='waiting';
  }
  return r;
}
const LOBS_REF='drofalnoxzar43f8r';
const lrnAccepted=d=>d&&d.choice==='accept'&&d.v>0?d.v:null;

/* ---------- block length: the evidence ----------
   A plain plan has no deload and no length, so it says nothing here. A block
   still running says nothing yet. A block that was cut short for a reason
   other than the systemic signal — the condition did not hold when it was
   ended — is left out and named: the reason is not known, and a holiday is
   not fatigue. */
function lrnShare(ss){
  let all=0,rir=0;
  ss.forEach(s=>(s.entries||[]).forEach(en=>{const ex=exById(en.exId);if(!lrnLifts(ex)||en.rec)return;
    workSets(en).forEach(x=>{all++;if(setRIR(x)!=null)rir++})}));
  return all?rir/all:0;
}
function lrnBlockWeeks(m){
  if(m.plain)return{obs:[],skip:null};
  const ended=isEnded(m), done=ended||mesoFinished(m);
  if(!done)return{obs:[],skip:null};
  const ss=lrnSessions(m).filter(s=>s.week>=1&&!isDeload(m,s.week)&&!s.peak);
  if(!ss.length)return{obs:[],skip:null};
  const share=lrnShare(ss);
  if(share<LRN.rirShare)return{obs:[],skip:'rir',share};
  const ran=ended?endedWeek(m):m.weeks, st=m.mus||{};
  /* The weeks that climbed: not a week repeated after a pause, not a week
     ended with sessions skipped. */
  let skippedW=0;for(let w=1;w<=ran;w++)if(lrnSkipped(m,w))skippedW++;
  const climbed=ran-lrnPauseWeeks(m)-skippedW;
  if(climbed<1)return{obs:[],skip:'skipped'};
  const trained=Object.keys(plannedDirect(m,ran)).filter(k=>MUS[k]);
  const atMRV=trained.filter(k=>st[k]&&st[k].mrv>0&&(st[k].mrvWeek||0)<=ran);
  const fatigue=atMRV.length>=2&&atMRV.length*2>=trained.length;
  if(ended&&!fatigue)return{obs:[],skip:'reason'};
  const base={block:m.id,name:m.name,w:1,atMRV:atMRV.length,trained:trained.length,
    paused:lrnPauseWeeks(m),skippedWeeks:skippedW};
  const out=[Object.assign({kind:'held',v:climbed},base)];
  if(fatigue)out.push(Object.assign({kind:'break',v:climbed+1},base));
  return{obs:out,skip:null};
}
/* The block length in force when nothing was accepted: the accumulation
   weeks the latest block of this goal group was planned for (a block ended
   early keeps its plan in m.ended.planned) — the length this lifter's plans
   run. Not a fixed 5: two blocks that held 4 weeks and broke
   at 5 were offered "5 → 4" to a lifter whose blocks already ran 4, and
   accepting it would have pinned 4 over every later forecast; blocks that
   ran 6 with a median of 5 were offered nothing (the same mistake
   lrnStartNow fixed for the starting volume, audit A1 P1-6). RP's middle, 5,
   only when no block has run. Held to RP's 4–6, as every proposal is. */
const lrnPlanned=m=>m.ended&&+m.ended.planned>0?+m.ended.planned:+m.weeks;   // endAccumulation rewrites m.weeks to the weeks run
function lrnWeeksNow(g){
  let best=null;
  (ST.mesos||[]).forEach(m=>{
    if(!m||m.plain||lrnGroup(m.goal)!==g||!(lrnPlanned(m)>0))return;
    if(!best||String(m.start||'')>=String(best.start||''))best=m;
  });
  return best?clamp(Math.round(lrnPlanned(best)),MESO_MIN,MESO_MAX):LRN.weeksMu;
}
function learnWeeks(){
  const g=lrnGroup(ST.profile.goal), key='weeks:'+g, d=learnRead().dec[key]||null;
  const obs=[], skipped=[];
  (ST.mesos||[]).forEach(m=>{
    if(lrnGroup(m.goal)!==g)return;
    const r=lrnBlockWeeks(m);
    if(r.skip)skipped.push({block:m.id,name:m.name,why:r.skip,share:r.share});
    r.obs.forEach(o=>obs.push(o));
  });
  const acc=lrnAccepted(d), r=lrnWeeks(obs,acc||lrnWeeksNow(g),g==='cut');
  Object.assign(r,{type:'weeks',k:'weeks',key,group:g,obs,skipped,dec:d,accepted:acc,hand:false});
  return lrnHold(r,d,false);
}
/* ---------- the starting volume: the evidence ----------
   Read from weeks 1 and 2 of each block, with the same RIR gate as the MRV.
   Week-1 volume is what the plan held for the muscle (plannedDirect), and
   the answer is what the engine did with week 2 and how week 2 went. */
function lrnBlockStart(m,k){
  const all=lrnSessions(m).filter(s=>(s.week===1||s.week===2)&&!s.peak&&lrnWork(s,k).some(w=>w.length));
  const w1=all.filter(s=>s.week===1), w2=all.filter(s=>s.week===2);
  if(lrnSkipped(m,1,k)||lrnSkipped(m,2,k))return{obs:[],skip:'skipped'};
  if(!w1.length||!w2.length||isDeload(m,2))return{obs:[],skip:null};
  let n=0,r=0;
  all.forEach(s=>lrnWork(s,k).forEach(w=>w.forEach(x=>{n++;if(setRIR(x)!=null)r++})));
  if(!n||r/n<LRN.rirShare)return{obs:[],skip:'rir',share:n?r/n:0};
  const v1=plannedDirect(m,1)[k]||0, v2=plannedDirect(m,2)[k]||0;
  if(!(v1>0))return{obs:[],skip:null};
  const dropped=w2.some(s=>{const p=lrnPerf(m,s)[k];return p&&p.score===3});
  const sore=w2.some(s=>s.fb&&s.fb[k]&&s.fb[k].sore===3);
  const base={block:m.id,name:m.name,w:1,v1};
  if(dropped||sore||v2<v1)return{obs:[Object.assign({kind:'break',v:v1,how:'high'},base)],skip:null};
  if(v2>v1)return{obs:[Object.assign({kind:'held',v:v1+1,how:'room'},base)],skip:null};
  return{obs:[Object.assign({kind:'held',v:v1,how:'fine'},base)],skip:null};
}
/* The start in force when nothing was accepted: week 1 of the latest block of
   this goal group that trains the muscle — what the next "start again" would
   begin from — not RP's table MEV. Compared with the table, a block that broke
   at a start of 12 above an MEV of 10 found nothing to propose, and the next
   one began at 12 again (algorithm audit A1, P1-6). The table only when no
   block has trained the muscle. */
function lrnStartNow(k,g){
  let best=null;
  (ST.mesos||[]).forEach(m=>{
    if(!m||m.plain||lrnGroup(m.goal)!==g||prioGrow(m).length)return;   // a priority block's week 1 is not an ordinary start (plan-prio.js moves it by what is learned here)
    const v=plannedDirect(m,1)[k]||0; if(!(v>0))return;
    if(!best||String(m.start||'')>=String(best.m.start||''))best={m,v};
  });
  return best?best.v:MUS[k].mev;
}
function learnStart(k){
  const T=MUS[k]; if(!T||T.prov)return null;
  const g=lrnGroup(ST.profile.goal), key='start:'+k+':'+g, d=learnRead().dec[key]||null;
  const obs=[], skipped=[];
  (ST.mesos||[]).forEach(m=>{
    if(lrnGroup(m.goal)!==g)return;
    const r=lrnBlockStart(m,k);
    if(r.skip)skipped.push({block:m.id,name:m.name,why:r.skip,share:r.share});
    r.obs.forEach(o=>obs.push(o));
  });
  const acc=lrnAccepted(d), r=lrnStart(T,obs,acc||lrnStartNow(k,g),g==='cut');
  Object.assign(r,{type:'start',k:'start:'+k,mus:k,key,group:g,obs,skipped,dec:d,accepted:acc,hand:false});
  return lrnHold(r,d,false);
}

/* ---------- recovery: the comparisons ----------
   Any session counts, imported ones included: this needs loads and reps,
   not a block. A recovery session or a deload week is easy on purpose and
   is never compared. */
const lrnTime=s=>typeof s.started==='number'&&isFinite(s.started)?s.started:new Date(s.date+'T12:00:00').getTime();
function lrnEasy(s){
  const m=s.mesoId&&(ST.mesos||[]).find(x=>x.id===s.mesoId);
  return!!(m&&isDeload(m,s.week))||!!s.peak;                // a peak for a record (plan-peak.js) is not an ordinary week either
}
function lrnRecoveryPairs(k){
  const ss=(ST.sessions||[]).filter(s=>!lrnEasy(s)&&(s.entries||[]).some(en=>lrnHits(en,k)&&workSets(en).length))
    .slice().sort((a,b)=>lrnTime(a)-lrnTime(b));
  const out=[];
  for(let i=1;i<ss.length;i++){
    const s2=ss[i], prev=ss[i-1], gapH=(lrnTime(s2)-lrnTime(prev))/3600000, ex=[];
    s2.entries.forEach(en=>{
      if(!lrnHits(en,k)||en.lite||!workSets(en).length)return;   // lighter on the app's advice: not a drop
      for(let j=i-1;j>=0;j--){
        const b=ss[j]; if((lrnTime(s2)-lrnTime(b))/86400000>LRN.recBase)break;
        const be=b.entries.find(x=>x.exId===en.exId&&!x.rec&&!x.lite&&workSets(x).length); if(!be)continue;
        const t0=topSet(be,b.date), t1=topSet(en,s2.date);
        if(t0&&t1&&t0.e1rm>0&&t1.e1rm>0)ex.push({exId:en.exId,e0:t0.e1rm,e1:t1.e1rm,drop:t1.e1rm<t0.e1rm*(1-LRN.recDrop)});
        break;
      }
    });
    if(!ex.length)continue;
    out.push({date:s2.date,gapH,ex,drop:ex.filter(x=>x.drop).length*2>=ex.length});
  }
  return out;
}
/* One learned parameter by its id: a muscle's key for its MRV, 'start:<muscle>'
   for its starting volume, or 'weeks'. */
function learnOne(id){
  if(id==='weeks')return learnWeeks();
  if(/^start:/.test(id))return learnStart(id.slice(6));
  return MUS[id]?learnMRV(id):null;
}
/* Everything the app could learn about: the block first, then each muscle's
   ceiling, then each muscle's start. */
function learnAll(){
  const ks=Object.keys(MUS);
  return lrnPass(()=>[learnWeeks()].concat(ks.map(learnMRV).filter(Boolean),ks.map(learnStart).filter(Boolean)));
}
function learnProposals(){
  return learnAll().filter(r=>r.propose!=null);
}

/* The lifter's answer. Returns false for a muscle or a choice that is not
   one, and when there is nothing to accept. */
function learnDecide(k,choice){
  if(['accept','reject','reset'].indexOf(choice)<0)return false;
  const r=learnOne(k); if(!r)return false;
  if(choice==='accept'&&r.propose==null)return false;
  const L=learnState();
  const rec={choice,n:r.n,from:r.inForce,at:stampAt()};
  if(choice==='accept')rec.v=r.propose;
  L.dec[r.key]=rec;
  return save();
}

