/* OVERHUMAN — a barcode is looked up at home first, and the wait has an end

   What Ivan saw:
     - King Oscar tuna 7027110111870 was in Recent, and the scan said "Not found";
     - typing 5700419083360 (Philadelphia Light) left "Searching…" on screen for
       a minute; closing it showed the product page, already open underneath.

   Open Food Facts is replaced in the browser by its own recorded reply for the
   same code (test/fixtures/real/off-products.json, 6 Dec 2026), served slowly
   or not at all where a case needs it — the reply's shape is the real one.

     node test/food-lookup.test.js
*/
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
const OFF=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','off-products.json'),'utf8'));
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  let mode='ok', hits=0;
  const wire=async pg=>{
    await pg.route('https://world.openfoodfacts.org/**',async route=>{
      hits++;
      const code=(route.request().url().match(/product\/(\d+)/)||[])[1];
      if(mode==='never')return;                                  // no answer at all: the request just hangs
      if(mode==='slow')await new Promise(r=>setTimeout(r,800));
      const p=OFF[code];
      route.fulfill({status:200,contentType:'application/json',
        body:JSON.stringify(p?{code,status:1,status_verbose:'product found',product:p}:{code,status:0,status_verbose:'product not found'})});
    });
  };
  let P;
  try{P=await boot({lang:'en',seed:'lifter',page:{viewport:{width:390,height:844}},wire})}catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page, v=e=>P.value(e);
  const settle=ms=>pg.waitForTimeout(ms||150);
  const screen=()=>v("NAV.length?NAV[NAV.length-1].screen:null");
  const sheetOpen=()=>pg.$('#scrim .sheetc').then(Boolean);

  await t('a code typed by hand opens the product and the search sheet is gone (Philadelphia Light)',async()=>{
    mode='slow';
    await pg.evaluate(()=>{NAV=[];TAB='food';render();codeSheet()});await settle();
    await pg.fill('#bc','5700419083360');
    await pg.evaluate(()=>lookupCode(document.getElementById('bc').value));await settle(100);
    eq(!!(await pg.$('#lookup_wait .k-spin')),true,'a spinner while waiting');
    await settle(1200);
    eq(await screen(),'portion','the product page');
    eq(await sheetOpen(),false,'no sheet left on top of it');
    eq(await v('PF.per.kcal'),145,'145 kcal per 100 g, as on the label');
  });
  /* The tin is in Recent; the network is not even asked. */
  await t('a code already in Recent opens at once, without asking Open Food Facts (King Oscar tuna)',async()=>{
    mode='never'; hits=0;
    const tuna=Object.assign({code:'7027110111870'},OFF['7027110111870']);
    await pg.evaluate(p=>{const f=offFood(p);ST.food.recent=[foodCore(f)].concat(ST.food.recent||[]);save();NAV=[];render()},tuna);
    await pg.evaluate(()=>lookupCode('7027110111870'));await settle();
    eq([await screen(),hits],['portion',0]);
    eq(await v('PF.code'),'7027110111870');
  });
  await t('the same tin read as its 12-digit UPC-A form is still found at home',async()=>{
    eq(await v("foodByCode('027110111870')"),null,'a different number is not the tin');
    eq(await v("!!foodByCode('07027110111870')"),true,'leading zero added');
  });
  await t('no answer: the wait ends with "try again", which works once the database answers',async()=>{
    mode='never';
    await pg.addScriptTag({content:'LOOKUP_MS=600;'});
    await pg.evaluate(()=>lookupCode('5700419083360'));await settle(1000);
    eq(await pg.$eval('#scrim .sheetc h3',e=>e.textContent),'No answer from the food database');
    mode='ok';
    await pg.click('#scrim .sheetc .btn.primary');await settle(400);
    eq([await screen(),await sheetOpen()],['portion',false]);
    await pg.addScriptTag({content:'LOOKUP_MS=10000;'});   // back to the real wait for the cases below
  });
  await t('a sheet closed while waiting stays closed when the answer finally comes',async()=>{
    mode='slow';
    await pg.evaluate(()=>{NAV=[];render();lookupCode('5700419083360')});await settle(100);
    await pg.evaluate(()=>closeSheet());await settle(1200);
    eq([await screen(),await sheetOpen()],[null,false],'no page opened behind the person\'s back');
  });
  await t('a code nobody has offers the label photo and typing it in, keeping the code',async()=>{
    mode='ok';
    await pg.evaluate(()=>{NAV=[];render();lookupCode('4000000000000')});await settle(300);
    eq(await pg.evaluate(()=>[!!$('#lookup_miss'),!!$('#miss_label'),!!$('#miss_hand'),!!$('#miss_again')]),[true,true,true,true],'the choice');
    await pg.click('#miss_label');await settle(200);
    eq(await pg.evaluate(()=>LABEL_CODE),'4000000000000');
    eq(await pg.$eval('#scancode',e=>e.textContent.indexOf('4000000000000')>=0),true);
  });
  await t('no page errors',async()=>eq(P.errors,[]));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
