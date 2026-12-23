/* OVERHUMAN — the Friends screen's Feed / Chats / Friends / Together switch stays at
   the top while the list scrolls (Ivan, 21 Dec, of his screenshot of Friends:
   «Оцей блок має закріплюватись при скролі»). What he saw: scrolled down the feed,
   the switch was gone off the top. The running app (test/probe.js) talks to the
   REAL Worker over the real schema (test/worker-harness.js); the posts are the
   lifter fixture's own sessions, sent by the app's own toPayload.

   WHAT THIS CHECKS
     - scrolled 900 px down a feed of five posts, the switch is on screen, at the
       top, docked in the app bar as the kit's pinned switch (the one Food uses);
     - a tap on it still switches the tab (setCrew), and the chosen tab is the
       live one;
     - a tab's badge is still drawn after its name (a friend request waiting). */
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

(async function(){
  const W=await H.boot();
  const ivan=W.user('ivan','Ivan'), masha=W.user('masha','Masha'), olia=W.user('olia','Olia');
  await W.call('POST','friends/request',{handle:'masha'},ivan);
  await W.call('POST','friends/respond',{handle:'ivan',accept:true},masha);
  await W.call('POST','friends/request',{handle:'ivan'},olia);       // waits for Ivan: the Friends tab's badge
  const SIGNIN=`CL().token=${JSON.stringify(ivan.token)};CL().user={handle:'ivan',name:'ivan'};ST.settings.feedVis={v:'all',at:1};`;
  const wire=async pg=>{
    await pg.route('**/api/**',async function(route){
      const q=route.request(), u=new URL(q.url());
      const init={method:q.method(),headers:q.headers()}, body=q.postData();
      if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
      const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
      const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
      await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
    });
  };
  const P=await boot({lang:'uk',seed:'lifter',state:SIGNIN,wire});
  if(!P){console.log('FAIL playwright is not installed here');process.exit(1)}
  const pay=await P.value("ST.sessions.slice().sort((a,b)=>b.date<a.date?-1:1).slice(0,5).map(s=>{const p=toPayload(s);p.id='m-'+s.id;p.date=today();return p})");
  await W.call('POST','workouts',{workouts:pay},masha);
  await P.screen("TAB='me';NAV=[{screen:'crew',params:{}}];CHAT=null;CREWDATA={};CREWBUSY={};crewSet('feed')",'.crewseg');
  await P.page.waitForSelector('.fcard',{timeout:8000});await P.page.waitForTimeout(800);
  await P.page.evaluate(()=>pulse());await P.page.waitForTimeout(500);
  await P.page.evaluate(()=>window.scrollTo(0,900));await P.page.waitForTimeout(400);
  const seen=await P.value(`(function(){const s=document.querySelector('.crewseg'), b=s.getBoundingClientRect();
    return{y:scrollY,docked:!!s.closest('#barSeg'),pinned:s.classList.contains('k-segbar'),top:b.top>=0&&b.top<60,
      tabs:[...s.querySelectorAll('[role=tab]')].map(x=>x.getAttribute('aria-selected'))}})()`);
  t('scrolled down the feed, the switch is still at the top, the kit pinned switch in the app bar',function(){
    ok(seen.y>=800,'the feed did not scroll ('+seen.y+')');
    is([seen.docked,seen.pinned,seen.top],[true,true,true]);is(seen.tabs,['true','false','false','false']);
  });
  const badge=await P.value("(function(){const b=document.querySelectorAll('.crewseg [role=tab]')[2];return{name:b.querySelector('.k-slb').textContent,badge:(b.querySelector('.badge')||{}).textContent||''}})()");
  t('the Friends tab still carries its badge after its name',function(){is(badge,{name:'Друзі',badge:'1'})});
  await P.page.click('.crewseg [role=tab][data-i="2"]');
  await P.page.waitForTimeout(800);
  const now=await P.value("({crew:crewTab(),tabs:[...document.querySelectorAll('.crewseg [role=tab]')].map(x=>x.getAttribute('aria-selected'))})");
  t('a tap on Friends switches the tab',function(){is(now,{crew:'friends',tabs:['false','false','true','false']})});
  if(!P.clean())t('no page errors',function(){throw new Error(P.errors.slice(0,3).join(' | '))});
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
