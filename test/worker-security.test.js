/* The server refuses what it must refuse — run against the real Worker and
   the real schema (test/worker-harness.js). Each block is named after what a
   person could do before it was fixed.

     node test/worker-security.test.js                                       */
const {boot}=require('./worker-harness');

let pass=0,fail=0;const T=[];
const t=(n,f)=>T.push([n,f]);
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const row=(W,a,b)=>W.DB.db.prepare('SELECT status,requested_by FROM friends WHERE user_id=? AND friend_id=?').get(a.id,b.id)||null;

/* ---------- B1: a friend request accepted by the person who sent it ----------
   friends/respond set both rows to accepted for whoever called it, without
   asking whether a request existed, whether it was still pending, or who had
   sent it. Anyone could send a request and then accept it themselves — or
   accept with no request at all, which changed nothing but answered
   "accepted" — and an accepted row is what opens another person's feed,
   comments and messages. Expected codes follow the project's rule: a missing
   resource is 404, the wrong state is 409, someone else's decision is 403. */

t('the sender of a friend request cannot accept it themselves',async()=>{
  const W=await boot(), a=W.user('anna'), b=W.user('bjorn');
  is((await W.call('POST','friends/request',{handle:'bjorn'},a)).data.status,'pending');
  const r=await W.call('POST','friends/respond',{handle:'bjorn',accept:true},a);
  is(r.status,403,'answer');
  is(row(W,a,b),{status:'pending',requested_by:a.id},'her row is still a request');
  is(row(W,b,a),{status:'pending',requested_by:a.id},'and so is his');
  const feed=await W.call('GET','feed',undefined,a);
  ok(!JSON.stringify(feed.data).includes('bjorn'),'his feed stays closed to her');
});

t('accepting a request that does not exist is 404 and makes no friendship',async()=>{
  const W=await boot(), a=W.user('anna'), b=W.user('bjorn');
  const r=await W.call('POST','friends/respond',{handle:'bjorn',accept:true},a);
  is(r.status,404);
  is([row(W,a,b),row(W,b,a)],[null,null],'no rows appear');
});

t('accepting twice is 409 the second time, not a silent "accepted"',async()=>{
  const W=await boot(), a=W.user('anna'), b=W.user('bjorn');
  await W.call('POST','friends/request',{handle:'bjorn'},a);
  const first=await W.call('POST','friends/respond',{handle:'anna',accept:true},b);
  is([first.status,first.data.status],[200,'accepted'],'the person asked can say yes');
  is(row(W,a,b).status,'accepted'); is(row(W,b,a).status,'accepted');
  const again=await W.call('POST','friends/respond',{handle:'anna',accept:true},b);
  is(again.status,409);
});

t('declining needs a pending request; either side may withdraw it',async()=>{
  const W=await boot(), a=W.user('anna'), b=W.user('bjorn'), c=W.user('carl');
  is((await W.call('POST','friends/respond',{handle:'carl',accept:false},a)).status,404,'nothing to decline');
  await W.call('POST','friends/request',{handle:'bjorn'},a);
  const w=await W.call('POST','friends/respond',{handle:'bjorn',accept:false},a);
  is([w.status,w.data.status],[200,'none'],'the sender can take a request back');
  is([row(W,a,b),row(W,b,a)],[null,null]);
  /* An accepted friendship is ended with DELETE /friends, not by "declining" it. */
  await W.call('POST','friends/request',{handle:'carl'},a);
  await W.call('POST','friends/respond',{handle:'anna',accept:true},c);
  is((await W.call('POST','friends/respond',{handle:'anna',accept:false},c)).status,409);
  is(row(W,a,c).status,'accepted','the friendship is untouched');
});

t('"Remove from friends" ends an accepted friendship',async()=>{
  /* The app's own button used to send respond(accept:false), which is now
     refused for an accepted friendship — so it must use DELETE /friends. */
  const fs=require('fs'),path=require('path');
  const src=fs.readFileSync(path.join(__dirname,'..','public','js','ui','screen-crew.js'),'utf8');
  const un=src.slice(src.indexOf('function unfriend('),src.indexOf('function unfriend(')+400);
  ok(!/respondFriend\(/.test(un),'unfriend must not decline a request that no longer exists');
  ok(/removeFriend\(/.test(un),'it removes the friend');
  const W=await boot(), a=W.user('anna'), b=W.user('bjorn');
  await W.call('POST','friends/request',{handle:'bjorn'},a);
  await W.call('POST','friends/respond',{handle:'anna',accept:true},b);
  const r=await W.call('DELETE','friends',{handle:'anna'},b);
  is([r.status,row(W,a,b),row(W,b,a)],[200,null,null]);
});

t('an unknown handle is 404',async()=>{
  const W=await boot(), a=W.user('anna');
  is((await W.call('POST','friends/respond',{handle:'nobody',accept:true},a)).status,404);
});

/* ---------- B2: a caller's mistake answered as "the server is broken" ----------
   The body was read with req.json().catch(()=>({})), which lets `null`
   through, and fields were used as whatever type arrived: `null` as a body
   made body.email throw on the public auth/request, and name:1 made .trim()
   throw on POST /me. The handler's catch turned each into a 500. A bad
   request must be refused as one (4xx), on every route, signed in or not.

   This is a property check, not a list of cases: every route the Worker
   declares is read off its route table, and each is hit with bodies that are not
   objects, with every field it reads set to each wrong type, and — through a
   real, valid body the app itself sends — with each field of that body and of
   its first list entry broken in turn. None of it may produce a 5xx.        */
const fs=require('fs'),path=require('path');
const WSRC=fs.readFileSync(path.join(__dirname,'..','worker','index.js'),'utf8');
const ALLSRC=['index.js','push.js','research.js'].map(f=>fs.readFileSync(path.join(__dirname,'..','worker',f),'utf8')).join('\n');
const { routeTable, routeKeys }=require('./worker-route-table.js');
/* Every POST and DELETE the route table declares with a plain path. */
const ROUTES=[...new Set(routeKeys(routeTable(WSRC),['POST','DELETE']))]
  /* Signing out ends the session the other calls are made with, so it goes
     last — otherwise every route after it is only ever tried signed out. */
  .sort((a,b)=>(a==='POST auth/logout')-(b==='POST auth/logout'));
const FIELDS=[...new Set([...ALLSRC.matchAll(/\b(?:body|b|sub)\.([a-zA-Z_]\w*)/g)].map(m=>m[1]))];
const RAW=['','null','[]','"text"','1','true','{"half":','[null]'];
const WRONG=[1,-1,null,true,{},[],[null],[1,'x',null],[{}],'x'.repeat(3000)];

t('the route list is read off the Worker, not typed here',()=>{
  ok(ROUTES.length>=30,'found '+ROUTES.length+' write routes');
  ['POST auth/request','POST me','POST invites','POST supps','POST friends/respond','POST comments','DELETE comments'].forEach(r=>ok(ROUTES.includes(r),r));
  ok(FIELDS.includes('email')&&FIELDS.includes('handle')&&FIELDS.includes('items'),'and the fields they read');
});

async function no5xx(W,who,m,p,body,why,seen){
  const r=await W.call(m,p,body,who);
  /* 502/503 with a reason is the honest answer when a provider is down (the
     stand has no network); a 500, or any 5xx with nothing to tell the person,
     is the server failing on its own input. */
  const reason=r.data&&typeof r.data==='object'&&typeof r.data.error==='string'&&r.data.error!=='Внутрішня помилка';
  if(r.status===500||(r.status>500&&!reason))seen.push(m+' '+p+' '+why+' → '+r.status);
}

t('a body that is not an object is refused, never a 500 — signed in or not',async()=>{
  const W=await boot(), me=W.user('ivan'), seen=[];
  for(const r of ROUTES){const [m,p]=r.split(' ');
    for(const raw of RAW)for(const who of [null,me])await no5xx(W,who,m,p,raw,'body '+raw+(who?'':' (signed out)'),seen);}
  is(seen,[]);
  const r=await W.call('POST','auth/request','null');
  ok(ROUTES[ROUTES.length-1]==='POST auth/logout','sign-out is tried last');
  is(r.status,400,'auth/request with a null body');
});

t('every field the server reads, sent as the wrong type, is never a 500',async()=>{
  const W=await boot(), me=W.user('ivan'), seen=[];
  for(const r of ROUTES){const [m,p]=r.split(' ');
    for(const f of FIELDS)for(const v of WRONG)await no5xx(W,me,m,p,{[f]:v},f+'='+JSON.stringify(v).slice(0,14),seen);}
  is(seen,[]);
  const r=await W.call('POST','me',{name:1,handle:['x']},me);
  ok(r.status>=400&&r.status<500,'POST /me with a number for a name: '+r.status);
});

/* The bodies the app sends (public/js), so the checks reach past the first
   validation into the code that stores things. */
function appBodies(day){
  return{
    'POST me':{handle:'ivan2',name:'Ivan'},
    'POST workouts':{workouts:[{id:'w1',date:day,title:'Upper A',meso:'Cut 1',week:2,duration_min:62,volume_kg:8450,sets:18,payload:{entries:[]}}]},
    'POST comments':{workout_id:'w1',body:'Solid'},
    'DELETE comments':{workout_id:'w1',id:'c1'},
    'POST likes':{workout_id:'w1'},
    'POST messages':{to:'bjorn',body:'Gym at 18?'},
    'POST invites':{starts_at:Date.now()+864e5,guests:['bjorn'],place:'Voss',note:'Legs'},
    'POST invites/respond':{id:'i1',status:'going'},
    'POST invites/cancel':{id:'i1'},
    'POST supps':{on:true,tz:'Europe/Oslo',items:[{date:day,time:'08:00',id:'s1',name:'Creatine',taken:false}]},
    'POST reminders':{kind:'measure',on:true,due:day,hour:9,tz:'Europe/Oslo'},
    'POST push/plan':{kind:'train',on:true,tz:'Europe/Oslo',items:[{date:day,time:'18:00',done:false,p:{day:'Upper A',week:2,deload:false,first:false}}]},
    'POST push/prefs':{off:['social'],quiet:{on:true,from:22,to:8},tz:'Europe/Oslo'},
    'POST push/sub':{sub:{endpoint:'https://fcm.googleapis.com/fcm/send/abc',keys:{p256dh:'BNc',auth:'tB'}},lang:'uk'},
    'DELETE push/sub':{endpoint:'https://fcm.googleapis.com/fcm/send/abc'},
    'POST push/rest':{end:Date.now()+9e4,ex:'Bench press',next:'Row'},
    'POST research':{cid:'abcdefghijklmnop1234',items:[{label:'Creatine',metrics:{sleep:{w:7.1,o:6.8}}}]},
    'POST state':{base:0,enc:'json',data:'{}'},
    'POST friends/request':{handle:'bjorn'},
    'POST friends/respond':{handle:'bjorn',accept:true},
    'POST auth/request':{email:'ivan@example.no',lang:'uk'},
    'POST auth/verify':{email:'ivan@example.no',code:'123456'},
  };
}
/* Every place a value can be broken: each key, each key of the first entry of
   a list, and that first entry itself. */
function paths(o,pre){
  const out=[];
  for(const k of Object.keys(o)){const v=o[k],here=(pre||[]).concat(k);out.push(here);
    if(Array.isArray(v)&&v.length){out.push(here.concat(0));if(v[0]&&typeof v[0]==='object')out.push(...paths(v[0],here.concat(0)))}
    else if(v&&typeof v==='object'&&!Array.isArray(v))out.push(...paths(v,here));}
  return out;
}
function setAt(o,pth,v){const c=JSON.parse(JSON.stringify(o));let x=c;for(let i=0;i<pth.length-1;i++)x=x[pth[i]];x[pth[pth.length-1]]=v;return c}

t('a real body from the app with any one value broken is never a 500',async()=>{
  const W=await boot(), me=W.user('ivan'), bj=W.user('bjorn'), seen=[];
  const day=new Date().toISOString().slice(0,10);
  W.DB.db.prepare("INSERT INTO friends (user_id,friend_id,status,requested_by,created_at) VALUES (?,?,'accepted',?,1),(?,?,'accepted',?,1)")
    .run(me.id,bj.id,me.id,bj.id,me.id,me.id);
  const B=appBodies(day);
  ok(Object.keys(B).every(r=>ROUTES.includes(r)),'every body names a route the Worker has: '+Object.keys(B).filter(r=>!ROUTES.includes(r)));
  for(const r of Object.keys(B)){const [m,p]=r.split(' ');
    await no5xx(W,me,m,p,B[r],'as the app sends it',seen);
    for(const pth of paths(B[r]))for(const v of WRONG)await no5xx(W,me,m,p,setAt(B[r],pth,v),pth.join('.')+'='+JSON.stringify(v).slice(0,14),seen);}
  is(seen,[]);
});

t('a sign-in page post that is not a form is 400, not a 500',async()=>{
  const W=await boot();
  const res=await W.fetchRaw(new Request('https://overhuman.app/api/auth/browser-login',{method:'POST',headers:{'content-type':'application/json'},body:'null'}));
  is(res.status,400);
});

t('a body larger than any route takes is 413 before it is read',async()=>{
  const W=await boot();
  const r=await W.call('POST','auth/request','{}',null,{'content-length':String(13*1024*1024)});
  is(r.status,413);
});

/* ---------- B3: sign-in codes that could be read, or guessed ----------
   The code sat in login_codes as plain text (SECURITY.md promised a hash),
   was compared with !==, and an address could be tried about 2,400 times a
   day (5 wrong per code, a code every 3 minutes), from any number of
   networks. The letter's link page also printed the code back.

   The code is read here the way a person reads it: out of the letter the
   Worker sends through Resend, with Resend's documented reply. */
function mailbox(){
  const box=[];
  const net=async(url,init)=>{
    if(String(url)==='https://api.resend.com/emails'){
      const m=JSON.parse(init.body);box.push(m);
      return new Response(JSON.stringify({id:'4ef9a417-02e9-4d39-ad75-9611e0fcc33c'}),{status:200,headers:{'content-type':'application/json'}});
    }
    throw new Error('network unavailable in tests');
  };
  const last=()=>{const m=box[box.length-1];return{code:(m.subject.match(/\b(\d{6})\b/)||[])[1],token:(m.html.match(/\/login\?t=([0-9a-f]+)/)||[])[1]}};
  return{box,net,last};
}
const MAILENV={RESEND_API_KEY:'re_test',MAIL_FROM:'OVERHUMAN <no-reply@overhuman.app>'};
const ago=(W,email,ms)=>W.DB.db.prepare('UPDATE login_codes SET created_at=created_at-? WHERE email=?').run(ms,email);

t('the database never holds a sign-in code anyone could read',async()=>{
  const M=mailbox(), W=await boot({net:M.net,env:MAILENV});
  is((await W.call('POST','auth/request',{email:'ivan@example.no'})).status,200);
  const {code}=M.last(); ok(/^\d{6}$/.test(code),'the letter carries a code');
  const row=W.DB.db.prepare('SELECT * FROM login_codes WHERE email=?').get('ivan@example.no');
  is(row.code,'','the old plain-text column stays empty');
  ok(!Object.values(row).some(v=>String(v)===code),'no column holds the code');
  ok(/^[0-9a-f]{64}$/.test(row.code_hash),'only a hash is kept');
  const r=await W.call('POST','auth/verify',{email:'ivan@example.no',code});
  is(r.status,200,'and the code from the letter still signs in'); ok(r.data.token);
  is((await W.call('POST','auth/verify',{email:'ivan@example.no',code})).status,401,'once');
});

t('asking for a new code retires the previous one (only one code is ever live)',async()=>{
  /* Two codes made in the same millisecond used to be picked between at random
     ("ORDER BY created_at" tie), so the right new code was sometimes judged
     against the old, exhausted one — the source of a flaky test. */
  const M=mailbox(), W=await boot({net:M.net,env:MAILENV}), e='ivan@example.no';
  await W.call('POST','auth/request',{email:e}); const first=M.last();
  await W.call('POST','auth/request',{email:e}); const second=M.last();
  /* Force the tie that used to make it random. */
  W.DB.db.prepare('UPDATE login_codes SET created_at=(SELECT MAX(created_at) FROM login_codes) WHERE email=?').run(e);
  if(first.code!==second.code)is((await W.call('POST','auth/verify',{email:e,code:first.code})).status,401,'the older code no longer works');
  is((await W.call('POST','auth/verify',{email:e,code:second.code})).status,200,'the newest one does');
  const page=await W.fetchRaw(new Request('https://overhuman.app/api/auth/browser-login',{method:'POST',
    headers:{'content-type':'application/x-www-form-urlencoded'},body:'t='+first.token}));
  is(page.status,401,'and neither does the older letter\'s link');
});

t('after 15 wrong codes in a day even the right one is refused',async()=>{
  const M=mailbox(), W=await boot({net:M.net,env:MAILENV}), e='ivan@example.no';
  /* 3 codes × 5 wrong = 15, the daily cap; each code allows 5 on its own. */
  for(let k=0;k<3;k++){
    await W.call('POST','auth/request',{email:e});
    const good=M.last().code, wrong=good==='000000'?'111111':'000000';
    for(let i=0;i<5;i++)is((await W.call('POST','auth/verify',{email:e,code:wrong})).status,401);
  }
  await W.call('POST','auth/request',{email:e});
  const r=await W.call('POST','auth/verify',{email:e,code:M.last().code});
  is(r.status,429,'the 16th try, right or not');
  ago(W,e,25*3600*1000);
  await W.call('POST','auth/request',{email:e});
  is((await W.call('POST','auth/verify',{email:e,code:M.last().code})).status,200,'a day later it works again');
});

t('no more than 12 codes a day to one address',async()=>{
  const M=mailbox(), W=await boot({net:M.net,env:MAILENV}), e='ivan@example.no';
  for(let i=0;i<12;i++){
    is((await W.call('POST','auth/request',{email:e})).status,200,'code '+(i+1));
    ago(W,e,4*60*1000);   // a code every 4 minutes: the 15-minute limit never trips
  }
  is((await W.call('POST','auth/request',{email:e})).status,429,'the 13th');
  ago(W,e,24*3600*1000);
  is((await W.call('POST','auth/request',{email:e})).status,200,'the next day');
});

t('one network cannot keep guessing across many addresses',async()=>{
  const W=await boot(), net={'cf-connecting-ip':'203.0.113.7'};
  for(let i=0;i<40;i++){const r=await W.call('POST','auth/verify',{email:'a'+i+'@example.no',code:'123456'},null,net);
    ok(r.status===401,'call '+(i+1)+' is just a wrong code: '+r.status)}
  is((await W.call('POST','auth/verify',{email:'z@example.no',code:'123456'},null,net)).status,429,'the 41st in 15 minutes');
  is((await W.call('POST','auth/request',{email:'z@example.no'},null,net)).status,429,'asking for codes counts too');
  is((await W.call('POST','auth/verify',{email:'z@example.no',code:'123456'},null,{'cf-connecting-ip':'198.51.100.2'})).status,401,'another network is not affected');
  const kept=W.DB.db.prepare('SELECT k FROM rate_hits').all();
  ok(kept.length&&kept.every(r=>!r.k.includes('203.0.113')),'the address is stored only as a hash');
});

t('the letter link opens a page without the code, signs in once, and never puts a token in the address',async()=>{
  const M=mailbox(), W=await boot({net:M.net,env:MAILENV});
  await W.call('POST','auth/request',{email:'ivan@example.no'});
  const {code,token}=M.last(); ok(token,'the letter has the link');
  const page=await W.fetchRaw(new Request('https://overhuman.app/login?t='+token));
  const html=await page.text();
  is(page.status,200); ok(!html.includes(code),'the code is not printed on the page');
  const post=()=>W.fetchRaw(new Request('https://overhuman.app/api/auth/browser-login',{method:'POST',
    headers:{'content-type':'application/x-www-form-urlencoded'},body:'t='+token}));
  const sessions=()=>W.DB.db.prepare('SELECT COUNT(*) n FROM sessions').get().n;
  const before=sessions();
  const a=await post(); is(a.status,303,'sent back to the app');
  const b=await post(); is(b.status,401,'the same link a second time');
  /* B4: what comes back is a one-time code, never the session itself. */
  const loc=a.headers.get('location')||'';
  ok(/^\/\?signin=[0-9a-f]{64}$/.test(loc),'only a one-time code in the address: '+loc);
  ok(!a.headers.get('set-cookie'),'and no cookie that nothing reads');
  is(sessions(),before,'no session exists until the app trades the code');
  const code1=loc.split('=')[1];
  const ex=await W.call('POST','auth/exchange',{code:code1});
  is(ex.status,200,'the app trades it'); ok(/^[0-9a-f]{64}$/.test(ex.data.token)&&ex.data.user.handle,'for a session and the account');
  is(sessions(),before+1);
  is((await W.call('POST','auth/exchange',{code:code1})).status,401,'once');
  const wrong=await W.fetchRaw(new Request('https://overhuman.app/api/auth/browser-login',{method:'POST',
    headers:{'content-type':'application/x-www-form-urlencoded'},body:'t='+'0'.repeat(48)}));
  is(wrong.status,401,'a made-up token');
});

t('a missing mail key never writes the code into the log',async()=>{
  const W=await boot(), lines=[], orig=console.log;
  console.log=(...a)=>lines.push(a.join(' '));
  try{await W.call('POST','auth/request',{email:'ivan@example.no'})}finally{console.log=orig}
  ok(lines.some(l=>/RESEND_API_KEY/.test(l)),'the missing key is reported');
  ok(!lines.some(l=>/\b\d{6}\b/.test(l)),'no six-digit code in any line: '+lines.join(' | '));
});

/* ---------- B5 through the real Worker: the cookie is set, and required ---------- */
t('Google sign-in is pinned to the browser that started it',async()=>{
  const W=await boot({env:{GOOGLE_CLIENT_ID:'123.apps.googleusercontent.com',GOOGLE_CLIENT_SECRET:'shh'}});
  const start=await W.fetchRaw(new Request('https://overhuman.app/api/auth/google/start'));
  is(start.status,302);
  const state=new URL(start.headers.get('location')).searchParams.get('state');
  const ck=start.headers.get('set-cookie')||'';
  ok(ck.startsWith('oh_oa='+state+';'),'the state is pinned in a cookie: '+ck);
  ok(/HttpOnly/.test(ck)&&/Secure/.test(ck)&&/SameSite=Lax/.test(ck)&&/Path=\/api\/auth/.test(ck),'HttpOnly, Secure, Lax, only for sign-in');
  const back='https://overhuman.app/api/auth/google/callback?code=abc&state='+state;
  const forged=await W.fetchRaw(new Request(back));
  is(forged.status,302);
  ok(/\/\?signin_error=/.test(forged.headers.get('location')),'sent to the sign-in screen with a reason');
  ok(/oh_oa=;.*Max-Age=0/.test(forged.headers.get('set-cookie')||''),'and the pin is cleared');
  const row=W.DB.db.prepare('SELECT used_at FROM oauth_flow WHERE state=?').get(state);
  is(row.used_at,null,'the real flow is not spent by the forged one');
});

/* ---------- B6: public routes nobody had to sign in to, with no limit ----------
   import/hevy and import/hevy-link (which can start a paid Browser Rendering
   session), the USDA proxy, and research — where one network could post 30
   made-up contributors and publish an "average" that K=30 was meant to stop.
   Each now has a per-network limit, and the paid rendering step runs only for
   a signed-in person. */
const NET1={'cf-connecting-ip':'203.0.113.9'}, NET2={'cf-connecting-ip':'198.51.100.4'};
async function hammer(W,n,fn){const st=[];for(let i=0;i<n;i++)st.push((await fn(i)).status);return st}

t('one network cannot fake a crowd in research',async()=>{
  const W=await boot();
  const body=i=>({cid:('c'+i).padEnd(20,'x'),items:[{label:'Creatine',metrics:{sleep:{w:7.1,o:6.8}}}]});
  const st=await hammer(W,11,i=>W.call('POST','research',body(i),null,NET1));
  is(st.slice(0,10).every(s=>s===200),true,'a household sending its weekly summaries: '+st);
  is(st[10],429,'the 11th in a week');
  is(W.DB.db.prepare('SELECT COUNT(DISTINCT cid) n FROM research').get().n,10,'so 30 contributors cannot come from one place');
  is((await W.call('POST','research',body(99),null,NET2)).status,200,'another network is not affected');
  ago2(W,8*24*3600*1000);
  is((await W.call('POST','research',body(50),null,NET1)).status,200,'a week later it is open again');
});
function ago2(W,ms){W.DB.db.prepare('UPDATE rate_hits SET at=at-?, until=until-?').run(ms,ms)}

t('Hevy key and link reading are limited per network',async()=>{
  const W=await boot();
  const st=await hammer(W,21,i=>W.call('POST',i%2?'import/hevy':'import/hevy-link',i%2?{key:'x'}:{url:'https://hevy.com/routine/abcd1234'},null,NET1));
  ok(st.slice(0,20).every(s=>s!==429),'20 an hour go through: '+st);
  is(st[20],429,'the 21st');
});

t('USDA search is limited per network',async()=>{
  const W=await boot();
  const st=await hammer(W,61,i=>W.call('GET','food/usda?q=oats'+i,undefined,null,NET1));
  ok(st.slice(0,60).every(s=>s!==429),'60 in 15 minutes: '+st.slice(0,60).join(','));
  is(st[60],429);
  is((await W.call('GET','food/usda/12345',undefined,null,NET1)).status,429,'a single food counts too');
});

t('the paid browser step runs only for a signed-in person',async()=>{
  const seen=[];
  const net=async(url)=>{seen.push(String(url));
    if(/api\.cloudflare\.com/.test(String(url)))return new Response(JSON.stringify({success:true,result:'<html><body>nothing here</body></html>'}),{status:200,headers:{'content-type':'application/json'}});
    return new Response('<html><head></head><body></body></html>',{status:200,headers:{'content-type':'text/html'}})};
  const W=await boot({net,env:{CF_ACCOUNT_ID:'acc',CF_BROWSER_TOKEN:'tok'}});
  await W.call('POST','import/hevy-link',{url:'https://hevy.com/routine/abcd1234'});
  ok(!seen.some(u=>/api\.cloudflare\.com/.test(u)),'signed out: no rendering call');
  const me=W.user('ivan');
  await W.call('POST','import/hevy-link',{url:'https://hevy.com/routine/abcd1234'},me);
  ok(seen.some(u=>/api\.cloudflare\.com/.test(u)),'signed in: rendering may run');
});

/* B7 through a real route (a burst of label photos) lives in test/worker-label.test.js. */

/* ---------- B8: push subscriptions ----------
   Any https address was accepted as a "push endpoint", and notify() then sent
   it a POST signed with the app's VAPID key — the Worker made requests
   wherever a caller pointed it. And the upsert moved an endpoint to whoever
   saved it last, so knowing someone's endpoint took their notifications. */
const b64u=n=>require('crypto').randomBytes(n).toString('base64url');
/* The shape PushSubscription.toJSON() gives in Chrome: a 65-byte P-256 key, 16-byte auth. */
/* A real P-256 public key, as a browser makes one: random bytes are not a
   point on the curve, so encryption would fail before any request is made. */
const p256=()=>{const {publicKey}=require('crypto').generateKeyPairSync('ec',{namedCurve:'P-256'});
  return publicKey.export({format:'jwk'})&&Buffer.concat([Buffer.from([4]),Buffer.from(publicKey.export({format:'jwk'}).x,'base64url'),Buffer.from(publicKey.export({format:'jwk'}).y,'base64url')]).toString('base64url')};
const subFor=ep=>({endpoint:ep,expirationTime:null,keys:{p256dh:p256(),auth:b64u(16)}});
const FCM='https://fcm.googleapis.com/fcm/send/dQw4w9WgXcQ:APA91bH-real-shape-token';

t('a push endpoint must be a browser push service',async()=>{
  const W=await boot(), me=W.user('ivan');
  for(const ep of ['https://evil.example/collect','https://169.254.169.254/latest/meta-data','http://fcm.googleapis.com/fcm/send/x',
                   'https://fcm.googleapis.com:8443/fcm/send/x','https://user:pw@fcm.googleapis.com/x','https://fcm.googleapis.com.evil.example/x','not a url'])
    is((await W.call('POST','push/sub',{sub:subFor(ep)},me)).status,400,ep);
  for(const ep of [FCM,'https://updates.push.services.mozilla.com/wpush/v2/gAAAAABl','https://web.push.apple.com/QOuF1a2b3c','https://wns2-db5p.notify.windows.com/w/?token=x'])
    is((await W.call('POST','push/sub',{sub:subFor(ep)},me)).status,200,ep);
  const bad=subFor(FCM);bad.keys.p256dh='BNc';
  is((await W.call('POST','push/sub',{sub:bad},me)).status,400,'keys of the wrong size cannot encrypt anything');
  is(W.DB.db.prepare("SELECT COUNT(*) n FROM push_subs WHERE endpoint NOT LIKE 'https://fcm.googleapis.com/%' AND endpoint NOT LIKE 'https://updates.push.services.mozilla.com/%' AND endpoint NOT LIKE 'https://web.push.apple.com/%' AND endpoint NOT LIKE 'https://%.notify.windows.com/%'").get().n,0);
});

t('someone else\'s subscription cannot be taken over',async()=>{
  const W=await boot(), a=W.user('anna'), b=W.user('bjorn');
  is((await W.call('POST','push/sub',{sub:subFor(FCM)},a)).status,200);
  const r=await W.call('POST','push/sub',{sub:subFor(FCM)},b);
  is([r.status,r.data.error],[409,'push.sub_taken']);
  is(W.DB.db.prepare('SELECT user_id FROM push_subs WHERE endpoint=?').get(FCM).user_id,a.id,'still hers');
  const again=subFor(FCM);
  is((await W.call('POST','push/sub',{sub:again},a)).status,200,'her own device can renew its keys');
  is(W.DB.db.prepare('SELECT p256dh FROM push_subs WHERE endpoint=?').get(FCM).p256dh,again.keys.p256dh);
});

t('an endpoint already stored that is not a push service is never sent to',async()=>{
  const sent=[];
  const W=await boot({net:async url=>{sent.push(String(url));return new Response('',{status:201})}}), a=W.user('anna'), b=W.user('bjorn');
  W.DB.db.prepare('INSERT INTO push_subs (endpoint,user_id,p256dh,auth,created_at) VALUES (?,?,?,?,1)').run('https://evil.example/collect',b.id,p256(),b64u(16));
  W.DB.db.prepare('INSERT INTO push_subs (endpoint,user_id,p256dh,auth,created_at) VALUES (?,?,?,?,1)').run(FCM,b.id,p256(),b64u(16));
  await W.call('POST','friends/request',{handle:'bjorn'},a);    // notifies bjorn
  await W.settle();
  ok(sent.some(u=>u.startsWith('https://fcm.googleapis.com/')),'his real subscription was sent to (the check can see a send): '+sent.join(' '));
  ok(!sent.some(u=>u.includes('evil.example')),'the stored non-push address was not: '+sent.join(' '));
});

/* ---------- B9: answers that said the wrong thing ---------- */
t('a person with 120 friends still gets a feed (D1 binds at most 100 parameters)',async()=>{
  const W=await boot(), me=W.user('ivan');
  const ins=W.DB.db.prepare("INSERT INTO friends (user_id,friend_id,status,requested_by,created_at) VALUES (?,?,'accepted',?,1)");
  let last;
  for(let i=0;i<120;i++){const f=W.user('f'+i);ins.run(me.id,f.id,me.id);ins.run(f.id,me.id,me.id);last=f}
  W.DB.db.prepare("INSERT INTO workouts (id,user_id,date,title,meso,week,duration_min,volume_kg,sets,payload,created_at) VALUES ('w1',?,'2026-12-05','Upper A','',1,60,8000,18,'{}',1)").run(last.id);
  const r=await W.call('GET','feed',undefined,me);
  is(r.status,200);
  ok(r.data.feed.some(x=>x.id==='w1'&&x.handle==='f119'),'the 120th friend\'s workout is in it');
  const stranger=W.user('stranger');
  W.DB.db.prepare("INSERT INTO workouts (id,user_id,date,title,meso,week,duration_min,volume_kg,sets,payload,created_at) VALUES ('w2',?,'2026-12-06','Legs','',1,60,8000,18,'{}',1)").run(stranger.id);
  ok(!(await W.call('GET','feed',undefined,me)).data.feed.some(x=>x.id==='w2'),'and nobody else\'s');
});
t('research: a refusal is a 400 with its code, not a 200 carrying an error',async()=>{
  const W=await boot();
  const r=await W.call('POST','research',{cid:'short',items:[]});
  is([r.status,r.data.error],[400,'research.cid']);
  is((await W.call('DELETE','research',{cid:'x'})).status,400);
});
t('answering or cancelling an invitation that is not yours is 404, not "ok"',async()=>{
  const W=await boot(), a=W.user('anna'), b=W.user('bjorn'), c=W.user('carl');
  const ins=W.DB.db.prepare("INSERT INTO friends (user_id,friend_id,status,requested_by,created_at) VALUES (?,?,'accepted',?,1)");
  ins.run(a.id,b.id,a.id);ins.run(b.id,a.id,a.id);
  const inv=await W.call('POST','invites',{starts_at:Date.now()+864e5,guests:['bjorn'],place:'Voss',note:'Legs'},a);
  is(inv.status,200); const id=inv.data.id||inv.data.invite&&inv.data.invite.id;
  ok(id,'invite id: '+JSON.stringify(inv.data));
  is((await W.call('POST','invites/respond',{id,status:'going'},c)).status,404,'carl was not invited');
  is((await W.call('POST','invites/respond',{id:'nope',status:'going'},b)).status,404,'no such invitation');
  is((await W.call('POST','invites/respond',{id,status:'going'},b)).status,200,'bjorn was');
  is((await W.call('POST','invites/cancel',{id},b)).status,404,'only the host cancels');
  is((await W.call('POST','invites/cancel',{id},a)).status,200);
  is((await W.call('POST','invites/cancel',{id},a)).status,404,'already cancelled');
});

/* ---------- B10: the headers SECURITY.md promised ----------
   CSP, HSTS, nosniff, Referrer-Policy were promised and never sent; the
   sign-in page pulled its fonts from Google's CDN. Every kind of answer is
   checked: JSON, an error, a redirect, the letter's page, a static asset. */
t('every answer carries the security headers, and the sign-in page loads nothing from elsewhere',async()=>{
  const W=await boot();
  const want=['content-security-policy','strict-transport-security','x-content-type-options','referrer-policy','permissions-policy','x-frame-options'];
  const answers={
    'API json':await W.fetchRaw(new Request('https://overhuman.app/api/research?cat=x')),
    'API error':await W.fetchRaw(new Request('https://overhuman.app/api/feed')),
    'redirect':await W.fetchRaw(new Request('https://overhuman.app/api/auth/browser-login',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:'t='+'0'.repeat(48)})),
    'letter page':await W.fetchRaw(new Request('https://overhuman.app/login?t=abc')),
    'asset':await W.fetchRaw(new Request('https://overhuman.app/index.html')),
  };
  for(const [k,r] of Object.entries(answers))for(const h of want)ok(r.headers.get(h),k+' has no '+h);
  const csp=answers.asset.headers.get('content-security-policy');
  ok(/frame-ancestors 'none'/.test(csp)&&/object-src 'none'/.test(csp)&&/default-src 'self'/.test(csp),csp);
  is(answers.asset.headers.get('x-content-type-options'),'nosniff');
  const html=await answers['letter page'].text();
  ok(!/https?:\/\/(?!overhuman\.app)/.test(html.replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g,'')),'the page names another host: '+(html.match(/https?:\/\/[^"' )]+/g)||[]).join(' '));
});

/* The sign-in letter is the one call to an outside service every new person
   depends on. It went out with no timeout and no catch: Resend unreachable
   made the request throw (a bare 500 instead of the app's "mail is not
   answering" message), and Resend hanging held the request until the
   platform cut it off, the person watching a spinner. */
t('Resend unreachable: asking for a code is the 502 with its message, not a 500',async()=>{
  const W=await boot({env:MAILENV,net:async()=>{throw new TypeError('fetch failed')}});
  const r=await W.call('POST','auth/request',{email:'ivan@example.no'});
  is(r.status,502); ok(/пошта/.test(JSON.stringify(r.data)),JSON.stringify(r.data));
});
t('the sign-in letter is sent with a deadline: a Resend that never answers is given up on',async()=>{
  let sig=null;
  const W=await boot({env:MAILENV,net:(url,init)=>new Promise((res,rej)=>{sig=init&&init.signal;
    if(sig)sig.addEventListener('abort',()=>rej(Object.assign(new Error('aborted'),{name:'TimeoutError'})))})});
  const p=W.call('POST','auth/request',{email:'ivan@example.no'});
  /* Wait for the letter to be on its way, not for a fixed 50 ms: before it the
     Worker hashes the code and the token on the thread pool, and under a full
     parallel run that took longer than 50 ms often enough to fail this test
     about once a day (row 61). The deadline is generous; it only ends a hang. */
  for(let i=0;i<500&&!sig;i++)await new Promise(r=>setTimeout(r,10));
  ok(sig&&typeof sig.aborted==='boolean','the request carries no abort signal: it can hang for as long as Resend does');
  /* Not the real 10 s: the deadline exists, so end it the way it ends. */
  if(!sig.aborted)sig.dispatchEvent(new Event('abort'));
  is((await p).status,502);
});
/* ---------- a published workout is changed only by the person who posted it ----------
   A workout's id is the table's primary key and comes from the app, so the
   same id sent by another account updated the first person's row in place:
   its title and exercises then showed in their friends' feeds as theirs. */
const WK=(id,title)=>({workouts:[{id,date:'2026-12-08',title,meso:'M1',week:2,duration_min:50,volume_kg:4200,sets:18,payload:{exercises:[{name:'Squat',sets:4}]}}]});
const wrow=(W,id)=>W.DB.db.prepare('SELECT user_id,title,volume_kg FROM workouts WHERE id=?').get(id)||null;

t('another account cannot change a workout someone else published',async()=>{
  const W=await boot(), a=W.user('anna'), b=W.user('bjorn');
  is((await W.call('POST','workouts',WK('wa1','Legs'),a)).data,{saved:1,refused:[]});
  const r=await W.call('POST','workouts',WK('wa1','Changed'),b);
  is(wrow(W,'wa1'),{user_id:a.id,title:'Legs',volume_kg:4200},'her row is as she posted it');
  is(r.status,200,'answered, so the app does not resend it forever');
  is(r.data,{saved:0,refused:['wa1']},'the answer says the id was refused');
});

t('the person who posted a workout can still update it',async()=>{
  const W=await boot(), a=W.user('anna'), b=W.user('bjorn');
  await W.call('POST','workouts',WK('wa1','Legs'),a);
  await W.call('POST','workouts',WK('wb1','Push'),b);
  const r=await W.call('POST','workouts',{workouts:[...WK('wa1','Legs and core').workouts,...WK('wa2','Pull').workouts]},a);
  is(r.data,{saved:2,refused:[]});
  is(wrow(W,'wa1').title,'Legs and core'); is(wrow(W,'wa2').user_id,a.id);
  /* A mixed batch: her own ids are saved, the other person's is not. */
  const m=await W.call('POST','workouts',{workouts:[...WK('wa1','Legs again').workouts,...WK('wb1','Not his').workouts]},a);
  is(m.data,{saved:1,refused:['wb1']});
  is([wrow(W,'wa1').title,wrow(W,'wb1').title,wrow(W,'wb1').user_id],['Legs again','Push',b.id]);
});

/* ---------- the letter's link signs in only from its own page ----------
   The sign-in form was accepted from any site, so a page elsewhere could
   post a valid link token and sign the visitor's browser into an account
   they did not choose. The /login page posts same-origin; nothing else may. */
t('a sign-in link posted from another site does not sign the browser in',async()=>{
  const M=mailbox(), W=await boot({net:M.net,env:MAILENV});
  await W.call('POST','auth/request',{email:'ivan@example.no'});
  const {token}=M.last();
  const post=h=>W.fetchRaw(new Request('https://overhuman.app/api/auth/browser-login',{method:'POST',
    headers:Object.assign({'content-type':'application/x-www-form-urlencoded'},h),body:'t='+token}));
  const sessions=()=>W.DB.db.prepare('SELECT COUNT(*) n FROM sessions').get().n, before=sessions();
  for(const h of [{'sec-fetch-site':'cross-site','origin':'https://elsewhere.example'},
                  {'sec-fetch-site':'same-site','origin':'https://www.overhuman.app'},
                  {'origin':'https://elsewhere.example'},
                  {'origin':'null'}]){
    const r=await post(h);
    is(r.status,403,'from '+JSON.stringify(h));
    ok(!r.headers.get('location'),'no hand-over code is given');
  }
  is(W.DB.db.prepare('SELECT used_at FROM login_codes').get().used_at,null,'the link is not spent');
  const own=await post({'sec-fetch-site':'same-origin','origin':'https://overhuman.app'});
  is(own.status,303,'the person opening their own letter still signs in');
  ok(/^\/\?signin=/.test(own.headers.get('location')||''));
  is(sessions(),before,'no session until the app trades the code');
});
(async()=>{
  for(const [n,f] of T){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail?1:0);
})();
