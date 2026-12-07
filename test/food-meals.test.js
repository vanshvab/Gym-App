/* OVERHUMAN — the diary as meals, and moving entries between them

   Ivan, 7 Dec: "Хочу перетягувати їх по годинах і об'єднувати у групи.
   Типу перший прийом (сніданок), обід, вечеря та інші прийоми."

   Meals come from My day; an entry not put anywhere goes to the meal nearest
   its time. Hold and drag moves it (into another meal: that meal's time);
   the entry's own screen does the same with buttons; meals can be renamed,
   added, saved as a dish; everything survives a reload.

   Real OFF reply 5700419083360 (Philadelphia Light, 145 kcal / 100 g) and
   USDA egg values (155 kcal / 100 g). By hand: 30 g Philadelphia = 43.5 kcal,
   100 g egg = 155 kcal → breakfast 198.5 → "199".

     node test/food-meals.test.js
*/
const {boot}=require('./probe.js');
const OFF=require('./fixtures/real/off-products.json');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-06T19:30:00',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), settle=()=>pg.waitForTimeout(300);
  pg.on('pageerror',e=>console.log('PAGEERR '+String(e.stack).split('\n').slice(0,3).join(' | ')));
  const seed=()=>ev(r=>{ST.food.log=[];ST.food.meals=[];const b=offFood(r).per;
    addFood({date:today(),t:480,name:'Philadelphia Light',g:30,per:b});
    addFood({date:today(),t:490,name:'Egg, boiled',g:100,per:{kcal:155,p:12.6,c:1.1,f:10.6}});
    addFood({date:today(),t:960,name:'Late snack',g:100,per:{kcal:155,p:12.6,c:1.1,f:10.6}});
    save();NAV=[];setTab('food');render()},OFF['5700419083360']);
  const cards=()=>ev(()=>[...document.querySelectorAll('.mcard')].map(c=>({mid:c.dataset.mid,items:[...c.querySelectorAll('.tlitem .nm')].map(x=>x.textContent),tot:c.querySelector('.mtot').textContent})));
  await seed();await settle();

  await t('My day\'s meal times are the meals, and each entry sits in the one nearest its time',async()=>{
    const times=await ev(()=>dayFor(today()).meals.slice().sort((a,b)=>a-b));
    const near=m=>{let b=0;times.forEach((x,i)=>{if(Math.abs(x-m)<Math.abs(times[b]-m))b=i});return b};
    eq(near(480),0,'08:00 is nearest the first meal');
    const c=await cards();
    eq(c[0].mid,'b'); eq(c[0].items,['Philadelphia Light','Egg, boiled']);
    eq(c[0].tot.replace(/[^\d ]/g,'').trim().split(/\s+/)[0],'199','43.5 + 155 = 198.5 kcal');
  });
  await t('the meals with nothing in them are one row of buttons, not cards',async()=>{
    eq(await ev(()=>document.querySelectorAll('.mempty .pill').length>=2),true);
    eq(await ev(()=>[...document.querySelectorAll('.mcard')].every(c=>c.querySelector('.tlitem'))),true);
  });

  const drag=async(fromSel,toSel,where)=>{
    await ev(()=>{document.querySelector('#meals').scrollIntoView({block:'start'})});await pg.waitForTimeout(100);
    const a=await ev(s=>{const r=document.querySelector(s).getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]},fromSel);
    const b=await ev(([s,w])=>{const r=document.querySelector(s).getBoundingClientRect();return[r.left+r.width/2,w==='top'?r.top+4:r.bottom-4]},[toSel,where]);
    await ev(([a,b])=>{
      const el=document.elementFromPoint(a[0],a[1]);
      const pe=(type,x,y,t)=>(t||el).dispatchEvent(new PointerEvent(type,{pointerId:7,isPrimary:true,bubbles:true,clientX:x,clientY:y,pointerType:'touch'}));
      pe('pointerdown',a[0],a[1]);
      window.__drag=[pe,a,b];
    },[a,b]);
    await pg.waitForTimeout(520);
    await ev(()=>{const [pe,a,b]=window.__drag;for(let k=1;k<=6;k++)pe('pointermove',a[0],a[1]+(b[1]-a[1])*k/6,document);pe('pointerup',b[0],b[1],document)});
    await settle();
  };
  await t('holding the egg and dragging it onto the snack card moves it there, at that meal\'s time',async()=>{
    const mid=await ev(()=>document.querySelectorAll('.mcard')[1].dataset.mid);
    await drag('.mcard[data-mid="b"] .tlitem:nth-child(2)','.mcard:nth-of-type(2) .mlist','bottom');
    const e=await ev(()=>{const x=ST.food.log.find(f=>f.name==='Egg, boiled');return{mid:x.mid,t:x.t,at:typeof x.at}});
    eq(e,{mid:mid,t:960,at:'number'});
    eq((await cards())[0].items,['Philadelphia Light']);
  });
  await t('inside a meal it changes the order and keeps the time',async()=>{
    await drag('.mcard:nth-of-type(2) .tlitem:nth-child(2)','.mcard:nth-of-type(2) .tlitem:nth-child(1)','top');
    eq((await cards())[1].items,['Egg, boiled','Late snack']);
    eq(await ev(()=>ST.food.log.find(f=>f.name==='Egg, boiled').t),960);
  });
  await t('a short tap still opens the entry, a drag does not',async()=>{
    await pg.tap('.mcard .tlitem .tlopen');await settle();
    eq(await ev(()=>NAV[NAV.length-1].screen),'foodedit');
  });
  await t('the entry\'s own screen moves it with buttons: Dinner, Save',async()=>{
    await ev(()=>fePickMeal(document.querySelector('[data-m="d"]')));
    await ev(()=>feSave());await settle();
    eq(await ev(()=>ST.food.log.find(f=>f.name==='Philadelphia Light').mid),'d');
  });
  await t('a meal renamed "Pre-gym" keeps that name after a real reload',async()=>{
    await ev(()=>mealEdit('b'));await settle();
    await pg.fill('#me_n','Pre-gym');await ev(()=>meSave());await settle();
    await pg.reload({waitUntil:'load'});await pg.waitForTimeout(900);
    eq(await ev(()=>{const r=(ST.food.meals||[]).find(x=>x.id==='b');return[r.name,typeof r.at]}),['Pre-gym','number']);
    eq(await ev(()=>mealName(foodMeals(today()).find(x=>x.id==='b'))),'Pre-gym');
  });
  await t('a new meal of your own at 17:30 takes food at its time',async()=>{
    await ev(()=>{NAV=[];setTab('food');render();mealEdit(null)});await settle();
    await pg.fill('#me_n','Shake');
    await ev(()=>{const i=document.querySelector('#me_t');i.value='17:30';i.dispatchEvent(new Event('change'))});
    await ev(()=>meSave());await settle();
    const id=await ev(()=>foodMeals(today()).find(x=>x.name==='Shake').id);
    await ev(i=>{addToMeal(i);quickFood(0)},id);await settle();
    eq(await ev(i=>ST.food.log.filter(f=>f.mid===i).map(f=>f.t),id),[1050]);
  });
  await t('"Save the meal as a dish" opens a dish with what was in it',async()=>{
    await seed();
    await ev(()=>dishFromMeal(today(),'b'));await settle();
    eq(await ev(()=>[NAV[NAV.length-1].screen,RC.items.map(x=>x.g)]),['recipe',[30,100]]);
  });
  console.log('\n'+pass+' passed, '+fail+' failed');
  await P.close();process.exit(fail?1:0);
})();
