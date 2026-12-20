/* OVERHUMAN — a reply keeps its quote when the next message arrives.

   The server keeps no reply_to yet, so the quote of a reply lives on this
   phone (ui/crew-look.js clSend). The open thread is asked again every 3
   seconds (chatTick, ui/pulse-ui.js) and, when anything changed, the server's
   copy replaced the phone's whole: the moment the friend's next message
   arrived, the quote on your reply was gone. chat-reply-bubble.test.js caught
   it on CI as a race (20 Dec, PR #202).

   Through the running app and the real Worker over the real schema
   (test/worker-harness.js): Ivan answers Dmytro's message with a reply, then
   Dmytro writes again and the tick runs — the quote is still on Ivan's reply,
   with Dmytro's words in it. And again a minute and more after sending, when
   the reply can no longer be matched by its words and only the copy already
   on screen has it. */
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

(async function(){
  for(const lang of ['en','uk']){
    const W=await H.boot();
    const ivan=W.user('ivan','Ivan'), dm=W.user('dmytro','Dmytro');
    await W.call('POST','friends/request',{handle:'dmytro'},ivan);
    await W.call('POST','friends/respond',{handle:'ivan',accept:true},dm);
    const ASK=lang==='en'?'Are you at the gym today?':'Ти сьогодні в залі?';  // cyr-ok the friend's message, as typed
    W.DB.db.prepare('INSERT INTO messages (id,from_id,to_id,body,created_at) VALUES (?,?,?,?,?)').run('d1',dm.id,ivan.id,ASK,Date.now()-10*60000);
    const SIGN=`CL().token=${JSON.stringify(ivan.token)};CL().user={handle:'ivan',name:'Ivan'};`;
    const P=await boot({lang,seed:'none',state:SIGN});
    if(!P){console.log('SKIP: playwright is not installed here');process.exit(0)}
    await wire(P.page,W);
    await P.page.evaluate(()=>{CHAT=null;openChat('dmytro')});
    await P.page.waitForFunction(()=>CHAT&&CHAT.data&&document.querySelector('#chatv .clb'),null,{timeout:8000});

    /* Ivan answers d1 with a reply. */
    await P.page.evaluate(()=>clReplyTo('d1'));
    await P.page.fill('#msg_in',lang==='en'?'Yes, in an hour':'Так, через годину');  // cyr-ok Ivan's answer, as typed
    await P.page.evaluate(()=>clSend());
    await P.page.waitForFunction(()=>!(CHAT.pending||[]).length,null,{timeout:8000});
    const quote=()=>P.page.evaluate(()=>[].map.call(document.querySelectorAll('#thread .cl-quote span'),e=>e.textContent));
    const sent=await quote();

    /* Dmytro writes again; the tick takes the server's copy. */
    const tick=async function(id,body){
      W.DB.db.prepare('INSERT INTO messages (id,from_id,to_id,body,created_at) VALUES (?,?,?,?,?)').run(id,dm.id,ivan.id,body,Date.now());
      return P.page.evaluate(async()=>{CHATBUSY=false;const was=CHAT.data;await chatTick();return CHAT.data!==was});
    };
    const took1=await tick('d2',lang==='en'?'See you there':'Побачимось там');  // cyr-ok the friend's message
    const next=await quote();
    /* A minute and more after sending: the words no longer match the send by time. */
    await P.page.evaluate(()=>{CLREPLIES.forEach(function(x){x.at-=5*60000})});
    const took2=await tick('d3',lang==='en'?'Bring chalk':'Візьми магнезію');  // cyr-ok the friend's message
    const later=await quote();

    t(`${lang}: the reply shows its quote when it is sent`,()=>is(sent,[ASK]));
    t(`${lang}: a reply keeps its quote when the next message arrives`,()=>{ok(took1,'the tick never took the server\'s copy, so nothing was tested');is(next,[ASK])});
    t(`${lang}: and still keeps it a minute and more later`,()=>{ok(took2,'the tick never took the server\'s copy');is(later,[ASK])});
    t(`${lang}: no page errors`,()=>ok(P.clean(),P.errors.join(' ; ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
