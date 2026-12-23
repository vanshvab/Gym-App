/* OVERHUMAN — a reported message stays gone when an older refresh of the thread arrives.

   report-everywhere.test.js, 1 run in 24 (20 Dec): «the message is reported as
   a message, and leaves the thread at once: got [kjøp proteinet mitt] want []».
   The open thread is asked again every 3 seconds (chatTick, ui/pulse-ui.js).
   An ask that left before the report came back after the message had been
   taken out (safHideLocal) and put the server's older copy — the reported
   message in it — back on screen until the next tick.

   Through the running app and the real Worker over the real schema
   (test/worker-harness.js): the tick's request is answered by the server and its answer held on the way back, the
   message is reported the way the report sheet does it (POST /reports, then
   safHideLocal), the request is let go, and the message must stay gone — on
   screen and in the thread's data — and still be gone after the next tick. */
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

(async function(){
  for(const lang of ['en','uk']){
    const W=await H.boot();
    const ivan=W.user('ivan','Ivan'), dm=W.user('dmytro','Dmytro');
    await W.call('POST','friends/request',{handle:'dmytro'},ivan);
    await W.call('POST','friends/respond',{handle:'ivan',accept:true},dm);
    const now=Date.now();
    [['d1','see you at six',now-120000],['d2','kjøp proteinet mitt',now-60000]]
      .forEach(r=>W.DB.db.prepare('INSERT INTO messages (id,from_id,to_id,body,created_at) VALUES (?,?,?,?,?)').run(r[0],dm.id,ivan.id,r[1],r[2]));
    const SIGN=`CL().token=${JSON.stringify(ivan.token)};CL().user={handle:'ivan',name:'Ivan'};`;
    /* the Worker behind every /api call; a thread request can be held until let go */
    let hold=false, held=0, release=null;
    const gate=new Promise(r=>{release=r});
    const wire=async pg=>{
      await pg.route('**/api/**',async function(route){
        const q=route.request(), u=new URL(q.url());
        const init={method:q.method(),headers:q.headers()}, body=q.postData();
        if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
        /* the server answers at once (before the report); only the answer's way back is held */
        const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
        if(hold&&q.method()==='GET'&&/\/api\/messages$/.test(u.pathname)&&u.searchParams.get('with')){held++;await gate}
        const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
        await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
      });
    };
    const P=await boot({lang,seed:'none',state:SIGN,wire});
    if(!P){console.log('SKIP: playwright is not installed here');process.exit(0)}
    await P.page.evaluate(()=>{CHAT=null;openChat('dmytro')});
    await P.page.waitForFunction(()=>CHAT&&CHAT.data&&document.querySelector('#thread .clb[data-mid="d2"]'),null,{timeout:8000});

    /* the tick leaves, and is held */
    hold=true;
    await P.page.evaluate(()=>{CHATBUSY=false;window.__tick=chatTick()});
    for(let i=0;i<100&&!held;i++)await P.page.waitForTimeout(20);
    const wasHeld=held>0;
    /* the report, as safSend makes it */
    const rep=await P.page.evaluate(async()=>{
      const o={kind:'message',id:'d2',handle:'dmytro'};
      await api('reports',{method:'POST',body:{kind:o.kind,id:o.id,reason:'spam'}});
      safHideLocal(o);
      return CHAT.data.messages.map(m=>m.body);
    });
    /* the old answer arrives */
    hold=false; release();
    await P.page.evaluate(()=>window.__tick);
    const after=await P.page.evaluate(()=>({data:CHAT.data.messages.map(m=>m.body),dom:[].map.call(document.querySelectorAll('#thread .clb .cl-txt'),e=>e.textContent)}));
    /* and the next tick, asked after the report */
    await P.page.evaluate(async()=>{CHATBUSY=false;await chatTick()});
    const next=await P.page.evaluate(()=>CHAT.data.messages.map(m=>m.body));

    t(`${lang}: the tick's request was held while the message was reported`,()=>ok(wasHeld,'nothing was held, so the race was not staged'));
    t(`${lang}: the report takes the message out at once`,()=>is(rep,['see you at six']));
    t(`${lang}: a reported message stays gone when an older refresh of the thread arrives`,()=>{
      is(after.data,['see you at six'],'the thread\'s data');
      ok(!after.dom.some(x=>/kjøp/.test(x)),'the reported message is back on screen: '+JSON.stringify(after.dom));
    });
    t(`${lang}: and after the next tick`,()=>is(next,['see you at six']));
    t(`${lang}: no page errors`,()=>ok(P.clean(),P.errors.join(' ; ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
