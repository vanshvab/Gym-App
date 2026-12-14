/* OVERHUMAN — "food can only be added for now; no way to choose breakfast/dinner"
   (Ivan, 14 Dec: «Намає вибору додати у сніданок чи вечерю чи щось інше. Лише
   на зараз. Було б гарно по кліку обирати.» — then: «по кліку на той час
   повинна бути вибірка. Чи на зараз, чи на якийсь інший час, чи у сніданок,
   вечерю, обід, чи та інший прийом.»)

   The food page's Time row opens one sheet, When: Now, the day's meals each at
   its time, New meal, and Another time on the wheels in the same sheet.

   The day is set by hand so every expected number is worked out here:
     meals at 08:00, 13:00, 18:30, 21:00 → Breakfast b 480, Lunch l 780,
       Snack s1 1110, Dinner d 1260 (foodMeals: first = b, last = d, the one
       nearest 13:00 = l, the rest snacks);
     breakfast already holds two entries, 07:45 (465) and 08:30 (510): a food
       put in breakfast takes its FIRST entry's time, 465 (moveFood's rule);
     lunch is empty: it takes the meal's own time, 780;
     another time 20:15 = 20·60 + 15 = 1215 → no meal stored (mid null); the
       diary puts it in the nearest meal: |1260−1215| = 45 < |1110−1215| = 105
       → Dinner, and the page says "Dinner · 20:15".
   Real Open Food Facts reply 7622202249785.

     node test/food-when.test.js
*/
const {boot}=require('./probe.js');
const RAW=require('./fixtures/real/off-products.json')['7622202249785'];
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-14T19:30:00',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), settle=()=>pg.waitForTimeout(350);
  const day=async()=>{await ev(()=>{
    ST.profile.day={wk:{wake:450,meals:[480,780,1110,1260],sleep:1380},we:null,train:{days:[0,2,4],at:1080},at:1};
    ST.food.meals=[];ST.food.log=[];
    addFood({date:today(),t:465,mid:'b',name:'Oats',g:60,per:{kcal:379,p:13,c:68,f:6.5}});
    addFood({date:today(),t:510,mid:'b',name:'Milk',g:200,per:{kcal:46,p:3.4,c:4.8,f:1.5}});
    save()})};
  /* the page the way a person reaches it: the diary, its Add, a food */
  const open=async(fromMeal)=>{
    await ev(([r,m])=>{if(SHEET)closeSheet();NAV=[];setTab('food');FDAY=today();render();
      FHOUR=null;FMEAL=null;FMEALT=null;
      if(m){addToMeal(m);}
      openPortion(Object.assign(offFood(r),{code:'7622202249785'}))},[RAW,fromMeal||null]);
    await settle();
  };
  const when=()=>ev(()=>document.querySelector('#pf_tv').textContent);
  /* what the food page added: everything but the two breakfast entries set up above */
  const stored=()=>ev(()=>ST.food.log.filter(x=>x.name!=='Oats'&&x.name!=='Milk').map(x=>[x.t,x.mid||null]));
  const pick=async(w)=>{await pg.tap('#pf_t');await settle();await pg.tap('#scrim [data-w="'+w+'"]');await settle()};

  await day();
  await open();
  await t('the page says when it logs — Now · 19:30 — and Time is a button that opens When',async()=>{
    eq(await when(),'Now · 19:30');
    eq(await ev(()=>document.querySelector('#pf_t').tagName),'BUTTON');
    await pg.tap('#pf_t');await settle();
    const s=await ev(()=>({h:document.querySelector('#scrim .sheetc h3').textContent,
      rows:[...document.querySelectorAll('#scrim [data-w]')].map(b=>[b.dataset.w,b.querySelector('.k-label').textContent,(b.querySelector('.k-value')||{}).textContent||'',b.getAttribute('aria-pressed')])}));
    eq(s.h,'When');
    eq(s.rows,[['now','Now','19:30','true'],['b','Breakfast','07:45','false'],['l','Lunch','13:00','false'],['s1','Snack','18:30','false'],
      ['d','Dinner','21:00','false'],['new','New meal','',null],['time','Another time','',null]]);
  });
  await t('the open When sheet survives a background redraw (renderBg)',async()=>{
    await ev(()=>renderBg());await settle();
    eq(await ev(()=>!!SHEET&&!!document.querySelector('#scrim [data-w="b"]')),true);
    await ev(()=>closeSheet());await settle();
  });
  await t('Breakfast picked: the entry goes into breakfast at its first entry\'s time (mid b, 465), and stays after a reload',async()=>{
    await pick('b');
    eq(await ev(()=>!!SHEET),false,'the sheet closed');
    eq(await when(),'Breakfast · 07:45');
    eq(await ev(()=>document.querySelector('#pf_add').textContent),'Add at 07:45');
    await ev(()=>savePortion());await settle();
    eq(await stored(),[[465,'b']]);
    await pg.reload();await pg.waitForFunction(()=>typeof ST!=='undefined'&&ST.food&&ST.food.log.length>2);await settle();
    eq(await stored(),[[465,'b']],'after reload');
    eq(await ev(()=>dayMeals(today()).find(g=>g.id==='b').items.length),3,'three entries in breakfast');
  });
  await t('an empty meal (Lunch) gives its own time: mid l, 780',async()=>{
    await day();await open();
    await pick('l');
    eq(await when(),'Lunch · 13:00');
    await ev(()=>savePortion());await settle();
    eq(await stored(),[[780,'l']]);
  });
  await t('Another time 20:15, after Breakfast was picked: no meal stored (mid null, 1215); the page and the diary both say Dinner',async()=>{
    await day();await open();
    await pick('b');
    eq(await ev(()=>PFST.mid),'b','breakfast first');
    await pick('time');
    eq(await ev(()=>document.querySelectorAll('#scrim .sheet').length),1,'one sheet, never a second on top');
    eq(await ev(()=>document.querySelector('#scrim .backlink').textContent),'‹ When');
    await ev(()=>{document.querySelector('#pfw_h').scrollTop=20*WH_ROW;document.querySelector('#pfw_m').scrollTop=15*WH_ROW});await settle();
    await pg.tap('#pfw_done');await settle();
    eq(await when(),'Dinner · 20:15');
    eq(await ev(()=>document.querySelector('#pf_add').textContent),'Add at 20:15');
    await pg.tap('#pf_t');await settle();
    eq(await ev(()=>[document.querySelector('#scrim [data-w="time"] .k-value').textContent,document.querySelector('#scrim [data-w="now"]').getAttribute('aria-pressed')]),['20:15','false'],'the sheet shows the time chosen');
    await ev(()=>closeSheet());await settle();
    await ev(()=>savePortion());await settle();
    eq(await stored(),[[1215,null]]);
    await pg.reload();await pg.waitForFunction(()=>typeof ST!=='undefined'&&ST.food&&ST.food.log.length>2);await settle();
    eq(await stored(),[[1215,null]],'after reload');
    eq(await ev(()=>dayMeals(today()).find(g=>g.items.some(x=>x.t===1215)).id),'d','the diary shows it in dinner');
  });
  await t('from a meal\'s own "+ Add", that meal is already chosen (Breakfast, ticked) and the entry goes into it',async()=>{
    await day();await open('b');
    eq(await ev(()=>PFST.mid),'b');
    /* the time "+ Add" has always given: the meal's last entry, 08:30 */
    eq(await when(),'Breakfast · 08:30');
    await pg.tap('#pf_t');await settle();
    eq(await ev(()=>[...document.querySelectorAll('#scrim [aria-pressed="true"]')].map(b=>b.dataset.w)),['b']);
    await ev(()=>closeSheet());await settle();
    await ev(()=>savePortion());await settle();
    eq(await stored(),[[510,'b']]);
  });
  await t('Now after a meal was chosen takes the meal away again (mid null, now)',async()=>{
    await day();await open('d');
    await pick('now');
    eq(await when(),'Now · 19:30');
    await ev(()=>savePortion());await settle();
    const s=await stored();
    eq([s.length,s[0][1],Math.abs(s[0][0]-1170)<=1],[1,null,true]);
  });
  await t('New meal opens its screen, and its Back comes back to When',async()=>{
    await day();await open();
    await pick('new');
    eq(await ev(()=>NAV[NAV.length-1].screen),'mealedit');
    await ev(()=>navBack());await settle();
    eq(await ev(()=>[NAV[NAV.length-1].screen,!!document.querySelector('#scrim [data-w="now"]')]),['portion',true]);
    await ev(()=>closeSheet());await settle();
  });
  await t('Full composition hides the pad and opens the section',async()=>{
    await day();await open();
    eq(await ev(()=>!!document.querySelector('#kpad')),true,'pad up at first');
    await pg.tap('#pf_fc');await settle();
    eq(await ev(()=>document.querySelector('.pfnut').open),true,'open');
    eq(await ev(()=>!document.querySelector('#kpad')),true,'pad gone');
  });
  console.log('\n'+pass+' passed, '+fail+' failed');
  await P.close();process.exit(fail?1:0);
})();
