/* OVERHUMAN — Garmin Starter: what a person's consent decides, on the real
   Worker and the real schema.

   Garmin's rules this holds us to (docs/garmin-application.md has the links):
     · the Developer Program Agreement keeps data only while the person
       consents — withdrawing a permission, disconnecting here, or
       deregistering in Garmin Connect removes what it covered;
     · Delete User Registration (OAuth2 PKCE specification) is called when
       the person disconnects here — worker-garmin.test.js covers the call.
   What the phones need to clean up on their side is said by the status:
   `purged.activity` / `purged.health`, the time the server last removed that
   kind of Garmin data. And the status names when Garmin last pushed.

   The owner can switch on recording of their OWN pushes (GARMIN_CAPTURE=1),
   de-identified, to replace the invented payloads in the tests with real
   ones: test/fixtures/garmin-push/README.md.

     node test/worker-garmin-consent.test.js
*/
const H=require('./worker-harness.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+', want '+JSON.stringify(b))}
function ok(c,m){if(!c)throw new Error(m||'not true')}

const KEY=Buffer.alloc(32,7).toString('base64'), HOOK='hook0123456789abcdef0123';
const ENV={GARMIN_CLIENT_ID:'cid',GARMIN_CLIENT_SECRET:'csecret',GARMIN_TOKEN_KEY:KEY,GARMIN_WEBHOOK_SECRET:HOOK,
  GARMIN_STARTER_MAX_ACTIVE_USERS:'10',GARMIN_OWNER_EMAIL:'owner@example.no',GARMIN_CAPTURE:'1'};
const J=(o,s)=>new Response(JSON.stringify(o),{status:s||200,headers:{'content-type':'application/json'}});
/* Garmin's endpoints as the OAuth2 PKCE specification documents them. */
async function net(url,init){
  url=String(url);
  if(url==='https://diauth.garmin.com/di-oauth2-service/oauth/token'){
    const f=new URLSearchParams(String(init&&init.body||''));
    return J({access_token:'AT-'+(f.get('code')||'r'),refresh_token:'RT',expires_in:86400,refresh_token_expires_in:7775998,token_type:'bearer'});
  }
  const auth=(init&&init.headers&&(init.headers.authorization||init.headers.Authorization))||'';
  if(url==='https://apis.garmin.com/wellness-api/rest/user/id')return J({userId:'G-'+auth.replace('Bearer AT-','')});
  if(url==='https://apis.garmin.com/wellness-api/rest/user/permissions')return J(['ACTIVITY_EXPORT','HEALTH_EXPORT']);
  if(url==='https://apis.garmin.com/wellness-api/rest/user/registration')return new Response(null,{status:204});
  throw new Error('network unavailable in tests: '+url);
}

(async()=>{
  const W=await H.boot({env:ENV,net});
  const q=(sql,...a)=>W.DB.db.prepare(sql).all(...a);
  const connect=async(who,code)=>{
    const r=await W.call('POST','integrations/garmin/connect',{},who);
    const st=new URL(r.data.url).searchParams.get('state');
    await W.fetchRaw(new Request('https://overhuman.app/api/integrations/garmin/oauth/callback?code='+code+'&state='+st,{headers:{cookie:'oh_gm='+st}}));await W.settle();
  };
  const push=async(path,body)=>{await W.call('POST','integrations/garmin/webhooks/'+HOOK+'/'+path,body);await W.settle()};
  /* Field names of the Health/Activity API summaries; the figures are ours. */
  const feed=async gid=>{
    await push('activities',{activities:[{userId:gid,summaryId:'a-'+gid,activityId:'7'+gid.length,activityType:'RUNNING',startTimeInSeconds:1765180800,startTimeOffsetInSeconds:3600,durationInSeconds:1800,distanceInMeters:5000,deviceName:'Forerunner 965',userAccessToken:'UAT-SECRET'}]});
    await push('dailies',{dailies:[{userId:gid,summaryId:'d-'+gid,calendarDate:'2026-12-08',steps:9000,restingHeartRateInBeatsPerMinute:52}]});
    await push('sleeps',{sleeps:[{userId:gid,summaryId:'s-'+gid,calendarDate:'2026-12-08',deepSleepDurationInSeconds:3600,lightSleepDurationInSeconds:14400,remSleepInSeconds:5400}]});
    await push('hrv',{hrv:[{userId:gid,summaryId:'h-'+gid,calendarDate:'2026-12-08',lastNightAvg:61}]});
  };
  const kinds=uid=>q("SELECT kind FROM garmin_records WHERE user_id=? AND source_type='garmin_starter' ORDER BY kind",uid).map(r=>r.kind);
  const status=async who=>(await W.call('GET','integrations/garmin/status',undefined,who)).data;

  const ann=W.user('ann'), ben=W.user('ben'), cat=W.user('cat'), owner=W.user('owner');
  await connect(ann,'ann'); await connect(ben,'ben'); await connect(cat,'cat'); await connect(owner,'owner');
  for(const g of ['G-ann','G-ben','G-cat','G-owner'])await feed(g);

  await t('the status names when Garmin last pushed, and nothing has been purged yet',async()=>{
    const s=await status(ann);
    ok(s.connected&&s.connected.lastPush>Date.now()-60e3,'lastPush '+JSON.stringify(s.connected));
    is(s.purged,{activity:null,health:null});
    is(kinds(ann.id),['activity','daily','hrv','sleep']);
  });
  await t('health permission withdrawn in Garmin Connect: sleep, HRV and daily records go, activities stay, the phones are told',async()=>{
    const t0=Date.now();
    await push('permissions',{userPermissionsChange:[{userId:'G-ann',summaryId:'p1',permissions:['ACTIVITY_EXPORT'],changeTimeInSeconds:Math.floor(t0/1000)}]});
    is(kinds(ann.id),['activity']);
    const s=await status(ann); ok(s.purged.health>=t0,'health '+s.purged.health); is(s.purged.activity,null);
    is(kinds(ben.id),['activity','daily','hrv','sleep'],'someone else untouched');
  });
  await t('a late push of what was withdrawn is not stored',async()=>{
    await push('hrv',{hrv:[{userId:'G-ann',summaryId:'h-late',calendarDate:'2026-12-09',lastNightAvg:58}]});
    is(kinds(ann.id),['activity']);
  });
  await t('activity permission withdrawn: the activities go too',async()=>{
    await push('permissions',{userPermissionsChange:[{userId:'G-ann',summaryId:'p2',permissions:[]}]});
    is(kinds(ann.id),[]); const s=await status(ann); ok(s.purged.activity>0&&s.purged.health>0,JSON.stringify(s.purged));
  });
  await t('Disconnect here: both kinds purged, the phones are told, no longer connected',async()=>{
    const t0=Date.now();
    is((await W.call('POST','integrations/garmin/disconnect',{},ben)).status,200);
    is(kinds(ben.id),[]);
    const s=await status(ben); is(s.connected,null); ok(s.purged.activity>=t0&&s.purged.health>=t0,JSON.stringify(s.purged));
  });
  await t('Deregistration in Garmin Connect: the same',async()=>{
    const t0=Date.now();
    await push('deregistrations',{deregistrations:[{userId:'G-cat'}]});
    is(kinds(cat.id),[]); const s=await status(cat); is(s.connected,null); ok(s.purged.health>=t0,JSON.stringify(s.purged));
  });
  await t('the owner\'s own pushes are recorded de-identified when GARMIN_CAPTURE=1; nobody else\'s',async()=>{
    const rows=q('SELECT user_id,kind,payload FROM garmin_capture ORDER BY kind');
    is(rows.map(r=>[r.user_id===owner.id,r.kind]),[[true,'activity'],[true,'daily'],[true,'hrv'],[true,'sleep']]);
    const all=rows.map(r=>r.payload).join('');
    ok(!/G-owner|UAT-SECRET|userAccessToken/.test(all),'identifiers left in: '+all);
    ok(/"userId":"GARMIN_USER"/.test(all),'userId replaced by a marker');
  });
  await t('the recording is the owner\'s only: 403 for anyone else, the owner reads it',async()=>{
    is((await W.call('GET','integrations/garmin/capture',undefined,ann)).status,403);
    const r=await W.call('GET','integrations/garmin/capture',undefined,owner);
    is([r.status,r.data.pushes.length,r.data.pushes[0].kind],[200,4,'activity']);
    ok(r.data.pushes[0].body&&r.data.pushes[0].body.activities&&r.data.pushes[0].body.activities[0].activityType==='RUNNING','the body as Garmin sent it, in its array');
  });
  await t('without GARMIN_CAPTURE nothing is recorded',async()=>{
    const env2=Object.assign({},ENV); delete env2.GARMIN_CAPTURE;
    const W2=await H.boot({env:env2,net}); const o=W2.user('owner');
    const r=await W2.call('POST','integrations/garmin/connect',{},o); const st=new URL(r.data.url).searchParams.get('state');
    await W2.fetchRaw(new Request('https://overhuman.app/api/integrations/garmin/oauth/callback?code=owner&state='+st,{headers:{cookie:'oh_gm='+st}}));await W2.settle();
    await W2.call('POST','integrations/garmin/webhooks/'+HOOK+'/hrv',{hrv:[{userId:'G-owner',summaryId:'h9',calendarDate:'2026-12-08',lastNightAvg:61}]});await W2.settle();
    is(W2.DB.db.prepare('SELECT COUNT(*) n FROM garmin_capture').get().n,0);
  });
  await t('erasing the account leaves no capture and no purge mark behind',async()=>{
    const {eraseUser}=await import(require('path').join(__dirname,'..','worker','account.js'));
    await eraseUser(W.env,{id:owner.id,email:'owner@example.no'});
    for(const tb of ['garmin_capture','garmin_purges'])is(W.DB.db.prepare('SELECT COUNT(*) n FROM '+tb+' WHERE user_id=?').get(owner.id).n,0,tb);
  });
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n0 passed, 1 failed');process.exit(1)});
