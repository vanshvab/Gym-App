/* OVERHUMAN — a sheet stops above the bottom of the screen with a black strip under it

   Ivan, 24 Dec, a photo of the chat's background sheet on an iPhone, the app on the home screen: a black strip under
   the sheet, and too much empty room under «Done».

   The backdrop was as tall as the VISIBLE part of the page. After a keyboard iOS keeps that part, or the whole window,
   short for a while with nothing focused, and the sheet ended where the keyboard had been. Under the last button the
   sheet's own 22 px and the home indicator's 34 were added up.

   A home-screen app on iPhone 13 with its insets (47 / 34), with the chat's sheet and a sheet of another kind:
     - at rest the sheet ends on the screen's edge;
     - the visible part short (by 59, by a keyboard), then the window itself short by a keyboard: still on the edge;
     - the window short by a little (59): what is left under the sheet is painted in the sheet's colour;
     - the keyboard up in a field: the sheet stands on the keyboard, as before; the conversation behind it the same;
     - at least 8 px clear of the home indicator under the last button and no more than 48 in all.

     node test/sheet-reaches-edge.test.js                                                                          */
const {boot}=require('./probe.js');
let pass=0,fail=0;
function t(n,c,m){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+': '+m)}}
const W=390,H=844,KBD=336,LOW=34;
const SHEETS=[['the chat background','clBgSheet()'],['a plain sheet with one button',"sheet('<h3>A</h3>'+uiBtn('B','closeSheet()','primary'))"]];
(async()=>{
  const P=await boot({lang:'en',seed:'lifter',page:{viewport:{width:W,height:H},isMobile:true,hasTouch:true}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page, cdp=await pg.context().newCDPSession(pg);
  await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:47,bottom:LOW}});
  await pg.evaluate(([w,h])=>{Object.defineProperty(navigator,'standalone',{configurable:true,value:true});
    Object.defineProperty(screen,'width',{configurable:true,get:()=>w});Object.defineProperty(screen,'height',{configurable:true,get:()=>h})},[W,H]);
  const at=()=>pg.evaluate(()=>{document.getAnimations().forEach(a=>{try{a.finish()}catch(e){}});
    const s=document.querySelector('#scrim .sheet'),b=[...s.querySelectorAll('button')].filter(x=>!x.matches('.vh')).pop(),r=s.getBoundingClientRect(),c=getComputedStyle(s);
    const m=/^(.*?\)) 0px (\d+)px 0px 0px$/.exec(c.boxShadow)||[];
    return{end:Math.round(r.bottom),under:Math.round(r.bottom-b.getBoundingClientRect().bottom),bg:c.backgroundColor,paint:m[1],deep:+m[2]||0}});
  const visible=h=>pg.evaluate(h=>{if(h)Object.defineProperty(visualViewport,'height',{configurable:true,get:()=>h});else delete visualViewport.height;vvSync()},h);
  for(const [name,open] of SHEETS){
    await pg.evaluate(o=>{closeSheet();(0,eval)(o)},open);await pg.waitForTimeout(100);
    let r=await at();
    t(name+': at rest it ends on the edge of the screen',r.end===H,'ends at '+r.end);
    t(name+': under the last button the home indicator is clear and no room is wasted',r.under>=LOW+8&&r.under<=48,r.under+' px');
    for(const d of [59,KBD]){await visible(H-d);r=await at();
      t(name+': the visible part '+d+' px short with no keyboard, still on the edge',r.end===H,'ends at '+r.end)}
    await visible(0);
    await pg.setViewportSize({width:W,height:H-KBD});await pg.waitForTimeout(150);r=await at();
    t(name+': the window left short by a keyboard, still on the edge of the screen',r.end===H,'ends at '+r.end);
    await pg.setViewportSize({width:W,height:H-59});await pg.waitForTimeout(150);r=await at();
    t(name+': the window 59 px short, the rest is painted as the sheet',r.end+r.deep>=H&&r.paint===r.bg,JSON.stringify(r));
    await pg.setViewportSize({width:W,height:H});await pg.waitForTimeout(150);r=await at();
    t(name+': the height given back, on the edge and not past it',r.end===H,'ends at '+r.end);
  }
  await pg.evaluate(()=>sheet('<h3>A</h3><input id="se_in" type="text" aria-label="A">'+uiBtn('B','closeSheet()','primary')));
  await P.keyboard(KBD,'#se_in');
  const k=await at();
  t('with the keyboard up the sheet stands on it',k.end===H-KBD,'ends at '+k.end);
  /* the conversation itself is measured the same way */
  await pg.evaluate(()=>{const i=document.getElementById('se_in');if(i)i.blur();closeSheet();vvSync();
    CHAT={handle:'masha',data:{with:{handle:'masha',name:'Masha'},messages:[{id:'a',mine:false,at:Date.now()-60000,body:'How did the squats go?'}]}};
    TAB='me';NAV=[{screen:'crew',params:{}},{screen:'chat',params:{}}];render()});
  await pg.waitForTimeout(150);
  const chat=()=>pg.evaluate(()=>{const v=document.getElementById('chatv');
    document.getAnimations().forEach(a=>{try{a.finish()}catch(e){}});   // the screen's entrance is over, as for the sheets
    return Math.round(v.getBoundingClientRect().bottom)});
  for(const d of [59,KBD]){await visible(H-d);const e=await chat();t('the conversation: the visible part '+d+' px short with no keyboard, still down to the edge',e===H,'ends at '+e)}
  await visible(0);await P.keyboard(KBD,'#msg_in');
  const c=await chat();t('the conversation with the keyboard up stands on it',c===H-KBD,'ends at '+c);
  t('no page errors',!P.errors.length,P.errors.join(' | '));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
