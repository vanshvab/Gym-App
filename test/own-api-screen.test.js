/* OVERHUMAN — "My API" in the running app (ui/screen-own-api.js)

   The server's side, with every refusal, is test/worker-own-api.test.js; here its answers are stood in and the screens
   are used by finger: the row of Import and export, a key made with a name, shown once and copied, the list, deleting
   with a confirmation, and the same row without Pro.

     node test/own-api-screen.test.js
*/
const {boot}=require('./probe.js'), {proAnswers}=require('./pro-seed.js'), {KEY,URL:API,keys}=require('./own-api-seed.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const NOW='2026-12-25T10:00:00', A=proAnswers(NOW);
(async()=>{
  for(const lang of ['en','uk']){
    let P;
    try{P=await boot({lang,seed:'lifter',clockRun:NOW,state:"CL().token='tok';CL().user={handle:'anna',name:'Anna'};",page:{viewport:{width:320,height:640},hasTouch:true,isMobile:true,serviceWorkers:'block',permissions:['clipboard-read','clipboard-write']}})}
    catch(e){console.log('boot failed: '+e.message);P=null}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), wait=s=>pg.waitForSelector(s,{timeout:20000}), text=()=>ev(()=>document.querySelector('#view').innerText.replace(/\s+/g,' '));
    let ME=A.paid, KEYS=[], REFUSE=null; const calls=[];
    const J=(r,o,s)=>r.fulfill({status:s||200,contentType:'application/json',body:JSON.stringify(o)});
    await pg.route('**/api/billing/**',r=>J(r,/\/me$/.test(new URL(r.request().url()).pathname)?ME:{free:A.free.features,shown:true}));
    await pg.route('**/api/own-api**',r=>{
      const q=r.request(), p=new URL(q.url()).pathname, b=q.postDataJSON()||{};calls.push([q.method(),p.replace(/^.*own-api/,''),b]);
      if(q.method()==='GET')return J(r,{url:API,max:3,keys:KEYS});
      if(/drop$/.test(p)){KEYS=KEYS.filter(k=>k.id!==b.id);return J(r,{ok:true})}
      if(REFUSE)return J(r,{error:REFUSE[0]},REFUSE[1]);
      KEYS=[{id:'n1',name:b.name,health:b.health,since:Date.parse(NOW),used:null}].concat(KEYS);return J(r,{id:'n1',key:KEY},201)});
    const as=async me=>{ME=me;await ev(async()=>{PROON=true;PRO={tok:null};OASTAT=null;await proLoad()})};
    const io=()=>ev(()=>{if(SHEET)closeSheet();TAB='me';NAV=[];go('dataio')});
    const ROW='.k-row[onclick="ownApiOpen()"]', scr=()=>ev(()=>[NAV[NAV.length-1].screen,PROUI.why]);
    const kept=()=>ev(k=>JSON.stringify(ST).includes(k)||JSON.stringify(Object.assign({},localStorage)).includes(k)||location.href.includes(k)||JSON.stringify(NAV).includes(k),KEY.slice(4));

    await t(lang+': from Import and export: a name, sleep and heart rate ticked, the key shown once and copied',async()=>{
      await as(A.paid);await io();ok(!(await ev(s=>!!document.querySelector(s+' .k-pro'),ROW)),'a Pro label for someone who has it');
      await pg.click(ROW);await wait('[onclick="go(\'ownapiNew\')"]');await pg.click('[onclick="go(\'ownapiNew\')"]');await wait('#oa_n');
      ok(!(await pg.isVisible('.k-bar .k-btn')),'a button before there is a name');
      await pg.fill('#oa_n','Моя таблиця');await pg.click('#oa_form .swrow');eq(await ev(()=>document.querySelector('#oa_form .swrow').getAttribute('aria-checked')),'true');
      await pg.click('.k-bar .k-btn');await wait('#oa_key');
      eq(calls.filter(c=>c[0]==='POST').pop(),['POST','',{name:'Моя таблиця',health:true}]);
      eq(await ev(()=>document.getElementById('oa_key').innerText),KEY);await pg.click('[onclick="ownApiCopy()"]');
      eq(await ev(async k=>{let x='';for(let n=0;n<50&&x!==k;n++){x=await navigator.clipboard.readText();if(x!==k)await new Promise(r=>setTimeout(r,100))}return x},KEY),KEY);
      ok(!(await kept()),'the key is kept somewhere on the phone');
      await pg.click('.k-bar .k-btn');await wait('[onclick^="ownApiDropAsk"]');const x=await text();
      ok(x.includes('Моя таблиця')&&/Not used yet|Ще не використано/.test(x)&&/With sleep|Зі сном/.test(x),x);ok(!x.includes(KEY.slice(4,20)),'the key again');
      await ev(()=>go('ownapiKey'));ok(!(await ev(()=>!!document.getElementById('oa_key'))),'the key is shown twice');eq(await ev(()=>OAKEY),null)});

    await t(lang+': the name typed is there after the page was hidden and opened again',async()=>{
      await io();await pg.click(ROW);await wait('[onclick="go(\'ownapiNew\')"]');await pg.click('[onclick="go(\'ownapiNew\')"]');await wait('#oa_n');
      await pg.fill('#oa_n','Home');await pg.click('#oa_form .swrow');await ev(()=>{dispatchEvent(new Event('pagehide'));NAV=[];render();go('ownapiNew')});await wait('#oa_n');
      eq(await ev(()=>[document.getElementById('oa_n').value,document.querySelector('#oa_form .swrow').getAttribute('aria-checked')]),['Home','true']);await ev(()=>uiFormDone('ownapi'))});

    await t(lang+': three keys and no more; one deleted after a question; what is not given is said',async()=>{
      KEYS=keys(3);await io();await pg.click(ROW);await wait('[onclick^="ownApiDropAsk"]');
      eq(await ev(()=>[document.querySelectorAll('[onclick^="ownApiDropAsk"]').length,!!document.querySelector('[onclick="go(\'ownapiNew\')"]')]),[3,false]);
      const x=await text();for(const w of ['Garmin','Wahoo',API+'workouts'])ok(x.includes(w),w+' is not said');ok(!/Polar|Hammerhead/.test(x),'a service that is put off is named');ok(/24 (Dec|груд)/.test(x),'the last day: '+x);
      await pg.click('[onclick^="ownApiDropAsk"]');eq(calls.some(c=>c[1]==='/drop'),false,'deleted with no question');await pg.click('#sheet .btn:last-child, #scrim .btn:last-child');
      await pg.waitForFunction(()=>document.querySelectorAll('[onclick^="ownApiDropAsk"]').length===2,null,{timeout:10000});eq(calls.filter(c=>c[1]==='/drop').pop()[2],{id:'k1'});
      ok(await ev(()=>!!document.querySelector('[onclick="go(\'ownapiNew\')"]')),'no way to make another')});

    await t(lang+': without Pro the row says Pro and leads there with the reason; a key already made can still be deleted, not joined',async()=>{
      KEYS=[];await as(A.free);await io();await wait(ROW+' .k-pro');await pg.click(ROW);await wait('#pro_popgo');   // one short window for every item outside the plan (Ivan, 29 Dec), the page behind its button
      ok(/My API|Мій API/.test(await ev(()=>document.querySelector('.pro-pop').innerText)),'the window does not say which');await pg.click('#pro_popgo');eq(await scr(),['pro','api']);
      ok(/My API is part of|Мій API входить/.test(await text()),'does not say why');ok(await ev(()=>!!document.querySelector('#pro_gets [data-item="api"]')&&!!document.querySelector('#pro_gets [data-item="apikey"]')),'it is not on the Pro page');
      KEYS=keys(1);await as(A.free);await io();await wait(ROW+':not(:has(.k-pro))');await pg.click(ROW);await wait('[onclick^="ownApiDropAsk"]');
      ok(!(await ev(()=>!!document.querySelector('[onclick="go(\'ownapiNew\')"]'))),'a new key without Pro');await pg.click('.pro-mark');await wait('#pro_popgo');await pg.click('#pro_popgo');eq(await scr(),['pro','api'])});

    await t(lang+': a refusal is said in words: syncing is off, too many today',async()=>{
      KEYS=[];await as(A.paid);for(const [r,re] of [[['api.sync',403],/syncing|синхронізацію/],[['api.many',429],/tomorrow|завтра/]]){
        REFUSE=r;await ev(()=>{uiFormDone('ownapi');NAV=[];go('ownapiNew')});await pg.fill('#oa_n','x');await pg.click('.k-bar .k-btn');
        await pg.waitForFunction(re=>new RegExp(re).test(document.body.innerText),re.source,{timeout:10000});ok(!(await text()).includes('api.'),'a code');eq((await scr())[0],'ownapiNew')}
      REFUSE=null});

    await t(lang+': no page error on the way',async()=>eq(P.errors.map(String),[]));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n0 passed, 1 failed');process.exit(1)});
