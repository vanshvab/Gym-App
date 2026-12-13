/* OVERHUMAN — the crew's new look (concept 🎨F, ui/crew-look.js): the running app on
   iPhone SE / 13 / Pro Max, English and Ukrainian, talking to the REAL Worker over the
   real schema (test/worker-harness.js). Friends with long names and nicknames, a request
   to answer, one sent, and a conversation whose rows are written into the real tables.

   WHAT THIS CHECKS
     - the queue's bug, in every look: no name, nickname or bio under a button or out of
       its card, nothing past the screen's edge, the page never scrolls sideways;
     - the classic design and the look 'today' draw what screen-crew.js draws (the hand-over);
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
  for(const f of [masha,ole]){
    await W.call('POST','friends/request',{handle:f.handle},ivan);
    await W.call('POST','friends/respond',{handle:'ivan',accept:true},f);
  }
  await W.call('POST','friends/request',{handle:'ivan'},andriy);
  await W.call('POST','friends/request',{handle:'olena_runs'},ivan);
  const now=Date.now();
  [['m1',masha,ivan,'How did the squats go?',now-40*60000],['m2',ivan,masha,'140 for 3, RIR 1',now-12*60000]]
    .forEach(r=>W.DB.db.prepare('INSERT INTO messages (id,from_id,to_id,body,created_at) VALUES (?,?,?,?,?)').run(r[0],r[1].id,r[2].id,r[3],r[4]));

  const SIGN=`CL().token=${JSON.stringify(ivan.token)};CL().user={handle:'ivan',name:'Ivan'};`;
  for(const lang of ['en','uk']){
    W.DB.db.prepare("DELETE FROM messages WHERE id NOT IN ('m1','m2')").run();   // each language starts from the same thread
    const P=await boot({lang,seed:'none',state:SIGN});
    if(!P){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const calls=[]; await wire(P.page,W,calls);
    const open=async function(tab){
      await P.screen(`TAB='me';NAV=[{screen:'crew',params:{}}];CHAT=null;CREWDATA={};CREWBUSY={};CREW='${tab}'`,'.crewseg');
      await P.page.waitForFunction(()=>CREWDATA[CREW]!==undefined&&CREWDATA[CREW]!==null,null,{timeout:8000});
      await P.page.waitForTimeout(150);
    };

    /* the hand-over: classic, and 'today' in the beta, draw what screen-crew.js draws */
    await open('friends');
    const def=await P.value(`(function(){const was=ST.settings.newDesign;ST.settings.newDesign=true;
      const v=ST.settings.view;if(v)delete v['crew.look'];
      const r={look:crewLook(),warm:viewCrew().indexOf('cl-root cl-b')>=0};ST.settings.newDesign=was;return r})()`);
    t(lang+': in the beta, with nothing chosen, the look is Warm (Ivan\'s pick, 13 Dec)',()=>{is(def.look,'b');ok(def.warm,'the friends list is not drawn Warm')});
    const hand=await P.value(`(function(){
      viewSet('crew.look','a'); const classic=viewCrew();
      ST.settings.newDesign=true; const a=viewCrew();
      viewSet('crew.look','today'); const today=viewCrew();
      return{classicIsOld:classic.indexOf('cl-root')<0&&classic.indexOf('k-seg')<0&&classic.indexOf('crewrow')>=0,
        aIsNew:a.indexOf('cl-root cl-a')>=0,
        todayHasPicker:today.indexOf('k-seg')>=0&&today.indexOf('role="tablist"')>=0,
        todayIsOld:today.indexOf('cl-root')<0&&today.indexOf('crewrow')>=0}})()`);
    t(lang+': the classic design draws screen-crew.js as it was, whatever look is stored',()=>ok(hand.classicIsOld));
    t(lang+': in the beta the look "today" is screen-crew.js with the switch above it, and A is the concept',()=>{ok(hand.todayHasPicker);ok(hand.todayIsOld);ok(hand.aIsNew)});

    for(const [dn,w,h] of [['SE',375,667],['13',390,844],['Pro Max',430,932]]){
      await P.page.setViewportSize({width:w,height:h});
      for(const look of ['a','b','c']){
        await P.page.evaluate(l=>viewSet('crew.look',l),look);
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

    /* a conversation, look C, on the server as it is */
    await P.page.setViewportSize({width:390,height:844});
    await P.page.evaluate(()=>viewSet('crew.look','c'));
    await P.page.evaluate(()=>openChat('masha'));
    await P.page.waitForFunction(()=>CHAT&&CHAT.data&&document.querySelector('#chatv .clb'),null,{timeout:8000});
    await P.page.waitForTimeout(400);
    const chat=await P.value(`({runs:document.querySelectorAll('#thread .cl-run').length,
      youAva:!!document.querySelector('#thread .cl-run.you .cl-runava .fava'),
      headAva:!!document.querySelector('#chatv .cl-headava'),
      head:(document.querySelector('#chatv .chatwho b')||{}).textContent,
      status:document.querySelectorAll('#thread .cl-meta').length+document.querySelectorAll('#thread .cl-in svg').length,
      quote:document.querySelectorAll('#thread .cl-quote').length})`);
    t(lang+': the conversation shows her face and name in the header and beside her run',()=>{
      is(chat.runs,2,'runs');ok(chat.youAva,'no face beside her run');ok(chat.headAva,'no face in the header');is(chat.head,'Masha Kovalenko-Sydorenko');
    });
    t(lang+': without read_at or reply from the server, no read line and no quote are made up',()=>{is(chat.status,0);is(chat.quote,0)});
    const read=await P.value(`(function(){const m=CHAT.data.messages.find(x=>x.mine);m.read_at=m.at+60000;
      document.getElementById('thread').innerHTML=chatThread();
      return{meta:(document.querySelector('#thread .cl-meta')||{}).textContent||'',ticks:document.querySelectorAll('#thread .cl-in svg').length}})()`);
    t(lang+': given read_at, the last own message says it was read',()=>{
      ok(new RegExp(lang==='en'?'^Read ':'^Прочитано ').test(read.meta),'meta: '+read.meta);is(read.ticks,1);
    });

    /* swipe her message to the right: it becomes the reply, and the send carries it */
    const b=await P.page.$('#thread .clb.you'), box=await b.boundingBox();
    await P.page.mouse.move(box.x+20,box.y+box.height/2);await P.page.mouse.down();
    for(let i=1;i<=8;i++)await P.page.mouse.move(box.x+20+i*10,box.y+box.height/2);
    await P.page.mouse.up();await P.page.waitForTimeout(100);
    const bar=await P.value(`({r:CHAT.reply&&CHAT.reply.id,bar:!!document.querySelector('#clreply .cl-replybar')})`);
    t(lang+': a message swiped right is the one being answered',()=>{is(bar.r,'m1');ok(bar.bar,'no reply bar above the field')});
    await P.page.fill('#msg_in','Nice');
    calls.length=0;
    await P.page.evaluate(()=>clSend());
    await P.page.waitForFunction(()=>!(CHAT.pending||[]).length,null,{timeout:8000});
    const post=calls.find(c=>c[0]==='POST /api/messages');
    t(lang+': the reply is sent with reply_to, and the bar is gone',()=>{
      ok(post,'nothing was posted');is(JSON.parse(post[1]).reply_to,'m1');
    });
    const after=await P.value(`({bar:!!document.querySelector('#clreply .cl-replybar'),q:document.querySelectorAll('#thread .cl-quote').length,
      marks:/[\\u0001\\u0002]/.test(document.getElementById('thread').textContent)})`);
    t(lang+': the thread redrawn after a send shows the words without the hidden marks round them',()=>ok(!after.marks,'boxes around every message'));
    t(lang+': after the send, the quote stays on the message for this visit',()=>{ok(!after.bar);is(after.q,1)});
    t(lang+': no page errors',()=>ok(P.clean(),P.errors.join(' ; ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
