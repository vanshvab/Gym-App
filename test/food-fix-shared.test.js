/* OVERHUMAN — shared food corrections on the phone, through the running app.

   Ivan, 20 Dec: «якщо… один користувач змінює… воно змінюється лише для неї.
   Якщо… 3 людини… це стає правилом»; «Людину не питати»; «Не повинна бути
   інформація, хто виправив». Held here, on combined data (rule E): a real Open
   Food Facts yoghurt with no protein (code 9300658410130: 87 kcal, carbs 13,
   fat 1.9), an entry logged before anyone fixed it, a value others agreed on
   (4.4 g, from the server), and the person's own correction:
     - the food's page shows 4,4 g and says, quietly, the community confirmed it;
     - a new entry is logged with 4.4 and the day's protein counts it; the
       entry logged before keeps what it had (past entries are never redone);
     - the person's own correction is sent without a question, and what leaves
       the phone is the barcode and four numbers, nothing else;
     - the Fat box on «Доповнити продукт» shows «1,9» as Ukrainian writes it,
       not «1.9» beside «4,4» (what Ivan saw).
     node test/food-fix-shared.test.js */
const {boot}=require('./probe.js');
const OFF=require('./fixtures/real/off-products.json');
const RAW=OFF['9300658410130'].product||OFF['9300658410130'];
const CODE='9300658410130';
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  let P;
  try{P=await boot({lang:'uk',seed:'lifter',clockRun:'2026-12-20T12:00:00',
    state:"CL().token='t';CL().user={id:'u1',handle:'ivan'};",
    page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');process.exitCode=1;return}
  const pg=P.page;
  const errs=[];pg.on('pageerror',e=>errs.push(String(e.message)));
  const sent=[];
  /* Playwright asks the newest route first: the catch-all goes in before food/fix. */
  await pg.route('**/api/**',r=>r.fulfill({status:200,contentType:'application/json',body:'{}'}));
  await pg.route('**/api/food/fix**',async r=>{
    const q=r.request();
    if(q.method()==='POST'){sent.push(JSON.parse(q.postData()||'{}'));return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true,"counted":true}'})}
    /* the server's answer: three people agreed on 4.4 g; the other three numbers came back unchanged */
    return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({fix:{[CODE]:{kcal:87,p:4.4,c:13,f:1.9}}})});
  });
  await pg.route('**openfoodfacts**',r=>r.fulfill({status:404,body:''}));
  const ev=(f,a)=>pg.evaluate(f,a);
  const settle=()=>pg.waitForTimeout(300);

  await t('the fixture really has no protein',async()=>{
    eq(await ev(r=>offFood(r).per.p,RAW),null);
  });

  /* An entry from before anyone fixed it. */
  await ev(r=>{ST.food.log=[];ST.food.custom=[];const f=offFood(r);
    addFood({date:addDays(today(),-1),t:600,name:f.name,g:100,per:f.per,code:f.code});
    NAV=[];setTab('food');render()},RAW);

  await t('the food’s page shows the community’s 4,4 g of protein and says so quietly',async()=>{
    await ev(r=>openPortion(offFood(r)),RAW);await settle();
    const r=await ev(()=>({p:PF.per.p,src:PF.per0&&PF.per0.p,line:!!document.querySelector('#pf_shared'),
      txt:(document.querySelector('#pf_shared')||{}).textContent||'',gap:!!document.querySelector('#pf_gap')}));
    eq(r.p,4.4,'protein on the page');
    eq(r.src,null,'the source’s own value is kept beside it');
    eq(r.line,true,'the quiet line');
    eq(/Білок/.test(r.txt)&&!/Ккал|Жири|Вуглеводи/.test(r.txt),true,'only protein is marked: the others equal the source ('+r.txt+')');
    eq(r.gap,false,'no «no number» note any more');
  });

  await t('opened again, the page shows 4,4 at once (the answer is already known)',async()=>{
    await ev(r=>{NAV=[];setTab('food');render();openPortion(offFood(r))},RAW);
    eq(await ev(()=>PF.per.p),4.4);
  });

  await t('logged now, the entry carries 4.4 and the day counts it; yesterday’s keeps what it had',async()=>{
    const r=await ev(()=>{savePortion();const y=addDays(today(),-1);
      const now=ST.food.log.find(e=>e.date===today()&&e.code==='9300658410130');
      const old=ST.food.log.find(e=>e.date===y);
      return{now:now&&now.per.p,g:now&&now.g,old:old.per.p,day:dayTotals(today()).p,fixFrom:now&&('fixFrom' in now||'per0' in now)}});
    eq(r.now,4.4);
    eq(r.old,null,'a past entry is never recalculated');
    /* the day sums 4.4 g per 100 g × the grams logged, rounded to a whole gram (sumFood) */
    eq(r.day,Math.round(4.4*r.g/100),'the day’s protein counts it');
    eq(r.day>0,true,'and it is not zero');
    eq(r.fixFrom,false,'no screen-only fields stored on the entry');
  });

  await t('the Fat box on «Доповнити продукт» shows «1,9», not «1.9» beside «4,4»',async()=>{
    const id=await ev(()=>ST.food.log.find(e=>e.date===addDays(today(),-1)).id);
    await ev(id=>{if(SHEET)closeSheet();NAV=[];setTab('food');render();foodFixOpen(id)},id);await settle();
    eq(await ev(()=>document.querySelector('#fc_f').value),'1,9');
    eq(await ev(()=>!!document.querySelector('#fc_helps')),true,'the caption near Save');
  });

  await t('the person’s own correction is sent without a question: the barcode and four numbers, nothing else',async()=>{
    await pg.fill('#fc_p','4,5');await settle();
    await pg.tap('.k-screen [data-save]');await settle();
    eq(await ev(()=>!!document.querySelector('#scrim.on, #scrim.open')),false,'no question asked');
    eq(sent.length,1,'one contribution');
    eq(sent[0],{product:CODE,kcal:87,p:4.5,c:13,f:1.9});
    const own=await ev(()=>(ST.food.custom||[]).find(x=>x.code==='9300658410130'));
    eq([own.src,own.per.p],['custom',4.5],'their own copy, applied to them at once');
  });

  await t('their own number wins over the community’s on the page',async()=>{
    await ev(()=>{const own=ST.food.custom.find(x=>x.code==='9300658410130');openPortion(own)});await settle();
    eq(await ev(()=>[PF.per.p,!!document.querySelector('#pf_shared')]),[4.5,false]);
  });

  await t('no page errors',async()=>eq(errs,[]));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exitCode=fail?1:0;
})();
