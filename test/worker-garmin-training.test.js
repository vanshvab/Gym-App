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
    P.GW_API.find=async(tok,w,key)=>{G.calls.push(['find',key]);const id=Object.keys(G.has).find(i=>G.has[i].name===w.name&&G.has[i].date===w.date);return id?{workout:id,schedule:'s'+id}:null};
    await W.call('GET','integrations/garmin/status',undefined,u);
    W.DB.db.prepare("INSERT INTO garmin_connections (user_id,garmin_user_id,status,permissions,created_at,updated_at) VALUES (?,?,?,?,?,?)").run(u.id,'G-dan','active',JSON.stringify(['WORKOUT_IMPORT']),1,1);
    G.access=async()=>'token';
    G.send=async(ws,x)=>{const r=await W.call('POST','integrations/garmin/workouts',Object.assign({workouts:ws},x),u);is(r.status,200,JSON.stringify(r.data));return r.data.rows};
    /* the token is this test's own, so the queue is run by hand after each request */
    G.run=()=>P.gwPlanRun({DB:W.DB},u.id,G.access);
    G.rows=()=>W.DB.db.prepare('SELECT key,date,state,error,tries,next_at,busy_until,workout_id FROM garmin_workouts ORDER BY key').all();
    G.now=()=>W.DB.db.prepare('UPDATE garmin_workouts SET next_at=0,hold_until=0').run();
    G.W=W;G.u=u;return G;
  }
  await t('switched on before Garmin\'s request is written: still 503, nothing stored',async()=>{
    const G=await stand(), put=P.GW_API.put; P.GW_API.put=null;
    const r=await G.W.call('POST','integrations/garmin/workouts',{workouts:[one('a','2027-01-04')]},G.u); P.GW_API.put=put;
    is([r.status,r.data.error,G.rows().length],[503,'garmin.training_off',0]);
  });
  const quiet=async(G,ws,x)=>{const a=G.access;const put=P.GW_API.put,del=P.GW_API.del;P.GW_API.put=async()=>{throw P.gwRefused(500)};P.GW_API.del=async()=>{throw P.gwRefused(500)};
    await G.send(ws,x);await new Promise(r=>setTimeout(r,20));P.GW_API.put=put;P.GW_API.del=del;G.W.DB.db.prepare("UPDATE garmin_workouts SET tries=0,next_at=0,busy_until=0,hold_until=0,asked=0,state=CASE WHEN state='bad' THEN 'todo' ELSE state END,error=NULL WHERE state<>'ok'").run()};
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
    G.say=null; await G.run(); is([G.calls.length,G.rows().map(r=>r.state)],[1,['todo','todo']],'before its time, for the whole account');
    /* changed ten times meanwhile: still not one call */
    for(let i=0;i<10;i++){await P.gwPlanTake({DB:G.W.DB},G.u.id,[one('a','2027-01-04',200+i)]);await G.run()} is(G.calls.length,1,'an edit did not wait'); G.now(); await G.run(); is(G.rows().map(r=>r.state),['ok','ok']);
  });
  await t('tries stop after eight, 5, 10, 20 … minutes apart, and the person can start them again',async()=>{
    const G=await stand(); await quiet(G,[one('a','2027-01-04')],{whole:'2027-01-01'}); G.say=[503]; const gaps=[];
    for(let i=0;i<8;i++){const t0=Date.now();await G.run();const r=G.rows()[0];gaps.push(r.state==='todo'?Math.round((r.next_at-t0)/6e4):r.state);G.now()}
    is(gaps,[5,10,20,40,80,160,320,'bad']); await G.run(); is([G.calls.filter(c=>c[0]==='new').length,G.calls.filter(c=>c[0]==='find').length],[8,7],'sent eight times, looked for before each repeat');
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
  const env=G=>({DB:G.W.DB}), take=(G,ws,x,u)=>P.gwPlanTake(env(G),(u||G.u).id,ws,x), nap=ms=>new Promise(r=>setTimeout(r,ms));
  await t('two runs at once and a change between them: one workout at Garmin, never two',async()=>{
    const G=await stand(); await take(G,[one('a','2027-01-01',0,'A'),one('k','2027-01-02',0,'K')]); let go; const gate=new Promise(r=>{go=r}), put=P.GW_API.put; let first=true;
    P.GW_API.put=async(tok,w,had)=>{if(w.name==='A'&&first){first=false;await gate}return put(tok,w,had)};
    const cron=P.gwPlanRun(env(G),null,G.access); await nap(10); await G.run(); await take(G,[one('k','2027-01-02',200,'K')]); go(); await cron; await G.run();
    is(Object.values(G.has).map(w=>w.name).sort(),['A','K']); is(Object.values(G.has).find(w=>w.name==='K').steps[1].customTargetValueLow,1200);
  });
  await t('Garmin took it and the database did not, or no answer came: looked for before it is made again',async()=>{
    const G=await stand(); await take(G,[one('a','2027-01-04')]); const batch=G.W.DB.batch; G.W.DB.batch=async()=>{throw new Error('D1 down')}; await G.run(); G.W.DB.batch=batch;
    is(Object.keys(G.has),['w1']); G.W.DB.db.prepare('UPDATE garmin_workouts SET busy_until=0').run(); await G.run(); is([Object.keys(G.has),G.rows()[0].workout_id,G.rows()[0].state],[['w1'],'w1','ok']); is(G.calls.map(c=>c[0]),['new','find','change']);
    const L=await stand(), put=P.GW_API.put; await take(L,[one('a','2027-01-04')]); P.GW_API.put=async(...x)=>{await put(...x);throw new Error('timeout')}; await L.run(); P.GW_API.put=put; L.now(); await L.run(); is([Object.keys(L.has),L.rows()[0].state],[['w1'],'ok']);
    /* the workout was made and its date refused: the number is kept by note */
    const D=await stand(), p2=P.GW_API.put; await take(D,[one('a','2027-01-04')]); P.GW_API.put=async(tok,w,had,note)=>{const g=await p2(tok,w,had);await note({workout:g.workout});throw P.gwRefused(400)}; await D.run(); P.GW_API.put=p2;
    is([D.rows()[0].workout_id,D.rows()[0].state],['w1','bad']); await take(D,[one('a','2027-01-04',200)]); await D.run(); is(Object.keys(D.has),['w1']);
  });
  await t('one account with hundreds of workouts and a busy Garmin does not hold up another; more than 300 are not taken',async()=>{
    const G=await stand(), v=G.W.user('eve'); G.W.DB.db.prepare("INSERT INTO garmin_connections (user_id,garmin_user_id,status,created_at,updated_at) VALUES (?,?,?,1,1)").run(v.id,'G-eve','active');
    for(let b=0;b<5;b++)is(await take(G,Array.from({length:60},(_,i)=>one('z'+b+'_'+i,'2020-01-01',0,'Z'))),true); is(await take(G,[one('more','2027-01-01')]),false);
    await take(G,[one('e','2027-01-02',0,'EVE')],{},v); const put=P.GW_API.put; P.GW_API.put=async(tok,w,had)=>{if(w.name==='Z'){G.calls.push(['z']);throw P.gwRefused(429)}return put(tok,w,had)};
    await P.gwPlanRun(env(G),null,G.access); is(Object.values(G.has).map(w=>w.name),['EVE']); is(G.calls.filter(c=>c[0]==='z').length,1); await P.gwPlanRun(env(G),null,G.access); is(G.calls.filter(c=>c[0]==='z').length,1,'asked again before its time');
  });
  await t('the account is deleted or Garmin disconnected at any moment: no row, no token and no workout is left behind',async()=>{
    const {eraseUser}=await import(pathToFileURL(require('path').join(__dirname,'../worker/account.js')).href);
    for(const end of [G=>eraseUser(G.W.env,{id:G.u.id,email:'dan@example.no'}),G=>G.W.call('POST','integrations/garmin/disconnect',{},G.u)]){
      const G=await stand(), DB=G.W.DB, batch=DB.batch; let hit=false;                       // between the check and the writing
      DB.batch=async l=>{if(!hit&&l.some(q=>/INSERT INTO garmin_workouts/.test(q.sql))){hit=true;await end(G)}return batch(l)}; await G.W.call('POST','integrations/garmin/workouts',{workouts:[one('a','2027-01-04')]},G.u); DB.batch=batch; is([hit,G.rows().length],[true,0]);
      const F=await stand(); await take(F,[one('a','2027-01-04')]); let go; F.hold=new Promise(r=>{go=r}); const run=F.run(); await nap(10); await end(F); go(); await run; is([F.rows().length,Object.keys(F.has)],[0,[]],'on its way');
    }
  });
  await t('a token renewed while Garmin is being disconnected is not kept, and nothing is sent with it',async()=>{
    const {sealText}=await import(pathToFileURL(require('path').join(__dirname,'../worker/lib/crypto.js')).href), key=Buffer.alloc(32,7).toString('base64'); let go; const gate=new Promise(r=>{go=r}); let n=0;
    const W=await H.boot({env:{GARMIN_CLIENT_ID:'i',GARMIN_CLIENT_SECRET:'s',GARMIN_TOKEN_KEY:key,GARMIN_WEBHOOK_SECRET:'h'},net:async u=>{if(/token/.test(String(u))){if(!n++)await gate;return new Response(JSON.stringify({access_token:'A',refresh_token:'R',expires_in:86400}))}return new Response(null,{status:204})}}), u=W.user('dan');
    const C=await import(pathToFileURL(require('path').join(__dirname,'../worker/garmin.js')).href); await W.call('GET','integrations/garmin/status',undefined,u);
    /* the cron's own renewal, with the switch off: due within 30 days */
    W.DB.db.prepare("INSERT INTO garmin_connections (user_id,garmin_user_id,status,refresh_enc,access_exp,refresh_exp,created_at,updated_at) VALUES (?,?,?,?,0,?,1,1)").run(u.id,'G','active',await sealText(key,'R0'),Date.now()+864e5);
    const cron=C.garminCron(W.env,'https://overhuman.app'); await nap(30); if(!n)throw new Error('the cron renewed nothing'); is((await W.call('POST','integrations/garmin/disconnect',{},u)).status,200); go(); await cron;
    is(W.DB.db.prepare('SELECT status,access_enc a,refresh_enc r FROM garmin_connections').get(),{status:'revoked',a:null,r:null});
  });
  await t('a removal Garmin refused is tried again with the next list; an undated workout keeps its number; a dead token is asked for twice, not per workout',async()=>{
    const G=await stand(); await take(G,[one('a','2027-01-04')]); await G.run(); G.say=[400]; await take(G,[],{whole:'2027-01-01'}); await G.run(); is(G.rows()[0].state,'bad'); G.say=null; await take(G,[],{whole:'2027-01-01'}); await G.run(); is([G.has,G.rows()],[{},[]]);
    const U=await stand(), day=n=>Object.assign(one('x',null,n),{key:'m1'}); await take(U,[day(200)]); await U.run(); U.W.DB.db.prepare('UPDATE garmin_workouts SET updated_at=updated_at-31*86400000').run(); await P.gwPlanClean(env(U)); await take(U,[day(210)]); await U.run(); is(Object.keys(U.has),['w1']);
    const T=await stand(); let asked=0; await take(T,Array.from({length:20},(_,i)=>one('a'+i,'2027-01-01'))); await P.gwPlanRun(env(T),null,async()=>{asked++;throw Object.assign(new Error('token 400'),{status:400})}); is([asked,T.rows().filter(r=>r.error).map(r=>r.error)],[2,['connect']]);
  });
  await t('only what was checked is kept, a date is a date, and the route has a limit',async()=>{
    const G=await stand(), w=one('a','2027-01-04'); w.junk='x'; w.steps=[Object.assign({junk:'x'.repeat(5e5)},w.steps[0])]; await quiet(G,[w]); if(/junk|xxx/.test(G.W.DB.db.prepare('SELECT body FROM garmin_workouts').get().body))throw new Error('stored whole');
    for(const [b,f] of [[{workouts:[one('b',['2027-01-01'])]},'date'],[{workouts:[one('b','2027-13-01')]},'date'],[{workouts:[],whole:['2027-01-01']},'whole']]){const r=await post(b,a);is([r.status,r.data.field],[400,f])}
    let r; for(let i=0;i<121;i++)r=await W.call('GET','integrations/garmin/workouts',undefined,a,{'cf-connecting-ip':'203.0.113.9'}); is(r.status,429);
  });
  /* The code can be live before its table (a new table reaches the live database with the first request, worker/schema.js), and
     the table can fail to be made at all: here the database has everything but it and refuses to create it. */
  await t('the table is not on the live database: sign-in, sync, Garmin status, Disconnect, the cron and deleting the account work, both switches',async()=>{
    const fs=require('fs'),path=require('path'),sql=fs.readFileSync(path.join(__dirname,'../schema.sql'),'utf8').replace(/CREATE TABLE IF NOT EXISTS garmin_workouts \([\s\S]*?\n\);/,'').replace(/CREATE INDEX IF NOT EXISTS idx_garmin_workouts_todo[^;]*;/,'');
    if(/garmin_workouts \(/.test(sql))throw new Error('the table is still in the stand');
    for(const on of ['','1']){
      const box=[],mail=async(u,i)=>{if(String(u)==='https://api.resend.com/emails'){box.push(JSON.parse(i.body));return new Response('{"id":"x"}',{status:200,headers:{'content-type':'application/json'}})}throw new Error('no network in tests: '+u)}, code=()=>box[box.length-1].subject.match(/\b(\d{6})\b/)[1];
      const W=await H.boot({schema:sql,net:mail,env:{GARMIN_TRAINING_ON:on,RESEND_API_KEY:'re_test',MAIL_FROM:'OVERHUMAN <no-reply@overhuman.app>',GARMIN_CLIENT_ID:'i',GARMIN_CLIENT_SECRET:'s',GARMIN_TOKEN_KEY:'k'.repeat(32),GARMIN_WEBHOOK_SECRET:'h'}});
      const prep=W.DB.prepare; let refused=0;
      W.DB.prepare=q=>{const st=prep(q);if(/CREATE (TABLE|INDEX)[^(]*garmin_workouts/.test(q)){const no=()=>{refused++;throw new Error('D1_ERROR: refused')};st._run=no;st.run=async()=>no()}return st};
      const T=n=>W.DB.db.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE name='garmin_workouts'").get().n;
      const ask=await W.call('POST','auth/request',{email:'eve@example.no',lang:'en'}); is(ask.status,200,'sign-in letter '+JSON.stringify(ask.data));
      is((await W.join(W.call('POST','auth/verify',{email:'eve@example.no',code:code(),date:1}))).status,200,'sign-in');
      const u=W.user('dan'); W.DB.db.prepare("INSERT INTO garmin_connections (user_id,garmin_user_id,status,permissions,created_at,updated_at) VALUES (?,?,?,?,?,?)").run(u.id,'G-dan','active',JSON.stringify(['WORKOUT_IMPORT']),1,1);
      is((await W.call('POST','state',{base:0,enc:'json',data:'{"sessions":[]}'},u)).status,200,'sync up'); is((await W.call('GET','state',undefined,u)).status,200,'sync down');
      const st=await W.call('GET','integrations/garmin/status',undefined,u); is([st.status,!!st.data.connected,st.data.training],[200,true,on==='1'],'status');
      const {default:w}=await import(path.join(__dirname,'../worker/index.js')); const waits=[]; await w.scheduled({cron:'* * * * *'},W.env,{waitUntil:p=>waits.push(p)}); await Promise.all(waits);
      is((await W.call('POST','integrations/garmin/disconnect',{},u)).status,200,'disconnect'); is(W.DB.db.prepare('SELECT status FROM garmin_connections').get().status,'revoked');
      await W.call('POST','account/erase/request',{lang:'en'},u); is((await W.call('POST','account/erase',{code:code()},u)).data,{ok:true},'erase');
      is(W.DB.db.prepare('SELECT COUNT(*) n FROM users WHERE id=?').get(u.id).n,0); is(T(),0,'the table appeared, the stand proves nothing'); if(!refused)throw new Error('nobody tried to make the table');
    }
  });
  await t('targets are checked too: a range upside down, a repeat of steps to come, two rows of one key',async()=>{
    const bad=(x,f)=>post({workouts:x},a).then(r=>is([r.status,r.data.field],[400,f]));
    const s=RIDE(237); await bad([one('a','2027-01-04',260)],'step.customTargetValueLow'); await bad([Object.assign(one('a','2027-01-04'),{steps:[s[0],{messageIndex:1,durationType:6,durationValue:1,targetValue:2}]})],'step.repeat');
    await bad([one('a','2027-01-04'),one('a','2027-01-05')],'key'); await bad([Object.assign(one('a','2027-01-04'),{sport:'chess'})],'sport');
  });
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n0 passed, 1 failed');process.exit(1)});
