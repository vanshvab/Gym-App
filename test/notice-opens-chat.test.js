/* OVERHUMAN — a notice of a new message, tapped, opens that person's thread.

   Ivan, 15 Dec (P0): «прилітають повідомлення, але я їх не можу швидко якось
   відкрити. Мені треба йти весь шлях… Мені треба, що якщо вилітає
   сповіщення, я натисну на нього, я відразу в чаті з людиною».

   Through the running app and its real service worker (public/sw.js), every
   /api call handed to the real Worker over the real schema
   (test/worker-harness.js). Bjorn writes to Anna; Cara is her other friend.

     1. the system notice, app open on another tab (regression «tapping a
        message notification did not open the chat»): the worker's click
        handler runs; Anna lands in Bjorn's thread over Food, Back returns to
        Food as it was. The click is a script-made event, so focus() is
        refused — the way it is refused on a phone that does not allow it;
        the old handler awaited focus() before telling the page and the page
        never moved;
     2. the same with Cara's thread open: Bjorn's replaces it, Back is Food;
     3. the banner inside the app (no push permission): a tap on the banner
        itself, not only its button, opens the thread; Back is where she was;
     4. cold start from the notice's address (?open=chat:bjorn): the thread,
        and Back is the chat list;
     5. cold start where no window could be opened for the tap: the worker
        keeps it and the page that starts asks for it — the thread, Back is
        the chat list;
     6. unread clears: the server marks Bjorn's messages read, the Chats badge
        keeps only Cara's.
   If Playwright is missing it says so and exits 0. */
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* Every page of the context, and the worker's own requests, reach the Worker. */
async function wire(ctx,W){
  await ctx.route('**/api/**',async function(route){
    const q=route.request(), u=new URL(q.url());
    const init={method:q.method(),headers:q.headers()};
    const body=q.postData(); if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}
const SIGNIN=u=>`CL().token=${JSON.stringify(u.token)};CL().user={handle:${JSON.stringify(u.handle)},name:${JSON.stringify(u.handle)}};`;
/* What a tap on the system notice does: the worker's own notificationclick
   listener, with the notification the push left (data.url, as sw.js shows it). */
const CLICK=`(url=>{const ev=new ExtendableEvent('notificationclick');
  Object.defineProperty(ev,'notification',{value:{data:{url:url},close:function(){}}});
  try{self.dispatchEvent(ev)}catch(e){}
  return new Promise(r=>setTimeout(r,400))})`;
const where=p=>p.evaluate(()=>({tab:TAB,nav:NAV.map(x=>x.screen),chat:CHAT?CHAT.handle:null,crew:crewTab(),
  thread:!!document.querySelector('#chatv #thread'),who:(document.querySelector('#chatv .chatwho span')||{}).textContent||null,
  list:!!document.querySelector('.crewseg')}));
const settle=async p=>{await p.waitForFunction(()=>!CHAT||CHAT.data!==undefined,null,{timeout:8000}).catch(()=>{});await p.waitForTimeout(250)};
/* Back the way a finger takes it: the thread's own arrow. */
const backTap=async p=>{if(!await p.$('#chatv .chatback'))return;await p.click('#chatv .chatback');await p.waitForTimeout(300)};

async function run(lang){
  const W=await H.boot({});
  const anna=W.user('anna','Anna'), bjorn=W.user('bjorn','Bjorn'), cara=W.user('cara','Cara');
  for(const f of [bjorn,cara]){
    await W.call('POST','friends/request',{handle:f.handle},anna);
    await W.call('POST','friends/respond',{handle:'anna',accept:true},f);
  }
  await W.call('POST','messages',{to:'anna',body:'hei du'},bjorn);
  await W.call('POST','messages',{to:'anna',body:'trening i dag?'},bjorn);
  await W.call('POST','messages',{to:'anna',body:'hallo'},cara);

  const A=await boot({lang,seed:'none',state:SIGNIN(anna),wire:pg=>wire(pg.context(),W)});
  if(!A)return null;
  const ctx=A.page.context();
  const o={};
  try{return await steps(A,ctx,W,anna,bjorn,o)}finally{await A.close().catch(()=>{})}
}
async function steps(A,ctx,W,anna,bjorn,o){
  await A.page.waitForFunction(()=>navigator.serviceWorker.controller,null,{timeout:15000});
  const sw=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker');
  const food=async p=>{await p.evaluate(()=>{if(SHEET)closeSheet();setTab('food')});await p.waitForTimeout(200);
    /* a finger was on the app: it is a place the person is in, not one just started */
    await p.mouse.click(2,400);await p.waitForTimeout(100)};

  if(process.env.DBG)console.log('step 1');
  /* 1. the system notice, the app open on Food */
  await food(A.page);
  o.touched=await A.page.evaluate(()=>typeof OPENTOUCHED!=='undefined'&&OPENTOUCHED);
  o.unreadBefore=await A.page.evaluate(async()=>{await pulse();return pulseOf('chats')});
  await sw.evaluate(CLICK+"('/?open=chat:bjorn')");
  await settle(A.page);
  o.push=await where(A.page);
  o.read=W.DB.db.prepare('SELECT COUNT(*) n FROM messages WHERE to_id=? AND from_id=? AND read_at IS NULL').get(anna.id,bjorn.id).n;
  await A.page.waitForTimeout(300);
  o.unreadAfter=await A.page.evaluate(async()=>{await pulse();return pulseOf('chats')});
  await backTap(A.page);
  o.pushBack=await where(A.page);

  if(process.env.DBG)console.log('step 2');
  /* 2. Cara's thread open, Bjorn's notice tapped */
  await food(A.page);
  await A.page.evaluate(()=>openChat('cara',true));await settle(A.page);
  o.caraOpen=await where(A.page);
  await sw.evaluate(CLICK+"('/?open=chat:bjorn')");
  await settle(A.page);
  o.swap=await where(A.page);
  await backTap(A.page);
  o.swapBack=await where(A.page);

  if(process.env.DBG)console.log('step 3');
  /* 3. the banner inside the app: no push, a new message found by the poll */
  await food(A.page);
  await A.page.evaluate(async()=>{ST.settings.push=false;await pulse()});
  await W.call('POST','messages',{to:'anna',body:'er du der?'},bjorn);
  await A.page.evaluate(()=>pulse());
  await A.page.waitForSelector('#island .iact',{timeout:6000});
  o.banner=await A.page.evaluate(()=>({title:(document.querySelector('#island .itext b')||{}).textContent||'',
    act:(document.querySelector('#island .iact')||{}).textContent||''}));
  await A.page.click('#island .itext');
  await settle(A.page);
  o.toast=await where(A.page);
  await backTap(A.page);
  o.toastBack=await where(A.page);

  if(process.env.DBG)console.log('step 4');
  /* 4. cold start from the notice's own address */
  await A.page.goto(A.page.url().replace(/[?#].*$/,'')+'?open=chat:bjorn');
  await A.page.waitForFunction(()=>typeof CHAT!=='undefined'&&CHAT&&CHAT.data!==undefined,null,{timeout:10000}).catch(()=>{});
  await A.page.waitForTimeout(300);
  o.cold=await where(A.page);
  await backTap(A.page);
  o.coldBack=await where(A.page);

  if(process.env.DBG)console.log('step 5');
  /* 5. no window to open: the tap is kept, and the page that starts asks */
  const url=A.page.url().replace(/[?#].*$/,'');
  /* the app is closed: its only tab leaves it (the probe's page is the
     browser's last, so it is not closed but sent to a blank page) */
  const B=A.page;
  await B.goto('about:blank');
  o.windows=await sw.evaluate(()=>self.clients.matchAll({type:'window',includeUncontrolled:true}).then(c=>c.length));
  await sw.evaluate(CLICK+"('/?open=chat:bjorn')");
  await B.goto(url,{waitUntil:'load'});
  await B.waitForFunction(()=>typeof CHAT!=='undefined'&&CHAT&&CHAT.data!==undefined,null,{timeout:10000}).catch(()=>{});
  await B.waitForTimeout(300);
  o.kept=await where(B);
  if(o.kept.thread){await backTap(B);o.keptBack=await where(B)}
  o.errors=A.errors.slice();
  return o;
}

(async()=>{
  const o=await run('en');
  if(!o){console.log('SKIP playwright is not installed');console.log('\n0 passed, 0 failed');return}
  t('a finger on the app counts as a place the person is in',()=>ok(o.touched));
  t('Bjorn wrote twice and Cara once: the Chats badge says 3 before',()=>is(o.unreadBefore,3));
  t('tapping a message notification did not open the chat: it opens Bjorn\'s thread',()=>{
    ok(o.push.thread,'no thread on screen: '+JSON.stringify(o.push));is(o.push.chat,'bjorn');is(o.push.who,'@bjorn')});
  t('the thread opens over Food, where Anna was',()=>{is(o.push.tab,'food');is(o.push.nav,['chat'])});
  t('opening the thread marks it read on the server',()=>is(o.read,0));
  t('and the Chats badge drops to Cara\'s one',()=>is(o.unreadAfter,1));
  t('Back returns to Food as it was',()=>is(o.pushBack,{tab:'food',nav:[],chat:null,crew:o.pushBack.crew,thread:false,who:null,list:false}));
  t('Cara\'s thread was open over Food',()=>{is(o.caraOpen.chat,'cara');is(o.caraOpen.nav,['chat'])});
  t('Bjorn\'s notice replaces Cara\'s thread, never stacks on it',()=>{is(o.swap.chat,'bjorn');is(o.swap.who,'@bjorn');is(o.swap.nav,['chat'])});
  t('Back from it is Food, not Cara',()=>{is(o.swapBack.tab,'food');is(o.swapBack.nav,[]);is(o.swapBack.chat,null)});
  t('the banner inside the app names Bjorn and offers Open',()=>{is(o.banner.title,'Bjorn');is(o.banner.act,'Open')});
  t('a tap on the banner itself opens Bjorn\'s thread over Food',()=>{
    ok(o.toast.thread,JSON.stringify(o.toast));is(o.toast.chat,'bjorn');is(o.toast.tab,'food');is(o.toast.nav,['chat'])});
  t('Back from the banner\'s thread is Food',()=>{is(o.toastBack.tab,'food');is(o.toastBack.nav,[])});
  t('cold start from the notice opens Bjorn\'s thread',()=>{ok(o.cold.thread,JSON.stringify(o.cold));is(o.cold.who,'@bjorn')});
  t('Back from a cold start is the chat list',()=>{is(o.coldBack.nav,['crew']);is(o.coldBack.crew,'chats');ok(o.coldBack.list);is(o.coldBack.chat,null)});
  t('no window of the app was open when the notice was tapped',()=>is(o.windows,0));
  t('no window for the tap: the page that starts is told, and opens Bjorn\'s thread',()=>{ok(o.kept.thread,JSON.stringify(o.kept));is(o.kept.who,'@bjorn')});
  t('Back from it is the chat list',()=>{ok(o.keptBack,'no thread');is(o.keptBack.nav,['crew']);is(o.keptBack.crew,'chats')});
  t('no page errors',()=>is(o.errors,[]));
  console.log('\n'+pass+' passed, '+fail+' failed');
  if(fail)process.exitCode=1;
})().catch(e=>{console.log('FAIL crashed: '+(e&&e.stack||e));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exitCode=1});
