/* OVERHUMAN — the open day on the Nutrition screen is the day for everything

   Ivan opened yesterday, tapped water and ticked creatine, and both landed on
   today: the water and supplement cards asked today() while the header said
   "Yesterday". This runs the real app in a browser (iPhone 13 size), taps the
   real buttons, and checks where each thing landed — then reloads to prove it
   was saved, not only drawn.

   A day ahead: food may be planned there, nothing can be drunk or taken, and
   planned food counts in no total until the day comes.

     node test/food-days.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',page:{viewport:{width:390,height:844}},
    state:"setWaterOn(true);setWaterServe(250);if(!suppHas('creatine'))suppAdd('creatine');"+
          "ST.water.log={};suppEdit().log={};ST.food.log=ST.food.log.filter(x=>x.date<addDays(today(),-1));save();"})}catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page, v=e=>P.value(e);
  const Y=await v('addDays(today(),-1)'), T=await v('today()'), A=await v('addDays(today(),2)');
  const open=async d=>{await pg.evaluate(d=>{NAV=[];TAB='food';render();pickDay(d)},d);await pg.waitForTimeout(150)};
  const tap=async sel=>{const el=await pg.$(sel);if(!el)throw new Error('nothing to tap at '+sel);await el.click();await pg.waitForTimeout(120)};

  await t('yesterday: the water button adds to yesterday, today is untouched',async()=>{
    await open(Y);
    await tap('.wbtns .btn.primary');
    eq(await v(`[waterOf('${Y}'),waterOf('${T}')]`),[250,0]);
    await tap('.wbtns .btn.wic');                       // the undo takes it back from the same day
    eq(await v(`waterOf('${Y}')`),0);
    await tap('.wbtns .btn.primary');
  });
  await t('yesterday: ticking a supplement marks yesterday, not today',async()=>{
    await open(Y);
    await tap('.spck');
    eq(await v(`[suppTaken('creatine','${Y}'),suppTaken('creatine','${T}')]`),[true,undefined]);
    eq(await P.textOf('.sxready'),'1 / 1','the card counts the open day');
  });
  /* 80 g of the base list's canned tuna; its kcal per 100 g is read from the
     base, so the expected total is that × 0.8, rounded once. */
  await t('yesterday: food added on its page lands on yesterday and yesterday\'s total follows',async()=>{
    await open(Y);
    await pg.evaluate(()=>{openPortion(FOOD_BASE.find(x=>x.base==='tuna-can'));render()});await pg.waitForTimeout(200);
    await pg.fill('#pf_q','80');await pg.evaluate(()=>savePortion());await pg.waitForTimeout(200);
    const want=await v("Math.round(FOOD_BASE.find(x=>x.base==='tuna-can').per.kcal*0.8)");
    eq(await v(`[dayTotals('${Y}').kcal,dayTotals('${T}').kcal]`),[want,0]);
    eq(await v(`FDAY`),Y,'the screen is still on yesterday after adding');
  });
  await t('yesterday: an entry can be removed from yesterday and the total drops',async()=>{
    const id=await v(`dayFood('${Y}')[0].id`);
    await pg.evaluate(id=>rmFood(safeId(id)),id);await pg.waitForTimeout(100);
    eq(await v(`dayTotals('${Y}').kcal`),0);
    await pg.evaluate(()=>{openPortion(FOOD_BASE.find(x=>x.base==='tuna-can'));render()});await pg.waitForTimeout(150);
    await pg.fill('#pf_q','80');await pg.evaluate(()=>savePortion());await pg.waitForTimeout(150);
  });
  await t('a day ahead: water and supplements cannot be ticked, and say why',async()=>{
    await open(A);
    eq(await pg.$$eval('.wbtns .btn.primary,.wbtns .btn:not(.wic)',b=>b.every(x=>x.disabled)),true,'water buttons disabled');
    eq(await pg.$$eval('.spck,.spno',b=>b.length>0&&b.every(x=>x.disabled)),true,'supplement ticks disabled');
    await pg.evaluate(()=>suppTick('creatine',true));
    eq(await v(`suppTaken('creatine','${A}')`),undefined,'suppTick refuses a day ahead');
    eq(await v(`waterOf('${A}')`),0);
    eq(!!(await pg.$('#day_ahead')),true,'the note under the strip');
  });
  await t('a day ahead: food can be planned there, and counts in no total until it comes',async()=>{
    const before=await v('JSON.stringify([weeklySummary?1:0])').catch(()=>null);
    const judgedBefore=await v(`(judgeFoodDays(),Object.keys(ST.food.days||{}).filter(d=>d>today()).length)`);
    await open(A);
    await pg.evaluate(()=>{openPortion(FOOD_BASE.find(x=>x.base==='tuna-can'));render()});await pg.waitForTimeout(150);
    await pg.fill('#pf_q','200');await pg.evaluate(()=>savePortion());await pg.waitForTimeout(150);
    eq(await v(`dayFood('${A}').length`),1,'planned');
    eq(await v(`(judgeFoodDays(),Object.keys(ST.food.days||{}).filter(d=>d>today()).length)`),judgedBefore,'no day ahead is judged');
    eq(await v(`loggedFood('${A}')`),false,'a day ahead is not a logged day for the energy model');
    /* The week grid: four rows (kcal, P, F, C), and every column of a day after
       today faded as planned. How many such days the week has depends on the
       weekday, so it is counted from the calendar, not assumed. */
    const ahead=await v("(()=>{const ws=weekStart(today());let n=0;for(let i=0;i<7;i++)if(addDays(ws,i)>today())n++;return n})()");
    const cols=await v("(()=>{const d=document.createElement('div');d.innerHTML=dashWeek();return d.querySelectorAll('[data-ahead=\"1\"]').length})()");
    eq(cols,ahead*4,'faded columns in the week grid');
  });
  await t('everything survives a reload: it was saved, not only drawn',async()=>{
    await pg.reload();await pg.waitForTimeout(800);
    eq(await v(`[waterOf('${Y}'),suppTaken('creatine','${Y}'),dayFood('${Y}').length,dayFood('${A}').length,waterOf('${T}')]`),[250,true,1,1,0]);
  });
  await t('no page errors',async()=>{eq(P.errors,[])});
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
