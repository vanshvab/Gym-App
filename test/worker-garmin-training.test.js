/* OVERHUMAN — workouts to the watch: the server's route (worker/garmin.js garminWorkouts)

   The order every /api route keeps: no session 401, a bad body 400, then the
   switch. Until GARMIN_TRAINING_ON is "1" (set only once the Training API body
   is written against the portal specification) a good request is refused with
   503 garmin.training_off and nothing goes to Garmin. With the switch on: not
   connected 409, the WORKOUT_IMPORT permission withheld 403.

     node test/worker-garmin-training.test.js
*/
const H=require('./worker-harness.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+', want '+JSON.stringify(b))}
const NET=[]; const net=async u=>{NET.push(String(u));throw new Error('no network in tests: '+u)};
/* steps exactly as domain/garmin-workout.js writes them (see test/garmin-workout.test.js) */
const STEPS=[{messageIndex:0,intensity:0,wktStepName:'Bench Press',durationType:29,durationValue:8,exerciseCategory:0,exerciseName:1,exerciseWeight:80},
  {messageIndex:1,intensity:1,durationType:0,durationValue:120000},{messageIndex:2,durationType:6,durationValue:0,targetValue:3}];
const GOOD={workouts:[{key:'m1:1:0',name:'Upper A · D1 · W1',date:null,steps:STEPS,hash:'x'}]};

(async()=>{
  const W=await H.boot({env:{},net}); const a=W.user('ann');
  const post=(b,who)=>W.call('POST','integrations/garmin/workouts',b,who);
  await t('no session: 401',async()=>is((await post(GOOD)).status,401));
  await t('a bad body is 400 with the field named, never 500',async()=>{
    const cases=[['{}',undefined],[{workouts:[]},'workouts'],[{workouts:Array(61).fill(GOOD.workouts[0])},'workouts'],
      [{workouts:[{name:'x',steps:STEPS}]},'key'],[{workouts:[{key:'k',name:'x'.repeat(61),steps:STEPS}]},'name'],
      [{workouts:[{key:'k',name:'x',date:'10.12.2026',steps:STEPS}]},'date'],[{workouts:[{key:'k',name:'x',steps:[]}]},'steps'],
      [{workouts:[{key:'k',name:'x',steps:Array(101).fill(STEPS[1])}]},'steps'],
      [{workouts:[{key:'k',name:'x',steps:[{durationValue:-1}]}]},'step.durationValue'],
      [{workouts:[{key:'k',name:'x',steps:[{exerciseWeight:'80'}]}]},'step.exerciseWeight'],
      [{workouts:[{key:'k',name:'x',steps:[{wktStepName:'y'.repeat(51)}]}]},'step.name'],['null',undefined],['[1,2',undefined]];
    for(const [b,field] of cases){const r=await post(b,a);is(r.status,400,JSON.stringify(b).slice(0,60));if(field)is(r.data.field,field)}
  });
  await t('a good request while the Training API is off: 503 garmin.training_off, Garmin is not called',async()=>{
    const r=await post(GOOD,a); is([r.status,r.data.error,NET.length],[503,'garmin.training_off',0]);
  });
  await t('switched on: not connected 409; connected without WORKOUT_IMPORT 403',async()=>{
    const W2=await H.boot({env:{GARMIN_TRAINING_ON:'1'},net}); const b=W2.user('ben'), c=W2.user('cat');
    is((await W2.call('POST','integrations/garmin/workouts',GOOD,b)).data.error,'garmin.not_connected');
    await W2.call('GET','integrations/garmin/status',undefined,c);     // makes the tables
    W2.DB.db.prepare("INSERT INTO garmin_connections (user_id,garmin_user_id,status,permissions,created_at,updated_at) VALUES (?,?,?,?,?,?)")
      .run(c.id,'G-cat','active',JSON.stringify(['ACTIVITY_EXPORT','HEALTH_EXPORT']),1,1);
    const r=await W2.call('POST','integrations/garmin/workouts',GOOD,c); is([r.status,r.data.error],[403,'garmin.no_workout_permission']);
  });
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n0 passed, 1 failed');process.exit(1)});
