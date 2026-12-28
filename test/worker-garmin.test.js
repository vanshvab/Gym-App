/* OVERHUMAN — Garmin Connect on the real Worker and the real schema

   Two modes kept apart: Starter Access (OAuth2 PKCE + Garmin's pushes) for
   everyone, under a hard cap with a waitlist; the Personal API (pull with a
   key made on Garmin Connect) for the owner's account only. Garmin itself is
   stood in by a mock that answers the documented endpoints
   (OAuth2PKCE spec: oauth2Confirm, di-oauth2-service/oauth/token,
   wellness-api/rest/user/id, user/registration, user/permissions).

     node test/worker-garmin.test.js
*/
const H=require('./worker-harness.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+', want '+JSON.stringify(b))}
function ok(c,m){if(!c)throw new Error(m||'not true')}

const KEY=Buffer.alloc(32,7).toString('base64'), HOOK='hook0123456789abcdef0123';
const ENV={GARMIN_CLIENT_ID:'cid',GARMIN_CLIENT_SECRET:'csecret',GARMIN_TOKEN_KEY:KEY,GARMIN_WEBHOOK_SECRET:HOOK,
  GARMIN_STARTER_MAX_ACTIVE_USERS:'2',GARMIN_OWNER_EMAIL:'owner@example.no',
  GARMIN_PERSONAL_TOKEN_URL:'https://personal.test/token',GARMIN_PERSONAL_API_BASE:'https://personal.test/api',
  GARMIN_PERSONAL_PATHS:JSON.stringify({activities:'/activities?from={from}&to={to}',sleep:'/sleep?start={fromDate}&end={toDate}'})};

/* Garmin, as the spec describes it. Each code maps to a Garmin user. */
const NETLOG=[]; let PERSONAL429=false;
/* The token endpoint answers with the bare JWT as text (Garmin's client, auth.py, reads response.text and the exp claim). */
const b64u=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const JWT=b64u({alg:'RS256'})+'.'+b64u({exp:Math.floor(Date.now()/1000)+86400,scope:['PERSONAL_API_FITNESS_READ']})+'.sig';
const J=(o,s)=>new Response(JSON.stringify(o),{status:s||200,headers:{'content-type':'application/json'}});
async function net(url,init){
  url=String(url); const body=init&&init.body?String(init.body):''; NETLOG.push((init&&init.method||'GET')+' '+url);
  if(url==='https://diauth.garmin.com/di-oauth2-service/oauth/token'){
    const f=new URLSearchParams(body);
    if(f.get('grant_type')==='authorization_code'){
      if(!f.get('code_verifier')||f.get('client_secret')!=='csecret')return J({error:'invalid'},400);
      return J({access_token:'AT-'+f.get('code'),refresh_token:'RT-'+f.get('code'),expires_in:86400,refresh_token_expires_in:7775998,token_type:'bearer'});
    }
    return J({access_token:'AT2',refresh_token:'RT2',expires_in:86400,refresh_token_expires_in:7775998});
  }
  const auth=(init&&init.headers&&(init.headers.authorization||init.headers.Authorization))||'';
  if(url==='https://apis.garmin.com/wellness-api/rest/user/id')return J({userId:'G-'+auth.replace('Bearer AT-','')});
  if(url==='https://apis.garmin.com/wellness-api/rest/user/permissions')return J(['ACTIVITY_EXPORT','HEALTH_EXPORT']);
  if(url==='https://apis.garmin.com/wellness-api/rest/user/registration')return new Response(null,{status:204});
  if(url==='https://personal.test/token'){if(!/^ApiKey \S{16,}$/.test(auth))return new Response('',{status:401});if(PERSONAL429)return new Response('',{status:429,headers:{'retry-after':'120'}});return new Response(JWT,{status:200})}
  /* Garmin's real Personal API host and paths (garmin/connect-personal-api-python, client.py), Connect-format replies. */
  if(url==='https://personal.connectapi.garmin.com/personalapitoken-service/personal-api/personal-api-key/token')return /^ApiKey \S{16,}$/.test(auth)?new Response(JWT,{status:200}):new Response('',{status:401});
  if(url.startsWith('https://personal.connectapi.garmin.com/')){
    if(auth!=='Bearer '+JWT)return new Response('',{status:401});
    const p=new URL(url);
    if(p.pathname==='/activitylist-service/activities/search/activities'&&p.searchParams.get('startDate')&&p.searchParams.get('endDate'))
      return J([{activityId:777,activityName:'Evening Run',activityType:{typeKey:'running'},startTimeLocal:'2026-12-07 19:10:00',startTimeGMT:'2026-12-07 18:10:00',duration:2700,distance:7500,averageHR:148,maxHR:171,calories:520}]);
    if(p.pathname==='/sleep-service/sleep/dailySleepSummariesByDate')return J([{dailySleepDTO:{calendarDate:'2026-12-08',deepSleepSeconds:4800,lightSleepSeconds:13200,remSleepSeconds:6000,awakeSleepSeconds:900,sleepScores:{overall:{value:81}}}}]);
    if(/^\/hrv-service\/hrv\/daily\/\d{4}-\d\d-\d\d\/\d{4}-\d\d-\d\d$/.test(p.pathname))return J({hrvSummaries:[{calendarDate:'2026-12-08',lastNightAvg:54}]});
    if(p.pathname.startsWith('/usersummary-service/stats/stress/daily/'))return new Response('',{status:403});
    if(p.pathname==='/usersummary-service/v2/dailysummaries')return new Response('',{status:200});
  }
  if(url.startsWith('https://personal.test/api/activities'))return J([{activityId:9001,activityType:'RUNNING',startTimeInSeconds:1765180800,startTimeOffsetInSeconds:3600,durationInSeconds:1800,distanceInMeters:5000,averageHeartRateInBeatsPerMinute:150,deviceName:'Forerunner 965'}]);
  if(url.startsWith('https://personal.test/api/sleep'))return J({sleep:[{calendarDate:'2026-12-08',deepSleepDurationInSeconds:3600,lightSleepDurationInSeconds:12000,remSleepInSeconds:5400,awakeDurationInSeconds:600,startTimeInSeconds:1765150000,durationInSeconds:21600}]});
  throw new Error('network unavailable in tests: '+url);
}

(async()=>{
  const W=await H.boot({env:ENV,net});
  const a=W.user('anna'), b=W.user('bohdan'), c=W.user('chris'), d=W.user('dana'), owner=W.user('owner');
  const q=sql=>W.DB.db.prepare(sql).all();
  /* Connect: the app is given Garmin's URL; the browser comes back with code and state. */
  const start=async who=>{const r=await W.call('POST','integrations/garmin/connect',{},who);return r};
  /* The browser that asked carries the cookie the connect answer set. */
  const pin=startRes=>((startRes.headers.get('set-cookie')||'').match(/^oh_gm=[0-9a-f]+/)||[''])[0];
  const back=async(startRes,code,cookie)=>{
    const u=new URL(startRes.data.url), state=u.searchParams.get('state');
    const res=await W.fetchRaw(new Request('https://overhuman.app/api/integrations/garmin/oauth/callback?code='+code+'&state='+state,
      {headers:{cookie:cookie===undefined?pin(startRes):cookie}}));
    await W.settle(); return res.headers.get('location');
  };

  await t('Connect sends to Garmin with PKCE (S256), a state and the callback address',async()=>{
    const r=await start(a); is(r.status,200);
    const u=new URL(r.data.url);
    is([u.origin+u.pathname,u.searchParams.get('code_challenge_method'),u.searchParams.get('redirect_uri'),u.searchParams.get('client_id')],
       ['https://connect.garmin.com/oauth2Confirm','S256','https://overhuman.app/api/integrations/garmin/oauth/callback','cid']);
    ok(u.searchParams.get('code_challenge').length===43,'a SHA-256 challenge');
    is(await back(r,'anna'),'/?garmin=connected');
  });
  await t('a Garmin approval coming back in a browser that did not start the connection links nothing',async()=>{
    const r=await start(owner); is(r.status,200);
    const sc=r.headers.get('set-cookie')||'';
    ok(/^oh_gm=[0-9a-f]{48}; Path=\/api\/integrations\/garmin; Max-Age=600; HttpOnly; Secure; SameSite=Lax$/.test(sc),'the state is pinned to the browser: '+sc);
    const other=await start(d);                                     // another account's own flow and cookie
    is(await back(r,'owner',''),'/?garmin=expired','no cookie');
    is(await back(r,'owner',pin(other)),'/?garmin=expired','another flow\'s cookie');
    is(q("SELECT COUNT(*) n FROM garmin_connections WHERE user_id='"+owner.id+"'")[0].n,0,'nothing linked');
    is(q("SELECT used_at FROM garmin_oauth_flow WHERE user_id='"+owner.id+"'")[0].used_at,null,'the flow is left for the browser that started it');
    W.DB.db.prepare('DELETE FROM garmin_oauth_flow WHERE user_id IN (?,?)').run(owner.id,d.id);
  });
  await t('the tokens are sealed at rest: no token in the database in the clear',async()=>{
    const row=q("SELECT * FROM garmin_connections WHERE user_id='"+a.id+"'")[0];
    is([row.status,row.garmin_user_id],['active','G-anna']);
    ok(!/AT-anna|RT-anna/.test(JSON.stringify(row)),'a token in the clear');ok(/^v1\./.test(row.access_enc),'sealed');
  });
  await t('a state used once cannot be used again',async()=>{
    const r=await start(b); const first=await back(r,'bohdan'); is(first,'/?garmin=connected');
    const u=new URL(r.data.url);
    const again=await W.fetchRaw(new Request('https://overhuman.app/api/integrations/garmin/oauth/callback?code=x&state='+u.searchParams.get('state'),{headers:{cookie:pin(r)}}));
    is(again.headers.get('location'),'/?garmin=expired');
  });
  await t('the cap (2 here): the third person is refused with 409 and put on the waitlist',async()=>{
    const r=await start(c); is([r.status,r.data.error,r.data.waitlist.position],[409,'garmin.full',1]);
    const s=await W.call('GET','integrations/garmin/status',undefined,c);
    is([s.data.full,s.data.waitlist.position,s.data.connected],[true,1,null]);
  });
  await t('the cap holds at the link too: someone who started while there was room is refused on return, and Garmin is told',async()=>{
    await W.call('POST','integrations/garmin/disconnect',{},b);            // a slot frees and is offered to Chris (held 48 h)
    const r=await start(d); is(r.status,409,'Dana: the free slot is held for Chris');
    const rc=await start(c); is(rc.status,200,'Chris may connect');
    /* Dana started earlier on another phone… simulated: a flow row for Dana. */
    const stDana='d'.repeat(48);
    W.DB.db.prepare("INSERT INTO garmin_oauth_flow (state,user_id,verifier,created_at,expires_at) VALUES (?,?,'verifier-dana',1,?)").run(stDana,d.id,Date.now()+60000);
    is(await back(rc,'chris'),'/?garmin=connected');
    NETLOG.length=0;
    const res=await W.fetchRaw(new Request('https://overhuman.app/api/integrations/garmin/oauth/callback?code=dana&state='+stDana,{headers:{cookie:'oh_gm='+stDana}}));await W.settle();
    is(res.headers.get('location'),'/?garmin=full');
    ok(NETLOG.some(x=>/DELETE .*user\/registration/.test(x)),'Garmin not told to drop the extra registration');
    is(q("SELECT COUNT(*) n FROM garmin_connections WHERE status='active'")[0].n,2,'never more than the cap');
  });
  await t('webhooks: a wrong secret is 404, the right one 200 at once',async()=>{
    is((await W.call('POST','integrations/garmin/webhooks/wrongwrongwrongwrong/activities',{activities:[]})).status,404);
    is((await W.call('POST','integrations/garmin/webhooks/'+HOOK+'/activities',{activities:[]})).status,200);
  });
  const act={userId:'G-anna',summaryId:'s1',activityId:111,activityType:'RUNNING',startTimeInSeconds:1765180800,startTimeOffsetInSeconds:3600,durationInSeconds:2400,distanceInMeters:8000,averageHeartRateInBeatsPerMinute:148,deviceName:'Forerunner 965'};
  await t('a push is stored once however often it is sent, and becomes a record',async()=>{
    for(let i=0;i<3;i++)await W.call('POST','integrations/garmin/webhooks/'+HOOK+'/activities',{activities:[act]});
    await W.settle();
    is(q("SELECT COUNT(*) n FROM garmin_events WHERE kind='activity'")[0].n,1,'events');
    const r=await W.call('GET','integrations/garmin/data?since=0',undefined,a);
    is(r.data.records.map(x=>[x.source,x.kind,x.ext,x.device,x.data.type,x.data.dist,x.data.dur,x.data.t]),[['garmin_starter','activity','garmin:111','Forerunner 965','run',8,40,'09:00']]);
    is(q("SELECT payload FROM garmin_events")[0].payload,null,'the payload is dropped once processed');
  });
  await t('an updated summary (same id, new figures) updates the record; days, sleep, HRV and Body Battery map to the app\'s fields',async()=>{
    await W.call('POST','integrations/garmin/webhooks/'+HOOK+'/activities',{activities:[Object.assign({},act,{distanceInMeters:8100})]});
    await W.call('POST','integrations/garmin/webhooks/'+HOOK+'/dailies',{dailies:[{userId:'G-anna',summaryId:'d1',calendarDate:'2026-12-08',restingHeartRateInBeatsPerMinute:52,steps:9000,averageStressLevel:31}]});
    await W.call('POST','integrations/garmin/webhooks/'+HOOK+'/sleeps',{sleeps:[{userId:'G-anna',summaryId:'z1',calendarDate:'2026-12-08',deepSleepDurationInSeconds:3600,lightSleepDurationInSeconds:14400,remSleepInSeconds:5400,awakeDurationInSeconds:600,overallSleepScore:{value:82}}]});
    await W.call('POST','integrations/garmin/webhooks/'+HOOK+'/hrv',{hrv:[{userId:'G-anna',summaryId:'h1',calendarDate:'2026-12-08',lastNightAvg:61}]});
    await W.call('POST','integrations/garmin/webhooks/'+HOOK+'/stress',{stressDetails:[{userId:'G-anna',summaryId:'b1',calendarDate:'2026-12-08',bodyBatteryValuesTimeOffsetMap:{0:40,3600:85,7200:22}}]});
    await W.settle();
    const r=(await W.call('GET','integrations/garmin/data?since=0',undefined,a)).data.records;
    const by=k=>r.find(x=>x.kind===k).data;
    is([by('activity').dist,by('daily').rhr,by('sleep').sleep.total,by('sleep').sleep.score,by('hrv').hrv,by('stress').bb],[8.1,52,390,82,61,{hi:85,lo:22}]);   // sleep: 60 deep + 240 light + 90 REM minutes
  });
  /* F3, 15 Dec: for a Garmin Connect (push) user Body Battery vanished from the card, the week and
     Patterns — the push stored {hi, lo} and every rule reads the waking value. Worked by hand: the night
     runs 23:00Z → 06:00Z (startTimeInSeconds + 25 200 s); the day's curve starts at the same 23:00Z
     (local midnight at +1 h) with readings at +0 h 20, +3 h 55, +7 h 71, +7 h 03 min 70, +10 h 60. The last
     reading inside the night is the one at +7 h: 71. Highest 71, lowest 20. The stress push comes FIRST
     here, so the waking value can only appear once the night arrives. F11: the night keeps its offset, 3600. */
  await t('Body Battery on waking reaches a push user: the last reading of the night, whichever push comes first',async()=>{
    const s0=Date.UTC(2026,11,8,23,0,0)/1000;
    await W.call('POST','integrations/garmin/webhooks/'+HOOK+'/stress',{stressDetails:[{userId:'G-anna',summaryId:'b2',calendarDate:'2026-12-09',
      startTimeInSeconds:s0,startTimeOffsetInSeconds:3600,averageStressLevel:28,bodyBatteryValuesTimeOffsetMap:{0:20,10800:55,25200:71,25380:70,36000:60}}]});
    await W.settle();
    let r=(await W.call('GET','integrations/garmin/data?since=0',undefined,a)).data.records;
    const day=()=>r.find(x=>x.kind==='stress'&&x.date==='2026-12-09').data;
    is(day().bb,{hi:71,lo:20},'before the night: ');
    ok(!('bbm' in day()),'the curve stays on the server');
    await W.call('POST','integrations/garmin/webhooks/'+HOOK+'/sleeps',{sleeps:[{userId:'G-anna',summaryId:'z2',calendarDate:'2026-12-09',
      startTimeInSeconds:s0,startTimeOffsetInSeconds:3600,durationInSeconds:25200,deepSleepDurationInSeconds:3600,lightSleepDurationInSeconds:14400,remSleepInSeconds:5400}]});
    await W.settle();
    r=(await W.call('GET','integrations/garmin/data?since=0',undefined,a)).data.records;
    is(day().bb,{hi:71,lo:20,wake:71},'after the night: ');
    const n=r.find(x=>x.kind==='sleep'&&x.date==='2026-12-09').data.sleep;
    is([n.s,n.e,n.o],[s0,s0+25200,3600],'the night and its clock: ');
    /* The other order, by hand: night 22:30Z for 8 h → 06:30Z; the curve from 23:00Z reads 30, then 64 at
       +6 h (05:00Z), 66 at +7 h 30 (06:30Z, the night's last second), 63 at +8 h 30. On waking: 66. */
    const s1=Date.UTC(2026,11,9,22,30,0)/1000, t1=Date.UTC(2026,11,9,23,0,0)/1000;
    await W.call('POST','integrations/garmin/webhooks/'+HOOK+'/sleeps',{sleeps:[{userId:'G-anna',summaryId:'z3',calendarDate:'2026-12-10',
      startTimeInSeconds:s1,startTimeOffsetInSeconds:3600,durationInSeconds:28800,deepSleepDurationInSeconds:3600,lightSleepDurationInSeconds:18000,remSleepInSeconds:5400}]});
    await W.settle();
    await W.call('POST','integrations/garmin/webhooks/'+HOOK+'/stress',{stressDetails:[{userId:'G-anna',summaryId:'b3',calendarDate:'2026-12-10',
      startTimeInSeconds:t1,startTimeOffsetInSeconds:3600,bodyBatteryValuesTimeOffsetMap:{0:30,21600:64,27000:66,30600:63}}]});
    await W.settle();
    r=(await W.call('GET','integrations/garmin/data?since=0',undefined,a)).data.records;
    is(r.find(x=>x.kind==='stress'&&x.date==='2026-12-10').data.bb,{hi:66,lo:30,wake:66},'night first: ');
  });
  /* Review D2: Garmin re-sends the day of 9 Dec with a curve that has a gap over the whole night (readings
     only from +10 h, after the 06:00Z end). Nothing in it says how the morning began, so the waking value
     already worked out (71, above) stays; highest and lowest are the new curve's: 60 and 58. */
  await t('a day re-sent with a gap over the night keeps its Body Battery on waking',async()=>{
    const s0=Date.UTC(2026,11,8,23,0,0)/1000;
    await W.call('POST','integrations/garmin/webhooks/'+HOOK+'/stress',{stressDetails:[{userId:'G-anna',summaryId:'b2',calendarDate:'2026-12-09',
      startTimeInSeconds:s0,startTimeOffsetInSeconds:3600,averageStressLevel:30,bodyBatteryValuesTimeOffsetMap:{36000:60,40000:58}}]});
    await W.settle();
    const r=(await W.call('GET','integrations/garmin/data?since=0',undefined,a)).data.records;
    const d=r.find(x=>x.kind==='stress'&&x.date==='2026-12-09').data;
    is([d.stress,d.bb],[30,{hi:60,lo:58,wake:71}]);
  });
  /* Review D1: the night and two versions of the day in one delivery, both orders. By hand, night 22:00Z
     for 8 h → 06:00Z; the curve from 23:00Z. v1: 25, 50 at +5 h, 62 at +7 h (06:00Z), 61 at +8 h 20; stress
     33. v2, Garmin's later word: 24, 51, 63 at +7 h, 60, 45 at +11 h 07; stress 35. After both: v2's 63 / 24 /
     35, and on waking v2's reading at 06:00Z, 63. */
  const nightAt=(d,s)=>({userId:'G-anna',summaryId:'zn'+d,calendarDate:d,startTimeInSeconds:s,startTimeOffsetInSeconds:3600,durationInSeconds:28800,
    deepSleepDurationInSeconds:3600,lightSleepDurationInSeconds:18000,remSleepInSeconds:5400});
  const dayV=(d,t0,v)=>({userId:'G-anna',summaryId:'bd'+d,calendarDate:d,startTimeInSeconds:t0,startTimeOffsetInSeconds:3600,
    averageStressLevel:v===1?33:35,bodyBatteryValuesTimeOffsetMap:v===1?{0:25,18000:50,25200:62,30000:61}:{0:24,18000:51,25200:63,30000:60,40000:45}});
  const dayOf=async d=>(await W.call('GET','integrations/garmin/data?since=0',undefined,a)).data.records.find(x=>x.kind==='stress'&&x.date===d).data;
  await t('two versions of a day around its night, in either order: the later version wins, on waking from it',async()=>{
    const S=d=>Date.UTC(2026,11,+d.slice(8)-1,22,0,0)/1000, T=d=>Date.UTC(2026,11,+d.slice(8)-1,23,0,0)/1000;
    await W.call('POST','integrations/garmin/webhooks/'+HOOK+'/stress',{stressDetails:[dayV('2026-12-11',T('2026-12-11'),1),dayV('2026-12-11',T('2026-12-11'),2)],sleeps:[nightAt('2026-12-11',S('2026-12-11'))]});
    await W.call('POST','integrations/garmin/webhooks/'+HOOK+'/sleeps',{sleeps:[nightAt('2026-12-13',S('2026-12-13'))],stressDetails:[dayV('2026-12-13',T('2026-12-13'),1),dayV('2026-12-13',T('2026-12-13'),2)]});
    await W.settle();
    for(const d of ['2026-12-11','2026-12-13']){const x=await dayOf(d);is([x.stress,x.bb],[35,{hi:63,lo:24,wake:63}],d+': ')}
  });
  /* Review D1, the race itself: the night of 12 Dec is being joined to v1 of its day when v2 lands, between
     the read and the write. The night's write may only set the waking value on the record it read; v2 is
     the record now, so v2 stays whole — 63 / 24 / 35, waking 63 — not v1's 62 / 25 / 33 written back. */
  await t('a newer day landing while its night is joined is not overwritten by the older one',async()=>{
    const G=await import(require('path').join(__dirname,'..','worker','garmin.js'));
    const d='2026-12-12', s=Date.UTC(2026,11,11,22,0,0)/1000, t0=Date.UTC(2026,11,11,23,0,0)/1000;
    await W.call('POST','integrations/garmin/webhooks/'+HOOK+'/stress',{stressDetails:[dayV(d,t0,1)]}); await W.settle();
    const orig=W.DB.prepare; let fired=false;
    W.DB.prepare=sql=>{const st=orig.call(W.DB,sql);
      if(fired||!/^UPDATE garmin_records SET data/.test(sql))return st;
      fired=true;
      return{bind:(...x)=>{const b=st.bind(...x);return Object.assign({},b,{run:async()=>{
        W.DB.prepare=orig;
        await W.call('POST','integrations/garmin/webhooks/'+HOOK+'/stress',{stressDetails:[dayV(d,t0,2)]});
        await G.garminProcess(W.env,'https://overhuman.app');
        return b.run()}})}}};
    try{await W.call('POST','integrations/garmin/webhooks/'+HOOK+'/sleeps',{sleeps:[nightAt(d,s)]});await W.settle()}finally{W.DB.prepare=orig}
    ok(fired,'ASSUMPTION BROKEN: the night never wrote onto its day');
    const x=await dayOf(d); is([x.stress,x.bb],[35,{hi:63,lo:24,wake:63}]);
  });
  await t('a push for a Garmin account nobody here holds is dropped',async()=>{
    await W.call('POST','integrations/garmin/webhooks/'+HOOK+'/activities',{activities:[Object.assign({},act,{userId:'G-stranger',summaryId:'x9',activityId:999})]});
    await W.settle();
    is(q("SELECT COUNT(*) n FROM garmin_records WHERE ext_id='garmin:999'")[0].n,0);
  });
  await t('Disconnect: Garmin is told, the tokens and records go, the slot goes to the next in line',async()=>{
    W.DB.db.prepare('INSERT OR IGNORE INTO garmin_waitlist (user_id,created_at) VALUES (?,?)').run(d.id,Date.now()-1000);
    NETLOG.length=0;
    is((await W.call('POST','integrations/garmin/disconnect',{},a)).status,200);
    ok(NETLOG.some(x=>/DELETE https:\/\/apis.garmin.com\/wellness-api\/rest\/user\/registration/.test(x)),'no deregistration');
    const row=q("SELECT status,access_enc,refresh_enc FROM garmin_connections WHERE user_id='"+a.id+"'")[0];
    is([row.status,row.access_enc,row.refresh_enc],['revoked',undefined,null]);
    is(q("SELECT COUNT(*) n FROM garmin_records WHERE user_id='"+a.id+"'")[0].n,0);
    ok(q("SELECT invited_at FROM garmin_waitlist WHERE user_id='"+d.id+"'")[0].invited_at>0,'Dana was not offered the slot');
  });
  await t('Garmin\'s own deregistration push frees the slot the same way',async()=>{
    await W.call('POST','integrations/garmin/webhooks/'+HOOK+'/deregistrations',{deregistrations:[{userId:'G-chris'}]});await W.settle();
    is(q("SELECT status FROM garmin_connections WHERE user_id='"+c.id+"'")[0].status,'revoked');
  });
  await t('Personal API: anyone but the owner is refused with 403, for the key and for a pull',async()=>{
    is((await W.call('POST','integrations/garmin/personal/key',{key:'k'.repeat(40)},a)).status,403);
    is((await W.call('POST','integrations/garmin/personal/pull',{days:7},a)).status,403);
    is((await W.call('DELETE','integrations/garmin/personal/key',{},b)).status,403);
    ok(!('owner' in (await W.call('GET','integrations/garmin/status',undefined,a)).data),'the owner block shown to someone else');
  });
  await t('Personal API, owner: the key is sealed, the pull exchanges it for a 24-hour token and stores records as garmin_personal, apart from Starter',async()=>{
    is((await W.call('POST','integrations/garmin/personal/key',{key:'PERSONAL-KEY-0123456789'},owner)).status,200);
    ok(!/PERSONAL-KEY/.test(JSON.stringify(q('SELECT * FROM garmin_personal'))),'the key in the clear');
    const r=await W.call('POST','integrations/garmin/personal/pull',{days:7},owner);
    is([r.status,r.data.records],[200,2]);
    is(q("SELECT source_type,kind,device_name FROM garmin_records WHERE user_id='"+owner.id+"' ORDER BY kind"),[{source_type:'garmin_personal',kind:'activity',device_name:'Forerunner 965'},{source_type:'garmin_personal',kind:'sleep',device_name:null}]);
    is(q("SELECT COUNT(*) n FROM garmin_connections WHERE user_id='"+owner.id+"'")[0].n,0,'no Starter connection made');
  });
  await t('Personal API: a 429 sets the back-off Garmin asked for, and the next pull waits without calling Garmin',async()=>{
    W.DB.db.prepare('UPDATE garmin_personal SET access_enc=NULL').run();PERSONAL429=true;
    const r=await W.call('POST','integrations/garmin/personal/pull',{days:1},owner); is(r.status,429);
    ok(r.data.retryAt>Date.now()+100000,'Retry-After: 120 s');
    NETLOG.length=0;
    is((await W.call('POST','integrations/garmin/personal/pull',{days:1},owner)).status,429);is(NETLOG.length,0,'called Garmin during the back-off');
    PERSONAL429=false;
  });
  await t('the Personal API list is the service\'s own address unless configured',async()=>{
    const {garminConfig}=await import(require('path').join(__dirname,'..','worker','garmin.js'));
    is(garminConfig({}).personalEmails,['hello@overhuman.app']);is(garminConfig({GARMIN_OWNER_EMAIL:'Old@X.no'}).personalEmails,['old@x.no'],'the old single address still counts');
    is(garminConfig({GARMIN_PERSONAL_EMAILS:' a@x.no, B@x.no ,',GARMIN_OWNER_EMAIL:'old@x.no'}).personalEmails,['a@x.no','b@x.no'],'the list wins, trimmed, lower-case');is(garminConfig({GARMIN_STARTER_MAX_ACTIVE_USERS:'5000'}).cap,990,'the cap never above 990');
  });
  await t('erasing an account tells Garmin and leaves no Garmin row behind',async()=>{
    const {eraseUser}=await import(require('path').join(__dirname,'..','worker','account.js'));
    await eraseUser(W.env,{id:owner.id,email:'owner@example.no'});
    for(const tb of ['garmin_connections','garmin_records','garmin_personal','garmin_waitlist','garmin_oauth_flow','garmin_events'])
      is(W.DB.db.prepare('SELECT COUNT(*) n FROM '+tb+' WHERE user_id=?').get(owner.id).n,0,tb);
  });
  await t('Personal API with no paths configured: Garmin\'s own host and endpoints, the Connect format read, a kind Garmin refuses does not cost the others',async()=>{
    const env2=Object.assign({},ENV); delete env2.GARMIN_PERSONAL_TOKEN_URL; delete env2.GARMIN_PERSONAL_API_BASE; delete env2.GARMIN_PERSONAL_PATHS;
    const W2=await H.boot({env:env2,net}); const o2=W2.user('owner');
    is((await W2.call('POST','integrations/garmin/personal/key',{key:'PERSONAL-KEY-0123456789'},o2)).status,200);
    const r=await W2.call('POST','integrations/garmin/personal/pull',{days:7},o2);
    is([r.status,r.data.records,r.data.refused],[200,3,['stress 403']]);
    const rows=W2.DB.db.prepare("SELECT kind,data FROM garmin_records WHERE user_id=? ORDER BY kind").all(o2.id).map(x=>[x.kind,JSON.parse(x.data)]);
    /* By hand: 2700 s = 45 min, 7500 m = 7.5 km, 19:10 local; sleep 80+220+100 = 400 min. */
    is(rows[0],['activity',{type:'run',date:'2026-12-07',t:'19:10',ext:'garmin:777',gtype:'running',name:'Evening Run',dur:45,dist:7.5,hr:148,hrMax:171,kcal:520}]);
    is(rows[1],['hrv',{hrv:54}]);
    is(rows[2],['sleep',{sleep:{deep:80,light:220,rem:100,awake:15,total:400,score:81}}]);
    const exp=W2.DB.db.prepare('SELECT access_exp FROM garmin_personal WHERE user_id=?').get(o2.id).access_exp;
    ok(exp>Date.now()+22*3600e3&&exp<Date.now()+24*3600e3,'the token\'s end read off the JWT, an hour early');
  });
  await t('Personal API for two listed accounts: each its own key and its own data; a third account is refused',async()=>{
    const env3=Object.assign({},ENV,{GARMIN_PERSONAL_EMAILS:'owner@example.no, second@example.no'}); delete env3.GARMIN_OWNER_EMAIL;
    const W3=await H.boot({env:env3,net}); const o=W3.user('owner'), w=W3.user('second'), x=W3.user('xavier');
    is((await W3.call('POST','integrations/garmin/personal/key',{key:'OWNER-KEY-0123456789'},o)).status,200);
    is((await W3.call('POST','integrations/garmin/personal/key',{key:'SECOND-KEY-01234567890'},w)).status,200);
    const keys=W3.DB.db.prepare('SELECT user_id,key_enc FROM garmin_personal ORDER BY user_id').all();
    is(keys.map(r=>r.user_id),[o.id,w.id]); ok(keys[0].key_enc!==keys[1].key_enc,'one shared sealed key');
    is((await W3.call('POST','integrations/garmin/personal/pull',{days:7},o)).status,200);
    const mine=(await W3.call('GET','integrations/garmin/data?since=0',undefined,o)).data.records.length;
    const hers=(await W3.call('GET','integrations/garmin/data?since=0',undefined,w)).data.records.length;
    ok(mine>0,'the owner pulled nothing'); is(hers,0,'the owner\'s pull reached the second account');
    const sw=(await W3.call('GET','integrations/garmin/status',undefined,w)).data.personal, so=(await W3.call('GET','integrations/garmin/status',undefined,o)).data.personal;
    is([!!sw,sw.key,sw.lastPull,sw.capacity],[true,true,null,null],'her panel: her key, her (no) pull, no app capacity');
    ok(so.capacity&&so.capacity.cap===2,'the first address sees the capacity');
    for(const [m,pth,b] of [['POST','personal/key',{key:'XAVIER-KEY-0123456789'}],['POST','personal/pull',{days:7}],['GET','capture',undefined]])
      is((await W3.call(m,'integrations/garmin/'+pth,b,x)).status,403,pth);
    is((await W3.call('GET','integrations/garmin/status',undefined,x)).data.personal,undefined,'no panel for a third account');
  });
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n0 passed, 1 failed');process.exit(1)});
