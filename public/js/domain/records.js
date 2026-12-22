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
  return{hw,hwD,b1,b1D,bsv,bsvS,bsw,bsr,bses,bsesD,byReps};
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
const EST_ROUGH_REPS=15;  // @source S16
function liftBests(exId,asOf,o){
  const day=asOf||today(), sets=[], skip=o&&o.skip;
  (ST.sessions||[]).concat((o&&o.add)||[]).forEach(s=>{
    if(!s||!s.date||s.date>day||(skip&&s.id===skip&&(!o.add||o.add.indexOf(s)<0)))return;
    (s.entries||[]).forEach(en=>{if(en&&en.exId===exId)(en.sets||[]).forEach(x=>{
      if(isWork(x)&&x.reps>0&&x.w>=0)sets.push({x,date:s.date});
    })});
  });
  const out={real:null,reps:{},est:null,best:null,target:null,exId:exId};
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
  /* "Now" is the LIFT_RECENT days up to the day asked about, not up to the lift's last session: a set
     eight months old is not now (Ivan, 15 Dec, Dumbbell Bench Press: «40 кілограмів разів зараз 5–6
     вижму», while the tile read ~39 kg from 30 × 9 of 5 Apr). No set in the window: no estimate, and
     out.last says when the lift was last done. */
  const last=sets.reduce((m,o)=>o.date>m?o.date:m,''), from=addDays(day,-LIFT_RECENT);
  out.last=last;
  let ek=0; const p0=d=>bwPart(exId,d);
  /* Up to EST_MAX_REPS reps first; only when the window has none, sets up to EST_ROUGH_REPS, the
     estimate then marked rough (Reynolds 2006: the error grows past 10 reps). Ivan, 15 Dec: a lighter
     block of 12-15 reps left the Now tile empty or on an old set. */
  const estPass=lim=>sets.forEach(({x,date})=>{
    if(date<from||x.reps+setRIR(x)>lim)return;   /* reps in reserve count: 10 × RIR 2 reads as a 12-rep max */
    const full=e1rm(loadOf(x,exId,date),x.reps,setRIR(x)), kg=extFor(full,exId,date), e=out.est;
    /* assisted: the least help, compared before extFor stops it at 0 (with no weigh-in, the help itself) */
    const p=asst?bwPart(exId,date):0, key=asst?(p?p-full:kg):-kg;
    if(!e||key<ek-1e-9||(Math.abs(key-ek)<=1e-9&&date>e.date)){out.est={kg,w:x.w||0,reps:x.reps,rir:setRIR(x),date,sig:liftSigned(exId)&&p0(date)?full-p0(date):null};ek=key}
  });
  estPass(EST_MAX_REPS);
  if(!out.est){estPass(EST_ROUGH_REPS);if(out.est)out.est.rough=true}
  /* No reps in reserve logged: the set is read as the limit, the lowest it could mean, and the estimate
     is said to be rough (noRir) rather than given as exact. */
  if(out.est&&out.est.rir==null)out.est.noRir=true;
  /* The best estimate ever, from any day: what the estimate now is held against
     (Ivan, 15 Dec, Dumbbell Bench Press: «Real best 40 кг на 9 разів, і estimated max
     39 кг, типу 1 кг under your real best … на чому воно базується, не дуже розумію»).
     The page said the estimate sat 1 kg under the real best, a one-rep estimate set
     against the weight of a nine-rep set: 40 × 9 is itself worth ~52 kg once. Like
     with like: an estimate against an estimate. On the signed scale (assisted, bodyweight
     and weighted pull-ups, chin-ups, dips) both are read above bodyweight. */
  {
    let bk=0;
    const bestPass=lim=>sets.forEach(({x,date})=>{
      if(x.reps+setRIR(x)>lim)return;
      const full=e1rm(loadOf(x,exId,date),x.reps,setRIR(x)), kg=extFor(full,exId,date), b=out.best;
      /* the estimate's own key: lower is better; on the signed scale, the most above bodyweight */
      const p=asst?bwPart(exId,date):0, key=asst?(p?p-full:kg):-kg;
      if(!b||key<bk-1e-9||(Math.abs(key-bk)<=1e-9&&date<b.date)){out.best={kg,w:x.w||0,reps:x.reps,rir:setRIR(x),date,sig:liftSigned(exId)&&p0(date)?full-p0(date):null};bk=key}
    });
    bestPass(EST_MAX_REPS);
    if(!out.best){bestPass(EST_ROUGH_REPS);if(out.best)out.best.rough=true}
  }
  const e=out.est, r=out.real, b=out.best;
  /* how good an estimate is, higher better: on the signed scale its sig, else the kg (less help, assisted) */
  const good=x=>x.sig!=null?x.sig:(asst?-x.kg:x.kg);
  if(e){
    e.above=e.kg-r.w;
    /* the estimate now against the best estimate ever, in kg (0: this is the best one; below 0: under it) */
    e.vsBest=b&&(e.sig!=null)===(b.sig!=null)?good(e)-good(b):null; e.best=b;
    e.recent=last>=addDays(day,-LIFT_RECENT);
    const ex=exById(exId);
    /* A single to aim for: today's estimate is the best estimate yet (like with like) and above the
       heaviest weight ever moved, so the single would be a new heaviest lift. */
    if(e.recent&&e.above>0&&b&&e.vsBest>-1e-9&&!exAsst(exId)&&ex&&ex.t==='compound'){   /* a single is a goal on a main lift, not on an isolation one */
      const q=loadStep(e.kg,0), lo=Math.ceil((r.w+e.kg)/2/q-1e-9)*q, hi=Math.floor(e.kg/q+1e-9)*q;
      if(hi>r.w&&lo<=hi)out.target={lo:Math.max(lo,r.w+q),hi};
    }
  }
  return out;
}
/* What one session set as real records against everything before it: a new
   heaviest set, and each rep count whose best weight it raised. A first time
   is not a record (there was nothing to beat), as in isPR.
   The rep count it is judged at need not have been done exactly before: the
   best before is the heaviest done for THAT MANY REPS OR MORE (audit TRK-10:
   Bench 100 × 7 after 90 × 8 was the heaviest for 7 reps and was not listed).
   `prior` — sets of the same session done earlier (the live workout), which
   count as «before», so a set equal to or lighter than one done minutes ago
   is no record (audit TRK-1: Lateral Raise 15 × 12, then 12.5 × 12). */
function liftNewBests(exId,sess,prior){
  const day=sess.date, pre=prior?[prior]:[],
    before=liftBests(exId,day,{add:pre,skip:sess.id}), after=liftBests(exId,day,{add:pre.concat([sess]),skip:sess.id});
  const out=[];
  if(!before.real||!after.real)return out;
  const better=exAsst(exId)?(a,b)=>a<b:(a,b)=>a>b;   /* assisted: less help (audit T1) */
  if(better(after.real.w,before.real.w))out.push({kind:'top',w:after.real.w,reps:after.real.reps});
  /* before.reps[m] is the best for ≥ m reps, so the best for ≥ n is the one at the smallest m ≥ n */
  const bk=Object.keys(before.reps).map(Number).sort((a,b)=>a-b);
  Object.keys(after.reps).forEach(n=>{const a=after.reps[n],m=bk.find(k=>k>=+n),b=m==null?null:before.reps[m];
    if(b&&better(a.w,b.w))out.push({kind:'reps',n:+n,w:a.w})});
  return out;
}
/* Every record a session set, for all sessions at once: what liftNewBests says one call at a time (a heavier
   top set than everything before it; a heavier weight for a rep count already done), in one pass per movement.
   «Before» a session is every other session up to its day, the same day's included, as liftBests reads it.
   Calling liftNewBests for each session of half a year took a third of a second on a slowed phone. */
function trdRecords(since){
  /* only the movements trained on or after `since` can carry a record the period shows; the rest are skipped */
  const want=since?{}:null;
  if(want)(ST.sessions||[]).forEach(s=>{if(s&&s.date>=since)(s.entries||[]).forEach(en=>{if(en&&en.exId)want[en.exId]=1})});
  const by={};
  (ST.sessions||[]).forEach(s=>{if(!s||!s.date)return;(s.entries||[]).forEach(en=>{if(!en||!en.exId||(want&&!want[en.exId]))return;
    const sets=(en.sets||[]).filter(x=>isWork(x)&&x.reps>0&&x.w>=0);
    (by[en.exId]=by[en.exId]||[]).push({s,sets})})});
  const out={};                                       // session id → [{exId,n}]
  Object.keys(by).forEach(exId=>{
    const rows=by[exId], up=!exAsst(exId), gt=(a,b)=>up?a>b:a<b;   /* assisted: less help is better, as liftNewBests (audit T1) */
    /* per day: the sets of each session, so a session can be left out of its own «before» */
    const days={};rows.forEach(r=>{(days[r.s.date]=days[r.s.date]||[]).push(r)});
    const order=Object.keys(days).sort();
    let topW=null;const exact={};                    // everything on days before this one
    const add=(acc,x)=>{const w=x.w||0;if(acc.top==null||gt(w,acc.top))acc.top=w;if(acc.ex[x.reps]==null||gt(w,acc.ex[x.reps]))acc.ex[x.reps]=w};
    order.forEach(d=>{
      const list=days[d];
      /* one session per (session, movement): a movement logged twice in a session is one call of liftNewBests */
      const seen=new Map();list.forEach(r=>{const k=r.s.id||r.s;if(!seen.has(k))seen.set(k,{s:r.s,sets:[]});seen.get(k).sets.push(...r.sets)});
      const sess=[...seen.values()];
      sess.forEach(me=>{
        /* «before»: the days before, plus the other sessions of this day (no copy when there are none) */
        let bex=exact,btop=topW;
        if(sess.length>1){const acc={top:topW,ex:Object.assign({},exact)};sess.forEach(o=>{if(o!==me)o.sets.forEach(x=>add(acc,x))});bex=acc.ex;btop=acc.top}
        if(btop==null){return}                       // a first time is not a record
        let n=0,myTop=null;me.sets.forEach(x=>{const w=x.w||0;if(myTop==null||gt(w,myTop))myTop=w});
        if(myTop!=null&&gt(myTop,btop))n=1;
        /* for each rep count done before or in this session: the heaviest for that many reps or more, before
           against with this session — one walk down the rep counts, both sides at once. A count done only
           now is held against the best for more reps before (audit TRK-10, as liftNewBests) */
        const ms=me.sets.map(x=>[+x.reps,x.w||0]).sort((x,y)=>y[0]-x[0]),
          ks=[...new Set(Object.keys(bex).map(Number).concat(ms.map(m=>m[0])))].sort((x,y)=>y-x);
        let bm=null,mb=null,mi=0;
        ks.forEach(k=>{if(bex[k]!=null&&(bm==null||gt(bex[k],bm)))bm=bex[k];
          while(mi<ms.length&&ms[mi][0]>=k){if(mb==null||gt(ms[mi][1],mb))mb=ms[mi][1];mi++}
          if(bm!=null&&mb!=null&&gt(mb,bm))n++});
        if(n){const id=me.s.id;(out[id]=out[id]||[]).push({exId,n})}
      });
      sess.forEach(o=>o.sets.forEach(x=>{const w=x.w||0;if(topW==null||gt(w,topW))topW=w;if(exact[x.reps]==null||gt(w,exact[x.reps]))exact[x.reps]=w}));
    });
  });
  return out;
}
/* The logger's "New record" toast: one rule with the records page and the
   session summary (audit T7). The set is a record when, added to the session,
   it raises the real best or the best weight for any number of reps it covers
   (liftNewBests: the heaviest for AT LEAST N reps). The toast used its own
   rule, the same rep count and strictly heavier, and fired on 54 of Ivan's
   sets the records page never listed: Hammer Curl 17.5 kg × 11 after 22.5 kg
   had been done for 11 and more. An assisted movement is the other way round
   (less help), and an unassisted set on it, 0 kg of help, counts too.
   `draft` — the workout in progress: its other done sets of the movement are
   «before» this one, so a record is announced once (audit TRK-1: 92.5 × 10
   three times gave three toasts; on Ivan's export 19 sets were toasted though
   an equal or heavier set had been done earlier in the same workout). */
function isPR(exId,set,beforeId,date,draft){
  if(!set)return false;
  const x=Object.assign({},set,{w:+set.w||0,reps:+set.reps||0,done:true});
  if(!(x.reps>0)||x.warm||x.odd)return false;
  if(!(x.w>0)&&!exAsst(exId))return false;
  const id=beforeId==null?'__pr':beforeId, d=date||today();
  let prior=null;
  if(draft&&draft.entries){
    const sets=[];
    draft.entries.forEach(en=>{if(en&&en.exId===exId)(en.sets||[]).forEach(y=>{if(y!==set&&y&&y.done)sets.push(y)})});
    if(sets.length)prior={id:id+'~prior',date:d,entries:[{exId:exId,sets:sets}]};
  }
  return liftNewBests(exId,{id:id,date:d,entries:[{exId:exId,sets:[x]}]},prior).length>0;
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
  /* A warm-up or cool-down block the app added (`wc`, ui/screen-train.js
     wcApply) is minutes, not a set: it is left out of the sets people read. */
  (sess.entries||[]).forEach(en=>{if(!entryCounted(en)||en.wc)return;   /* a timed block is no set (audit T6) */
    ((en&&en.sets)||[]).forEach(x=>{
    if(!(isWork(x)||(cw&&x.warm&&x.done!==false&&x.reps>0)))return;
    vol+=setTon(en.exId,x);sets++})});
  const st=sessionStim(sess);
  return{vol:Math.round(vol),sets,stim:st.stim,unrated:st.unrated};
}

/* ---------- one signed scale for the ways a bar movement is loaded ----------
   Ivan, 15 Dec: «В гравітрона там мінусові данні -5 чи 13 кг це треба вказувати»,
   «Підтягування йде також або з власною вагою, або з додатковою або в гравітроні»,
   then «Роби як вважаю за потрібним … буде професійно». A pull-up, a chin-up and a
   dip are done three ways: in the assisted machine, with bodyweight only, with
   weight added. Shown on one scale — the help minus, bodyweight 0, added weight
   plus — they read as one line of strength. Display only: a set keeps the number
   Hevy logged (the help, positive), and the three stay separate movements
   (decision 2026-12-13, one movement = one entry): they are joined only on the
   family card of the exercise page. The estimate is the same Epley (S15, S16) on
   the load really moved, bodyweight ± the logged number, read as what one rep
   would carry above bodyweight: +11 kg, 0, or −5 kg (one rep still needs 5 kg of
   help). */
const LIFT_FAM={s_assisted_pull_up:'pullup',s_pull_up:'pullup',s_weighted_pull_up:'pullup',
  s_assisted_chin_up:'chinup',s_chin_up:'chinup',s_weighted_chin_up:'chinup',
  s_assisted_dip:'dip',s_dip:'dip',s_weighted_dip:'dip'};
/* Is this movement shown on the signed scale: any assisted one, and the families above. */
const liftSigned=exId=>!!(exId&&(LIFT_FAM[exId]||exAsst(exId)));
/* A logged number on the signed scale: help is minus. */
const liftSignW=(exId,w)=>exAsst(exId)?-(+w||0):(+w||0);
/* The family of a movement, read across its members up to a day: the best set on
   the signed scale (the closest to — or furthest above — bodyweight, then more reps,
   then the first day), the estimate on top of bodyweight from the last 6 weeks
   (as liftBests), and one point per session: that session's estimated max on top
   of bodyweight, every point without the reserve when any lacks it (audit T8).
   null for a movement outside a family, or one whose family has fewer than two
   members trained (nothing to join). */
function famBests(exId,asOf){
  const f=LIFT_FAM[exId]; if(!f)return null;
  const ids=Object.keys(LIFT_FAM).filter(k=>LIFT_FAM[k]===f), day=asOf||today(), sets=[], used={}, per={};
  (ST.sessions||[]).forEach(s=>{
    if(!s||!s.date||s.date>day)return;
    (s.entries||[]).forEach(en=>{if(!en||ids.indexOf(en.exId)<0)return;
      (en.sets||[]).forEach(x=>{if(!(isWork(x)&&x.reps>0))return;
        const v=liftSignW(en.exId,x.w), p=bwPart(en.exId,s.date);
        sets.push({x,date:s.date,exId:en.exId,v,p});used[en.exId]=1;
        if(!p)return;
        const r=setRIR(x), L=loadOf(x,en.exId,s.date), q=per[s.id]||(per[s.id]={date:s.date,at:s.started||0,full:null,bare:null,rated:false});
        if(x.reps+(r||0)<=EST_MAX_REPS){const v1=e1rm(L,x.reps,r)-p;if(q.full==null||v1>q.full){q.full=v1;q.rated=r!=null}}
        if(x.reps<=EST_MAX_REPS){const v0=e1rm(L,x.reps,0)-p;if(q.bare==null||v0>q.bare)q.bare=v0}
      })});
  });
  if(Object.keys(used).length<2)return null;
  let real=null;
  sets.forEach(o=>{if(!real||o.v>real.v||(o.v===real.v&&(o.x.reps>real.reps||(o.x.reps===real.reps&&o.date<real.date))))real={v:o.v,reps:o.x.reps,date:o.date,exId:o.exId}});
  const last=sets.reduce((m,o)=>o.date>m?o.date:m,''), from=addDays(last,-LIFT_RECENT);
  let est=null;
  sets.forEach(o=>{const r=setRIR(o.x);if(!o.p||o.date<from||o.x.reps+(r||0)>EST_MAX_REPS)return;
    const sig=e1rm(loadOf(o.x,o.exId,o.date),o.x.reps,r)-o.p;
    if(!est||sig>est.sig+1e-9||(Math.abs(sig-est.sig)<=1e-9&&o.date>est.date))est={sig,v:o.v,reps:o.x.reps,rir:r,date:o.date,exId:o.exId}});
  const pts=Object.keys(per).map(k=>per[k]).filter(q=>q.full!=null||q.bare!=null)
    .sort((a,b)=>a.date<b.date?-1:(a.date>b.date?1:a.at-b.at));
  const bare=pts.some(q=>q.full==null||!q.rated);
  const series=pts.map(q=>({date:q.date,v:Math.round((bare?q.bare:q.full)*10)/10})).filter(q=>!isNaN(q.v));
  return{fam:f,ids,used:Object.keys(used),real,est,series,bare};
}
