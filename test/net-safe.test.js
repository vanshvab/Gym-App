/* OVERHUMAN — a reply that is not JSON is never parsed as JSON, and the
   barcode scanner works offline

   What the night crash test saw: offline → Food → Add food → Escape →
   a category → Escape → Barcode, and the page threw "Unexpected token '<'".
   The service worker answered the scanner's worker script, not cached, with
   index.html, and the worker ran HTML as code. The same class of fault waits
   wherever a reply is read with res.json() without asking what it is: a 404
   page, a captive Wi-Fi portal.

   Checked here, through the running app with its service worker in control:
   jsonFetch/api on an HTML page, a 404 page, no network; Open Food Facts
   answering HTML to a barcode lookup; offline, an uncached script gets a
   network error while a page load still gets the app; offline, the scanner's
   worker loads from the cache and reads the real King Oscar barcode photo
   (test/fixtures/labels) as 7027110111870.

     node test/net-safe.test.js
*/
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
const PHOTO=fs.readFileSync(path.join(__dirname,'fixtures','labels','king-oscar-tuna-7027110111870.jpg')).toString('base64');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',
    wire:pg=>pg.route(/example-html\.openfoodfacts\.org/,r=>r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><html><body>Wi-Fi login</body></html>'}))})}catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page, v=e=>P.value(e), ctx=pg.context();
  /* The first made-up answer is wired before the page opens (probe.js o.wire), so
     the interception is on for good; the ones added below then hold as well,
     whatever moment the service worker takes the page. */
  const why=code=>pg.evaluate(c=>(new Function('return ('+c+')'))().then(()=>'resolved',e=>e.code+'|'+(e instanceof SyntaxError?'syntax':'')),code);
  await t('an outside HTML page with status 200 is "reply", never a SyntaxError',async()=>eq(await why("jsonFetch('https://example-html.openfoodfacts.org/x')"),'reply|'));
  await t('our /api answered by a 404 page (no server here) is "refused" with the status, no SyntaxError',async()=>eq(await why("api('food/usda?q=egg')"),'refused|'));
  await pg.route(/\/api\/food\/usda/,r=>r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>Wi-Fi</title>'}));
  await t('our /api answered 200 with an HTML page (a Wi-Fi portal) is "unreachable"',async()=>eq(await why("api('food/usda?q=egg')"),'unreachable|'));
  await pg.unroute(/\/api\/food\/usda/);
  await t('offline, api() says "offline"',async()=>{
    await ctx.setOffline(true); const r=await why("api('food/usda?q=egg')"); await ctx.setOffline(false);
    eq(r,'offline|');
  });

  await t('a barcode lookup answered with HTML says it could not reach the database',async()=>{
    await pg.route(/world\.openfoodfacts\.org\/api\/v2\/product/,r=>r.fulfill({status:200,contentType:'text/html',body:'<html>busy</html>'}));
    await pg.evaluate(()=>{NAV=[];setTab('food');lookupCode('7027110111870')});
    /* No fixed sleep: under four browsers the lookup outlived 600 ms and the sheet still said «Looking up…» (CI, PR 754). Wait for the wait to end. */
    await pg.waitForFunction(()=>!!document.querySelector('#scrim h3')&&!document.querySelector('#lookup_wait'),null,{timeout:15000}).catch(()=>{});
    const h=await v("($('#scrim h3')||{}).textContent||''");
    eq(h,await v("t('food.lookupOffline')"),'sheet title');
    await pg.evaluate(()=>closeSheet()); await pg.unroute(/world\.openfoodfacts\.org\/api\/v2\/product/);
  });

  /* The service worker installs on the first load and takes the page on the
     next: from here on it answers, as on the phone. */
  /* Wait for it to be active (installing caches the shell, slow under load),
     reload, then wait until it actually controls the page — not a fixed sleep. */
  /* navigator.serviceWorker.ready resolves once a worker is active. Not
     waitForFunction(() => promise): Playwright takes the promise itself as the
     answer and goes on at once (checked, 14 Dec) — so under load the reload
     came before the worker was active and the check below missed (CI, main
     ec71fe0). 90 s: installing caches the whole shell, slow with 4 browsers. */
  await pg.evaluate(()=>Promise.race([navigator.serviceWorker.ready,new Promise(r=>setTimeout(r,90000))]));
  await pg.reload({waitUntil:'load'});
  await pg.waitForFunction(()=>!!(navigator.serviceWorker&&navigator.serviceWorker.controller),null,{timeout:20000}).catch(()=>{});
  await t('the service worker is in control',async()=>eq(await v('!!(navigator.serviceWorker&&navigator.serviceWorker.controller)'),true));

  await ctx.setOffline(true);
  await t('offline, a script that is not cached gets a network error, not index.html',async()=>{
    eq(await pg.evaluate(()=>fetch('js/no-such-file.js').then(r=>'answered '+r.status+' '+r.headers.get('content-type'),()=>'network error')),'network error');
  });
  await t('offline, the scanner reads the King Oscar barcode photo from the cached worker',async()=>{
    const r=await pg.evaluate(async b64=>{
      const blob=await (await fetch('data:image/jpeg;base64,'+b64)).blob();
      const bmp=await createImageBitmap(blob);
      return scanRead(bmp,true);
    },PHOTO);
    eq(r&&r.text,'7027110111870');
  });
  await t('the crash path: offline, Food, Add food, Escape, Barcode — no page error',async()=>{
    await pg.evaluate(()=>{scanWorkerStop();NAV=[];setTab('food');addFoodSheet()}); await pg.waitForTimeout(300);
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(200);
    await pg.evaluate(()=>{scanSheet('barcode');scanWorker()}); await pg.waitForTimeout(1500);
    await pg.evaluate(()=>{if(typeof closeSheet==='function')closeSheet()});
    if(P.errors.length)throw new Error(P.errors.join(' | '));
  });
  await t('a worker that cannot load is handled: no page error, not restarted per frame',async()=>{
    await pg.evaluate(()=>{scanWorkerStop();SCANW_DEAD=false});
    const r=await pg.evaluate(async()=>{
      const W=window.Worker; let made=0;
      window.Worker=function(){made++;return new W('js/no-such-worker.js')};
      const pic=()=>{const c=document.createElement('canvas');c.width=c.height=8;c.getContext('2d').fillRect(0,0,8,8);return createImageBitmap(c)};
      const a=await scanRead(await pic(),false);
      const b=await scanRead(await pic(),false);
      window.Worker=W; return {a:a.error,b:b.error,made,dead:SCANW_DEAD};
    });
    eq(r,{a:'worker',b:'no worker',made:1,dead:true});
    await pg.evaluate(()=>{SCANW_DEAD=false});
    if(P.errors.length)throw new Error(P.errors.join(' | '));
  });
  await t('offline, opening the app still loads the app',async()=>{
    await pg.goto(pg.url().split('?')[0]+'?again=1'); await pg.waitForTimeout(800);
    eq(await v("typeof setTab"),'function');
  });
  await ctx.setOffline(false);
  await t('no page errors',async()=>{if(P.errors.length)throw new Error(P.errors.join(' | '))});
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  if(fail)process.exitCode=1;
})();
