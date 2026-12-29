/* OVERHUMAN — "too much in the bar; the swipe does not put the keyboard away"

   Ivan, 14 Dec, on the food page's bottom bar: «Надто багато всього.» (unit
   chips, then the amount with its unit again, then «Додати о 08:00»), and:
   «При свайпі має згортатись клавіатура, щоб бачити весь екран. Так як в
   макрофактор». He picked option A: one line — the amount, its unit at the
   end (a tap lists every unit), the grams under it, a short Add — and the
   pad goes away when the page is dragged; on this page the tab bar stays
   away too, so the bar sits on the home-indicator inset.

   Real Open Food Facts reply 4260686521343: 470 kcal per 100 g; a serving is
   140 g, a pack 400 g. By hand: 1 serving = 140 g = 470 × 1.4 = 658 kcal;
   2 servings = 280 g; 1 pack = 400 g = 470 × 4 = 1880 kcal.

   The drag is a real touch sequence (Chrome DevTools Input.dispatchTouchEvent),
   the way a finger drives it on an iPhone.

     node test/food-bar.test.js
*/
const {boot}=require('./probe.js');
const RAW=require('./fixtures/real/off-products.json')['4260686521343'];
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-14T08:00:00',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), settle=()=>pg.waitForTimeout(350);
  const cdp=await pg.context().newCDPSession(pg);
  const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:(type==='touchEnd'||type==='touchCancel')?[]:[{x,y}]});
  const drag=async(x,y,dys)=>{await touch('touchStart',x,y);for(const d of dys){await touch('touchMove',x,y+d);await pg.waitForTimeout(16)}
    await touch('touchEnd',x,y+dys[dys.length-1]);await pg.waitForTimeout(450)};
  const open=async()=>{await ev(r=>{ST.food.goals={kcal:2400,p:170,c:260,f:75};ST.food.log=[];save();if(SHEET)closeSheet();NAV=[];setTab('food');render();
    FMEAL=null;FMEALT=null;FHOUR=null;openPortion(offFood(r))},RAW);
    /* The pad comes on a timer after the drawing: wait for the pad itself, not for a guess of how long a busy machine takes. */
    await pg.waitForSelector('#kpad',{state:'attached',timeout:10000}).catch(()=>{});await settle()};
  const pad=()=>ev(()=>!!document.getElementById('kpad'));
  const kcal=()=>ev(()=>document.querySelector('#pf_body').textContent.replace(/\s/g,'').match(/([\d,]+)kcal/)[1].replace(/,/g,''));

  await open();
  /* Ivan picked V1, 14 Dec («Гарно. Мені подобається все крім локації =?? Гр» → «Це крута реалізація, публікуй»):
     the grams dim after the unit, inside the unit button — no line of their own under the field. */
  await t('the bar is one line: the amount, then the unit with its grams in it ("serving · 140 g", whole), a short Add — no row of unit chips, no line under',async()=>{
    const r=await ev(()=>{const f=document.querySelector('.k-bar .fdamt').getBoundingClientRect(),a=document.querySelector('#pf_add').getBoundingClientRect();
      const ul=document.querySelector('#pf_ul'), ge=document.querySelector('#pf_geq'), b=document.querySelector('.k-bar').getBoundingClientRect();
      return{chips:!!document.querySelector('.k-bar .fdunits'),inChip:!!document.querySelector('#pf_ub #pf_geq'),whole:ul.scrollWidth<=ul.clientWidth&&ge.scrollWidth<=ge.clientWidth,
        chip:document.querySelector('#pf_ub').innerText.replace(/\s+/g,' ').trim(),
        below:[...document.querySelectorAll('.k-bar *')].filter(e=>e.getBoundingClientRect().height>0&&e.getBoundingClientRect().top>=a.bottom).length,unit:document.querySelector('#pf_ul').textContent.trim(),geq:document.querySelector('#pf_geq').textContent,
        add:document.querySelector('#pf_add').textContent,oneLine:Math.abs((f.top+f.bottom)/2-(a.top+a.bottom)/2)<2,taps:[f.height>=44,a.height>=44,document.querySelector('#pf_ub').getBoundingClientRect().height>=44]}});
    eq(r,{chips:false,inChip:true,whole:true,chip:'serving · 140 g',below:0,unit:'serving',geq:'· 140 g',add:'Add',oneLine:true,taps:[true,true,true]});
    eq(await kcal(),'658','1 serving = 658 kcal');
  });
  await t('a drag of the page puts the pad away; what was typed stays; the whole page shows above the bar on the home-indicator inset',async()=>{
    eq(await pad(),true,'the pad is up at first');
    await ev(()=>document.querySelector('#kpad [data-k="2"]').click());await pg.waitForTimeout(100);
    await drag(195,250,[10,40,90,160,240]);
    const r=await ev(()=>{window.scrollTo(0,0);const b=document.querySelector('.k-bar').getBoundingClientRect();
      return{pad:!!document.getElementById('kpad'),padClass:document.documentElement.classList.contains('pad'),value:document.querySelector('#pf_q').value,kept:PFST.q,
        after:document.querySelector('#pf_day').getBoundingClientRect().bottom<=b.top,time:document.querySelector('#pf_t').getBoundingClientRect().top>=0,
        tab:getComputedStyle(document.getElementById('tabbar')).display,gap:Math.round(innerHeight-b.bottom),geq:document.querySelector('#pf_geq').textContent}});
    eq(r,{pad:false,padClass:false,value:'2',kept:'2',after:true,time:true,tab:'none',gap:0,geq:'· 280 g'});
  });
  await t('pulling the page down at the top does not bring the pad back; a tap on the amount does',async()=>{
    await ev(()=>window.scrollTo(0,0));
    await drag(195,200,[20,60,120,180]);
    eq(await pad(),false,'the pull');
    await pg.tap('#pf_q');await settle();
    eq([await pad(),await ev(()=>document.querySelector('#pf_q').value)],[true,'2'],'the tap');
  });
  await t('a drag that starts on the bar or a tap without a drag leaves the pad up',async()=>{
    const b=await ev(()=>{const r=document.querySelector('.k-bar').getBoundingClientRect();return[r.left+10,r.top+6]});
    await drag(b[0],b[1],[10,40,90]);
    eq(await pad(),true,'drag on the bar');
    /* (a tap on the page has always put the pad away - kit.js, "a tap outside the pad"; that is not this) */
    await touch('touchStart',195,250);await touch('touchMove',195,253);await pg.waitForTimeout(50);
    eq(await ev(()=>getComputedStyle(document.documentElement).getPropertyValue('--padh')===document.getElementById('kpad').offsetHeight+'px'&&document.getElementById('kpad').style.transform===''),true,'3 px of a finger is not a drag');
    await touch('touchCancel',195,253);await pg.waitForTimeout(100);
  });
  await t('the unit at the end opens the Unit sheet with every unit, the one in use ticked',async()=>{
    await pg.tap('#pf_ub');await settle();
    const r=await ev(()=>({h:document.querySelector('#scrim .sheetc h3').textContent,rows:[...document.querySelectorAll('#scrim [data-u]')].map(b=>[b.querySelector('.k-label').textContent,b.getAttribute('aria-pressed')]),pad:!!document.getElementById('kpad')}));
    eq(r,{h:'Unit',rows:[['g','false'],['serving (140 g)','true'],['pack (400 g)','false']],pad:false});
  });
  await t('picking pack from the sheet: 1 pack = 400 g = 1880 kcal, the unit and the grams follow, the pad is back on the amount',async()=>{
    await pg.tap('#scrim [data-u="2"]');await settle();
    const r=await ev(()=>({sheet:!!SHEET,unit:document.querySelector('#pf_ul').textContent.trim(),q:document.querySelector('#pf_q').value,g:pfGrams(),geq:document.querySelector('#pf_geq').textContent,pad:!!document.getElementById('kpad')}));
    eq(r,{sheet:false,unit:'pack',q:'1',g:400,geq:'· 400 g',pad:true});
    eq(await kcal(),'1880');
    await ev(()=>savePortion());await settle();
    eq(await ev(()=>ST.food.log.map(x=>[x.unit,x.qty,x.g])),[['упаковка (400 г)',1,400]]);
  });
  await t('grams from the sheet: 100 g, no grams in the unit button (they would say the same twice), and the bar keeps its height',async()=>{
    await open();
    const h0=await ev(()=>document.querySelector('.k-bar').getBoundingClientRect().height.toFixed(1));
    await pg.tap('#pf_ub');await settle();await pg.tap('#scrim [data-u="0"]');await settle();
    eq(await ev(()=>[document.querySelector('#pf_ub').textContent.trim(),document.querySelector('#pf_q').value,pfGrams(),document.querySelector('#pf_geq').textContent,
      getComputedStyle(document.querySelector('#pf_geq')).display,document.querySelector('.k-bar').getBoundingClientRect().height.toFixed(1)]),['g','100',100,'','none',h0]);
  });
  await t('leaving the food page brings the tab bar back',async()=>{
    await ev(()=>{padClose();NAV=[];setTab('food');render()});await settle();
    eq(await ev(()=>getComputedStyle(document.getElementById('tabbar')).display!=='none'),true);
  });
  await t('no page errors',async()=>{if(P.errors.length)throw new Error(P.errors.join(' | '))});
  console.log('\n'+pass+' passed, '+fail+' failed');
  await P.close();process.exit(fail?1:0);
})();
