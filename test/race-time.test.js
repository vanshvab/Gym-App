/* OVERHUMAN — the race time forecast (domain/race-time.js; coordinator for the user, 29 Dec 2026: «прогноз часу на
   старт… Згоден, додавай»). Every expected figure is worked out by hand beside its test from the published formula:
   Riegel 1981 (T2 = T1·(D2/D1)^k), Vickers & Vertosick 2016 (the marathon with the weekly mileage), the critical swim
   speed of Wakayoshi 1992, and the physics of a rider (Martin et al. 1998) solved here by bisection of its own.
     node test/race-time.test.js */
const boot=require('./start-plan-boot.js');
const NAMES='blank,save,calPut,calGet,calSet,rpCourseRead,rpPieces,rpGap,rtFor,rtTrend,rtRace,rtPowerLaw,RT,RT_BAND,RT_VV,RT_OPEN,RP_BIKE,RP_FTP,addDays';
const T='2026-12-14';
const X=boot(NAMES);
let pass=0,fail=0;
const L=[],t=(n,f)=>L.push([n,f]);
const J=x=>JSON.stringify(x);
const ok=(c,m)=>{if(!c)throw new Error(m||'not so')};
const is=(a,b,m)=>{if(J(a)!==J(b))throw new Error((m||'')+' got '+J(a)+' want '+J(b))};
const near=(a,b,tol,m)=>{if(!(Math.abs(a-b)<=tol))throw new Error((m||'')+' got '+a+' want '+b+' ±'+tol)};
const day=n=>X.addDays(T,n);
let N=0;
const run=(d,km,min,o)=>Object.assign({id:'r'+(N++),type:'run',date:day(d),dist:km,dur:min,source:'garmin'},o||{});
const swim=(d,km,min,o)=>Object.assign({id:'s'+(N++),type:'swim',date:day(d),dist:km,dur:min,source:'garmin',pool:25},o||{});
/* five easy 5 km at 6:00 a km: enough runs, none of them the best, and under a quarter of a half marathon */
const easy=()=>[-3,-6,-13,-17,-20].map(d=>run(d,5,30));
const fresh=acts=>{X.fresh(T);X.ST.activities=acts;return X};

t('a half marathon from a 10 km in 50:00 ten days ago is Riegel 1.06, in a band of ±7.5 %',()=>{
  fresh(easy().concat([run(-10,10,50)]));
  const r=X.rtFor('run',21.1);
  /* by hand: (21.1/10)^1.06 = e^(1.06·ln 2.11) = e^(1.06·0.746688) = e^0.791489 = 2.20666; 3000 s × that = 6620 s.
     The band: a half from a 10 km is ±4.5 %, +1 for one doubling past 2× (2.11 > 2), +2 for a training run: ±7.5 %. */
  near(r.mid,6620,1,'mid');is(r.band,[7.5,7.5],'band');near(r.lo,6620*.925,1,'lo');near(r.hi,6620*1.075,1,'hi');is(r.how,'riegel');is(r.on,'flat');
});
t('five runs in six weeks are too few for a forecast: it says how many it needs',()=>{
  fresh(easy().slice(0,4).concat([run(-10,10,50)]));
  const r=X.rtFor('run',21.1); is(r.none,'few');is(r.runs,5);is(r.need,6);
});
t('no run of a quarter of the race: it says how far to run',()=>{
  fresh(easy().concat([run(-10,5,25)]));
  /* a quarter of 21.1 is 5.275 km, so none of the 5 km is enough; rounded up to 5.3 */
  const r=X.rtFor('run',21.1); is(r.none,'short');is(r.km,5.3);
});
t('the marathon is Vickers & Vertosick: Riegel 1.07 and the weekly mileage, not Riegel 1.06',()=>{
  fresh([run(-10,12,60)].concat([-3,-6,-13,-17,-20,-24].map(d=>run(d,15,90))));
  const r=X.rtFor('run',42.195);
  /* by hand, the paper's model with one race: vR = 42195 / (3600·(42.195/12)^1.07); (42.195/12)^1.07 = e^(1.07·1.257400)
     = e^1.345418 = 3.839733, so vR = 42195/13823.04 = 3.052514 m/s. Weekly mileage: 12 + 6 × 15 = 102 km over 8 weeks
     = 12.75 km = 7.922467 miles a week. v = 0.16018617 + 0.83076202·3.052514 + 0.06423826·0.7922467 = 0.160186 + 2.535912
     + 0.050893 = 2.746991 m/s; 42195 / 2.746991 = 15360.6 s, 4:16:01 (Riegel 1.06 would say 3:57). */
  near(r.mid,15361,2,'mid');is(r.how,'vv');is(r.wk,13);
  /* the band: −4/+8 for a marathon, +1 for one doubling past 2× (3.52/2 = 1.76), +2 for a training run */
  is(r.band,[7,11]);
});
t('more running a week makes the same 12 km forecast a faster marathon',()=>{
  fresh([run(-10,12,60)].concat([-3,-6,-13,-17,-20,-24].map(d=>run(d,15,90))));
  const a=X.rtFor('run',42.195).mid;
  X.ST.activities=X.ST.activities.concat([-2,-9,-16,-23,-30,-37,-44,-51].map(d=>run(d,20,130)));
  const b=X.rtFor('run',42.195).mid; ok(b<a,'b '+b+' a '+a);
});
t('past the marathon nothing is forecast',()=>{fresh(easy().concat([run(-10,30,180)]));is(X.rtFor('run',50).none,'far')});
t('a treadmill run and a hilly one are not sources: a flat run outdoors is',()=>{
  fresh(easy().concat([run(-10,10,40,{type:'treadmill'}),run(-11,10,42,{elev:300}),run(-12,10,50)]));
  /* 300 m up over 10 km is 30 m a km, past the 15 m of a flat run; the 50:00 is the one left */
  near(X.rtFor('run',21.1).mid,6620,1);
});
t('a source four weeks old widens the band by one more point',()=>{
  fresh(easy().concat([run(-30,10,50)]));is(X.rtFor('run',21.1).band,[8.5,8.5]);
});
t('on a hilly course the forecast is the flat one times the course\'s grade cost',()=>{
  fresh(easy().concat([run(-10,10,50)]));
  const gpx='<?xml version="1.0"?><gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1"><rte>'+[[60,10,100],[60.018,10,300],[60.036,10,100],[60.1898,10,100]].map(p=>'<rtept lat="'+p[0]+'" lon="'+p[1]+'"><ele>'+p[2]+'</ele></rtept>').join('')+'</rte></gpx>';
  const c=X.rpCourseRead(gpx,'Hills'), P=X.rpPieces(c,21.1), d=P.reduce((s,p)=>s+p.km,0), k=P.reduce((s,p)=>s+p.km*X.rpGap(p.g),0)/d;
  /* 2 km at 10 % up and 2 km down in 21.1: about 1 + (1.459 + 0.876 − 2)/2 · 4/21.1 = 1.03 */
  ok(k>1.02&&k<1.04,'the course climbs: '+k);
  const r=X.rtFor('run',21.1,{course:c}); is(r.on,'course');near(r.mid,6620*k,2);
});

/* ---------- riding ---------- */
/* Martin 1998 on the flat, by hand: P·η = v·(m·g·Crr + ½·ρ·CdA·v²), solved by bisection here. */
const flatV=(P,kg)=>{const M=kg+9+1.5, F=M*9.81*.004, K=.5*1.225*.325;let lo=0,hi=40;for(let i=0;i<80;i++){const m=(lo+hi)/2;if(m*(F+K*m*m)>P*.976)hi=m;else lo=m}return(lo+hi)/2};
t('a ride: the power of its own length from the rider\'s bests, and the time the physics gives at that power',()=>{
  fresh([{id:'b1',type:'bike',date:day(-12),dist:60,dur:120,source:'garmin',best:{60:420,300:300,1200:262,3600:240}}]);
  X.ST.profile.bw=[{date:day(-5),kg:75}];
  const r=X.rtFor('bike',40);
  /* the power law through 300, 1200 and 3600 s by least squares on logs, by hand: ln t = 5.70378, 7.09008, 8.18869 (mean
     6.99418); ln w = 5.70378, 5.56834, 5.48064 (mean 5.58425); b = Σdx·dy/Σdx² = −0.27953/3.10118 = −0.09014 */
  const xs=[300,1200,3600].map(Math.log), ys=[300,262,240].map(Math.log), mx=xs.reduce((a,b)=>a+b)/3, my=ys.reduce((a,b)=>a+b)/3;
  const b=xs.reduce((s,x,i)=>s+(x-mx)*(ys[i]-my),0)/xs.reduce((s,x)=>s+(x-mx)**2,0), a=Math.exp(my-b*mx);
  near(b,-.09014,.0005,'b');
  const w=a*Math.pow(r.mid,b); near(r.w,w,1,'watts for that long');
  near(r.mid,40000/flatV(w,75),3,'time at that power');is(r.how,'curve');
  /* the band: ±3 % at an hour, ±5 at two, a straight line between */
  const h=r.mid/3600; ok(h>1&&h<2,'hours '+h);near(r.band[0],3+2*(h-1),.01,'band');
});
t('a long ride is held at the share of FTP its hours allow, not the 60-minute power stretched',()=>{
  fresh([]);X.ST.profile.bw=[{date:day(-5),kg:70}];
  X.ST.thr={x:{id:'x',kind:'power',sport:'bike',v:250,from:day(-60),at:1,src:'typed',off:false}};
  const r=X.rtFor('bike',180);
  /* by hand from RP_FTP: 97.5 % at 1 h, 87.5 at 2.5, 75 at 5, 70 at 8 — between 5 and 8 hours a straight line */
  const h=r.mid/3600, share=h<=5?.875+(.75-.875)*(h-2.5)/2.5:.75+(.7-.75)*(h-5)/3;
  near(r.w,250*share,1.5,'watts '+r.w+' at '+h.toFixed(2)+' h');near(r.mid,180000/flatV(r.w,70),r.mid*.002,'time (the watts are shown whole, 0.5 W of ~160 is 0.1 % of the time)');is(r.how,'ftp');
  /* the band: +8 % at 6 h and over, +1 for FTP alone; between 2 and 6 h a straight line from 5 to 8 */
  const base=h>=6?8:5+3*(h-2)/4; near(r.band[0],base+1,.01);
});
t('a ride with no weight, or no power and no FTP, is not forecast',()=>{
  fresh([]);is(X.rtFor('bike',40).none,'weight');X.ST.profile.bw=[{date:day(-5),kg:70}];is(X.rtFor('bike',40).none,'data');
});

/* ---------- swimming ---------- */
t('the pool: Riegel 1.03 from the best swim, a 1500 in 30:00 gives a 3800 in 1:18:09',()=>{
  fresh([swim(-8,1.5,30),swim(-15,1,22)]);
  /* (3.8/1.5)^1.03 = e^(1.03·0.929536) = e^0.957422 = 2.604995; 1800 s × that = 4689.0 s. The 1000 m is under a quarter.
     The band: ±3 %, +1 for one doubling past 2× (2.53/2 = 1.27), +2 for training: ±6 %. */
  const r=X.rtFor('swim',3.8); near(r.mid,4689,1);is(r.band,[6,6]);is(r.on,'pool');
});
t('open water: 85 to 93 % of the critical swim speed from the best 200 and 400',()=>{
  fresh([swim(-5,.2,200/60),swim(-6,.4,7)]);
  /* CSS = 200/(420 − 200) = 0.909091 m/s; 1500 m at 93 % 1774.2 s, at 85 % 1941.2 s, the middle at 89 % 1854.0 s */
  const r=X.rtFor('swim',1.5,{open:true}); near(r.lo,1774,1);near(r.hi,1941,1);near(r.mid,1854,1);is(r.how,'css');
  fresh([swim(-5,.2,200/60)]);is(X.rtFor('swim',1.5,{open:true}).none,'css');
});

/* ---------- the trend ---------- */
t('the trend is the forecast again every week: a faster 10 km three weeks ago shows from that week on',()=>{
  fresh(easy().concat([-27,-31,-34,-38,-41].map(d=>run(d,6,36)),[run(-45,10,55),run(-20,10,50)]));
  const L=X.rtTrend('run',21.1);
  ok(L.length>=4,'weeks '+L.length);
  const last=L[L.length-1]; is(last.mid,X.rtFor('run',21.1).mid,'now is the last');
  /* 55:00 → 3300 × 2.20666 = 7282 s; 50:00 → 6620 s */
  const before=L.filter(p=>p.at<day(-20)), after=L.filter(p=>p.at>=day(-20));
  ok(before.length&&before.every(p=>Math.abs(p.mid-7282)<=1),J(before));ok(after.every(p=>Math.abs(p.mid-6620)<=1),J(after));
});
t('a race on the calendar is forecast at its own distance and sport',()=>{
  fresh(easy().concat([run(-10,10,50)]));
  const e=X.calPut({kind:'race',sport:'run',date:day(40),dist:21.1,name:'Oslo'});
  near(X.rtRace(X.calGet(e.id)).mid,6620,1);
});

for(const [n,f] of L){try{f();pass++;console.log('  ✓ '+n)}catch(e){fail++;console.log('  ✗ '+n+'\n    '+(e&&e.stack||e))}}
console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
