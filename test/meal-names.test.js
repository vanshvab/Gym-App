/* OVERHUMAN — a meal of My day has a name, and When to eat is a screen (Ivan, 23 Dec: «Було б гарно мати
   можливість їх перейменовувати», «Це меню не повинно бути попапом. Я повинен мати змогу повернутися в нього»).

   Through the running app: the pencil of a meal opens Rename, the new name is in My day, in the diary and in When to
   eat, and after a reload; a meal that is moved or a neighbour that is deleted leaves each name with its own meal;
   My day opened from When to eat goes back to it.

     node test/meal-names.test.js */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
const is=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))};
(async()=>{
  /* breakfast 08:20, lunch 14:30, two snacks 17:45 and 19:00, dinner 21:00: lunch is the one nearest 13:00 */
  const DAY="ST.profile.day={wk:{wake:465,meals:[500,870,1065,1140,1260],sleep:1380},we:null,train:{days:[],at:1050},at:Date.now()};ST.food.meals=[];save();";
  const P=await boot({lang:'en',clock:'2026-12-09T12:00:00',state:DAY+"TAB='me';NAV=[{screen:'settings',params:{}},{screen:'day',params:{}}]"});
  if(!P){console.log('SKIP no browser\n\n0 passed, 0 failed');process.exit(0)}
  const p=P.page, ev=(f,a)=>p.evaluate(f,a), wait=()=>p.waitForTimeout(350);
  p.setDefaultTimeout(5000);p.setDefaultNavigationTimeout(30000);
  const names=()=>ev(()=>[...document.querySelectorAll('.dayml .dtbtn')].map(b=>b.querySelector('.grow').textContent+' '+b.querySelector('b').textContent));
  const day=async()=>{await ev(()=>{TAB='me';NAV=[{screen:'settings',params:{}},{screen:'day',params:{}}];render()});await wait()};
  const rename=async(i,name)=>{await p.locator('.dayml').nth(i).locator('.k-icon').first().click();await p.waitForSelector('#me_n');
    await p.fill('#me_n',name);await p.click('[data-save]');await wait()};
  await t('each meal is called what the diary calls it',async()=>{
    await day();
    is(await names(),['Breakfast 08:20','Lunch 14:30','Snack 17:45','Snack 19:00','Dinner 21:00']);
  });
  await t('the pencil renames a meal: My day, the diary and When to eat all show the new name, and a reload keeps it',async()=>{
    await rename(3,'Shake');
    is(await ev(()=>NAV.map(x=>x.screen)),['settings','day'],'after Save');
    is((await names())[3],'Shake 19:00');
    is(await ev(()=>dayMeals(today()).map(mealName)),['Breakfast','Lunch','Snack','Shake','Dinner'],'the diary');
    await p.reload({waitUntil:'load'});await p.waitForTimeout(800);await day();
    is((await names())[3],'Shake 19:00','after a reload');
    await ev(()=>{NAV=[{screen:'settings',params:{}},{screen:'mealTimes',params:{}}];render()});await wait();
    is(await ev(()=>[...document.querySelectorAll('.msecard b')].map(b=>b.textContent)),['Breakfast','Lunch','Snack','Shake','Dinner'],'When to eat');
  });
  await t('a meal deleted or moved: every other name stays with its own meal',async()=>{
    await day();
    await ev(()=>dayMealDrop(2));await wait();
    is(await names(),['Breakfast 08:20','Lunch 14:30','Shake 19:00','Dinner 21:00'],'the snack before it deleted');
    await ev(()=>dayMealS(2,'10:30'));await wait();
    is(await names(),['Breakfast 08:20','Shake 10:30','Lunch 14:30','Dinner 21:00'],'moved to the morning');
    await ev(()=>dayMealDrop(1));await wait();
    is(await names(),['Breakfast 08:20','Lunch 14:30','Dinner 21:00'],'deleted itself');
    await ev(()=>dayMealAdd());await wait();
    is((await names()).filter(x=>/Shake/.test(x)),[],'a new meal does not take the deleted one\'s name');
  });
  await t('a weekend meal the weekdays do not have can be renamed',async()=>{
    await ev(()=>{const r=dayEdit();r.wk.meals=[500,1260];r.we={wake:540,meals:[600,840,1020,1200],sleep:1440};ST.food.meals=[];save();viewSet('day.part','we')});await day();
    is(await names(),['Breakfast 10:00','Lunch 14:00','Snack 17:00','Dinner 20:00']);
    await rename(2,'Fruit');
    is((await names())[2],'Fruit 17:00');
    await ev(()=>viewSet('day.part','wk'));
  });
  await t('When to eat is a screen: My day opens over it, Back returns to it, then to where it was opened from',async()=>{
    await ev(()=>{NAV=[{screen:'settings',params:{}},{screen:'setFood',params:{}}];render()});await wait();
    await p.click('#p_meals');await wait();
    is(await ev(()=>[NAV.map(x=>x.screen),!!SHEET]),[['settings','setFood','mealTimes'],false]);
    await p.click('.daylink');await wait();
    is(await ev(()=>NAV[NAV.length-1].screen),'day');
    await p.click('.k-back');await wait();
    is(await ev(()=>[NAV.map(x=>x.screen),!!document.querySelector('.mstl')]),[['settings','setFood','mealTimes'],true]);
    await p.click('.k-back');await wait();
    is(await ev(()=>NAV.map(x=>x.screen)),['settings','setFood']);
  });
  await t('Done says the hours are known: the diary stops asking for them',async()=>{
    await ev(()=>{delete ST.settings.meal;TAB='food';NAV=[];setFoodView('hours');render()});await wait();
    is(await ev(()=>!!document.querySelector('.mwhint')),true,'the diary asks first');
    await p.click('.mwhint .primary');await wait();
    await ev(()=>[...document.querySelectorAll('.k-screen .k-btn')].pop().click());await wait();
    is(await ev(()=>[NAV.length,!!document.querySelector('.mwhint')]),[0,false]);
  });
  is(P.errors,[],'page errors');
  await P.close();console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log(e);console.log('\n0 passed, 1 failed');process.exit(1)});
