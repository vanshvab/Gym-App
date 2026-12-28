/* OVERHUMAN — writes the watch history of the same lifter who does not exist (scripts/make-fixture-hevy.js), as the
   app's state holds it after a Garmin Connect archive is imported: test/fixtures/made/garmin.json.

     node scripts/make-fixture-garmin.js            writes the file
     require('./make-fixture-garmin.js').make()     → {name: text}, for test/made-fixtures.test.js

   One seed, and the numbers below. A new watch on 2 October 2023, read until 30 April 2026. The lifter rides to the shops
   and longer on Sundays, runs, has a treadmill and an indoor bike for wet weeks, swims for a spell, lives in the south
   (snow from June to August) and wears the watch in the gym on some days, not on others.
   What the format does and the tests need: effort as raw RPE × 10 beside RPE; zones in seconds that cover the workout,
   some without zones or pulse; activities of 0 minutes and legs of a multisport one; strength sets by Garmin's own
   category and name, the name often missing, sometimes "UNKNOWN"; HRV only from the day the feature was switched on; a
   waking Body Battery on most days, missed nights, two readings of the maximum that are spikes of the strap; bad nights
   and tired weeks on the days listed in BAD; a week in December with rides only and one gym session. */
const fs=require('fs'),path=require('path');
const {workouts}=require('./make-fixture-hevy.js');
const OUT=path.join(__dirname,'..','test','fixtures','made'), SEED=90210, FROM='2023-10-02', TO='2026-04-30';
function dice(seed){let s=seed%2147483647;const u=()=>(s=s*16807%2147483647)/2147483647;
  return{u,int:(a,b)=>a+Math.floor(u()*(b-a+1)),pick:a=>a[Math.floor(u()*a.length)],
    g:()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u())}}
const DAY=864e5, ms=d=>Date.parse(d+'T00:00:00Z'), iso=t=>new Date(t).toISOString().slice(0,10);
const hm=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(Math.floor(m%60)).padStart(2,'0');
const r1=x=>Math.round(x*10)/10, r2=x=>Math.round(x*100)/100, clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const WATCH_MAX=195, MIDS=[0.55,0.65,0.75,0.85,0.95];

/* night by night: [sleep minutes, pulse over the usual, HRV as a share of the usual] on days written out by hand */
const BAD={'2024-02-20':[318,4,null],'2025-02-11':[352,5,0.72],'2025-02-12':[301,6,0.70],'2025-08-20':[371,5,0.70],'2025-08-21':[366,6,0.68],
  '2025-10-28':[401,3,0.84],'2025-10-29':[428,4,0.76],'2025-10-30':[437,3,0.80],'2025-10-31':[411,4,0.74],'2025-11-01':[455,3,0.82],'2025-11-02':[322,5,0.78],'2025-11-03':[309,5,0.79],
  '2025-11-08':[509,0,1.02],'2026-04-03':[402,3,0.80],'2026-04-04':[431,2,0.78],'2026-04-05':[419,3,0.76],'2026-04-06':[396,3,0.80],'2026-04-07':[440,2,0.79],'2026-04-08':[417,3,0.77],'2026-04-09':[409,2,0.80],
  '2026-04-29':[405,2,0.90],'2026-04-30':[327,0,0.74]};

const SPIKE={'2024-07-13':203,'2025-04-06':200};

/* Garmin's own words for a strength set: [category, name or null, usual reps, usual weight; 0 = none given] */
const EX=[['LATERAL_RAISE',null,14,10],['FLYE','CABLE_CROSSOVER',13,15],['TRICEPS_EXTENSION','CABLE_OVERHEAD_TRICEPS_EXTENSION',12,25],['PULL_UP','STANDING_CABLE_PULLOVER',13,25],
  ['CRUNCH','CABLE_CRUNCH',13,45],['BENCH_PRESS','INCLINE_BARBELL_BENCH_PRESS',8,60],['BENCH_PRESS','BARBELL_BENCH_PRESS',7,72.5],['SQUAT','WEIGHTED_BACK_SQUATS',8,85],['ROW','BENT_OVER_ROW_WITH_BARBELL',9,65],
  ['LEG_CURL','WEIGHTED_LEG_CURL',11,50],['ROW','SEATED_CABLE_ROW',10,60],['CORE','RUSSIAN_TWIST',16,10],['CURL','SEATED_DUMBBELL_BICEPS_CURL',10,14],['CURL','DUMBBELL_HAMMER_CURL',10,16],
  ['SQUAT','LEG_PRESS',10,180],['TRICEPS_EXTENSION','WEIGHTED_DIP',8,12.5],['ROW','FACE_PULL',15,30],['PULL_UP','CLOSE_GRIP_LAT_PULLDOWN',10,60],['PULL_UP','WIDE_GRIP_LAT_PULLDOWN',10,55],
  ['CRUNCH','WEIGHTED_LEG_EXTENSIONS',12,55],['HYPEREXTENSION',null,12,0],['LEG_RAISE','HANGING_LEG_RAISE',11,0],['BENCH_PRESS',null,10,50],['CALF_RAISE','WEIGHTED_SEATED_CALF_RAISE',14,45],
  ['CURL','BEHIND_THE_BACK_ONE_ARM_CABLE_CURL',12,12.5],['FLYE','SINGLE_ARM_STANDING_CABLE_REVERSE_FLYE',14,7.5],['TRICEPS_EXTENSION','TRICEPS_PRESSDOWN',12,32.5],['CURL','REVERSE_GRIP_BARBELL_BICEPS_CURL',12,22.5],
  ['PULL_UP','PULL_UP',7,0],['DEADLIFT','BARBELL_DEADLIFT',5,110],['SQUAT','PLIE_SQUAT',12,24],['PULL_UP','KNEELING_UNDERHAND_GRIP_LAT_PULLDOWN',10,50],['PULL_UP','LAT_PULLDOWN',10,60],['SHRUG',null,14,90],
  ['ROW','T_BAR_ROW',10,50],['LATERAL_RAISE','DUMBBELL_LATERAL_RAISE',14,10],['SHRUG','BARBELL_SHRUG',12,90],['SHOULDER_PRESS','OVERHEAD_BARBELL_PRESS',7,42.5],['CURL','BARBELL_BICEPS_CURL',10,30],
  ['LEG_RAISE',null,12,0],['CRUNCH','WEIGHTED_CRUNCH',14,10],['SQUAT','BARBELL_BACK_SQUAT',6,90],['BENCH_PRESS','INCLINE_DUMBBELL_BENCH_PRESS',10,24],['BENCH_PRESS','CLOSE_GRIP_BARBELL_BENCH_PRESS',8,60],
  ['PULL_UP',null,9,0],['CURL','EZ_BAR_PREACHER_CURL',10,25],['TRICEPS_EXTENSION','WEIGHTED_SUSPENDED_DIP',8,5],['CURL','STANDING_ZOTTMAN_BICEPS_CURL',11,10],['SHOULDER_PRESS',null,10,20],['UNKNOWN',null,10,0],
  ['SHOULDER_PRESS','SEATED_DUMBBELL_SHOULDER_PRESS',10,20],['CALF_RAISE','WEIGHTED_STANDING_CALF_RAISE',13,80],['LUNGE','WALKING_DUMBBELL_LUNGE',12,14],['ROW','ONE_ARM_BENT_OVER_ROW',10,32],
  ['DEADLIFT','ROMANIAN_DEADLIFT',9,80],['BENCH_PRESS','DUMBBELL_BENCH_PRESS',10,28],['PUSH_UP','PUSH_UP',15,0],['TRICEPS_EXTENSION','ROPE_PRESSDOWN',13,27.5],['SHOULDER_PRESS','ARNOLD_PRESS',10,16],
  ['CALF_RAISE','STANDING_CALF_RAISE',15,0],['SQUAT','BACK_SQUATS',10,60],['SHRUG','BEHIND_THE_BACK_SMITH_MACHINE_SHRUG',12,70],['CURL','CABLE_BICEPS_CURL',12,27.5],['TRICEPS_EXTENSION','CABLE_KICKBACK',13,7.5],
  ['PULL_UP','WEIGHTED_WIDE_GRIP_PULL_UP',6,5],['PULL_UP','WIDE_GRIP_PULL_UP',7,0],['CRUNCH','CRUNCH',18,0],['LATERAL_RAISE','ONE_ARM_CABLE_LATERAL_RAISE',13,7.5],['CURL','CLOSE_GRIP_EZ_BAR_BICEPS_CURL',10,27.5],
  ['ROW','CABLE_ROW_STANDING',12,40],['CALF_RAISE',null,14,60],['CRUNCH',null,15,0],['PULL_UP','KNEELING_LAT_PULLDOWN',11,50],['HIP_RAISE','BARBELL_HIP_THRUST_ON_FLOOR',12,70],['HIP_STABILITY','WEIGHTED_SLIDING_HIP_ADDUCTION',14,40],
  ['TRICEPS_EXTENSION','LYING_TRICEPS_EXTENSION_TO_CLOSE_GRIP_BENCH_PRESS',10,30],['LATERAL_RAISE','CABLE_DIAGONAL_RAISE',14,7.5],['TRICEPS_EXTENSION','SEATED_DUMBBELL_OVERHEAD_TRICEPS_EXTENSION',11,18],['LEG_CURL','LEG_CURL',12,45]];
const words=(c,s)=>{const w=(s||c).toLowerCase().replace(/_/g,' ');return w[0].toUpperCase()+w.slice(1)};

/* one activity: type, Garmin type, minutes, the mean share of the maximum, km/h or null, climb m/h or null */
const KIND={ride:['bike','cycling',[14,41],[0.60,0.05],[17,2.2],[70,40],7.2],road:['bike','road_biking',[62,150],[0.71,0.03],[25.5,1.8],[190,70],10.4],
  run:['run','running',[21,52],[0.80,0.03],[9.6,0.6],[45,30],10.6],trail:['run','trail_running',[48,95],[0.78,0.03],[7.4,0.6],[260,60],10.9],
  tread:['treadmill','treadmill_running',[18,36],[0.68,0.04],[8.3,0.6],null,9.6],spin:['spin','indoor_cycling',[20,46],[0.65,0.04],[26,2],null,7.6],
  swim:['swim','lap_swimming',[18,42],[0.66,0.04],[2.0,0.2],null,9.1],hike:['hike','hiking',[120,380],[0.57,0.03],[3.3,0.4],[190,60],6.1],
  walk:['walk','walking',[70,170],[0.51,0.03],[4.6,0.3],[40,20],4.2],board:['snowboard','resort_snowboarding',[95,265],[0.56,0.03],[14,2],[1150,150],5.4],
  btour:['snowboard','backcountry_snowboarding',[190,230],[0.68,0.02],[4.2,0.3],[260,40],8.4],ski:['ski','resort_skiing',[110,240],[0.57,0.03],[13,2],[1200,150],5.6],stour:['ski','backcountry_skiing',[180,260],[0.67,0.02],[4.4,0.3],[270,40],8.6],
  gym:['strength','strength_training',[52,104],[0.61,0.03],null,null,6.3]};

function make1(){
  const R=dice(SEED), acts=[], end=ms(TO), start=ms(FROM);
  const lifts={};workouts().forEach(W=>{lifts[iso(W.t)]=W});
  function zones(sec,share){                                     // seconds in five zones whose mean is `share` of the watch's maximum
    const w=MIDS.map(m=>Math.exp(-(((m-share)/0.045)**2)/2)), s=w.reduce((a,b)=>a+b,0);
    const z=w.map(x=>Math.round(x/s*sec*(1+0.12*R.g()*(x/s>0.1)))).map(x=>x<4?0:x), t=z.reduce((a,b)=>a+b,0), k=sec/t;
    return z.map(x=>Math.round(x*k));
  }
  function add(kind,t,min,o){
    o=o||{};const K=KIND[kind], [type,gtype,span,sh,kmh,climb,met]=K;
    const dur=o.dur!=null?o.dur:r1(span[0]+(span[1]-span[0])*Math.pow(R.u(),1.4)), share=o.share||clamp(sh[0]+sh[1]*R.g(),0.5,0.93);
    const a={type,date:iso(t),t:hm(min),ext:'',source:'garmin',gtype,dur};
    if(kmh)a.dist=o.dist||r2(Math.max(0.3,(kmh[0]+kmh[1]*R.g())*dur/60));
    if(climb&&R.u()<0.97)a.elev=Math.max(2,Math.round((climb[0]+climb[1]*R.g())*dur/60));
    const z=zones(dur*60,share), mid=z.reduce((s,x,i)=>s+x*MIDS[i],0)/z.reduce((s,x)=>s+x,0);
    a.hr=Math.round(WATCH_MAX*mid*(1+0.006*R.g()));a.hrMax=o.max||Math.min(188,Math.round(a.hr*(1.13+0.05*R.u())+4));
    a.kcal=Math.round(met*78*dur/60*(1+0.05*R.g()));a.load=Math.round(dur*Math.exp(5.4*(mid-0.55))*0.42);
    a.teA=r1(clamp(0.9+a.load/42,0.8,5));if(R.u()<0.55&&kind!=='tread'&&kind!=='spin')a.teN=r1(clamp(0.3+R.u()*2.6,0.1,4));
    if(kind==='run'||kind==='trail'||kind==='tread'){a.pw=Math.round(a.dist/dur*60*21.5+8*R.g());a.np=a.pw+R.int(5,18);a.cad=R.int(68,84)}
    if(kind==='spin'){a.pw=o.pw||Math.round(300*(share-0.36)+6*R.g());a.np=a.pw+R.int(4,11);a.cad=R.int(58,82)}
    if((kind==='run'||kind==='trail')&&R.u()<0.7)a.vo2=R.int(44,48);
    if(kind==='swim'){a.pool=25;a.cad=R.int(22,28);a.swolf=R.int(44,53)}
    if(kind==='hike'||kind==='walk')a.cad=R.int(18,48);
    if(R.u()<0.62&&!o.quiet){const x=o.rpe||(kind==='gym'?clamp(Math.round(7.6+1.5*R.g()),3,10):clamp(Math.round((mid-0.5)*17+1.6*R.g()+(dur>120?2:0)),1,10));a.rpeRaw=x*10;a.rpe=x}
    a.zones=z;
    if(kind==='gym')gym(a,o);
    acts.push(a);return a;
  }
  let turn=0;
  function gym(a){
    const n=R.int(4,7), ex=[], first=turn;
    for(let i=0;i<n;i++){
      const [c,s,reps,kg]=EX[(first+i*5)%EX.length], sets=R.int(2,5), list=[];
      for(let j=0;j<sets;j++)list.push([Math.max(3,reps+R.int(-2,2)-j%2),kg?r2(kg*(1+0.05*R.int(-1,2))):0]);
      const e={n:words(c,s),cat:c,sub:s,sets,reps:list.reduce((x,y)=>x+y[0],0),top:Math.max(...list.map(x=>x[1]))};
      if(R.u()<0.9)e.s=list;
      ex.push(e);
    }
    turn+=n*3+1;a.ex=ex;a.fit=1;
  }
  /* ---- the calendar ---- */
  const only=ms('2025-12-22'), week=t=>Math.floor((t-ms('2023-10-02'))/(7*DAY));
  for(let t=start;t<=end;t+=DAY){
    const d=iso(t), wd=(new Date(t).getUTCDay()+6)%7, m=+d.slice(5,7), w=week(t), snow=m>=6&&m<=8&&d<'2025-09-01'&&d>='2024-01-01', year=+d.slice(0,4);
    if(t===start)continue;                                       // the first day is worn from noon: nothing trained
    if(t>=only&&t<only+7*DAY){                                   // eleven rides, one gym session, nothing in the training log
      const k=(t-only)/DAY;[[2,1,2,1,2,1,2][k]].forEach(n=>{for(let i=0;i<n;i++)add('ride',t,i?1035+R.int(0,30):540+R.int(0,30))});
      if(k===3)add('gym',t,1125);
      continue;
    }
    if(d==='2025-02-09'){add('run',t,617,{dur:71.4,share:0.885,rpe:9,dist:12.64,max:187});continue}
    if(d==='2025-02-10'){add('road',t,1030,{dur:121.3,share:0.79,rpe:8});continue}
    if(d==='2025-03-08'){add('run',t,570,{dur:41.7,share:0.905,rpe:10,dist:7.31,max:194});continue}
    if(d==='2025-08-17'||d==='2025-08-18'||d==='2025-08-19'){add('road',t,980,{dur:r1(118+R.int(0,30)),share:0.79,rpe:8});add('gym',t,1130,{share:0.66,rpe:8});continue}
    if(d==='2026-03-22'){add('spin',t,1150,{dur:23.6,share:0.60,pw:96,rpe:2});continue}
    if(t<ms('2025-02-01')){                                      // more rides while there is no plan in the gym
      if(wd<5&&R.u()<0.36&&!snow){add('ride',t,505+R.int(0,35));if(R.u()<0.5)add('ride',t,1030+R.int(0,60))}
      if(wd===6&&R.u()<0.42&&!snow)add('road',t,560+R.int(0,90));
    }else if(t<ms('2025-10-01')){
      if(wd<5&&R.u()<0.33&&!snow){add('ride',t,505+R.int(0,35));if(R.u()<0.5)add('ride',t,1030+R.int(0,60))}
      if(wd===6&&R.u()<0.45&&!snow)add('road',t,560+R.int(0,90));
    }else if(wd<6&&R.u()<0.20)add('ride',t,515+R.int(0,40));
    if((wd===1||wd===4)&&R.u()<0.07)add('run',t,700+R.int(0,60));
    if(wd===2&&(m===4||m===5)&&R.u()<0.50)add('tread',t,1085+R.int(0,60));
    if(wd===2&&(m===9||m===3)&&year===2026&&R.u()<0.5)add('tread',t,1085+R.int(0,60));
    if(wd===3&&(m===10||m===11)&&year===2024&&R.u()<0.7)add('swim',t,1140+R.int(0,30));
    if(wd===3&&m===4&&year===2025&&R.u()<0.9)add('swim',t,1140+R.int(0,30));
    if(wd===5&&(m===12||m===1||m===2)&&R.u()<0.24)add('hike',t,560+R.int(0,80));
    if(wd===0&&m===3&&R.u()<0.2)add('walk',t,900+R.int(0,60));
    if(wd===5&&(m===5||m===9)&&R.u()<0.45)add('spin',t,1090+R.int(0,60));
    if(snow&&(wd===5||wd===6||(wd===4&&year===2025))&&R.u()<(year===2024?0.55:0.72)){
      const k=R.u()<0.84?'board':'ski';add(k,t,570+R.int(0,50));if(year===2025&&R.u()<0.12)add(k,t,840+R.int(0,30))}
    if(d==='2024-07-13'||d==='2025-04-06')add(d<'2025'?'board':'road',t,600,{max:SPIKE[d]});              // the strap slips
    if(d==='2025-07-27')add('btour',t,520);
    if(d==='2024-08-18')add('stour',t,510);
    const W=lifts[d];
    if(W?R.u()<0.33:t<ms('2025-04-12')&&(wd===0||wd===2||wd===4)&&R.u()<0.36)
      add('gym',t,W?W.start-R.int(1,6):1090+R.int(0,70),{dur:W?r1(W.min+R.int(0,60)/10+3):null});
  }
  /* ---- what the archive also holds ---- */
  const plain=(o)=>{acts.push(Object.assign({ext:'',source:'garmin'},o))};
  plain({type:'other',date:'2023-11-19',t:'11:20',gtype:'fitness_equipment',dur:95,kcal:610,rpeRaw:80,rpe:8});
  plain({type:'other',date:'2024-01-14',t:'10:45',gtype:'fitness_equipment',dur:105,kcal:640});
  plain({type:'other',date:'2025-03-21',t:'18:40',gtype:'indoor_cardio',dur:31.5,hr:136,hrMax:164,kcal:322,load:48,teA:2.3,zones:[190,540,790,340,30]});
  plain({type:'other',date:'2026-02-22',t:'09:35',gtype:'surfing_v2',dur:52,dist:1.64,hr:118,hrMax:151,kcal:388,load:31,teA:1.8,zones:[960,1290,740,130,0]});
  const two=acts.filter(a=>a.type==='bike'&&a.dur<20).slice(40,42);two.forEach(a=>{delete a.zones});
  acts.sort((x,y)=>(x.date+x.t)<(y.date+y.t)?-1:1);
  /* a multisport workout started by mistake five times: a leg on the feet, a leg of 0 minutes with one exercise */
  const legs=[['2024-11-26','12:20',8.2],['2024-11-26','12:31',0.1],['2024-11-26','12:32',0.1],['2024-12-03','12:25',0.1],['2024-12-03','12:27',0.3]];
  legs.forEach(([date,t,dur],i)=>{
    const run={type:'run',date,t,ext:'',source:'garmin',gtype:'running',dur};if(!i)Object.assign(run,{dist:1.21,elev:3});
    Object.assign(run,{hr:104+i*3,hrMax:121+i*4});if(i<3)Object.assign(run,{kcal:i?1:88});if(!i)Object.assign(run,{load:9,teA:1.1,vo2:45,cad:74});run.leg=i+1;acts.push(run);
    const g={type:'strength',date,t:t.slice(0,4)+String((+t[4]+1)%10),ext:'',source:'garmin',gtype:'strength_training',dur:0,hr:101+i,hrMax:112+i,ex:[{n:'Push up',cat:'PUSH_UP',sub:'PUSH_UP',sets:1,reps:4+i,top:0}],leg:i+1};if(i<3)g.load=0;acts.push(g);
  });
  acts.sort((x,y)=>(x.date+x.t)<(y.date+y.t)?-1:(x.date+x.t)>(y.date+y.t)?1:0);
  acts.forEach((a,i)=>{a.ext='garmin:a'+(i+1);if(a.leg){a.multi='garmin:a'+(acts.length+a.leg);delete a.leg}});

  /* ---- the days ---- */
  const Q=dice(SEED+7), days={}, by={};acts.forEach(a=>{(by[a.date]=by[a.date]||[]).push(a)});
  let acute=300, chronic=300, drift=0;
  for(let t=start;t<=end;t+=DAY){
    const d=iso(t), A=by[d]||[], L=A.reduce((s,a)=>s+(a.load||0),0), bad=BAD[d], y=(by[iso(t-DAY)]||[]).reduce((s,a)=>s+(a.load||0),0);
    acute+=(L*7-acute)/7;chronic+=(L*7-chronic)/28;drift=0.96*drift+0.35*Q.g();
    const season=2.2*Math.sin((t-start)/DAY/365.25*2*Math.PI+0.8), usual=54.5+season+drift;
    const x={rhr:Math.round(usual+(bad?bad[1]+0.4:1.1*Q.g()+y/160)),steps:Math.round(Math.max(1800,7400+2600*Q.g()+A.reduce((s,a)=>s+(/run|tread|hike|walk/.test(a.type)?(a.dist||0)*1150:0),0))),
      akcal:Math.round(260+90*Q.u()+A.reduce((s,a)=>s+(a.kcal||0),0))};
    const im=Math.round(A.reduce((s,a)=>s+(a.zones?(a.zones[1]+a.zones[2]+2*(a.zones[3]+a.zones[4]))/60:0),0));if(im)x.im=im;
    x.stress=Math.round(clamp(31+6*Q.g()+(bad?7:0),14,62));
    if(bad||Q.u()<0.963){
      const total=bad?bad[0]:Math.round(clamp(441+44*Q.g()+(d>='2026-01-01'?-8:0),215,612)), deep=Math.round(total*(0.17+0.03*Q.g())), rem=Math.round(total*(0.21+0.03*Q.g())), awake=Q.int(4,46);
      const e=Math.round(t/1000)+(5*60+50+Q.int(-45,75))*60;                 // UTC: about seven in the morning at home
      x.sleep={deep,light:total-deep-rem,rem,awake,total,score:Math.round(clamp(76+(total-440)/7+5*Q.g(),28,97)),s:e-(total+awake)*60,e};
    }
    if(d>='2024-12-16'&&(bad||Q.u()<0.945)){const h=51*Math.exp(-0.03*season-0.012*drift);x.hrv=Math.round(h*(bad&&bad[2]?bad[2]:Math.exp(0.105*Q.g()-y/2600)))}
    const wake=Math.round(clamp(x.sleep?34+(x.sleep.total-300)*0.24+7*Q.g():40,9,100));
    x.bb={hi:clamp(wake+Q.int(0,3),5,100),lo:Q.int(5,24)};if(x.sleep&&(bad||Q.u()<0.85))x.bb.wake=wake;
    if(d===TO){x.bb={hi:33,lo:7,wake:31}}
    x.resp=Q.int(13,16);if(Q.u()<0.93)x.spo2=Q.int(93,98);
    const ratio=acute/Math.max(60,chronic);
    x.status=t<start+21*DAY?'NO_STATUS':ratio>1.5?'OVERREACHING':ratio>1.25?'STRAINED':ratio>1?'PRODUCTIVE':ratio>0.75?'MAINTAINING':ratio>0.45?'RECOVERY':'DETRAINING';
    x.acute=Math.round(acute);x.chronic=Math.round(chronic);
    if(t>start+6*DAY)x.ready=Math.round(clamp(62+(x.sleep?(x.sleep.total-430)/6:-8)-(ratio-1)*22+7*Q.g(),4,99));
    if(t>start+12*DAY)x.acwr=r1(ratio);
    if(Q.u()<0.01)x.vo2r=Q.int(45,48);
    days[d]=x;
  }
  return{about:'A made-up watch history, written by scripts/make-fixture-garmin.js in the shape the app keeps after a Garmin import. Nobody\'s.',from:FROM,to:TO,acts,days};
}
const make=()=>({'garmin.json':JSON.stringify(make1())});
module.exports={make};
if(require.main===module)Object.entries(make()).forEach(([n,s])=>{fs.writeFileSync(path.join(OUT,n),s);const o=JSON.parse(s);console.log(n+': '+o.acts.length+' activities, '+Object.keys(o.days).length+' days')});
