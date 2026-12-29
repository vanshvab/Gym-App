/* OVERHUMAN — the pace of a race, laid out over its climbs (user, 29 Dec 2026: «Роби все одночасно», the fifth gap of
   docs: sport-gaps; the pace of the day split by the hills, the way a course-based pacing plan on a watch does it)

   A race on the calendar (domain/calendar.js, kind 'race') may carry the course the organiser publishes, read from its
   GPX or TCX file: only the height every 100 m of the way is kept, never a position. From it and a goal time:

     RUN   even effort, not even pace: every 100 m costs what the grade of it costs a runner at the same heart rate
           (RP_GAP), the flat pace is the one that makes the whole equal to the goal, and each kilometre is the sum of
           its pieces. A slightly faster second half is the one choice. A climb too steep to run at that pace is walked.
     BIKE  the power the course needs, from the physics of a rider on a road bike (RP_BIKE): a little more on the
           climbs, less on the descents and nothing where the bike rolls fast by itself, the mean set so the whole equals
           the goal time — or, with no goal and a known FTP, the share of FTP a ride of that length is held at.

     rpCourseRead(text, name)    {name, km, step, alt:[m every step km], up, down} from a GPX/TCX text, or null
     rpCourseOf(x)               the course a race entry holds, or null
     rpGap(g)                    the pace on grade g % over the flat pace at the same effort
     rpRun(course, o)            {pieces, kms, climbs, sec, flat} for o {sec, km, split:'even'|'neg'}
     rpBike(course, o)           the same with watts and speeds, for o {sec, km, ftp, kg, pos:'hoods'|'drops'}
     rpClimbs(course)            the climbs worth naming: {from, to, gain, grade}
     rpGoal(x)                   the goal time of a race and where it comes from, or null

   Layer rule: domain/ never touches the DOM. */

/* Pace on a grade over the flat pace at the same heart rate, by grade in %: Strava's 2017 model fitted on millions of
   runs (the downhill gain is at most about 12 %, at −8 to −10 %), as measured off Strava itself. @source S940 */
const RP_GAP=[[-30,1.495],[-25,1.273],[-20,1.081],[-15,.941],[-10,.876],[-8,.876],[-6,.891],[-4,.918],[-2,.96],[0,1],[2,1.055],[4,1.135],
  [6,1.228],[8,1.337],[10,1.459],[15,1.846],[20,2.297],[25,2.727],[30,3.158]];
/* The course in pieces of 100 m, each the mean height of the points within 50 m of it (GPS height jumps by metres from
   one point to the next; the last piece takes what is left over); over 100 km pieces grow so the course stays under 1,000 of them. A course is kept only when
   it is at least 1 km long. A climb worth naming climbs 3 % or more on average, over 500 m or more, 20 m up or more,
   and a dip of up to 200 m inside it does not end it. A slightly faster second half: the first half 1 % slower, the
   second 1 % faster. A course file this much longer or shorter than the race is scaled to the race's distance; past
   it, the file is taken as it is. @source S941 */
const RP={STEP:.1,MAXN:1000,MIN:1,CLIMB:{G:3,KM:.5,UP:20,DIP:.2},NEG:.01,FIT:.1};
/* Walking up is quicker than running past the grade a runner would rather walk at that speed: at 5°, 10° and 15° the
   switch is at 1.78, 1.62 and 1.47 m/s; past 15.8° (28 %) walking always costs less. @source S942 */
const RP_WALK={DEG:[5,10,15],MS:[1.78,1.62,1.47],ALL:15.8};
/* A rider on a road bike: drag area on the hoods and in the drops (m²), rolling 0.004, drivetrain 97.6 %, bike 9 kg
   and 1.5 kg of bottles and kit, air at sea level 1.225 kg/m³ thinning with height by the standard atmosphere.
   @source S943 */
const RP_BIKE={CDA:{hoods:.325,drops:.307},CRR:.004,ETA:.976,BIKE:9,KIT:1.5,G:9.81,RHO:1.225,SPLIT:5};
/* Power on a grade: 1.25 % more for every 1 % of climb, at most 5 % over the mean (10 % on a climb under 1 km), and as
   much less going down; none where the bike rolls at 50 km/h or more by itself, and never faster than 60 km/h.
   @source S944 */
const RP_POW={PER:.0125,UP:.05,SHORT:.10,SHORT_KM:1,COAST:50,VMAX:60};
/* The share of FTP a steady ride is held at, by its hours: about one hour at 97.5 %, two and a half at 87.5 %, five at
   75 %, and no less than 70 % past it. @source S945 */
const RP_FTP=[[1,.975],[2.5,.875],[5,.75],[8,.7]];

const rpR=(v,d)=>{const k=Math.pow(10,d||0);return Math.round(v*k)/k};
const rpLerp=(T,x)=>{if(x<=T[0][0])return T[0][1];for(let i=1;i<T.length;i++)if(x<=T[i][0]){const a=T[i-1],b=T[i];return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])}return T[T.length-1][1]};
const rpGap=g=>rpLerp(RP_GAP,Math.max(-30,Math.min(30,g)));

/* ---------- the course ---------- */
/* Every point of the file in order: a track's, else a route's; TCX course or activity points. [{m, ele}] */
function rpPoints(text){
  const kind=trackKind(text); if(!kind)return[];
  const root=trackXml(text), out=[];
  const walk=(e,names)=>e.c.forEach(c=>{if(names.indexOf(c.n)>=0)out.push(c);else walk(c,names)});
  if(kind==='gpx'){walk(root,['trkpt']);if(!out.length)walk(root,['rtept'])}
  else walk(root,['Trackpoint']);
  const pts=[]; let prev=null, m=0;
  out.forEach(p=>{
    const pos=kind==='gpx'?p:trackKid(p,'Position'), at=kind==='gpx'?{lat:parseFloat(trackAttr(p,'lat')),lon:parseFloat(trackAttr(p,'lon'))}:{lat:trackNum(trackKid(pos,'LatitudeDegrees')),lon:trackNum(trackKid(pos,'LongitudeDegrees'))};
    const ele=trackNum(trackKid(p,kind==='gpx'?'ele':'AltitudeMeters'));
    if(!(isFinite(at.lat)&&isFinite(at.lon)&&at.lat!==null&&at.lon!==null))return;
    if(prev)m+=trackStep(prev,at); prev=at;
    pts.push({m:m,ele:ele});
  });
  return pts;
}
/* The course from a file: its length and the height every `step` km, nothing of where it is. */
function rpCourseRead(text,name){
  const pts=rpPoints(String(text||'')), h=pts.filter(p=>p.ele!=null&&isFinite(p.ele));
  if(h.length<2)return null;
  const km=pts[pts.length-1].m/1000; if(!(km>=RP.MIN))return null;
  const step=Math.max(RP.STEP,Math.ceil(km/RP.MAXN*10)/10), n=Math.max(1,Math.round(km/step)), half=step*500, alt=[];
  /* the height as a line through the points, read every 10 m; each piece's height the mean of that line within half a
     piece of it, so sparse points make a slope and dense noisy ones are averaged out */
  let j=0;
  const at=m=>{while(j<h.length-2&&h[j+1].m<m)j++;const A=h[j],B=h[j+1];if(m<=A.m)return A.ele;if(m>=B.m||B.m===A.m)return B.ele;return A.ele+(B.ele-A.ele)*(m-A.m)/(B.m-A.m)};
  const line=[]; for(let m=0;m<=km*1000+1e-6;m+=10)line.push(at(m));
  for(let i=0;i<=n;i++){
    const c=Math.round((i===n?km:i*step)*1000), lo=Math.max(0,Math.ceil((c-half)/10)), hi=Math.min(line.length-1,Math.floor((c+half)/10));
    let s=0;for(let k=lo;k<=hi;k++)s+=line[k];alt.push(rpR(s/(hi-lo+1),1));
  }
  let up=0,down=0; for(let i=1;i<alt.length;i++){const d=alt[i]-alt[i-1];if(d>0)up+=d;else down-=d}
  return{name:String(name||'').slice(0,80),km:rpR(km,2),step:step,alt:alt,up:Math.round(up),down:Math.round(down)};
}
const rpCourseOk=c=>!!(c&&c.km>=RP.MIN&&c.step>0&&Array.isArray(c.alt)&&c.alt.length>=2&&c.alt.every(v=>typeof v==='number'&&isFinite(v)));
const rpCourseOf=x=>x&&rpCourseOk(x.course)?x.course:null;
/* The pieces of a course: {from, km, g} — from and km on the race's distance, g the grade of the ground itself. */
function rpPieces(c,raceKm){
  const k=raceKm>0&&Math.abs(raceKm/c.km-1)<=RP.FIT?raceKm/c.km:1, out=[];
  for(let i=1;i<c.alt.length;i++){
    const a=(i-1)*c.step, len=(i===c.alt.length-1?c.km:i*c.step)-a; if(!(len>0))continue;
    out.push({from:a*k,km:len*k,g:(c.alt[i]-c.alt[i-1])/(len*1000)*100,dz:c.alt[i]-c.alt[i-1]});
  }
  return out;
}
/* The climbs worth naming, on the race's distance. */
function rpClimbs(c,raceKm){
  const P=rpPieces(c,raceKm), out=[]; let i=0;
  while(i<P.length){
    if(P[i].g<RP.CLIMB.G/2){i++;continue}
    let j=i, last=i, dip=0;
    while(j+1<P.length){const g=P[j+1].g;if(g>0){j++;last=j;dip=0}else{dip+=P[j+1].km;if(dip>RP.CLIMB.DIP)break;j++}}
    const l=P.slice(i,last+1), km=l.reduce((s,p)=>s+p.km,0), gain=l.reduce((s,p)=>s+p.dz,0);
    if(km>=RP.CLIMB.KM&&gain>=RP.CLIMB.UP&&gain/(km*10)>=RP.CLIMB.G)out.push({from:rpR(l[0].from,2),to:rpR(l[0].from+km,2),km:rpR(km,2),gain:Math.round(gain),grade:rpR(gain/(km*10),1),i:i,j:last});
    i=last+1;
  }
  return out;
}
/* Pieces added up by whole kilometres (by `per` km): {n, from, km, sec, at, up, down} — at is the clock at its end. */
function rpSplits(P,per,extra){
  const out=[]; let at=0;
  P.forEach(p=>{
    const n=Math.floor(p.from/per+1e-9); let s=out[out.length-1];
    if(!s||s.n!==n){s={n:n,from:n*per,km:0,sec:0,up:0,down:0,w:0,walk:0};out.push(s)}
    s.km+=p.km;s.sec+=p.sec;if(p.dz>0)s.up+=p.dz;else s.down-=p.dz;if(p.w!=null)s.w+=p.w*p.sec;if(p.walk)s.walk+=p.km;
  });
  return out.map(s=>{at+=s.sec;const o={n:s.n+1,from:rpR(s.from,2),km:rpR(s.km,2),sec:Math.round(s.sec),at:Math.round(at),up:Math.round(s.up),down:Math.round(s.down),pace:Math.round(s.sec/s.km),walk:s.walk>s.km/2};
    if(extra){o.w=Math.round(s.w/s.sec);o.kmh=rpR(s.km/(s.sec/3600),1)}return o});
}

/* ---------- running ---------- */
const rpWalkMs=deg=>deg>=RP_WALK.ALL?Infinity:deg<RP_WALK.DEG[0]?0:rpLerp(RP_WALK.DEG.map((d,i)=>[d,RP_WALK.MS[i]]),deg);
function rpRun(c,o){
  if(!rpCourseOk(c)||!(o&&o.sec>0))return null;
  const P=rpPieces(c,o.km), L=P.reduce((s,p)=>s+p.km,0), neg=o.split==='neg';
  P.forEach(p=>{p.f=rpGap(p.g)*(neg?(p.from+p.km/2<L/2?1+RP.NEG:1-RP.NEG):1)});
  const flat=o.sec/P.reduce((s,p)=>s+p.km*p.f,0);   // seconds a flat km at this effort
  P.forEach(p=>{p.sec=p.km*p.f*flat;const v=p.km*1000/p.sec, deg=Math.atan(p.g/100)*180/Math.PI;p.walk=p.g>0&&v<rpWalkMs(deg)});
  const climbs=rpClimbs(c,o.km).map(x=>{const l=P.slice(x.i,x.j+1), sec=l.reduce((s,p)=>s+p.sec,0);
    return Object.assign({},x,{sec:Math.round(sec),pace:Math.round(sec/x.km),walk:l.filter(p=>p.walk).reduce((s,p)=>s+p.km,0)>x.km/2})});
  return{sport:'run',pieces:P,kms:rpSplits(P,1),climbs:climbs,sec:Math.round(P.reduce((s,p)=>s+p.sec,0)),flat:Math.round(flat),km:rpR(L,2)};
}

/* ---------- riding ---------- */
const rpRho=h=>RP_BIKE.RHO*Math.pow(Math.max(0,1-2.25577e-5*h),4.2559);
/* The force of gravity and rolling along the road, N, and the drag factor: P·η = v·(F + K·v²). */
const rpForce=(M,g)=>{const th=Math.atan(g/100);return M*RP_BIKE.G*(RP_BIKE.CRR*Math.cos(th)+Math.sin(th))};
function rpSpeed(P,F,K){                                  // m/s at power P (W) on that road
  const f=v=>v*(F+K*v*v)-P*RP_BIKE.ETA;
  if(P<=0)return F<0?Math.sqrt(-F/K):0;
  let lo=0,hi=40; for(let i=0;i<60;i++){const m=(lo+hi)/2;if(f(m)>0)hi=m;else lo=m}
  return(lo+hi)/2;
}
/* Each piece's power and seconds for a mean power Pm. */
function rpRide(P,Pm,M,cda){
  const vmax=RP_POW.VMAX/3.6, coast=RP_POW.COAST/3.6;
  P.forEach(p=>{
    const F=rpForce(M,p.g), K=.5*rpRho(p.alt)*cda, top=p.short?RP_POW.SHORT:RP_POW.UP;
    let w=Pm*(1+Math.max(-RP_POW.UP,Math.min(top,RP_POW.PER*p.g)));
    if(F<0&&rpSpeed(0,F,K)>=coast)w=0;
    let v=rpSpeed(w,F,K);
    /* never faster than VMAX: the power that holds it, none (and the brakes) where even rolling is faster */
    if(v>vmax){v=vmax;w=Math.max(0,vmax*(F+K*vmax*vmax)/RP_BIKE.ETA)}
    p.w=w;p.sec=p.km*1000/Math.max(v,.5);
  });
  return P.reduce((s,p)=>s+p.sec,0);
}
function rpBike(c,o){
  if(!rpCourseOk(c)||!o||!(o.kg>0))return null;
  const P=rpPieces(c,o.km), M=o.kg+RP_BIKE.BIKE+RP_BIKE.KIT, cda=RP_BIKE.CDA[o.pos]||RP_BIKE.CDA.hoods;
  P.forEach((p,i)=>{p.alt=(c.alt[i]+c.alt[i+1])/2});
  const climbs=rpClimbs(c,o.km); climbs.forEach(x=>{if(x.km<RP_POW.SHORT_KM)for(let i=x.i;i<=x.j;i++)P[i].short=true});
  let Pm, by;
  if(o.sec>0){by='goal';let lo=5,hi=1500;for(let i=0;i<50;i++){const m=(lo+hi)/2;if(rpRide(P,m,M,cda)>o.sec)lo=m;else hi=m}Pm=(lo+hi)/2}
  else if(o.ftp>0){by='ftp';Pm=o.ftp*RP_FTP[0][1];for(let i=0;i<8;i++)Pm=o.ftp*rpLerp(RP_FTP,rpRide(P,Pm,M,cda)/3600)}
  else return null;
  const sec=rpRide(P,Pm,M,cda), mean=P.reduce((s,p)=>s+p.w*p.sec,0)/sec;
  return{sport:'bike',by:by,pieces:P,kms:rpSplits(P,RP_BIKE.SPLIT,true),sec:Math.round(sec),w:Math.round(mean),kmh:rpR(P.reduce((s,p)=>s+p.km,0)/(sec/3600),1),
    climbs:climbs.map(x=>{const l=P.slice(x.i,x.j+1), s=l.reduce((a,p)=>a+p.sec,0);return Object.assign({},x,{sec:Math.round(s),w:Math.round(l.reduce((a,p)=>a+p.w*p.sec,0)/s),kmh:rpR(x.km/(s/3600),1)})}),
    km:rpR(P.reduce((s,p)=>s+p.km,0),2),ftp:o.ftp>0?o.ftp:null,pm:Math.round(Pm)};
}

/* ---------- the goal ---------- */
/* {sec, src:'own'|'plan'|'runs'|'ftp'} — what this race is planned at. own: set on the race itself; plan: the goal of the
   plan to this start; runs: the time the person's own recent runs give (flat, by Riegel; a hilly course then takes
   longer at the same effort, which rpRun works out); for a ride with none of them, its FTP. */
function rpGoal(x){
  if(!x)return null;
  const own=x.pace&&x.pace.sec>0?x.pace.sec:0; if(own)return{sec:own,src:'own'};
  const p=typeof prepList==='function'?prepList().filter(q=>q&&String(q.race||'').slice(2)===x.id).sort((a,b)=>b.made-a.made)[0]:null;
  if(p&&p.goal&&p.goal.sec>0)return{sec:p.goal.sec,src:'plan'};
  if(x.sport==='run'&&x.dist>0&&typeof stpNow==='function'){const n=stpNow(x.dist);if(n&&n.sec>0)return{sec:Math.round(n.sec),src:'runs',flat:true}}
  if(x.sport==='bike'&&typeof thrAt==='function'&&thrAt('power','bike',today())>0)return{sec:0,src:'ftp'};
  return null;
}
/* The plan for a race entry as it stands, or {need:'course'|'goal'|'weight'}. */
function rpPlan(x){
  const c=rpCourseOf(x); if(!c)return{need:'course'};
  const G=rpGoal(x), split=x.pace&&x.pace.split==='neg'?'neg':'even';
  if(x.sport==='run'){
    if(!G)return{need:'goal'};
    if(G.flat){const r=rpRun(c,{sec:G.sec,km:x.dist,split:split});if(!r)return{need:'goal'};
      /* a flat time at the same effort: the course's own time is the flat pace over every piece */
      const d=r.pieces.reduce((s,p)=>s+p.km,0), k=r.pieces.reduce((s,p)=>s+p.km*p.f,0)/d;
      return Object.assign(rpRun(c,{sec:G.sec*k,km:x.dist,split:split}),{goal:{sec:Math.round(G.sec*k),src:G.src,flatSec:G.sec}})}
    return Object.assign(rpRun(c,{sec:G.sec,km:x.dist,split:split})||{need:'goal'},{goal:G});
  }
  const b=typeof srWeight==='function'?srWeight(today()):null, kg=b&&b.kg; if(!(kg>0))return{need:'weight'};
  const ftp=typeof thrAt==='function'?thrAt('power','bike',today())||0:0;
  if(!G)return{need:'goal'};
  const r=rpBike(c,{sec:G.sec,km:x.dist,ftp:ftp,kg:kg,pos:x.pace&&x.pace.pos==='drops'?'drops':'hoods'});
  return r?Object.assign(r,{goal:G}):{need:'goal'};
}
