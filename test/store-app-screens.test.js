/* OVERHUMAN — every screen and sheet as the App Store app and as the Google Play app (Ivan, 24 Dec, the store review's
   points 1, 2 and 6)

   The language sweeps' own lists (test/sweep.js) are walked with the shell's mark on the page and an account without
   Pro. Nowhere: a price in kroner, a way to the website's payment, a promise of what is coming ("Soon"), the other
   platform's name, advice about a browser. What a screen reader would say counts as well. At the end the same page
   without the mark still has the announced rows: nothing goes from the website.

     node test/store-app-screens.test.js
*/
const {boot,SIGNBACK}=require('./probe.js');
const {proAnswers,proSet}=require('./pro-seed.js');
const SW=require('./sweep.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const NOW='2026-12-22T12:00:00+01:00', ME=proAnswers(NOW).free, PRO=proSet(ME);
const BAD={price:/\d[\d\s.,]*(kr|кр)(?![a-zа-яіїєґ])|\bNOK\b/i, stripe:/stripe/i,
  soon:/\bSoon\b|Coming (to|in)|Not coming in yet|Скоро|Ще не надходить|Зʼявиться в застосунку|will connect here|підключатимуться/,
  web:/\bSafari\b|this browser|browser settings|home screen|цьому браузері|цей браузер|головному екрані/i};
const OTHER={ios:/Android|Google Play|Health Connect/i, android:/iPhone|iPad|\biOS\b|App Store|Apple Health|Здоровʼя Apple/i};
const UA={ios:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
  android:'Mozilla/5.0 (Linux; Android 15; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36'};
/* The partner programme and the owner's own screens are in no store user's way: the first is off (PARTNER_ON), the second is the owner's. */
const SKIP=/partner|ambassador|admin/i;
/* Putting the website on the Home Screen: the sweeps force instDue/instWay to draw it, but in a store app instWay() is ''
   (ui/install-card.js), which the test below asserts instead. */
const SKIP_STORE=/^(screen training: put it on the phone|sheet install)/;
/* The key on My API is named by the person; the seed calls it "iPhone" (test/own-api-seed.js). */
const OWN_NAME=/^screen ownapi/;
const read=()=>{
  const out=[];
  document.querySelectorAll('body *').forEach(e=>{
    if(/^(SCRIPT|STYLE)$/.test(e.tagName))return;
    e.childNodes.forEach(n=>{if(n.nodeType===3&&n.nodeValue.trim())out.push(n.nodeValue.trim())});
    ['aria-label','placeholder','title','alt'].forEach(a=>{const v=e.getAttribute(a);if(v)out.push(v)});
  });
  const pay=document.querySelector('#pro_go,#pro_togo,#pro_portal,.pro-price,.pro-tile,[onclick*="proBuy"],[onclick*="proPortal"],[onclick*="proorder"]');
  return{x:out,pay:pay?pay.outerHTML.slice(0,120):'',open:!!document.querySelector('#scrim')};
};
(async()=>{
  for(const os of ['ios','android'])for(const lang of ['en','uk']){
    let P;
    try{P=await boot({lang,seed:'lifter',clockRun:NOW,page:{viewport:{width:390,height:844},serviceWorkers:'block',userAgent:UA[os],timezoneId:'Europe/Oslo'},wire:async p=>{
      await p.addInitScript(os=>{if(!/[?&]web\b/.test(location.search))window.Capacitor={getPlatform:()=>os}},os);
      await p.route('**/api/billing/**',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(/plan$/.test(r.request().url())?{free:ME.free}:ME)}));
    }})}
    catch(e){console.log('boot failed: '+e.message)}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page, N=os+' '+lang+': ', bad=[]; let n=0;
    const run=js=>pg.evaluate(js=>{(0,eval)(js)},js);
    const look=async(what,sheet)=>{
      if(SKIP_STORE.test(what))return true;
      const r=await pg.evaluate(read); if(sheet&&!r.open)return false;
      n++;if(r.pay)bad.push(what+' [a way to pay] '+r.pay);
      for(const [k,re] of [...Object.entries(BAD),['other',OTHER[os]]])for(const x of r.x)if(re.test(x)&&!(k==='other'&&OWN_NAME.test(what)))bad.push(what+' ['+k+'] '+x.slice(0,110));
      return true};
    await run(SIGNBACK+'ST.settings.lang="'+lang+'";'+PRO+'render()');
    const lost=[];
    for(const [name,js] of SW.SCREENS.concat(SW.LANG_SCREENS))if(!SKIP.test(name)){
      try{await run('if(SHEET)closeSheet();'+js+';ST.planDraft=null;render()');await pg.waitForTimeout(40);await look('screen '+name)}catch(e){lost.push(name+': '+e.message.split('\n')[0])}}
    await run('if(SHEET)closeSheet();ST.draft=null;'+SIGNBACK+PRO+'render()');
    let sheets=0;
    for(const [name,js] of SW.SHEETS.map(s=>[s[0],s[1]+'('+(s[2]||'')+')']).concat(SW.LANG_SHEETS))if(!SKIP.test(name)){
      try{await run("if(SHEET)closeSheet();TAB='me';NAV=[];render();"+js);await pg.waitForTimeout(60);if(await look('sheet '+name,true))sheets++;await run('ST.draft=null;'+SIGNBACK+PRO)}catch(e){/* a sheet that needs its state: the sweeps list those */}}
    /* what the lists do not hold */
    await run('if(SHEET)closeSheet();ST.draft=null;'+SIGNBACK+PRO+"NAV=[];TAB='me';render()");
    for(const [w,js] of Object.entries({'the Pro screen':"go('pro')",'the order':"go('proorder')",'Connections':"NAV=[];connectOpen()",'permissions: camera':"NAV=[];go('accDet',{k:'cam'})",'permissions: place':"NAV=[];go('accDet',{k:'geo'})",
      'Bike':"NAV=[];TAB='train';viewSet('sport.scope','bike');render()",'Run':"viewSet('sport.scope','run');render()",'Swim':"viewSet('sport.scope','swim');render()",
      'Analytics, Bike':"TAB='prog';viewSet('stats.scope','bike');render()",'Analytics, Swim':"viewSet('stats.scope','swim');render()",
      'the scanner that cannot start':"NAV=[];toast(t(osKind()==='iphone'?'food.scanNoWorker':'food.scanNoWorkerDev'))",'a refused save':"SAVEWARN=0;onSaveFailed()"})){await run(js);await pg.waitForTimeout(120);await look(w)}
    await t(N+n+' screens and sheets: no price, no way to pay, nothing "coming", no other platform, no browser',async()=>ok(!bad.length,bad.length+'\n    '+[...new Set(bad)].slice(0,25).join('\n    ')));
    await t(N+'the walk was a walk: nearly every screen drew and most sheets opened',async()=>ok(lost.length<=3&&n>200&&sheets>40,JSON.stringify({n,sheets,lost})));
    await t(N+'the store app never offers to put the website on the Home Screen',async()=>eq(await pg.evaluate(()=>instWay()),''));
    await t(N+'an invitation opened in the app is not taken for one opened inside another app',async()=>eq(await pg.evaluate(()=>invInApp()),false));
    if(os==='ios'){
      await pg.goto(pg.url().split('?')[0]+'?web',{waitUntil:'load'});await pg.waitForTimeout(900);
      await t(N+'the website keeps every announced row',async()=>{
        await run("NAV=[];TAB='me';go('connect')");const x=await pg.evaluate(()=>document.querySelector('#view').textContent);
        for(const w of ['Zwift','Health Connect','Google Play','App Store'])ok(x.includes(w),w+' is gone');
        eq(await pg.evaluate(()=>document.querySelectorAll('.conn-soon').length),3);
        await run("NAV=[];TAB='train';viewSet('sport.scope','bike');render()");ok((await pg.evaluate(()=>document.querySelector('#view').textContent)).includes(await pg.evaluate(()=>t('nd.soonT'))),'"Coming to this screen" is gone')})}
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
