/* OVERHUMAN — follow, then a yes, then the chat (Ivan, 15 Dec: «Всім писати
   треба лише після підписки», «має бути підписка, потім апрув, потім чат»),
   through the running app on two phones (test/probe.js, real reloads) and the
   REAL Worker over the real schema (test/worker-harness.js).

   WHAT THIS CHECKS
     - Anna follows Bohdan (open account): on his post the message icon asks
       first; tapped, «Request sent» stands in its place and the server holds
       the request; after a reload it is still «Request sent»;
     - Bohdan's Friends tab says Anna wants to message him; Allow — the server
       holds the yes; Anna's icon then opens the chat and the message arrives;
     - Bohdan takes the yes back from the chat's ⋯: the field gives way to
       «New messages are closed» on both phones, the old messages stay. */
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

async function wire(page,W){
  await page.route('**/api/**',async function(route){
    const q=route.request(), u=new URL(q.url());
    const init={method:q.method(),headers:q.headers()}, body=q.postData();
    if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}
/* signed in, the one-time «who sees your workouts» already answered */
const SIGNIN=u=>`CL().token=${JSON.stringify(u.token)};CL().user={handle:${JSON.stringify(u.handle)},name:${JSON.stringify(u.handle)}};ST.settings.feedVis={v:'all',at:1};`;
const FEED="TAB='me';NAV=[{screen:'crew',params:{}}];CHAT=null;CREWDATA={};CREWBUSY={};crewSet('feed')";
const FRIENDS="TAB='me';NAV=[{screen:'crew',params:{}}];CHAT=null;CREWDATA={};CREWBUSY={};crewSet('friends')";
const card="'.fcard[data-w=\"wb\"]'";
/* the actions after like and comment */
const foot="(function(){const c=document.querySelector("+card+");if(!c)return null;return{acts:[...c.querySelectorAll('.ffoot .fact')].slice(2).map(b=>b.getAttribute('aria-label')),sent:(c.querySelector('.ffoot .fsent')||{}).textContent||''}})()";

(async function(){
  const W=await H.boot();
  const anna=W.user('anna','Anna'), bohdan=W.user('bohdan','Bohdan');
  await W.call('POST','social/me',{vis:'all',at:Date.now()},bohdan);
  await W.call('POST','social/me',{vis:'all',at:Date.now()},anna);
  await W.call('POST','follow',{handle:'bohdan'},anna);
  await W.call('POST','workouts',{workouts:[{id:'wb',date:new Date().toISOString().slice(0,10),title:'Push',sets:10,payload:{exercises:[{name:'Bench Press',sets:5}]}}]},bohdan);
  const perm=()=>(W.DB.db.prepare('SELECT status FROM chat_perms WHERE asker_id=? AND owner_id=?').get(anna.id,bohdan.id)||{}).status||null;

  const A=await boot({lang:'en',seed:'none',state:SIGNIN(anna)});
  if(!A){console.log('FAIL playwright is not installed here');process.exit(1)}
  await wire(A.page,W);
  await A.screen(FEED,'.crewseg');
  await A.page.waitForSelector('.fcard[data-w="wb"]',{timeout:8000});
  const f0=await A.value(foot);
  t('followed, not allowed yet: the message icon asks first, and nothing is sent by looking',function(){
    is(f0.acts,['Ask to message']);is(perm(),null);
  });
  await A.page.click('.fcard[data-w="wb"] .ffoot .fact[aria-label="Ask to message"]');
  await A.page.waitForSelector('.fcard[data-w="wb"] .fsent',{timeout:6000});
  const f1=await A.value(foot);
  t('asked: «Request sent» stands where the icon was, and the server holds the request',function(){
    is(f1,{acts:[],sent:'Request sent'});is(perm(),'pending');
  });
  await A.page.reload({waitUntil:'load'});await A.page.waitForTimeout(700);
  await A.screen(FEED,'.crewseg');await A.page.waitForSelector('.fcard[data-w="wb"]',{timeout:8000});await A.page.waitForTimeout(400);
  const f1r=await A.value(foot);
  t('after a reload it still says «Request sent»',function(){is(f1r,{acts:[],sent:'Request sent'})});

  const B=await boot({lang:'uk',seed:'none',state:SIGNIN(bohdan)});
  await wire(B.page,W);
  await B.screen(FRIENDS,'.crewseg');
  await B.page.waitForSelector('.fa-asks',{timeout:8000});
  const asks=await B.value("[...document.querySelectorAll('.fa-asks')].map(g=>({h:g.querySelector('.k-sec').textContent,who:[...g.querySelectorAll('.cl-req')].map(r=>r.textContent)}))");
  t('his Friends tab says who wants to message him',function(){
    const g=asks.find(x=>x.h==='Хочуть писати тобі');ok(g,'no section: '+JSON.stringify(asks));ok(g.who.length===1&&/anna/i.test(g.who[0]),'not Anna');
  });
  await B.page.evaluate(()=>{const g=[...document.querySelectorAll('.fa-asks')].find(x=>x.querySelector('.k-sec').textContent==='Хочуть писати тобі');g.querySelector('.cl-reqacts button').click()});
  await B.page.waitForTimeout(800);
  t('Allow: the server holds the yes',function(){is(perm(),'ok')});

  await A.screen(FEED,'.crewseg');await A.page.waitForSelector('.fcard[data-w="wb"]',{timeout:8000});await A.page.waitForTimeout(400);
  const f2=await A.value(foot);
  t('allowed: her icon is Message again',function(){is(f2,{acts:['Message'],sent:''})});
  await A.page.click('.fcard[data-w="wb"] .ffoot .fact[aria-label="Message"]');
  await A.page.waitForSelector('#msg_in',{timeout:8000});
  await A.page.fill('#msg_in','Hi Bohdan');await A.page.evaluate('sendMsg()');await A.page.waitForTimeout(800);
  const got=W.DB.db.prepare('SELECT body FROM messages WHERE from_id=? AND to_id=?').all(anna.id,bohdan.id).map(r=>r.body);
  t('the message arrives',function(){is(got,['Hi Bohdan'])});

  await B.page.evaluate("openChat('anna')");await B.page.waitForSelector('#msg_in',{timeout:8000});await B.page.waitForTimeout(400);
  await B.page.evaluate("safMore({handle:'anna',kind:'user'})");await B.page.waitForSelector('.safchat',{timeout:4000});
  await B.page.click('.safchat');await B.page.waitForSelector('#scrim .btn.danger',{timeout:4000});
  await B.page.click('#scrim .btn.danger');await B.page.waitForSelector('.chatclosed',{timeout:6000});
  const bNow=await B.value("({field:!!document.querySelector('#msg_in'),note:document.querySelector('.chatclosed').textContent,old:document.querySelector('#thread').textContent.indexOf('Hi Bohdan')>=0})");
  t('taken back from the chat\'s ⋯: the field gives way to the note, the old message stays',function(){
    is(bNow,{field:false,note:'Нові повідомлення закрито',old:true});is(perm(),'no');
  });
  await A.page.reload({waitUntil:'load'});await A.page.waitForTimeout(700);
  await A.page.evaluate("openChat('bohdan')");await A.page.waitForSelector('.chatclosed',{timeout:8000});
  const aNow=await A.value("({field:!!document.querySelector('#msg_in'),note:document.querySelector('.chatclosed').textContent})");
  t('on her phone too, after a reload: new messages are closed',function(){is(aNow,{field:false,note:'New messages are closed'})});

  t('no page errors on either phone',function(){is(A.errors.concat(B.errors),[])});
  await A.close();await B.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
