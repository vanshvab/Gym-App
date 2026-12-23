/* OVERHUMAN — tapping + on a food in the search list leaves the list where it was

   Ivan, 15 Dec, forwarding what a person saw on Food › Add food: «Коли
   додаєш їжу з попередніх прийомів, треба, щоб екран не перекидав
   користувача доверху, а залишав там само, даючи можливість додати плюсиком
   кілька позицій, без потреби скролити вниз кожен раз. Зараз при натисканні
   плюсика відкидає наверх».

   The recents were fixed on 14 Dec (test/food-search-plus-stays.test.js).
   Two lists on the same screen still moved, because the + redrew the whole
   search:

     · the shop's results (Open Food Facts) are fetched once per query; the
       redraw drew the search without them, the list lost its height and fell
       to its top, and the rows the person was adding from were gone;
     · an own product, logged, became a new row of the recents, which stand
       above the own products — every own product moved down one row, and the
       next + logged the food above the one tapped.

   Here, on iPhone 13 with touch: the search opened from the Food tab, the
   person's own products (real catalogue rows saved the way "Own product"
   saves them) and the recorded real Open Food Facts products
   (test/fixtures/real/off-products.json, served through page.route); a real
   wheel scroll down, then three taps on three different +. After each the
   list is where it was to the pixel, the same food is under every +, and at
   the end the three are logged, each once.

     node test/food-search-plus-keeps-place.test.js
*/
const {boot}=require('./probe.js');
const OFF=require('./fixtures/real/off-products.json');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  const hits=Object.values(OFF);
  const wire=async pg=>{
    await pg.route(/openfoodfacts/,r=>r.fulfill({status:200,contentType:'application/json',
      body:JSON.stringify(/search\.openfoodfacts/.test(r.request().url())?{hits,count:hits.length,page:1}:{products:hits,count:hits.length})}));
  };
  let P;
  try{P=await boot({lang:'uk',seed:'lifter',clockRun:'2026-12-15T13:30:00',page:{viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true},wire})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), settle=()=>pg.waitForTimeout(400);

  /* Yesterday: 14 base foods eaten, so the recents are long; ten own products
     saved the way saveNewFood saves them (a base row's values, a name typed,
     no base link). */
  await ev(()=>{ST.food.log=[];ST.food.recent=[];ST.food.fav=[];
    FOOD_BASE.slice(0,14).forEach(function(x,i){addFood(Object.assign(foodCore(x),{name:x.name,date:'2026-12-14',t:8*60+i,g:100}))});
    ST.food.custom=FOOD_BASE.slice(30,40).map(function(x){const f=Object.assign(foodCore(x),{name:baseName(x)+' (мій)',src:'custom',code:null});delete f.base;return f});
    save();NAV=[];setTab('food');render()});
  await settle();

  /* Scroll the list down by wheel over it, then the three + in the upper part
     of the box (clear of the toast at the bottom), filtered by `sel`. */
  async function scrollAndPick(sel){
    const box=await ev(()=>{const s=document.querySelector('#sres');if(!s)return null;const r=s.getBoundingClientRect();
      return{x:r.left+r.width/2,y:r.top+r.height/2,top:r.top,bottom:r.bottom,h:s.scrollHeight,c:s.clientHeight,screen:NAV.length&&NAV[NAV.length-1].screen}});
    if(!box||box.screen!=='search'||box.h<box.c+400)throw new Error('ASSUMPTION BROKEN — the search open with a list taller than the screen: '+JSON.stringify(box));
    await pg.mouse.move(box.x,box.y);
    for(let k=0;k<12;k++){await pg.mouse.wheel(0,300);await pg.waitForTimeout(60)}
    await settle();
    const y0=await ev(()=>document.querySelector('#sres').scrollTop);
    if(!(y0>300))throw new Error('ASSUMPTION BROKEN — the wheel did not scroll the list: '+y0);
    /* bring the wanted rows into the upper part if they are not there yet */
    const targets=await ev(a=>{const b=a.box;
      return[...document.querySelectorAll(a.sel)].map(x=>{const r=x.getBoundingClientRect();
        return{x:r.left+r.width/2,y:r.top+r.height/2,top:r.top,bottom:r.bottom,name:x.closest('.frow').querySelector('.nm').textContent}})
        .filter(r=>r.top>b.top+20&&r.bottom<b.top+(b.bottom-b.top)*0.65).slice(0,3)},{box,sel});
    if(targets.length<3)throw new Error('ASSUMPTION BROKEN — three + of '+sel+' on screen after the scroll: '+JSON.stringify(targets));
    return{y0,targets};
  }
  const under=p=>ev(p=>{const e=document.elementFromPoint(p.x,p.y);const b=e&&e.closest('.addic');
    return b?b.closest('.frow').querySelector('.nm').textContent:null},p);
  /* the name as the row reads it: the same escaping undone by the DOM */
  const logged=()=>ev(()=>ST.food.log.filter(e=>e.date===today()).map(e=>{const d=document.createElement('div');d.innerHTML=tr(usr(e.name));return d.textContent}));
  const clean=s=>s.replace(/[\u0001\u0002]/g,'');

  async function threePlus(y0,targets){
    const before=(await logged()).length;
    for(const p of targets){
      eq(await under(p),p.name,'before the tap, the + at '+Math.round(p.y)+' belongs to');
      await pg.touchscreen.tap(p.x,p.y);await settle();
      eq(await ev(()=>NAV.length&&NAV[NAV.length-1].screen),'search','still on the search');
      const y=await ev(()=>document.querySelector('#sres').scrollTop);
      if(y!==y0)throw new Error('after + on "'+p.name+'" the list moved from '+y0+' to '+y);
      for(const q of targets)eq(await under(q),q.name,'after + on "'+p.name+'", the + at '+Math.round(q.y)+' belongs to');
      eq(await ev(()=>!!document.querySelector('#island .ibody')),true,'the toast says it was added');
    }
    eq((await logged()).slice(before).map(clean).sort(),targets.map(p=>clean(p.name)).sort(),'the three tapped are logged, each once');
  }

  await t('tapping + on a food in the search list leaves the list where it was — own products',async()=>{
    await ev(()=>addFoodSheet());await settle();
    const s=await scrollAndPick('#sres .flist:last-of-type .frow .addic');
    if(!s.targets.every(p=>/\(мій\)/.test(p.name)))throw new Error('ASSUMPTION BROKEN — the rows picked are not own products: '+s.targets.map(p=>p.name));
    await threePlus(s.y0,s.targets);
    await ev(()=>back());await settle();
  });

  await t('tapping + on a food in the search list leaves the list where it was — shop results',async()=>{
    await ev(()=>{NAV=[];setTab('food');render();addFoodSheet()});await settle();
    await pg.fill('#sq','');await pg.type('#sq','сир');await ev(()=>searchGo());
    await pg.waitForFunction(()=>document.querySelectorAll('#slive .frow').length>=10,null,{timeout:5000})
      .catch(()=>{throw new Error('ASSUMPTION BROKEN — the recorded shop products were not listed')});
    const s=await scrollAndPick('#slive .frow .addic');
    const shop=await ev(()=>document.querySelectorAll('#slive .frow').length);
    await threePlus(s.y0,s.targets);
    eq(await ev(()=>document.querySelectorAll('#slive .frow').length),shop,'the shop results are still listed');
    eq(await ev(()=>document.querySelector('#sq').value),'сир','the query is kept');
  });

  /* The same list, redrawn by nobody's tap: a sync, Garmin or a timer calls
     renderBg() while the search is open with the shop's results on it. The
     redraw drew the search without them (they are fetched once per query) and
     the list fell to its top. The field is blurred first: with the keyboard
     up renderBg already waits for the typing to end, and the person scrolling
     the results has put the keyboard away. */
  await t('a sync landing while the search is open leaves the shop results, the query and the list where they were',async()=>{
    await ev(()=>{NAV=[];setTab('food');render();addFoodSheet()});await settle();
    await pg.fill('#sq','');await pg.type('#sq','сир');await ev(()=>searchGo());
    await pg.waitForFunction(()=>document.querySelectorAll('#slive .frow').length>=10,null,{timeout:5000})
      .catch(()=>{throw new Error('ASSUMPTION BROKEN — the recorded shop products were not listed')});
    const s=await scrollAndPick('#slive .frow .addic');
    await ev(()=>{const i=document.querySelector('#sq');if(i)i.blur()});
    const shop=await ev(()=>[...document.querySelectorAll('#slive .frow .nm')].map(x=>x.textContent));
    const drawn=await ev(()=>renderBg());
    if(drawn!==true&&drawn!==false)throw new Error('ASSUMPTION BROKEN — renderBg did not answer: '+drawn);
    await settle();
    eq(await ev(()=>[...document.querySelectorAll('#slive .frow .nm')].map(x=>x.textContent)),shop,'the shop results after the sync');
    eq(await ev(()=>document.querySelector('#sq').value),'сир','the query after the sync');
    eq(await ev(()=>document.querySelector('#sres').scrollTop),s.y0,'the list offset after the sync');
    /* and the + under the finger still logs the food it shows */
    await threePlus(s.y0,s.targets.slice(0,1));
  });

  if(P.errors.length){fail++;console.log('FAIL page errors: '+P.errors.join(' | '))}
  console.log('\n'+pass+' passed, '+fail+' failed');
  await P.close();process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
