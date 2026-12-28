/* OVERHUMAN — the post screen (Ivan, 15 Dec: «Екран 1, як у Hevy. Моя порада -
   ок»), through the running app (test/probe.js, real reloads) and the REAL
   Worker over the real schema (test/worker-harness.js). Ivan posts sessions of
   the lifter fixture through the app's own toPayload; Masha, his friend, reads.

   WHAT THIS CHECKS
     - the card's body is one button; tapping it opens the post, and Back returns
       to the feed at the scroll it had;
     - the post: the title, who, when, the programme on its OWN line (the
       Ukrainian «тиждень 1» was cut off on one line), Time / Volume / Sets, every
       movement as a card with every set done — the weight and reps as logged,
       W for a warm-up, the logger's numbering — and a record marked where the
       logger's rule says so, once: five sets of 90 kg × 10 are one record;
     - the comment icon opens the post at its comments;
     - what is typed in the comment field survives the page being hidden and a
       real reload; sending it reaches the server and empties the field for good. */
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
const SIGNIN=u=>`CL().token=${JSON.stringify(u.token)};CL().user={handle:${JSON.stringify(u.handle)},name:${JSON.stringify(u.handle)}};ST.settings.feedVis={v:'all',at:1};`;
const FEED="TAB='me';NAV=[{screen:'crew',params:{}}];CHAT=null;CREWDATA={};CREWBUSY={};crewSet('feed')";

(async function(){
  const W=await H.boot();
  const ivan=W.user('ivan','Ivan'), masha=W.user('masha','Masha');
  await W.call('POST','friends/request',{handle:'masha'},ivan);
  await W.call('POST','friends/respond',{handle:'ivan',accept:true},masha);

  /* Ivan's phone: his six most recent sessions, as the app sends them; and, for
     the check, his longest one as the fixture holds it. */
  const A=await boot({lang:'uk',seed:'lifter',state:SIGNIN(ivan)});
  if(!A){console.log('FAIL playwright is not installed here');process.exit(1)}
  const sent=await A.value(`(function(){
    const ss=ST.sessions.slice().sort((a,b)=>b.date<a.date?-1:1).slice(0,6);
    const big=ss.slice().sort((a,b)=>b.entries.length-a.entries.length)[0];
    const e=big.entries.find(x=>(x.sets||[]).some(s=>s.warm||s.fail||s.rir===0)&&(x.sets||[]).some(s=>!s.warm&&+s.w>0))||big.entries[0];
    return{pay:ss.map(s=>{const p=toPayload(s);p.date=today();return p}),big:big.id,title:big.dayName,meso:(ST.mesos.find(m=>m.id===big.mesoId)||{}).name||'',week:big.week||0,
      n:big.entries.length,ei:big.entries.indexOf(e),
      sets:(e.sets||[]).filter(x=>x&&x.done!==false&&(+x.reps||+x.w)).map((x,i,all)=>({w:+x.w||0,r:+x.reps||0,warm:!!x.warm,fail:!!(x.fail||x.rir===0||x.rir==='0'),drop:!!x.drop,pr:!x.warm&&!all.slice(0,i).some(y=>!y.warm&&+y.w>=+x.w&&+y.reps>=+x.reps)&&isPR(e.exId,x,big.id,big.date)}))}})()`);
  await A.close();
  await W.call('POST','workouts',{workouts:sent.pay},ivan);
  ok(sent.sets.some(x=>x.warm||x.fail),'the fixture has no warm-up or failure set to check the marks against');

  const B=await boot({wire:pg=>wire(pg,W),lang:'uk',seed:'none',state:SIGNIN(masha)});
  await B.screen(FEED,'.crewseg');
  await B.page.waitForSelector('.fcard[data-w="'+sent.big+'"] .fopen',{timeout:8000});
  await B.page.waitForTimeout(400);
  /* scrolled down to the post, the way a thumb gets there */
  const y0=await B.page.evaluate(function(id){const c=document.querySelector('.fcard[data-w="'+id+'"]');c.scrollIntoView({block:'center'});return Math.round(window.scrollY)},sent.big);
  const tag=await B.value("document.querySelector('.fcard .fopen').tagName");
  await B.page.click('.fcard[data-w="'+sent.big+'"] .fopen');
  await B.page.waitForSelector('.pd .pd-ex',{timeout:8000});await B.page.waitForTimeout(300);
  /* short at first (Ivan, 27 Dec: «показувати коротшими, не повністю»): three movements, no sets; then all of them, and the one checked open */
  const brief=await B.value("({cards:document.querySelectorAll('.pd .pd-ex').length,rows:document.querySelectorAll('.pd .hsr').length,more:(document.querySelector('.pd-more')||{}).textContent||''})");
  if(brief.more){await B.page.click('.pd-more');await B.page.waitForTimeout(200)}
  await B.page.locator('.pd .pd-ex').nth(sent.ei).locator('.pd-exh').click();await B.page.waitForTimeout(500);
  const post=await B.value(`(function(){
    const who=document.querySelector('.pd-who'), lines=[...who.querySelectorAll('.fwhen')].map(x=>x.textContent);
    const box=e=>e.getBoundingClientRect();
    return{title:document.querySelector('.pd .k-title').textContent,name:who.querySelector('.fname').textContent,lines:lines,
      oneLine:[...who.querySelectorAll('.fwhen')].map(x=>Math.round(box(x).height)),
      cols:[...document.querySelectorAll('.pd .fcol')].map(c=>c.children[0].textContent),
      cards:document.querySelectorAll('.pd .pd-ex').length,
      rows:[...document.querySelectorAll('.pd .pd-ex')[${sent.ei}].querySelectorAll('.hsr')].map(r=>({m:r.querySelector('.hsm').textContent,v:r.querySelector('.grow').textContent,pr:!!r.querySelector('.pd-pr')})),
      wide:document.documentElement.scrollWidth>innerWidth+1}})()`);
  const kg=w=>w.toLocaleString('uk-UA')+' кг × ';
  /* the logger's marks (setMark): W a warm-up, F to failure, D a drop, else the count of sets that are not warm-ups */
  let n=0;
  const want=sent.sets.map(x=>{if(!x.warm)n++;return{m:x.warm?'W':x.fail?'F':x.drop?'D':String(n),v:(x.w?kg(x.w):'')+x.r,pr:x.pr}});
  t('the card\'s body is one button, and it opens the post',function(){is(tag,'BUTTON');ok(post.cards>0,'no post')});
  t('the post: title, who, when, and the programme on its own line',function(){
    is(post.title,sent.title);is(post.name,'Ivan');
    is(post.lines.length,sent.meso?2:1,'the when and the programme');
    if(sent.meso)ok(post.lines[1].indexOf(sent.meso)===0&&(!sent.week||post.lines[1].endsWith('тиждень '+sent.week)),'the programme line: '+post.lines[1]);
    ok(!post.wide,'the page scrolls sideways');
  });
  t('the workout opens short: three movements, no sets, and how many more',function(){
    ok(sent.n>3,'the fixture\'s workout is too short to be cut');is([brief.cards,brief.rows],[3,0]);ok(brief.more.indexOf(String(sent.n-3))>=0,brief.more);
  });
  t('Time / Volume / Sets, each name over its figure, and every movement a card',function(){
    is(post.cols.slice(0,3),['Час','Обʼєм','Сети']);is(post.cards,sent.n);
  });
  t('every set as logged: the logger\'s marks and numbering, the weight and reps, a record where the rule says',function(){
    is(post.rows,want);
  });

  await B.page.click('.pd .k-head .k-back, .pd .k-head [aria-label]:first-child');
  await B.page.waitForSelector('.fcard',{timeout:6000});await B.page.waitForTimeout(500);
  const y1=await B.value('Math.round(window.scrollY)');
  t('Back returns to the feed at the scroll it had',function(){ok(Math.abs(y1-y0)<=4,'was '+y0+', now '+y1)});

  /* the comment icon opens the post at its comments */
  await B.page.click('.fcard[data-w="'+sent.big+'"] .ffoot .fact[aria-label="'+(await B.value("t('crew.comments')"))+'"]');
  await B.page.waitForSelector('#pd_comm',{timeout:8000});await B.page.waitForTimeout(500);
  const atComms=await B.value("(function(){const g=document.querySelector('#pdcomms').getBoundingClientRect();return{top:Math.round(g.top),y:Math.round(scrollY),h:innerHeight,doc:document.documentElement.scrollHeight}})()");
  t('the comment icon opens the post at its comments',function(){/* in view above the field: at the top, or as high as the end of the page lets it go */
    ok(atComms.top>=0&&atComms.top<atComms.h-120&&(atComms.top<atComms.h/2||atComms.y+atComms.h>=atComms.doc-2),'the comments are not in view: '+JSON.stringify(atComms))});

  /* typing survives the page being hidden and a real reload */
  await B.page.fill('#pd_comm','Сильно, +10 на підтягуваннях');
  await B.page.evaluate(()=>{Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true});document.dispatchEvent(new Event('visibilitychange'))});
  await B.page.waitForTimeout(400);
  await B.page.reload({waitUntil:'load'});await B.page.waitForTimeout(800);
  await B.page.evaluate("if(SHEET)closeSheet()");
  await B.page.evaluate(id=>{postOpen(id)},sent.big);
  await B.page.waitForSelector('#pd_comm',{timeout:8000});await B.page.waitForTimeout(300);
  const kept=await B.value("document.querySelector('#pd_comm').value");
  t('what was typed in the comment field is still there after a reload',function(){is(kept,'Сильно, +10 на підтягуваннях')});
  await B.page.click('.pd-in .k-btn');
  await B.page.waitForFunction(()=>document.querySelector('#pdcomms .pd-com'),null,{timeout:8000});await B.page.waitForTimeout(400);
  const srv=W.DB.db.prepare('SELECT body FROM comments WHERE workout_id=?').all(sent.big).map(r=>r.body);
  const after=await B.value("({v:document.querySelector('#pd_comm').value,shown:document.querySelector('#pdcomms').textContent.indexOf('Сильно')>=0})");
  await B.page.reload({waitUntil:'load'});await B.page.waitForTimeout(800);
  await B.page.evaluate("if(SHEET)closeSheet()");
  await B.page.evaluate(id=>{postOpen(id)},sent.big);
  await B.page.waitForSelector('#pd_comm',{timeout:8000});await B.page.waitForTimeout(300);
  const gone=await B.value("document.querySelector('#pd_comm').value");
  t('sent: the server has it, it is shown, and the field stays empty after a reload',function(){
    is(srv,['Сильно, +10 на підтягуваннях']);is(after,{v:'',shown:true});is(gone,'');
  });
  t('no page errors',function(){is(B.errors,[])});
  await B.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
