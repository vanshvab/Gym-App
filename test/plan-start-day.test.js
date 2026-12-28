/* A plan saved for later and started a week on began on the day it was made (oddity 6, 27 Dec: the connector read
   «start 2026-12-27» for a plan nobody had trained yet, and the block's statistics counted the days before it).
   A plan with no workout starts the day it is switched on; one already trained, or set to begin later, keeps its day.
     node test/plan-start-day.test.js */
const boot=require('./start-plan-boot.js');
const X=boot('blank,save,activateMeso,newMeso,today');
let pass=0,fail=0;
const t=(n,f)=>{try{f();pass++;console.log('ok  ',n)}catch(e){fail++;console.log('FAIL',n,'\n   ',e.message)}};
const is=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))};
const plan=(id,start)=>({id,name:id,days:[{name:'A',slots:[]}],weeks:4,start,active:false,run:{s:'off',at:1}});

t('a plan saved on 1 Dec and first started on 9 Dec begins on 9 Dec',()=>{
  X.fresh('2026-12-01');const m=plan('p1','2026-12-01');X.ST.mesos=[m];
  X.at('2026-12-09');X.activateMeso(m);
  is(m.start,'2026-12-09');is(m.active,true);
});
t('a plan already trained keeps the day it began when switched on again',()=>{
  X.fresh('2026-12-01');const m=plan('p2','2026-12-01');X.ST.mesos=[m];
  X.ST.sessions=[{id:'s1',date:'2026-12-02',mesoId:'p2',week:1,dayIdx:0,sets:[]}];
  X.at('2026-12-20');X.activateMeso(m);
  is(m.start,'2026-12-01');
});
t('a workout in another plan does not count as training this one',()=>{
  X.fresh('2026-12-01');const m=plan('p3','2026-12-01');X.ST.mesos=[m];
  X.ST.sessions=[{id:'s2',date:'2026-12-02',mesoId:'other',week:1,dayIdx:0,sets:[]}];
  X.at('2026-12-15');X.activateMeso(m);
  is(m.start,'2026-12-15');
});
t('a plan set to begin on a later day keeps that day',()=>{
  X.fresh('2026-12-01');const m=plan('p4','2026-12-28');X.ST.mesos=[m];
  X.at('2026-12-10');X.activateMeso(m);
  is(m.start,'2026-12-28');
});
t('switching to a new plan leaves the old trained one as it was',()=>{
  X.fresh('2026-12-01');const a=plan('pa','2026-11-01'),b=plan('pb','2026-12-01');a.active=true;X.ST.mesos=[a,b];
  X.ST.sessions=[{id:'s3',date:'2026-11-03',mesoId:'pa',week:1,dayIdx:0,sets:[]}];
  X.at('2026-12-12');X.activateMeso(b);
  is([a.start,a.active,b.start,b.active],['2026-11-01',false,'2026-12-12',true]);
});
/* 28 Dec, CI: the shared lifter fixture builds a block that began 21 days ago and switches it on at once; it lost its
   three weeks of workouts to today's start. */
t('a plan built and switched on at once keeps the start it was built with',()=>{
  X.fresh('2026-12-01');X.ST.mesos=[];const m=plan('p5','2026-11-10');
  X.at('2026-12-01');X.activateMeso(m);
  is([m.start,X.ST.mesos.length],['2026-11-10',1]);
});
console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
