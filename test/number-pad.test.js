/* OVERHUMAN — the app's own number pad (kit.js uiPadField / padOpen)

   Ivan, 7 Dec, after MacroFactor's portion screen: no system keyboard on the
   amount (no iOS shake, no tab bar under it), the value already selected so
   the first key replaces it, unit chips beside it, keys 1–9 0 , / space
   delete hide and a large Done. One shared primitive in kit.js: any screen
   can take it (the set logger may, later).

   Worked by hand: "1 1/2" portions of 140 g = 1.5 × 140 = 210 g; "1/2" =
   0.5; "0,5/2" = 0.25. Real OFF reply 4260686521343 (portion 140 g).

     node test/number-pad.test.js
*/
const {boot}=require('./probe.js');
const OFF=require('./fixtures/real/off-products.json');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  let P;
  try{P=await boot({lang:'uk',seed:'lifter',clockRun:'2026-12-06T19:30:00',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), settle=()=>pg.waitForTimeout(200);
  const key=async k=>{await pg.tap('#kpad [data-k="'+k+'"]');await pg.waitForTimeout(40)};
  const val=()=>ev(()=>document.querySelector('#pf_q').value);
  /* The pad opens in a timer after the page is drawn: waited for by what it does, not by a guess of 300 ms (a busy CI
     machine took longer, 26 Dec). One that never comes is still red: the wait ends and the first check reads no pad. */
  const open=async()=>{await ev(r=>{ST.food.log=[];NAV=[];setTab('food');render();openPortion(offFood(r))},OFF['4260686521343']);
    await pg.waitForFunction(()=>!!document.getElementById('kpad'),null,{timeout:10000}).catch(()=>{});await pg.waitForTimeout(300)};

  await t('decNum reads a fraction: 1/2 = 0.5, 1 1/2 = 1.5, 0,5/2 = 0.25; nonsense stays null',async()=>{
    eq(await ev(()=>[decNum('1/2'),decNum('1 1/2'),decNum('0,5/2'),decNum('1/0'),decNum('1//2'),decNum('2,5')]),[0.5,1.5,0.25,null,null,2.5]);
  });
  await open();
  await t('the portion opens with the pad up, the tab bar away, and no system keyboard on the field',async()=>{
    eq(await ev(()=>[!!document.getElementById('kpad'),document.documentElement.classList.contains('pad'),
      getComputedStyle(document.getElementById('tabbar')).display,document.querySelector('#pf_q').getAttribute('inputmode')]),[true,true,'none','none']);
  });
  await t('the first key replaces the value; then keys add',async()=>{
    eq(await val(),'1','opens on one serving');
    await key('2');await key('5');
    eq(await val(),'25');
  });
  await t('one separator, "/" only after a digit and once, a space only after a digit',async()=>{
    await pg.tap('#pf_q');await settle();          // a tap on the field selects it again
    await key('1');await key('sp');await key('sp');await key('1');await key('/');await key('/');await key('2');
    eq(await val(),'1 1/2');
    await pg.tap('#pf_q');await settle();
    await key('0');await key('.');await key('.');await key('5');
    eq(await val(),'0,5','the reader\'s separator (uk), once');
  });
  await t('"1 1/2" of a 140 g portion is 210 g, and Done adds it',async()=>{
    await pg.tap('#pf_q');await settle();
    for(const k of ['1','sp','1','/','2'])await key(k);
    eq(await ev(()=>pfGrams()),210);
    await key('done');await settle();
    eq(await ev(()=>ST.food.log.map(x=>x.g)),[210]);
    eq(await ev(()=>!!document.getElementById('kpad')),false,'the pad went with the screen');
  });
  /* Ivan, 14 Dec (option A of the food bar): on the food's page the tab bar stays away with the pad down too - the
     slim bar sits on the home-indicator inset; leaving the page brings it back. */
  await t('delete takes one character; hide puts the pad away; the tab bar comes back once the food page is left',async()=>{
    await open();
    await key('4');await key('5');await key('del');
    eq(await val(),'4');
    await key('hide');await settle();
    eq(await ev(()=>[!!document.getElementById('kpad'),document.documentElement.classList.contains('pad'),getComputedStyle(document.getElementById('tabbar')).display]),[false,false,'none']);
    await ev(()=>{NAV=[];setTab('food');render()});await settle();
    eq(await ev(()=>getComputedStyle(document.getElementById('tabbar')).display!=='none'),true,'back on the tab');
    await open();
  });
  /* The unit at the end of the box is a button of its own now (it opens the Unit sheet: test/food-bar.test.js);
     the rest of the box is the field. */
  await t('a tap anywhere on the amount box opens the pad — the number, the padding — and the field keeps the focus',async()=>{
    for(const at of ['number','edge']){
      if(await ev(()=>!!document.getElementById('kpad')))await key('hide');
      await settle();
      const p=await ev(at=>{const r=(at==='number'?document.querySelector('#pf_q'):document.querySelector('.fdamt')).getBoundingClientRect();
        return at==='number'?[r.left+r.width/4,r.top+r.height/2]:[r.left+3,r.top+r.height/2]},at);
      await pg.touchscreen.tap(p[0],p[1]);await settle();
      eq(await ev(()=>[!!document.getElementById('kpad'),document.activeElement&&document.activeElement.id]),[true,'pf_q'],at);
    }
  });
  await t('the pad lies over the tab bar and every bottom layer, and the bar stands on it',async()=>{
    eq(await ev(()=>{const z=e=>+getComputedStyle(e).zIndex||0, p=document.getElementById('kpad');
      return [z(p)>z(document.getElementById('tabbar')),getComputedStyle(document.getElementById('tabbar')).display,
        Math.abs(document.querySelector('.k-bar').getBoundingClientRect().bottom-p.getBoundingClientRect().top)<2]}),[true,'none',true]);
  });
  await t('a hardware keyboard types through the same keys (laptop, iPad keyboard)',async()=>{
    await pg.tap('#pf_q');await settle();
    await pg.keyboard.type('75');await pg.keyboard.press('Backspace');await pg.keyboard.type('0');
    eq(await val(),'70');
  });
  await t('Back from the portion takes the pad away',async()=>{
    await ev(()=>back());await settle();
    eq(await ev(()=>!!document.getElementById('kpad')),false);
  });
  await t('no page errors',async()=>{if(P.errors.length)throw new Error(P.errors.join(' | '))});
  console.log('\n'+pass+' passed, '+fail+' failed');
  await P.close();process.exit(fail?1:0);
})();
