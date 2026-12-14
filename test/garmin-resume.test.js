/* OVERHUMAN — opening the app after it was closed on Garmin shows its status,
   not an endless spinner.

   The cause: the Garmin screen kept the server's answer only in the page's
   memory (GSTAT), and asked for it only from garminOpen(), the row that opens
   the screen. iOS stops the app in the background; the next start put the
   stack back (core/resume.js) and drew the screen with no answer and nobody
   asking, so the spinner turned for ever. Now the screen drawn with no answer
   asks once itself, and the answer is drawn with renderBg().

   Every reload is a real one (page.reload), as iOS killing the app is. The
   service worker is blocked so /api is answered by the route below and by
   nothing cached. The status replies have the shape worker/garmin.js sends
   (test/worker-garmin.test.js holds the Worker side).

     node test/garmin-resume.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
const SIGNIN="CL().token='tok';CL().user={handle:'anna',name:'Anna'};";
const CONNECTED={available:true,connected:{since:1,device:'Forerunner 965',lastPush:Date.parse('2026-12-14T08:40:00')},full:false,waitlist:null};

(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-14T10:00:00',state:SIGNIN,page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a);
  let STATUS=CONNECTED, CODE=200; const asked=[];
  await pg.route('**/api/**',async route=>{
    const u=new URL(route.request().url()), p=u.pathname;
    const J=(o,s)=>route.fulfill({status:s||200,contentType:'application/json',body:JSON.stringify(o)});
    if(p.endsWith('/integrations/garmin/status')){asked.push(p);return CODE===200?J(STATUS):J({error:'server'},CODE)}
    if(p.endsWith('/integrations/garmin/data'))return J({records:[],next:+u.searchParams.get('since')||0,more:false});
    return route.abort('failed');
  });
  const reload=async()=>{await pg.reload();await pg.waitForFunction(()=>typeof ST!=='undefined'&&typeof NAV!=='undefined'&&!!document.querySelector('#tabbar'));await pg.waitForTimeout(1200)};
  /* What is on screen, read by selector. */
  const look=()=>ev(()=>({nav:NAV.map(x=>x.screen),
    spinner:!!document.querySelector('#view .k-screen .k-wait'),
    connected:!!document.querySelector('#view #g_on'),
    retry:!!document.querySelector('#view button[onclick="garminOpen()"]')}));

  await t('opening the app after it was closed on Garmin shows its status, not an endless spinner',async()=>{
    await ev(()=>{if(SHEET)closeSheet();NAV=[];TAB='me';garminOpen()});await pg.waitForTimeout(600);
    const was=await look();
    eq([was.nav,was.connected,was.spinner],[['garmin'],true,false],'before');
    await ev(()=>document.dispatchEvent(new Event('visibilitychange')));
    asked.length=0;
    await reload();
    const now=await look();
    eq(now.nav,['garmin'],'the stack put back');
    eq(now.spinner,false,'the spinner is gone');
    eq(now.connected,true,'the Connected card');
    eq(asked.length,1,'the status asked once');
  });
  await t('the same, when the server fails: the error and Retry, not a spinner, and no asking in a loop',async()=>{
    CODE=500;asked.length=0;
    await reload();
    const now=await look();
    eq([now.nav,now.spinner,now.retry,now.connected],[['garmin'],false,true,false]);
    await pg.waitForTimeout(800);
    eq(asked.length,1,'the status asked once');
    CODE=200;
  });
  await t('Back from the Garmin screen put back returns to Me',async()=>{
    await reload();
    await ev(()=>navBack());await pg.waitForTimeout(400);
    eq(await ev(()=>[NAV.length,TAB]),[0,'me']);
  });
  if(P.errors&&P.errors.length)console.log('page errors: '+P.errors.join(' | '));
  console.log('\n'+pass+' passed, '+fail+' failed');
  await (P.close?P.close():P.browser&&P.browser.close());
  process.exit(fail?1:0);
})();
