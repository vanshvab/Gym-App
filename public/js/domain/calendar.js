/* OVERHUMAN — the training calendar: what is planned, and what was done of it
   Layer rule: files under domain/ never touch the DOM. Nothing on a screen uses this yet.

   Spec: docs/redesign/calendar.md (2, 3.1, 4.1–4.4, 7) and docs/team/specs/bike.md 2.8 (pause and shift).

   Stored is only what a person decided (ST.cal, each entry with its `at`; the sync takes the newer one whole):
     ST.cal[id] = {id, at, off, date, t, sport, sub, src:'free'|'stw'|'meso', kind, dur, dist, zone, name, stw, steps,
                   meso, note, ser, skip, fact, by, prep, stages}
   A start (kind 'race') may have `stages`: [{date, t, dur, dist}] for an event of several days; then dur and dist are the
   totals. One stage may cross midnight or last over a day (a non-stop 100-mile run, an 18-hour ride). Read through
   calStages / calRaceEnd, never off the entry.
   Every field is always there: an empty one is '', null or false. An entry is never removed, only switched off.
   A structured workout is kept as a copy of its steps: last month's plan stays what it was when the library changes.
   Everything else — done, partly, missed, which workout belongs to which plan, the load of a day — is worked out from
   the history on every read and never written.

   What of it goes to a watch: domain/watch-workout.js. Not here yet: the day's carbohydrates (calendar.md K5). */

/* Under half of the plan does not count as it; 80–120 % is done (load-model.md 2.6). A weekly series is at most half a
   year; load per hour is read off six weeks; a race week is the race day and the six before it. @source S279 */
const CAL={PART:0.5,DONE:0.8,OVER:1.2,SER_MAX:26,WEEKS:6,RACE_WEEK:7};
const CAL_SPORTS=['gym','bike','run','swim','other'];
const CAL_KINDS=['easy','tempo','int','long','rec','test','race'];
const calDay=d=>/^\d{4}-\d\d-\d\d$/.test(d||'')&&addDays(d,0)===d;

/* ---------- the entries ---------- */
const calAll=()=>{const o=ST.cal&&typeof ST.cal==='object'?ST.cal:{};return Object.keys(o).map(k=>o[k]).filter(x=>x&&typeof x==='object')};
/* In the order of the days; within a day by time, entries with no time last. */
const calOrder=(a,b)=>a.date<b.date?-1:a.date>b.date?1:(a.t==null?1440:a.t)-(b.t==null?1440:b.t)||(a.id<b.id?-1:a.id>b.id?1:0);
/* Read once per state (stMemo): every day of a month asks for its own entries, and a plan may hold years of them. */
const calIdx=()=>stMemo('calIdx',[],function(){
  const list=calAll().filter(x=>!x.off&&calDay(x.date)).sort(calOrder), day={}, hand={};
  list.forEach(x=>{(day[x.date]=day[x.date]||[]).push(x);if(x.fact)hand[x.fact.k+':'+x.fact.id]=x.date});
  return{list:list,day:day,hand:hand,far:list.filter(x=>x.fact||x.src==='meso')};
});
const calList=()=>calIdx().list.slice();
const calGet=id=>{const x=ST.cal&&ST.cal[id];return x&&!x.off?x:null};
/* One write for everything: whole, stamped, later than what it replaces. An entry of a preparation plan (domain/prep.js)
   is told "changed by hand" by a stamp well past the plan's own (made + rev); a minute over `made` holds that even on a
   phone whose clock is behind the one the plan was made on. */
function calWrite(list){
  if(!ST.cal||typeof ST.cal!=='object'||Array.isArray(ST.cal))ST.cal={};
  list.forEach(function(x){
    const old=ST.cal[x.id], plan=x.prep&&ST.prep&&ST.prep[x.prep.id];
    ST.cal[x.id]=Object.assign({},x,{at:Math.max(stampAt(),(old&&old.at||0)+1,plan?plan.made+6e4:0)})});
  save();
  return list.map(x=>ST.cal[x.id]);
}
/* A whole entry from what was chosen, or null when it is not one. w: a workout of the builder or a template. */
function calEntry(p,w){
  if(!p||!calDay(p.date))return null;
  const num=v=>typeof v==='number'&&isFinite(v)&&v>0?v:null;
  const e={id:p.id||uid(),at:0,off:false,date:p.date,t:Number.isInteger(p.t)&&p.t>=0&&p.t<1440?p.t:null,
    sport:p.sport||'',sub:p.sub||'',src:'free',kind:'',dur:null,dist:null,zone:null,name:String(p.name||''),stw:'',steps:null,meso:null,
    note:String(p.note||''),ser:p.ser||'',skip:false,fact:null,by:p.by||null,prep:null,stages:null};
  if(w){
    if(stwCheck(w).length)return null;
    return Object.assign(e,{src:'stw',sport:w.sport,stw:w.tpl&&!stwList().some(y=>y.id===w.id)?'tpl:'+w.tpl:w.id||'',steps:JSON.parse(JSON.stringify(w.steps)),name:e.name||w.name||''});
  }
  if(p.meso){
    const m=p.meso; if(!m.id||!(m.w>=1)||!(m.d>=0))return null;
    /* One gym day has one entry, whichever phone fixed its date: the newer decision wins. */
    return Object.assign(e,{id:'m:'+m.id+':'+m.w+':'+m.d,src:'meso',sport:'gym',meso:{id:m.id,w:m.w,d:m.d}});
  }
  if(CAL_SPORTS.indexOf(e.sport)<0||(p.kind&&CAL_KINDS.indexOf(p.kind)<0))return null;
  /* a start keeps how it is run: 'main', 'second' or 'train' (domain/season.js) */
  const pr=p.kind==='race'&&['main','second','train'].indexOf(p.prio)>=0?{prio:p.prio}:{}, st=p.kind==='race'?calStagesOf(p.date,p.stages):null;
  if(st&&st.length>1)return Object.assign(e,{kind:'race',stages:st,dur:st.reduce((a,x)=>a+(x.dur||0),0)||null,dist:Math.round(st.reduce((a,x)=>a+(x.dist||0),0)*100)/100||null,zone:null},pr);
  return Object.assign(e,{kind:p.kind||'easy',dur:num(p.dur),dist:num(p.dist),zone:p.zone>=1&&p.zone<=5?p.zone:null},pr);
}
/* ---------- a start of several days ---------- */
/* Stages as they may be stored: each on its own date from the first one on, in order, each with minutes or km. */
function calStagesOf(first,l){
  if(!Array.isArray(l)||!calDay(first))return null;
  const num=v=>typeof v==='number'&&isFinite(v)&&v>0?v:null, out=[];
  l.forEach(function(s){
    if(!s||!calDay(s.date)||s.date<first||out.length&&s.date<=out[out.length-1].date)return;
    const x={date:s.date,t:Number.isInteger(s.t)&&s.t>=0&&s.t<1440?s.t:null,dur:num(s.dur),dist:num(s.dist)};
    if(x.dur||x.dist)out.push(x);
  });
  return out.length&&out[0].date===first?out:null;
}
/* The parts of a start: its stages, or the start itself as one. t null is read as CAL_T0. @source S960 */
const CAL_T0=480;
const calStages=x=>{if(!x)return[];const l=Array.isArray(x.stages)&&x.stages.length>1?x.stages:[{date:x.date,t:x.t,dur:x.dur,dist:x.dist}];return l.map(s=>({date:s.date,t:s.t==null?null:s.t,dur:s.dur||null,dist:s.dist||null}))};
/* When the last part ends: {date, min} — "the day after" and the days of rest count from this date. Minutes unknown:
   the part ends on its own day. */
function calRaceEnd(x){
  const l=calStages(x), s=l[l.length-1]; if(!s)return null;
  const m=(s.t==null?CAL_T0:s.t)+(s.dur||0), d=Math.floor(m/1440);
  return{date:addDays(s.date,d),min:m-d*1440};
}
/* A day already behind is not a plan: it is logged, not planned. */
function calPut(p,w){
  const e=calEntry(p,w); if(!e||e.date<today())return null;
  return calWrite([e])[0];
}
/* The same workout every week, each week an entry of its own under one `ser`. */
function calSeries(p,weeks,w){
  const n=clamp(Math.round(+weeks||0),1,CAL.SER_MAX), ser=uid(), first=calEntry(Object.assign({},p,{ser:ser,meso:null}),w);
  if(!first||first.date<today())return[];
  return calWrite(Array.from({length:n},(_,i)=>Object.assign(JSON.parse(JSON.stringify(first)),{id:i?uid():first.id,date:addDays(first.date,7*i)})));
}
const calSet=(id,patch)=>{const x=calGet(id);return x?calWrite([Object.assign({},x,patch)])[0]:null};
const calMove=(id,date,t)=>calDay(date)&&date>=today()?calSet(id,t===undefined?{date:date}:{date:date,t:t}):null;
const calSkip=(id,on)=>calSet(id,{skip:!!on});
const calOff=id=>calSet(id,{off:true});
/* Which workout this plan was: {k:'act'|'sess', id}, false for none of them, null for the rule to say. */
const calFact=(id,fact)=>calSet(id,{fact:fact&&fact.id?{k:fact.k==='sess'?'sess':'act',id:fact.id}:fact===false?false:null});
/* This one and the later ones of its series. A new date moves each by the same number of days. */
function calSerSet(id,patch){
  const x=calGet(id); if(!x)return[];
  const by=patch.date&&calDay(patch.date)?loadDiff(x.date,patch.date):0, p=Object.assign({},patch); delete p.date;
  const list=x.ser?calList().filter(y=>y.ser===x.ser&&y.date>=x.date&&!y.skip):[x];
  return calWrite(list.map(y=>Object.assign({},y,p,by?{date:addDays(y.date,by)}:{})));
}

/* ---------- how much is planned ---------- */
/* What was done, each workout once: {k, id, date, sport, rec, t}, by its day, by its id and by its gym day. */
const calDone=()=>stMemo('calDone',[],function(){
  const r={day:{},id:{},gym:{}}, seen={}, put=f=>{(r.day[f.date]=r.day[f.date]||[]).push(f);r.id[f.k+':'+f.id]=f};
  (ST.sessions||[]).forEach(function(s){
    if(!s||!s.date)return;
    const w=s.started?new Date(s.started):null, f={k:'sess',id:s.id,date:s.date,sport:'gym',rec:s,t:w&&isFinite(w)?w.getHours()*60+w.getMinutes():null};
    put(f);const g=s.mesoId+':'+s.week+':'+s.dayIdx;if(s.mesoId&&!r.gym[g])r.gym[g]=f;
  });
  const gymDay={};Object.keys(r.day).forEach(d=>{gymDay[d]=1});
  (ST.activities||[]).forEach(function(a){
    if(!a||!a.date||(a.type==='strength'&&gymDay[a.date]))return;      // the watch's record of a logged session
    const key=a.ext?'e:'+a.ext:a.t?'t:'+a.date+a.t+a.type:'i:'+a.id; if(seen[key])return; seen[key]=1;
    const h=/^(\d\d):(\d\d)/.exec(a.t||'');
    put({k:'act',id:a.id,date:a.date,sport:actSport(a.type),rec:a,t:h?+h[1]*60+ +h[2]:null});
  });
  return r;
});
const calFacts=(from,to)=>{const d=calDone().day;return[].concat(...Object.keys(d).filter(k=>k>=from&&k<=to).sort().map(k=>d[k]))};
/* The Sport section an entry belongs to: an added sport (padel, yoga, …) is `sub` of a plan and the name a workout carries;
   what no added sport claims stays in Other. */
const calModeOf=i=>{const x=i.plan;if(x)return x.sport==='other'&&x.sub&&smoAdded(x.sub)?x.sub:x.sport;return i.fact.k==='act'&&i.fact.sport==='other'?smoOfAct(i.fact.rec):i.fact.sport};
const calFactSize=f=>stMemoOf('calFactSize',f.rec,function(){
  const a=f.rec; if(f.k==='mind')return{min:a.dur>0?+a.dur:null,load:null,dist:null};
  if(f.k==='sess')return{min:a.durationMin>0?+a.durationMin:null,load:loadOfWorkout(a)||null,dist:null};
  return{min:a.dur>0?+a.dur:null,load:loadOfAct(a).load,dist:a.dist>0?+a.dist:null};
});
/* Load per hour of this sport over the last six weeks, the middle one; null with no history. */
const calRate=sport=>stMemo('calRate',[sport,today()],function(){
  const v=calFacts(addDays(today(),-7*CAL.WEEKS),today()).filter(f=>f.sport===sport).map(calFactSize)
    .filter(s=>s.min>0&&s.load>0).map(s=>s.load/s.min*60).sort((a,b)=>a-b), n=v.length;
  return n?n%2?v[(n-1)/2]:(v[n/2-1]+v[n/2])/2:null;
});
/* {min, load, dist, from?}: null where it cannot be known, never a guess. */
function calPlan(x){
  return stMemoOf('calPlan',x,function(){
    if(x.src==='stw'){
      const q=stwTotals({sport:x.sport,steps:x.steps},x.date), min=q.unknown?null:q.sec/60;
      /* a swim's drills, kick and pull are swum by feel, so their time is the plan's own (domain/swim-drills.js): the minutes
         of the plan, and what is not aimed at a pace counts as the easy swim of zone 2, as a swim with no steps always did. A
         hard swim by feel stays unknown, and one with a rest at the wall has no load, as before it had drills. */
      if(q.unknown&&x.dur>0&&x.sport==='swim'&&swdIn(x.steps)&&(x.kind==='easy'||q.sec>q.openSec)){const aimed=q.sec-q.openSec, g=stwZoneTgt('css',2);
        return{min:x.dur,load:q.load==null||x.kind!=='easy'&&q.open?null:q.load+Math.max(0,x.dur*60-aimed)/3600*Math.pow(stwF(g),3)*100,dist:q.m>0?q.m/1000:null}}
      return{min:min,load:q.open||q.unknown?null:q.load,dist:q.m>0&&!q.laps?q.m/1000:null,from:q.laps&&q.sec>0?q.sec/60:null};   // from: what is known of a workout with a step until Lap
    }
    if(x.src==='meso')return{min:null,load:loadOfPlanDay((ST.mesos||[]).find(m=>m&&m.id===x.meso.id),x.meso.w,x.meso.d),dist:null};
    const m=({bike:'power',run:'pace',swim:'css'})[x.sport], g=x.zone&&m?stwZoneTgt(m,x.zone):null;
    let rate=null;
    if(g)rate=Math.pow(stwF(g),x.sport==='swim'?3:2)*100; else rate=calRate(x.sport);
    return{min:x.dur,load:x.dur&&rate!=null?x.dur/60*rate:null,dist:x.dist};
  });
}
/* 'easy' | 'hard' | 'long', by the day's own bounds (FUEL): what a shift gives up first. */
function calHard(x){
  if(x.src==='free'){if(x.kind==='long')return'long';return x.kind==='easy'||x.kind==='rec'?'easy':'hard'}
  if(x.src==='meso')return'hard';
  const p=calPlan(x);
  /* a step until Lap leaves no time and no load to read it by, so by what the steps ask for */
  if(p.min==null&&x.src==='stw'&&stwFlat(x.steps).some(s=>s.dur.t==='lap'))return stwFlat(x.steps).some(s=>s.tgt&&zoneOf(STW_ZKIND[s.tgt.m],stwF(s.tgt))>=4)?'hard':p.from>=FUEL.END_HARD?'long':'easy';
  if(p.min!=null&&p.load!=null&&p.load/p.min*60>=FUEL.HARD_PER_H)return'hard';
  return p.min>=FUEL.END_HARD?'long':'easy';
}

/* ---------- plan and done ---------- */
/* How much of the plan was done: by load, else by time, else by distance; null when nothing can be compared. */
function calShare(x,f){
  const p=calPlan(x), d=calFactSize(f);
  for(const k of['load','min','dist'])if(p[k]>0&&d[k]>0)return d[k]/p[k];
  return null;
}
/* {by:{planId:{fact, share}|{ask:[facts]}}, loose:[facts no plan claims]} for a day. One workout answers one plan, of the
   same sport on the same day, the nearest in time. Two that fit equally well are asked about, never guessed. */
function calLink(date){
  return stMemo('calLink',[date],function(){
    const by={}, I=calIdx(), F=calDone(), plans=I.day[date]||[], facts=F.day[date]||[], used={};
    const key=f=>f.k+':'+f.id, take=(x,f)=>{by[x.id]={fact:f,share:x.src==='meso'?null:calShare(x,f)};used[key(f)]=1};
    plans.forEach(function(x){
      const f=x.fact?F.id[x.fact.k+':'+x.fact.id]:x.src==='meso'&&x.fact!==false?F.gym[x.meso.id+':'+x.meso.w+':'+x.meso.d]:null;
      if(f)take(x,f);
    });
    /* A workout claimed by hand for another day's plan is not free here. */
    facts.forEach(f=>{const d=I.hand[key(f)];if(d&&d!==date)used[key(f)]=1});
    const open=x=>!by[x.id]&&x.fact==null&&x.src!=='meso'&&!x.skip, fits=(x,f)=>!used[key(f)]&&f.sport===x.sport&&(!x.sub||smoNamed(f.rec)===x.sub)&&!((calShare(x,f)||1)<CAL.PART);
    for(;;){
      const pairs=[];
      plans.filter(open).forEach(x=>facts.forEach(f=>{if(fits(x,f))pairs.push({x,f,d:x.t!=null&&f.t!=null?Math.abs(x.t-f.t):1440})}));
      if(!pairs.length)break;
      const d=Math.min(...pairs.map(p=>p.d)), near=pairs.filter(p=>p.d===d), p=near[0];
      const same=near.filter(q=>q!==p&&(q.x===p.x||q.f===p.f));
      if(!same.length){take(p.x,p.f);continue}
      const xs=[...new Set([p].concat(same).map(q=>q.x))];
      xs.forEach(x=>{by[x.id]={ask:[...new Set(near.filter(q=>q.x===x).map(q=>q.f))]}});
    }
    const asked={};Object.keys(by).forEach(k=>(by[k].ask||[]).forEach(f=>{asked[key(f)]=1}));
    return{by:by,loose:facts.filter(f=>!used[key(f)]&&!asked[key(f)])};
  });
}
/* The entry of the calendar a workout is the doing of, or null. One linked by hand may stand on another day. */
function calOfAct(a){
  const d=calIdx().hand['act:'+a.id]||a.date, by=calLink(d).by, id=Object.keys(by).find(k=>by[k].fact&&by[k].fact.k==='act'&&by[k].fact.id===a.id);
  return id?calGet(id):null;
}
/* 'skipped' | 'ask' | 'done' | 'partial' | 'more' | 'planned' | 'today' | 'missed' */
function calStatus(x){
  if(x.skip)return'skipped';
  const l=calLink(x.date).by[x.id];
  if(l&&l.ask)return'ask';
  if(l&&l.fact){const s=l.share;return s==null?'done':s<CAL.DONE?'partial':s>CAL.OVER?'more':'done'}
  return x.date>today()?'planned':x.date===today()?'today':'missed';
}
/* ---------- the gym program over the days (calendar.md 4.5) ---------- */
/* The days of program m that are still to be trained, on the dates they are likely to fall: [{date, w, d}] up to `to`.
   Never stored: a day missed simply moves on to the next usual one, as in the app itself.
     a date is free when it is a usual weekday, or marked as training by hand, and holds no gym workout done or planned;
     a day marked as rest never is;
     first the open days of the week in progress, the one the app recommends now before the others, then week by week in
     the program's order, the deload included; a program with no end is laid out for this week and the next;
     a day the person put on a date stays there, and a later week waits for it. Put on a date and missed, it is open
     again: the program does not move on without it. */
function calGymForecast(m,to,now){
  now=now||Date.now();
  const t=iso(new Date(now));
  if(!m||!m.active||!(m.days||[]).length||mesoFinished(m)||isEnded(m)||!(to>=t))return[];
  return stMemo('calGymForecast',[m.id,t,to,Math.floor(now/36e5)],function(){
    const w0=mesoWeek(m), end=m.plain?w0+1:totalWeeks(m), usual=weekUsualDays(m.days.length), I=calIdx(), F=calDone(), pin={}, out=[];
    I.list.forEach(x=>{if(x.src==='meso'&&x.meso.id===m.id&&(x.date>=t||x.skip))pin[x.meso.w+':'+x.meso.d]=x});
    const free=function(d){
      const mark=planMark(d);
      return(mark===null?usual.indexOf(wdOf(d))>=0:mark)&&!(F.day[d]||[]).some(f=>f.sport==='gym')&&!(I.day[d]||[]).some(x=>x.sport==='gym'&&!x.skip);
    };
    const legsShut=typeof WKO_ON==='object'&&WKO_ON.cal&&typeof wkoRaceLegs==='function'&&typeof dayMuscles==='function'?function(d,date){const mus=wkoRaceLegs(date);return mus.length>0&&dayMuscles(m,d).some(k=>mus.indexOf(k)>=0)}:function(){return false};
    let at=t;
    for(let w=w0;w<=end&&at<=to;w++){
      /* The day chosen today leads only while it still stands for the date the gym day falls on: legs kept for a long or
         hard workout of today or tomorrow (weekRecDay's ahead) are no reason once the gym's next day comes after it.
         Found 29 Dec: a hard ride on Saturday sent Monday's leg day behind in the month's view. */
      let r0=w===w0?weekRecDay(m,w,now):null;
      /* asked of wkoAhead itself, not of the choice: kept legs can also undo a move that tiredness asked for, and then
         the choice names no reason at all */
      const ah0=r0&&typeof wkoAhead==='function'?wkoAhead():null;
      if(ah0){let f=at;while(f<=to&&!free(f))f=addDays(f,1);if(f>ah0.date)r0=weekRecDay(m,w,now,{noAhead:true})}
      const open=openDays(m,w), rec=r0?r0.day:-1;
      const line=open.filter(d=>!pin[w+':'+d]).sort((a,b)=>(b===rec)-(a===rec)||a-b);
      /* a day with legs is not laid on the day of a start or the day before it (domain/one-week.js wkoRaceLegs): a day
         without legs takes that date, or nothing does */
      const pool=line.slice();
      while(pool.length){
        while(at<=to&&!free(at))at=addDays(at,1);
        if(at>to)break;
        const k=pool.findIndex(d=>!legsShut(d,at));
        if(k<0){at=addDays(at,1);continue}
        out.push({date:at,w:w,d:pool[k]});pool.splice(k,1);at=addDays(at,1);
      }
      open.forEach(d=>{const x=pin[w+':'+d];if(x&&!x.skip&&x.date>=at)at=addDays(x.date,1)});
    }
    return out;
  });
}
/* The same days as entries of the calendar; est: the date is a guess, not a decision. */
const calGymAhead=to=>(ST.mesos||[]).filter(m=>m&&m.active).reduce((a,m)=>a.concat(calGymForecast(m,to).map(o=>(
  {id:'m:'+m.id+':'+o.w+':'+o.d,src:'meso',sport:'gym',date:o.date,t:null,skip:false,fact:null,est:true,meso:{id:m.id,w:o.w,d:o.d}}))),[]);

/* Every plan and every workout of the days, each once: [{date, t, plan, st, fact, ask}]. scope: a sport, or 'all'.
   st 'forecast': a gym day on the date it will likely fall. */
function calItems(from,to,scope){
  const out=[], all=!scope||scope==='all', plans=calList().filter(x=>x.date>=from&&x.date<=to), claimed={};
  plans.forEach(function(x){
    const l=calLink(x.date).by[x.id]||{};
    if(all||x.sport===scope)out.push({date:x.date,t:x.t,plan:x,st:calStatus(x),fact:l.fact||null,ask:l.ask||null});
  });
  if(all||scope==='gym')calGymAhead(to).forEach(x=>{if(x.date>=from)out.push({date:x.date,t:null,plan:x,st:'forecast',fact:null,ask:null})});
  /* Plans of other days may hold a workout of these: chosen by hand, or a gym day done on another date. */
  plans.concat(calIdx().far).forEach(function(x){const l=calLink(x.date).by[x.id];if(l&&l.fact)claimed[l.fact.k+':'+l.fact.id]=1;
    if(l&&l.ask)l.ask.forEach(f=>{claimed[f.k+':'+f.id]=1})});
  calFacts(from,to).forEach(function(f){
    if(!claimed[f.k+':'+f.id]&&(all||f.sport===scope))out.push({date:f.date,t:f.t,plan:null,st:'done',fact:f,ask:null});
  });
  return out.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:(a.t==null?1440:a.t)-(b.t==null?1440:b.t));
}
/* The load still ahead, day by day: {total, bySport, known, unknown:{sport: plans whose load is not known}}. What was
   skipped adds nothing. The gym days the program will likely fall on are in it. */
function calPlannedLoad(from,to){
  const out={}, now=today();
  calList().concat(calGymAhead(to)).forEach(function(x){
    if(x.date<from||x.date>to||x.date<now||x.skip)return;
    const l=x.est?null:calLink(x.date).by[x.id]; if(l&&(l.fact||l.ask))return;
    const o=out[x.date]||(out[x.date]={total:0,bySport:{},known:true,unknown:{}}), L=calPlan(x).load;
    if(L==null){o.known=false;o.unknown[x.sport]=(o.unknown[x.sport]||0)+1;return}
    o.total+=L;o.bySport[x.sport]=(o.bySport[x.sport]||0)+L;
  });
  return out;
}
/* A week, planned against done: {plan:{n,min,load,dist}, done:{…}, unknown} — unknown: plans whose load is not known.
   Only what the person planned: a gym day on a likely date is not a promise to be measured against. */
function calWeekSummary(ws,scope){
  const zero=()=>({n:0,min:0,load:0,dist:0}), r={plan:zero(),done:zero(),kept:{min:0,load:0},unknown:0,unread:0};
  const add=(o,s)=>{o.n++;o.min+=s.min||0;o.load+=s.load||0;o.dist+=s.dist||0};
  const facts={};
  calItems(ws,addDays(ws,6),scope).forEach(function(i){
    if(i.plan&&!i.plan.skip&&!i.plan.est){const p=calPlan(i.plan);add(r.plan,p);if(p.load==null)r.unknown++;
      /* how much of the plan was done: a workout nobody planned fills no bar, and one done twice as long fills only its own */
      if(i.fact){const f=calFactSize(i.fact);r.kept.min+=Math.min(f.min||0,p.min||0);r.kept.load+=Math.min(f.load||0,p.load||0)}}
    (i.fact?[i.fact]:i.ask||[]).forEach(f=>{const k=f.k+':'+f.id;if(!facts[k]){facts[k]=1;const s=calFactSize(f);add(r.done,s);if(s.load==null)r.unread++}});
  });
  return r;
}

/* ---------- illness, travel, a lost week (bike.md 2.8) ---------- */
/* What would happen, before it does. n days from `from`:
     'skip'   those days are left out, the rest keeps its dates;
     'shift'  everything not done yet moves n days later.
   A race never moves, nor its week, nor anything after it. Where the days before the race week run out, what no longer
   fits falls out, easy workouts first: a harder one takes the day of the latest easy one. A gym day the person put on a
   date stays. A workout of a plan to a start never moves either: its later weeks are not entries yet and would come on
   top of it. The ones in those days are left out, and the plan counts its weeks again (domain/start-plan.js). {move:[{id, from, to}], drop:[ids], race:id|null, next:{id, from, to}|null} */
function calPause(from,n,how){
  n=Math.round(+n||0);
  const r={from:from,n:n,how:how,move:[],drop:[],race:null,next:null}; if(!calDay(from)||from<today()||!(n>=1))return r;
  const ahead=calList().filter(x=>x.date>=from&&!x.skip&&x.src!=='meso'&&['planned','today'].indexOf(calStatus(x))>=0);
  const isRace=x=>x.src==='free'&&x.kind==='race', race=ahead.find(isRace)||null, last=addDays(from,n-1);
  if(race)r.race=race.id;
  if(how==='skip'){r.drop=ahead.filter(x=>x.date<=last&&!isRace(x)).map(x=>x.id)}
  else{
    const wall=race?addDays(race.date,1-CAL.RACE_WEEK):null, own=ahead.filter(x=>x.prep), list=ahead.filter(x=>!x.prep&&(!wall||x.date<wall));
    const fit=[], over=[];
    list.forEach(x=>{const to=addDays(x.date,n);(wall&&to>=wall?over:fit).push({id:x.id,from:x.date,to:to,x:x})});
    /* The harder ones that ran out of days, in their order, on the days of the latest easy ones. */
    const easy=fit.filter(f=>calHard(f.x)==='easy'), hard=over.filter(o=>calHard(o.x)!=='easy').slice(0,easy.length);
    const give=hard.length?easy.slice(-hard.length):[];
    give.forEach((e,i)=>{fit.splice(fit.indexOf(e),1,Object.assign({},hard[i],{to:e.to}))});
    r.drop=over.filter(o=>hard.indexOf(o)<0).concat(give,own.filter(x=>x.date<=last).map(x=>({id:x.id,from:x.date}))).sort((a,b)=>a.from<b.from?-1:a.from>b.from?1:0).map(o=>o.id);
    r.move=fit.map(f=>({id:f.id,from:f.from,to:f.to}));
  }
  const stay=ahead.filter(x=>r.drop.indexOf(x.id)<0).map(x=>r.move.find(m=>m.id===x.id)||{id:x.id,from:x.date,to:x.date});
  r.next=stay.sort((a,b)=>a.to<b.to?-1:a.to>b.to?1:0)[0]||null;
  return r;
}
/* Does what calPause showed. Returns what calUndo needs. */
function calPauseDo(p){
  const was=[], now=[];
  p.move.forEach(function(m){const x=calGet(m.id);if(x&&x.date===m.from){was.push(x);now.push(Object.assign({},x,{date:m.to}))}});
  p.drop.forEach(function(id){const x=calGet(id);if(x&&!x.skip){was.push(x);now.push(Object.assign({},x,{skip:true}))}});
  if(!now.length)return[];
  const done=calWrite(now);
  return was.map((x,i)=>({date:x.date,skip:x.skip,id:x.id,at:done[i].at}));
}
/* Dates and skips back as they were; an entry changed since keeps its change. */
function calUndo(list){
  const back=(list||[]).filter(u=>{const x=calGet(u.id);return x&&x.at===u.at}).map(u=>Object.assign({},calGet(u.id),{date:u.date,skip:u.skip}));
  return back.length?calWrite(back).length:0;
}
