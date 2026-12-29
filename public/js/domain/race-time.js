/* OVERHUMAN — how fast this person would cover a race distance today, as a range (coordinator for the user, 29 Dec
   2026: «прогноз часу на старт: скільки ти зараз пробіжиш чи проїдеш свою дистанцію» — «Згоден, додавай»)

   Never one exact time: the forecast is a band, most likely in the middle, widened by what makes it less sure (a target
   far longer than the effort it comes from, an effort weeks old, a training run rather than a race). Too little data is
   silence, and so is a distance no published method forecasts credibly (past the marathon).

     RUN   up to the half marathon Riegel 1.06 from the best recent effort (the same rule as stpNow); the marathon by
           Vickers & Vertosick 2016, which adds the weekly mileage Riegel lacks (it is ≥10 min too fast for half of
           recreational runners there).
     BIKE  the power the person holds for that long, from their own best-power table (a power law through 5–60 min),
           never above the share of FTP a ride that long is held at; the time from the physics of a rider on that road
           (race-pace.js), so a hilly course takes what its climbs take.
     SWIM  in the pool Riegel with swimming's exponent from the best recent swim; open water from the critical swim
           speed (best 200 and 400 m), held at 85–93 % of it.

   With a race's course file (race-pace.js), a run or a ride is forecast on that course; otherwise flat and cool.

     rtFor(sport, km, o)     {mid, lo, hi, src, band, how, on} or {none:'few'|'far'|'short'|'data'} for o {at, course, open}
     rtTrend(sport, km, o)   [{at, mid, lo, hi}] one per week for the last RT.WEEKS weeks, oldest first, nulls left out
     rtRace(x)               the forecast of a race entry on the calendar (its sport, distance and course)

   Layer rule: domain/ never touches the DOM. */

/* The window an effort counts in, how long a source must be against the target, how many runs make a forecast and
   how many weeks the trend shows. 56 days: the rolling best apps use 42–90 (Coros 6 weeks, Stryd 90 days); a quarter of
   the target: stpNow's rule, so a 5 km never forecasts a marathon. @source S946 */
const RT={DAYS:56,PART:.25,MIN_RUNS:6,MIN_DAYS:42,WEEKS:12,OLD:28,HALF:21.2,MAR:42.2*1.01};
/* Riegel 1981: T2 = T1·(D2/D1)^k. Running 1.06 (well calibrated to the half marathon, Vickers & Vertosick 2016);
   swimming 1.03 (Riegel's own table for swimming, as quoted second-hand). @source S947 */
const RT_RIEGEL={run:1.06,swim:1.03};
/* Vickers & Vertosick 2016 (BMC Sports Sci Med Rehabil 8:26), model with one race: marathon speed (m/s) =
   A + B·vR + C·(miles a week ÷ 10), vR the speed Riegel gives with k = 1.07, as the paper's Additional file 1 writes it.
   MSE 228 against Riegel's 381. @source S948 */
const RT_VV={A:.16018617,B:.83076202,C:.06423826,K:1.07,MI:1.609344};
/* The band, % of the time either side: by how many times the target is longer than its source, the marathon skewed
   slower (−4/+8), a ride by its hours, a pool swim ±3, open water from the 85–93 % of CSS itself. Then +1 for every
   doubling past 2×, +1 when the source is RT.OLD days old, +2 for a training effort, +1 for a ride forecast from FTP
   alone. Our synthesis of the published errors (Riegel/Vickers MSE, Tanda SEE ~4 min, Stryd's ±2 min on a half). @source S949 */
const RT_BAND={RUN:3,HALF:4.5,MAR:[4,8],BIKE:[[1,3],[2,5],[6,8]],SWIM:3,DOUBLE:1,OLD:1,TRAIN:2,FTP:1};
/* Cycling: the power held for t seconds is fitted as a·t^b through the person's bests from 5 to 60 min (a power law
   fits long efforts better than CP + W′/t, Drake, Finke & Ferguson 2024); at least 3 bests, one of them ≥ 20 min. @source S950 */
const RT_PWR={FROM:300,TO:3600,MIN:3,LONG:1200,DAYS:90};
/* Open water is swum at 85–93 % of the critical swim speed (CSS = 200 m ÷ (T400 − T200), Wakayoshi 1992): the front of
   a 10 km race 92.7 %, the rest 85–88 %. @source S951 */
const RT_OPEN={LO:.85,HI:.93};

const rtR=v=>Math.round(v);
const rtPct=(sec,lo,hi)=>({mid:rtR(sec),lo:rtR(sec*(1-lo/100)),hi:rtR(sec*(1+hi/100))});

/* The efforts of a sport from…to: [{km, sec, date, race}]. The best stretches inside longer sessions where the shared
   best-efforts table has them (fastBest), and every whole session that counts: a run outdoors on flat ground (no
   treadmill, no hills over 15 m a km — they would make the forecast slow), a pool swim for the pool. */
function rtEfforts(sport,from,to,open){
  const out=[], seen={};
  if(typeof fastBest==='function')(fastBest(sport,from,to)||[]).forEach(b=>{if(b&&b.m>0&&b.sec>0){out.push({km:b.m/1000,sec:+b.sec,date:b.date,race:false});seen[b.id+':'+b.m]=1}});
  const sp=sport==='run'?'run':'swim';
  if(typeof stpActs==='function')stpActs(sp,from,to).forEach(a=>{
    const r=a.rec||{}, sub=String(r.sub||r.g||r.type||'');
    if(sport==='run'&&(r.type==='treadmill'||typeof flatRun==='function'&&!flatRun(r)))return;
    if(sport==='swim'&&(open?false:/open/.test(sub)))return;
    out.push({km:a.km,sec:a.min*60,date:a.date,race:!!r.race});
  });
  return out.filter(e=>e.km>0&&e.sec>0);
}
/* Kilometres a week over the last 8 weeks before `at`. */
function rtWeekKm(at){
  if(typeof stpActs!=='function')return 0;
  return stpActs('run',addDays(at,-55),at).reduce((s,a)=>s+a.km,0)/8;
}
/* How much wider the band is for this source. */
function rtWiden(km,src,at){
  const ratio=km/src.km, dbl=ratio>2?Math.ceil(Math.log2(ratio/2)-1e-9):0;
  return dbl*RT_BAND.DOUBLE+(dayGap(src.date,at)>=RT.OLD?RT_BAND.OLD:0)+(src.race?0:RT_BAND.TRAIN);
}
/* A course's time at the same effort over its flat time: the grade of every piece (race-pace.js). 1 with none. */
function rtHill(course,km){
  if(!course||typeof rpPieces!=='function'||typeof rpCourseOk!=='function'||!rpCourseOk(course))return 1;
  const P=rpPieces(course,km), d=P.reduce((s,p)=>s+p.km,0);
  return d>0?P.reduce((s,p)=>s+p.km*rpGap(p.g),0)/d:1;
}

function rtRun(km,o){
  const at=o.at, from=addDays(at,1-RT.DAYS);
  if(km>RT.MAR)return{none:'far'};
  const runs=typeof stpActs==='function'?stpActs('run',addDays(at,1-RT.MIN_DAYS),at).length:0;
  if(runs<RT.MIN_RUNS)return{none:'few',runs:runs,need:RT.MIN_RUNS};
  const ef=rtEfforts('run',from,at).filter(e=>e.km>=km*RT.PART);
  if(!ef.length)return{none:'short',km:Math.ceil(km*RT.PART*10)/10};
  const mar=km>RT.HALF, wk=rtWeekKm(at);
  const guess=e=>{
    if(!mar)return e.sec*Math.pow(km/e.km,RT_RIEGEL.run);
    const vR=km*1000/(e.sec*Math.pow(km/e.km,RT_VV.K)), v=RT_VV.A+RT_VV.B*vR+RT_VV.C*(wk/RT_VV.MI/10);
    return km*1000/v;
  };
  const best=ef.map(e=>({e:e,sec:guess(e)})).reduce((a,b)=>b.sec<a.sec?b:a);
  const k=rtHill(o.course,km), w=rtWiden(km,best.e,at);
  const one=km/best.e.km>=2&&km>10?RT_BAND.HALF:RT_BAND.RUN, lo=(mar?RT_BAND.MAR[0]:one)+w, hi=(mar?RT_BAND.MAR[1]:one)+w;
  return Object.assign(rtPct(best.sec*k,lo,hi),{src:best.e,band:[lo,hi],how:mar?'vv':'riegel',on:k!==1?'course':'flat',wk:Math.round(wk)});
}

/* The power a·t^b through the bests, least squares on logs; null when they cannot carry it. */
function rtPowerLaw(curve){
  const pts=(curve||[]).filter(x=>x.s>=RT_PWR.FROM&&x.s<=RT_PWR.TO&&x.w>0);
  if(pts.length<RT_PWR.MIN||!pts.some(x=>x.s>=RT_PWR.LONG))return null;
  const X=pts.map(x=>Math.log(x.s)), Y=pts.map(x=>Math.log(x.w)), n=X.length, mx=X.reduce((a,b)=>a+b)/n, my=Y.reduce((a,b)=>a+b)/n;
  let sxy=0,sxx=0; X.forEach((x,i)=>{sxy+=(x-mx)*(Y[i]-my);sxx+=(x-mx)*(x-mx)});
  const b=sxx>0?sxy/sxx:0; if(!(b<0))return null;                 // power that rises with time is no curve
  return{a:Math.exp(my-b*mx),b:b,n:n};
}
function rtBike(km,o){
  const at=o.at, bw=typeof srWeight==='function'?srWeight(at):null, kg=bw&&bw.kg>0?bw.kg:0;
  if(!(kg>0))return{none:'weight'};
  if(typeof rpPieces!=='function')return{none:'data'};
  const ftp=typeof thrAt==='function'?thrAt('power','bike',at)||0:0;
  const law=typeof pwrCurve==='function'?rtPowerLaw(pwrCurve(addDays(at,1-RT_PWR.DAYS),at)):null;
  if(!law&&!(ftp>0))return{none:'data'};
  const share=t=>typeof RP_FTP!=='undefined'?rpLerp(RP_FTP,t/3600):1;
  const watts=t=>{const a=law?law.a*Math.pow(Math.max(t,RT_PWR.FROM),law.b):Infinity, f=ftp>0?ftp*share(t):Infinity;
    return Math.min(t>RT_PWR.TO||!law?f:a,a)};
  const c=o.course&&rpCourseOk(o.course)?o.course:{km:km,step:.1,alt:Array(Math.max(2,Math.round(km/.1)+1)).fill(0)};
  const P=rpPieces(c,km), M=kg+RP_BIKE.BIKE+RP_BIKE.KIT, cda=RP_BIKE.CDA.hoods;
  P.forEach((p,i)=>{p.alt=(c.alt[i]+c.alt[i+1])/2});
  /* the time is the one the ride takes at the power held that long: rpRide(watts(t)) = t, found by halving */
  let lo=km/80*3600, hi=km/5*3600;
  for(let i=0;i<50;i++){const m=(lo+hi)/2, w=watts(m);if(!(w>0)||!isFinite(w))return{none:'data'};if(rpRide(P,w,M,cda)>m)lo=m;else hi=m}
  const sec=(lo+hi)/2;
  const h=sec/3600, base=rpLerp(RT_BAND.BIKE,h)+(law?0:RT_BAND.FTP);
  return Object.assign(rtPct(sec,base,base),{band:[base,base],how:law?'curve':'ftp',w:Math.round(watts(sec)),ftp:ftp||null,on:o.course?'course':'flat',kg:kg});
}

function rtSwim(km,o){
  const at=o.at, from=addDays(at,1-RT.DAYS);
  if(o.open){
    const ef=rtEfforts('swim',from,at,false), best=m=>{const l=ef.filter(e=>Math.abs(e.km*1000-m)<=m*.015);return l.length?Math.min.apply(null,l.map(e=>e.sec)):0};
    const t2=best(200), t4=best(400); if(!(t2>0&&t4>t2))return{none:'css'};
    const css=200/(t4-t2);
    return{mid:rtR(km*1000/(css*(RT_OPEN.LO+RT_OPEN.HI)/2)),lo:rtR(km*1000/(css*RT_OPEN.HI)),hi:rtR(km*1000/(css*RT_OPEN.LO)),css:css,how:'css',on:'open',band:null};
  }
  const ef=rtEfforts('swim',from,at,false).filter(e=>e.km>=km*RT.PART);
  if(!ef.length)return{none:'short',km:Math.ceil(km*RT.PART*1000/50)*50/1000};
  const best=ef.map(e=>({e:e,sec:e.sec*Math.pow(km/e.km,RT_RIEGEL.swim)})).reduce((a,b)=>b.sec<a.sec?b:a);
  const b=RT_BAND.SWIM+rtWiden(km,best.e,at);
  return Object.assign(rtPct(best.sec,b,b),{src:best.e,band:[b,b],how:'riegel',on:'pool'});
}

function rtFor(sport,km,o){
  o=Object.assign({at:today()},o||{}); if(!(km>0))return{none:'data'};
  return sport==='run'?rtRun(km,o):sport==='bike'?rtBike(km,o):sport==='swim'?rtSwim(km,o):{none:'data'};
}
function rtTrend(sport,km,o){
  const out=[];
  for(let w=RT.WEEKS-1;w>=0;w--){const at=addDays(today(),-7*w), r=rtFor(sport,km,Object.assign({},o,{at:at}));if(r&&r.mid>0)out.push({at:at,mid:r.mid,lo:r.lo,hi:r.hi})}
  return out;
}
const rtRace=x=>x&&x.kind==='race'&&x.dist>0&&['run','bike','swim'].indexOf(x.sport)>=0?
  rtFor(x.sport,+x.dist,{course:typeof rpCourseOf==='function'?rpCourseOf(x):null,open:x.sport==='swim'&&!!x.open}):null;
