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

/* ---------- a short week shares what it cuts ----------
   fitDaysToTime cuts in the same order every week, so in a short week the same small muscles stay under their
   maintenance volume for the whole block. Here two one-joint movements of different muscles on one day are done as a
   superset (2 minutes a set instead of 3, S74) and the minutes that frees go back, as sets the program had written, to
   the muscle furthest under its maintenance (MV, S21). Supersets cost no growth and no strength at the same number of
   sets (S217). A movement the minutes cut whole may return as the second of a pair. Sets are only ever added, never above what was written and never past the budget, so no muscle ends
   with less than the plain cut left it. One pair a day, one of the two on free weights or bodyweight, so nobody holds
   two machines. A day where a pair would help no muscle that is short stays as it was. */
const PAIR_FREE=['dumbbell','barbell','bodyweight'], PAIR_BACK=2;   // @source S217
function pairShort(written,days,budget,scale){
  const zone=s=>((exById(s.exId)||{}).pri||[]).map(musZone);
  const part=F=>{let n=0;Object.keys(MUS).forEach(k=>{const L=lm(k);if(!MUS[k].opt&&L.mv>0)n+=Math.min(1,(F[k]||0)/L.mv)});return n};
  const low=F=>Object.keys(MUS).filter(k=>!MUS[k].opt&&(F[k]||0)<lm(k).mv);
  const free=d=>budget-dayMinutes(d,scale)+1e-9;
  /* the sets that fit back into day i, the muscle furthest under MV first */
  const back=(L,i)=>{
    const W=written[i]?written[i].slots:[], d=L[i];
    for(let g=0;g<60;g++){
      const F=weekFrac(L), now=part(F), L0=low(F); let best=null;
      if(!L0.length)break;
      W.forEach((w,wi)=>{
        if(!zone(w).some(k=>L0.indexOf(k)>=0))return;
        const at=d.slots.findIndex(s=>s.exId===w.exId), add=at>=0?1:PAIR_BACK;
        if(at>=0?d.slots[at].sets>=w.sets:w.sets<add)return;
        const slots=d.slots.map(s=>Object.assign({},s));
        if(at>=0)slots[at].sets++;
        else{
          /* a movement that was cut whole returns to its written place, never between the two of a pair */
          let to=slots.findIndex(s=>W.findIndex(x=>x.exId===s.exId)>wi); if(to<0)to=slots.length;
          if(to>0&&to<slots.length&&slots[to].ss&&slots[to].ss===slots[to-1].ss)to++;
          slots.splice(to,0,Object.assign({},w,{sets:add}));
        }
        const nd={name:d.name,slots}; if(dayMinutes(nd,scale)>budget+1e-9)return;
        const cost=dayMinutes(nd,scale)-dayMinutes(d,scale), gain=(part(weekFrac(L.map((x,j)=>j===i?nd:x)))-now)/cost;
        if(gain>1e-9&&(!best||gain>best.gain+1e-9))best={gain,slots};
      });
      if(!best)break; d.slots=best.slots;
    }
  };
  let L=copyDays(days);
  for(let g=0;g<L.length;g++){
    const F=weekFrac(L); if(!low(F).length)break;
    const now=part(F); let best=null;
    L.forEach((d,i)=>{
      if(d.slots.some(s=>s.ss))return;
      const small=s=>timeKind(exById(s.exId))==='isolation', iso=d.slots.filter(small);
      /* a movement the minutes cut whole can come back as the second of a pair: two sets of it cost 4 minutes there, 6 alone */
      const gone=(written[i]?written[i].slots:[]).filter(w=>small(w)&&w.sets>=PAIR_BACK&&!d.slots.some(s=>s.exId===w.exId));
      iso.forEach((a,ai)=>iso.slice(ai+1).concat(gone).forEach(b=>{
        if(zone(a).some(k=>zone(b).indexOf(k)>=0))return;
        if(![a,b].some(s=>PAIR_FREE.indexOf(exById(s.exId).eq)>=0))return;
        const T=copyDays(L), S=T[i].slots, x=S[d.slots.indexOf(a)], at=d.slots.indexOf(b), y=at<0?Object.assign({},b,{sets:PAIR_BACK}):S[at];
        x.ss=y.ss='g1'; if(at>=0)S.splice(S.indexOf(y),1); S.splice(S.indexOf(x)+1,0,y);
        if(dayMinutes(T[i],scale)>budget+1e-9)return;
        back(T,i);
        const gain=part(weekFrac(T))-now;
        if(gain>1e-9&&(!best||gain>best.gain+1e-9))best={gain,T};
      }));
    });
    if(!best)break; L=best.T;
  }
  return L;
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
  if(min>0)r.days=pairShort(days,r.days,min,sc.scale);
  r.minutes=r.days.map(d=>dayMinutes(d,sc.scale));
  r.scale=sc;
  return r;
}
