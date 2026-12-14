/* OVERHUMAN — the 1:1 chat on Ivan's iPhone, 14 Dec (P1, his words):
   "1. The gap below is very big. 2. Can't reply to a specific message.
    3. Can't edit messages. 4. Can't tap a notification and land in the chat."

   The running app (iPhone 13) against the REAL Worker and schema
   (test/worker-harness.js); the service worker's own handler run in a vm.

   WHAT THIS CHECKS, in English and Ukrainian
     1. the composer stands on the bottom edge with the keyboard down — also
        when the phone reports a visible height short of the screen, as an
        iPhone home-screen app does — and on the keyboard's edge when it is up;
     2. a message held down opens one short sheet: Reply and Copy for hers;
        Reply, Copy, Edit and Delete for one's own (Edit only within 15 min);
        Reply puts the quote over the field, the server keeps reply_to, the
        thread shows the quote, and tapping it lights up the original; after
        a reload the quote is still there (the server's, not the visit's);
     3. Edit changes the words on the server and the bubble says edited;
        Delete asks in the same sheet and takes it off the server;
     4. a tapped notification: sw.js leaves the target in its cache before
        anything else (even when focusing the window fails) and opens a window
        when none is open; the page takes it cold (a reload) and warm (coming
        back to the front), once, and ignores one older than 10 minutes.
   If Playwright is missing it says so and exits 0. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
async function ta(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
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

/* ---- 4a. the service worker's notificationclick, run as written ---- */
async function swClick(clients,url){
  const store=new Map(), handlers={}, opened=[], said=[];
  const ctx={console,Date,JSON,Promise,Response,URL,
    caches:{open:async()=>({put:async(k,r)=>store.set(k,await r.text()),match:async k=>store.has(k)?new Response(store.get(k)):undefined,delete:async k=>store.delete(k)}),keys:async()=>[]},
    self:{addEventListener:(n,f)=>{handlers[n]=f},registration:{},location:{origin:'https://overhuman.app'},
      clients:{matchAll:async()=>clients.map(c=>Object.assign({postMessage:m=>said.push(m)},c)),openWindow:async u=>{opened.push(u)}}},
    fetch:async()=>{throw new Error('no network')}};
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..','public','sw.js'),'utf8'),ctx);
  let done=null;
  handlers.notificationclick({notification:{close(){},data:{url}},waitUntil:p=>{done=p}});
  await done;
  return{kept:store.has('/__open')?JSON.parse(store.get('/__open')):null,opened,said};
}

(async function(){
  {
    const cold=await swClick([], '/?open=chat:masha');
    t('sw: no window open — the target is kept and a window opens on it',()=>{is(cold.kept&&cold.kept.url,'/?open=chat:masha');is(cold.opened,['/?open=chat:masha'])});
    const warm=await swClick([{focus:async()=>{throw new Error('not allowed')}}],'/?open=chat:masha');
    t('sw: focusing fails (iOS) — the target is still kept and the window still told',()=>{is(warm.kept&&warm.kept.url,'/?open=chat:masha');is(warm.said,[{open:'/?open=chat:masha'}])});
  }

  const W=await H.boot();
  const ivan=W.user('ivan','Ivan'), masha=W.user('masha','Masha');
  W.DB.db.prepare("INSERT INTO friends (user_id,friend_id,status,requested_by,created_at) VALUES (?,?,'accepted',?,1),(?,?,'accepted',?,1)").run(ivan.id,masha.id,ivan.id,masha.id,ivan.id,ivan.id);
  const SIGN=`CL().token=${JSON.stringify(ivan.token)};CL().user={handle:'ivan',name:'Ivan'};ST.settings.newDesign=true;`;
  const row=id=>W.DB.db.prepare('SELECT * FROM messages WHERE id=?').get(id);
  const MIN=60000;
  const seed=lang=>{
    W.DB.db.exec('DELETE FROM messages');
    const ins=W.DB.db.prepare('INSERT INTO messages (id,from_id,to_id,body,created_at) VALUES (?,?,?,?,?)');
    const now=Date.now(), T=lang==='en'?['Are you training tomorrow?','Yes, legs at 7','Bring chalk','On my way']:['Ти завтра тренуєшся?','Так, ноги о 7','Бери магнезію','Вже йду'];
    ins.run('m1',masha.id,ivan.id,T[0],now-30*MIN);ins.run('m2',ivan.id,masha.id,T[1],now-20*MIN);
    ins.run('m3',masha.id,ivan.id,T[2],now-2*MIN);ins.run('m4',ivan.id,masha.id,T[3],now-1*MIN);
    return T;
  };

  for(const lang of ['en','uk']){
    const T=seed(lang);
    const P=await boot({lang,seed:'none',state:SIGN});
    if(!P){console.log('SKIP: playwright is not installed here');process.exit(0)}
    await wire(P.page,W);
    const openIt=async()=>{await P.page.evaluate(()=>openChat('masha'));await P.page.waitForFunction(()=>CHAT&&CHAT.data&&document.querySelector('#chatv .clb[data-mid="m4"]'),null,{timeout:8000});await P.page.waitForTimeout(300)};
    await openIt();

    /* 1. the composer on the bottom edge */
    const edge=()=>P.value(`({b:Math.round(document.querySelector('#chatv .cl-compose').getBoundingClientRect().bottom),h:innerHeight})`);
    const e0=await edge();
    await P.page.evaluate(()=>{window.__realVV=window.__realVV||window.visualViewport;
      Object.defineProperty(window,'visualViewport',{configurable:true,value:{width:innerWidth,height:innerHeight-59,offsetTop:0,offsetLeft:0,pageTop:0,pageLeft:0,scale:1,addEventListener(){},removeEventListener(){}}});vvSync()});
    const e1=await edge();
    await P.keyboard(300,'#msg_in');
    const e2=await edge();
    await P.keyboard(0);
    t(lang+': the composer stands on the bottom edge, with no band under it',()=>is(e0.b,e0.h));
    t(lang+': …also when the phone says it can see 59 px less than the screen (iPhone home-screen app)',()=>is(e1.b,e1.h,'a band of '+(e1.h-e1.b)+' px: '));
    t(lang+': with the keyboard up it stands on the keyboard',()=>is(e2.b,e2.h-300));

    /* 2a. swiping her message: it keeps its size and an arrow comes up (it used to take the toggle switch's
       class .sw and shrink to a 51 px pill mid-swipe), and let go past the mark it is the reply */
    {
      const b=P.page.locator('#thread .clb[data-mid="m3"]');await b.scrollIntoViewIfNeeded();await P.page.waitForTimeout(300);
      const r=await b.boundingBox(), w0=await b.evaluate(e=>e.offsetWidth);
      await P.page.mouse.move(r.x+20,r.y+r.height/2);await P.page.mouse.down();
      for(let i=1;i<=7;i++)await P.page.mouse.move(r.x+20+i*10,r.y+r.height/2);
      const mid=await b.evaluate(e=>({w:e.offsetWidth,arrow:+getComputedStyle(e,'::before').opacity,cls:e.className}));
      await P.page.mouse.up();await P.page.waitForTimeout(450);
      const after=await P.value(`({r:CHAT.reply&&CHAT.reply.id,tf:getComputedStyle(document.querySelector('#thread .clb[data-mid="m3"]')).transform})`);
      t(lang+': mid-swipe the bubble keeps its width and shows the reply arrow',()=>{is(mid.w,w0,'width: ');ok(mid.arrow>0.9,'arrow opacity '+mid.arrow)});
      t(lang+': let go past the mark: it is the reply, and the bubble is back in place',()=>{is(after.r,'m3');is(after.tf,'none')});
      await P.page.evaluate(()=>clReplyTo(null));
    }

    /* 2. hold her message: Reply, Copy */
    const hold=async id=>{const b=await P.page.$('#thread .clb[data-mid="'+id+'"]');await b.scrollIntoViewIfNeeded();await P.page.waitForTimeout(400);const r=await b.boundingBox();
      await P.page.mouse.move(r.x+r.width/2,r.y+r.height/2);await P.page.mouse.down();await P.page.waitForTimeout(650);await P.page.mouse.up();
      await P.page.waitForSelector('#scrim .cl-msgmenu',{timeout:4000})};
    const rows=()=>P.value(`[...document.querySelectorAll('#scrim .cl-msgmenu .k-row .k-ic use, #scrim .cl-msgmenu .k-row')].filter(e=>e.classList&&e.classList.contains('k-row')).length`);
    await hold('m3');
    const n3=await rows();
    t(lang+': her message held down: one sheet with Reply and Copy, nothing to change',()=>is(n3,2));
    await P.page.click('#scrim .cl-msgmenu .k-row:first-child');await P.page.waitForTimeout(200);
    const bar=await P.value(`({r:CHAT.reply&&CHAT.reply.id,bar:!!document.querySelector('#clreply .cl-replybar'),sheet:!!document.querySelector('#scrim .sheetc')})`);
    t(lang+': Reply puts her message over the field and closes the sheet',()=>{is(bar.r,'m3');ok(bar.bar);ok(!bar.sheet)});
    await P.page.fill('#msg_in',lang==='en'?'Got it':'Добре');await P.page.click('#chatv .btn.send');
    await P.page.waitForFunction(()=>!(CHAT.pending||[]).length&&document.querySelector('#thread .clb .cl-quote[data-to="m3"]'),null,{timeout:8000});
    const sent=W.DB.db.prepare("SELECT id,reply_to FROM messages WHERE from_id=? ORDER BY created_at DESC LIMIT 1").get(ivan.id);
    t(lang+': the server keeps what it answers',()=>is(sent.reply_to,'m3'));
    await P.page.click('#thread .clb .cl-quote[data-to="m3"]');await P.page.waitForTimeout(100);
    const fl=await P.value(`document.querySelector('#thread .clb[data-mid="m3"]').classList.contains('flash')`);
    t(lang+': tapping the quote lights up the message it answers',()=>ok(fl));

    /* 3. own message: Edit (fresh), not on an old one; Delete asks first */
    await hold('m2');
    const n2=await rows();await P.page.evaluate(()=>closeSheet());await P.page.waitForFunction(()=>!document.querySelector('#scrim.on,#scrim .sheetc'),null,{timeout:4000}).catch(()=>{});await P.page.waitForTimeout(300);
    t(lang+': her own 20-minute-old message offers Reply, Copy and Delete, but no Edit',()=>is(n2,3));
    await hold('m4');
    const n4=await rows();
    t(lang+': a message sent a minute ago offers Reply, Copy, Edit and Delete',()=>is(n4,4));
    await P.page.click('#scrim .cl-msgmenu .k-row:nth-child(3)');await P.page.waitForTimeout(200);
    const ed=await P.value(`({v:document.getElementById('msg_in').value,bar:!!document.querySelector('#clreply .cl-replybar'),e:CHAT.edit&&CHAT.edit.id})`);
    t(lang+': Edit puts the words in the field with a bar over it',()=>{is(ed.v,T[3]);ok(ed.bar);is(ed.e,'m4')});
    const nw=T[3]+(lang==='en'?', 5 min':', 5 хв');
    await P.page.fill('#msg_in',nw);await P.page.click('#chatv .btn.send');
    await P.page.waitForFunction(()=>{const m=CHAT.data.messages.find(x=>x.id==='m4');return m&&m.edited_at>1e12&&!CHAT.edit},null,{timeout:8000});
    await P.page.waitForTimeout(200);
    const edv=await P.value(`({ed:!!document.querySelector('#thread .clb[data-mid="m4"] .cl-ed'),f:document.getElementById('msg_in').value})`);
    t(lang+': the server has the new words and when; the bubble says edited; the field is empty again',()=>{
      is(row('m4').body,nw);ok(row('m4').edited_at>0);ok(edv.ed,'no edited mark');is(edv.f,'');
    });
    await hold('m4');
    await P.page.click('#scrim .cl-msgmenu .k-row:nth-child(4)');await P.page.waitForTimeout(200);
    const ask=await P.value(`({h:!!document.querySelector('#scrim .cl-msgmenu h3'),n:document.querySelectorAll('#scrim .sheetc').length})`);
    t(lang+': Delete asks first, in the same sheet',()=>{ok(ask.h);is(ask.n,1)});
    await P.page.click('#scrim .cl-msgmenu .k-btn.danger');
    await P.page.waitForFunction(()=>!document.querySelector('#thread .clb[data-mid="m4"]'),null,{timeout:8000});
    t(lang+': deleted: off the server\'s words and off the thread',()=>{is(row('m4').body,'');ok(row('m4').deleted_at>0)});

    /* the quote is the server's: it survives a reload */
    await P.page.reload({waitUntil:'load'});await P.page.waitForTimeout(700);
    await P.page.evaluate(()=>openChat('masha'));
    await P.page.waitForFunction(()=>CHAT&&CHAT.data&&document.querySelector('#thread .clb'),null,{timeout:8000});
    const q2=await P.value(`!!document.querySelector('#thread .clb .cl-quote[data-to="m3"]')`);
    t(lang+': after a reload the reply still shows its quote',()=>ok(q2));

    /* 5. motion: a message that arrives slides in, one's own rises, nothing else moves; none with reduce-motion */
    const anim=sel=>P.value(`(function(){const b=document.querySelector(${JSON.stringify(sel)});if(!b)return null;
      const a=b.getAnimations();return{n:a.length,props:[...new Set(a.flatMap(x=>x.effect.getKeyframes().flatMap(k=>Object.keys(k).filter(p=>!['offset','easing','composite','computedOffset'].includes(p)))))].sort()}})()`);
    const before=await P.value(`[...document.querySelectorAll('#thread .clb.in,#thread .clb.out')].length`);
    W.DB.db.prepare('INSERT INTO messages (id,from_id,to_id,body,created_at) VALUES (?,?,?,?,?)').run('m7',masha.id,ivan.id,lang==='en'?'See you there':'До зустрічі',Date.now());
    await P.page.evaluate(()=>chatTick());
    await P.page.waitForFunction(()=>document.querySelector('#thread .clb[data-mid="m7"]'),null,{timeout:20000});
    const a7=await anim('#thread .clb[data-mid="m7"]');
    const others=await P.value(`[...document.querySelectorAll('#thread .clb')].filter(b=>b.dataset.mid!=='m7'&&b.getAnimations().length).length`);
    t(lang+': a message that arrives while the chat is open slides in, moving only transform and opacity',()=>{
      is(before,0,'animated on opening: ');ok(a7&&a7.n>0,'no animation');is(a7.props,['opacity','transform']);is(others,0,'other bubbles moved: ');
    });
    await P.page.fill('#msg_in','ok');await P.page.click('#chatv .btn.send');
    const pend=await P.page.waitForFunction(()=>{const b=document.querySelector('#thread .clb.pend');return b&&b.classList.contains('out')&&b.getAnimations().length},null,{timeout:5000}).then(()=>true,()=>false);
    await P.page.waitForFunction(()=>!(CHAT.pending||[]).length,null,{timeout:20000});await P.page.waitForTimeout(50);
    const again=await P.value(`(function(){const ms=CHAT.data.messages.filter(x=>x.mine);const id=ms[ms.length-1].id;const b=document.querySelector('#thread .clb[data-mid="'+id+'"]');return b?b.getAnimations().length:-1})()`);
    t(lang+': one\'s own message rises from the field once, and does not arrive a second time when the server confirms it',()=>{ok(pend,'no rise');is(again,0)});
    await P.page.emulateMedia({reducedMotion:'reduce'});
    W.DB.db.prepare('INSERT INTO messages (id,from_id,to_id,body,created_at) VALUES (?,?,?,?,?)').run('m8',masha.id,ivan.id,'👍',Date.now());
    await P.page.evaluate(()=>chatTick());
    await P.page.waitForFunction(()=>document.querySelector('#thread .clb[data-mid="m8"]'),null,{timeout:20000});
    const a8=await anim('#thread .clb[data-mid="m8"]');
    t(lang+': with reduce-motion nothing slides',()=>is(a8.n,0));
    await P.page.emulateMedia({reducedMotion:'no-preference'});

    /* 4b. the page takes a tapped notification, cold and warm */
    const keep=at=>P.page.evaluate(a=>caches.open('oh-open').then(c=>c.put('/__open',new Response(JSON.stringify({url:'/?open=chat:masha',at:a})))),at);
    await P.page.evaluate(()=>{CHAT=null;TAB='train';NAV=[];render()});
    await keep(Date.now());
    await P.page.reload({waitUntil:'load'});
    await P.page.waitForFunction(()=>CHAT&&CHAT.handle==='masha'&&document.getElementById('chatv'),null,{timeout:8000}).catch(()=>{});
    const cold=await P.value(`({c:!!(CHAT&&CHAT.handle==='masha'&&document.getElementById('chatv'))})`);
    const left=await P.page.evaluate(()=>caches.open('oh-open').then(c=>c.match('/__open')).then(r=>!!r));
    t(lang+': cold: the app starts in the chat the notification was about, and takes it once',()=>{ok(cold.c,'not in the chat');ok(!left,'still kept')});
    await P.page.evaluate(()=>{CHAT=null;TAB='train';NAV=[];render()});
    await keep(Date.now());
    await P.page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
    await P.page.waitForFunction(()=>CHAT&&CHAT.handle==='masha',null,{timeout:8000}).catch(()=>{});
    const warm=await P.value(`!!(CHAT&&CHAT.handle==='masha')`);
    t(lang+': warm: coming back to the front opens the chat',()=>ok(warm));
    await P.page.evaluate(()=>{CHAT=null;TAB='train';NAV=[];render()});
    await keep(Date.now()-11*MIN);
    await P.page.reload({waitUntil:'load'});await P.page.waitForTimeout(900);
    const stale=await P.value(`({c:!!CHAT})`);
    t(lang+': a target older than 10 minutes is dropped, not acted on',()=>ok(!stale.c));
    t(lang+': no page errors',()=>ok(P.clean(),P.errors.join(' ; ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
