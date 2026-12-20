/* OVERHUMAN — a report can be made wherever a person or their content
   appears, and the person a decision is about reads why. Through the running
   app (test/probe.js) talking to the REAL Worker (test/worker-harness.js).

   Ivan, 15 Dec: «Мають бути репорти на людей. Якщо вони щось продають чи
   спамлять, чи пропагандою займаються, ображають інших і так далі».
   Expected, in the look everyone has now (the clean one), uk and en:
     - the same "⋯" → report sheet from: a feed card, a comment, a chat (the
       person, and one of their messages), a friend's row, a request to me,
       and a row of people found by nickname;
     - the reasons are the ten of domain/moderation.js, each with one plain
       line under it;
     - a message reported from a chat leaves the thread at once;
     - the owner's queue offers warn, suspend and ban besides remove/dismiss;
     - the suspended person, opening the crew, reads the decision, the rule,
       until when and the appeal address — and no reporter's name;
     - in English none of it is left in Ukrainian.
   If Playwright is missing it says so and exits 0. */
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const ALL=['spam','selling','abuse','hate','propaganda','sexual','violence','impersonation','minor','other'];
const CYR=/[А-Яа-яІіЇїЄєҐґ]/;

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
/* signed in, with the one-time «who sees your workouts» already answered (ui/screen-crew.js visFirstAsk) */
const SIGNIN=u=>`CL().token=${JSON.stringify(u.token)};CL().user={handle:${JSON.stringify(u.handle)},name:${JSON.stringify(u.handle)}};ST.settings.feedVis={v:'all',at:1};`;
const q=(W,sql,...a)=>W.DB.db.prepare(sql).all(...a);

async function run(lang){
  const W=await H.boot({env:{OWNER_EMAIL:'owner@example.no'}});
  const anna=W.user('anna','Anna'), bjorn=W.user('bjorn','Bjorn'), carl=W.user('carl','Carl'), owner=W.user('owner','Owner');
  W.user('zed','Zed');
  await W.call('POST','friends/request',{handle:'bjorn'},anna);
  await W.call('POST','friends/respond',{handle:'anna',accept:true},bjorn);
  await W.call('POST','friends/request',{handle:'anna'},carl);                 // a request to Anna
  await W.call('POST','workouts',{workouts:[{id:'wb',date:'2026-12-08',title:'Kjøp nå',sets:10}]},bjorn);
  await W.call('POST','comments',{workout_id:'wb',body:'billig proteinpulver'},bjorn);
  await W.call('POST','messages',{to:'anna',body:'kjøp proteinet mitt'},bjorn);

  const A=await boot({lang,seed:'none',state:SIGNIN(anna)});
  if(!A)return null;
  await wire(A.page,W);
  const o={};
  const reportOffered=async()=>{
    const s=await A.page.waitForSelector('#scrim .safreport',{timeout:5000}).then(()=>true).catch(()=>false);
    await A.page.evaluate('SAF=null;closeSheet()');await A.page.waitForTimeout(150);
    return s;
  };
  const clickMore=async(sel)=>{
    const n=await A.page.evaluate(s=>{const b=[...document.querySelectorAll(s)].find(x=>/safMore/.test(x.getAttribute('onclick')||''));if(b)b.click();return!!b},sel);
    return n&&await reportOffered();
  };

  /* the feed card */
  await A.screen("TAB='me';NAV=[{screen:'crew',params:{}}];CREWDATA={};CREWBUSY={};CREW='feed'",'.crewseg');
  await A.page.waitForSelector('.facts',{timeout:8000});
  o.clean=await A.value("!!document.querySelector('.cl-root.cl-clean')");   // one design (15 Dec): the Clean look is the only one
  o.feed=await clickMore('.fcard .fmenu, .facts button');   // the ⋯ sits beside the name since the Hevy-like card (15 Dec)
  /* a comment — on the post screen since the comments popup became a screen (15 Dec) */
  await A.page.evaluate("openComments('wb')");
  await A.page.waitForFunction(()=>typeof POST!=='undefined'&&POST&&Array.isArray(POST.comms)&&document.querySelector('#pdcomms .pd-com'),null,{timeout:8000});
  o.comment=await clickMore('#pdcomms .fact');
  /* friends: a friend's row and a request to me */
  await A.screen("TAB='me';NAV=[{screen:'crew',params:{}}];CREWDATA={};CREWBUSY={};CREW='friends'",'.crewseg');
  await A.page.waitForSelector('.cl-req',{timeout:8000});
  o.request=await clickMore('.cl-req button');
  o.friend=await clickMore('.cl-person:not(.cl-req) button');
  /* a row of people found by nickname */
  await A.page.evaluate("openSearch('crewAdd')");await A.page.waitForSelector('#sq',{timeout:5000});
  await A.page.fill('#sq','zed');await A.page.waitForSelector('#slive .cl-person',{timeout:8000});
  o.found=await clickMore('#slive .cl-person button');
  await A.page.evaluate('back()');await A.page.waitForTimeout(200);

  /* a chat: the person, and one of the messages they sent */
  await A.page.evaluate("openChat('bjorn')");
  await A.page.waitForFunction(()=>CHAT&&CHAT.data&&CHAT.data.messages,null,{timeout:8000});
  await A.page.evaluate(()=>[...document.querySelectorAll('.chathead button')].find(b=>/safMore/.test(b.getAttribute('onclick')||'')).click());
  await A.page.waitForSelector('#scrim .safreport',{timeout:4000});
  o.chatPerson=true;
  o.chatMsgRow=await A.page.evaluate(()=>!!document.querySelector('#scrim .safreportmsg'));
  await A.page.click('#scrim .safreportmsg');
  await A.page.waitForSelector('#scrim .safmsg',{timeout:4000});
  o.pick=await A.page.evaluate(()=>[...document.querySelectorAll('#scrim .safmsg')].map(e=>e.innerText));
  await A.page.click('#scrim .safmsg');
  await A.page.waitForSelector('#scrim .safwhy',{timeout:4000});
  o.reasons=await A.page.evaluate(()=>[...document.querySelectorAll('#scrim .safwhy')].map(e=>({k:e.dataset.why,label:e.querySelector('.k-label').innerText,sub:(e.querySelector('.k-sub')||{}).innerText||''})));
  o.reasonText=await A.page.evaluate(()=>document.querySelector('#scrim .sheetc').innerText);
  await A.page.click('#scrim .safwhy[data-why="selling"]');
  await A.page.waitForSelector('#scrim .safthanks',{timeout:6000});
  o.msgReport=q(W,"SELECT kind,reason FROM reports");
  o.threadAfter=await A.value("CHAT.data.messages.map(function(m){return m.body})");
  o.errA=A.errors.slice();
  await A.close();

  /* the owner: warn, suspend, ban besides remove and dismiss; suspends Bjorn */
  const B=await boot({lang,seed:'none',state:SIGNIN(owner)});
  await wire(B.page,W);
  await B.screen("TAB='me';NAV=[{screen:'crew',params:{}}];CREWDATA={};CREWBUSY={};CREW='friends'",'.crewseg');
  await B.page.waitForSelector('.safreports',{timeout:8000});
  await B.page.click('.safreports');
  await B.page.waitForSelector('#scrim .safrep',{timeout:8000});
  o.ownerActs=await B.page.evaluate(()=>[...document.querySelectorAll('#scrim .safrep .k-btn')].map(b=>(/'(\w+)'/.exec(b.getAttribute('onclick')||'')||[])[1]&&/'(remove|dismiss|warn|suspend|ban)'/.exec(b.getAttribute('onclick'))[1]));
  o.queue=await B.page.evaluate(()=>document.querySelector('#scrim .sheetc').innerText);
  await B.page.evaluate(()=>[...document.querySelectorAll('#scrim .safrep .k-btn')].find(b=>/'suspend'/.test(b.getAttribute('onclick')||'')).click());
  await B.page.waitForSelector('#scrim .btn.danger',{timeout:4000});
  o.suspendAsk=await B.page.evaluate(()=>document.querySelector('#scrim .sheetc').innerText);
  await B.page.click('#scrim .btn.danger');
  await B.page.waitForTimeout(900);
  o.decided=q(W,"SELECT action,reason FROM mod_actions");
  o.errB=B.errors.slice();
  await B.close();

  /* Bjorn opens the crew: the decision, with its reasons */
  const C=await boot({lang,seed:'none',state:SIGNIN(bjorn)});
  await wire(C.page,W);
  await C.screen("TAB='me';NAV=[{screen:'crew',params:{}}];CREWDATA={};CREWBUSY={};CREW='chats'",'.crewseg');
  o.noticeShown=await C.page.waitForSelector('#scrim .safnotice',{timeout:8000}).then(()=>true).catch(()=>false);
  o.notice=o.noticeShown?await C.page.evaluate(()=>document.querySelector('#scrim .sheetc').innerText):'';
  o.mail=await C.page.evaluate(()=>{const a=document.querySelector('#scrim .safmail');return a?a.getAttribute('href'):''});
  if(o.noticeShown){
    await C.page.evaluate(()=>[...document.querySelectorAll('#scrim .k-btn')].find(b=>/safNoticeRead/.test(b.getAttribute('onclick')||'')).click());
    await C.page.waitForTimeout(600);
  }
  o.unread=(await W.call('GET','mod/notice',undefined,bjorn)).data.notices.length;
  o.errC=C.errors.slice();
  await C.close();
  return o;
}

/* A reason picked while the list is still sliding in (Ivan's report sheet, 20 Dec CI):
   the sheet glides to its new height, the row slides about 540 px under a finger that
   is still down, the finger comes up over something else, and the tap did nothing —
   no report, no thanks. The glide is held on its first frame, the finger goes down on
   "selling", the glide ends, the finger comes up. A drag that starts the same way
   (more than 10 px) is a drag, never a tap. */
async function slideIn(lang){
  const W=await H.boot({env:{OWNER_EMAIL:'owner@example.no'}});
  const anna=W.user('anna','Anna'), bjorn=W.user('bjorn','Bjorn');
  await W.call('POST','friends/request',{handle:'bjorn'},anna);
  await W.call('POST','friends/respond',{handle:'anna',accept:true},bjorn);
  await W.call('POST','messages',{to:'anna',body:'kjøp proteinet mitt'},bjorn);
  const A=await boot({lang,seed:'none',state:SIGNIN(anna)});
  if(!A)return null;
  await wire(A.page,W);
  const o={};
  await A.page.evaluate("openChat('bjorn')");
  await A.page.waitForFunction(()=>CHAT&&CHAT.data&&CHAT.data.messages,null,{timeout:8000});
  /* the person's sheet, at rest; then its "Report" row, which glides into the reasons, held on its first frame */
  const open=async()=>{
    await A.page.evaluate(()=>[...document.querySelectorAll('.chathead button')].find(b=>/safMore/.test(b.getAttribute('onclick')||'')).click());
    await A.page.waitForSelector('#scrim .safreport',{timeout:4000});
    await A.page.waitForFunction(()=>{const s=document.querySelector('#scrim .sheet');return s&&s.getAnimations().every(a=>a.playState!=='running'&&a.playState!=='pending')},null,{timeout:4000});
    return A.page.evaluate(()=>{
      document.querySelector('#scrim .safreport').click();
      const an=document.querySelector('#scrim .sheet').getAnimations(); an.forEach(a=>a.pause());
      const r=document.querySelector('#scrim .safwhy[data-why="selling"]').getBoundingClientRect();
      return{glides:an.length,x:r.x+r.width/2,y:r.y+r.height/2,top:r.top};
    });
  };
  const settle=()=>A.page.evaluate(()=>{document.querySelector('#scrim .sheet').getAnimations().forEach(a=>a.finish());return document.querySelector('#scrim .safwhy[data-why="selling"]').getBoundingClientRect().top});
  const reports=()=>q(W,"SELECT kind,reason FROM reports");
  /* a drag: down on the row, 30 px down, up */
  let p=await open();
  await A.page.mouse.move(p.x,p.y);await A.page.mouse.down();
  let end=await settle();
  o.dragMoved=Math.abs(end-p.top);o.dragGlides=p.glides;
  await A.page.mouse.move(p.x,p.y+30,{steps:3});await A.page.mouse.up();
  await A.page.waitForTimeout(800);
  o.afterDrag=reports();
  o.dragThanks=await A.page.evaluate(()=>!!document.querySelector('#scrim .safthanks'));
  await A.page.evaluate('safDone()');await A.page.waitForTimeout(300);
  /* a tap: down on "selling" as it slides in, up once it is in place */
  p=await open();
  await A.page.mouse.move(p.x,p.y);await A.page.mouse.down();
  end=await settle();
  o.tapMoved=Math.abs(end-p.top);o.tapGlides=p.glides;
  await A.page.mouse.up();
  o.thanks=await A.page.waitForSelector('#scrim .safthanks',{timeout:6000}).then(()=>true).catch(()=>false);
  await A.page.waitForTimeout(300);
  o.afterTap=reports();
  o.err=A.errors.slice();
  await A.close();
  return o;
}

(async function(){
  {
    const o=await slideIn('en');
    if(o){
      t('picking a report reason as the list slides in always sends it once and shows the thanks',()=>{
        ok(o.tapGlides>=1&&o.tapMoved>100,'ASSUMPTION BROKEN: the reasons did not slide in ('+o.tapGlides+' animations, '+o.tapMoved+' px)');
        ok(o.thanks,'no thanks');is(o.afterTap,[{kind:'user',reason:'selling'}]);
      });
      t('a drag that starts on a reason as the list slides in is a drag, not a report',()=>{
        ok(o.dragGlides>=1&&o.dragMoved>100,'ASSUMPTION BROKEN: the reasons did not slide in');
        is(o.afterDrag,[]);is(o.dragThanks,false);
      });
      t('no page errors while the reasons slide in',()=>is(o.err,[]));
    }
  }
  for(const lang of ['uk','en']){
    const o=await run(lang);
    if(!o){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const L=lang+': ';
    t(L+'the clean look is the one on screen',()=>is(o.clean,true));
    t(L+'the feed card ⋯ offers a report',()=>ok(o.feed));
    t(L+'a comment ⋯ offers a report',()=>ok(o.comment));
    t(L+'a request to me ⋯ offers a report',()=>ok(o.request));
    t(L+'a friend\'s row ⋯ offers a report',()=>ok(o.friend));
    t(L+'a person found by nickname ⋯ offers a report',()=>ok(o.found));
    t(L+'a chat\'s ⋯ reports the person, or one of the messages they sent',()=>{ok(o.chatPerson);ok(o.chatMsgRow);is(o.pick.length,1);ok(/kjøp proteinet mitt/.test(o.pick[0]),o.pick[0])});
    t(L+'ten reasons in the rule\'s order, each with one plain line under it',()=>{
      is(o.reasons.map(r=>r.k),ALL);
      o.reasons.forEach(r=>ok(r.label&&r.sub&&r.sub!==r.label,'no line under '+r.k));
    });
    t(L+'the message is reported as a message, and leaves the thread at once',()=>{
      is(o.msgReport,[{kind:'message',reason:'selling'}]);is(o.threadAfter,[]);
    });
    t(L+'the owner can remove, warn, suspend, ban or dismiss; suspend asks first',()=>{
      is(o.ownerActs,['remove','warn','suspend','ban','dismiss']);ok(/@bjorn/.test(o.suspendAsk),o.suspendAsk);
      is(o.decided,[{action:'suspend',reason:'selling'}]);
    });
    t(L+'the suspended person reads the decision, the rule, and where to appeal — not who reported',()=>{
      ok(o.noticeShown,'no notice');
      ok(/hello@overhuman\.app/.test(o.notice),o.notice);is(o.mail,'mailto:hello@overhuman.app');
      ok(lang==='uk'?/Продаж, реклама чи шахрайство/.test(o.notice):/Selling, ads or scams/.test(o.notice),o.notice);
      ok(!/anna/i.test(o.notice),'names the reporter: '+o.notice);
      is(o.unread,0,'read once');
    });
    if(lang==='en')t('en: nothing in these sheets is left in Ukrainian',()=>{
      [o.reasonText,o.queue,o.suspendAsk,o.notice].concat(o.pick).forEach(x=>ok(!CYR.test(x),'Cyrillic in: '+x));
    });
    t(L+'no page errors on any phone',()=>is(o.errA.concat(o.errB,o.errC),[]));
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
