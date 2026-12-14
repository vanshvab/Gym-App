/* OVERHUMAN — the crew's Clean look (beta, ui/crew-look.js): the running app on
   iPhone SE / 13 / Pro Max, English and Ukrainian, talking to the REAL Worker over the
   real schema (test/worker-harness.js). Friends with long names and nicknames, a request
   to answer, one sent, and a conversation whose rows are written into the real tables.

   WHAT THIS CHECKS
     - the queue's bug: no name, nickname or bio under a button or out of
       its card, nothing past the screen's edge, the page never scrolls sideways;
     - the classic design draws screen-crew.js; the beta draws Clean, with no look switch;
     - nothing is guessed: with the server as it is (no read_at, no reply) no read line and
       no quote are drawn; given a read_at the line says Read;
     - a message swiped to the right becomes the reply, and sending it carries reply_to;
     - the other person's face is in the header and beside their run.
   If Playwright is missing it says so and exits 0. */
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

async function wire(page,W,calls){
  await page.route('**/api/**',async function(route){
    const q=route.request(), u=new URL(q.url());
    const init={method:q.method(),headers:q.headers()}, body=q.postData();
    if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    calls.push([init.method+' '+u.pathname,body]);
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}
/* Words under a button, words past the edge, a page that scrolls sideways. */
function overlaps(){
  const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0};
  const root=document.querySelector('#chatv')||document.querySelector('#view')||document.body, bad=[];
  if(document.documentElement.scrollWidth>innerWidth+1)bad.push('sideways scroll');
  const words=[...root.querySelectorAll('.cl-nm,.cl-h,.cl-bio,.cl-last')].filter(vis);
  const btns=[...root.querySelectorAll('button')].filter(vis);
  words.forEach(function(w){const a=w.getBoundingClientRect();
    if(a.right>innerWidth+0.5||a.left<-0.5)bad.push('past the edge: '+w.textContent.slice(0,20));
    const box=w.closest('.cl-card,.cl-person,.cl-thrd'), c=box&&box.getBoundingClientRect();
    if(c&&(a.right>c.right+0.5||a.left<c.left-0.5))bad.push('out of its card: '+w.textContent.slice(0,20));
    btns.forEach(function(b){if(b.contains(w))return;const c=b.getBoundingClientRect();
      if(Math.min(a.right,c.right)-Math.max(a.left,c.left)>1&&Math.min(a.bottom,c.bottom)-Math.max(a.top,c.top)>1)bad.push('under a button: '+w.textContent.slice(0,20))})});
  return{bad:bad,words:words.length};
}

(async function(){
  const W=await H.boot();
  const ivan=W.user('ivan','Ivan'), masha=W.user('masha','Masha Kovalenko-Sydorenko');
  const ole=W.user('oleksandra.bondarenko_lift','Oleksandra Bondarenko-Hrytsenko'), andriy=W.user('andriy.k','Andriy Kravchenko-Lysenko');
  W.user('olena_runs','Olena');
  /* An account that never set a name: the server gives it a generated nickname (Ivan's live chat, 13 Dec). */
  const anon=W.user('masha15069916e66a');
  for(const f of [masha,ole,anon]){
    await W.call('POST','friends/request',{handle:f.handle},ivan);
    await W.call('POST','friends/respond',{handle:'ivan',accept:true},f);
  }
  await W.call('POST','friends/request',{handle:'ivan'},andriy);
  await W.call('POST','friends/request',{handle:'olena_runs'},ivan);
  const now=Date.now();
  [['m1',masha,ivan,'How did the squats go?',now-40*60000],['m2',ivan,masha,'140 for 3, RIR 1',now-12*60000],['a1',anon,ivan,'Love you!',now-3*60000]]
    .forEach(r=>W.DB.db.prepare('INSERT INTO messages (id,from_id,to_id,body,created_at) VALUES (?,?,?,?,?)').run(r[0],r[1].id,r[2].id,r[3],r[4]));

  /* Seen by the server: Masha a minute ago, Oleksandra never. */
  W.DB.db.prepare('UPDATE users SET last_seen=? WHERE id=?').run(now-60000,masha.id);
  W.DB.db.prepare('UPDATE users SET last_seen=NULL WHERE id=?').run(ole.id);
  const SIGN=`CL().token=${JSON.stringify(ivan.token)};CL().user={handle:'ivan',name:'Ivan'};`;
  for(const lang of ['en','uk']){
    W.DB.db.prepare("DELETE FROM messages WHERE id NOT IN ('m1','m2')").run();
    W.DB.db.prepare("UPDATE messages SET read_at=NULL WHERE id='m2'").run();   // each language starts from the same thread
    const P=await boot({lang,seed:'none',state:SIGN});
    if(!P){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const calls=[]; await wire(P.page,W,calls);
    const open=async function(tab){
      await P.screen(`TAB='me';NAV=[{screen:'crew',params:{}}];CHAT=null;CREWDATA={};CREWBUSY={};CREW='${tab}'`,'.crewseg');
      await P.page.waitForFunction(()=>CREWDATA[CREW]!==undefined&&CREWDATA[CREW]!==null,null,{timeout:20000});
      await P.page.waitForTimeout(150);
    };

    /* the hand-over: the classic design draws screen-crew.js; the beta draws Clean, the only look (Ivan, 13 Dec 21:31) */
    await open('friends');
    const hand=await P.value(`(function(){
      ST.settings.newDesign=false; const classic=viewCrew(), cl=crewLook();
      ST.settings.newDesign=true; const beta=viewCrew(), bl=crewLook();
      return{cl:cl,bl:bl,classicIsOld:classic.indexOf('cl-root')<0&&classic.indexOf('crewrow')>=0,
        betaIsClean:beta.indexOf('cl-root cl-clean')>=0&&beta.indexOf('crewrow')<0,
        noSwitch:beta.split('role="tablist"').length-1}})()`);
    t(lang+': the classic design draws screen-crew.js as it was',()=>{is(hand.cl,'today');ok(hand.classicIsOld)});
    t(lang+': the beta draws Clean, and no look switch is left above the list',()=>{is(hand.bl,'clean');ok(hand.betaIsClean);is(hand.noSwitch,0,'switches on the page')});

    for(const [dn,w,h] of [['SE',375,667],['13',390,844],['Pro Max',430,932]]){
      await P.page.setViewportSize({width:w,height:h});
      {
        const look='clean';
        for(const tab of ['friends','chats']){
          await open(tab);
          const r=await P.page.evaluate(overlaps);
          t(`${lang} ${dn} ${look} ${tab}: every name stays clear of the buttons and inside the screen`,()=>{
            ok(r.words>=(tab==='friends'?4:2),'only '+r.words+' names drawn — the list did not draw');
            is(r.bad,[]);
          });
        }
      }
    }

    /* Chats: the search field, the strip of faces, names a person reads */
    await P.page.setViewportSize({width:390,height:844});
    await open('chats');
    await P.page.waitForFunction(()=>CREWDATA.friends!==undefined,null,{timeout:20000});
    await P.page.evaluate(()=>render());await P.page.waitForTimeout(200);
    const ch=await P.value(`({names:[...document.querySelectorAll('.cl-thrd .cl-nm')].map(e=>e.textContent),
      raw:document.querySelector('#view').textContent.indexOf('masha15069916e66a')>=0,
      first:(document.querySelector('.cl-strip .cl-chip')||{}).className||'',
      chips:document.querySelectorAll('.cl-strip .cl-chip').length,
      dotMasha:!!(([...document.querySelectorAll('.cl-thrd')].find(r=>/Kovalenko/.test(r.textContent))||document.body).querySelector('.cl-dot')),
      dotOle:!!(([...document.querySelectorAll('.cl-chip')].find(r=>/Oleksandra/.test(r.getAttribute('aria-label')||''))||document.body).querySelector('.cl-dot'))})`);
    t(lang+': a chat with an account that set no name shows "Masha", never the generated id',()=>{ok(ch.names.indexOf('Masha')>=0,'names: '+ch.names);ok(!ch.raw,'the raw id is on the screen')});
    t(lang+': the strip starts with Add and then holds each friend',()=>{ok(/cl-add/.test(ch.first),'first chip: '+ch.first);is(ch.chips,4)});
    t(lang+': the online dot is on the friend the server saw a minute ago, not on one it never saw',()=>{ok(ch.dotMasha,'no dot on Masha');ok(!ch.dotOle,'a dot on Oleksandra')});
    await P.page.click('.cl-search');await P.page.waitForTimeout(200);
    await P.page.fill('#sq','olek');await P.page.waitForTimeout(500);
    const sr=await P.value(`({top:NAV.length?NAV[NAV.length-1].screen:'',sheet:!!document.querySelector('#scrim.on,#scrim .sheetc'),
      hits:[...document.querySelectorAll('#slocal .cl-nm')].map(e=>e.textContent)})`);
    t(lang+': search is a full screen of its own and finds a friend by part of the name',()=>{is(sr.top,'search');ok(!sr.sheet,'a sheet is open');is(sr.hits,['Oleksandra Bondarenko-Hrytsenko'])});
    await P.page.evaluate(()=>closeSearch());await P.page.waitForTimeout(200);

    /* a conversation, on the server as it is */
    await P.page.setViewportSize({width:390,height:844});
    await P.page.evaluate(()=>openChat('masha'));
    await P.page.waitForFunction(()=>CHAT&&CHAT.data&&document.querySelector('#chatv .clb'),null,{timeout:20000});
    await P.page.waitForTimeout(400);
    const chat=await P.value(`({runs:document.querySelectorAll('#thread .cl-run').length,
      youAva:!!document.querySelector('#thread .cl-run.you .cl-runava .fava'),
      headAva:!!document.querySelector('#chatv .cl-headava'),
      head:(document.querySelector('#chatv .chatwho b')||{}).textContent,
      status:[...document.querySelectorAll('#thread .cl-meta')].filter(e=>/·/.test(e.textContent)).length,
      quote:document.querySelectorAll('#thread .cl-quote').length,
      lastMeta:([...document.querySelectorAll('#thread .cl-meta')].filter(e=>/·/.test(e.textContent))[0]||{}).textContent||''})`);
    t(lang+': the conversation shows her face and name in the header and beside her run',()=>{
      is(chat.runs,2,'runs');ok(chat.youAva,'no face beside her run');ok(chat.headAva,'no face in the header');is(chat.head,'Masha Kovalenko-Sydorenko');
    });
    t(lang+': not opened yet, the last own message says delivered (the server\'s read_at is null), and no quote is made up',()=>{
      is(chat.status,1);ok(new RegExp(lang==='en'?'· Delivered':'· Доставлено').test(chat.lastMeta),chat.lastMeta);is(chat.quote,0)});
    /* Masha opens it: the server stamps read_at, and the thread says so the next time it is drawn. */
    W.DB.db.prepare('UPDATE messages SET read_at=created_at+60000 WHERE from_id=? AND read_at IS NULL').run(ivan.id);
    await P.page.evaluate(()=>openChat('masha'));
    await P.page.waitForFunction(()=>CHAT&&CHAT.data&&CHAT.data.messages.some(x=>x.mine&&x.read_at)&&document.querySelector('#chatv .clb'),null,{timeout:20000});
    const read=await P.value(`(function(){const ms=[...document.querySelectorAll('#thread .cl-meta')];return{meta:(ms[ms.length-1]||{}).textContent||''}})()`);
    t(lang+': given read_at, the last own message says it was read',()=>{
      ok(new RegExp(lang==='en'?'· Read ':'· Прочитано ').test(read.meta),'meta: '+read.meta);
    });

    /* swipe her message to the right: it becomes the reply, and the send carries it */
    /* The live thread (chatTick, every 3 s) may redraw it: the bubble is found again right before the swipe. */
    let box=null;
    for(let k=0;k<5&&!box;k++){
      const loc=P.page.locator('#thread .clb.you').first();
      await loc.waitFor({state:'visible',timeout:20000});await loc.scrollIntoViewIfNeeded();
      box=await loc.boundingBox();
    }
    if(!box)throw new Error('ASSUMPTION BROKEN: her message is not on screen to swipe');
    await P.page.mouse.move(box.x+20,box.y+box.height/2);await P.page.mouse.down();
    for(let i=1;i<=8;i++)await P.page.mouse.move(box.x+20+i*10,box.y+box.height/2);
    await P.page.mouse.up();await P.page.waitForTimeout(100);
    const bar=await P.value(`({r:CHAT.reply&&CHAT.reply.id,bar:!!document.querySelector('#clreply .cl-replybar')})`);
    t(lang+': a message swiped right is the one being answered',()=>{is(bar.r,'m1');ok(bar.bar,'no reply bar above the field')});
    await P.page.fill('#msg_in','Nice');
    calls.length=0;
    await P.page.evaluate(()=>clSend());
    await P.page.waitForFunction(()=>!(CHAT.pending||[]).length,null,{timeout:20000});
    const post=calls.find(c=>c[0]==='POST /api/messages');
    t(lang+': the reply is sent with reply_to, and the bar is gone',()=>{
      ok(post,'nothing was posted');is(JSON.parse(post[1]).reply_to,'m1');
    });
    const after=await P.value(`({bar:!!document.querySelector('#clreply .cl-replybar'),q:document.querySelectorAll('#thread .cl-quote').length,
      marks:/[\\u0001\\u0002]/.test(document.getElementById('thread').textContent)})`);
    t(lang+': the thread redrawn after a send shows the words without the hidden marks round them',()=>ok(!after.marks,'boxes around every message'));
    t(lang+': after the send, the quote is on the message (the server keeps reply_to)',()=>{ok(!after.bar);is(after.q,1)});
    t(lang+': no page errors',()=>ok(P.clean(),P.errors.join(' ; ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('CRASH '+String(e&&e.message||e).split('\n')[0]);process.exit(1)});
