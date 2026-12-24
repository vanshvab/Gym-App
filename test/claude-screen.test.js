/* OVERHUMAN — the Claude screen and the "allow Claude?" step, in the running app

   The server's answers are stood in (the Worker side, with the whole OAuth
   dance, is test/worker-mcp.test.js). Checked here: the address to paste and
   the list of connections, the consent step that Claude's sign-in opens as
   /?claude=<id> — who asks, where the answer goes, Allow sends the browser
   back where the server says — in both languages, at 320 px with nothing
   wider than the screen.

     node test/claude-screen.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const SIGNIN="CL().token='tok';CL().user={handle:'anna',name:'Anna'};";
(async()=>{
  for(const lang of ['en','uk']){
    let P;
    /* The server's answers below are stood in with page.route, and Playwright
       does not promise to route the requests of a page a service worker
       controls (the app's worker installs and claims the page a moment after
       boot). On a loaded CI runner one browser's /api/claude calls went past
       the stand-in to the test's file server and came back 404 — "The request
       did not go through (404)", "This request has expired" — three English
       cases red, the same file green alone (PR #188, job 156316813789,
       20 Dec). garmin-screen went red the same way on 14 Dec and has blocked
       the worker since, as api-errors, exercise-card and food-entry-edit do. */
    try{P=await boot({lang,seed:'lifter',clockRun:'2026-12-09T10:00:00',state:SIGNIN,page:{viewport:{width:320,height:640},hasTouch:true,isMobile:true,serviceWorkers:'block'}})}
    catch(e){console.log('boot failed: '+e.message);P=null}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), w=ms=>pg.waitForTimeout(ms);
    let GRANTS=[]; const calls=[], BASE=pg.url();
    /* What reached the file server instead of the stand-in: whatever the cause,
       the last case names it rather than leaving a 404 to be guessed at. */
    const leaked=[]; P.srv.on('request',q=>{if(/^\/api\/claude\//.test(q.url))leaked.push(q.method+' '+q.url)});
    await pg.route('**/api/claude/**',async route=>{
      const u=new URL(route.request().url()), p=u.pathname.replace('/api/claude/','');calls.push(route.request().method()+' '+p+' '+(route.request().postData()||''));
      const J=(o,s)=>route.fulfill({status:s||200,contentType:'application/json',body:JSON.stringify(o)});
      if(p==='grants')return J({url:'https://overhuman.app/mcp',grants:GRANTS});
      if(p==='request')return u.searchParams.get('id')==='dead'?J({error:'claude.expired'},410):J({client:'Claude',host:'claude.ai',local:false});
      if(p==='decide')return J({redirect:'https://claude.ai/api/mcp/auth_callback?code=c0de&state=s1'});
      return J({ok:true});
    });
    await pg.route('https://claude.ai/**',route=>route.fulfill({status:200,contentType:'text/html',body:'<p id="back">Claude</p>'}));
    const wide=()=>ev(()=>document.documentElement.scrollWidth>innerWidth+1);
    /* Waited for by what the screen shows, never by a number of ms: its
       answer comes from the server, and on a loaded machine 400 ms was not
       enough — the screen still said only "Claude" (the kit's wait line) and
       three cases failed in ship (11 Dec). The app clears its answer (CSTAT
       for the list, CASK for a request) as it asks and draws the moment the
       answer lands, so: that answer is back, and no wait line is left. */
    const loaded=v=>pg.waitForFunction(v=>{const k=document.querySelector('.k-screen');
      /* a top-level let is not on window */
      return Function('return '+v)()!=null&&!!k&&!k.querySelector('.k-wait')},v,{timeout:20000});
    /* A call the page makes after a tap, by the stand-in server's own log. */
    const called=async re=>{for(let i=0;i<300&&!calls.some(c=>re.test(c));i++)await w(50)};
    await t(lang+': the address to paste, the steps, read-only said; nothing connected yet',async()=>{
      GRANTS=[];await ev(()=>{NAV=[];TAB='me';claudeOpen()});await loaded('CSTAT');
      const s=await ev(()=>document.querySelector('.k-screen').innerText);
      ok(s.indexOf('https://overhuman.app/mcp')>=0,s);
      const opened=await ev(()=>{let u=null;const o=window.open;window.open=x=>{u=x;return null};claudeConnect();window.open=o;return u});
      eq(opened,'https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=OVERHUMAN&connectorUrl=https%3A%2F%2Foverhuman.app%2Fmcp','Claude\'s install link');ok(/Read only|Лише читання/.test(s),'read-only');ok(/Nothing connected|нічого не підключено/.test(s),'empty list');
      eq(await wide(),false,'wider than 320 px');
    });
    /* CI, 23 Dec (main, c5849ce): "no list". The screen was drawn before the old answer was cleared, so while the
       plan (billing/me) was still on its way the page showed the last visit's list with no wait line. Here the
       plan is held back; what the page shows until it comes must be the wait, never the old list.
       CI, 24 Dec (#517): any redraw of the app in that moment draws the new answer, which is already here. That is right,
       and it is told apart from the old one by its connection: last time there was none. */
    await t(lang+': opened again while the plan is slow: the wait line, not the list of last time',async()=>{
      let free;const held=new Promise(r=>{free=r});
      await pg.route('**/api/billing/me',async r=>{await held;await r.fulfill({status:200,contentType:'application/json',body:'{}'})});
      GRANTS=[{id:'g1',name:'Claude',since:Date.parse('2026-12-01T10:00:00Z'),used:null}];
      const seen=await ev(async()=>{CSTAT={url:'https://overhuman.app/mcp',grants:[]};NAV=[];TAB='me';claudeOpen();
        for(let i=0;i<200&&!CSTAT;i++)await new Promise(r=>setTimeout(r,25));
        const k=document.querySelector('.k-screen');return{answered:!!CSTAT,wait:!!k.querySelector('.k-wait')||!!k.querySelector('#c_list'),old:!!k.querySelector('#c_how')&&!k.querySelector('#c_list')}});
      free();
      eq(seen,{answered:true,wait:true,old:false});
      await pg.waitForFunction(()=>!!document.getElementById('c_list'),null,{timeout:20000});
      await pg.unroute('**/api/billing/me');
    });
    await t(lang+': a connection is listed and Disconnect asks first, then sends its id',async()=>{
      GRANTS=[{id:'g1',name:'Claude',since:Date.parse('2026-12-01T10:00:00Z'),used:null}];
      await ev(()=>claudeOpen());await loaded('CSTAT');
      ok(await ev(()=>!!document.getElementById('c_list')),'no list');
      await ev(()=>claudeRevokeAsk('g1'));await w(200);
      eq(calls.filter(c=>/^POST revoke/.test(c)).length,0,'revoked before asking');
      await pg.click('#scrim button.primary, #scrim .btn.danger, #scrim button:last-child');await called(/^POST revoke/);
      ok(calls.some(c=>/^POST revoke .*"g1"/.test(c)),calls.join('|'));
    });
    await t(lang+': Claude\'s sign-in opens the request: who asks, where it goes back, Allow sends the browser there',async()=>{
      await ev(()=>{history.replaceState(null,'','/?claude=abcdef0123456789');claudeBack()});await loaded('CASK');
      const s=await ev(()=>document.querySelector('.k-screen').innerText);
      ok(/Claude asks to read|Claude просить доступ/.test(s),s);ok(s.indexOf('claude.ai')>=0,'the host');
      eq(await ev(()=>location.search),'','the request id left in the address');
      eq(await wide(),false,'wider than 320 px');
      await pg.click('.k-screen button[onclick^="claudeDecide"][onclick$="true)"]');await called(/^POST decide/);
      ok(calls.some(c=>/^POST decide .*"allow":true/.test(c)),calls.join('|'));
      await pg.waitForURL(/claude\.ai\/api\/mcp\/auth_callback\?code=c0de/,{timeout:15000});
      await pg.goto(BASE,{waitUntil:'load'});await pg.waitForFunction(()=>typeof render==='function',null,{timeout:15000});
    });
    await t(lang+': an expired request says so instead of asking',async()=>{
      await ev(()=>{NAV=[{screen:'claude',params:{ask:'dead'}}];TAB='me';CASK=null;render()});await loaded('CASK');
      ok(/expired|застарів/.test(await ev(()=>document.querySelector('.k-screen').innerText)));
    });
    await t(lang+': every /api/claude call was answered by the stand-in, none reached the file server',async()=>{
      eq(await ev(()=>!!(navigator.serviceWorker&&navigator.serviceWorker.controller)),false,'a service worker controls the page');
      eq(leaked,[],'past the stand-in');ok(calls.length>=6,'the stand-in answered only '+calls.length+' calls: '+calls.join('|'));
    });
    await t(lang+': no page errors',async()=>{if(P.errors.length)throw new Error(P.errors.join(' | '))});
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
