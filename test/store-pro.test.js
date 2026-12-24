/* OVERHUMAN — Pro in the App Store and Google Play apps (Ivan, 24 Dec, the store review's points 1 and 2)

   Nothing is sold there and nothing leads to paying on the website: no price, no order, no payment page, on any way
   in. Whoever has Pro keeps it and reads what they have and until when; whoever has none is told, where they tapped,
   that the thing is not in this version. The website's own screens are held by test/pro-screen.test.js; here one check
   shows that the same page without the shell still sells.

     node test/store-pro.test.js
*/
const {boot}=require('./probe.js');
const {proAnswers,proSet}=require('./pro-seed.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const NOW='2026-12-22T12:00:00+01:00', A=proAnswers(NOW);
const SIGNIN="CL().token='tok';CL().user={handle:'anna',name:'Anna'};CL().email='anna@example.com';ST.profile.born=1995;";
const HELD=['early','tester','trial','paid','fresh','contract','year','ending','failing','gift','good','hold'], NONE=['off','free','monthOnly','soon','minor'];
const PRICE=/\d[\d\s.,]*\s?(kr|кр)(?![a-zа-яіїєґ])|\bNOK\b/i, SELL=/stripe|cannot be bought|not out yet|купити|не запущено|recommend|радимо|free plan|безкоштовн\S* план/i;
(async()=>{
  for(const [os,lang] of [['ios','en'],['android','uk']]){
    let P;
    const calls=[]; let ME=A.free;
    try{P=await boot({lang,seed:'lifter',clockRun:NOW,state:SIGNIN,page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block',timezoneId:'Europe/Oslo'},
      wire:async page=>{
        await page.addInitScript(os=>{if(!/[?&]web\b/.test(location.search))window.Capacitor={getPlatform:()=>os}},os);
        await page.route('**/api/billing/**',r=>{const p=new URL(r.request().url()).pathname.replace('/api/billing/','');calls.push(p);
          const o=p==='me'?ME:p==='plan'?{free:A.free.features}:p==='cancel'?Object.assign({ok:true},ME=A.ending):{url:'https://pay.example.test/x'};
          return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(o)})});
        await page.route('https://pay.example.test/**',r=>r.fulfill({status:200,contentType:'text/html',body:'pay'}));
      }})}
    catch(e){console.log('boot failed: '+e.message)}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), N=os+': ';
    const as=async(k,go)=>{ME=A[k];await ev(js=>{(0,eval)(js)},"if(SHEET)closeSheet();ST.draft=null;ST.profile.born="+(k==='minor'?2010:1995)+";"+proSet(A[k])+"NAV=[];TAB='me';"+(go||'')+"render()")};
    const seen=()=>ev(()=>{const x=[...document.querySelectorAll('#view,#scrim')].map(e=>e.innerText+' '+[...e.querySelectorAll('[aria-label]')].map(a=>a.getAttribute('aria-label')).join(' ')).join(' ');return x.replace(/\s+/g,' ')});
    const clean=async w=>{const x=await seen(), a=PRICE.exec(x), b=SELL.exec(x);ok(!a,w+': a price: '+(a&&x.slice(Math.max(0,a.index-40),a.index+30)));ok(!b,w+': '+(b&&x.slice(Math.max(0,b.index-40),b.index+40)));
      ok(!(await ev(()=>!!document.querySelector('#pro_go,#pro_togo,#pro_portal,.pro-price,.pro-tile,[onclick*="proBuy"],[onclick*="proPortal"],[onclick*="proorder"]'))),w+': a way to pay')};
    const at=()=>ev(()=>NAV.length?NAV[NAV.length-1].screen:null);

    await t(N+'the Pro screen, the order screen and More, in every state of a plan: no price, no words of selling, no way to pay',async()=>{
      for(const k of HELD.concat(NONE))for(const go of ['',"go('pro');","go('proorder');"]){await as(k,go);await clean(k+' '+go);
        const m=/\bpro\.[a-z]\w*/.exec(await seen());ok(!m,k+': a key instead of a text: '+m)}});
    await t(N+'whoever has Pro reads it on More and on its own screen, with the day; whoever has none sees no row and no screen',async()=>{
      for(const k of HELD){await as(k);ok(await ev(()=>!!document.querySelector('#p_plan')),k+': no row');await ev(()=>proOpen());eq(await at(),'pro',k);
        const x=await ev(()=>document.querySelector('#pro_now').innerText);ok(k==='good'||k==='hold'||/20(26|27)/.test(x),k+': no day in '+x)}
      for(const k of NONE){await as(k);ok(!(await ev(()=>!!document.querySelector('#p_plan'))),k+': a row');await ev(()=>proOpen());eq(await at(),null,k);
        ok(await ev(()=>!!document.querySelector('#pro_none')),k+': nothing is said');await clean(k+' sheet')}});
    await t(N+'the card of the first 30 is a thank-you gift, not a beta: the hamster stays, no tester and nothing to report',async()=>{
      await as('tester');const c=await ev(()=>{const e=document.querySelector('#p_tester');return{x:e.innerText+' '+e.getAttribute('aria-label'),img:!!e.querySelector('img[src*="hamster"]')}});
      ok(c.img,'the hamster is gone');ok(!/test|squeak|beta|charged|тестер|скрип|спиш/i.test(c.x),c.x);ok(/12/.test(c.x)&&/30/.test(c.x)&&/2027/.test(c.x),c.x);
      await pg.tap('#p_tester');eq(await at(),'pro');ok(!/tester|тестер|test the app|тестує/i.test(await seen()),await seen())});
    await t(N+'a renewal that failed and ran out does not say Pro works until a day that has passed',async()=>{
      ME=Object.assign({},A.hold,{until:Date.parse(NOW)-5*864e5});await ev(js=>{(0,eval)(js)},proSet(ME)+"NAV=[];TAB='me';go('pro');render()");
      ok(!/20(26|27)/.test(await ev(()=>document.querySelector('#pro_now').innerText)))});
    await t(N+'every AI place without Pro says it is not in this version or says nothing, and none is a button to the Pro screen',async()=>{
      await as('free');const r=await ev(()=>Object.fromEntries(['explain','weekly','swap','draft','label','supp','bodyfat'].map(f=>[f,[proMarked(f),proMark(f)]])));
      for(const f of Object.keys(r)){ok(r[f][0],f+' is not marked: the check is empty');ok(!/onclick|<button/.test(r[f][1]),f+': '+r[f][1])}
      for(const f of ['label','supp','bodyfat'])ok(r[f][1],f+': silent');for(const f of ['explain','weekly','swap','draft'])eq(r[f][1],'',f);
      eq(await ev(()=>proStatsMark()),'');
      await ev(()=>labelFail('plan'));await clean('label');ok(!/\bPro\b/.test(await seen()),'Pro is named');
      ok(await ev(()=>document.querySelector('#label_fail').innerText.includes(t('pro.labelNoApp'))))});
    await t(N+'the free plan\'s limits say what there is room for, stay where the person is and name no plan',async()=>{
      await as('free',"TAB='prog';");
      for(const w of ['programs','stats','integrations']){await ev(w=>{if(SHEET)closeSheet();proOpen(w)},w);eq(await at(),null,w);const x=await ev(()=>document.querySelector('#pro_none').innerText);
        ok(new RegExp(w==='programs'?'5':w==='stats'?'3':'2').test(x),w+': '+x);ok(!/\bPro\b/.test(x),x);await clean(w)}
      await ev(()=>closeSheet());await ev(()=>statsPer('all'));ok(await ev(()=>!!document.querySelector('#pro_none')),'the chip of a long period is dead')});
    await t(N+'buying and the card page called by hand ask the server for nothing and go nowhere',async()=>{
      await as('free');calls.length=0;const u=pg.url();await ev(async()=>{PROUI.ok=true;await proBuy(document.body);await proPortal(document.body)});await pg.waitForTimeout(200);
      eq(calls.filter(c=>c!=='me'),[]);eq(pg.url(),u)});
    await t(N+'a subscription bought on the website can still be cancelled here',async()=>{
      await as('paid',"go('pro');");await pg.click('#pro_cancel');await clean('the question');await pg.click('#pro_yes');
      await pg.waitForSelector('#pro_now[data-state="ending"]');ok(calls.includes('cancel'));await clean('cancelled')});
    await t(N+'the payment page\'s own link back opens no payment check',async()=>{
      ME=A.free;const base=pg.url().split('?')[0];await pg.goto(base+'?pro=done',{waitUntil:'load'});await pg.waitForTimeout(1600);
      eq(await ev(()=>[storeApp()!=='',NAV.length,PROUI.back,location.search]),[true,0,'','']);
      if(os==='ios'){await pg.goto(base+'?web',{waitUntil:'load'});await pg.waitForTimeout(500);ok(await ev(js=>{(0,eval)(js);NAV=[];TAB='me';go('pro');return storeApp()===''&&!!document.querySelector('#pro_togo')},SIGNIN+proSet(A.free)),'the website does not sell any more')}});
    await t(N+'no page errors',async()=>eq(P.errors,[]));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
