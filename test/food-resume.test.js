/* OVERHUMAN — opening the app after it was closed on Add food never shows an
   empty Add food page (Ivan, 14 Dec, iPhone, light, English: «Коли входжу в
   апку, у мене висить така хрінь» — a screenshot of "Add food" with a back
   arrow over nothing at all, the Food tab lit).

   The cause: the food's page (screen 'portion') kept its food and its choices
   only in the page's memory (PF, PFST). iOS stops the app in the background;
   the next start put the stack back (rule 3 of core/resume.js) and the page
   had nothing to draw but its title. Now the food and the choices ride in the
   screen's entry, so the page comes back whole; a record kept before that, with
   no food in it (the one on Ivan's phone), opens the diary instead. The same
   held for New meal ('mealedit', ME).

   Every reload here is a real one (page.reload), as iOS killing the app is.
   Real Open Food Facts reply 7622202249785 (Freia Melkesjokolade).
   Worked out by hand:
     lunch is the meal nearest 13:00 of the lifter's day; it is empty, so a
       food put there takes the meal's own time, which the page says as
       "Lunch · <time>" — read off the page before the reload and compared after;
     2 g of the chocolate: 552 kcal/100 g × 2 / 100 = 11.04 → "11" kcal.

     node test/food-resume.test.js
*/
const {boot}=require('./probe.js');
const RAW=require('./fixtures/real/off-products.json')['7622202249785'];
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-14T12:20:00',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,colorScheme:'light'}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), settle=()=>pg.waitForTimeout(350);
  const reload=async()=>{await pg.reload();await pg.waitForFunction(()=>typeof ST!=='undefined'&&typeof NAV!=='undefined'&&!!document.querySelector('#tabbar'));await pg.waitForTimeout(700)};
  /* What is on screen, read by selector: the food page, the search, the diary. */
  const look=()=>ev(()=>({nav:NAV.map(x=>x.screen),tab:TAB,
    page:!!document.querySelector('#view .pfx')&&!!document.querySelector('#pf_q')&&!!document.querySelector('#pf_add'),
    name:(document.querySelector('#view .pfname')||{}).textContent||'',
    q:(document.querySelector('#pf_q')||{}).value||'',
    when:(document.querySelector('#pf_tv')||{}).textContent||'',
    kcal:(document.querySelector('#pf_body .num')||{}).textContent||'',
    search:!!document.querySelector('#srch #sq'),
    diary:!!document.querySelector('#view button[onclick="addAt(null)"]')}));
  const food=async()=>{await ev(r=>openPortion(Object.assign(offFood(r),{code:'7622202249785'})),RAW);await settle()};
  const fresh=async()=>{await ev(()=>{if(SHEET)closeSheet();NAV=[];setTab('food');FDAY=today();render()});await settle()};

  await t('the diary\'s "+ Add food", a food, an amount and Lunch chosen; the app is closed and opened: the same page, whole',async()=>{
    await fresh();
    await pg.tap('#view button[onclick="addAt(null)"]');await settle();
    eq((await look()).search,true,'the search opened');
    await food();
    await ev(()=>{if(typeof padClose==='function')padClose();const q=document.querySelector('#pf_q');q.value='2';pfCalc()});await settle();
    await pg.tap('#pf_t');await settle();await pg.tap('#scrim [data-w="l"]');await settle();
    const was=await look();
    eq([was.page,was.q,/^Lunch · \d\d:\d\d$/.test(was.when)],[true,'2',true],'before');
    await ev(()=>document.dispatchEvent(new Event('visibilitychange')));
    await reload();
    const now=await look();
    eq(now.nav,['search','portion'],'the stack');
    eq(now.page,true,'the amount field and Add are on the page — not a title over nothing');
    eq(now.name,was.name,'the food');
    eq(now.q,'2','the amount typed');
    eq(now.when,was.when,'the meal chosen');
    eq(now.kcal,'11','2 g × 552 kcal / 100 g');
  });
  await t('Back from the page put back: the search, then the Food diary',async()=>{
    await ev(()=>navBack());await settle();
    const s=await look();eq([s.nav,s.search],[['search'],true]);
    await ev(()=>navBack());await settle();
    const d=await look();eq([d.nav,d.tab,d.diary],[[],'food',true]);
  });
  await t('Add on the page put back logs the food into lunch, and lands on the diary',async()=>{
    await fresh();await pg.tap('#view button[onclick="addAt(null)"]');await settle();await food();
    await ev(()=>{if(typeof padClose==='function')padClose();const q=document.querySelector('#pf_q');q.value='30';pfCalc()});await settle();
    await pg.tap('#pf_t');await settle();await pg.tap('#scrim [data-w="l"]');await settle();
    const n0=await ev(()=>ST.food.log.length);
    await reload();
    await ev(()=>{if(typeof padClose==='function')padClose()});
    await ev(()=>savePortion());await settle();
    const r=await ev(()=>{const e=ST.food.log[ST.food.log.length-1];return [ST.food.log.length,e.code||null,e.g,e.mid]});
    eq(r,[n0+1,'7622202249785',30,'l']);
    const d=await look();eq([d.nav,d.diary],[[],true]);
  });
  await t('from a meal\'s own "+ Add" (Breakfast): after the restart the page still logs into Breakfast',async()=>{
    await fresh();
    await ev(()=>addToMeal('b'));await settle();await food();
    const was=await look();
    await reload();
    const now=await look();
    eq([now.page,now.when],[true,was.when]);
    eq(/^Breakfast · /.test(now.when),true,'says Breakfast');
  });
  await t('a start from a record kept before the fix — Add food with no food in it, as on Ivan\'s phone — opens the Food diary, never an empty page',async()=>{
    await ev(()=>{if(SHEET)closeSheet();TAB='food';NAV=[{screen:'search',params:{id:'food'}},{screen:'portion',params:{}}];saveUI()});
    /* the page is hidden with this record and opened again */
    await pg.evaluate(()=>{window.addEventListener('pagehide',function(){TAB='food';NAV=[{screen:'search',params:{id:'food'}},{screen:'portion',params:{}}];saveUI()})});
    await reload();
    const d=await look();
    eq([d.nav,d.tab,d.diary,d.page],[[],'food',true,false]);
    eq(await ev(()=>JSON.parse(localStorage.getItem('overhuman.ui')).nav),[],'the record now says the diary');
  });
  await t('New meal, a name typed; the app is closed and opened: the form, with the name',async()=>{
    await fresh();
    await ev(()=>mealEdit(null));await settle();
    await ev(()=>{const e=document.querySelector('#me_n');e.value='Second breakfast';e.dispatchEvent(new Event('input',{bubbles:true}))});await pg.waitForTimeout(500);
    await reload();
    eq(await ev(()=>[NAV.map(x=>x.screen),(document.querySelector('#me_n')||{}).value,!!document.querySelector('#me_t'),!!SHEET]),
      [['mealedit'],'Second breakfast',true,false]);
    await ev(()=>navBack());await settle();
    eq((await look()).diary,true,'Back: the diary');
  });
  await t('New meal from a record with nothing in it opens the Food diary',async()=>{
    await pg.evaluate(()=>{window.addEventListener('pagehide',function(){TAB='food';NAV=[{screen:'mealedit',params:{}}];saveUI()})});
    await reload();
    const d=await look();eq([d.nav,d.diary],[[],true]);
  });
  if(P.errors&&P.errors.length)console.log('page errors: '+P.errors.join(' | '));
  console.log('\n'+pass+' passed, '+fail+' failed');
  await (P.close?P.close():P.browser&&P.browser.close());
  process.exit(fail?1:0);
})();
