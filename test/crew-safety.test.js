/* OVERHUMAN — reporting and blocking through the running app, talking to the
   REAL Worker over the real schema (test/worker-harness.js), every /api call
   of the page handed to worker/index.js.

   Anna and Bjorn are friends; Bjorn wrote something nasty under her workout.
   Expected (agreed in claude/handoff/stores.md, App Store 1.2):
     - Anna reports the comment from the post's comments: a reason, then a
       thank-you in the same sheet; the server holds one report with a copy;
     - from the thank-you she blocks him: the friendship is gone, his comment
       is gone from her post, the friends tab offers Blocked (1);
     - after a reload Blocked still says 1; unblocking clears it on the server;
     - the owner, on another phone, sees Reports (1), opens the queue and
       removes the comment; the server no longer has it;
     - a chat's More reports the person;
     - in English nothing in these sheets is left in Ukrainian.
   If Playwright is missing it says so and exits 0. */
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

async function wire(page,W){
  await page.route('**/api/**',async function(route){
    const q=route.request(), u=new URL(q.url());
    const init={method:q.method(),headers:q.headers()};
    const body=q.postData(); if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}
/* signed in, with the one-time «who sees your workouts» already answered (screen-crew.js visFirstAsk) */
const SIGNIN=u=>`CL().token=${JSON.stringify(u.token)};CL().user={handle:${JSON.stringify(u.handle)},name:${JSON.stringify(u.handle)}};ST.settings.feedVis={v:'all',at:1};`;
const q=(W,sql,...a)=>W.DB.db.prepare(sql).all(...a);
const CYR=/[А-Яа-яІіЇїЄєҐґ]/;

async function run(lang){
  const W=await H.boot({env:{OWNER_EMAIL:'owner@example.no'}});
  const anna=W.user('anna','Anna'), bjorn=W.user('bjorn','Bjorn'), owner=W.user('owner','Owner');
  await W.call('POST','friends/request',{handle:'bjorn'},anna);
  await W.call('POST','friends/respond',{handle:'anna',accept:true},bjorn);
  await W.call('POST','workouts',{workouts:[{id:'w1',date:'2026-12-08',title:'Push',sets:10}]},anna);
  const cid=(await W.call('POST','comments',{workout_id:'w1',body:'stygg kommentar'},bjorn)).data.id;
  await W.call('POST','messages',{to:'anna',body:'hei du'},bjorn);

  const A=await boot({lang,seed:'none',state:SIGNIN(anna)});
  if(!A)return null;
  await wire(A.page,W);
  const o={};
  const sheetText=()=>A.page.evaluate(()=>{const s=document.querySelector('#scrim .sheetc');return s?s.innerText:''});

  /* the post's comments (the post screen, 15 Dec) → More on Bjorn's comment → a reason */
  await A.screen("TAB='crew';crewSet('feed');CREWDATA={};NAV=[]",'.crewseg');
  await A.page.waitForSelector('.facts',{timeout:8000});
  await A.page.evaluate("openComments('w1')");
  await A.page.waitForFunction(()=>POST&&Array.isArray(POST.comms)&&document.querySelector('#pdcomms'),null,{timeout:8000});
  o.moreOnHis=await A.page.evaluate(()=>[...document.querySelectorAll('#pdcomms .fact')].some(b=>/safMore/.test(b.getAttribute('onclick')||'')));
  await A.page.evaluate(()=>[...document.querySelectorAll('#pdcomms .fact')].find(b=>/safMore/.test(b.getAttribute('onclick')||'')).click());
  await A.page.waitForSelector('#scrim .safreport',{timeout:4000});
  o.actions=await sheetText();
  await A.page.click('#scrim .safreport');
  await A.page.waitForSelector('#scrim .safwhy',{timeout:4000});
  o.reasons=await A.page.evaluate(()=>document.querySelectorAll('#scrim .safwhy').length);
  o.reasonText=await sheetText();
  await A.page.click('#scrim .safwhy[data-why="abuse"]');
  await A.page.waitForSelector('#scrim .safthanks',{timeout:6000});
  o.thanks=await sheetText();
  o.report=q(W,'SELECT kind,target_id,reason,content FROM reports');

  /* block him from the thank-you */
  await A.page.evaluate(()=>[...document.querySelectorAll('#scrim .safthanks .k-btn')].find(b=>/safBlockAsk/.test(b.getAttribute('onclick')||'')).click());
  await A.page.waitForSelector('#scrim .btn.danger',{timeout:4000});
  o.confirm=await sheetText();
  await A.page.click('#scrim .btn.danger');
  await A.page.waitForFunction(()=>!document.querySelector('#scrim .sheetc'),null,{timeout:6000}).catch(()=>{});
  await A.page.waitForTimeout(500);
  o.blockRow=q(W,'SELECT COUNT(*) n FROM blocks WHERE user_id=?',anna.id)[0].n;
  o.friendRows=q(W,'SELECT COUNT(*) n FROM friends WHERE user_id IN (?,?)',anna.id,bjorn.id)[0].n;
  await A.page.evaluate("NAV=[];openComments('w1')");
  await A.page.waitForFunction(()=>POST&&Array.isArray(POST.comms)&&document.querySelector('#pdcomms'),null,{timeout:8000});
  o.hisCommentShown=await A.value("POST.comms.some(function(c){return c.handle==='bjorn'})");
  await A.page.evaluate('NAV=[];render()');

  /* the friends tab: Blocked (1), and still after a reload */
  await A.screen("TAB='crew';crewSet('friends');CREWDATA={};NAV=[]",'.crewseg');
  await A.page.waitForSelector('.safblocked',{timeout:8000});
  o.blockedRow=await A.page.evaluate(()=>document.querySelector('.safblocked').innerText);
  o.reportsRowForAnna=await A.page.evaluate(()=>!!document.querySelector('.safreports'));
  await A.page.reload({waitUntil:'load'});await A.page.waitForTimeout(600);
  await A.screen("TAB='crew';crewSet('friends');CREWDATA={};NAV=[]",'.crewseg');
  await A.page.waitForSelector('.safblocked',{timeout:8000});
  o.blockedAfterReload=await A.page.evaluate(()=>document.querySelector('.safblocked .k-value').innerText.trim());
  await A.page.click('.safblocked');
  await A.page.waitForFunction(()=>[...document.querySelectorAll('#scrim .safsheet .k-btn')].some(b=>/safUnblock/.test(b.getAttribute('onclick')||'')),null,{timeout:8000});
  o.blockedSheet=await sheetText();
  await A.page.evaluate(()=>[...document.querySelectorAll('#scrim .safsheet .k-btn')].find(b=>/safUnblock/.test(b.getAttribute('onclick')||'')).click());
  await A.page.waitForTimeout(800);
  o.unblocked=q(W,'SELECT COUNT(*) n FROM blocks')[0].n;

  /* a chat's More reports the person (friends again first) */
  await W.call('POST','friends/request',{handle:'bjorn'},anna);
  await W.call('POST','friends/respond',{handle:'anna',accept:true},bjorn);
  await A.page.evaluate("openChat('bjorn')");
  await A.page.waitForFunction(()=>CHAT&&CHAT.data,null,{timeout:8000});
  await A.page.evaluate(()=>[...document.querySelectorAll('.chathead button')].find(b=>/safMore/.test(b.getAttribute('onclick')||'')).click());
  await A.page.waitForSelector('#scrim .safreport',{timeout:4000});
  await A.page.click('#scrim .safreport');
  await A.page.waitForSelector('#scrim .safwhy',{timeout:4000});
  await A.page.click('#scrim .safwhy[data-why="spam"]');
  await A.page.waitForSelector('#scrim .safthanks',{timeout:6000});
  o.userReport=q(W,"SELECT target_id,content FROM reports WHERE kind='user'");
  o.errA=A.errors.slice();
  await A.close();

  /* the owner's phone */
  const B=await boot({lang,seed:'none',state:SIGNIN(owner)});
  await wire(B.page,W);
  await B.screen("TAB='crew';crewSet('friends');CREWDATA={};NAV=[]",'.crewseg');
  await B.page.waitForSelector('.safreports',{timeout:8000});
  o.ownerCount=await B.page.evaluate(()=>document.querySelector('.safreports .k-value').innerText.trim());
  await B.page.click('.safreports');
  await B.page.waitForSelector('#scrim .safrep',{timeout:8000});
  o.queue=await B.page.evaluate(()=>[...document.querySelectorAll('#scrim .safrep')].map(e=>e.innerText));
  await B.page.evaluate(()=>[...document.querySelectorAll('#scrim .safrep .k-btn')].find(b=>/'remove'/.test(b.getAttribute('onclick')||'')).click());
  await B.page.waitForTimeout(900);
  o.commentLeft=q(W,'SELECT COUNT(*) n FROM comments WHERE id=?',cid)[0].n;
  o.queueAfter=await B.page.evaluate(()=>document.querySelectorAll('#scrim .safrep').length);
  o.errB=B.errors.slice();
  await B.close();
  return o;
}

(async function(){
  for(const lang of ['uk','en']){
    const o=await run(lang);
    if(!o){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const L=lang+': ';
    t(L+'his comment has a More button that opens the actions for it',function(){ok(o.moreOnHis);ok(/@bjorn/.test(o.actions),o.actions)});
    t(L+'ten reasons to choose from, no typing',function(){is(o.reasons,10)});
    t(L+'one report on the server, with a copy of the words',function(){is(o.report,[{kind:'comment',target_id:o.report[0]&&o.report[0].target_id,reason:'abuse',content:'stygg kommentar'}])});
    t(L+'the thank-you says 24 hours and offers to block',function(){ok(/24/.test(o.thanks),o.thanks);ok(/@bjorn/.test(o.thanks))});
    t(L+'blocking asks first, then ends the friendship and hides his comment',function(){
      ok(/@bjorn/.test(o.confirm),o.confirm);is(o.blockRow,1);is(o.friendRows,0);is(o.hisCommentShown,false);
    });
    t(L+'the friends tab says Blocked 1, and still after a reload; no Reports row for a non-owner',function(){
      ok(/1/.test(o.blockedRow),o.blockedRow);is(o.blockedAfterReload,'1');is(o.reportsRowForAnna,false);
    });
    t(L+'unblocking from the Blocked sheet clears it on the server',function(){ok(/bjorn/.test(o.blockedSheet));is(o.unblocked,0)});
    t(L+'a chat\'s More reports the person, with the messages he sent her',function(){
      is(o.userReport.length,1);is(o.userReport[0].target_id,'bjorn');ok(/hei du/.test(o.userReport[0].content));
    });
    t(L+'the owner sees Reports 2, the copy of the comment, and removing it deletes it',function(){
      is(o.ownerCount,'2');ok(o.queue.some(x=>/stygg kommentar/.test(x)),o.queue.join(' | '));
      is(o.commentLeft,0);is(o.queueAfter,1);
    });
    if(lang==='en')t('en: nothing in these sheets is left in Ukrainian',function(){
      [o.actions,o.reasonText,o.thanks,o.confirm,o.blockedSheet].concat(o.queue).forEach(function(x){ok(!CYR.test(x),'Cyrillic in: '+x)});
    });
    t(L+'no page errors on either phone',function(){is(o.errA.concat(o.errB),[])});
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
