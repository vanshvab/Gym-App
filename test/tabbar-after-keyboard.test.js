/* OVERHUMAN — the tab bar was gone and did not come back

   What Ivan saw (24 Dec): «навігаційне меню зникло!!!!»

   The bar steps aside while the keyboard is up (html.kb). It used to come back only on a viewport event that found
   the full height, so when iOS sent none — the app left with the keyboard up, or the field taken out by a redraw —
   the bar stayed hidden on every tab. On SE / 13 / Pro Max, with no viewport event sent by the test after the
   keyboard is up:
     1. the field loses the focus and the visible height stays short: the bar is back within 2 s, on the bottom edge;
     2. the height comes back while the field still has the focus: the bar is back;
     3. a redraw takes the focused field out: the bar is back, and it is there on the next tab;
     4. a person who types keeps the keyboard's layout: the bar stays aside for longer than the hold.
   Red on the old code at 1, 2 and 3.

     node test/tabbar-after-keyboard.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m)}
const DEVICES=[['SE',375,667,260],['13',390,844,336],['Pro Max',430,932,346]];

const BAR=()=>{const b=document.getElementById('tabbar'),c=getComputedStyle(b),r=b.getBoundingClientRect();
  return{shown:c.display!=='none'&&c.visibility!=='hidden'&&+c.opacity>.99,bottom:Math.round(r.bottom),kb:document.documentElement.classList.contains('kb')}};
/* Safari's keyboard: only the visible part shrinks. No event ever comes from this viewport. */
const VIEW=h=>Object.defineProperty(window,'visualViewport',{configurable:true,value:{width:innerWidth,height:h,offsetTop:0,offsetLeft:0,
  pageTop:scrollY,pageLeft:0,scale:1,addEventListener(){},removeEventListener(){}}});

async function one([dev,w,h,kbd]){
  const P=await boot({lang:'uk',seed:'lifter',page:{viewport:{width:w,height:h},isMobile:true,hasTouch:true}});
  const pg=P.page;
  const up=async()=>{
    await P.screen("NAV=[];TAB='me'",'#view');
    await pg.evaluate(()=>{const f=document.createElement('input');f.type='text';f.id='kbf';f.setAttribute('aria-label','probe');
      document.getElementById('view').appendChild(f);f.focus({preventScroll:true})});
    await pg.evaluate(VIEW,h-kbd);await pg.evaluate(()=>vvSync());await pg.waitForTimeout(400);
    const s=await pg.evaluate(BAR);ok(s.kb&&!s.shown,'ASSUMPTION BROKEN: the keyboard did not register: '+JSON.stringify(s));
  };
  const back=async()=>{await pg.waitForTimeout(2000);const s=await pg.evaluate(BAR);
    ok(s.shown&&!s.kb&&s.bottom===h,'the bar is '+(s.shown?'shown':'hidden')+', its bottom at '+s.bottom+' of '+h+', kb '+s.kb)};
  const down=async()=>{await pg.evaluate(()=>document.activeElement.blur());await pg.evaluate(VIEW,h);await pg.evaluate(()=>vvSync())};
  await t(dev+': the field lost the focus, the height stays short: the bar is back',async()=>{await up();await pg.evaluate(()=>document.activeElement.blur());await back()});
  await down();
  await t(dev+': the height came back with no event: the bar is back',async()=>{await up();await pg.evaluate(VIEW,h);await back()});
  await down();
  await t(dev+': a redraw took the field out: the bar is back, on the next tab too',async()=>{await up();
    await pg.evaluate(()=>{TAB='food';NAV=[];render()});await back();await pg.evaluate(()=>{TAB='health';render()});await back()});
  await down();
  await t(dev+': while a person types the bar stays aside',async()=>{await up();await pg.waitForTimeout(1600);
    const s=await pg.evaluate(BAR);ok(s.kb&&!s.shown,'the bar came up over the keyboard: '+JSON.stringify(s))});
  ok(!P.errors.length,dev+' page errors: '+P.errors.join('; '));
  await P.browser.close();
}
Promise.all(DEVICES.map(one)).catch(e=>{fail++;console.log('FAIL '+e.message)}).then(()=>{console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0)});
