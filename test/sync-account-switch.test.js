/* OVERHUMAN — an account's data never goes into another account
   (Ivan, 20 Dec 2026, «Так» to: «Дані акаунта ніколи не переходять в інший акаунт. Якщо ти
   виходиш з акаунта А й входиш у Б, на телефоні з'являються лише дані Б. Дані А лишаються
   на сервері в А й повертаються, коли ти знову входиш в А. Записи, зроблені без входу, ідуть
   у перший акаунт, у який ти увійдеш. Переносити дані можна тільки експортом, вручну.»)

   Before this, signing out left Anna's whole state on the phone, and signing in as Bob met a
   device that had "never synced": the merge joined Anna's workouts into Bob's copy and the
   push wrote them into Bob's account.

   Through the running app (test/probe.js) and the REAL Worker over the real schema.sql (every
   /api call handed to worker/index.js, as in test/consent-screen.test.js), with real reloads.
   The sign-in door is the app's own authLanded() with the reply the server gives for a code
   (token + the public user), since a code cannot be mailed from a test. Anna's workouts are
   the shared lifter fixture; Bob's and the signed-out one are a fixture session under ids of
   their own, so where each one ends up can be told apart.

   What each case expects follows from the rule above, not from what the app returns.

     node test/sync-account-switch.test.js                       */
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');
const crypto=require('crypto'),zlib=require('zlib'),fs=require('fs'),path=require('path');
/* A real camera JPEG, kept the way the app keeps a progress photo. */
const JPG=fs.readFileSync(path.join(__dirname,'fixtures','photo-exif-2025-10-12.jpg')).toString('base64');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

async function wire(page,W,net){
  await page.route('**/api/**',async function(route){
    const q=route.request(), u=new URL(q.url());
    /* the phone has no connection: the request never leaves it */
    if(net.down&&net.down(q.method(),u.pathname))return route.abort('internetdisconnected');
    const init={method:q.method(),headers:q.headers()};
    const body=q.postData(); if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}
/* What the account holds on the server, read the way the app reads it. */
async function server(W,u){
  const r=await W.call('GET','state',undefined,{token:token(W,u)});   // a session of its own: the phone's may have ended
  if(r.status!==200)throw new Error('GET state '+r.status);
  if(!r.data||!r.data.rev)return null;
  const json=r.data.enc==='gzip64'?zlib.gunzipSync(Buffer.from(r.data.data,'base64')).toString():r.data.data;
  return JSON.parse(json);
}
const ids=s=>s?(s.sessions||[]).map(x=>String(x.id)).sort():[];
/* A second session for an account that already has one (a new sign-in mints a new token). */
function token(W,u){
  const tok=crypto.randomBytes(32).toString('hex');
  W.DB.db.prepare('INSERT INTO sessions (token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)')
    .run(crypto.createHash('sha256').update(tok).digest('hex'),u.id,1,Date.now()+1e10);
  return tok;
}
/* The reply POST /api/auth/verify gives (worker/index.js: token + pub(user)). */
const reply=(W,u)=>({token:token(W,u),user:{id:u.id,handle:u.handle,name:u.handle}});
const SIGNIN=r=>`CL().token=${JSON.stringify(r.token)};CL().user=${JSON.stringify(r.user)};CL().owner=${JSON.stringify(r.user.id)};CL().ownerName=${JSON.stringify(r.user.handle)};`;

/* Signed in and every change sent: the sync has run and nothing waits. */
async function synced(p){
  await p.page.waitForFunction(()=>signedIn()&&!SYNCING&&CL().rev>0&&syncSettled(),null,{timeout:15000});
}
async function reload(p){await p.page.reload({waitUntil:'load'});await p.page.waitForTimeout(400)}
async function signIn(p,r){await p.page.evaluate(r=>authLanded(r),r);await p.page.waitForTimeout(200)}
async function signOutNow(p){return p.page.evaluate(()=>signOut())}
const island=p=>p.page.evaluate(()=>{const e=document.querySelector('#island .ibody');return e?e.textContent:''});
/* A session from the fixture under an id of its own, written the way a finished workout is. */
const logSession=(p,id,date)=>p.page.evaluate(a=>{
  const s=JSON.parse(JSON.stringify(ST.sessions[0]));s.id=a.id;s.date=a.date;
  ST.sessions.unshift(s);save();
},{id,date});

/* What the person sees of the phone-only data: the cycle switch, the notes of the given
   days and the periods (core/private.js — what the cycle screen reads), and whether a
   progress photo slot gets its picture, through hydratePhotos() as every screen does. */
const seen=(p,days,photo)=>p.page.evaluate(async a=>{
  const img=document.createElement('img');img.dataset.photo=a.photo;img.dataset.miss='-';document.body.appendChild(img);
  hydratePhotos();
  await new Promise(r=>setTimeout(r,500));
  const shown=img.isConnected&&/^blob:/.test(img.src||'');
  img.remove();document.querySelectorAll('body>.bpnone').forEach(x=>x.remove());
  return{cycle:hasCycle(),notes:a.days.map(d=>(privDay(d)||{}).note||null),periods:PRIV.periods.slice(),photo:shown};
},{days,photo});
/* A photo through the app's own store (data/photos.js), or as the code before 20 Dec wrote it. */
const putPhoto=(p,id,raw)=>p.page.evaluate(async a=>{
  const b=new Blob([Uint8Array.from(atob(a.b64),c=>c.charCodeAt(0))],{type:'image/jpeg'});
  if(a.raw)await photoTx('readwrite',s=>s.put(b,a.id));else await photoPut(a.id,b);
},{id,raw:!!raw,b64:JPG});
const ANNA_DAYS=['2026-12-02','2026-12-03'], ANNA_PHOTO='bp-2026-12-07-front';

async function run(lang){
  const W=await H.boot();
  const anna=W.user('anna','Anna'), bob=W.user('bob','Bob'), carl=W.user('carl','Carl');
  const o={bobId:bob.id,carlId:carl.id};

  /* ---- Anna's phone: her workouts, in her account ---- */
  const p=await boot({lang,seed:'lifter',state:SIGNIN(reply(W,anna))});
  if(!p)return null;
  const net={down:null}; await wire(p.page,W,net);
  await reload(p); await synced(p);
  o.annaIds=await p.page.evaluate(()=>ST.sessions.map(x=>String(x.id)).sort());
  o.annaServer0=ids(await server(W,anna));

  /* Anna's cycle note and progress photo, as the phone held them before 20 Dec: the
     intimate store under its one key, the photo under its bare id. Then a second note
     through the app. */
  await p.page.evaluate(()=>localStorage.setItem('overhuman.private.v1',JSON.stringify({v:1,cycle:{has:true,asked:'2026-11-01'},
    periods:['2026-12-02'],ends:{},days:{'2026-12-02':{pain:2,note:'Anna: cramps, day 1'}},ask:true})));
  await putPhoto(p,ANNA_PHOTO,true);
  await reload(p); await synced(p);
  await p.page.evaluate(()=>{setPrivDay('2026-12-03',{note:'Anna: day 2'})});
  await reload(p); await synced(p);
  o.annaSees0=await seen(p,ANNA_DAYS,ANNA_PHOTO);

  /* Bob's account already has one workout of his own, sent from his other phone. */
  const bobSess=await p.page.evaluate(()=>{const s=JSON.parse(JSON.stringify(ST.sessions[0]));s.id='bob-1';s.date='2026-12-01';return s});
  const put=await W.call('POST','state',{base:0,enc:'json',data:JSON.stringify({sessions:[bobSess],profile:{name:'Bob',bp:[{date:'2026-12-07',poses:['front']}]}})},bob);
  o.bobSeeded=put.status;

  /* ---- Anna signs out ---- */
  o.out1=await signOutNow(p);
  o.afterOut={n:await p.value('ST.sessions.length'),owner:await p.value('CL().owner'),signed:await p.value('signedIn()')};
  await reload(p);
  o.afterOutReload=await p.value('ST.sessions.length');

  /* ---- and signs in as Bob ---- */
  await signIn(p,reply(W,bob)); await synced(p);
  await reload(p); await synced(p);
  o.bobDevice=await p.page.evaluate(()=>ST.sessions.map(x=>String(x.id)).sort());
  o.bobServer=ids(await server(W,bob));
  o.annaServer1=ids(await server(W,anna));
  o.bobOwner=await p.value('CL().owner');
  o.bobSees=await seen(p,ANNA_DAYS,ANNA_PHOTO);
  o.bobBp=await p.value('JSON.stringify(ST.profile.bp)');

  /* ---- back to Anna ---- */
  o.out2=await signOutNow(p);
  await signIn(p,reply(W,anna)); await synced(p);
  await reload(p); await synced(p);
  o.annaBack=await p.page.evaluate(()=>ST.sessions.map(x=>String(x.id)).sort());
  o.bobServer2=ids(await server(W,bob));
  o.annaSees1=await seen(p,ANNA_DAYS,ANNA_PHOTO);

  /* ---- Anna logs a workout with no connection, then tries to sign out ---- */
  net.down=(m,path)=>path==='/api/state';
  await logSession(p,'anna-offline','2026-12-19');
  o.outOffline=await signOutNow(p);
  o.toastOffline=await island(p);
  o.wantOffline=await p.value("t('account.out.unsynced')");
  o.stillIn=await p.value('signedIn()');
  await reload(p);
  o.keptOffline=await p.value("ST.sessions.some(s=>s.id==='anna-offline')");
  o.annaServerOffline=ids(await server(W,anna)).includes('anna-offline');
  /* the connection is back: the sign-out sends it first */
  net.down=null;
  o.outOnline=await signOutNow(p);
  o.annaServerOnline=ids(await server(W,anna)).includes('anna-offline');
  o.emptyAfter=await p.value('ST.sessions.length');

  /* ---- Anna's session runs out with a workout not sent; Bob tries to sign in ---- */
  await signIn(p,reply(W,anna)); await synced(p);
  net.down=(m,path)=>path==='/api/state';
  await logSession(p,'anna-expired','2026-12-20');
  W.DB.db.prepare('DELETE FROM sessions WHERE user_id=?').run(anna.id);
  net.down=null;
  await p.page.evaluate(()=>api('consents').catch(()=>0));     // any call: the server answers 401
  o.expiredOut=await p.value('!signedIn()&&CL().owner==='+JSON.stringify(anna.id));
  await signIn(p,reply(W,bob));
  o.bobRefused=await p.value('!signedIn()');
  o.toastRefused=await island(p);
  o.wantRefused=await p.page.evaluate(()=>t('account.in.other',{handle:'anna'}));
  o.keptExpired=await p.value("ST.sessions.some(s=>s.id==='anna-expired')");
  o.bobServerExpired=ids(await server(W,bob));
  /* Anna signs in again: it reaches her account */
  await signIn(p,reply(W,anna)); await synced(p);
  o.annaServerExpired=ids(await server(W,anna)).includes('anna-expired');
  o.errors=p.errors.slice();
  await p.close();

  /* ---- a new phone, nobody signed in: a workout, then Carl, then Anna ---- */
  const q=await boot({lang,seed:'none',session:false});
  await wire(q.page,W,{down:null});
  await q.page.evaluate(s=>{ST.sessions.unshift(s);save()},Object.assign({},bobSess,{id:'anon-1',date:'2026-12-18'}));
  await q.page.evaluate(()=>{setPrivDay('2026-12-18',{note:'before any account'})});
  await putPhoto(q,'bp-2026-12-18-side');
  await reload(q);
  o.anonOwner=await q.value('syncOwner()');
  o.anonSees=await seen(q,['2026-12-18'],'bp-2026-12-18-side');
  await signIn(q,reply(W,carl)); await synced(q);
  await reload(q); await synced(q);
  o.carlServer=ids(await server(W,carl));
  o.carlOwner=await q.value('CL().owner');
  o.carlSees=await seen(q,['2026-12-18'],'bp-2026-12-18-side');
  o.outCarl=await q.page.evaluate(()=>signOut());
  await signIn(q,reply(W,anna)); await synced(q);
  await reload(q); await synced(q);
  o.annaAfterAnon=ids(await server(W,anna)).includes('anon-1');
  o.annaDeviceAnon=await q.value("ST.sessions.some(s=>s.id==='anon-1')");
  o.annaSeesAnon=await seen(q,['2026-12-18'],'bp-2026-12-18-side');
  /* Anna deletes her account on this phone: its data stays here (ui/screen-erase.js),
     and so do the cycle note and the photo she made on it. */
  await q.page.evaluate(()=>{setPrivDay('2026-12-19',{note:'Anna on the second phone'})});
  await putPhoto(q,'bp-2026-12-19-back');
  o.erased=await q.page.evaluate(()=>signOut({erased:true}));
  await reload(q);
  o.erasedSees=Object.assign(await seen(q,['2026-12-19'],'bp-2026-12-19-back'),{owner:await q.value('syncOwner()')});
  o.errors2=q.errors.slice();
  await q.close();
  return o;
}

(async function(){
  for(const lang of ['en','uk']){
    const o=await run(lang);
    if(!o){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const L=lang+': ';
    t(L+'set-up: Anna\'s workouts are in her account, Bob\'s one in his',function(){
      ok(o.annaIds.length>3,'Anna has '+o.annaIds.length);is(o.annaServer0,o.annaIds);is(o.bobSeeded,200);
    });
    t(L+'signing out of Anna leaves an empty phone that belongs to nobody, after a reload too',function(){
      is(o.out1,true);is(o.afterOut,{n:0,owner:'',signed:false});is(o.afterOutReload,0);
    });
    t(L+'signed in as Bob, the phone shows only Bob\'s workout',function(){is(o.bobDevice,['bob-1']);is(o.bobOwner,o.bobId)});
    t(L+'Bob\'s account gets none of Anna\'s workouts',function(){is(o.bobServer,['bob-1'])});
    t(L+'Anna\'s account is untouched while Bob is signed in',function(){is(o.annaServer1,o.annaIds)});
    t(L+'back in Anna, her workouts are back and Bob\'s is not among them',function(){
      is(o.out2,true);is(o.annaBack,o.annaIds);is(o.bobServer2,['bob-1']);
    });
    t(L+'a workout logged offline: signing out is refused and says why',function(){
      is(o.outOffline,false);is(o.stillIn,true);is(o.toastOffline,o.wantOffline);ok(o.wantOffline&&!/account\./.test(o.wantOffline),o.wantOffline);
    });
    t(L+'the offline workout stays on the phone through a reload, and not yet in the account',function(){
      is(o.keptOffline,true);is(o.annaServerOffline,false);
    });
    t(L+'with the connection back, signing out sends it to Anna\'s account first',function(){
      is(o.outOnline,true);is(o.annaServerOnline,true);is(o.emptyAfter,0);
    });
    t(L+'Anna\'s session ran out with a workout unsent: Bob\'s sign-in is refused and names her',function(){
      is(o.expiredOut,true);is(o.bobRefused,true);is(o.toastRefused,o.wantRefused);
    });
    t(L+'that workout stays on the phone and never reaches Bob',function(){is(o.keptExpired,true);ok(!o.bobServerExpired.includes('anna-expired'),o.bobServerExpired)});
    t(L+'Anna signing in again sends it to her account',function(){is(o.annaServerExpired,true)});
    t(L+'a workout logged before any sign-in goes to the first account signed into',function(){
      is(o.anonOwner,'');ok(o.carlServer.includes('anon-1'),JSON.stringify(o.carlServer));is(o.carlOwner,o.carlId);
    });
    t(L+'... and only that one: after Carl signs out, Anna\'s account and phone do not get it',function(){
      is(o.outCarl,true);is(o.annaAfterAnon,false);is(o.annaDeviceAnon,false);
    });
    t(L+'Anna\'s cycle note and photo from before this rule are still hers after the update',function(){
      is(o.annaSees0,{cycle:true,notes:['Anna: cramps, day 1','Anna: day 2'],periods:['2026-12-02'],photo:true});
    });
    t(L+'signed in as Bob, Anna\'s cycle notes are not shown and his check-in of that day shows no photo of hers',function(){
      is(o.bobBp,JSON.stringify([{date:'2026-12-07',poses:['front']}]));
      is(o.bobSees,{cycle:false,notes:[null,null],periods:[],photo:false});
    });
    t(L+'back in Anna, her cycle notes and her photo are there again',function(){
      is(o.annaSees1,{cycle:true,notes:['Anna: cramps, day 1','Anna: day 2'],periods:['2026-12-02'],photo:true});
    });
    t(L+'a cycle note and a photo made before any sign-in are Carl\'s once he signs in first',function(){
      is(o.anonSees,{cycle:false,notes:['before any account'],periods:[],photo:true});
      is(o.carlSees,{cycle:false,notes:['before any account'],periods:[],photo:true});
    });
    t(L+'... and Anna, signing in after Carl, does not see that note or that photo',function(){
      is(o.annaSeesAnon,{cycle:false,notes:[null],periods:[],photo:false});
    });
    t(L+'deleting the account keeps its cycle note and photo on the phone, belonging to nobody',function(){
      is(o.erased,true);is(o.erasedSees,{cycle:false,notes:['Anna on the second phone'],periods:[],photo:true,owner:''});
    });
    t(L+'no page errors',function(){is(o.errors,[]);is(o.errors2,[])});
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
