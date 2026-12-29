/* OVERHUMAN — the pace of a race over its climbs (domain/race-pace.js; user, 29 Dec 2026: «Роби все одночасно»)
   The courses are real recordings (test/fixtures/summits: a ride over Great Blue Hill, a climb from the Vršič pass),
   written back as the GPX route an organiser publishes: positions and heights, no times. Every expected figure is worked
   out by hand beside its test, from the published numbers: Strava's grade factors, Brill & Kram's walking speeds, the
   physics of a rider (Martin et al. 1998) solved here by hand for one case.
     node test/race-pace.test.js */
const boot=require('./start-plan-boot.js');
const fs=require('fs'),path=require('path');
const NAMES='blank,save,calPut,calGet,calSet,rpCourseRead,rpCourseOf,rpGap,rpRun,rpBike,rpClimbs,rpPlan,rpGoal,rpSpeed,rpForce,rpPieces,RP,RP_POW,RP_FTP,RP_BIKE';
const T='2026-12-14';
let X=boot(NAMES);
let pass=0,fail=0;
const L=[],t=(n,f)=>L.push([n,f]);
const J=x=>JSON.stringify(x);
const ok=(c,m)=>{if(!c)throw new Error(m||'not so')};
const near=(a,b,tol,m)=>{if(!(Math.abs(a-b)<=tol))throw new Error((m||'')+' got '+a+' want '+b+' ±'+tol)};
const gpx=pts=>'<?xml version="1.0"?><gpx version="1.1" creator="test" xmlns="http://www.topografix.com/GPX/1/1"><rte>'+
  pts.map(p=>'<rtept lat="'+p[0]+'" lon="'+p[1]+'"><ele>'+p[2]+'</ele></rtept>').join('')+'</rte></gpx>';
const real=n=>JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','summits',n+'.json'),'utf8')).pts;
/* the haversine on the mean earth, by hand, independent of the app's */
const hav=(a,b)=>{const r=Math.PI/180, la=(b[0]-a[0])*r/2, lo=(b[1]-a[1])*r/2, h=Math.sin(la)**2+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin(lo)**2;return 2*6371000*Math.asin(Math.sqrt(h))};
/* A straight line north from 60°: 0.009° of latitude is 1000.8 m on that earth; height from 100 to 200 m is 10 %. */
const LINE=gpx([[60,10,100],[60.0045,10,150],[60.009,10,200]]);
const FLAT=gpx([[60,10,50],[60.045,10,50]]);   // 5 km on the flat

t('the grade factors are Strava\'s: −9 % runs 12.4 % faster, +5 % halfway between 4 and 6 %, past 30 % held at 30 %',()=>{
  near(X.rpGap(0),1,1e-9);near(X.rpGap(-9),.876,1e-9);near(X.rpGap(5),(1.135+1.228)/2,1e-9);near(X.rpGap(10),1.459,1e-9);
  near(X.rpGap(45),3.158,1e-9);near(X.rpGap(-45),1.495,1e-9);
});
t('a course keeps its length and the height every 100 m, and nothing of where it is',()=>{
  const c=X.rpCourseRead(LINE,'Line'); near(c.km,1,.01,'km');is(c.step,.1);is(c.alt.length,11,'nodes');
  /* the middle of a straight 10 % slope is the mean of a straight line: 150 m; the ends average only their half */
  near(c.alt[5],150,.3,'middle');near(c.alt[0],102.5,.3,'start: 0–50 m');near(c.alt[10],197.5,.6,'end: 950–1000 m, read every 10 m');
  near(c.up,95,1,'up');is(c.down,0,'down');ok(!/lat|lon/.test(J(c)),'no position kept');
});
const is=(a,b,m)=>{if(J(a)!==J(b))throw new Error((m||'')+' got '+J(a)+' want '+J(b))};
t('a real ride\'s length is the sum of its steps, within 0.5 %',()=>{
  const P=real('blue-hills'), c=X.rpCourseRead(gpx(P),'Blue Hills'); let m=0; for(let i=1;i<P.length;i++)m+=hav(P[i-1],P[i]);
  near(c.km,m/1000,m/1000*.005,'km');ok(c.up>0&&c.down>0);
});
t('a file with no height, or under 1 km, is no course',()=>{
  is(X.rpCourseRead(gpx([[60,10,''],[60.02,10,'']])),null);is(X.rpCourseRead(gpx([[60,10,1],[60.005,10,2]])),null);is(X.rpCourseRead('<html></html>'),null);
});
t('running: the pieces add up to the goal, each at its grade\'s factor of the flat pace',()=>{
  const c=X.rpCourseRead(LINE), r=X.rpRun(c,{sec:600,km:0});
  near(r.sec,600,1,'whole');
  /* the flat pace is the goal over the sum of length × factor: piece 5 is 10 % up, so 1.459 × flat */
  const p=r.pieces[5]; near(p.g,10,.2,'grade');near(p.sec/p.km,r.flat*X.rpGap(p.g),.5,'piece pace');
  const sum=r.pieces.reduce((s,q)=>s+q.km*X.rpGap(q.g),0);near(r.flat,600/sum,1,'flat');
});
t('the factor is laid on each 100 m, not on a kilometre\'s net grade: up 10 % then down 10 % costs 1.17 of the flat',()=>{
  const c=X.rpCourseRead(gpx([[60,10,100],[60.0045,10,150],[60.009,10,100]])), r=X.rpRun(c,{sec:1000,km:0});
  const cost=r.pieces.reduce((s,q)=>s+q.km*X.rpGap(q.g),0)/r.pieces.reduce((s,q)=>s+q.km,0);
  /* by hand: (1.459 + 0.876)/2 = 1.1675 on the steady parts; the turn at the top and the ends are flatter */
  ok(cost>1.1&&cost<1.17,'cost '+cost);
});
t('a faster second half: the first half 1 % slower, the second 1 % faster than even',()=>{
  const c=X.rpCourseRead(FLAT), e=X.rpRun(c,{sec:1500,km:0,split:'even'}), n=X.rpRun(c,{sec:1500,km:0,split:'neg'});
  const half=r=>{let a=0,b=0;r.pieces.forEach(p=>{if(p.from+p.km/2<2.5)a+=p.sec;else b+=p.sec});return[a,b]};
  const [a,b]=half(n); near(n.sec,1500,1);near(a/b,1.01/.99,.001,'halves');near(half(e)[0]/half(e)[1],1,.001,'even');
});
t('a climb too steep to run is walked: Brill & Kram\'s switch, and always past 28 %',()=>{
  /* the climb from the Vršič pass: a real track; at 12:00 /km on the flat every piece over 28 % is a walk */
  const c=X.rpCourseRead(gpx(real('mojstrovka'))), r=X.rpRun(c,{sec:c.km*720,km:0});
  const steep=r.pieces.filter(p=>p.g>28.5);ok(steep.length,'the track has pieces over 28 %');ok(steep.every(p=>p.walk),'walked');
  /* 10 % up at 4:00 /km flat is 5:50 /km = 2.85 m/s, far over 1.62 m/s: run */
  const l=X.rpCourseRead(LINE), q=X.rpRun(l,{sec:240*l.km,km:0});ok(q.pieces.every(p=>!p.walk),'run');
  ok(X.rpClimbs(c,0).length>=1,'a climb named');
});
t('a rider: 200 W on the flat at 85 kg on the hoods rolls 9.374 m/s (33.7 km/h), worked out by hand',()=>{
  /* F = 85·9.81·0.004 = 3.335 N; K = ½·1.225·0.325 = 0.19906; 200·0.976 = 195.2 = v(3.335 + 0.19906 v²) → v = 9.374 */
  near(X.rpSpeed(200,X.rpForce(85,0),.5*1.225*.325),9.374,.005);
  /* rolling down 8 % by itself: θ = atan 0.08, cos 0.99681, sin 0.07975; F = 833.85·(0.004·0.99681 − 0.07975) = −63.17 N,
     v = √(63.17/0.19906) = 17.81 m/s = 64 km/h */
  near(X.rpSpeed(0,X.rpForce(85,-8),.5*1.225*.325),17.81,.02);
});
t('riding a real hill to a goal time: the whole is the goal, climbs at most 5 % over the mean (10 % under 1 km), descents never above it, none over 60 km/h',()=>{
  const c=X.rpCourseRead(gpx(real('blue-hills'))), r=X.rpBike(c,{sec:c.km*120,km:0,kg:75});
  near(r.sec,c.km*120,2,'whole');
  const Pm=r.pm; ok(Pm>0);
  r.pieces.forEach(p=>{const v=p.km*3600/p.sec;ok(v<=60.01,'speed '+v);
    if(p.g>0)ok(p.w<=Pm*(p.short?1.1:1.05)+1,'climb '+Math.round(p.w)+' over '+Pm);
    if(p.g<0)ok(p.w<=Pm+1,'descent '+Math.round(p.w)+' over '+Pm)});
  /* a steady 4 % climb over 1 km long: 5 % over the mean */
  const up=r.pieces.filter(p=>p.g>=4&&!p.short); ok(up.length,'climbs of 4 % and more');up.forEach(p=>near(p.w,Pm*1.05,1.5));
});
t('down a 10 % slope the bike rolls past 50 km/h by itself: no pedalling there, and never over 60 km/h',()=>{
  /* 75 + 10.5 kg rolling down 10 %: F = 838.8·(0.004·0.99504 − 0.09950) = −80.12 N, v = √(80.12/0.19906) = 20.06 m/s = 72 km/h */
  const c=X.rpCourseRead(gpx([[60,10,200],[60.0045,10,150],[60.009,10,100]])), r=X.rpBike(c,{sec:100,km:0,kg:75});
  const mid=r.pieces.filter(p=>p.g<-9.5); ok(mid.length);mid.forEach(p=>{is(p.w,0,'power');near(p.km*3600/p.sec,60,.01,'held at 60')});
});
t('down 6 % the bike rolls 55 km/h by itself: that is rest, not a place to push',()=>{
  /* 85.5 kg down 6 % at about 170 m, where the air is 1.225·(1 − 2.25577e-5·170)^4.2559 = 1.2051 kg/m³ (K = 0.19583):
     cos 0.99820, sin 0.05989; F = 838.8·(0.003993 − 0.05989) = −46.89 N, v = √(46.89/0.19583) = 15.47 m/s = 55.7 km/h */
  const c=X.rpCourseRead(gpx([[60,10,200],[60.0045,10,170],[60.009,10,140]])), r=X.rpBike(c,{sec:120,km:0,kg:75});
  const mid=r.pieces.filter(p=>p.g<-5.9); ok(mid.length);mid.forEach(p=>{is(p.w,0,'power');near(p.km*3600/p.sec,55.7,.3,'rolling')});
});
t('a ride with an FTP and no goal is held at the share of FTP its own length allows',()=>{
  const c=X.rpCourseRead(FLAT), r=X.rpBike(c,{ftp:250,km:0,kg:75});
  /* 5 km is well under an hour: 97.5 % of 250 = 244 W on the flat */
  near(r.w,244,1.5);
  const long=X.rpCourseRead(gpx([[60,10,50],[61.6,10,50]]));   // 178 km on the flat
  const q=X.rpBike(long,{ftp:250,km:0,kg:75}), h=q.sec/3600;
  const T=X.RP_FTP; let f=T[T.length-1][1]; for(let i=1;i<T.length;i++)if(h<=T[i][0]){f=T[i-1][1]+(T[i][1]-T[i-1][1])*(h-T[i-1][0])/(T[i][0]-T[i-1][0]);break}
  near(q.w,250*f,2,'share at '+h.toFixed(2)+' h');
});
t('the plan of a race says what it lacks: the course, then the goal; a ride also the weight',()=>{
  X.fresh(T);
  const r=X.calPut({date:'2027-03-01',sport:'run',kind:'race',dist:1});
  is(X.rpPlan(X.calGet(r.id)).need,'course');
  X.calSet(r.id,{course:X.rpCourseRead(LINE)});is(X.rpPlan(X.calGet(r.id)).need,'goal');
  X.calSet(r.id,{pace:{sec:360,split:'even',pos:'hoods'}});const p=X.rpPlan(X.calGet(r.id));near(p.sec,360,1);is(p.goal.src,'own');
  const b=X.calPut({date:'2027-03-02',sport:'bike',kind:'race',dist:5});X.calSet(b.id,{course:X.rpCourseRead(FLAT),pace:{sec:540,split:'even',pos:'hoods'}});
  is(X.rpPlan(X.calGet(b.id)).need,'weight');
  X.ST.profile.bw=[{date:'2026-12-10',kg:70}];const q=X.rpPlan(X.calGet(b.id));near(q.sec,540,2);
  /* the drops are faster at the same power, so the same goal needs fewer watts */
  X.calSet(b.id,{pace:{sec:540,split:'even',pos:'drops'}});ok(X.rpPlan(X.calGet(b.id)).w<q.w,'drops');
});
t('reading the plan writes nothing',()=>{
  X.fresh(T);const r=X.calPut({date:'2027-03-01',sport:'run',kind:'race',dist:1});X.calSet(r.id,{course:X.rpCourseRead(LINE),pace:{sec:360}});
  const was=J(X.ST);X.rpPlan(X.calGet(r.id));X.rpGoal(X.calGet(r.id));is(J(X.ST),was);
});

for(const [n,f] of L){try{f();pass++}catch(e){fail++;console.log('FAIL',n,'\n  ',e.message)}}
console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
