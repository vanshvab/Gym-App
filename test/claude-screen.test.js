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
/* What the server leaves for the app, made by the server's own check (worker/mcp-write.js), so the two sides cannot
   drift apart. at: 9 Dec 08:30 on the phone's clock. */
const AT="new Date('2026-12-09T08:30:00').getTime()";
async function changes(){
  const {WRITE_TOOLS}=await import('../worker/mcp-write.js'), st={water:{on:true},customEx:[]};
  const mk=(n,i,a)=>{const x=WRITE_TOOLS.find(q=>q.name===n);return{id:String(i).repeat(24),kind:x.kind,body:JSON.parse(JSON.stringify(x.check(st,a)))}};
  return[mk('log_food',1,{date:'2026-12-09',name:'Omelette',grams:250,kcal:400,protein_g:30,fat_g:28}),
    mk('log_water',2,{date:'2026-12-08',ml:330}),mk('log_weight',3,{date:'2026-12-08',kg:81.24}),
    mk('log_workout',4,{date:'2026-12-08',time:'18:15',name:'Push',duration_min:50,exercises:[{exercise_id:'s_bench_press',sets:[{kg:60,reps:10,warmup:true},{kg:100,reps:5,rir:1}]}]}),
    mk('create_program',5,{name:'Two days',weeks:5,start_rir:3,end_rir:1,days:[{name:'A',exercises:[{exercise_id:'s_bench_press',sets:3,rep_low:6,rep_high:8,rest_seconds:150}]},{name:'B',exercises:[{exercise_id:'s_barbell_row',sets:4,rep_low:8,rep_high:10}]}]})];
}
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
    let GRANTS=[], WAIT=[]; const calls=[], BASE=pg.url();
    /* What reached the file server instead of the stand-in: whatever the cause,
       the last case names it rather than leaving a 404 to be guessed at. */
    const leaked=[]; P.srv.on('request',q=>{if(/^\/api\/claude\//.test(q.url))leaked.push(q.method+' '+q.url)});
    await pg.route('**/api/claude/**',async route=>{
      const u=new URL(route.request().url()), p=u.pathname.replace('/api/claude/','');calls.push(route.request().method()+' '+p+' '+(route.request().postData()||''));
      const J=(o,s)=>route.fulfill({status:s||200,contentType:'application/json',body:JSON.stringify(o)});
      if(p==='grants')return J({url:'https://overhuman.app/mcp',grants:GRANTS});
      if(p==='request')return u.searchParams.get('id')==='dead'?J({error:'claude.expired'},410):J({client:'Claude',host:'claude.ai',local:false});
      if(p==='decide')return J({redirect:'https://claude.ai/api/mcp/auth_callback?code=c0de&state=s1'});
      if(p==='changes'&&route.request().method()==='GET')return J({changes:WAIT});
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
      eq(opened,'https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=OVERHUMAN&connectorUrl=https%3A%2F%2Foverhuman.app%2Fmcp','Claude\'s install link');ok(/only if you allow changes|лише якщо дозволити зміни/.test(s),'read-only');ok(/Nothing connected|нічого не підключено/.test(s),'empty list');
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
      ok(/Claude asks for access|Claude просить доступ/.test(s),s);ok(s.indexOf('claude.ai')>=0,'the host');
      eq(await ev(()=>location.search),'','the request id left in the address');
      eq(await wide(),false,'wider than 320 px');
      for(const k of ['seeTrainS','seeFoodS','seeBodyS','seeRecS','seeTipsS','never','canFoot']){const w=await ev(k=>window.t('claude.'+k),k);ok(s.indexOf(w)>=0,'not said: '+w)}
      eq(await ev(()=>[...document.querySelectorAll('.k-screen .k-label,.k-screen .k-sub')].filter(x=>x.scrollWidth>x.clientWidth+1).map(x=>x.textContent)),[],'a line of the consent cut short');
      eq(await ev(()=>document.querySelector('.k-screen [role=switch]').getAttribute('aria-checked')),'false','changes allowed before the person said so');
      await pg.click('.k-screen [role=switch]');eq(await ev(()=>document.querySelector('.k-screen [role=switch]').getAttribute('aria-checked')),'true');
      await pg.click('.k-screen button[onclick^="claudeDecide"][onclick$="true)"]');await called(/^POST decide/);
      ok(calls.some(c=>/^POST decide .*"write":true,"cycle":false,"terms":2/.test(c)),calls.join('|'));
      ok(calls.some(c=>/^POST decide .*"allow":true/.test(c)),calls.join('|'));
      await pg.waitForURL(/claude\.ai\/api\/mcp\/auth_callback\?code=c0de/,{timeout:15000});
      await pg.goto(BASE,{waitUntil:'load'});await pg.waitForFunction(()=>typeof render==='function',null,{timeout:15000});
    });
    await t(lang+': an expired request says so instead of asking',async()=>{
      await ev(()=>{NAV=[{screen:'claude',params:{ask:'dead'}}];TAB='me';CASK=null;render()});await loaded('CASK');
      ok(/expired|застарів/.test(await ev(()=>document.querySelector('.k-screen').innerText)));
    });
    /* 27 Dec: what Claude sent goes in through the app's own functions, once, and each can be taken back. */
    await t(lang+': the changes that wait are put in once, listed, and Undo takes each back',async()=>{
      WAIT=(await changes()).map(c=>Object.assign(c,{at:0}));const at=await ev(a=>eval(a),AT);WAIT.forEach(c=>{c.at=at});
      const see=()=>ev(()=>({food:ST.food.log.filter(f=>f.name==='Omelette').map(f=>[f.date,f.t,f.g,f.per.kcal,f.per.p,f.per.c]),water:waterOf('2026-12-08'),bw:(ST.profile.bw.find(b=>b.date==='2026-12-08')||{}).kg||null,
        sess:ST.sessions.filter(s=>s.dayName==='Push').map(s=>[s.date,new Date(s.started).getHours()*60+new Date(s.started).getMinutes(),s.durationMin,s.entries[0].sets.map(x=>[x.w,x.reps,x.rir,x.warm])]),
        prog:ST.mesos.filter(m=>m.name==='Two days').map(m=>[m.active,m.weeks,m.startRIR,m.endRIR,m.days.map(d=>[d.name,d.slots[0].exId,d.slots[0].ws[0],d.slots[0].repLow,d.slots[0].repHigh,d.slots[0].rest])]),on:(ST.mesos.find(m=>m.active)||{}).id}));
      await ev(()=>{setWaterOn(true);CL().rev=1;addBW(80.5,'2026-12-08')});
      const was=await see();
      calls.length=0;await ev(()=>claudeTake({claude:5,advice:true}));
      const now=await see();
      eq(now.food,[['2026-12-09',510,250,160,12,null]]);eq(now.water-was.water,330);eq([was.bw,now.bw],[80.5,81.2]);
      eq(now.sess,[['2026-12-08',18*60+15,50,[[60,10,'',true],[100,5,1,false]]]]);
      eq(now.prog,[[false,5,3,1,[['A','s_bench_press',3,6,8,150],['B','s_barbell_row',4,8,10,null]]]]);eq(now.on,was.on,'the program that is on');
      const said=calls.find(c=>/^POST changes/.test(c));eq(JSON.parse(said.slice(said.indexOf('{'))),{done:WAIT.map(c=>c.id),no:[]});
      ok(calls.some(c=>/^POST advice \{"notes":\[\{"k":/.test(c)),'no advice sent: '+calls.join('|').slice(0,300));
      await ev(()=>claudeTake({claude:5}));eq(await see(),now,'put in twice');
      await ev(()=>claudeOpen());await loaded('CSTAT');
      eq(await ev(()=>document.querySelectorAll('.k-screen [onclick^="claudeUndoAsk"]').length),5);eq(await wide(),false,'wider than 320 px');
      for(let i=5;i>0;i--){await pg.click('.k-screen [onclick^="claudeUndoAsk"]');await pg.click('#scrim .btn.danger');await pg.waitForFunction(n=>document.querySelectorAll('.k-screen [onclick^="claudeUndoAsk"]').length===n,i-1)}
      eq(await see(),was,'after undoing all');
      await ev(()=>claudeTake({claude:5}));eq(await see(),was,'an undone change came back');
      WAIT=[];
    });
    /* Ivan, 27 Dec, of the cycle: the person decides. */
    await t(lang+': the cycle is asked only of who tracks one, off at first; kept on the phone alone it cannot be allowed',async()=>{
      const open=()=>ev(()=>{NAV=[{screen:'claude',params:{ask:'abcdef0123456789'}}];TAB='me';CASK=null;render()}).then(()=>loaded('CASK'));
      const sw=()=>ev(()=>[...document.querySelectorAll('.k-screen [role=switch]')].map(x=>x.getAttribute('aria-checked')));
      await open();eq(await sw(),['false'],'no cycle tracked');
      await ev(()=>{CL().consent=Object.assign({},CL().consent,{sync:{granted:true},cycle:{granted:false}});PRIV=Object.assign(pblank(),{cycle:{has:true,asked:'2026-12-01'}})});
      await open();eq(await sw(),['false'],'on this phone only');ok(await ev(()=>document.querySelector('.k-screen').innerText.indexOf(t('claude.cyclePhone'))>=0),'why not is not said');
      await ev(()=>{CL().consent.cycle={granted:true};ST.cycle={has:{has:true,at:1},ask:null,periods:[],days:[]}});
      await open();eq(await sw(),['false','false']);ok(await ev(()=>document.querySelector('.k-screen').innerText.indexOf(t('claude.cycleFoot'))>=0),'what the dates can show');
      await pg.click('.k-screen [role=switch][onclick^="claudeAskCycle"]');eq(await sw(),['false','true']);eq(await wide(),false,'wider than 320 px');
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
