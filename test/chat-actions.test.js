/* What can be done with a message in a conversation, through the running app
   and the real Worker over the real schema (test/worker-harness.js). Ivan,
   27 Dec, of «на повідомлення можна лише поставити реакцію. Додати відповідь,
   редагування й видалення?»: «Виправляй все, що виглядає на ок, а працює на ок».

   Ivan's phone in the page, Dmytro's through the Worker directly, English and
   Ukrainian, light and dark, iPhone 13:
     1. press and hold Dmytro's message: the emoji bar over it and a menu under
        it, Reply and Copy only, all inside the screen, none over another;
     2. Reply from the menu: the bar over the field, the server keeps reply_to,
        and the quote is on the bubble after the thread comes back;
     3. Copy puts the words on the clipboard;
     4. one's own fresh message: Reply, Copy, Edit, Delete; Edit puts the words
        in the field with an Editing bar and a tick; the change is on the
        server and the bubble says edited; Cancel puts back what was typed;
     5. one's own message from 70 minutes ago: no Edit and no Delete, it stays;
     6. Delete asks first; Cancel keeps it; yes takes it off the screen and
        the server wipes its words; the reply to it says it was deleted;
     7. Dmytro deletes his message on his phone: it leaves Ivan's open thread
        without a tap;
     8. the last message, at the bottom of the screen: the menu still fits.
   SHOTS=<dir> saves acts-you, acts-mine, acts-edit, acts-del, acts-after.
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
    const init={method:q.method(),headers:q.headers()}, body=q.postData();
    if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}
const settle=p=>p.waitForTimeout(350);
const WORDS={
  en:{reply:'Reply',copy:'Copy',edit:'Edit',del:'Delete',edited:'edited',gone:'Message deleted',editing:'Editing'},
  uk:{reply:'Відповісти',copy:'Скопіювати',edit:'Редагувати',del:'Видалити',edited:'змінено',gone:'Повідомлення видалено',editing:'Редагування'}};

async function hold(pg,id){
  /* The list can still move between the point being read and the finger coming down: on a loaded machine the press then landed on
     the message above, and its menu has no Delete («no row Видалити», CI 30 Dec; 3 runs in 14 under load). What the finger touched
     is read off the page itself; the wrong message is let go and aimed at again. A menu that does not open on the right one stays red. */
  for(let i=0;i<6;i++)if(await press(pg,id))return;
  throw new Error('ASSUMPTION BROKEN: the finger never landed on '+id);
}
async function press(pg,id){
  await pg.evaluate(()=>{window.__downOn=null;document.addEventListener('pointerdown',e=>{const b=e.target.closest&&e.target.closest('#thread .clb');window.__downOn=b?b.getAttribute('data-mid'):''},{capture:true,once:true})});
  /* Under load the thread can be mid-redraw (a sheet fading out, a list coming back): wait until the message is
     drawn, has a box, and is itself what the finger lands on, and take the point from that same moment. */
  const pt=await (await pg.waitForFunction(id=>{
    const b=document.querySelector('#thread .clb[data-mid="'+id+'"]'); if(!b)return null;
    const r=b.getBoundingClientRect(); if(!r.width||!r.height)return null;
    const x=r.left+Math.min(30,r.width/2), y=r.top+r.height/2, e=document.elementFromPoint(x,y);
    /* and has stopped moving: a sheet just closed still eases the page back from its scaled-down look, so a point taken
       mid-way lands beside the message by the time the mouse goes down (red on CI under load, PR 693, 28 Dec) */
    const k=Math.round(x)+','+Math.round(y), still=window.__holdAt===k; window.__holdAt=k;
    return still&&e&&e.closest&&e.closest('#thread .clb[data-mid="'+id+'"]')?{x,y}:null;
  },id,{timeout:8000,polling:120})).jsonValue();
  await pg.evaluate(()=>{window.__holdAt=null});
  /* The finger stays down until the bar is open: the page opens it on its own timer (CL_HOLD), which a loaded machine fires
     late, and a release by the wall clock came first (CI, 29 Dec: «no row Видалити»). A person keeps holding the same way. */
  await pg.mouse.move(pt.x,pt.y);await pg.mouse.down();
  if(await pg.evaluate(()=>window.__downOn)!==id){await pg.mouse.up();await pg.evaluate(()=>clRxClose());await settle(pg);return false}
  await pg.waitForTimeout(500);
  await pg.waitForFunction(()=>!!document.getElementById('clrx'),null,{timeout:8000}).catch(()=>{});await pg.mouse.up();await settle(pg);return true;
}
/* The layer as drawn: the menu's rows, and whether the bar, the lifted message and the menu are on screen and apart. */
const layer=pg=>pg.evaluate(()=>{
  const x=document.getElementById('clrx'); if(!x)return null;
  const R=e=>e&&e.getBoundingClientRect(), bar=R(x.querySelector('.cl-rxbar')), acts=R(x.querySelector('.cl-menu')), lift=R(x.querySelector('.cl-rxlift .clb'));
  const v=R(document.getElementById('chatv'));
  const inside=r=>r.left>=v.left-0.5&&r.right<=v.right+0.5&&r.top>=v.top-0.5&&r.bottom<=v.bottom+0.5;
  const apart=(a,b)=>a.bottom<=b.top+0.5||b.bottom<=a.top+0.5||a.right<=b.left+0.5||b.right<=a.left+0.5;
  return{rows:[...x.querySelectorAll('.cl-mi')].map(b=>b.textContent.trim()),
    tall:[...x.querySelectorAll('.cl-mi')].every(b=>b.getBoundingClientRect().height>=44),
    inside:inside(bar)&&inside(acts)&&inside(lift),apart:apart(bar,acts)&&apart(bar,lift)&&apart(lift,acts)};
});
/* the menu opens when the hold is long enough by the page's own clock, which a loaded machine runs late */
const click=async(pg,label)=>{await pg.waitForFunction(l=>[...document.querySelectorAll('#clrx .cl-mi')].some(x=>x.textContent.trim()===l),label,{timeout:8000}).catch(()=>{});await pg.evaluate(l=>{const b=[...document.querySelectorAll('#clrx .cl-mi')].find(x=>x.textContent.trim()===l);if(!b)throw new Error('ASSUMPTION BROKEN: no row '+l);b.click()},label);await settle(pg)};

(async function(){
  for(const lang of ['en','uk'])for(const theme of ['light','dark']){
    const W=await H.boot(), L=WORDS[lang];
    const ivan=W.user('ivan','Ivan'), dm=W.user('dmytro','Dmytro');
    await W.call('POST','friends/request',{handle:'dmytro'},ivan);
    await W.call('POST','friends/respond',{handle:'ivan',accept:true},dm);
    const tx=lang==='en'?['Are you at the gym today?','Yes, in an hour','New record today: 140 for 3','Can I start an empty workout?']
      :['Ти сьогодні в залі?','Так, через годину','Сьогодні новий рекорд: 140 на 3','А можна почати пусте тренування?'];
    const now=Date.now();
    [['d1',dm,ivan,tx[0],now-50*60000],['i1',ivan,dm,tx[1],now-70*60000],['i2',ivan,dm,tx[2],now-5*60000],['d2',dm,ivan,tx[3],now-2*60000]]
      .forEach(r=>W.DB.db.prepare('INSERT INTO messages (id,from_id,to_id,body,created_at) VALUES (?,?,?,?,?)').run(r[0],r[1].id,r[2].id,r[3],r[4]));
    const SIGN=`CL().token=${JSON.stringify(ivan.token)};CL().user={handle:'ivan',name:'Ivan'};ST.settings.theme=${JSON.stringify(theme)};`;
    const P=await boot({wire:pg=>wire(pg,W),lang,seed:'none',state:SIGN,page:{deviceScaleFactor:2}});
    if(!P){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const pg=P.page, at=`${lang} ${theme}`;
    await pg.evaluate(()=>{applyTheme();window.__clip=null;Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async s=>{window.__clip=s}}})});
    await pg.evaluate(()=>openChat('dmytro'));
    await pg.waitForFunction(()=>CHAT&&CHAT.data&&document.querySelector('#chatv .clb'),null,{timeout:8000});
    await settle(pg);
    const shot=async n=>{if(process.env.SHOTS)await pg.screenshot({path:process.env.SHOTS+`/acts-${n}-${lang}-${theme}.png`})};
    const row=id=>W.DB.db.prepare('SELECT * FROM messages WHERE id=?').get(id);
    const ids=()=>pg.evaluate(()=>[...document.querySelectorAll('#thread .clb')].map(b=>b.getAttribute('data-mid')));

    /* 1 */
    await hold(pg,'d1');
    const l1=await layer(pg);
    t(`${at}: holding a friend's message: emoji bar and a menu of Reply and Copy, on screen, none over another`,()=>{
      ok(l1,'no layer');is(l1.rows,[L.reply,L.copy]);ok(l1.tall,'a row under 44 px');ok(l1.inside,'past the edge');ok(l1.apart,'overlapping');
    });
    await shot('you');

    /* 3. copy */
    await click(pg,L.copy);
    const clip=await pg.evaluate(()=>({c:window.__clip,open:!!document.getElementById('clrx')}));
    t(`${at}: Copy: the words, and the menu is closed`,()=>{is(clip.c,tx[0]);ok(!clip.open)});
    await pg.evaluate(()=>{const i=document.getElementById('island');if(i)i.remove()});           // the toast, out of the pictures that follow

    /* 2. reply */
    await hold(pg,'d1');await click(pg,L.reply);
    const rb=await pg.evaluate(()=>{const b=document.querySelector('#clreply .cl-replybar');return b?b.textContent:''});
    t(`${at}: Reply from the menu: the reply bar over the field quotes the message`,()=>ok(rb.indexOf(tx[0])>=0,rb));
    const answer=lang==='en'?'Leaving now':'Вже виходжу';
    await pg.fill('#msg_in',answer);await pg.click('#chatv .composer .send');
    await pg.waitForFunction(a=>[...document.querySelectorAll('#thread .clb:not(.pend) .cl-txt')].some(x=>x.textContent===a),answer,{timeout:8000});
    await settle(pg);
    const sent=W.DB.db.prepare('SELECT * FROM messages WHERE body=?').get(answer);
    const q=await pg.evaluate(id=>{const b=document.querySelector('#thread .clb[data-mid="'+id+'"] .cl-quote');return b?b.textContent:''},sent&&sent.id);
    t(`${at}: the server keeps what it answers, and the bubble quotes it after the thread comes back`,()=>{ok(sent,'not sent');is(sent.reply_to,'d1');ok(q.indexOf(tx[0])>=0,q)});

    /* 4. edit one's own */
    await pg.fill('#msg_in',lang==='en'?'half-typed':'недописане');
    await hold(pg,'i2');
    const l4=await layer(pg);
    t(`${at}: one's own fresh message: Reply, Copy, Edit, Delete`,()=>{ok(l4);is(l4.rows,[L.reply,L.copy,L.edit,L.del]);ok(l4.inside,'past the edge');ok(l4.apart,'overlapping')});
    await shot('mine');
    await click(pg,L.edit);
    const ed=await pg.evaluate(()=>({v:document.getElementById('msg_in').value,bar:(document.querySelector('#clreply .cl-replybar')||{}).textContent||'',
      save:document.querySelector('#chatv .composer .send').getAttribute('aria-label')}));
    t(`${at}: Edit: the words in the field, an Editing bar over it, the button saves`,()=>{is(ed.v,tx[2]);ok(ed.bar.indexOf(L.editing)===0,ed.bar);ok(ed.save!==null,'no label')});
    await shot('edit');
    await pg.click('#clreply .cl-replybar .iconbtn');await settle(pg);
    const back=await pg.evaluate(()=>({v:document.getElementById('msg_in').value,bar:!!document.querySelector('#clreply .cl-replybar')}));
    t(`${at}: cancelling the edit puts back what was being typed`,()=>{is(back.v,lang==='en'?'half-typed':'недописане');ok(!back.bar)});
    await hold(pg,'i2');await click(pg,L.edit);
    const fixed=lang==='en'?'New record today: 145 for 3':'Сьогодні новий рекорд: 145 на 3';
    await pg.fill('#msg_in',fixed);await pg.click('#chatv .composer .send');
    await pg.waitForFunction(()=>CHAT.data.messages.some(m=>m.id==='i2'&&m.edited_at)&&!document.querySelector('#clreply .cl-replybar'),null,{timeout:8000});
    await settle(pg);
    const bub=await pg.evaluate(()=>document.querySelector('#thread .clb[data-mid="i2"] .cl-txt').textContent);
    t(`${at}: the change is on the server and the bubble says edited`,()=>{is(row('i2').body,fixed);ok(row('i2').edited_at>0);is(bub,fixed+L.edited)});
    const kept=await pg.evaluate(()=>document.getElementById('msg_in').value);
    t(`${at}: after saving, the half-typed words are back in the field`,()=>is(kept,lang==='en'?'half-typed':'недописане'));
    await pg.fill('#msg_in','');

    /* 5. old own message */
    await hold(pg,'i1');
    const l5=await layer(pg);
    t(`${at}: one's own message from 70 minutes ago: no Edit and no Delete`,()=>{ok(l5);is(l5.rows,[L.reply,L.copy])});
    await pg.evaluate(()=>clRxClose());await settle(pg);
    W.DB.db.prepare('UPDATE messages SET created_at=? WHERE id=?').run(Date.now()-50*60000,'i1');   // inside the hour again, for the delete below
    await pg.evaluate(()=>{CHAT.data.messages.find(m=>m.id==='i1').at=Date.now()-50*60000});
    await hold(pg,'i1');

    /* 6. delete */
    await click(pg,L.del);
    const ask=await pg.evaluate(()=>({sheet:!!document.querySelector('#scrim .btn.danger'),layer:!!document.getElementById('clrx')}));
    t(`${at}: Delete asks first, and the menu is closed under the question`,()=>{ok(ask.sheet,'no question');ok(!ask.layer)});
    await shot('del');
    await pg.evaluate(()=>closeSheet());await pg.waitForFunction(()=>!SHEET,null,{timeout:5000});await settle(pg);
    t(`${at}: no answer, nothing deleted`,()=>ok(!row('i1').deleted_at));
    await hold(pg,'i1');
    await click(pg,L.del);
    await pg.click('#scrim .btn.danger');
    await pg.waitForFunction(()=>!document.querySelector('#thread .clb[data-mid="i1"]'),null,{timeout:8000});await settle(pg);
    t(`${at}: yes takes it off the screen, and the server wipes its words`,()=>{ok(row('i1').deleted_at>0);is(row('i1').body,'')});
    const r2=(await W.call('POST','messages',{to:'ivan',body:'?',reply_to:'d2'},dm)).data;
    await W.call('POST','messages/delete',{id:'d2'},dm);

    /* 7. deleted on the other phone */
    await pg.evaluate(()=>chatTick());
    await pg.waitForFunction(()=>!document.querySelector('#thread .clb[data-mid="d2"]'),null,{timeout:8000}).catch(()=>{});
    await settle(pg);
    const left=await ids();
    const gq=await pg.evaluate(id=>{const b=document.querySelector('#thread .clb[data-mid="'+id+'"] .cl-quote');return b?b.textContent:''},r2.id);
    t(`${at}: Dmytro deletes his message on his phone: it leaves Ivan's thread without a tap`,()=>ok(left.indexOf('d2')<0,left.join(',')));
    t(`${at}: a reply to a deleted message says it was deleted`,()=>ok(gq.indexOf(L.gone)>=0,gq));

    /* 8. the last message, at the bottom */
    await hold(pg,r2.id);
    const l8=await layer(pg);
    t(`${at}: the last message at the bottom: the menu still fits on screen`,()=>{ok(l8);ok(l8.inside,'past the edge');ok(l8.apart,'overlapping')});
    await pg.evaluate(()=>clRxClose());await settle(pg);
    await shot('after');
    t(`${at}: no page errors`,()=>ok(P.clean(),P.errors.join(' ; ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
