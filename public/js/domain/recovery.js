/* OVERHUMAN — recovery, read over time
   The watch's nights and days (ST.daily) put next to everything else the app
   knows: strength sessions, cardio, food, the diet goal. Three things come
   out of it:
     recoverySummary   a period (week, month, three months) per metric: the
                       average, the change against the period before it, the
                       best and the worst day
     recoveryPatterns  what the numbers say when they are read together —
                       each finding with its figures, what it means, what to do
     recoveryFocus     which metric is the weakest now, so the advice on the
                       screen starts with it
   Layer rule: files under domain/ and core/ never touch the DOM.

   What every finding holds itself to (the same rules as domain/coach.js):
     - it is said only when the data is there: RCV_PAIRS days in each group
       that is compared, and a difference large enough to be more than noise.
       Too little data is silence, not a guess;
     - it carries its numbers, so the reader can check it;
     - a difference between two groups of days is a coincidence until shown
       otherwise, and the text says "after such days", never "because of".   */

const RCV_KEYS=['sleep','hrv','rhr','bb','stress','steps'];
/* Which way is better: +1 higher, −1 lower. */
const RCV_BETTER={sleep:1,hrv:1,rhr:-1,bb:1,stress:-1,steps:1};
const RCV_SPAN={day:1,week:7,month:30,q:90};
const RCV_PAIRS=5;                 // days in each group before two groups are compared  @source S161
const RCV_LOOK=90;                 // days a pattern is looked for in  @source S161
const RCV_USUAL_DAYS=28;           // the days a week's load is held against, all with history  @source S161
/* What a finding counts as more than noise, each named so it can be checked
   against its row (audit F21: about 40 of them were written inline). The
   readings themselves are judged by the one rule in domain/activities.js.
   @source S41 */
const RCV_MIN={
  heavy:1.2, heavyAbs:15,            // a week's Load 20 % and 15 points over the usual 4 weeks
  nightBb:8, nightHrv:0.05, nightRhr:2,   // short against full nights: Body Battery points, HRV share, bpm
  gain:1,                            // strength after long against short nights, percentage points
  bedShift:45, sleepShift:30,        // weekend bedtime later / sleep longer, minutes
  weekday:-7,                        // the lowest-HRV weekday under the rest, percent
  bedSpread:60,                      // bedtime spread, minutes (SD)
  foodKcal:300, foodHrv:0.05, foodSleep:25,   // food thirds apart, kcal; their HRV share and sleep minutes
  protein:1.6, proteinHrv:0.07,      // g per kg of trend weight (S01); HRV share
  stressX:8, stressSleep:25, stressHrv:0.05,  // stress thirds apart; their sleep minutes and HRV share
  stepsX:3000, stepsSleep:25, stepsHrv:0.05,  // steps thirds apart; their sleep minutes and HRV share
  worseBad:2                         // readings that got worse over 30 days before the finding is red
};
/* Steps a day: under 5,000 is a sedentary day, 7,500 and over somewhat active
   (Tudor-Locke 2013). @source S41 */
const RCV_STEPS_LOW=5000, RCV_STEPS_OK=7500;

/* The first day anything was trained or recorded: a session or an activity. */
function rcvFirstDay(){
  let f=null;
  const see=d=>{if(d&&(!f||d<f))f=d};
  (Array.isArray(ST.sessions)?ST.sessions:[]).forEach(s=>s&&see(s.date));
  (Array.isArray(ST.activities)?ST.activities:[]).forEach(a=>a&&see(a.date));
  return f;
}

/* One metric of one day as a plain number, or null. Sleep is minutes asleep,
   Body Battery is the value on waking. */
function rcvVal(date,k){
  const d=dayRead(date); if(!d)return null;
  const v=k==='sleep'?(d.sleep&&d.sleep.total):(k==='bb'?(d.bb&&d.bb.wake):d[k]);
  if(v==null||!isFinite(v))return null;
  if((k==='sleep'||k==='steps'||k==='hrv'||k==='rhr')&&!(v>0))return null;
  /* Steps and stress count the whole day: today's are a part of one (1,200
     steps at 9 am), so a week that ends today leaves them out (audit F13). */
  if((k==='steps'||k==='stress')&&date>=today())return null;
  return +v;
}
/* The days of [from,to] that have the metric. */
function rcvVals(k,from,to){
  const out=[];
  dailyDates().forEach(d=>{if(d<from||d>to)return;const v=rcvVal(d,k);if(v!=null)out.push({date:d,v:v})});
  return out;
}
function rcvMean(k,from,to,min){
  const v=rcvVals(k,from,to);
  return v.length>=(min||3)?avg(v.map(x=>x.v)):null;
}
/* The newest day with a night's reading on it: the periods are counted
   back from it, not from today — an archive imported a week ago still has a
   last week. */
function rcvAnchor(){
  const ds=dailyDates();
  for(let i=ds.length-1;i>=0;i--)if(['sleep','hrv','rhr','bb'].some(k=>rcvVal(ds[i],k)!=null))return ds[i];
  return null;
}
/* A period `off` steps back from the newest one, and the one before it. */
function recoveryPeriod(mode,off){
  const a=rcvAnchor(); if(!a)return null;
  const n=RCV_SPAN[mode]||1, to=addDays(a,-n*(off||0)), from=addDays(to,-(n-1));
  return{mode:mode,n:n,from:from,to:to,prevFrom:addDays(from,-n),prevTo:addDays(from,-1),first:dailyDates()[0],last:a};
}
/* Minutes as "7 h 5 min". */
function rcvHM(min){
  min=Math.round(min); const h=Math.floor(min/60), m=min%60;
  return h?(m?t('rcv.hm',{h:h,m:m}):t('rcv.hOnly',{h:h})):t('rcv.mOnly',{m:m});
}
const rcvDays=n=>t('rcv.days',{n:n});
const rcvPct=x=>(x>=0?'+':'−')+Math.abs(Math.round(x))+'%';
const rcvSign=(x,d)=>(x>=0?'+':'−')+coachN(Math.abs(x),d==null?0:d);
/* A change too small to call a change: ten minutes of sleep, 3% of HRV, one
   beat, three points of Body Battery, two of stress, 5% of steps. */
function rcvFlat(k,a,b){
  const d=Math.abs(a-b);
  if(k==='sleep')return d<10;
  if(k==='hrv')return d<b*0.03;
  if(k==='rhr')return d<1;
  if(k==='bb')return d<3;
  if(k==='stress')return d<2;
  return d<b*0.05;
}

/* ---------- a period, metric by metric ---------- */
function recoverySummary(mode,off){
  const P=recoveryPeriod(mode,off); if(!P)return null;
  const need=Math.max(3,Math.round(P.n*0.3)), M=[];
  RCV_KEYS.forEach(k=>{
    const cur=rcvVals(k,P.from,P.to); if(!cur.length)return;
    const by={}; cur.forEach(x=>{by[x.date]=x.v});
    const series=[]; for(let i=0;i<P.n;i++){const d=addDays(P.from,i);series.push({date:d,v:by[d]==null?null:by[d]})}
    const a=avg(cur.map(x=>x.v)), prev=cur.length>=Math.min(need,3)?rcvMean(k,P.prevFrom,P.prevTo,need):null;
    const sorted=cur.slice().sort((x,y)=>(y.v-x.v)*RCV_BETTER[k]);
    let dir=0, good=0;
    if(prev!=null&&!rcvFlat(k,a,prev)){
      dir=a>prev?1:-1; good=dir*RCV_BETTER[k];
      /* More sleep is better up to nine hours; past that it is only more. */
      if(k==='sleep'&&dir>0&&prev>=540)good=0;
    }
    M.push({k:k,avg:a,prev:prev,delta:prev==null?null:a-prev,pct:prev?(a-prev)/prev*100:null,dir:dir,good:good,
      days:cur.length,series:series,best:sorted[0],worst:sorted[sorted.length-1]});
  });
  return Object.assign({metrics:M},P);
}

/* ---------- training, day by day ----------
   A training day is a counted strength session, a strength session a watch
   recorded, or half an hour of cardio. A walk is not one, and neither is a
   ten-minute ride to work: called training, they would leave no rest days to
   compare with. */
function rcvTraining(from,to){
  const days={}, day=d=>days[d]||(days[d]={sets:0,st:0,ca:0});
  ST.sessions.forEach(s=>{
    if(s.date<from||s.date>to)return;
    const n=countSets([s]);
    if(sessionCounted(s))day(s.date).st++;
    if(n)day(s.date).sets+=n;
  });
  actsIn(from,addDays(to,1)).forEach(a=>{
    if(a.type==='strength'){day(a.date).st++;return}
    if(a.type!=='walk'&&(+a.dur||0)>=30)day(a.date).ca++;
  });
  const out={days:days,n:0,st:0,ca:0,sets:0};
  Object.keys(days).forEach(d=>{const x=days[d];out.sets+=x.sets;out.st+=x.st;out.ca+=x.ca;if(x.st||x.ca)out.n++});
  return out;
}
/* How a session went against the one before it: the mean change, in percent,
   of the best estimated single across the lifts both sessions hold. Deload
   weeks and recovery entries are easy on purpose and are left out. */
function rcvSessionGains(from,to){
  const last={}, out=[];
  ST.sessions.slice().sort((a,b)=>a.date<b.date?-1:(a.date>b.date?1:(a.started||0)-(b.started||0))).forEach(s=>{
    const mm=s.mesoId&&(ST.mesos||[]).find(x=>x.id===s.mesoId);
    if(mm&&isDeload(mm,s.week))return;
    const g=[];
    (s.entries||[]).forEach(en=>{
      if(en.rec)return;
      const ws=workSets(en); if(!ws.length)return;
      const ctx={exId:en.exId,date:s.date};
      const v=Math.max.apply(null,ws.map(x=>e1rm(loadIn(x,ctx),x.reps,0)));
      if(!(v>0))return;
      const p=last[en.exId];
      if(p&&dayGap(p.d,s.date)<=21)g.push(clamp((v/p.v-1)*100,-10,10));
      last[en.exId]={v:v,d:s.date};
    });
    if(g.length>=2&&s.date>=from&&s.date<=to)out.push({date:s.date,gain:avg(g)});
  });
  return out;
}
/* Two groups of days and the mean of one metric in each; null until both
   groups hold RCV_PAIRS values. */
function rcvSplit(pairs,isA,isB){
  const a=pairs.filter(isA).map(p=>p.y), b=pairs.filter(isB).map(p=>p.y);
  if(a.length<RCV_PAIRS||b.length<RCV_PAIRS)return null;
  return{a:avg(a),b:avg(b),na:a.length,nb:b.length};
}
/* The lowest and the highest third of the days by x: for inputs that have no
   threshold of their own (calories, steps, stress). */
function rcvThirds(pairs){
  if(pairs.length<RCV_PAIRS*3)return null;
  const s=pairs.slice().sort((p,q)=>p.x-q.x), n=Math.floor(s.length/3);
  const lo=s.slice(0,n), hi=s.slice(s.length-n);
  return{lo:avg(lo.map(p=>p.y)),hi:avg(hi.map(p=>p.y)),xlo:avg(lo.map(p=>p.x)),xhi:avg(hi.map(p=>p.x)),n:n};
}
/* When the night began, in minutes of the local clock, with the hours after
   midnight counted on past 24:00 so that 23:30 and 00:30 are an hour apart. */
function rcvBed(date){
  const d=dayRead(date), s=d&&d.sleep&&d.sleep.s; if(!s)return null;
  const t=new Date(s*1000), m=t.getHours()*60+t.getMinutes();
  return m<12*60?m+1440:m;
}
const rcvClock=m=>{m=((Math.round(m)%1440)+1440)%1440;return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};
const rcvDow=date=>new Date(date+'T00:00:00').getDay();

/* ---------- what the numbers say together ----------
   Returns up to five findings, most serious first:
     {id, k:'bad'|'warn'|'ok', w, t, p}
   t is the finding with its figures, p what it means and what to do.
   Kept between draws (stMemo, core/store.js): it walks every session's best
   sets and the whole watch history, ~60 ms of each Health draw on a phone. */
function recoveryPatterns(mode,off){
  return stMemo('recoveryPatterns',[mode,off],function(){return recoveryPatternsCalc(mode,off)}).map(function(x){return Object.assign({},x)});
}
const RECOV_REF='fallunorlun5a73b';
const RCV_WDK=['rcv.wd0','rcv.wd1','rcv.wd2','rcv.wd3','rcv.wd4','rcv.wd5','rcv.wd6'];
function recoveryPatternsCalc(mode,off){
  let P=recoveryPeriod(mode,off); if(!P)return[];
  /* One day is not a period: a single night is read against the week it ends. */
  if(P.n<7)P=Object.assign({},P,{n:7,from:addDays(P.to,-6)});
  const out=[], say=x=>out.push(x), cut=ST.profile&&ST.profile.goal==='cut';
  const lookFrom=addDays(P.to,-(RCV_LOOK-1));
  const next=d=>addDays(d,1);
  const days=rcvDays(P.n);

  /* 1. the period: load against recovery. HRV, resting pulse and sleep are
     read by the one rule for a period (readPeriod, domain/activities.js). */
  const pv=k=>{const v=rcvVals(k,P.from,P.to).map(x=>x.v);return v.length>=Math.min(4,P.n)?v:null};
  const hvs=pv('hrv'), rhs=pv('rhr'), sls=pv('sleep'), sxs=pv('stress');
  const HV=hvs&&readPeriod('hrv',hvs,P.from), RH=rhs&&readPeriod('rhr',rhs,P.from), SL=sls&&readPeriod('sleep',sls,P.from);
  const hd=HV&&HV.base?(HV.v/HV.base-1)*100:null, rd=RH&&RH.base!=null?RH.v-RH.base:null, sl=SL?SL.v:null;
  const sx=sxs?avg(sxs):null;
  const hrvLow=!!(HV&&(HV.lvl==='warn'||HV.lvl==='bad')), rhrHigh=!!(RH&&(RH.lvl==='warn'||RH.lvl==='bad'));
  const offTxt=hrvLow&&rhrHigh?t('rcv.offHR',{p:Math.abs(Math.round(hd)),d:Math.round(rd)}):
    hrvLow?t('rcv.offH',{p:Math.abs(Math.round(hd))}):rhrHigh?t('rcv.offR',{d:Math.round(rd)}):'';
  /* The load is Load (domain/train-load.js): gym sets and cardio both, so a
     week of eleven rides is not "the usual load" (audit F7). */
  const T=rcvTraining(P.from,P.to);
  const loadOf=(a,b)=>{const L=typeof loadDays==='function'?loadDays(a,b):{};return Object.keys(L).reduce((s,d)=>s+(+L[d].total||0),0)};
  const loadWk=Math.round(loadOf(P.from,P.to)/P.n*7), usualWk=Math.round(loadOf(addDays(P.from,-RCV_USUAL_DAYS),addDays(P.from,-1))/(RCV_USUAL_DAYS/7));
  /* "Usual" needs the whole four weeks behind it: a lifter who began twelve
     days ago had five of them, and their steady first week read as "Load 303
     a week against your usual 60". And a usual of nothing says nothing about
     a week back after a break ("the load is your usual, usually 0"). Either
     way the load is not compared at all — too little data is silence. */
  const first=rcvFirstDay();
  const usualKnown=!!first&&first<=addDays(P.from,-RCV_USUAL_DAYS)&&!(usualWk===0&&loadWk>0);
  const sleepShort=!!(SL&&SL.lvl!=='ok'), stressHigh=sx!=null&&sx>READ_STRESS_MID;
  const lead=(HV&&HV.lvl==='bad')||(RH&&RH.lvl==='bad')?'bad':'warn';
  const other=t(cut?'rcv.otherCut':'rcv.other');
  if(hrvLow||rhrHigh){
    if(!T.n){
      if(sleepShort)say({id:'noload',k:lead,w:100,t:t('rcv.noloadSleepT',{days:days,off:offTxt,sl:rcvHM(sl)}),p:t('rcv.noloadSleepP')});
      else if(stressHigh)say({id:'noload',k:lead,w:100,
        t:t(sl!=null?'rcv.noloadStressSlT':'rcv.noloadStressT',{days:days,off:offTxt,sl:sl!=null?rcvHM(sl):'',sx:Math.round(sx),lim:READ_STRESS_MID}),
        p:t('rcv.noloadStressP')});
      else say({id:'noload',k:lead,w:100,t:t(sl!=null?'rcv.noloadSlT':'rcv.noloadT',{days:days,off:offTxt,sl:sl!=null?rcvHM(sl):''}),p:t('rcv.noloadP',{other:other})});
    } else if(!usualKnown){
      /* nothing to compare this week's load with */
    } else if(usualWk>0&&loadWk>=usualWk*RCV_MIN.heavy&&loadWk-usualWk>=RCV_MIN.heavyAbs){
      say({id:'heavy',k:lead,w:100,t:t('rcv.heavyT',{a:loadWk,u:usualWk,off:offTxt}),p:t('rcv.heavyP',{pct:Math.round((loadWk/usualWk-1)*100)})});
    } else if(sleepShort){
      say({id:'sleepnotload',k:lead,w:100,t:t('rcv.sleepNotLoadT',{a:loadWk,u:usualWk,off:offTxt,sl:rcvHM(sl)}),p:t('rcv.sleepNotLoadP')});
    } else {
      say({id:'unexplained',k:lead,w:95,t:t(sl!=null?'rcv.unexplSlT':'rcv.unexplT',{off:offTxt,sl:sl!=null?rcvHM(sl):''}),p:t('rcv.unexplP',{other:other})});
    }
  } else if(sleepShort){
    say({id:'shortsleep',k:SL.lvl==='bad'?'bad':'warn',w:90,
      t:t('rcv.shortSleepT',{sl:rcvHM(sl),days:days,gap:rcvHM(READ_SLEEP_ENOUGH-sl)}),p:t(cut?'rcv.shortSleepPCut':'rcv.shortSleepP')});
  } else if(hd!=null&&sl!=null&&T.n>=2){
    say({id:'coping',k:'ok',w:20,t:t('rcv.copingT',{n:T.n,pct:rcvPct(hd),sl:rcvHM(sl)}),p:t('rcv.copingP',{days:days})});
  }

  /* 2. the morning after a training day against the morning after a rest
     day, on ln HRV: a gap past half the person's own spread is a real one
     (Plews' smallest worthwhile change), past a whole spread a large one. */
  const LT=rcvTraining(lookFrom,P.to), trained=d=>{const x=LT.days[d];return !!(x&&(x.st||x.ca))};
  const mornings=k=>{const o=[];for(let i=0;i<RCV_LOOK-1;i++){const d=addDays(lookFrom,i),y=rcvVal(next(d),k);if(y!=null)o.push({d:d,y:y})}return o};
  if(LT.n>=RCV_PAIRS){
    const mh=mornings('hrv').map(p=>({d:p.d,y:Math.log(p.y)}));
    const a=rcvSplit(mh,p=>trained(p.d),p=>!trained(p.d)), sd=mh.length>1?readSD(mh.map(p=>p.y)):0;
    if(a&&sd>0){
      const z=(a.a-a.b)/sd, A=Math.exp(a.a), B=Math.exp(a.b), d=(A/B-1)*100, big=z<=-READ_SD;
      if(z<=-READ_SWC)say({id:'aftertrain',k:big?'warn':'ok',w:big?70:30,
        t:t('rcv.afterT',{a:Math.round(A),b:Math.round(B),pct:rcvPct(d)}),
        p:t(big?'rcv.afterBigP':'rcv.afterP',{lim:Math.round((1-Math.exp(-READ_SD*sd))*100)})});
      else if(Math.abs(z)<READ_SWC)say({id:'aftertrain',k:'ok',w:15,t:t('rcv.afterSameT',{a:Math.round(A),b:Math.round(B)}),p:t('rcv.afterSameP')});
    }
  }

  /* 3. a short night against a full one: the same morning's readings */
  const nights=[];
  for(let i=0;i<RCV_LOOK;i++){const d=addDays(lookFrom,i),s=rcvVal(d,'sleep');if(s!=null)nights.push({d:d,s:s})}
  const nightSplit=k=>rcvSplit(nights.map(n=>({x:n.s,y:rcvVal(n.d,k)})).filter(p=>p.y!=null),p=>p.x<READ_SLEEP_SHORT,p=>p.x>=READ_SLEEP_ENOUGH);
  const nb=nightSplit('bb'), nh=nightSplit('hrv'), nr=nightSplit('rhr');
  const bbHit=nb&&nb.b-nb.a>=RCV_MIN.nightBb, hvHit=nh&&(nh.b-nh.a)/nh.b>=RCV_MIN.nightHrv, rhHit=nr&&nr.a-nr.b>=RCV_MIN.nightRhr;
  if(bbHit||hvHit||rhHit){
    /* The first reading that differs leads the sentence; the others follow it. */
    const hits=[];
    if(bbHit)hits.push(['bb',nb]);
    if(hvHit)hits.push(['hrv',nh]);
    if(rhHit)hits.push(['rhr',nr]);
    const K={bb:['rcv.sn_bb','rcv.snV_bb','rcv.snItem_bb'],hrv:['rcv.sn_hrv','rcv.snV_hrv','rcv.snItem_hrv'],rhr:['rcv.sn_rhr','rcv.snV_rhr','rcv.snItem_rhr']};
    const lead1=h=>t(K[h[0]][0],{v:Math.round(h[1].a)}), full1=h=>t(K[h[0]][1],{v:Math.round(h[1].b)});
    const h0=hits[0], n=h0[1].na;
    const more=hits.slice(1).map(x=>t(K[x[0]][2],{a:Math.round(x[1].a),b:Math.round(x[1].b)})).join(', ');
    say({id:'shortnight',k:'warn',w:85,
      t:t(hits.length>1?'rcv.snMoreT':'rcv.snT',{a:lead1(h0),b:full1(h0),more:more}),
      p:t('rcv.snP',{n:n})});
  }

  /* 4. the night before a session against how the session went */
  const gains=rcvSessionGains(lookFrom,P.to).map(g=>({x:rcvVal(g.date,'sleep'),y:g.gain})).filter(p=>p.x!=null);
  const gs=rcvSplit(gains,p=>p.x<READ_SLEEP_SHORT,p=>p.x>=READ_SLEEP_ENOUGH);
  if(gs&&gs.b-gs.a>=RCV_MIN.gain)say({id:'sleepstrength',k:'warn',w:80,
    t:t('rcv.strengthT',{b:rcvSign(gs.b,1),a:rcvSign(gs.a,1)}),p:t('rcv.strengthP',{nb:gs.nb,na:gs.na})});

  /* 5. weekends, weekdays, and when the night begins */
  const wk=nights.filter(n=>{const w=rcvDow(n.d);return w===0||w===6}), wd=nights.filter(n=>{const w=rcvDow(n.d);return w>0&&w<6});
  let jetlag=false;
  if(wk.length>=6&&wd.length>=12){
    const bw=wk.map(n=>rcvBed(n.d)).filter(x=>x!=null), bd=wd.map(n=>rcvBed(n.d)).filter(x=>x!=null);
    const sw=avg(wk.map(n=>n.s)), sd=avg(wd.map(n=>n.s));
    if(bw.length>=6&&bd.length>=12&&avg(bw)-avg(bd)>=RCV_MIN.bedShift){
      jetlag=true;
      say({id:'weekend',k:'warn',w:60,t:t('rcv.jetlagT',{w:rcvClock(avg(bw)),d:rcvClock(avg(bd)),g:rcvHM(avg(bw)-avg(bd))}),p:t('rcv.jetlagP')});
    } else if(sw-sd>=RCV_MIN.sleepShift){
      say({id:'weekend',k:'warn',w:55,t:t('rcv.wkLongT',{d:rcvHM(sd),w:rcvHM(sw)}),p:t('rcv.wkLongP')});
    } else if(sd-sw>=RCV_MIN.sleepShift){
      say({id:'weekend',k:'warn',w:55,t:t('rcv.wkShortT',{d:rcvHM(sd),w:rcvHM(sw)}),p:t('rcv.wkShortP')});
    }
  }
  const byDow=[0,1,2,3,4,5,6].map(w=>{const v=[];for(let i=0;i<RCV_LOOK;i++){const d=addDays(lookFrom,i);if(rcvDow(d)===w){const y=rcvVal(d,'hrv');if(y!=null)v.push(y)}}return v});
  if(byDow.every(v=>v.length>=4)){
    const means=byDow.map(avg), low=means.indexOf(Math.min.apply(null,means));
    const rest=avg([].concat.apply([],byDow.filter((v,i)=>i!==low)));
    const d=(means[low]-rest)/rest*100;
    if(d<=RCV_MIN.weekday)say({id:'weekday',k:'warn',w:50,
      t:t('rcv.weekdayT',{day:t(RCV_WDK[low]),a:Math.round(means[low]),b:Math.round(rest),pct:rcvPct(d)}),
      p:t(low===1||low===0?'rcv.weekdayMonP':'rcv.weekdayP')});
  }
  /* The bedtime's spread over the last 30 nights: the 10th to the 90th
     percentile, so one night out does not make a pattern. */
  if(!jetlag){
    const beds=[];for(let i=0;i<30;i++){const b=rcvBed(addDays(P.to,-i));if(b!=null)beds.push(b)}
    if(beds.length>=10){
      const m=avg(beds), sdv=Math.sqrt(avg(beds.map(b=>(b-m)*(b-m)))), s=beds.slice().sort((a,b)=>a-b);
      const lo=s[Math.floor((s.length-1)*0.1)], hi=s[Math.ceil((s.length-1)*0.9)];
      if(sdv>=RCV_MIN.bedSpread)say({id:'bedtime',k:'warn',w:45,t:t('rcv.bedT',{lo:rcvClock(lo),hi:rcvClock(hi),m:rcvClock(m)}),p:t('rcv.bedP')});
    }
  }

  /* 6. food against the next morning */
  const food=[];
  for(let i=0;i<RCV_LOOK-1;i++){
    const d=addDays(lookFrom,i), tt=dayTotals(d);
    if(tt.kcal>0&&dayCounted(d,tt.kcal))food.push({d:d,kcal:tt.kcal,p:tt.p});
  }
  if(food.length>=RCV_PAIRS*3){
    const fh=rcvThirds(food.map(f=>({x:f.kcal,y:rcvVal(next(f.d),'hrv')})).filter(p=>p.y!=null));
    const fs=rcvThirds(food.map(f=>({x:f.kcal,y:rcvVal(next(f.d),'sleep')})).filter(p=>p.y!=null));
    const hHit=fh&&fh.xhi-fh.xlo>=RCV_MIN.foodKcal&&(fh.hi-fh.lo)/fh.hi>=RCV_MIN.foodHrv, sHit=fs&&fs.xhi-fs.xlo>=RCV_MIN.foodKcal&&fs.hi-fs.lo>=RCV_MIN.foodSleep;
    if(hHit||sHit){
      const x=hHit?fh:fs, k10=v=>Math.round(v/10)*10;
      say({id:'food',k:'warn',w:65,
        t:hHit?t('rcv.foodHrvT',{lo:k10(x.xlo),hi:k10(x.xhi),a:Math.round(fh.lo),b:Math.round(fh.hi)}):
          t('rcv.foodSleepT',{lo:k10(x.xlo),hi:k10(x.xhi),a:rcvHM(fs.lo),b:rcvHM(fs.hi)}),
        p:t(cut?'rcv.foodPCut':'rcv.foodP')});
    }
    const w=trendAt(trendSeries(30),today());
    if(w>0&&!(hHit||sHit)){
      const low=RCV_MIN.protein*w;
      const pp=rcvSplit(food.map(f=>({x:f.p,y:rcvVal(next(f.d),'hrv')})).filter(p=>p.y!=null),p=>p.x<low,p=>p.x>=low);
      if(pp&&(pp.b-pp.a)/pp.b>=RCV_MIN.proteinHrv)say({id:'protein',k:'warn',w:40,
        t:t('rcv.proteinT',{g:Math.round(low),a:Math.round(pp.a),b:Math.round(pp.b)}),p:t('rcv.proteinP',{n:pp.na,g:Math.round(low)})});
    }
  }

  /* 6b. caffeine late in the day against the night that follows (Rule E: the
     food log's caffeine through caffeineDay, late by the supplements' own
     rule, cafLate). Only logged days count, so a day without coffee is a day
     with none, not one nobody wrote down; said only when the nights after
     late days are shorter by CAF_SLEEP_DIFF minutes or more. */
  if(typeof caffeineDay==='function'){
    const cp=[];
    for(let i=0;i<RCV_LOOK-1;i++){
      const d=addDays(lookFrom,i), y=rcvVal(next(d),'sleep'); if(y==null)continue;
      const tk=dayTotals(d); if(!(tk.kcal>0)||!dayCounted(d,tk.kcal))continue;
      const c=caffeineDay(d);
      cp.push({late:c.lastMin!=null&&cafLate(c.lastMin,cafBed(d)),y:y});
    }
    const cs=rcvSplit(cp,p=>p.late,p=>!p.late);
    if(cs&&cs.b-cs.a>=CAF_SLEEP_DIFF)say({id:'caffeine',k:'warn',w:62,
      t:t('food.cafPatT',{a:rcvHM(cs.a),b:rcvHM(cs.b),h:CAF_SLEEP_GAP/60}),
      p:t('food.cafPatP',{n:cs.na,m:cs.nb,h:CAF_SLEEP_GAP/60})});
  }

  /* 7. a day's stress and steps against the night that follows */
  const dayPairs=(kx,ky)=>{const o=[];for(let i=0;i<RCV_LOOK-1;i++){const d=addDays(lookFrom,i),x=rcvVal(d,kx),y=rcvVal(next(d),ky);if(x!=null&&y!=null)o.push({x:x,y:y})}return o};
  const ss=rcvThirds(dayPairs('stress','sleep')), sh=rcvThirds(dayPairs('stress','hrv'));
  const ssHit=ss&&ss.xhi-ss.xlo>=RCV_MIN.stressX&&ss.lo-ss.hi>=RCV_MIN.stressSleep, shHit=sh&&sh.xhi-sh.xlo>=RCV_MIN.stressX&&(sh.lo-sh.hi)/sh.lo>=RCV_MIN.stressHrv;
  if(ssHit||shHit){
    const x=ssHit?ss:sh;
    say({id:'stress',k:'warn',w:58,
      t:ssHit?t('rcv.stressSleepT',{hi:Math.round(x.xhi),lo:Math.round(x.xlo),a:rcvHM(ss.hi),b:rcvHM(ss.lo)}):
        t('rcv.stressHrvT',{hi:Math.round(x.xhi),lo:Math.round(x.xlo),a:Math.round(sh.hi),b:Math.round(sh.lo)}),
      p:t('rcv.stressP')});
  }
  const ps=rcvThirds(dayPairs('steps','sleep')), ph=rcvThirds(dayPairs('steps','hrv'));
  const big=x=>x&&x.xhi-x.xlo>=RCV_MIN.stepsX, c100=v=>Math.round(v/100)*100;
  if(big(ps)&&ps.hi-ps.lo>=RCV_MIN.stepsSleep)say({id:'steps',k:'ok',w:35,
    t:t('rcv.stepsSleepT',{hi:c100(ps.xhi),lo:c100(ps.xlo),a:rcvHM(ps.hi),b:rcvHM(ps.lo)}),p:t('rcv.stepsSleepP')});
  else if(big(ph)&&(ph.lo-ph.hi)/ph.lo>=RCV_MIN.stepsHrv)say({id:'steps',k:'warn',w:38,
    t:t('rcv.stepsHrvT',{hi:c100(ph.xhi),lo:c100(ph.xlo),a:Math.round(ph.hi),b:Math.round(ph.lo)}),p:t('rcv.stepsHrvP')});

  /* 8. the last 30 days against the 30 before them, and against three months
     ago. A reading moved when the change is past half the spread of its own
     30 days before (the smallest worthwhile change, Plews 2012; on ln for
     HRV): no fixed 5 %, 2 bpm, 20 min or 4 points (the compare audit). */
  const mo=k=>{const cur=rcvVals(k,addDays(P.to,-29),P.to).map(x=>x.v), prev=rcvVals(k,addDays(P.to,-59),addDays(P.to,-30)).map(x=>x.v);
    if(cur.length<10||prev.length<10)return null;
    const f=k==='hrv'?Math.log:(x=>x), sd=readSD(prev.map(f)), d=readMean(cur.map(f))-readMean(prev.map(f));
    const old=rcvMean(k,addDays(P.to,-89),addDays(P.to,-60),10);
    return{a:avg(cur),b:avg(prev),old:old,hit:sd>0&&Math.abs(d)>READ_SWC*sd,up:d>0}};
  const th=mo('hrv'), trr=mo('rhr'), ts=mo('sleep'), tx=mo('stress');
  const parts=[]; let better=0, worse=0;
  const note=(x,goodUp,text)=>{if(!x||!x.hit)return;parts.push(text);if(x.up===goodUp)better++;else worse++};
  if(th)note(th,true,t('rcv.trHrv',{a:Math.round(th.b),b:Math.round(th.a),pct:rcvPct((th.a-th.b)/th.b*100)}));
  if(trr)note(trr,false,t('rcv.trRhr',{a:Math.round(trr.b),b:Math.round(trr.a)}));
  if(ts)note(ts,true,t('rcv.trSleep',{a:rcvHM(ts.b),b:rcvHM(ts.a)}));
  if(tx)note(tx,false,t('rcv.trStress',{a:Math.round(tx.b),b:Math.round(tx.a)}));
  if(parts.length){
    const far=th&&th.old?t('rcv.trFar',{pct:rcvPct((th.a-th.old)/th.old*100)}):'';
    const list=parts.join(', ');
    if(worse&&!better)say({id:'trend',k:worse>=RCV_MIN.worseBad?'bad':'warn',w:75,t:t('rcv.trWorseT',{list:list}),p:t(cut?'rcv.trWorsePCut':'rcv.trWorseP',{far:far})});
    else if(better&&!worse)say({id:'trend',k:'ok',w:25,t:t('rcv.trBetterT',{list:list}),p:t('rcv.trBetterP',{far:far})});
    else say({id:'trend',k:'warn',w:30,t:t('rcv.trMixedT',{list:list}),p:t('rcv.trMixedP',{far:far})});
  }

  const ORD={bad:0,warn:1,ok:2};
  return out.sort((a,b)=>(ORD[a.k]-ORD[b.k])||(b.w-a.w)).slice(0,5);
}

/* ---------- which metric is weakest now ----------
   The last 14 days up to `to`, each metric scored 0–3 (3 is worst): HRV,
   resting pulse and sleep by the one rule for a period (readPeriod,
   domain/activities.js; audit F6), Body Battery and stress by Garmin's own
   bands, steps by Tudor-Locke's. The advice on the screen is put in this
   order. Metrics with no data are left out. */
function recoveryFocus(to){
  to=to||rcvAnchor(); if(!to)return[];
  const from=addDays(to,-13), out=[];
  RCV_KEYS.forEach((k,i)=>{
    const vals=rcvVals(k,from,to).map(x=>x.v); if(vals.length<3)return;
    const v=avg(vals); let s=0, b=null;
    if(k==='sleep'||k==='hrv'||k==='rhr'){const r=readPeriod(k,vals,from);b=r.base;s=r.lvl==='bad'?3:(r.lvl==='warn'?2:0)}
    else if(k==='bb')s=v<=READ_BB_LOW?3:(v<=READ_BB_MID?2:0);
    else if(k==='stress')s=v>READ_STRESS_HIGH?3:(v>READ_STRESS_MID?2:0);
    else s=v<RCV_STEPS_LOW?2:(v<RCV_STEPS_OK?1:0);
    out.push({k:k,score:s,v:v,base:b,i:i});
  });
  return out.sort((a,b)=>(b.score-a.score)||(a.i-b.i));
}
