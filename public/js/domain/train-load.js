/* OVERHUMAN — training load, and the Fitness, Fatigue and Form built on it
   Layer rule: files under domain/ and core/ never touch the DOM.

   Spec: docs/redesign/load-model.md (B1, T22), sections 2.1, 2.2, 2.4.
   Names on screen: Load · Fitness · Fatigue · Form (test/no-terms.test.js).

   1. One session's Load, from the first source it has data for (2.1):
        power (bike)   t × (P / threshold)² × 100
        pace (run)     t × (v / threshold)² × 100, flat ground only
        pace (swim)    t × (v / critical speed)³ × 100
        heart rate     Banister's weighting (Morton 1990), zones first,
                       scaled so an hour at the threshold heart rate is 100;
                       a watch's zones are read against the maximum the
                       watch itself uses (loadZoneBase), not the app's
        effort         t × rate(RPE)               (Foster 2001)
      t in hours. A logged gym session is counted from its sets (2.2); a
      watch's strength session with no sets from its time. Nothing known:
      the session is left out, and says so — never a guess.
   2. A day is the sum of its sessions; a session imported twice counts once.
   3. Fitness and Fatigue move toward each day's load with time constants of
      42 and 7 days (Coggan), each divided by the weight its history has had
      so far (a history is not a run of rest days before its first record);
      Form is the morning's Fitness − Fatigue.

   Every number here is recomputed from history on every read; nothing is
   stored. What is stored is only what a person decided — the thresholds
   (domain/thresholds.js). Too little history returns a state that says how
   much there is, with nulls where a number would be a guess.              */

const LOAD={  // @source S07
  GYM_SET:3.0,        /* load of one working set — a convention, not a measured value (spec 2.3) */
  TAU_FIT:42, TAU_FAT:7,
  FORM_FLOOR:20,      /* Form % divides by Fitness, never by less than this */
  RPE_RATE:[0,15,25,35,45,60,80,100,115,130,140],   /* load per hour at RPE 0–10 */
  GYM_HOUR:32,        /* a strength hour with no sets, at RPE 8 or unrated */
  EFFORT:[1.30,1.15,1.00,0.85,0.70,0.50],           /* RIR 0 (or failure), 1, 2, 3, 4, ≥5 */
  KIND:{lower:1.5,compound:1.0,isolation:0.6,other:0.8},
  NEED_FAT:14, NEED_FIT:42,                          /* days of history before each is shown */
  FLAT:15             /* metres of climb per km above which a run's pace says nothing */
};
const LOAD_LOWER=['quads','hams','glutes','erectors'];
const LOAD_NONE=()=>({load:null,src:null,est:false});

/* ---------- heart rate ---------- */
function loadHrW(hr,P){
  const x=Math.max(0,(hr-P.rest)/(P.max-P.rest)), k=P.sex==='f'?[0.86,1.67]:[0.64,1.92];
  return x*k[0]*Math.exp(k[1]*x);
}
const loadHrOk=P=>!!(P&&P.max>P.rest&&P.thr>P.rest);
/* load of one hour at a heart rate */
const loadHrHour=(hr,P)=>loadHrW(hr,P)/loadHrW(P.thr,P)*100;
function loadHr(min,hr,P){
  if(!loadHrOk(P)||!(min>0)||!(hr>0))return 0;
  return min/60*loadHrHour(hr,P);
}
/* Time in the watch's five zones, each counted at its mid-point (55, 65,
   75, 85, 95 % of the heart rate the zones are percent of — `base`, the
   person's maximum unless said otherwise). Zones are taken as given: when a
   watch reports more time in zones than the session lasted, nothing is
   subtracted — a negative stretch "below zone 1" would be a number nobody
   lived. Time the zones do not cover is below zone 1 and adds nothing. */
const LOAD_ZMID=[0.55,0.65,0.75,0.85,0.95];
function loadZones(zonesSec,durMin,P,base){
  if(!loadHrOk(P)||!Array.isArray(zonesSec))return 0;
  const B=base>0?base:P.max;
  let L=0;
  for(let i=0;i<5;i++){const s=+zonesSec[i];if(s>0)L+=s/3600*loadHrHour(LOAD_ZMID[i]*B,P)}
  return L;
}
/* What the watch's zones are percent of. A watch counts its zones against
   the maximum set ON THE WATCH, which is not the app's (the third highest
   seen, a typed value, the age formula). Read against the app's own, the
   owner's real history lost about a tenth of every zone Load (A3 audit, D1):
   his watch's zones sit on ≈199, the app's maximum was 174–192.
   So it is read off the watch's own records: on an activity whose zones
   cover its whole duration, the time-weighted mid-point of the zones is the
   average heart rate, so  base = average HR ÷ Σ(time × mid-point) / Σ time.
   The median of those of the 24 months up to the date, from at least 5 such
   activities; fewer: null, and the person's maximum stands as before. An
   estimate, recomputed from history every time, never stored. Recorded by
   this app over Bluetooth (source 'ble') or read from a file's trace ('file'):
   those zones are the app's own maximum already (ble-session.js,
   import-rides.js), so they never feed this and never use it. */
const LOAD_ZB={MIN:5,COVER:0.02,MIN_DUR:10,DAYS:730};
const loadZbOwn=a=>!!a&&a.source!=='ble'&&a.source!=='file';
function loadZoneBase(date){
  return stMemo('loadZoneBase',[date],function(){
    const all=stMemo('loadZoneBaseAll',[],function(){
      const out=[];
      (Array.isArray(ST.activities)?ST.activities:[]).forEach(function(a){
        if(!loadZbOwn(a)||!a.date||!(a.hr>0)||!(a.dur>=LOAD_ZB.MIN_DUR)||!Array.isArray(a.zones))return;
        let sum=0,mid=0;
        for(let i=0;i<5;i++){const s=+a.zones[i];if(s>0){sum+=s;mid+=s*LOAD_ZMID[i]}}
        if(!(sum>0)||Math.abs(sum-a.dur*60)>LOAD_ZB.COVER*a.dur*60)return;
        out.push({day:loadDiff('2000-01-01',a.date),v:a.hr/(mid/sum)});
      });
      return out.sort((x,y)=>x.v-y.v);                                   // sorted once; a date only picks out of it
    });
    const D=loadDiff('2000-01-01',date), v=[];
    for(let i=0;i<all.length;i++){const k=D-all[i].day;if(k>=0&&k<LOAD_ZB.DAYS)v.push(all[i].v)}
    const n=v.length;
    if(n<LOAD_ZB.MIN)return null;
    return n%2?v[(n-1)/2]:(v[n/2-1]+v[n/2])/2;
  });
}

/* ---------- one activity ---------- */
const loadEbike=a=>!!(a&&(a.ebike||/^e_bike/.test(a.gtype||'')));
const loadSportKey=type=>({bike:'bike',spin:'bike',run:'run',treadmill:'run',swim:'swim'})[type]||'all';
function loadGymK(rpe){
  if(!(rpe>0))return 1.0;
  return rpe<=5?0.7:rpe<=7?0.85:rpe<=8?1.0:1.15;
}
/* {load, src, est}. P = heart-rate anchors {rest,max,thr,sex,est}, T =
   thresholds {power, pace, css}; both default to what was in force on the
   activity's own date, so a threshold set today leaves yesterday alone. */
function loadOfAct(a,P,T){
  if(!a||!(a.dur>0))return LOAD_NONE();
  const d=a.date||today();
  if(P===undefined)P=hrOn(d,loadSportKey(a.type));
  if(T===undefined)T={power:thrAt('power','bike',d),pace:thrAt('pace','run',d),css:thrAt('css','swim',d)};
  T=T||{};
  const t=a.dur/60, eb=loadEbike(a), rpe=Math.round(+a.rpe);
  if(a.type==='strength')return{load:t*LOAD.GYM_HOUR*loadGymK(rpe),src:'time',est:true};
  const pw=a.np>0?a.np:a.pw;
  if((a.type==='bike'||a.type==='spin')&&!eb&&pw>0&&T.power>0)
    return{load:t*Math.pow(pw/T.power,2)*100,src:'power',est:false};
  if((a.type==='run'||a.type==='treadmill')&&a.dist>0&&T.pace>0&&!(a.elev>0&&a.elev/a.dist>LOAD.FLAT))
    return{load:t*Math.pow(a.dist*1000/(a.dur*60)/T.pace,2)*100,src:'pace',est:false};
  if(a.type==='swim'&&a.dist>0&&T.css>0)
    return{load:t*Math.pow(a.dist*1000/(a.dur*60)/T.css,3)*100,src:'pace',est:false};
  if(loadHrOk(P)){
    if(Array.isArray(a.zones)&&a.zones.some(z=>z>0))return{load:loadZones(a.zones,a.dur,P,loadZbOwn(a)?loadZoneBase(d):null),src:'zones',est:!!P.est};
    if(a.hr>0)return{load:loadHr(a.dur,a.hr,P),src:'hr',est:!!P.est};
  }
  if(!eb&&rpe>=1&&rpe<=10)return{load:t*LOAD.RPE_RATE[rpe],src:'rpe',est:false};
  return LOAD_NONE();
}

/* ---------- a logged gym session (2.2) ---------- */
function loadKindOf(ex){
  if(!ex||!ex.t)return LOAD.KIND.other;
  if(ex.t==='isolation')return LOAD.KIND.isolation;
  if(ex.t!=='compound')return LOAD.KIND.other;
  return (ex.pri||[]).some(m=>LOAD_LOWER.indexOf(m)>=0)?LOAD.KIND.lower:LOAD.KIND.compound;
}
/* One working set at this reserve (null: not known) of a movement of this kind. */
const loadSet=(rir,kind)=>LOAD.GYM_SET*(rir==null?1.0:LOAD.EFFORT[clamp(Math.round(rir),0,5)])*kind;
/* A program day not done yet: the sets the week plans, at the week's own target reserve. */
function loadOfPlanDay(m,w,d){
  const slots=m&&m.days&&m.days[d]&&m.days[d].slots; if(!slots)return null;
  return slots.reduce(function(a,sl,si){
    const r=targetRIR(m,w,sl.exId);
    return a+(+plannedSets(m,d,si,w)||0)*loadSet(isFinite(r)?r:null,loadKindOf(exById(sl.exId)));
  },0);
}
/* {load, sets, rated}. An unrated set takes the plan week's target RIR;
   outside a plan it counts as RIR 2 (×1.00). The treadmill of the workout is
   no set: it is counted as the run it is, by sessCardioLoad (Ivan, 27 Dec). */
function loadOfSession(sess){
  const m=sess&&sess.mesoId&&Array.isArray(ST.mesos)?ST.mesos.find(x=>x&&x.id===sess.mesoId):null;
  let load=0,sets=0,rated=0;
  ((sess&&sess.entries)||[]).forEach(function(en){
    if(exTrack(exById(en.exId))==='dist')return;
    const kind=loadKindOf(exById(en.exId));
    workSets(en).forEach(function(s){
      let r=setRIR(s);
      if(r!=null)rated++;
      else if(m){r=targetRIR(m,sess.week||1,en.exId);if(!isFinite(r))r=null}
      load+=loadSet(r,kind); sets++;
    });
  });
  return{load:load,sets:sets,rated:rated};
}

/* The cardio blocks of a workout, by sport, as any run or ride is counted: [[sport, load]]. A block the watch
   recorded too is that record's; one nothing measured has no load, like any other run. */
const sessCardioLoad=sess=>sessBlocks(sess).filter(b=>!b.seen).map(b=>[actSport(b.type),loadOfAct(b).load]).filter(x=>x[1]!=null&&isFinite(x[1]));
/* The whole workout: its sets and its cardio. */
const loadOfWorkout=sess=>loadOfSession(sess).load+sessCardioLoad(sess).reduce((n,x)=>n+x[1],0);

/* ---------- days ---------- */
const loadDiff=(a,b)=>Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/864e5);
/* {[date]:{total, bySport:{gym,run,bike,swim,other}}} for the days that have
   any load, from and to inclusive. A session imported twice (the same Hevy
   id, the same outside id, or the same start) counts once; a watch's
   strength session on a day the logger has one is that session. */
function loadDays(from,to){
  const out={}, put=(d,sp,L)=>{if(L==null||!isFinite(L))return;const o=out[d]||(out[d]={total:0,bySport:{}});
    o.total+=L; o.bySport[sp]=(o.bySport[sp]||0)+L};
  const seen={}, gymDay={};
  (Array.isArray(ST.sessions)?ST.sessions:[]).forEach(function(s){
    if(!s||!s.date||s.date<from||s.date>to)return;
    const keys=[s.hevy&&'h:'+s.hevy,s.ext&&'e:'+s.ext,s.started&&'t:'+s.started].filter(Boolean);
    if(keys.some(k=>seen[k]))return;
    keys.forEach(k=>{seen[k]=1});
    gymDay[s.date]=1;
    put(s.date,'gym',stMemoOf('loadOfSession',s,function(){return loadOfSession(s)}).load);   // once per record per state (core/store.js)
    stMemoOf('sessCardioLoad',s,function(){return sessCardioLoad(s)}).forEach(x=>put(s.date,x[0],x[1]));
  });
  const seenA={};
  (Array.isArray(ST.activities)?ST.activities:[]).forEach(function(a){
    if(!a||!a.date||a.date<from||a.date>to)return;
    if(a.type==='strength'&&gymDay[a.date])return;
    const k=a.ext?'e:'+a.ext:(a.t?'t:'+a.date+a.t+a.type:'i:'+a.id);
    if(seenA[k])return; seenA[k]=1;
    put(a.date,actSport(a.type),stMemoOf('loadOfAct',a,function(){return loadOfAct(a)}).load);
  });
  return out;
}
function loadFirstDay(){
  let f=null;
  const see=d=>{if(d&&(!f||d<f))f=d};
  (Array.isArray(ST.sessions)?ST.sessions:[]).forEach(s=>s&&see(s.date));
  (Array.isArray(ST.activities)?ST.activities:[]).forEach(a=>a&&see(a.date));
  return f;
}

/* ---------- Fitness, Fatigue, Form (2.4) ---------- */
function loadForm(fit,fat){
  const form=fit-fat;
  return{form:form,pct:form/Math.max(fit,LOAD.FORM_FLOOR)};
}
/* Bounds belong to the calmer word: −10 % is steady, −30 % is building. */
function loadWord(pct){
  if(pct==null||!isFinite(pct))return null;
  return pct>0.05?'fresh':pct>=-0.10?'steady':pct>=-0.30?'building':'tired';
}
/* Every day from the first day of this sport's history to `to`, each with
   its load, the end-of-day Fitness and Fatigue, and the morning's Form.
   ahead: load still planned, by day (calPlannedLoad), added to what was done. */
function loadRun(to,sport,ahead){
  /* asked several times for one drawing (the tiles, the series, the state): kept until the next change (core/store.js) */
  return ahead?loadRunCalc(to,sport,ahead):stMemo('loadRun',[to,sport||'all'],function(){return loadRunCalc(to,sport)});
}
function loadRunCalc(to,sport,ahead){
  const first=loadFirstDay(), rows=[];
  if(!first||first>to)return{rows:rows,first:null};
  const days=loadDays(first,to), kF=1-Math.exp(-1/LOAD.TAU_FIT), kT=1-Math.exp(-1/LOAD.TAU_FAT);
  const part=o=>!o?0:sport&&sport!=='all'?(o.bySport[sport]||0):o.total;
  const of=d=>part(days[d])+(ahead?part(ahead[d]):0);
  let start=null;
  for(let d=first;d<=to;d=addDays(d,1))if(of(d)>0){start=d;break}
  if(!start)return{rows:rows,first:null};
  /* Both averages start from nothing on the first day with load, so read
     plainly they describe the history as if every day before it had been a
     rest day: at a steady load Form was −60 % on day 42 and "building" until
     day 101 (A3 audit, D3). Each is divided by the weight the history has had
     so far, 1 − (1 − k)^n after n days — the correction of an exponential
     average that starts at zero (Kingma & Ba 2015, §3) — which makes it the
     weighted average of the loads actually seen. A constant load reads Form 0;
     after a few months the correction is gone (under 0.1 % at 300 days). */
  const cF=n=>n>0?1-Math.pow(1-kF,n):1, cT=n=>n>0?1-Math.pow(1-kT,n):1;
  let F=0,T=0,n=0;
  for(let d=start;d<=to;d=addDays(d,1)){
    const L=of(d), m=n;
    const F0=F/cF(m), T0=T/cT(m);
    F=F+(L-F)*kF; T=T+(L-T)*kT; n++;
    rows.push({date:d,load:L,F0:F0,T0:T0,F:F/cF(n),T:T/cT(n),n:loadDiff(start,d)+1});
  }
  return{rows:rows,first:start};
}
function loadRow(r){
  const fit=r.n>=LOAD.NEED_FIT, f=loadForm(r.F0,r.T0);
  return{date:r.date,load:r.load,
    fitness:fit?r.F:null, fatigue:r.n>=LOAD.NEED_FAT?r.T:null,
    /* the morning's, which form is the difference of */
    fit0:fit?r.F0:null, fat0:r.n>=LOAD.NEED_FAT?r.T0:null,
    form:fit?f.form:null, formPct:fit?f.pct:null, word:fit?loadWord(f.pct):null};
}
/* [{date, load, fitness, fatigue, form, formPct, word}] for from…to. */
function loadSeries(from,to,sport){
  const run=loadRun(to,sport), by={};
  run.rows.forEach(r=>{by[r.date]=r});
  const out=[];
  for(let d=from;d<=to;d=addDays(d,1))
    out.push(by[d]?loadRow(by[d]):{date:d,load:0,fitness:null,fatigue:null,fit0:null,fat0:null,form:null,formPct:null,word:null});
  return out;
}
/* The morning of `date`: Fitness and Fatigue as yesterday ended, before
   today's training. ready says how many days of history there are. */
function loadState(date,sport){
  date=date||today();
  const run=loadRun(date,sport), r=run.rows[run.rows.length-1];
  let load7=0;
  run.rows.forEach(x=>{if(loadDiff(x.date,date)<7)load7+=x.load});
  if(!r)return{load7:0,fitness:null,fatigue:null,form:null,formPct:null,word:null,ready:{days:0,need:LOAD.NEED_FIT}};
  const fit=r.n>=LOAD.NEED_FIT, f=loadForm(r.F0,r.T0);
  return{load7:load7,
    fitness:fit?r.F0:null, fatigue:r.n>=LOAD.NEED_FAT?r.T0:null,
    form:fit?f.form:null, formPct:fit?f.pct:null, word:fit?loadWord(f.pct):null,
    ready:{days:r.n,need:LOAD.NEED_FIT}};
}

/* What the plan makes of it: today…to, {rows:[a row of loadSeries + {known}], until}. Today is what was done plus what is
   still planned. known: false on a day with a workout whose load nobody can tell; it adds nothing rather than a guess.
   until: the last day anything is planned (null: nothing) — past it the rows only say what rest would do. The days
   behind are never touched, and a history too short to show a number is not made long enough by days to come. */
function loadForecast(to,sport){
  const now=today(), all=!sport||sport==='all', ahead=to>=now?calPlannedLoad(now,to):{};
  const mine=o=>all||o.bySport[sport]!=null||!!o.unknown[sport];
  const until=Object.keys(ahead).filter(d=>mine(ahead[d])).sort().pop()||null;
  const have=loadRun(now,sport).rows.slice(-1)[0], n=have?have.n:0, rows=[];
  loadRun(to,sport,ahead).rows.forEach(function(r){
    if(r.date<now)return;
    const o=ahead[r.date], x=loadRow(r);
    if(n<LOAD.NEED_FIT)x.fitness=x.fit0=x.form=x.formPct=x.word=null;
    if(n<LOAD.NEED_FAT)x.fatigue=x.fat0=null;
    x.known=!o||(all?o.known:!o.unknown[sport]);
    rows.push(x);
  });
  return{rows:rows,until:until};
}

/* ---------- warnings (L9), with the numbers behind them ----------
   ramp   this week > 1.5 × the mean of the four before it, that mean ≥ 100
   tired  Form % under −30 % on at least 5 of the last 7 mornings
   break  10 days or more with no load: Fitness then and now, and the usual
          week, of which the first week back should be at most 70 %
   Silent before 42 days of history. Descriptions of load, not a forecast. */
function loadWarnings(date){
  date=date||today();
  const rows=loadRun(date).rows, n=rows.length;
  if(!n||rows[n-1].n<LOAD.NEED_FIT)return[];
  const out=[], at=i=>i>=0&&i<n?rows[i].load:0, wk=end=>{let s=0;for(let i=end-6;i<=end;i++)s+=at(i);return s};
  const week=wk(n-1), mean=(wk(n-8)+wk(n-15)+wk(n-22)+wk(n-29))/4;
  if(mean>=100&&week>1.5*mean)out.push({code:'ramp',nums:{week:week,mean:mean,ratio:week/mean}});
  let low=0;
  for(let i=n-7;i<n;i++)if(i>=0&&loadForm(rows[i].F0,rows[i].T0).pct<-0.30)low++;
  if(low>=5)out.push({code:'tired',nums:{days:low,of:7,formPct:loadForm(rows[n-1].F0,rows[n-1].T0).pct}});
  let last=-1;
  for(let i=n-1;i>=0;i--)if(rows[i].load>0){last=i;break}
  const gap=n-1-last;
  if(last>=0&&gap>=10){
    let s=0;for(let i=last-27;i<=last;i++)s+=at(i);
    const usual=s/4;
    out.push({code:'break',nums:{days:gap,fitBefore:rows[last].F,fitNow:rows[n-1].F0,usual:usual,cap:0.7*usual}});
  }
  return out;
}
