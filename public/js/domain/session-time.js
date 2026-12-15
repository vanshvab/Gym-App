/* OVERHUMAN — how long a plan takes, and what gives when the time is short
   Layer rule: files under domain/ never touch the DOM.

   Minutes of a session = 8 + sets × minutes per set by TYPE + warm-up sets.
   The rule is Ivan's (10 Dec, claude/time-rule-t38.md). One number for every
   set was wrong in the direction that mattered: a day of isolations took 3.6
   minutes a set in his real log, a day of heavy compounds 6 to 10.

   The minutes per set are a set (about a minute, with its set-up) plus the
   rest the two real programs prescribe for that kind of movement: heavy
   compounds 3-5, isolation 1-2, superset 0-1. They are NOT fitted to Ivan's
   sessions. His sessions only enter as a scale, and only after five of them
   (timeScale), as the median of real time over model time.

   Warm-up: two sets before the first compound of a muscle in a day — the low
   end of "two or three" in warmup.js.

   When the time is short (fitDaysToTime) the plan gives in this order:
     1. isolation sets, from the last exercise of the day, down to 2 each;
     2. compound sets, from the muscle with most room above its MEV, down to 2;
     3. whole exercises, again from the muscle with most room.
   The same shape as the "low volume" phase of PPL 5X: five movements, two sets.
   Nothing is added and nothing is reordered. What ends below MEV is named
   with numbers (belowMev) — the plan never claims a volume it cannot hold. */

// @source S74
const TIME={base:8,warm:1,warmSets:2,
  perSet:{compound:6,isolation:3,unknown:4.5,superset:2},
  floor:2,                 // sets an exercise keeps while it stays in the plan
  need:5,                  // own sessions before the scale is trusted
  scaleMin:0.6,scaleMax:1.8,
  maxSession:240};         // minutes; a session longer than this was left running

function timeKind(ex){return ex?(ex.t==='compound'?'compound':(ex.t==='isolation'?'isolation':'unknown')):'unknown'}
const timeSetMin=(slot)=>slot&&slot.ss?TIME.perSet.superset:TIME.perSet[timeKind(exById(slot&&slot.exId))];

/* Warm-up sets a day carries: before the first compound of each muscle. */
function dayWarmSets(day){
  const seen={};let n=0;
  ((day&&day.slots)||[]).forEach(s=>{
    const ex=exById(s.exId);if(!ex||ex.t!=='compound')return;
    const ks=ex.pri||[];if(!ks.length||ks.some(k=>seen[k]))return;
    ks.forEach(k=>seen[k]=1);n+=TIME.warmSets;
  });
  return n;
}
function dayMinutes(day,scale){
  const s=((day&&day.slots)||[]).reduce((m,sl)=>m+(+sl.sets||0)*timeSetMin(sl),0);
  return (TIME.base+s+dayWarmSets(day)*TIME.warm)*(scale||1);
}
/* What the model says about a session that was really done (its own sets,
   its own warm-ups). */
function sessionModelMinutes(sess,scale){
  let m=TIME.base;
  ((sess&&sess.entries)||[]).forEach(en=>{
    const k=timeKind(en.exId?exById(en.exId):null);
    (en.sets||[]).forEach(s=>{m+=s.warm?TIME.warm:TIME.perSet[k]});
  });
  return m*(scale||1);
}
/* The person's own scale: median of real minutes over model minutes, trusted
   from TIME.need sessions, clamped so a few odd evenings cannot make a plan
   absurd. */
function timeScale(sessions){
  const r=(sessions||[]).filter(s=>s&&s.durationMin>0&&s.durationMin<=TIME.maxSession&&!(s.frag&&!s.frag.ok))
    .map(s=>{const m=sessionModelMinutes(s);return m>0?s.durationMin/m:null}).filter(x=>x!=null).sort((a,b)=>a-b);
  if(r.length<TIME.need)return{scale:1,n:r.length,ok:false};
  const mid=r.length%2?r[(r.length-1)/2]:(r[r.length/2-1]+r[r.length/2])/2;
  return{scale:Math.min(TIME.scaleMax,Math.max(TIME.scaleMin,mid)),n:r.length,ok:true};
}

/* Direct sets per muscle over the days (the quantity MEV is written on). */
function timeDirect(days){
  const o={};
  days.forEach(d=>d.slots.forEach(s=>{const ex=exById(s.exId);if(ex&&exCountsVolume(ex))(ex.pri||[]).forEach(k=>o[k]=(o[k]||0)+s.sets)}));
  return o;
}
const timeCounted=k=>{const L=lm(k);return !!L&&!L.opt&&L.mev>0};
/* Muscles under their MEV, named with numbers. A muscle with no sets at all
   was never in the plan and is not reported here. */
function belowMev(days){
  const dir=timeDirect(days),out=[];
  Object.keys(dir).forEach(k=>{
    if(!timeCounted(k))return;
    const L=lm(k);
    if(dir[k]>0&&dir[k]<L.mev)out.push({k,sets:dir[k],mev:L.mev,missing:L.mev-dir[k],minutes:(L.mev-dir[k])*TIME.perSet.isolation});
  });
  return out.sort((a,b)=>b.missing-a.missing);
}

/* Fit a week to a time budget per day (minutes). Returns copies. */
function fitDaysToTime(daysIn,budget,scale){
  const days=daysIn.map(d=>({name:d.name,slots:d.slots.map(s=>Object.assign({},s))}));
  const before=timeDirect(days);
  const removedSlots=[];let removedSets=0;
  const room=(s,dir)=>{const ex=exById(s.exId);if(!ex)return 99;
    return Math.min.apply(null,(ex.pri||[]).map(k=>{const L=lm(k);return L&&!L.opt&&L.mev>0?(dir[k]||0)-L.mev:99}).concat([99]))};
  /* share of MEV a muscle keeps without slot s; muscles with no MEV claim never limit */
  const left=(s,dir)=>{const ex=exById(s.exId);if(!ex)return 99;
    return Math.min.apply(null,(ex.pri||[]).map(k=>{const L=lm(k);return L&&!L.opt&&L.mev>0?((dir[k]||0)-s.sets)/L.mev:99}).concat([99]))};
  /* how far under MEV slot s's muscle is (negative = short) */
  const short=(s,dir)=>{const ex=exById(s.exId);if(!ex)return 0;
    return Math.min.apply(null,(ex.pri||[]).map(k=>{const L=lm(k);return L&&!L.opt&&L.mev>0?(dir[k]||0)-L.mev:99}).concat([99]))};
  const orig=new Map();days.forEach(d=>d.slots.forEach(x=>orig.set(x,x.sets)));
  const stuck={};
  let guard=2000;
  for(;;){
    if(!guard--)break;
    const over=days.map((d,i)=>({d,i,x:dayMinutes(d,scale)-budget})).filter(o=>o.x>1e-9&&!stuck[o.i]).sort((a,b)=>b.x-a.x)[0];
    if(!over)break;
    const d=over.d,dir=timeDirect(days),kind=s=>timeKind(exById(s.exId));
    const last=a=>a.length?a[a.length-1]:null;
    const byRoom=a=>a.slice().sort((p,q)=>(room(q,dir)-room(p,dir))||(d.slots.indexOf(q)-d.slots.indexOf(p)))[0];
    /* 1 */ let s=last(d.slots.filter(x=>kind(x)==='isolation'&&x.sets>TIME.floor));
    if(s){s.sets--;removedSets++;continue}
    /* 2 */ s=byRoom(d.slots.filter(x=>x.sets>TIME.floor));
    if(s){s.sets--;removedSets++;continue}
    /* 3 */ if(d.slots.length>1){
      /* The movement whose muscle keeps the largest share of its MEV once it
         is gone. "Most room above MEV" took the muscle least short, so with
         every muscle under MEV the day's only chest press went and two curls
         stayed: chest once a week (algorithm audit A1, P1-7). */
      const pool=d.slots, keep=x=>left(x,dir);
      const top=Math.max.apply(null,pool.map(keep));
      const tied=pool.filter(x=>keep(x)===top);
      const pick=last(tied.filter(x=>kind(x)==='isolation'))||last(tied);
      d.slots.splice(d.slots.indexOf(pick),1);
      removedSlots.push({exId:pick.exId,sets:pick.sets,day:d.name});continue;
    }
    stuck[over.i]=1;
  }
  /* Minutes a removed movement left on the day go back to the sets cut from
     the movements kept — never past what was written — the muscle furthest
     under its MEV first. Ul4 at 60 minutes ended its upper days at 52–54 with
     every upper muscle under MEV (P1-7). */
  days.forEach(d=>{
    for(let g=0;g<200;g++){
      const dir=timeDirect(days), free=budget-dayMinutes(d,scale);
      /* the reverse of the order things gave (Ivan's rule, T38): compound sets
         come back before any isolation set does */
      const cut=d.slots.filter(x=>x.sets<(orig.get(x)||0));
      const comp=cut.filter(x=>timeKind(exById(x.exId))==='compound');
      const c=(comp.length?comp:cut).filter(x=>timeSetMin(x)*(scale||1)<=free+1e-9);
      if(!c.length)break;
      c.sort((p,q)=>(short(p,dir)-short(q,dir))||(d.slots.indexOf(p)-d.slots.indexOf(q)));
      c[0].sets++;removedSets--;
    }
  });
  const after=timeDirect(days);
  const below=[];
  Object.keys(before).forEach(k=>{
    if(!timeCounted(k))return;const L=lm(k);
    if(before[k]>=L.mev&&(after[k]||0)<L.mev)
      below.push({k,before:before[k],after:after[k]||0,mev:L.mev,missing:L.mev-(after[k]||0),minutes:(L.mev-(after[k]||0))*TIME.perSet.isolation});
  });
  return{days,removedSets,removedSlots,
    over:days.filter(d=>dayMinutes(d,scale)>budget+1e-9).map(d=>d.name),
    below:below.sort((a,b)=>b.missing-a.missing),
    minutes:days.map(d=>dayMinutes(d,scale))};
}

/* ---------- a library program for a given time ---------- */
/* One label for how long a plan's days take: the shortest to the longest,
   to five minutes ("55–70"), by the same model as everything above. The
   library's cards, the draft and the program screen all say it this way. */
function timeRange(days,scale){
  const m=(days||[]).filter(d=>d.slots&&d.slots.length).map(d=>dayMinutes(d,scale||1));
  if(!m.length)return'';
  const r5=x=>Math.round(x/5)*5, lo=r5(Math.min.apply(null,m)), hi=r5(Math.max.apply(null,m));
  return lo===hi?String(lo):lo+'–'+hi;
}
const TIME_CHOICES=[30,45,60,75,90];   // @source S74
/* The days, fitted to `min` minutes a session (0 = no limit), with the scale
   from the person's own sessions. */
function programFit(days,min,sessions){
  const sc=timeScale(sessions===undefined?ST.sessions:sessions);
  const r=min>0?fitDaysToTime(days,min,sc.scale)
    :{days:days.map(d=>({name:d.name,slots:d.slots.map(s=>Object.assign({},s))})),removedSets:0,removedSlots:[],over:[],below:[]};
  r.minutes=r.days.map(d=>dayMinutes(d,sc.scale));
  r.scale=sc;
  return r;
}
