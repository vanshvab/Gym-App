/* OVERHUMAN — a reply does not crush the message into a column of letters.

   Ivan, 15 Dec, a screenshot of the chat: his friend's «А я можу почати
   пусте тренування» drawn as a narrow column, «А я / мо / жу / по / чат…»,
   running down over the bubbles under it, the first line in an outlined
   pill. «Ой, коли я відповідаю на повідомлення».

   The cause: a message being swiped right (to answer it) took the class
   `sw` while it followed the finger, and `.sw` is the settings switch in
   index.html — a 51 x 31 pill with a white knob. The bubble became that
   pill and its words fell out of it a few letters at a time.

   Through the running app and the real Worker over the real schema
   (test/worker-harness.js), with a real pointer drag, on iPhone SE and 13,
   light and dark, English and Ukrainian, each bubble is measured:
     - mid-swipe, the message under the finger (the bug itself);
     - after the reply to a short text is sent, with its quote;
     - after the reply to a long message is sent;
     - a reply whose original has gone from the thread.
   In every one: no bubble's text box is narrower than three characters
   unless the text is that short, the words stay inside their bubble, and no
   two bubbles overlap.
   (Messages carry no photos: the server stores text only, so there is no
   photo bubble to measure.)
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
/* Every bubble against the three rules. A character is measured in the
   bubble's own font (the width of "м"), so "three characters" is three of
   them, whatever the screen. */
function measure(){
  const bad=[], bs=[...document.querySelectorAll('#thread .clb')];
  const rect=e=>e.getBoundingClientRect();
  bs.forEach(function(b){
    const tx=b.querySelector('.cl-txt'); if(!tx)return;
    const words=tx.textContent.trim();
    const probe=document.createElement('span'); probe.textContent='ммм';
    probe.style.cssText='position:absolute;visibility:hidden;white-space:nowrap';
    tx.appendChild(probe); const three=probe.getBoundingClientRect().width; probe.remove();
    const r=rect(tx), br=rect(b);
    if(words.length>3&&r.width<three-0.5)bad.push('a column of letters: «'+words.slice(0,20)+'» '+Math.round(r.width)+'px wide');
    if(r.bottom>br.bottom+0.5||r.right>br.right+0.5)bad.push('words out of their bubble: «'+words.slice(0,20)+'»');
  });
  /* No two bubbles share a pixel (a swiped one is only moved sideways). */
  const boxes=bs.map(b=>({txt:b.textContent.slice(0,16)}));
  const pos=bs.map(rect);
  for(let i=0;i<bs.length;i++)for(let j=i+1;j<bs.length;j++){
    const a=pos[i], c=pos[j];
    const tx=Math.min(a.bottom,c.bottom)-Math.max(a.top,c.top);
    if(tx>1&&Math.min(a.right,c.right)-Math.max(a.left,c.left)>1)bad.push('bubbles overlap: «'+boxes[i].txt+'» and «'+boxes[j].txt+'»');
  }
  /* and the words of one bubble never run over another */
  bs.forEach(function(b){const tx=b.querySelector('.cl-txt');if(!tx)return;const r=tx.getBoundingClientRect();
    bs.forEach(function(o){if(o===b)return;const c=o.getBoundingClientRect();
      if(Math.min(r.bottom,c.bottom)-Math.max(r.top,c.top)>1&&Math.min(r.right,c.right)-Math.max(r.left,c.left)>1)bad.push('words over another bubble: «'+tx.textContent.slice(0,16)+'»')})});
  return{bad:bad,n:bs.length};
}

const LONG={en:'I can start an empty workout and add the exercises as I go, or pick yesterday’s plan and swap the bench for dumbbells',
  uk:'Я можу почати пусте тренування й додавати вправи по ходу, або взяти вчорашній план і замінити жим на гантелі'};
const SHORT={en:'And can I start an empty workout',uk:'А я можу почати пусте тренування'};

(async function(){
  for(const lang of ['en','uk'])for(const theme of ['light','dark']){
    const W=await H.boot();
    const ivan=W.user('ivan','Ivan'), dm=W.user('dmytro','Dmytro');
    await W.call('POST','friends/request',{handle:'dmytro'},ivan);
    await W.call('POST','friends/respond',{handle:'ivan',accept:true},dm);
    const now=Date.now();
    [['d1',dm,ivan,lang==='en'?'Are you at the gym today?':'Ти сьогодні в залі?',now-50*60000],
     ['i1',ivan,dm,lang==='en'?'Yes, in an hour':'Так, через годину',now-40*60000],
     ['d2',dm,ivan,LONG[lang],now-20*60000],
     ['d3',dm,ivan,SHORT[lang],now-19*60000]]
      .forEach(r=>W.DB.db.prepare('INSERT INTO messages (id,from_id,to_id,body,created_at) VALUES (?,?,?,?,?)').run(r[0],r[1].id,r[2].id,r[3],r[4]));
    const SIGN=`CL().token=${JSON.stringify(ivan.token)};CL().user={handle:'ivan',name:'Ivan'};ST.settings.theme=${JSON.stringify(theme)};`;
    const P=await boot({lang,seed:'none',state:SIGN});
    if(!P){console.log('SKIP: playwright is not installed here');process.exit(0)}
    await wire(P.page,W);
    await P.page.evaluate(()=>applyTheme());
    const at=`${lang} ${theme}`;
    for(const [dn,w,h] of [['SE',375,667],['13',390,844]]){
      await P.page.setViewportSize({width:w,height:h});
      const tag=`${at} ${dn}`;
      await P.page.evaluate(()=>{CHAT=null;openChat('dmytro')});
      await P.page.waitForFunction(()=>CHAT&&CHAT.data&&document.querySelector('#chatv .clb'),null,{timeout:8000});
      await P.page.waitForTimeout(300);

      /* 1. mid-swipe: the finger still on the message, past the point where it becomes the reply */
      const swipe=async function(mid){
        const b=await P.page.$('#thread .clb[data-mid="'+mid+'"]'), box=await b.boundingBox();
        await P.page.mouse.move(box.x+20,box.y+box.height/2);await P.page.mouse.down();
        for(let i=1;i<=8;i++){await P.page.mouse.move(box.x+20+i*10,box.y+box.height/2);await P.page.waitForTimeout(10)}
        const m=await P.page.evaluate(measure);
        const armed=await P.page.evaluate(id=>document.querySelector('#thread .clb[data-mid="'+id+'"]').classList.contains('arm'),mid);
        await P.page.mouse.up();await P.page.waitForTimeout(250);
        return{m:m,armed:armed};
      };
      const s1=await swipe('d3');
      t(`${tag}: a reply does not crush the message into a column of letters — mid-swipe on a short message`,()=>{
        ok(s1.armed,'the drag never armed the reply — the swipe was not measured');ok(s1.m.n>=4,'only '+s1.m.n+' bubbles');is(s1.m.bad,[]);
      });
      const s2=await swipe('d2');
      t(`${tag}: a reply does not crush the message into a column of letters — mid-swipe on a long message`,()=>{ok(s2.armed);is(s2.m.bad,[])});

      /* 2. the reply to the long one, sent: the quote is in the bubble */
      await P.page.fill('#msg_in',lang==='en'?'Sure':'Так, звісно');
      await P.page.evaluate(()=>clSend());
      await P.page.waitForFunction(()=>!(CHAT.pending||[]).length,null,{timeout:8000});
      await P.page.waitForTimeout(200);
      const r2=await P.page.evaluate(measure);
      const q2=await P.page.evaluate(()=>document.querySelectorAll('#thread .cl-quote').length);
      t(`${tag}: a reply does not crush the message into a column of letters — the sent reply to a long message, with its quote`,()=>{ok(q2>=1,'no quote drawn');is(r2.bad,[])});

      /* 3. a reply to a short text, swiped and sent */
      await swipe('d3');
      await P.page.fill('#msg_in',lang==='en'?'Yes':'Так');
      await P.page.evaluate(()=>clSend());
      await P.page.waitForFunction(()=>!(CHAT.pending||[]).length,null,{timeout:8000});
      await P.page.waitForTimeout(200);
      const r3=await P.page.evaluate(measure);
      t(`${tag}: a reply does not crush the message into a column of letters — the sent reply to a short text`,()=>is(r3.bad,[]));

      /* 4. the original has gone from the thread: the quote still stands, and so does the layout */
      await P.page.evaluate(()=>{CHAT.data.messages=CHAT.data.messages.filter(x=>x.id!=='d2'&&x.id!=='d3');
        document.getElementById('thread').innerHTML=tr(chatThread())});
      const m4=await P.page.evaluate(measure);
      const q4=await P.page.evaluate(()=>document.querySelectorAll('#thread .cl-quote').length);
      t(`${tag}: a reply does not crush the message into a column of letters — a reply whose original is gone`,()=>{ok(q4>=1,'the quotes went with the originals');is(m4.bad,[])});
      if(process.env.SHOTS)await P.page.screenshot({path:process.env.SHOTS+`/reply-${lang}-${theme}-${dn}.png`});
      /* the server's thread back for the next screen */
      W.DB.db.prepare("DELETE FROM messages WHERE id NOT IN ('d1','i1','d2','d3')").run();
      await P.page.evaluate(()=>{CLREPLIES.length=0});
    }
    t(`${at}: no page errors`,()=>ok(P.clean(),P.errors.join(' ; ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
