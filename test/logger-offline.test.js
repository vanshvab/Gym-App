/* A workout logged with no network is never lost (VoC A2, 14 Dec: across 25 competitor apps a lost workout is the
   complaint that hurts most; claude/research/voc-2026-12-14-backlog.md).

   End to end, through the running app (test/probe.js), iPhone 13, English, signed in with sync on, two devices on
   one account. The account is a stand-in for worker/state.js shared by both devices: GET is the account's copy and
   its revision; a POST from the revision it was based on takes the next one, from an older one is 409 with the
   account's copy (as test/typing-survives.test.js has it). "No network" is the browser offline AND every /api call
   failing, so neither navigator.onLine nor a lucky request can carry the work:
     1. device A goes offline, starts the day's workout, logs every set of three exercises through the logger's own
        fields and ticks, edits a ticked set, deletes one, adds one, and finishes;
     2. the page is hidden (the phone locked), then killed, and the app opened again — still offline, from what
        the phone keeps (the service worker): the workout is there, every set as typed, the deleted one not;
     3. meanwhile device B, online, logs a workout of its own (the account moves on, so A's push meets a 409);
     4. A comes back online and syncs: the account holds both workouts, each once; B pulls and has A's workout
        with every set, once;
     5. a newer decision is never undone by an older copy: B deletes A's workout (a tombstone, rule 8), A — which
        still holds it — syncs, and the workout stays deleted everywhere.
   The expected sets are the ones this test types, written down before the app sees them.

     node test/logger-offline.test.js */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+(e&&e.message||e))}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const PAGE={viewport:{width:390,height:844},isMobile:true,hasTouch:true};
const WC_ANSWERED='ST.settings.warmCool=false;';

/* The account, shared by both devices. */
let acct={rev:0,enc:null,data:null,updated_at:''}, inflight=0;
const OFF=new Set();                       // the pages whose network is down
async function wire(page){
  await page.route('**/api/**',async route=>{
    if(OFF.has(page))return route.abort('internetdisconnected');
    inflight++;
    try{
      const req=route.request(), p=new URL(req.url()).pathname.replace(/^\/api\//,''), m=req.method();
      const J=(o,s)=>route.fulfill({status:s||200,contentType:'application/json',body:JSON.stringify(o)});
      if(p==='state'&&m==='GET')return await J(acct);
      if(p==='state'&&m==='POST'){
        const b=JSON.parse(req.postData()||'{}');
        if((b.base||0)!==acct.rev)return await J({error:'conflict',rev:acct.rev,enc:acct.enc,data:acct.data,updated_at:acct.updated_at},409);
        acct={rev:acct.rev+1,enc:b.enc,data:b.data,updated_at:new Date().toISOString()};
        return await J({rev:acct.rev,updated_at:acct.updated_at});
      }
      if(p==='pulse')return await J({requests:0,unread:0,invites:0,last:null});
      /* The account is an adult on record, as worker/age.js answers for one (GET /api/age):
         an account that never answered would put the age question over the logger. */
      if(p==='age'&&m==='GET')return await J({decl:true,born:1990,bday:null,at:1});
      return await J({});
    }finally{inflight--}
  });
}
const signIn=page=>page.evaluate(()=>{CL().token='t';CL().user={id:1,email:'lifter@example.com',handle:'lifter'};
  CL().consent={sync:{granted:true,at:Date.now(),v:'1'}};save()});
async function quiet(page){
  for(let i=0;i<200;i++){
    if(!inflight&&!(await page.evaluate(()=>!!(SYNCING||(typeof PULSEBUSY!=='undefined'&&PULSEBUSY)))))return;
    await page.waitForTimeout(50);
  }
  throw new Error('the sync never went quiet');
}
async function sync(page,pull){await page.evaluate(p=>syncNow(p),!!pull);await quiet(page);await page.evaluate(()=>syncNow(false));await quiet(page)}
async function offline(page,on){
  if(on)OFF.add(page);else OFF.delete(page);
  await page.context().setOffline(on);
}
/* A workout as the account and the devices hold it: its id and its sets [exercise, kg, reps]. */
const sets=s=>s.entries.flatMap(e=>e.sets.filter(x=>x.done!==false).map(x=>[e.exId,+x.w,+x.reps]));

(async()=>{
  /* The warm-up / cool-down question (ui/screen-train.js wcAsk) is asked once, at a first start; this
     lifter answered it long ago, so the logger is not under its sheet. */
  const A=await boot({lang:'en',seed:'lifter',page:PAGE,state:WC_ANSWERED});
  if(!A){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  let B=null;
  try{
    const pa=A.page;
    await wire(pa);await signIn(pa);await sync(pa,false);
    must(acct.rev>0,'device A never seeded the account, so nothing here tests the sync');
    /* Device A is installed: the page is controlled by the service worker, so it can open with no network. */
    await pa.evaluate(()=>Promise.race([navigator.serviceWorker?navigator.serviceWorker.ready:null,new Promise(r=>setTimeout(r,60000))]));   // never an endless wait (CI, 14 Dec)
    await pa.reload({waitUntil:'load'});await pa.waitForTimeout(500);
    must(await pa.evaluate(()=>!!(navigator.serviceWorker&&navigator.serviceWorker.controller)),'the service worker does not control the page, so "open the app offline" cannot be tested');
    const before=await pa.evaluate(()=>ST.sessions.map(s=>s.id));

    /* 1. offline: start, log, edit, delete, add, finish */
    await offline(pa,true);
    const day=await pa.evaluate(()=>{const m=ST.mesos.find(x=>x.id===ST.activeMeso)||ST.mesos[0];
      /* a day of the plan not yet logged, so the start opens the logger and asks nothing */
      let w=1,d=0;outer:for(w=1;w<=(m.weeks||6);w++)for(d=0;d<m.days.length;d++)if(!dayDone(m,w,d))break outer;
      startDay(m.id,d,w);if(!ST.draft)return{n:0,why:'no draft after startDay('+d+','+w+')'};return{n:ST.draft&&ST.draft.entries.length,screen:(NAV[NAV.length-1]||{}).screen,ex:ST.draft.entries.map(e=>e.exId)}});
    must(day.n>=3&&day.screen==='log','the day did not open in the logger: '+JSON.stringify(day));
    const want=[];
    const type=async(sel,v)=>{await pa.click(sel);await pa.fill(sel,'');await pa.type(sel,String(v))};
    const log=async(ei,si,w,r)=>{
      await type('#sw_'+ei+'_'+si,w);await type('#sr_'+ei+'_'+si,r);
      await pa.locator('#sw_'+ei+'_'+si).locator('xpath=ancestor::div[contains(@class,"setrow")]').locator('button.ck').click();
    };
    for(let ei=0;ei<3;ei++)for(let si=0;si<2;si++){const w=40+10*ei+2.5*si,r=10-si;await log(ei,si,w,r);want.push([day.ex[ei],w,r])}
    /* the ticked first set of the first exercise, typed over: 40 → 42.5 */
    await type('#sw_0_0',42.5);await pa.keyboard.press('Tab');want[0]=[day.ex[0],42.5,10];
    /* the second set of the second exercise deleted (the swipe's own call) */
    await pa.evaluate(()=>{rmSet(1,1);render()});want.splice(3,1);
    /* a third set on the third exercise */
    await pa.evaluate(()=>{addSet(2);render()});await log(2,2,62.5,6);want.push([day.ex[2],62.5,6]);
    const drafted=await pa.evaluate(()=>ST.draft.entries.flatMap(e=>e.sets.filter(s=>s.done).map(s=>[e.exId,+s.w,+s.reps])));
    await t('offline, the logger holds every set as typed, the edit, without the deleted one',()=>{
      const key=a=>a.map(x=>x.join(':')).sort();
      is(key(drafted),key(want),'ticked sets in the draft');
    });
    /* killed in the middle of the workout, offline: the open workout comes back as it was */
    await pa.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'hidden'});
      document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('pagehide'))});
    {const u=pa.url();await pa.goto('about:blank');let up=true;
     try{await pa.goto(u,{waitUntil:'load',timeout:30000});await pa.waitForTimeout(800)}catch(e){up=false}
     const mid=up?await pa.evaluate(()=>ST.draft?ST.draft.entries.flatMap(e=>e.sets.filter(s=>s.done).map(s=>[e.exId,+s.w,+s.reps])):null):null;
     await t('killed mid-workout with no network: the open workout comes back with every ticked set',()=>{
       ok(up,'the app did not open offline');ok(mid,'the open workout is gone');
       const key=a=>a.map(x=>x.join(':')).sort();is(key(mid),key(want));
     });
     if(!mid)throw new Error('cannot go on without the open workout');}
    await pa.evaluate(()=>{finishPrompt();render()});
    await pa.evaluate(()=>{finishSession(false)});
    const sess=await pa.evaluate(b=>{const s=ST.sessions.find(x=>!b.includes(x.id));return s?{id:s.id,sets:s.entries.flatMap(e=>e.sets.map(x=>[e.exId,+x.w,+x.reps]))}:null},before);
    await t('offline, the finished workout is a session with exactly those sets',()=>{
      ok(sess,'no new session after finishing');
      const key=a=>a.map(x=>x.join(':')).sort();
      is(key(sess.sets),key(want));
    });

    /* 2. the phone locks, the app is killed, and opened again — still offline */
    await pa.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'hidden'});
      document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('pagehide'))});
    /* killed: the document and everything in its memory go; the page is opened again from the address
       (probe's browser gives one page per context, so the same tab loads it afresh — nothing survives in JS) */
    const url=pa.url(), pa2=pa;
    let opened=true;
    try{await pa2.evaluate(()=>{window.__alive=1});await pa2.goto('about:blank');await pa2.goto(url,{waitUntil:'load',timeout:30000});must(!(await pa2.evaluate(()=>window.__alive)),'the page was not really reopened');await pa2.waitForTimeout(800)}catch(e){opened=false}
    const back=opened?await pa2.evaluate(id=>{const s=(typeof ST!=='undefined'?ST.sessions:[]).filter(x=>x.id===id);
      return{n:s.length,sets:s[0]?s[0].entries.flatMap(e=>e.sets.map(x=>[e.exId,+x.w,+x.reps])):[],draft:!!ST.draft}},sess&&sess.id):null;
    await t('killed and opened again with no network: the app opens and the workout is there, once, every set',()=>{
      ok(opened,'the app did not open offline');
      is(back.n,1,'copies of the workout');
      const key=a=>a.map(x=>x.join(':')).sort();
      is(key(back.sets),key(want));
      ok(!back.draft,'a draft is still open after finishing');
    });

    /* 3. device B, online, logs a workout of its own: the account moves on */
    B=await boot({lang:'en',seed:'lifter',page:PAGE,state:WC_ANSWERED});
    const pb=B.page;await wire(pb);await signIn(pb);
    await sync(pb,true);
    const bSess=await pb.evaluate(()=>{const m=ST.mesos.find(x=>x.id===ST.activeMeso)||ST.mesos[0];
      let w=1,d=0;outer:for(w=1;w<=(m.weeks||6);w++)for(d=0;d<m.days.length;d++)if(!dayDone(m,w,d))break outer;
      startDay(m.id,d,w);ST.draft.entries.forEach(e=>e.sets.forEach(s=>{s.w=50;s.reps=8;s.done=true}));save();
      finishSession(false);return ST.sessions[ST.sessions.length-1].id});
    await sync(pb,false);
    const revB=acct.rev;

    /* 4. A back online: its push meets a 409, merges, pushes */
    /* The network comes back with the app open in the hand: nobody taps anything, the app sends by itself. */
    await offline(pa2,false);
    for(let i=0;i<40&&acct.rev<=revB;i++)await pa2.waitForTimeout(250);
    await quiet(pa2);
    await t('back online with the app open, device A sends the offline workout by itself within 10 s',()=>{
      ok(acct.rev>revB,'nothing was sent after the network came back (account still at '+acct.rev+')');
    });
    await sync(pa2,true);
    await sync(pb,true);
    const onB=await pb.evaluate(ids=>ids.map(id=>{const s=ST.sessions.filter(x=>x.id===id);
      return{n:s.length,sets:s[0]?s[0].entries.flatMap(e=>e.sets.map(x=>[e.exId,+x.w,+x.reps])):[]}}),[sess.id,bSess]);
    const onA=await pa2.evaluate(ids=>ids.map(id=>ST.sessions.filter(x=>x.id===id).length),[sess.id,bSess]);
    await t('on the other device the offline workout is there once, every set; both devices hold both workouts once',()=>{
      is(onB.map(x=>x.n),[1,1],'device B: copies of A\'s workout, of B\'s');
      const key=a=>a.map(x=>x.join(':')).sort();
      is(key(onB[0].sets),key(want),'A\'s sets on device B');
      is(onA,[1,1],'device A: copies of A\'s workout, of B\'s');
    });

    /* 4b. The signal drops while the phone still thinks it is online (a gym's Wi-Fi with no internet): the
       sync fails, and is tried again by itself once the line works — nobody taps. */
    OFF.add(pa2);
    const revFlaky=acct.rev;
    await pa2.evaluate(()=>{ST.settings.place='Gym with bad Wi-Fi';save();return syncNow(false)});
    /* the save's own scheduled sync (4 s) fails on the dead line too, so only a retry can send it now */
    await pa2.waitForTimeout(5000);await quiet(pa2);
    must(acct.rev===revFlaky,'something reached the account through a dead line');
    OFF.delete(pa2);
    for(let i=0;i<100&&acct.rev<=revFlaky;i++)await pa2.waitForTimeout(250);
    await quiet(pa2);
    await t('a sync that failed on a dead line while "online" is tried again by itself (within 25 s)',()=>{
      ok(acct.rev>revFlaky,'nothing was sent again after the line came back (account still at '+acct.rev+')');
    });
    /* 5. B deletes A's workout (newer). A, offline meanwhile, changes something of its own, so when it comes
       back its push carries the whole state it holds — the workout included — meets the 409 and merges. */
    await offline(pa2,true);
    await pa2.evaluate(()=>{ST.settings.place='Voss gym';save()});
    await pb.evaluate(id=>{dropRec('sess',id);ST.sessions=ST.sessions.filter(s=>s.id!==id);save()},sess.id);
    await sync(pb,false);
    const revDel=acct.rev;
    await offline(pa2,false);await sync(pa2,false);await sync(pa2,true);await sync(pb,true);
    await t('device A, back online with a change of its own, did push (so the merge really ran)',()=>{ok(acct.rev>revDel,'account still at '+acct.rev)});
    const gone=[await pa2.evaluate(id=>ST.sessions.filter(x=>x.id===id).length,sess.id),await pb.evaluate(id=>ST.sessions.filter(x=>x.id===id).length,sess.id)];
    await t('a newer deletion is not undone by the device that still held the workout',()=>{is(gone,[0,0],'copies on A, on B')});
    await t('no page errors on either device',()=>{ok(A.clean()&&B.clean(),A.errors.concat(B.errors).slice(0,3).join(' | '))});
  }catch(e){fail++;console.log('FAIL the run: '+(e&&e.stack||e))}
  finally{await A.close();if(B)await B.close()}
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
