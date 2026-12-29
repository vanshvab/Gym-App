/* OVERHUMAN — "show where I am" in the app (ui/live-share.js, data/live.js), end to end: the real app (test/probe.js)
   against the real Worker over the real schema (test/worker-harness.js), its LIVE_TEST switch on as LIVE_UI is here.

     1. off by default: the row before Start says Off, and Start sends nothing;
     2. turning it on asks the confirmed wording once, and its yes is kept with its version on the server;
     3. a tap on a person or an address is the server's list (live/picks), so another phone of mine has the same;
     4. Start with it on shows it to the people picked, the fixes go in a batch, Finish says Done to them;
     5. not one position is written to this phone's state or storage, before or after;
     6. Stop in the running workout ends it for them at once, with "stopped", while the workout runs on.

     node test/live-share.test.js                                          */
const H=require('./worker-harness.js');
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function ok(c,m){if(!c)throw new Error(m||'not true')}
async function wire(page,W){
  await page.route('**/api/**',async function(route){
    const q=route.request(), u=new URL(q.url());
    const init={method:q.method(),headers:q.headers()}; const body=q.postData(); if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}
const SIGNIN=(u,extra)=>`CL().token=${JSON.stringify(u.token)};CL().user={id:${JSON.stringify(u.id)},handle:${JSON.stringify(u.handle)},name:${JSON.stringify(u.name||u.handle)}};`+(extra||'');
(async()=>{
  const box=[];
  const net=async(url,init)=>{if(String(url)==='https://api.resend.com/emails'){box.push(JSON.parse(init.body));return new Response(JSON.stringify({id:'4ef9a417-02e9-4d39-ad75-9611e0fcc33c'}),{status:200,headers:{'content-type':'application/json'}})}throw new Error('network unavailable in tests')};
  const W=await H.boot({env:{RESEND_API_KEY:'re_test',MAIL_FROM:'OVERHUMAN <no-reply@overhuman.app>',LIVE_TEST:1},net:net});
  const ivan=W.user('ivan','Ivan'), olia=W.user('olia','Olia'); ivan.name='Ivan'; olia.name='Olia';
  await W.call('POST','friends/request',{handle:'olia'},ivan); await W.call('POST','friends/respond',{handle:'ivan',accept:true},olia);
  await W.call('POST','family/create',{},ivan);
  await W.call('POST','family/invite',{handle:'olia'},ivan); {const r=await W.call('GET','family',undefined,olia); await W.call('POST','family/respond',{id:r.data.incoming[0].id,accept:true},olia)}
  const see=async()=>((await W.call('GET','live',undefined,olia)).data.them||[]).find(x=>x.handle==='ivan')||null;
  let A;
  try{
    A=await boot({lang:'en',seed:'lifter',state:SIGNIN(ivan,'LIVE_UI=true;'),wire:pg=>wire(pg,W),page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}});
    const ev=(f,a)=>A.page.evaluate(f,a), settle=ms=>A.page.waitForTimeout(ms||500);
    const ready=async()=>{await ev(()=>{if(SHEET)closeSheet();NAV=[];TAB='train';go('cready',{k:'run'})});await settle(700);await ev(()=>render());await settle(300)};
    const stored=()=>ev(()=>JSON.stringify(localStorage)+JSON.stringify(ST));
    await ev(()=>{NAV=[];TAB='me';go('family')}); await settle(900);     // the family arrives on this phone

    await t('off by default: the row before Start says Off, and Start shows nothing to anyone',async()=>{
      await ready();
      is(await ev(()=>{const r=document.querySelector('#lv_row .k-sub');return r&&r.textContent}),'Off');
      await ev(()=>liveGo('run')); await settle(400);
      is(await see(),null); is(await ev(()=>liveSharing()),false);
    });
    await t('on asks the confirmed wording once; its yes goes to the server with its version',async()=>{
      await ev(()=>go('liveSet')); await settle(500);
      await A.page.click('.swrow'); await settle(400);
      ok(await ev(()=>!!SHEET&&document.querySelector('#scrim').textContent.indexOf('72 hours')>=0),'no wording with 72 hours');
      await A.page.click('#scrim .k-btn.primary'); await settle(900);
      const c=(await W.call('GET','consents',undefined,ivan)).data.live; is([c.granted,c.v],[true,'1']);
      is(await ev(()=>viewOf('live.on','0')),'1');
    });
    await t('a tap on a person is the server\'s list of who sees it, not this phone\'s',async()=>{
      await A.page.click('[role="checkbox"]'); await settle(700);
      is((await W.call('GET','live/contacts',undefined,ivan)).data.picks.to,['olia']);
      await ready();
      is(await ev(()=>document.querySelector('#lv_row .k-sub').textContent),'1 person sees it');
    });
    await t('Start shows it to the person picked; the fixes go in a batch; Finish says done',async()=>{
      await ev(()=>liveGo('run')); await settle(500);
      let x=await see(); ok(x&&x.state==='live','not live for Olia'); is(x.sport,'run');
      await ev(()=>{const n=Date.now();for(let i=0;i<4;i++)liveFix({t:n+i*11000,lat:59.91+i*0.002,lon:10.75},i*0.1,i*20);LV.last=0;liveFix({t:n+50000,lat:59.916,lon:10.75},0.6,120)});
      await settle(600);
      x=await see(); ok(x.pts.length>=2,'points did not arrive: '+JSON.stringify(x.pts)); is(x.km,0.6);
      await ev(()=>liveEnd(true)); await settle(500);
      x=await see(); is(x.state,'done'); is(x.pts,undefined);
    });
    await t('no position is ever written to this phone\'s state or storage',async()=>{
      const s=await stored(); ok(s.indexOf('59.916')<0&&s.indexOf('59.912')<0,'a place in the state');
    });
    await t('Stop in the running workout: "stopped" for them at once, the workout runs on',async()=>{
      await ev(()=>liveGo('ride')); await settle(500); is((await see()).state,'live');
      const html=await ev(()=>liveRunRow()); ok(/lv_stop/.test(html),'no Stop beside the running workout');
      await ev(()=>liveEnd(false)); await settle(400);
      is((await see()).state,'stopped'); is(await ev(()=>liveRunRow()),'');
    });
    await t('no page errors',async()=>{is(A.errors,[])});
  }finally{if(A)await A.close()}
  console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL crash: '+e.stack);console.log('\n0 passed, 1 failed');process.exit(1)});
