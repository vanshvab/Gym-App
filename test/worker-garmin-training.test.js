/* OVERHUMAN — workouts to the watch: the server's route (worker/garmin.js garminWorkouts)

   The order every /api route keeps: no session 401, a bad body 400, then the
   switch. Until GARMIN_TRAINING_ON is "1" (set only once the Training API body
   is written against the portal specification) a good request is refused with
   503 garmin.training_off and nothing goes to Garmin. With the switch on: not
   connected 409, the WORKOUT_IMPORT permission withheld 403.

   The queue (worker/garmin-plan.js) is run against a stand-in for the one part only Garmin's specification can fill
   (GW_API): it keeps what it was given the way a calendar would, and refuses when it is told to. What the real
   Training API answers is NOT known here.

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

  /* ---------- the queue ---------- */
  const {pathToFileURL}=require('url'), P=await import(pathToFileURL(require('path').join(__dirname,'../worker/garmin-plan.js')).href);
  /* a ride of three steps with a repeat, by hand from the FIT profile: 600 s warm-up, 2 × 1200 s at 237–249 W (+1000) */
  const RIDE=(lo)=>[{messageIndex:0,intensity:2,durationType:0,durationValue:600000},
    {messageIndex:1,intensity:0,durationType:0,durationValue:1200000,targetType:4,targetValue:0,customTargetValueLow:1000+lo,customTargetValueHigh:1249},
    {messageIndex:2,durationType:6,durationValue:1,targetValue:2}];
  const one=(key,date,lo,name)=>({key:'cal:'+key,name:name||'Threshold',date,sport:'bike',steps:RIDE(lo||237)});
  async function stand(){
    const W=await H.boot({env:{GARMIN_TRAINING_ON:'1',GARMIN_CLIENT_ID:'i',GARMIN_CLIENT_SECRET:'s',GARMIN_TOKEN_KEY:'k'.repeat(32)},net}), u=W.user('dan');
    const G={n:0,has:{},calls:[],say:null,hold:null};
    P.GW_API.put=async(tok,w,had)=>{G.calls.push([had?'change':'new',w.name,w.date]);if(G.hold)await G.hold;if(G.say)throw P.gwRefused(...G.say);
      if(had&&!G.has[had.workout])throw P.gwRefused(404);const id=had?had.workout:'w'+(++G.n);G.has[id]=w;return{workout:id,schedule:'s'+id}};
    P.GW_API.del=async(tok,had)=>{G.calls.push(['gone',had.workout]);if(G.say)throw P.gwRefused(...G.say);if(!G.has[had.workout])throw P.gwRefused(404);delete G.has[had.workout]};
    await W.call('GET','integrations/garmin/status',undefined,u);
    W.DB.db.prepare("INSERT INTO garmin_connections (user_id,garmin_user_id,status,permissions,created_at,updated_at) VALUES (?,?,?,?,?,?)").run(u.id,'G-dan','active',JSON.stringify(['WORKOUT_IMPORT']),1,1);
    G.access=async()=>'token';
    G.send=async(ws,x)=>{const r=await W.call('POST','integrations/garmin/workouts',Object.assign({workouts:ws},x),u);is(r.status,200,JSON.stringify(r.data));return r.data.rows};
    /* the token is this test's own, so the queue is run by hand after each request */
    G.run=()=>P.gwPlanRun({DB:W.DB},u.id,G.access);
    G.rows=()=>W.DB.db.prepare('SELECT key,date,state,error,tries,next_at,busy_until,workout_id FROM garmin_workouts ORDER BY key').all();
    G.now=()=>W.DB.db.prepare('UPDATE garmin_workouts SET next_at=0').run();
    G.W=W;G.u=u;return G;
  }
  await t('switched on before Garmin\'s request is written: still 503, nothing stored',async()=>{
    const G=await stand(), put=P.GW_API.put; P.GW_API.put=null;
    const r=await G.W.call('POST','integrations/garmin/workouts',{workouts:[one('a','2027-01-04')]},G.u); P.GW_API.put=put;
    is([r.status,r.data.error,G.rows().length],[503,'garmin.training_off',0]);
  });
  const quiet=async(G,ws,x)=>{const a=G.access;const put=P.GW_API.put,del=P.GW_API.del;P.GW_API.put=async()=>{throw P.gwRefused(500)};P.GW_API.del=async()=>{throw P.gwRefused(500)};
    await G.send(ws,x);await new Promise(r=>setTimeout(r,20));P.GW_API.put=put;P.GW_API.del=del;G.W.DB.db.prepare("UPDATE garmin_workouts SET tries=0,next_at=0,busy_until=0,state=CASE WHEN state='bad' THEN 'todo' ELSE state END,error=NULL WHERE state<>'ok'").run()};
  await t('a plan reaches Garmin once: sent again unchanged it is not sent again',async()=>{
    const G=await stand(); await quiet(G,[one('a','2027-01-04'),one('b','2027-01-06')],{whole:'2027-01-01'}); await G.run();
    is(G.calls,[['new','Threshold','2027-01-04'],['new','Threshold','2027-01-06']]); is(G.rows().map(r=>r.state),['ok','ok']);
    await G.send([one('a','2027-01-04'),one('b','2027-01-06')],{whole:'2027-01-01'}); await G.run(); is(G.calls.length,2);
  });
  await t('a workout changed or moved replaces the one there; one deleted, skipped or done leaves; a past one stays',async()=>{
    const G=await stand(); await quiet(G,[one('a','2027-01-04'),one('b','2027-01-06'),one('c','2027-01-08')],{whole:'2027-01-01'}); await G.run(); G.calls.length=0;
    await quiet(G,[one('b','2027-01-07',230)],{whole:'2027-01-05'}); await G.run();
    is(G.calls,[['change','Threshold','2027-01-07'],['gone','w3']]);
    is(Object.keys(G.has),['w1','w2']); is([G.has.w2.date,G.has.w2.steps[1].customTargetValueLow],['2027-01-07',1230]);
    is(G.rows().map(r=>r.key+' '+r.state),['cal:a ok','cal:b ok']);
    await quiet(G,[],{whole:'2027-01-05'}); await G.run(); is(Object.keys(G.has),['w1'],'the calendar emptied');
  });
  await t('a gym block sent on its own is not taken off by the calendar, and the other way round',async()=>{
    const G=await stand(); await quiet(G,[one('a','2027-01-04')],{whole:'2027-01-01'}); await quiet(G,[Object.assign({},GOOD.workouts[0])]); await G.run();
    await quiet(G,[],{whole:'2027-01-01'}); await G.run(); is(G.rows().map(r=>r.key),['m1:1:0']);
  });
  await t('deleted in Garmin Connect by hand: a change makes it anew, a removal is simply done',async()=>{
    const G=await stand(); await quiet(G,[one('a','2027-01-04'),one('b','2027-01-05')],{whole:'2027-01-01'}); await G.run(); G.has={}; G.calls.length=0;
    await quiet(G,[one('a','2027-01-04',220)],{whole:'2027-01-01'}); await G.run();
    is(G.calls,[['change','Threshold','2027-01-04'],['new','Threshold','2027-01-04'],['gone','w2']]); is(G.rows().map(r=>[r.key,r.state,r.workout_id]),[['cal:a','ok','w3']]);
  });
  await t('Garmin busy: tried later, as long as it asked; the rest of the account waits; then it arrives',async()=>{
    const G=await stand(); await quiet(G,[one('a','2027-01-04'),one('b','2027-01-05')],{whole:'2027-01-01'}); G.say=[429,900]; const t0=Date.now(); await G.run();
    is(G.calls.length,1,'one call, then quiet'); const r=G.rows()[0]; is([r.state,r.error,r.tries],['todo','later',1]);
    if(!(r.next_at>=t0+900e3&&r.next_at<Date.now()+905e3))throw new Error('Retry-After not kept: '+(r.next_at-t0));
    G.say=null; await G.run(); is(G.rows().map(r=>r.state),['todo','ok']); await G.run(); is(G.rows()[0].state,'todo','before its time'); G.now(); await G.run(); is(G.rows().map(r=>r.state),['ok','ok']);
  });
  await t('tries stop after eight, 5, 10, 20 … minutes apart, and the person can start them again',async()=>{
    const G=await stand(); await quiet(G,[one('a','2027-01-04')],{whole:'2027-01-01'}); G.say=[503]; const gaps=[];
    for(let i=0;i<8;i++){const t0=Date.now();await G.run();const r=G.rows()[0];gaps.push(r.state==='todo'?Math.round((r.next_at-t0)/6e4):r.state);G.now()}
    is(gaps,[5,10,20,40,80,160,320,'bad']); await G.run(); is(G.calls.length,8);
    G.say=null; await P.gwPlanTake({DB:G.W.DB},G.u.id,[one('a','2027-01-04')],{whole:'2027-01-01',again:true}); await G.run(); is(G.rows()[0].state,'ok');
  });
  await t('refused for good: said at once with the reason, not repeated until the workout changes',async()=>{
    for(const [code,why] of [[400,'refused'],[403,'permission'],[401,'connect']]){
      const G=await stand(); await quiet(G,[one('a','2027-01-04')],{whole:'2027-01-01'}); G.say=[code]; await G.run(); await G.run();
      is([G.rows()[0].state,G.rows()[0].error,G.calls.length],['bad',why,code===401?2:1],String(code));
      G.say=null; await quiet(G,[one('a','2027-01-04',210)],{whole:'2027-01-01'}); await G.run(); is(G.rows()[0].state,'ok');
    }
  });
  await t('a token Garmin no longer takes is renewed once and the workout goes',async()=>{
    const G=await stand(), asked=[]; await quiet(G,[one('a','2027-01-04')],{whole:'2027-01-01'}); G.access=async(id,fresh)=>{asked.push(!!fresh);G.say=fresh?null:[401];return'token'}; await G.run();
    is([asked,G.rows()[0].state],[[false,true],'ok']);
  });
  await t('changed while the old one is on its way: Garmin\'s number is kept and the change goes next, as one workout',async()=>{
    const G=await stand(); await quiet(G,[one('a','2027-01-04')],{whole:'2027-01-01'}); let go; G.hold=new Promise(r=>{go=r}); const first=G.run(); await new Promise(r=>setTimeout(r,10));
    const second=G.run();                                  // another worker at the same moment takes nothing
    const {gwPlanTake}=P; await gwPlanTake({DB:G.W.DB},G.u.id,[one('a','2027-01-04',200)],{whole:'2027-01-01'}); go(); await first; await second; G.hold=null;
    is([G.rows()[0].state,G.rows()[0].workout_id,G.calls.length],['todo','w1',1]); await G.run();
    is([Object.keys(G.has),G.has.w1.steps[1].customTargetValueLow,G.rows()[0].state],[['w1'],1200,'ok']);
  });
  await t('Disconnect and a deleted account leave no planned workout on the server; the answer never holds the steps',async()=>{
    const G=await stand(); await quiet(G,[one('a','2027-01-04')],{whole:'2027-01-01'}); const r=await G.W.call('GET','integrations/garmin/workouts',undefined,G.u);
    is(Object.keys(r.data.rows[0]).sort(),['date','error','key','state']);
    await G.W.call('POST','integrations/garmin/disconnect',{},G.u); is(G.rows().length,0);
    const acc=require('fs').readFileSync(require('path').join(__dirname,'../worker/account.js'),'utf8'); if(!/DELETE FROM garmin_workouts WHERE user_id/.test(acc))throw new Error('not in the erasure');
  });
  await t('targets are checked too: a range upside down, a repeat of steps to come, two rows of one key',async()=>{
    const bad=(x,f)=>post({workouts:x},a).then(r=>is([r.status,r.data.field],[400,f]));
    const s=RIDE(237); await bad([one('a','2027-01-04',260)],'step.customTargetValueLow'); await bad([Object.assign(one('a','2027-01-04'),{steps:[s[0],{messageIndex:1,durationType:6,durationValue:1,targetValue:2}]})],'step.repeat');
    await bad([one('a','2027-01-04'),one('a','2027-01-05')],'key'); await bad([Object.assign(one('a','2027-01-04'),{sport:'chess'})],'sport');
  });
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n0 passed, 1 failed');process.exit(1)});
