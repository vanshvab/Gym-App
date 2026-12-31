/* OVERHUMAN — the diary's day: food for later, a meal as yesterday, a dish AI took apart, the evening's reminder

   Ivan, 31 Dec 2026, «Все крім 6» to a list: dinner written at 13:20 counts as eaten at once; what is in a dish AI added
   cannot be corrected; «Як учора» in one tap; «Обід не записано, додати?» in the evening, with a switch.
   Through the running app, the clock at 13:20 of 28 Dec 2026. The kcal are chosen round: rice 100 g = 130 kcal, chicken
   100 g = 165, oil 100 g = 884 (USDA), and every sum is worked out beside its check.
     node test/food-day-plan.test.js   */
const path=require('path'), {boot}=require('./probe.js');
let pass=0,fail=0;
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}

(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-28T13:20:00',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}});
  if(!P){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const p=P.page, errs=[], run=(f,x)=>p.evaluate(f,x), z=ms=>p.waitForTimeout(ms);
  p.setDefaultTimeout(8000);p.on('pageerror',e=>errs.push(e.message));
  /* rows: [days ago, minute, name, grams, kcal per 100 g, meal] */
  const day=async rows=>{await run(rows=>{if(SHEET)closeSheet();ST.food.log=[];ST.food.recent=[];ST.food.view='meals';ST.food.goals=Object.assign({},ST.food.goals,{kcal:2500,p:150,f:80,c:290});
    for(const [i,m,name,g,kcal,mid] of rows)logFood({name,per:{kcal,p:10,c:10,f:1},date:addDays(today(),-i),t:m,g,mid});
    save();NAV=[];setTab('food');setFoodView('meals');render()},rows);await z(250)};
  const text=s=>run(s=>[...document.querySelectorAll(s)].map(e=>e.textContent.replace(/[\s\u00a0\u202f]+/g,' ').trim()),s);

  await t('dinner written at 13:20 for 20:00 is planned, not eaten; what is left counts both',async()=>{
    await day([[0,480,'Rice',200,130,'b'],[0,1200,'Chicken',200,165,'d']]);          // 260 eaten, 330 planned
    const r=await run(()=>({ahead:dayAhead(today()).kcal,eaten:dayEaten(today()).kcal,all:dayTotals(today()).kcal,p:dayEaten(today()).p}));
    is(r,{ahead:330,eaten:260,all:590,p:20});
    const sub=(await text('.dhero .dsub'))[0];ok(/260 /.test(sub)&&/330 planned/.test(sub),sub);
    is(await text('.tlplan'),['Planned']);
  });
  await t('an hour or less ahead is eaten already; a past day has no plan, tomorrow is all plan',async()=>{
    is(await run(()=>{const f=(d,m)=>foodIsAhead({date:addDays(today(),d),t:m}),n=minsNow();return[f(0,n+60),f(0,n+61),f(0,n-5),f(-1,1300),f(1,60),foodIsAhead({date:today()})]}),[false,true,false,false,true,false]);
  });
  await t('«Already eaten» takes the present time, stays dinner, and Undo puts the plan back',async()=>{
    await p.tap('.tlate');await z(250);
    let e=await run(()=>{const x=ST.food.log.find(x=>x.name==='Chicken');return{d:minsNow()-x.t,mid:x.mid,n:dayAhead(today()).n,k:dayEaten(today()).kcal}});ok(e.d>=0&&e.d<=1,'time '+e.d);is([e.mid,e.n,e.k],['d',0,590]);
    is(await text('.tlplan'),[]);
    await run(()=>document.querySelector('#island .iact').click());await z(250);
    is(await run(()=>{const x=ST.food.log.find(x=>x.name==='Chicken');return[x.t,x.mid,dayAhead(today()).kcal]}),[1200,'d',330]);
  });
  await t('when the plan\'s hour comes the day\'s card counts it by itself',async()=>{
    await run(()=>{const x=ST.food.log.find(x=>x.name==='Chicken');x.t=minsNow()+61;render()});is(await p.getAttribute('.dhero','data-ahead'),'1');
    await run(()=>{ST.food.log.find(x=>x.name==='Chicken').t=minsNow()+FOOD_AHEAD;nowPaint()});await z(300);
    is(await p.getAttribute('.dhero','data-ahead'),'0');
  });

  await t('breakfast as yesterday: one tap writes the same foods and amounts today, Undo takes them off',async()=>{
    await day([[1,480,'Rice',200,130,'b'],[1,485,'Chicken',100,165,'b'],[1,1200,'Dinner rice',300,130,'d']]);   // 260 + 165
    const rows=await text('.fagr b');ok(rows.length===1&&/^Breakfast/.test(rows[0])&&/yesterday/i.test(rows[0]),JSON.stringify(rows)+' (dinner is not due at 13:20)');
    ok(/425 kcal/.test((await text('.fagr .grow .tiny'))[0]),'its kcal');
    await p.tap('.fagr .addic');await z(300);
    const l=()=>run(()=>ST.food.log.filter(e=>e.date===today()).map(e=>[e.name,e.g,e.t,e.mid]).sort((a,b)=>a[2]-b[2]));
    is(await l(),[['Rice',200,480,'b'],['Chicken',100,485,'b']]);is(await text('.fagr'),[],'offered twice');
    is(await run(()=>ST.food.log.filter(e=>e.date===addDays(today(),-1)).length),3,'yesterday is untouched');
    await run(()=>document.querySelector('#island .iact').click());await z(300);is(await l(),[]);
  });
  await t('nothing yesterday: the last day within a week, by its date; eight days ago is not offered',async()=>{
    await day([[7,480,'Rice',200,130,'b']]);const b=await text('.fagr b');ok(/21/.test(b[0])&&!/yesterday/i.test(b[0]),JSON.stringify(b));
    await day([[8,480,'Rice',200,130,'b']]);is(await text('.fagr'),[]);
  });

  /* rice 200 g + chicken 100 g + oil 10 g = 260 + 165 + 88.4 = 513.4 kcal in 310 g */
  const wok=()=>run(()=>{if(SHEET)closeSheet();ST.food.log=[];ST.food.recent=[];const m=(name,g,kcal)=>({name,g,per:{kcal,p:5,c:5,f:5}});
    logFood(Object.assign(recipeFood({name:'Wok "X"',items:[m('Rice',200,130),m('Chicken',100,165),m('Oil',10,884)]}),{ai:1,date:today(),t:720,g:310}));
    NAV=[];setTab('food');editEntry(ST.food.log[0].id)});
  const entry=()=>run(()=>{const e=ST.food.log[0];return{g:e.g,kcal:Math.round(e.per.kcal*e.g/100),parts:entryParts(e).map(x=>[x.name,x.g])}});
  await t('a dish AI took apart: an ingredient corrected on its entry changes the whole, only after Save',async()=>{
    await wok();await z(400);is((await entry()).kcal,513);
    is((await text('.feparts .sypn')),['Rice','Chicken','Oil']);
    const step=await run(()=>feParts()[0].g);await p.tap('.feparts li:nth-child(1) button:nth-of-type(1)');await z(150);
    const g=await run(()=>feParts()[0].g);ok(g<step,'less rice: '+g);is((await entry()).g,310,'written before Save');
    is(await p.inputValue('#fe_q'),String(110+g),'the whole follows');
    await run(()=>feSave());await z(400);
    const e=await entry();is([e.g,e.parts[0]],[110+g,['Rice',g]]);is(e.kcal,Math.round(1.3*g+165+88.4));
    is(await run(()=>Math.round(ST.food.recent.find(x=>x.ai).per.kcal)),Math.round((1.3*g+165+88.4)/(110+g)*100),'the next time it is right');
  });
  await t('half of the dish: every part halves; an ordinary food has no such list',async()=>{
    await wok();await z(300);is(await run(()=>entryParts(Object.assign({},ST.food.log[0],{g:155})).map(x=>x.g)),[100,50,5]);
    await day([[0,480,'Rice',200,130,'b']]);await run(()=>editEntry(ST.food.log[0].id));await z(300);is(await text('.feparts'),[]);
  });

  await t('«buckwheat 80 g»: dry or cooked is one tap, and the next time it opens as chosen',async()=>{
    const say=()=>run(()=>{NAV=[];SAY=null;SAY=sayNow();SAY.t='buckwheat 80 g';setTab('food');go('say')}).then(()=>z(300));
    const kcal=()=>run(()=>{const l=sayRows(sayEdit())[0];return[l.o.x.base,Math.round(l.o.x.per.kcal*sayG(l)/100)]});
    await run(()=>{ST.food.recent=[];ST.food.log=[]});await say();is((await kcal())[0],'buck-c');
    await p.tap('.syopt button >> nth=0');await z(200);is(await kcal(),['buck-r',277]);                       // USDA 346 kcal per 100 g dry
    await run(()=>{const x=baseById('buck-r');logFood(Object.assign(foodCore(x),{name:baseName(x),date:today(),t:480,g:80}))});
    await say();is(await kcal(),['buck-r',277],'forgotten');
  });

  const miss=()=>run(()=>{const x=gapPlanItems()[0];return x&&[x.p.miss,x.done]});
  await t('the evening asks about the main meals with nothing written, only of a person who keeps the diary',async()=>{
    const past=n=>Array.from({length:n},(_,i)=>[i+1,720,'Rice',200,130,'l']);
    await day([...past(2),[0,480,'Rice',200,130,'b']]);is(await run(()=>gapPlanItems()),[],'two days of seven are not a diary');
    await day([...past(3),[0,480,'Rice',200,130,'b']]);is(await miss(),[['l','d'],false]);
    is(await run(()=>gapPlanItems().slice(1).map(x=>x.p.miss.join(''))),Array(6).fill('bld'));
    await day([...past(3),[0,480,'Rice',200,130,'b'],[0,720,'Rice',200,130,'l'],[0,1200,'Rice',200,130,'d']]);is(await miss(),[[],true]);
    /* the day's calories are in: nothing says a meal is missing */
    await day([...past(3),[0,720,'Big lunch',2500,165,'l']]);is(await miss(),[[],true]);
  });
  await t('an hour after the last meal, never before 19:00 or after 21:30',async()=>{
    is(await run(()=>{const real=foodMeals,at=m=>{foodMeals=()=>[{t:480},{t:m}];return gapTime(today())};const r=[at(960),at(1170),at(1320)];foodMeals=real;return r}),[1140,1230,1290]);
  });
  await t('its switch is in the notifications and stays off',async()=>{
    is(await run(()=>gapRemindOn()),true);await run(()=>{window.__p=pushState;pushState=()=>'on';notifSheet()});await z(200);ok(await p.$('[onclick*="notifSetGap"],[onchange*="notifSetGap"]'),'no switch');
    await run(()=>notifSetGap('0'));is(await run(()=>[gapRemindOn(),ST.settings.gapRemind]),[false,false]);
  });
  await t('the push names the meals in both languages and opens the food page; a strange plan keeps b, l, d only',async()=>{
    const {_test:T,savePlan}=await import(path.join(__dirname,'../worker/push.js'));
    const m=T.planMsg('gap',{date:'2026-12-28',p:{miss:['l','d']}}), en=T.localize(m,'en'), uk=T.localize(m,'uk');
    is([en.title,en.body,uk.title,m.url],['Not logged: lunch, dinner','Add it now?','Не записано: обід, вечеря','/?open=food']);
    const W=await require('./worker-harness.js').boot({}), u=W.user('gap','Gap');
    const r=await W.call('POST','push/plan',{kind:'gap',on:true,tz:'Europe/Oslo',items:[{date:'2026-12-28',time:'21:30',done:false,p:{miss:['d','l','<b>','x']}}]},u);
    ok(r.status===200||r.ok,'refused '+JSON.stringify(r).slice(0,200));
    const row=await W.DB.prepare("SELECT items FROM plans WHERE kind='gap'").first();is(JSON.parse(row.items)[0].p.miss,['l','d']);
  });
  await t('no page errors',async()=>is(errs,[]));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
