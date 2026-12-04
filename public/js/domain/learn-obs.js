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
     on      false switches learning off: no proposals, and an accepted
             value stops counting. Stored as false, never deleted.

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
function learnState(){
  if(!ST.learn||typeof ST.learn!=='object')ST.learn={on:true,dec:{}};
  if(!ST.learn.dec||typeof ST.learn.dec!=='object')ST.learn.dec={};
  return ST.learn;
}
const learnOn=()=>!(ST.learn&&ST.learn.on===false);

/* A night after which a missed session says less about volume: short
   sleep, or HRV more than one standard deviation under the lifter's own
   previous 30 days (at least ten readings to judge by). */
function lrnBadNight(date){
  const D=ST.daily||{}, d=D[date]; if(!d)return false;
  const sl=d.sleep&&+d.sleep.total;
  if(sl>0&&sl<LRN.badSleep)return true;
  const h=+d.hrv; if(!(h>0))return false;
  const vals=[];
  for(let i=1;i<=30;i++){const x=D[addDays(date,-i)];if(x&&+x.hrv>0)vals.push(+x.hrv)}
  if(vals.length<10)return false;
  const m=avg(vals), sd=Math.sqrt(sum(vals.map(v=>(v-m)*(v-m)))/(vals.length-1));
  return h<m-sd;
}
const lrnHits=(en,k)=>{const ex=exById(en.exId);return!!(ex&&!en.rec&&exTrack(ex)!=='dist'&&ex.pri.indexOf(k)>=0)};

/* The evidence one block holds about one muscle: [] or up to one break and
   one hold, plus why a block was left out. */
function lrnBlockObs(m,k){
  const ss=ST.sessions.filter(s=>s.mesoId===m.id&&s.week>=1&&!isDeload(m,s.week)&&
    (s.entries||[]).some(en=>lrnHits(en,k)&&workSets(en).length));
  if(!ss.length)return{obs:[],skip:null};
  let all=0,rir=0;
  ss.forEach(s=>s.entries.forEach(en=>{if(!lrnHits(en,k))return;workSets(en).forEach(x=>{all++;if(setRIR(x)!=null)rir++})}));
  if(!all||rir/all<LRN.rirShare)return{obs:[],skip:'rir',share:all?rir/all:0};
  const st=(m.mus||{})[k]||{}, out=[];
  if(st.mrv>0){
    const wk=st.mrvWeek||null;
    /* The session that broke: the last one in that week to work the muscle. */
    const last=ss.filter(s=>wk==null||s.week===wk).sort((a,b)=>a.date<b.date?1:-1)[0];
    const bad=!!(last&&lrnBadNight(last.date));
    out.push({kind:'break',v:st.mrv,w:bad?LRN.half:1,block:m.id,name:m.name,date:last?last.date:null,bad});
  }
  /* The most a whole week carried with no drop in it, before any break. */
  const weeks={};
  ss.forEach(s=>{if(st.mrvWeek&&s.week>=st.mrvWeek)return;(weeks[s.week]=weeks[s.week]||[]).push(s)});
  let best=0,bestW=null;
  Object.keys(weeks).forEach(w=>{
    const list=weeks[w], scores=list.map(s=>{const p=perfByMuscle(m,s)[k];return p?p.score:null}).filter(x=>x!=null);
    if(!scores.length||scores.indexOf(3)>=0)return;
    const v=volumeOf(list).dir[k]||0;
    if(v>best){best=v;bestW=+w}
  });
  if(best>0)out.push({kind:'held',v:best,w:1,block:m.id,name:m.name,week:bestW});
  return{obs:out,skip:null};
}
/* Every block's evidence for one muscle under one goal group. */
function lrnObs(k,g){
  const obs=[], skipped=[];
  (ST.mesos||[]).forEach(m=>{
    if(lrnGroup(m.goal)!==g)return;
    const r=lrnBlockObs(m,k);
    if(r.skip)skipped.push({block:m.id,name:m.name,why:r.skip,share:r.share});
    r.obs.forEach(o=>obs.push(o));
  });
  return{obs,skipped};
}

/* One muscle's learned MRV, ready for the screen. null for a muscle with no
   RP landmark behind it (prov): its ceilings are planning limits, not a
   tolerance anyone measured, so there is nothing to learn them towards. */
function learnMRV(k){
  const T=MUS[k]; if(!T||T.prov)return null;
  const g=lrnGroup(ST.profile.goal), key=lrnKey(k,g), d=learnState().dec[key]||null;
  const set=ST.profile.lmSet&&ST.profile.lmSet[k];
  const hand=!!(set&&!set.off&&set.mrv>0);
  const acc=d&&d.choice==='accept'&&d.v>0?d.v:null;
  const inForce=acc||T.mrv;
  const E=lrnObs(k,g), r=lrnMRV(T,E.obs,inForce,g==='cut');
  Object.assign(r,{k,key,group:g,obs:E.obs,skipped:E.skipped,dec:d,accepted:acc,hand});
  /* Numbers typed in by hand win over anything learned, so nothing is
     proposed over them. Any answer — declined or accepted — waits for new
     evidence before the next proposal: otherwise the same one block,
     accepted three times in an evening, would walk the ceiling three steps
     and the one-step-per-block bound would mean nothing. */
  if(hand){r.propose=null;r.dir=0;r.why='hand'}
  else if(r.propose!=null&&d&&(d.choice==='reject'||d.choice==='accept')&&(d.n||0)>=r.n){
    if(d.choice==='reject')r.rejected=true;
    r.propose=null;r.dir=0;r.why='waiting';
  }
  return r;
}
/* Every muscle the app could learn about, the ones with something to say first. */
function learnAll(){
  return Object.keys(MUS).map(learnMRV).filter(Boolean);
}
function learnProposals(){
  if(!learnOn())return[];
  return learnAll().filter(r=>r.propose!=null);
}

/* The lifter's answer. Returns false for a muscle or a choice that is not
   one, and when there is nothing to accept. */
function learnDecide(k,choice){
  if(['accept','reject','reset'].indexOf(choice)<0)return false;
  const r=learnMRV(k); if(!r)return false;
  if(choice==='accept'&&r.propose==null)return false;
  const L=learnState();
  const rec={choice,n:r.n,from:r.inForce,at:Date.now()};
  if(choice==='accept')rec.v=r.propose;
  L.dec[r.key]=rec;
  return save();
}
function setLearnOn(v){learnState().on=!!v;return save()}
