/* OVERHUMAN — ultra and multi-day starts (domain/ultra.js; Ivan, 29 Dec: «підготовка організму, потім сам івент, а потім
   відпочинок і відновлення»). Every expected number is worked out by hand from the table in docs/science/sources.md
   S960–S975 beside its check, never read off the code. node test/ultra.test.js */
const boot=require('./start-plan-boot.js');
const NAMES='blank,addDays,calPut,calGet,calList,calEntry,calStages,calRaceEnd,stpSizes,stpMake,stpOn,stpBase,ultraOf,ultraGate,ultraTail,ultraDay,ultraNightOf,ultraHold,ultraMarks,ultraLongH,ultraGoalKm,ultraWeek';
const T='2026-12-14';      // a Monday
let X=boot(NAMES);
let pass=0,fail=0;
const L=[],t=(n,f)=>L.push([n,f]);
const J=x=>JSON.stringify(x);
const is=(a,b,m)=>{if(J(a)!==J(b))throw new Error((m||'')+' got '+J(a)+' want '+J(b))};
const ok=(c,m)=>{if(!c)throw new Error(m||'not so')};
const day=(n,from)=>{const x=new Date((from||T)+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
/* 14 weeks of five runs, 64 km a week at 6:00 a km (10 km/h) */
const RUN64=[[0,10],[1,12],[3,12],[5,10],[6,20]];
function past(rows,weeks,sport,pace){for(let w=0;w<weeks;w++)rows.forEach(([d,km],i)=>X.ST.activities.push({id:(sport||'run')+w+'-'+i,type:sport||'run',date:day(-7*(w+1)+d),dist:km,dur:km*(pace||6),source:'garmin'}));X.ST.activities.sort((a,b)=>a.date<b.date?1:-1)}
const one=(d,km,sport,pace)=>{X.ST.activities.push({id:'x'+d+km,type:sport||'run',date:day(d),dist:km,dur:km*(pace||6),source:'garmin'});X.ST.activities.sort((a,b)=>a.date<b.date?1:-1)};

/* ---------- what is an ultra ---------- */
t('a marathon is not an ultra; 50 km is the first tier, 100 km the second, 161 km the third',()=>{
  X.fresh(T);past(RUN64,14);
  is(X.ultraOf({sport:'run',km:42.2}),null);
  is([50,100,161].map(km=>X.ultraOf({sport:'run',km,kmh:10}).tier),[0,1,2]);
  /* 100 km at 10 km/h slowed to 0.75: 100 / 7.5 = 13.3 h */
  is(X.ultraOf({sport:'run',km:100,kmh:10}).hours,13.3);
});
t('a ride of 200 km is still a road plan; 300 km at 25 km/h is about 15 h (slowed to 0.80 past 12 h), the second tier; 18 h set by hours too; 24 h the third',()=>{
  X.fresh(T);
  is(X.ultraOf({sport:'bike',km:200,kmh:25}),null);
  const u=X.ultraOf({sport:'bike',km:300,kmh:25});is([u.hours,u.tier],[15,1]);
  is(X.ultraOf({sport:'bike',hours:18,kmh:25}).tier,1);is(X.ultraOf({sport:'bike',hours:24,kmh:25}).tier,2);
});
t('three days of 40 km running is a multi-day start of the second tier at least; its plan counts one 40 km stage and a third more per day: 40 x 1.6 = 64 km',()=>{
  X.fresh(T);
  const st=[0,1,2].map(i=>({date:day(100+i),t:null,dur:null,dist:40})), u=X.ultraOf({sport:'run',km:120,stages:st,kmh:10});
  is([u.n,u.multi,u.tier,X.ultraGoalKm(u)],[3,true,1,64]);
});

/* ---------- the calendar shape ---------- */
t('a start of three days keeps its stages and their totals; one of one day has none',()=>{
  X.fresh(T);
  const x=X.calPut({date:day(30),sport:'run',kind:'race',dist:999,stages:[{date:day(30),t:420,dur:360,dist:40},{date:day(31),t:420,dur:300,dist:35},{date:day(32),t:null,dur:null,dist:30}]});
  is([x.stages.length,x.dist,x.dur],[3,105,660]);is(X.calStages(x).map(s=>s.dist),[40,35,30]);
  const y=X.calPut({date:day(30),sport:'run',kind:'race',dist:50});is(y.stages,null);is(X.calStages(y).length,1);
  /* stages out of order or not starting on the start's own day are not stages */
  const z=X.calPut({date:day(30),sport:'run',kind:'race',dist:50,stages:[{date:day(31),dist:20},{date:day(32),dist:30}]});is(z.stages,null);
});
t('an 18 h ride from 10:00 ends at 04:00 the next day; that is where the days after it count from',()=>{
  X.fresh(T);const x=X.calPut({date:day(40),t:600,sport:'bike',kind:'race',dur:1080,dist:450});
  is(X.calRaceEnd(x),{date:day(41),min:240});
  /* no start time: 08:00 */
  is(X.calRaceEnd({date:day(40),t:null,dur:600}),{date:day(40),min:1080});
});
t('the night of that ride: 21:00 to 04:00, minutes 1260 to 1680 from its own midnight; a 10 h ride from 07:00 has none',()=>{
  X.fresh(T);is(X.ultraNightOf(600,1080),[[1260,1680]]);is(X.ultraNightOf(420,600),[]);
  /* 40 h from 06:00: two nights, 21:00-06:00 and 21:00-22:00 */
  is(X.ultraNightOf(360,2400),[[1260,1800],[2700,2760]]);
});

/* ---------- who may start ---------- */
t('a runner of 64 km a week whose longest of the year is 20 km may start a 50 km... no: 50 km needs a run of 30 km; offered the marathon first',()=>{
  X.fresh(T);past(RUN64,14);
  const g=X.ultraGate('run',X.ultraOf({sport:'run',km:50,kmh:10}),X.stpBase('run'));
  is([g.code,g.stone,g.need.long,g.has.long],['ultra',42.2,30,20]);
  is(X.stpSizes({sport:'run',km:50,date:day(140),days:[0,1,3,5,6]}).warn.code,'ultra');
  ok(X.stpMake({sport:'run',km:50,date:day(140),days:[0,1,3,5,6],size:'easy'}),'refused: a warning, not a lock (Ivan, 30 Dec)');
  is(X.stpSizes({sport:'run',km:50,date:day(140),days:[0,1,3,5,6]}).nearer,42.2);
});
t('with a 35 km run four months ago, 50 km opens; 100 km stays shut (needs 50 km or 6 h) and offers 50 km',()=>{
  X.fresh(T);past(RUN64,14);one(-120,35);
  is(X.ultraGate('run',X.ultraOf({sport:'run',km:50,kmh:10}),X.stpBase('run')),null);
  const g=X.ultraGate('run',X.ultraOf({sport:'run',km:100,kmh:10}),X.stpBase('run'));is([g.stone,g.need.long,g.need.h],[50,50,6]);
  /* a 6 h run of 32 km (11:15 a km) opens 100 km by its hours */
  one(-100,32,'run',11.25);is(X.ultraGate('run',X.ultraOf({sport:'run',km:100,kmh:10}),X.stpBase('run')),null);
});
t('the usual week is the median of the last eight: one 120 km week among 64s does not open the 100 miler',()=>{
  X.fresh(T);past(RUN64,14);one(-200,85);is(X.ultraWeek('run'),64);
  const g=X.ultraGate('run',X.ultraOf({sport:'run',km:161,kmh:10}),X.stpBase('run'));is(g,null);
  /* 40 km a week: under 55, shut */
  X.fresh(T);past([[1,10],[3,10],[6,20]],14);one(-200,85);ok(X.ultraGate('run',X.ultraOf({sport:'run',km:161,kmh:10}),X.stpBase('run')),'opened on 40 km a week');
});
t('an ultra needs its weeks: 100 km twelve weeks out is too near (sixteen are needed)',()=>{
  X.fresh(T);past(RUN64,14);one(-60,52);
  const S=X.stpSizes({sport:'run',km:100,date:day(7*12+6),days:[0,1,3,5,6]});is(S.warn&&S.warn.code,'near');ok(S.warn.ultra,'not the ultra rule');
});

/* ---------- the plan ---------- */
function plan100(){X.fresh(T);past(RUN64,14);one(-60,52);one(-9,26);const S=X.stpSizes({sport:'run',km:100,date:day(7*22+6),days:[0,1,3,5,6]});ok(!S.stop,'ASSUMPTION BROKEN: '+J(S.stop));const r=S.list.find(x=>x.size==='mid');ok(r&&r.b&&!r.shut,'ASSUMPTION BROKEN: mid '+J(r&&r.shut));return r.b}
t('a 100 km plan: back-to-back days in the build, the second of at most 57 % of the longest, beside it',()=>{
  const b=plan100(), w=b.weeks.filter(w=>w.slots.some(s=>s.b2b));ok(w.length>=3,'only '+w.length+' weeks with two long days');
  w.forEach(w=>{const L=w.slots.find(s=>s.k==='long'&&!s.b2b), B=w.slots.find(s=>s.b2b);ok(L,'a second long day with no longest');ok(B.km<=L.km*.57+.01,B.km+' over 57 % of '+L.km);ok(Math.abs(B.d-L.d)===1,'not beside it');ok(w.phase==='build'||w.phase==='peak','in '+w.phase)});
  ok(!b.weeks.some(w=>(w.light||w.phase==='taper')&&w.slots.some(s=>s.b2b)),'back-to-back in a light or taper week');
});
t('the longest of a 100 km plan never passes 5 hours at the easy speed it is counted at',()=>{
  const b=plan100();b.weeks.forEach(w=>w.slots.filter(s=>s.k==='long').forEach(s=>ok(s.min<=5*60+15,s.km+' km takes '+s.min+' min')));
});
t('a 100 km run from 08:00 at 7.5 km/h ends after 21:00: two long runs end after dark, none in the taper',()=>{
  const b=plan100(), n=[].concat(...b.weeks.map(w=>w.slots.filter(s=>s.night).map(()=>w.phase)));is(n.length,2);ok(n.indexOf('taper')<0,'night in the taper');
});
t('a beginner never gets back-to-back days (level new)',()=>{
  X.fresh(T);past(RUN64,5);one(-20,36);const S=X.stpSizes({sport:'run',km:50,date:day(7*16+6),days:[0,1,3,5,6]});
  ok(X.stpBase('run').level==='new','ASSUMPTION BROKEN: level '+X.stpBase('run').level);
  ok((S.list||[]).some(r=>r.b&&r.b.weeks.some(w=>w.slots.some(s=>s.k==='long'&&s.km>=25))),'ASSUMPTION BROKEN: no plan with long runs '+J(S.stop));
  (S.list||[]).forEach(r=>r.b&&r.b.weeks.forEach(w=>ok(!w.slots.some(s=>s.b2b),'back-to-back for a beginner')));
});

/* ---------- the day ---------- */
t('an 18 h ride: no sleep planned, but the drowsy rule; a stop every 3 h with a 30 min one at 9 h; no driving home',()=>{
  X.fresh(T);const d=X.ultraDay({date:day(40),t:600,sport:'bike',kind:'race',dur:1080,dist:450,kmh:25});
  is(d.stages[0].sleep,[]);is(d.drowsy,true);is(d.drive,true);
  /* stops at 3, 6, 9, 12, 15 h from 10:00 (17 h 30 is past the last half hour); the one at 9 h is the meal */
  is(d.stages[0].stops.map(s=>[s.at,s.min]),[[780,10],[960,10],[1140,30],[1320,10],[1500,10]]);
});
t('a 30 h run: one 20 min nap if drowsy; a 50 h run: naps each night at 01:00; a 70 h run: at least 90 min a night',()=>{
  X.fresh(T);past(RUN64,14);
  is(X.ultraDay({date:day(40),t:600,sport:'run',kind:'race',dur:1800,dist:161}).stages[0].sleep,[{at:null,min:[20,20],k:'nap'}]);
  /* 50 h from 10:00: nights 21:00-06:00 twice; naps at 01:00 = minute 1500 and 2940 */
  is(X.ultraDay({date:day(40),t:600,sport:'run',kind:'race',dur:3000,dist:250}).stages[0].sleep.map(s=>[s.at,s.k]),[[1500,'naps'],[2940,'naps']]);
  is(X.ultraDay({date:day(40),t:600,sport:'run',kind:'race',dur:4200,dist:330}).stages[0].sleep.map(s=>s.min[0]),[90,90,90]);
});
t('three days of riding: eight hours in bed between stages',()=>{
  X.fresh(T);const st=[0,1,2].map(i=>({date:day(40+i),t:480,dur:480,dist:180}));
  is(X.ultraDay({date:day(40),sport:'bike',kind:'race',stages:st,kmh:25}).bed,8);
});

/* ---------- after ---------- */
t('days after: 50 km 3/14/7, 100 km 5/21/7, 161 km 7/28/14; rides 8-12 h 2/7/7, 12-20 h 3/10/7, over 20 h 4/14/7',()=>{
  X.fresh(T);past(RUN64,14);X.ST.profile.born=1990;
  const r=(sp,o)=>{const x=X.ultraTail(Object.assign({sport:sp,level:'mid',age:36},o));return[x.rest,x.calm,x.back]};
  is([r('run',{km:50,kmh:10}),r('run',{km:100,kmh:10}),r('run',{km:161,kmh:10})],[[3,14,7],[5,21,7],[7,28,14]]);
  is([r('bike',{hours:10}),r('bike',{hours:18}),r('bike',{hours:24})],[[2,7,7],[3,10,7],[4,14,7]]);
  /* not an ultra: the season's table */
  is(X.ultraTail({sport:'run',km:42.2}),null);
});
t('three stages add two rest days; a first-timer takes half as many calm days again (21 to 32); from 50 a quarter more (21 to 27)',()=>{
  X.fresh(T);const st=[0,1,2].map(i=>({date:day(100+i),t:null,dur:null,dist:40}));
  is(X.ultraTail({sport:'run',km:120,stages:st,kmh:10,level:'mid',age:30}).rest,7);
  is(X.ultraTail({sport:'run',km:100,kmh:10,level:'new',age:30}).calm,32);is(X.ultraTail({sport:'run',km:100,kmh:10,level:'mid',age:55}).calm,27);
});
t('around a 100 km run on day 60: the gym keeps the legs from 7 days before, rest the 5 days after, calm to day 21, back to day 28; every other sport too',()=>{
  X.fresh(T);past(RUN64,14);X.calPut({date:day(60),sport:'run',kind:'race',dist:100});
  const k=n=>(X.ultraHold(day(n))||{}).k||'';
  is([k(52),k(53),k(59),k(60),k(61),k(65),k(66),k(81),k(82),k(88),k(89)],['','taper','taper','race','rest','rest','calm','calm','back','back','']);
  /* a bike plan reads the same days */
  const M=X.ultraMarks('bike','');ok(M[day(61)].none&&M[day(66)].noHard&&M[day(66)].noLong&&M[day(82)].half,'bike plan does not keep them');
  /* a swim plan does not: its legs are not the run's */
  is(X.ultraMarks('swim',''),{});
});

for(const[n,f]of L){try{f();pass++;console.log('  ok',n)}catch(e){fail++;console.log('  FAIL',n,'\n     ',e.message)}}
console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
