/* OVERHUMAN — what the builder says about a workout: one thing at a time, the most important first
   Layer rule: files under domain/ never touch the DOM. Drawn by ui/screen-build.js.

   Everything is read off the person's own history and nothing is guessed: no best time, no word about it. Advice never
   stops a workout from being saved.
     hard   a step is faster, stronger or at a higher pulse than the person has ever had for that long
     long   the whole is longer than anything the person has done in this sport
     much   it is a bigger load than any one workout of the person's in this sport
     rest   the recovery of a repeat is as hard as its work
     mark   a sore place that this sport loads is marked (domain/avoid.js)
     ok     in the last weeks the person did as much in one workout, and as long at such a pace, power or pulse
   No limit here comes from a study. A limit on how much longer than the last month's longest run one may go, and on how
   much fast running fits a week, waits for its source to be read (docs/team/handoffs/endurance.md). */

const VER={KM:0.2, RECENT:42};                                        // @source S350

const verKind=m=>m==='power'?'power':m==='hr'?'hr':'pace';
/* The stretches of one workout with one number each: its laps, or the whole of it. [{s, x}], x in W, m/s or beats. */
function verParts(a,m){
  const k=verKind(m), x=(sec,km,hr,pw)=>k==='hr'?hr:k==='power'?pw:km>=VER.KM?km*1000/sec:0;
  const l=(a.laps||[]).filter(y=>y&&y.s>0).map(y=>({s:y.s,x:+x(y.s,+y.km||0,+y.hr||0,+y.pw||0)||0,hr:+y.hr||0}));
  if(a.dur>0)l.push({s:a.dur*60,x:+x(a.dur*60,+a.dist||0,+a.hr||0,+a.pw||0)||0,hr:+a.hr||0,all:1});
  return l.filter(y=>y.x>0);
}
/* A distance off a treadmill is the belt's own guess, so its pace is no best. */
const verActs=(sport,m)=>thrActs().filter(a=>a&&a.date&&actSport(a.type)===sport&&!(m==='pace'&&a.type==='treadmill'));
/* The best the person has shown for `sec` seconds: {x, s}, s how long it was held; null when nothing hard enough is known.
   Power: rides from a file know their best watts for each length, and the best 3 minutes are never above the best 2.
   Pace: the fastest lap or workout at least that long. A best below the threshold says only that no hard one is on
   record, so it is no best. */
function verBest(m,sport,sec,thr){
  if(m==='power'){
    const l=pwrCurveOf(pwrRides()).filter(p=>p.s<=sec); if(!l.length)return null;
    const b=l.reduce((a,p)=>p.w<=a.w?p:a);
    return b.w>=thr?{x:b.w,s:b.s}:null;
  }
  const l=[].concat(...verActs(sport,m).map(a=>verParts(a,m))).filter(p=>p.s>=sec&&p.x>=thr);
  return l.length?{x:l.reduce((a,p)=>Math.max(a,p.x),0),s:sec}:null;
}
/* The highest pulse, when it was typed in or seen, never the age formula's. */
function verMax(sport,date){
  if(thrAt('max',sport,date)==null&&(hrMaxFound(date)||{}).src!=='seen')return null;
  return Math.round(hrOn(date,sport).max)||null;
}
/* A number the way it is said: whole watts and beats, whole seconds of a pace. Compared like that, so 4:15 is never
   faster than 4:15. Higher is harder. */
const verSaid=(m,x)=>m==='pace'?-Math.round(1000/x):m==='css'?-Math.round(100/x):Math.round(x);

/* One step: {k:'hard', id, m, v, best, s, many, tgt} or null. v and best in W, m/s or beats; tgt the range cut at the
   best, or moved down to it when all of it lies above. many: it is repeated, and nobody rides a best again and again. */
function verStep(s,sport,date,mult){
  const g=stwRel(s&&s.tgt,date), a=g?stwAbs(g,sport,date):null; if(!a)return null;
  const v=stwOpenHi(g)?a.lo:a.hi, thr=g.m==='hr'?hrOn(date,sport).thr:thrAt(STW_THR[g.m][0],STW_THR[g.m][1],date);
  if(g!==s.tgt)s=Object.assign({},s,{tgt:g});
  if(g.ramp&&g.lo<g.hi&&g.m!=='hr')return verRamp(s,sport,date,mult,thr,v);
  const sec=s.dur.t==='time'?s.dur.v:STW_ZKIND[g.m]==='pace'?s.dur.v/v:null;
  let best=null;
  if(g.m==='hr'){const x=verMax(sport,date);best=x?{x:x,s:0}:null}
  else if(sec)best=verBest(g.m,sport,sec,thr);
  /* A best of an easier zone than the target was no all-out effort: a runner whose fastest lap is a tempo has shown no limit. */
  if(!best||verSaid(g.m,v)<=verSaid(g.m,best.x)||zoneOf(STW_ZKIND[g.m],best.x/thr)<zoneOf(STW_ZKIND[g.m],v/thr))return null;
  const hi=stwPct(best.x,thr), lo=stwOpenHi(g)?hi:g.lo<hi?g.lo:Math.max(STW_PCT[0],Math.round((hi-(g.hi-g.lo))*1e3)/1e3);
  return{k:'hard',id:s.id,m:g.m,v:v,best:best.x,s:best.s,many:mult>1,tgt:{m:g.m,lo:lo,hi:hi}};
}

/* A ramp touches its hard end for a moment, so the end alone is compared with nothing. Its hardest part is: the quarter,
   the half and the whole of it, the mean of each with the best for that long. The answer brings the hard end down until
   all of them fit. */
const VER_RAMP=[.25,.5,1];                                            // @source S354
function verRamp(s,sport,date,mult,thr,v){
  const g=s.tgt, sec=stwSec(s,sport,date), kind=STW_ZKIND[g.m]; if(!(sec>0))return null;
  let top=null, hi=g.hi;
  VER_RAMP.forEach(function(k){
    const best=verBest(g.m,sport,sec*k,thr); if(!best)return;
    const mean=(g.hi-(g.hi-g.lo)*k/2)/100*thr, b=stwPct(best.x,thr);
    if(verSaid(g.m,mean)<=verSaid(g.m,best.x)||zoneOf(kind,best.x/thr)<zoneOf(kind,mean/thr))return;
    const over=mean/best.x; if(!top||over>top.over)top={over:over,best:best};
    hi=Math.min(hi,Math.max(b,(b-g.lo*k/2)/(1-k/2)));                 // the end whose mean over that part is the best
  });
  if(!top)return null;
  hi=Math.max(STW_PCT[0],Math.floor(hi*1e3)/1e3);
  return{k:'hard',id:s.id,m:g.m,v:v,best:top.best.x,s:top.best.s,many:mult>1,tgt:{m:g.m,lo:Math.min(g.lo,hi),hi:hi,ramp:g.ramp}};
}

/* How long the whole is, in the measure the sport is told in: {u:'m'|'s', v}, null when it cannot be known. */
function verSize(w,date){
  const T=stwTotals(w,date), flat=stwFlat(w.steps);
  const m=(w.sport==='run'||w.sport==='swim')&&flat.every(s=>stwDist(s,stwSec(s,w.sport,date),date)!=null)?T.m:null;
  return m?{u:'m',v:m}:T.unknown?null:{u:'s',v:T.sec};
}
/* The one change that brings the whole down to `best`: fewer repeats, as many as fit; without a repeat the longest step
   shorter, by whole minutes or hundreds of metres. {fix, n | to}, or {fix:null}. size(steps) in the measure of best. */
function verTrim(w,date,size,best){
  const rep=w.steps.filter(x=>x.k==='rep'&&x.n>1), fits=l=>{const v=size(l);return v!=null&&v<=best};
  if(rep.length===1){
    for(let n=rep[0].n-1;n>0;n--){const l=stwChange(w.steps,rep[0].id,x=>[Object.assign({},x,{n:n})]);if(fits(l))return{fix:l,n:n}}
  }else if(!rep.length){
    const sec=x=>stwSec(x,w.sport,date)||0, top=w.steps.filter(x=>x.k==='work').reduce((a,x)=>!a||sec(x)>sec(a)?x:a,null), unit=top&&top.dur.t==='time'?60:100;
    if(top)for(let v=(Math.ceil(top.dur.v/unit)-1)*unit;v>0;v-=unit){
      const l=stwChange(w.steps,top.id,x=>[Object.assign({},x,{dur:{t:x.dur.t,v:v}})]);if(fits(l))return{fix:l,to:{t:top.dur.t,v:v}};
    }
  }
  return{fix:null};
}
/* "Other" holds a walk and a ski tour alike, so it has no longest and no hardest. Silent until there is history enough for
   Fitness (loadState), the same line the app draws there. */
const verKnown=w=>w.sport!=='other'&&loadState(today(),w.sport).fitness!=null;
/* Longer than anything done: {k:'long', u, v, best, fix, n|to}. */
function verLong(w,date){
  const z=verKnown(w)?verSize(w,date):null; if(!z)return null;
  const best=Math.max(0,...thrActs().filter(a=>a&&actSport(a.type)===w.sport).map(a=>z.u==='m'?(+a.dist||0)*1000:(+a.dur||0)*60));
  if(!(best>0)||z.v<=best)return null;
  return Object.assign({k:'long',u:z.u,v:z.v,best:best},verTrim(w,date,l=>{const y=verSize(Object.assign({},w,{steps:l}),date);return y&&y.u===z.u?y.v:null},best));
}
/* The load the app would give the workout once it is done to the letter: by power as it is planned, by pace from the whole
   distance and time (loadOfAct), so a plan is measured with the same stick as the history. null by heart rate. */
function verLoad(w,date){
  const T=stwTotals(w,date), m=STW_METRICS[w.sport][0]; if(m==='hr'||T.unknown||T.open||stwFlat(w.steps).some(s=>!s.tgt||s.tgt.m!==m))return null;
  return m==='power'?T.load:loadOfAct({type:w.sport,date:date,dur:T.sec/60,dist:T.m/1000}).load;
}
/* Harder than anything done: {k:'much', by, fix, n|to}, by — how much of itself over the hardest (0.2 is 20 %). */
function verMuch(w,date){
  const v=verKnown(w)?verLoad(w,date):null; if(!(v>0))return null;
  const src=w.sport==='bike'?'power':'pace', best=Math.max(0,...thrActs().filter(a=>a&&actSport(a.type)===w.sport).map(a=>{const l=loadOfAct(a);return l.src===src?l.load:0}));
  if(!(best>0)||Math.round((v/best-1)*100)<1)return null;
  return Object.assign({k:'much',by:v/best-1},verTrim(w,date,l=>verLoad(Object.assign({},w,{steps:l}),date),best));
}
/* The recovery is as hard as the work beside it: {k:'rest', id, work, rest, fix}. Only two targets by one measure compare. */
function verRest(steps){
  let r=null;
  (function walk(l){l.forEach(x=>{
    if(r||x.k!=='rep')return;
    x=Object.assign({},x,{steps:x.steps.map(s=>s.tgt&&s.tgt.of?Object.assign({},s,{tgt:stwRel(s.tgt)}):s)});
    const work=x.steps.filter(s=>s.k==='work'&&s.tgt).sort((a,b)=>stwF(a.tgt)-stwF(b.tgt))[0];
    const rest=work&&x.steps.find(s=>s.k==='rest'&&s.tgt&&s.tgt.m===work.tgt.m&&stwF(s.tgt)>=stwF(work.tgt));
    if(rest)r={k:'rest',id:rest.id,work:work.tgt,rest:rest.tgt};else walk(x.steps);
  })})(steps);
  if(r)r.fix=stwChange(steps,r.id,x=>[Object.assign({},x,{tgt:stwZoneTgt(x.tgt.m,1)})]);
  return r;
}
/* {k:'ok', act} — the workout that shows it — or null. */
function verOk(w,date){
  const T=stwTotals(w,date); if(T.unknown||T.open||!(T.load>0))return null;
  const now=today(), recent=a=>a.date<=now&&thrDays(a.date,now)<VER.RECENT, acts=thrActs().filter(a=>a&&a.date&&actSport(a.type)===w.sport&&recent(a));
  const act=acts.filter(a=>a.dur*60>=T.sec&&loadOfAct(a).load>=T.load).sort((a,b)=>a.date<b.date?1:-1)[0]; if(!act)return null;
  /* the hard steps: as much of it in one workout, and in pieces as long */
  /* a ramp counts as if all of it were at its hard end, which asks for more than it does and never for less */
  const top=g=>g.ramp?{m:g.m,lo:g.hi,hi:g.hi}:g, hard=stwFlat(w.steps).map(s=>Object.assign(s,{tgt:stwRel(s.tgt,date)})).filter(s=>s.tgt&&zoneOf(STW_ZKIND[s.tgt.m],stwF(top(s.tgt)))>=4);
  const ms=hard.map(s=>s.tgt.m).filter((m,i,l)=>l.indexOf(m)===i);
  const held=ms.every(m=>{
    const l=hard.filter(s=>s.tgt.m===m), at=Math.min(...l.map(s=>{const a=stwAbs(top(s.tgt),w.sport,date);return a?a.lo:Infinity})), sec=l.map(s=>stwSec(s,w.sport,date));
    if(m==='hr'&&verMax(w.sport,date)==null)return false;
    return acts.filter(a=>!(m==='power'&&loadEbike(a))).some(a=>{const all=verParts(a,m).filter(y=>verSaid(m,y.x)>=verSaid(m,at)), p=all.filter(y=>!y.all), q=p.length?p:all;
      return q.reduce((n,y)=>n+y.s,0)>=sec.reduce((n,y)=>n+y,0)&&q.some(y=>y.s>=Math.max(...sec))});
  });
  return held?{k:'ok',act:act}:null;
}

/* The one thing to say, or null. fix: the steps after the one change that answers it. */
function stwVerdict(w,date){
  date=date||today();
  if(!w||stwCheck(w).length)return null;
  let hard=null;
  stwEach(w.steps,1,function(s,mult){
    const v=verStep(s,w.sport,date,mult); if(!v)return;
    const over=Math.abs(verSaid(v.m,v.v)/verSaid(v.m,v.best)-1); if(!hard||over>hard.over)hard=Object.assign(v,{over:over});
  });
  if(hard)return Object.assign(hard,{fix:stwChange(w.steps,hard.id,x=>[Object.assign({},x,{tgt:hard.tgt})])});
  const said=verLong(w,date)||verMuch(w,date)||verRest(w.steps); if(said)return said;
  const mark=typeof sportMarked==='function'?sportMarked(w.sport):''; if(mark)return{k:'mark',area:mark};
  return verOk(w,date);
}
