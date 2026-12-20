/* Reactions in the conversation, through the running app and the real Worker
   over the real schema (test/worker-harness.js). Ivan, 15 Dec: «Також мені
   треба реакції на повідомлення смайлами, як у iMessage»; the design approved
   the same day («всі дизайни круті»).

   Ivan's phone in the page, Dmytro's through the Worker directly, English and
   Ukrainian, light and dark, iPhone 13:
     1. a double tap on Dmytro's message opens the bar: six emoji and +, inside
        the screen, over the message;
     2. 🔥 from the bar: the badge is on that message, highlighted as one's own,
        and the server holds it;
     3. Dmytro reacts 👍 to Ivan's message on his phone: Ivan's open thread
        shows it without a tap (the live tick notices reactions, not only new
        messages);
     4. press and hold opens the bar too; + opens the full set as a sheet (the
        bar closes first: one popup at a time); a pick there replaces 🔥;
     5. the same emoji again takes it back; the server keeps emoji '';
     6. a tap on a badge lists who reacted; one's own row takes it back.
   SHOTS=<dir> saves react-bar, react-mine, react-many and react-who.
   If Playwright is missing it says so and exits 0. */
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const SLOW={ms:0};                       // a slow network for the reaction's POST
async function wire(page,W){
  await page.route('**/api/**',async function(route){
    const q=route.request(), u=new URL(q.url());
    if(SLOW.ms&&u.pathname==='/api/messages/react')await new Promise(r=>setTimeout(r,SLOW.ms));
    const init={method:q.method(),headers:q.headers()}, body=q.postData();
    if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}
const settle=p=>p.waitForTimeout(350);
const badge=(p,id)=>p.evaluate(id=>{const b=document.querySelector('#thread .clb[data-mid="'+id+'"] .cl-rxb');
  return b?{text:b.textContent,mine:b.classList.contains('mine')}:null},id);

(async function(){
  for(const lang of ['en','uk'])for(const theme of ['light','dark']){
    const W=await H.boot();
    const ivan=W.user('ivan','Ivan'), dm=W.user('dmytro','Dmytro');
    await W.call('POST','friends/request',{handle:'dmytro'},ivan);
    await W.call('POST','friends/respond',{handle:'ivan',accept:true},dm);
    const tx=lang==='en'?['Are you at the gym today?','Yes, in an hour','New record today: 140 for 3','And can I start an empty workout']
      :['Ти сьогодні в залі?','Так, через годину','Сьогодні новий рекорд: 140 на 3','А я можу почати пусте тренування'];
    const now=Date.now();
    [['d1',dm,ivan,tx[0],now-50*60000],['i1',ivan,dm,tx[1],now-40*60000],['i2',ivan,dm,tx[2],now-39*60000],['d2',dm,ivan,tx[3],now-20*60000]]
      .forEach(r=>W.DB.db.prepare('INSERT INTO messages (id,from_id,to_id,body,created_at) VALUES (?,?,?,?,?)').run(r[0],r[1].id,r[2].id,r[3],r[4]));
    const SIGN=`CL().token=${JSON.stringify(ivan.token)};CL().user={handle:'ivan',name:'Ivan'};ST.settings.theme=${JSON.stringify(theme)};`;
    const P=await boot({lang,seed:'none',state:SIGN,page:{deviceScaleFactor:2}});
    if(!P){console.log('SKIP: playwright is not installed here');process.exit(0)}
    await wire(P.page,W);
    const pg=P.page, at=`${lang} ${theme}`;
    await pg.evaluate(()=>applyTheme());
    await pg.evaluate(()=>openChat('dmytro'));
    await pg.waitForFunction(()=>CHAT&&CHAT.data&&document.querySelector('#chatv .clb'),null,{timeout:8000});
    await settle(pg);
    const shot=async n=>{if(process.env.SHOTS)await pg.screenshot({path:process.env.SHOTS+`/react-${n}-${lang}-${theme}.png`})};
    const row=id=>W.DB.db.prepare('SELECT emoji FROM reactions WHERE message_id=? AND user_id=?').get(id,ivan.id);

    /* 1. double tap */
    await pg.dblclick('#thread .clb[data-mid="d2"] .cl-txt');await settle(pg);
    const bar=await pg.evaluate(()=>{const b=document.querySelector('#clrx .cl-rxbar');if(!b)return null;const r=b.getBoundingClientRect();
      const m=document.querySelector('#thread .clb[data-mid="d2"]').getBoundingClientRect();
      return{n:b.querySelectorAll('.cl-rxe').length,emoji:[...b.querySelectorAll('.cl-rxe:not(.cl-rxmore)')].map(x=>x.textContent),
        inside:r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight,clear:r.bottom<=m.top+1||r.top>=m.bottom-1}});
    t(`${at}: a double tap on a message opens the bar: six emoji and +, inside the screen, not over the message`,()=>{
      ok(bar,'no bar');is(bar.n,7);is(bar.emoji,['❤️','👍','😂','💪','🔥','😮']);ok(bar.inside,'the bar is past the edge');ok(bar.clear,'the bar covers the message');
    });
    await shot('bar');

    /* 2. 🔥, on a slow network, while the live tick fetches the thread
       (regression: the tick's answer, fetched before the reaction arrived,
       took the badge off again) */
    SLOW.ms=1500;
    await pg.click('#clrx .cl-rxe[aria-label*="🔥"]');
    await pg.evaluate(()=>{CHAT.data.messages.push({id:'zz',mine:false,body:'.',at:Date.now()});chatTick()});
    await pg.waitForTimeout(600);
    const mid=await badge(pg,'d2');
    t(`${at}: a reaction on its way stays on the message while the thread is fetched again`,()=>{ok(mid,'the badge blinked out');is(mid.text,'🔥')});
    await pg.waitForTimeout(1400);SLOW.ms=0;await settle(pg);
    const b2=await badge(pg,'d2');
    t(`${at}: 🔥 from the bar is a badge on that message, marked as one's own, and the server keeps it`,()=>{
      ok(b2,'no badge');is(b2.text,'🔥');ok(b2.mine,'not marked as one\'s own');is(row('d2')&&row('d2').emoji,'🔥');
    });
    const closed=await pg.evaluate(()=>!document.getElementById('clrx'));
    t(`${at}: the bar closes after a pick`,()=>ok(closed));
    await shot('mine');

    /* 3. Dmytro, on his phone */
    await W.call('POST','messages/react',{id:'i2',emoji:'👍'},dm);
    await W.call('POST','messages/react',{id:'d2',emoji:'💪'},dm);
    await pg.waitForFunction(()=>document.querySelector('#thread .clb[data-mid="i2"] .cl-rxb'),null,{timeout:8000}).catch(()=>{});
    const b3=await badge(pg,'i2'), b3b=await badge(pg,'d2');
    t(`${at}: Dmytro's reaction from his phone shows in Ivan's open thread without a tap`,()=>{ok(b3,'no badge on Ivan\'s message');is(b3.text,'👍');ok(!b3.mine)});
    t(`${at}: two people on one message: both emoji and the count`,()=>{ok(b3b);is(b3b.text,'🔥💪2')});
    await shot('many');

    /* 4. press and hold, then + */
    const box=await (await pg.$('#thread .clb[data-mid="d1"]')).boundingBox();
    await pg.mouse.move(box.x+30,box.y+box.height/2);await pg.mouse.down();await pg.waitForTimeout(650);await pg.mouse.up();await settle(pg);
    const held=await pg.evaluate(()=>!!document.querySelector('#clrx .cl-rxbar'));
    t(`${at}: press and hold opens the bar`,()=>ok(held));
    await pg.click('#clrx .cl-rxmore');await settle(pg);
    const more=await pg.evaluate(()=>({bar:!!document.getElementById('clrx'),n:document.querySelectorAll('#scrim .cl-rxgrid .cl-rxe').length}));
    t(`${at}: + opens the full set as a sheet, and the bar is closed first`,()=>{ok(!more.bar,'the bar is still open under the sheet');ok(more.n>=30,'only '+more.n)});
    await pg.click('#scrim .cl-rxgrid .cl-rxe[aria-label*="🏆"]');await settle(pg);
    t(`${at}: a pick from the full set is the reaction`,()=>is((row('d1')||{}).emoji,'🏆'));

    /* 5. the same emoji again takes it back: 👍 from the bar, then 👍 (now marked) again */
    const pick=async e=>{await pg.dblclick('#thread .clb[data-mid="d1"] .cl-txt');await settle(pg);
      const on=await pg.evaluate(()=>[...document.querySelectorAll('#clrx .cl-rxe.on')].map(x=>x.textContent));
      await pg.click('#clrx .cl-rxe[aria-label*="'+e+'"]');await settle(pg);return on};
    await pick('👍');
    t(`${at}: a quick emoji replaces the one from the full set`,()=>is((row('d1')||{}).emoji,'👍'));
    const on=await pick('👍');
    t(`${at}: the bar marks the emoji already given`,()=>is(on,['👍']));
    t(`${at}: the same emoji again takes it back, kept on the server as ''`,()=>is((row('d1')||{}).emoji,''));
    const gone=await badge(pg,'d1');
    t(`${at}: and its badge is gone`,()=>is(gone,null));

    /* 6. who reacted */
    await pg.click('#thread .clb[data-mid="d2"] .cl-rxb');await settle(pg);
    const who=await pg.evaluate(()=>[...document.querySelectorAll('#scrim .k-row')].map(r=>({l:(r.querySelector('.k-label')||{}).textContent,
      e:(r.querySelector('.cl-rxone')||{}).textContent,btn:r.tagName==='BUTTON'})));
    t(`${at}: a tap on the badge lists who reacted, oldest first; only one's own row is a button`,()=>{
      is(who.map(x=>[x.l,x.e,x.btn]),[[lang==='en'?'You':'Ти','🔥',true],['Dmytro','💪',false]]);
    });
    await shot('who');
    await pg.click('#scrim button.k-row');await settle(pg);
    t(`${at}: one's own row there takes it back`,()=>is((row('d2')||{}).emoji,''));
    const left=await badge(pg,'d2');
    t(`${at}: Dmytro's stays`,()=>{ok(left);is(left.text,'💪');ok(!left.mine)});
    t(`${at}: no page errors`,()=>ok(P.clean(),P.errors.join(' ; ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
