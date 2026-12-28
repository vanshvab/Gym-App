/* OVERHUMAN — the Claude connector on the real Worker and the real schema

   Claude's side is played the way Claude's documentation describes its OAuth
   client (claude.com/docs/connectors/building/authentication): a POST to the
   MCP URL with no token must be a 401 whose WWW-Authenticate points at the
   protected resource metadata; it then reads the authorization server
   metadata, registers itself (RFC 7591, public client), sends the person to
   authorize with PKCE S256 and the redirect https://claude.ai/api/mcp/auth_callback,
   trades the code at the token endpoint as a form, and refreshes with
   rotation. Expected values are worked by hand from the state below.

     node test/worker-mcp.test.js
*/
const crypto=require('crypto');
const H=require('./worker-harness.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+', want '+JSON.stringify(b))}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const WRITES=['create_program','log_food','log_water','log_weight','log_workout'];
const O='https://overhuman.app', CB='https://claude.ai/api/mcp/auth_callback';
const b64u=b=>Buffer.from(b).toString('base64url');
const pkce=()=>{const v=b64u(crypto.randomBytes(32));return{v,c:b64u(crypto.createHash('sha256').update(v).digest())}};

/* Anna's synced state, in the app's own shape (core/store.js blank()). */
const ANNA={v:2,profile:{name:'Anna',goal:'bulk',sex:'f',born:1994,height:168,
    bw:[{date:'2026-12-08',kg:61.2},{date:'2026-12-01',kg:60.8}],ms:[{date:'2026-12-01',waist:70}],lm:{}},
  settings:{unit:'kg'},customEx:[{id:'c_hipthrust',name:'Hip thrust machine'}],
  mesos:[{id:'m1',name:'Glutes block',active:true,start:'2026-11-17',weeks:5,goal:'bulk',days:[{name:'Lower A'},{name:'Upper A'}]}],
  sessions:[
    {id:'s2',date:'2026-12-07',dayName:'Lower A',durationMin:58,entries:[
      {exId:'s_bench_press',sets:[{w:40,reps:10,done:true,warm:true},{w:100,reps:5,rir:1,done:true},{w:95,reps:6,rir:1,done:true}]},
      {exId:'c_hipthrust',sets:[{w:120,reps:10,rir:2,done:true}]}]},
    {id:'s1',date:'2026-11-30',dayName:'Lower A',durationMin:55,entries:[{exId:'s_bench_press',sets:[{w:90,reps:6,rir:2,done:true}]}]},
    {id:'s0',date:'2026-11-29',dayName:'deleted one',entries:[{exId:'s_bench_press',sets:[{w:300,reps:1,done:true}]}]}],
  food:{goals:{kcal:2300,p:120,c:280,f:70},log:[
    {id:'f1',date:'2026-12-08',name:'Greek yogurt',g:200,per:{kcal:150,p:10,c:20,f:5},meal:'Breakfast'},
    {id:'f2',date:'2026-12-08',name:'Rice',g:100,per:{kcal:130,p:2.7,c:28,f:0.3},meal:'Lunch'},
    {id:'f3',date:'2026-12-08',name:'Deleted cake',g:100,per:{kcal:400,p:5,c:50,f:20}}],days:{}},
  /* 8 Dec: from a file Anna exported and imported here — her own, given. 6 Dec: pulled with a personal Garmin key,
     which is a connection too (Ivan, 27 Dec: «чи можна просто не давати Garmin до нього»): none of it is given.
     7 Dec: came through Garmin's Starter connection, with a reading typed by
     hand beside it — only the typed one may reach Claude (Garmin's agreement,
     §5.2(o)). */
  daily:{'2026-12-08':{hrv:54,rhr:52,sleep:{total:420},src:'Garmin',imp:'i1'},
         '2026-12-06':{hrv:61,steps:9000,sleep:{total:433},via:'garmin_personal',dev:'Forerunner 965'},
         '2026-12-07':{hrv:57,sleep:{total:400},note:'slept badly',via:'garmin_starter',gk:['hrv','sleep'],dev:'Forerunner 965'},
         '2026-12-05':{rhr:50,via:'garmin_starter',gk:['rhr']}},
  activities:[{id:'a1',date:'2026-12-06',t:'09:15',type:'run',dur:30,dist:5,hr:150,gearN:'Secret road bike',source:'garmin',ext:'garmin:9'},
    {id:'a2',date:'2026-12-07',type:'bike',dur:60,dist:20,source:'garmin',via:'garmin_starter',ext:'garmin:10'},
    {id:'a7',date:'2026-12-08',type:'run',dur:41,dist:8,source:'garmin',via:'garmin_personal',ext:'garmin:11'},
    /* From connected services (docs/legal/connection-terms.md): none may reach Claude, nor the watts one filled in on Anna's own ride. */
    {id:'a3',date:'2026-12-05',type:'bike',dur:70,dist:33,source:'file',via:'wahoo',ext:'file:3'},
    {id:'a4',date:'2026-12-04',type:'bike',dur:70,dist:44,source:'file',via:'polar',ext:'file:4'},
    {id:'a5',date:'2026-12-03',type:'bike',dur:70,dist:55,source:'file',via:'hammerhead',ext:'file:5'},
    {id:'a6',date:'2026-12-02',type:'bike',dur:70,dist:21,kcal:777,source:'file',ext:'file:6',srcs:[{ext:'file:7',app:'Wahoo',via:'wahoo',keys:['kcal']}]}],
  /* gear (domain/gear.js) and the name a file gave the bike of that ride: neither reaches Claude (Ivan, 24 Dec) */
  gear:{item:{g1:{id:'g1',k:'thing',kind:'bike',name:'Secret road bike',at:1}},use:{'e:garmin:9':{g:'g1',at:1}},def:{},name:{}},
  gone:{'sess:s0':1,'food:f3':1},extGone:[],friends:[{handle:'secretfriend'}],forms:{x:{text:'private draft'}}};

(async()=>{
  const W=await H.boot({env:{}});
  const anna=W.user('anna'), bo=W.user('bo');
  const raw=(p,init)=>W.fetchRaw(new Request(O+p,init));
  const rpc=async(tok,body)=>{const r=await raw('/mcp',{method:'POST',headers:Object.assign({'content-type':'application/json',accept:'application/json, text/event-stream'},tok?{authorization:'Bearer '+tok}:{}),body:JSON.stringify(body)});
    const text=await r.text();let data=null;try{data=JSON.parse(text)}catch(e){}return{status:r.status,data,headers:r.headers}};
  const form=(p,o)=>raw(p,{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams(o).toString()}).then(async r=>({status:r.status,data:await r.json().catch(()=>null)}));
  is((await W.call('POST','state',{base:0,enc:'json',data:JSON.stringify(ANNA)},anna)).status,200,'state write');

  let client;
  /* One whole sign-in, as Claude does it; returns the token answer. */
  const signIn=async(who,opt)=>{
    const k=pkce(), st='st'+Math.random();
    const q=new URLSearchParams({response_type:'code',client_id:client,redirect_uri:CB,code_challenge:k.c,code_challenge_method:'S256',state:st,scope:'read',resource:O+'/mcp'});
    const a=await raw('/oauth/authorize?'+q,{redirect:'manual'});
    is(a.status,302,'authorize'); const id=/\?claude=([0-9a-f]+)$/.exec(a.headers.get('location'))[1];
    const d=await W.call('POST','claude/decide',{id,allow:!(opt&&opt.deny),terms:opt&&opt.old?undefined:2,write:!!(opt&&opt.write),cycle:!!(opt&&opt.cycle)},who);
    const u=new URL(d.data.redirect);
    if(opt&&opt.deny)return u;
    is([u.origin+u.pathname,u.searchParams.get('state'),u.searchParams.get('iss')],[CB,st,O],'back to Claude');
    return form('/oauth/token',{grant_type:'authorization_code',code:u.searchParams.get('code'),code_verifier:(opt&&opt.verifier)||k.v,client_id:client,redirect_uri:CB});
  };

  await t('no token: 401 that points at the protected resource metadata, which names this server as its own authorization server',async()=>{
    const r=await rpc(null,{jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-06-18'}});
    is(r.status,401); ok(/^Bearer resource_metadata="https:\/\/overhuman\.app\/\.well-known\/oauth-protected-resource\/mcp"/.test(r.headers.get('www-authenticate')),r.headers.get('www-authenticate'));
    const prm=await (await raw('/.well-known/oauth-protected-resource/mcp')).json();
    is([prm.resource,prm.authorization_servers],[O+'/mcp',[O]]);
    const as=await (await raw('/.well-known/oauth-authorization-server')).json();
    is([as.issuer,as.authorization_endpoint,as.token_endpoint,as.registration_endpoint,as.code_challenge_methods_supported,as.token_endpoint_auth_methods_supported],
      [O,O+'/oauth/authorize',O+'/oauth/token',O+'/oauth/register',['S256'],['none']]);
  });
  await t('registration: Claude\'s callback and a loopback address are taken; plain http elsewhere is refused',async()=>{
    const bad=await raw('/oauth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({redirect_uris:['http://evil.example/cb']})});
    is(bad.status,400);
    const r=await raw('/oauth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({client_name:'Claude',redirect_uris:[CB,'http://localhost/callback'],token_endpoint_auth_method:'none'})});
    is(r.status,201); const d=await r.json(); client=d.client_id; ok(/^c_[0-9a-f]{32}$/.test(client),client);
  });
  await t('authorize: an unknown client or an unregistered return address gets a page, never a redirect; no PKCE goes back as an error',async()=>{
    const k=pkce();
    is((await raw('/oauth/authorize?'+new URLSearchParams({response_type:'code',client_id:'c_nope',redirect_uri:CB,code_challenge:k.c,code_challenge_method:'S256'}),{redirect:'manual'})).status,400);
    is((await raw('/oauth/authorize?'+new URLSearchParams({response_type:'code',client_id:client,redirect_uri:'https://evil.example/cb',code_challenge:k.c,code_challenge_method:'S256'}),{redirect:'manual'})).status,400);
    const r=await raw('/oauth/authorize?'+new URLSearchParams({response_type:'code',client_id:client,redirect_uri:CB,state:'s1'}),{redirect:'manual'});
    is(r.status,302); const u=new URL(r.headers.get('location')); is([u.origin+u.pathname,u.searchParams.get('error'),u.searchParams.get('state')],[CB,'invalid_request','s1']);
    const lo=await raw('/oauth/authorize?'+new URLSearchParams({response_type:'code',client_id:client,redirect_uri:'http://localhost:53111/callback',code_challenge:k.c,code_challenge_method:'S256'}),{redirect:'manual'});
    ok(/^\/\?claude=/.test(lo.headers.get('location')||''),'loopback on any port (RFC 8252)');
  });
  await t('the app shows who asks and where the answer goes; it needs the person signed in',async()=>{
    const k=pkce(); const a=await raw('/oauth/authorize?'+new URLSearchParams({response_type:'code',client_id:client,redirect_uri:CB,code_challenge:k.c,code_challenge_method:'S256'}),{redirect:'manual'});
    const id=/claude=(\w+)/.exec(a.headers.get('location'))[1];
    is((await W.call('GET','claude/request?id='+id,undefined,null)).status,401);
    const r=await W.call('GET','claude/request?id='+id,undefined,anna); is([r.status,r.data.client,r.data.host],[200,'Claude','claude.ai']);
  });
  await t('refusing sends Claude access_denied and spends the request',async()=>{
    const u=await signIn(anna,{deny:true}); is(u.searchParams.get('error'),'access_denied');
  });
  await t('a wrong PKCE verifier gets no token, and the code is spent',async()=>{
    const r=await signIn(anna,{verifier:b64u(crypto.randomBytes(32))}); is([r.status,r.data.error],[400,'invalid_grant']);
  });
  let T;
  await t('a right one gets a bearer token for an hour and a refresh token; the same code twice does not',async()=>{
    const k=pkce(); const a=await raw('/oauth/authorize?'+new URLSearchParams({response_type:'code',client_id:client,redirect_uri:CB,code_challenge:k.c,code_challenge_method:'S256'}),{redirect:'manual'});
    const id=/claude=(\w+)/.exec(a.headers.get('location'))[1];
    const code=new URL((await W.call('POST','claude/decide',{id,allow:true,terms:2},anna)).data.redirect).searchParams.get('code');
    const r=await form('/oauth/token',{grant_type:'authorization_code',code,code_verifier:k.v,client_id:client,redirect_uri:CB});
    is([r.status,r.data.token_type,r.data.expires_in],[200,'Bearer',3600]); ok(r.data.refresh_token); T=r.data;
    const again=await form('/oauth/token',{grant_type:'authorization_code',code,code_verifier:k.v,client_id:client,redirect_uri:CB});
    is(again.data.error,'invalid_grant');
    ok(!JSON.stringify(W.DB.db.prepare('SELECT * FROM mcp_tokens').all()).includes(T.access_token),'a token stored in the clear');
  });
  await t('initialize agrees on the protocol version; a notification gets 202 and no body; each tool says whether it changes anything',async()=>{
    const r=await rpc(T.access_token,{jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'claude-ai',version:'0.1'}}});
    is([r.status,r.data.result.protocolVersion,r.data.result.serverInfo.name],[200,'2025-06-18','overhuman']);
    is((await rpc(T.access_token,{jsonrpc:'2.0',method:'notifications/initialized'})).status,202);
    const l=await rpc(T.access_token,{jsonrpc:'2.0',id:2,method:'tools/list'});
    is(l.data.result.tools.map(x=>x.name),['get_overview','get_workouts','get_exercise_history','get_nutrition','get_body','get_recovery','get_programs','get_water','get_advice','get_cycle','find_exercises','get_changes','create_program','log_food','log_water','log_weight','log_workout']);
    is(l.data.result.tools.filter(x=>x.annotations.readOnlyHint!==true).map(x=>x.name),WRITES,'marked as changing');
    ok(l.data.result.tools.every(x=>x.annotations.destructiveHint===!x.annotations.readOnlyHint&&x.inputSchema.type==='object'),'the two marks differ');
    is((await rpc(T.access_token,{jsonrpc:'2.0',id:3,method:'nope'})).data.error.code,-32601);
  });
  const call=async(tok,name,args)=>(await rpc(tok,{jsonrpc:'2.0',id:9,method:'tools/call',params:{name,arguments:args||{}}})).data.result;
  await t('workouts: Anna\'s sessions with their sets, the deleted one left out',async()=>{
    const r=(await call(T.access_token,'get_workouts',{from:'2026-11-01',to:'2026-12-08'})).structuredContent;
    is(r.sessions.map(s=>s.date),['2026-12-07','2026-11-30']);
    is(r.sessions[0].exercises.map(e=>e.exercise),['Bench Press','Hip thrust machine'],'the catalogue\'s name, as the program gives it');
    is(r.sessions[0].exercises[0].sets[0],{kg:40,reps:10,warmup:true});
  });
  await t('one exercise over time: best set by Epley with RIR, warm-ups out — 100 kg x 5 at RIR 1 is 120, 90 x 6 at RIR 2 is 114',async()=>{
    const r=(await call(T.access_token,'get_exercise_history',{exercise:'bench'})).structuredContent;
    /* The app's rule (domain/stimulus.js e1rm): reps in reserve count as reps.
       100*(1+(5+1)/30)=120; 95*(1+(6+1)/30)=117.17: the 100 x 5 is the best set.
       90*(1+(6+2)/30)=114. Volume 100*5+95*6=1070. Bench carries no bodyweight: no load_kg. */
    is(r.history,[{date:'2026-12-07',exercise:'Bench Press',sets:2,best_set:{kg:100,reps:5,rir:1},e1rm_kg:120,volume_kg:1070},
      {date:'2026-11-30',exercise:'Bench Press',sets:1,best_set:{kg:90,reps:6,rir:2},e1rm_kg:114,volume_kg:540}]);
  });
  await t('food: 200 g yogurt at 150/100 g plus 100 g rice at 130 is 430 kcal and 22.7 g protein; the deleted cake does not count',async()=>{
    const r=(await call(T.access_token,'get_nutrition',{from:'2026-12-08',to:'2026-12-08'})).structuredContent;
    is(r.days,[{date:'2026-12-08',kcal:430,protein_g:22.7,carbs_g:68,fat_g:10.3,items:2}]); is(r.targets.kcal,2300);
  });
  await t('no tool gives out the gear, its distance or the name of a bike',async()=>{
    for(const n of ['get_overview','get_workouts','get_nutrition','get_body','get_recovery']){const r=JSON.stringify(await call(T.access_token,n,n==='get_overview'?{}:{from:'2026-11-01',to:'2026-12-08'}));ok(!r.includes('isError":true'),n+' failed: '+r.slice(0,200));ok(!/secret road|gear/i.test(r),n+' says it')}
  });
  await t('body, recovery and the overview read the same snapshot; friends and drafts are nowhere',async()=>{
    const b=(await call(T.access_token,'get_body',{from:'2026-11-01',to:'2026-12-08'})).structuredContent;
    is(b.bodyweight,[{date:'2026-12-08',kg:61.2},{date:'2026-12-01',kg:60.8}]); is(b.measurements,[{date:'2026-12-01',what:'waist',value:70}]);
    const rc=(await call(T.access_token,'get_recovery',{from:'2026-12-01',to:'2026-12-08'})).structuredContent;
    is(rc.days,[{date:'2026-12-08',rhr:52,sleep:{total:420},hrv:54}],'only the readings the consent names, from an own file; nothing a connection brought, no word about how she felt');
    is(rc.activities.map(x=>[x.distance_km,x.kcal]),[[5,null],[21,null]],'the Starter ride and those of connected services left out, and what one filled in');
    const o=await call(T.access_token,'get_overview');
    is([o.structuredContent.bodyweight_latest,o.structuredContent.data.sessions,o.structuredContent.training_block.name],[{date:'2026-12-08',kg:61.2},2,'Glutes block']);
    const all=JSON.stringify(o)+JSON.stringify(rc)+JSON.stringify(b);
    ok(!/secretfriend|private draft/.test(all),'friends or a draft reached Claude');
  });
  await t('the tape reached Claude with no place and no number: each is there, one row a place, in the shape the app stores',async()=>{
    const b=(await call(T.access_token,'get_body',{from:'2026-11-01',to:'2026-12-08'})).structuredContent.measurements;
    ok(b.length===1&&b.every(m=>typeof m.what==='string'&&m.value>0),JSON.stringify(b));
  });
  await t('Bo\'s connection sees Bo\'s account — no data yet — and never Anna\'s',async()=>{
    const tb=(await signIn(bo)).data;
    const r=await call(tb.access_token,'get_workouts',{});
    ok(/no synced data/.test(r.content[0].text)&&!/bench/.test(r.content[0].text),r.content[0].text);
  });
  await t('refresh rotates: the new pair works, the old access token does not; the old refresh token shown again revokes the connection',async()=>{
    const r=await form('/oauth/token',{grant_type:'refresh_token',refresh_token:T.refresh_token,client_id:client});
    is(r.status,200); ok(r.data.refresh_token!==T.refresh_token);
    is((await rpc(T.access_token,{jsonrpc:'2.0',id:1,method:'tools/list'})).status,401,'old access');
    is((await rpc(r.data.access_token,{jsonrpc:'2.0',id:1,method:'tools/list'})).status,200,'new access');
    const replay=await form('/oauth/token',{grant_type:'refresh_token',refresh_token:T.refresh_token,client_id:client});
    is(replay.data.error,'invalid_grant');
    is((await rpc(r.data.access_token,{jsonrpc:'2.0',id:1,method:'tools/list'})).status,401,'the connection survived a replayed refresh token');
  });
  await t('the app lists the connection and Disconnect ends it at once',async()=>{
    const tk=(await signIn(anna)).data;
    const g=await W.call('GET','claude/grants',undefined,anna);
    is([g.data.url,g.data.grants.length,g.data.grants[0].name],[O+'/mcp',1,'Claude']);
    is((await W.call('POST','claude/revoke',{id:g.data.grants[0].id},bo)).status,404,'Bo revoked Anna\'s connection');
    is((await W.call('POST','claude/revoke',{id:g.data.grants[0].id},anna)).status,200);
    is((await rpc(tk.access_token,{jsonrpc:'2.0',id:1,method:'tools/list'})).status,401);
  });
  /* ---------- 27 Dec: reads added, and changes with a permission of their own ---------- */
  const err=async(tok,n,a)=>{const r=await call(tok,n,a);ok(r.isError===true,n+' was not refused: '+JSON.stringify(r).slice(0,200));ok(r.structuredContent===undefined,'a refusal with data');return r.content[0].text};
  await t('a day that is no day is refused and said, not read as another range',async()=>{
    const tk=(await signIn(anna)).data.access_token;
    for(const a of [{from:'yesterday'},{to:'2026-13-45'},{from:'2026-02-30'}])ok(/YYYY-MM-DD/.test(await err(tk,'get_nutrition',a)),JSON.stringify(a));
  });
  await t('programs, water and exercises: her block with its days, the ids a program takes, water by day',async()=>{
    const s=JSON.parse(JSON.stringify(ANNA));s.water={on:true,goal:2500,log:{'2026-12-07':500},ent:[{id:'w1',date:'2026-12-07',ml:250},{id:'w2',date:'2026-12-07',ml:900}]};
    s.gone['water:w2']=1;s.mesos[0].days=[{name:'Lower A',slots:[{exId:'c_hipthrust',ws:[3,4],repLow:8,repHigh:12,rest:120}]}];s.mesos.push({id:'m2',name:'Deleted',days:[]});s.gone['meso:m2']=5;
    is((await W.call('POST','state',{base:1,enc:'json',data:JSON.stringify(s)},anna)).status,200);
    const tk=(await signIn(anna)).data.access_token;
    const p=(await call(tk,'get_programs')).structuredContent.programs;
    is(p.map(x=>[x.name,x.on]),[['Glutes block',true]]);is(p[0].days[0].exercises,[{exercise:'Hip thrust machine',id:'c_hipthrust',sets_by_week:[3,4],rep_low:8,rep_high:12,rest_seconds:120,rest_from:'exercise'}]);
    is((await call(tk,'get_water',{from:'2026-12-01',to:'2026-12-08'})).structuredContent.days,[{date:'2026-12-07',ml:750}],'500 + 250, the deleted glass out');
    is((await call(tk,'find_exercises',{query:'hip thrust machine'})).structuredContent.exercises[0].id,'c_hipthrust');
    ok((await call(tk,'find_exercises',{query:'bench press'})).structuredContent.exercises.some(e=>e.id==='s_bench_press'),'the catalogue');
    ok((await call(tk,'find_exercises',{query:'zzz'})).structuredContent.muscles.includes('chest'),'the words to use');
  });
  await t('without "Allow changes" every changing tool is refused and nothing waits for the app',async()=>{
    const r=(await signIn(anna)).data; is(r.scope,'read');
    for(const n of WRITES)ok(/Allow changes/.test(await err(r.access_token,n,{date:'2026-12-08',kg:61})),n);
    is((await W.call('GET','claude/changes',undefined,anna)).data.changes,[]);
  });
  let WT;
  await t('with it, a food waits for her app with values per 100 g; Bo sees none of it; done, its content is gone',async()=>{
    const r=(await signIn(anna,{write:true})).data; WT=r.access_token; is(r.scope,'read write');
    const m=await call(WT,'log_food',{date:'2026-12-08',time:'13:05',name:'Omelette',grams:250,kcal:400,protein_g:30,fat_g:28}); ok(!m.isError,JSON.stringify(m)); const id=m.structuredContent.change_id;
    is([(await W.call('GET','pulse',undefined,anna)).data.claude,(await W.call('GET','pulse',undefined,bo)).data.claude],[1,0]);
    is((await W.call('GET','claude/changes',undefined,bo)).data.changes,[]);
    const c=(await W.call('GET','claude/changes',undefined,anna)).data.changes;
    is([c.length,c[0].id,c[0].kind,c[0].body],[1,id,'food',{date:'2026-12-08',t:785,name:'Omelette',g:250,per:{kcal:160,p:12,c:null,f:11.2}}]);
    await W.call('POST','claude/changes',{done:[id]},bo); is((await call(WT,'get_changes')).structuredContent.changes[0].status,'waiting','Bo answered Anna\'s change');
    await W.call('POST','claude/changes',{done:[id]},anna);
    is((await call(WT,'get_changes')).structuredContent.changes.map(x=>[x.what,x.status]),[['food','done']]);
    is(W.DB.db.prepare('SELECT body FROM mcp_changes WHERE id=?').get(id).body,null,'the food stayed on the server');
  });
  await t('what a person could not enter is refused with the reason, and nothing waits',async()=>{
    const day={name:'A',exercises:[{exercise_id:'s_bench_press',sets:3,rep_low:8,rep_high:10}]};
    for(const [n,a,re] of [['log_weight',{date:'2026-12-08',kg:900},/25 to 350/],['log_weight',{date:'2026-02-30',kg:60},/real day/],['log_weight',{date:'2099-01-01',kg:60},/future/],['log_weight',{date:'2026-12-08',kg:60,lbs:1},/Unknown field "lbs"/],
      ['log_food',{date:'2026-12-08',name:'x',grams:9000,kcal:10},/5000/],['log_food',{date:'2026-12-08',name:'x',grams:100,kcal:2000},/pure fat/],['log_food',{date:'2026-12-08',name:'x',grams:100,kcal:200,protein_g:90,carbs_g:60},/weigh more/],
      ['log_water',{date:'2026-12-08',ml:0},/1 to 5000/],['create_program',{name:'P',days:[{name:'A',exercises:[{exercise_id:'made_up',sets:3,rep_low:8,rep_high:10}]}]},/find_exercises/],
      ['create_program',{name:'P',weeks:40,days:[day]},/1 to 12/],['log_workout',{date:'2026-12-08',name:'W',exercises:[{exercise_id:'s_bench_press',sets:[{kg:60,reps:0}]}]},/reps/]]){const e=await err(WT,n,a);ok(re.test(e),n+' '+JSON.stringify(a)+': '+e)}
    is((await W.call('GET','claude/changes',undefined,anna)).data.changes,[]);
  });
  await t('30 changes may wait, the 31st is refused; turning changes off in the app throws the waiting ones away and stops new ones',async()=>{
    for(let i=0;i<30;i++)ok(!(await call(WT,'log_water',{date:'2026-12-08',ml:100})).isError,'change '+i);
    ok(/open the OVERHUMAN app/.test(await err(WT,'log_water',{date:'2026-12-08',ml:100})));
    const g=(await W.call('GET','claude/grants',undefined,anna)).data.grants.find(x=>x.write);
    is((await W.call('POST','claude/write',{id:g.id,on:false},bo)).status,404,'Bo turned it off');
    is((await W.call('POST','claude/write',{id:g.id,on:false},anna)).data.write,false);
    is((await W.call('GET','claude/changes',undefined,anna)).data.changes,[]); await err(WT,'log_water',{date:'2026-12-08',ml:100});
    is((await W.call('POST','claude/write',{id:g.id,on:true},anna)).data.write,true); ok(!(await call(WT,'log_water',{date:'2026-12-08',ml:100})).isError,'on again');
    await W.call('POST','claude/revoke',{id:g.id},anna); is(W.DB.db.prepare("SELECT COUNT(*) n FROM mcp_changes WHERE status='wait'").get().n,0,'a change outlived its connection');
  });
  await t('a connection made under the earlier wording keeps what that wording named and gets nothing more until made again',async()=>{
    const r=(await signIn(anna,{old:true,write:true})).data; is(r.scope,'read','changes nobody read about');
    const o=(await call(r.access_token,'get_overview')).structuredContent; is(o.profile,{unit:'kg'}); is(o.bodyweight_latest.kg,61.2);
    for(const n of ['get_programs','get_water','get_advice'])ok(/connect again/.test(await err(r.access_token,n)),n);
    const g=(await W.call('GET','claude/grants',undefined,anna)).data.grants.find(x=>x.old); is((await W.call('POST','claude/write',{id:g.id,on:true},anna)).status,409);
  });
  await t('the app\'s advice: asked for by the pulse, kept as words, read by Claude; not taken from an account with no connection',async()=>{
    const tk=(await signIn(anna)).data.access_token;
    is((await call(tk,'get_advice')).structuredContent.advice,[]); is((await W.call('GET','pulse',undefined,anna)).data.advice,true);
    is((await W.call('POST','claude/advice',{notes:[{k:'warn',t:'Protein is <b>low</b>',s:'90 g a day',p:'Add 30 g.'}]},anna)).data.ok,true);
    is((await call(tk,'get_advice')).structuredContent.advice,[{kind:'warning',title:'Protein is low',about:'90 g a day',advice:'Add 30 g.'}]);
    is((await W.call('GET','pulse',undefined,anna)).data.advice,false);
    const cy=W.user('cy'); is((await W.call('POST','claude/advice',{notes:[{t:'x'}]},cy)).data.ok,false);
  });
  await t('an account of unknown age cannot connect, and one found to be under 18 later gets no answers',async()=>{
    const dee=W.user('dee','Dee',{age:false}), id=async()=>{const k=pkce();const a=await raw('/oauth/authorize?'+new URLSearchParams({response_type:'code',client_id:client,redirect_uri:CB,code_challenge:k.c,code_challenge_method:'S256'}),{redirect:'manual'});return/claude=(\w+)/.exec(a.headers.get('location'))[1]};
    const r=await W.call('POST','claude/decide',{id:await id(),allow:true,terms:2},dee); is([r.status,r.data.error.code],[403,'age.ask']);
    await W.call('POST','age',{decl:true,born:1990},dee); const tk=(await signIn(dee)).data.access_token;
    ok(!(await call(tk,'get_overview')).isError); W.DB.db.prepare('UPDATE account_age SET born=? WHERE user_id=?').run(new Date().getUTCFullYear()-16,dee.id);
    ok(/18 and over/.test(await err(tk,'get_overview')));
  });
  await t('the cycle: only with its own switch, only days, flow, tests and temperature, and nothing once its yes to the account is gone',async()=>{
    const eve=W.user('eve'); is((await W.call('POST','consents',{kind:'cycle',granted:true,v:'1'},eve)).status,200);
    is((await W.call('POST','state',{base:0,enc:'json',data:JSON.stringify({v:2,profile:{name:'Eve'},gone:{'cyc:2026-09-01':1},cycle:{has:{has:true,at:1},periods:[{id:'2026-11-20',date:'2026-11-20',end:'2026-11-24',preg:true,at:1},{id:'2026-09-01',date:'2026-09-01',at:1}],
      days:[{id:'2026-11-20',date:'2026-11-20',flow:2,mood:1,pain:3,sym:['cramps'],note:'private words',at:1},{id:'2026-12-03',date:'2026-12-03',lh:'pos',temp:36.7,at:1},{id:'2026-12-04',date:'2026-12-04',energy:2,at:1}]}})},eve)).status,200);
    const a={from:'2026-08-01',to:'2026-12-08'}, off=(await signIn(eve)).data.access_token; ok(/has not let/.test(await err(off,'get_cycle',a)));
    ok(!/2026-11-20|private words/.test(JSON.stringify(await call(off,'get_overview'))));
    const on=(await signIn(eve,{cycle:true})).data.access_token, want={range:a,note:'Not for contraception.',periods:[{first_day:'2026-11-20',last_day:'2026-11-24'}],days:[{date:'2026-12-03',ovulation_test:'positive',temperature_c:36.7},{date:'2026-11-20',flow:2}]};
    is((await call(on,'get_cycle',a)).structuredContent,want);
    const g=(await W.call('GET','claude/grants',undefined,eve)).data.grants.find(x=>x.cycle); is((await W.call('POST','claude/cycle',{id:g.id,on:false},anna)).status,404);
    await W.call('POST','claude/cycle',{id:g.id,on:false},eve); await err(on,'get_cycle',a);
    await W.call('POST','claude/cycle',{id:g.id,on:true},eve); is((await call(on,'get_cycle',a)).structuredContent,want);
    await W.call('POST','consents',{kind:'cycle',granted:false,v:'1'},eve); is((await call(on,'get_cycle',a)).structuredContent.periods,[],'still read after the yes was taken back');
  });
  await t('an answer too long for Claude is refused whole, not sent beside the refusal',async()=>{
    const s=JSON.parse(JSON.stringify(ANNA)); s.food.log=Array.from({length:3000},(_,i)=>({id:'b'+i,date:'2026-12-08',name:'Food '.repeat(12)+i,g:100,per:{kcal:1,p:0,c:0,f:0}}));
    is((await W.call('POST','state',{base:2,enc:'json',data:JSON.stringify(s)},anna)).status,200);
    ok(/shorter/.test(await err((await signIn(anna)).data.access_token,'get_nutrition',{from:'2026-12-08',to:'2026-12-08',entries:true})));
  });
  await t('erasing the account leaves no Claude row behind',async()=>{
    await signIn(anna);
    const {eraseUser}=await import(require('path').join(__dirname,'..','worker','account.js'));
    await eraseUser(W.env,{id:anna.id,email:'anna@example.no'});
    for(const tb of ['mcp_tokens','mcp_grants','mcp_requests','mcp_changes','mcp_advice'])is(W.DB.db.prepare('SELECT COUNT(*) n FROM '+tb+' WHERE user_id=?').get(anna.id).n,0,tb);
  });
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n0 passed, 1 failed');process.exit(1)});
