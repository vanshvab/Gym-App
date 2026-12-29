/* OVERHUMAN — a swim plan minds the gym's heavy upper-body days, not its leg days
   (found 29 Dec 2026: the plan to a swim start kept its hard and long swims away from leg days, as a run does. A swim
   works the back, shoulders, chest and triceps — domain/cardio-rest.js, S43 — so the days it must keep apart from are
   the program's days with heavy upper-body work.)

   What is expected is set by the program built here: one day holds only leg movements, the other only upper-body ones.

     node test/swim-gym-days.test.js                                                                                */
const boot=require('./start-plan-boot.js');
const NAMES='blank,save,addDays,wdOf,today,calItems,stpGym,stpHeavy,exById,newMeso,activateMeso';
const T='2026-12-14';                                      // a Monday
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('  ok  '+n)}catch(e){fail++;console.log('FAIL  '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const eq=(a,b,m)=>ok(JSON.stringify(a)===JSON.stringify(b),(m||'')+' got '+JSON.stringify(a)+', expected '+JSON.stringify(b));
const L=['s_back_squat','s_romanian_deadlift'], U=['s_bench_press','s_barbell_row'];
function days(Y){
  Y.fresh(T);const S=Y.ST;S.profile.sex='m';S.profile.height=178;S.profile.bw=[{date:Y.addDays(T,-1),kg:80}];
  const mk=(name,ids)=>({name,slots:ids.map(exId=>({exId,sets:4,repLow:6,repHigh:10}))});
  const m=Y.newMeso({name:'LU',weeks:5,start:T,goal:'maintain',startRIR:3,endRIR:0,kind:'rp',days:[mk('Lower',L),mk('Upper',U)]});
  S.mesos=[m];Y.activateMeso(m);S.profile.day={train:{days:[2,4]},at:1};Y.save();
  /* the weekdays each program day stands on in the coming two weeks, read off the calendar's own entries */
  const on=[{},{}];Y.calItems(T,Y.addDays(T,13),'gym').forEach(i=>{const x=i.plan;if(x&&!x.skip&&x.meso)on[x.meso.d][Y.wdOf(x.date)]=1});
  const wd=o=>Object.keys(o).map(Number).sort();
  return{lower:wd(on[0]),upper:wd(on[1])};
}
function check(Y){
  const D=days(Y);
  ok(D.lower.length>0&&D.upper.length>0,'ASSUMPTION BROKEN: the program has no days in the calendar: '+JSON.stringify(D));
  ok(JSON.stringify(D.lower)!==JSON.stringify(D.upper),'ASSUMPTION BROKEN: both days fall on the same weekdays, so nothing can be told apart');
  eq(Y.stpGym('run').legs,D.lower,'a run keeps away from:');
  eq(Y.stpGym('bike').legs,D.lower,'a ride keeps away from:');
  eq(Y.stpGym('swim').legs,D.upper,'a swim keeps away from:');
}
const X=boot(NAMES);
t('a run and a ride keep their hard days from the leg day, a swim from the heavy upper-body day',()=>check(X));
t('…proved: with a swim read as a run, the swim keeps away from the leg day and the check fails',()=>{
  let hit=0;const Y=boot(NAMES,(fn,src)=>{if(fn.indexOf('start-plan.js')<0)return src;const out=src.split("sport==='swim'?ex.t==='compound'").join("sport==='no'?ex.t==='compound'");if(out!==src)hit++;return out});
  ok(hit,'the defect was not put back');let threw=false;try{check(Y)}catch(e){threw=true}ok(threw,'with the defect back the check still passes');
});
t('which movements count: a bench press and a row for a swim, a squat for a run, a curl for neither',()=>{
  const h=(id,sp)=>X.stpHeavy(X.exById(id),sp);
  eq([h('s_bench_press','swim'),h('s_barbell_row','swim'),h('s_back_squat','swim'),h('s_barbell_curl','swim')],[true,true,false,false],'swim:');
  eq([h('s_back_squat','run'),h('s_bench_press','run'),h('s_barbell_curl','run')],[true,false,false],'run:');
});
console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
