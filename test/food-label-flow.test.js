/* OVERHUMAN — reading a label, end to end in the running app

   The real screen code, the real check (domain/food-label.js), a real photo
   of Ivan's King Oscar tin as the file. The worker route /api/food/label is
   answered by this file the way the worker answers: {text, provider, model}
   with the model's reply as text, {off:true, reason} when it cannot. The
   model replies used here are King Oscar's values as printed (expected.json),
   in the strict JSON shape — the models' own recorded replies on every photo
   are test/label-golden.test.js.

   What Ivan saw and this holds to:
     - "The table could not be read" on a clear table → the model reads it;
     - the New food form showing "Fjordland Proteinbowl", 400 and 50 that were
       not his — they were placeholders; none are left that look like values;
     - a reading that does not add up is not silently believed: the second
       model is asked, and doubtful fields are marked;
     - no quiet stand-in reader: offline / signed out / over the limit / both
       models failing each say so, with "try again" (the photo kept) and
       "enter by hand".

     node test/food-label-flow.test.js
*/
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
const E=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','labels','expected.json'),'utf8'));
const PHOTO=path.join(__dirname,'fixtures','labels','king-oscar-tuna-7027110111870.jpg');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

const k=E.products['king-oscar-tuna-7027110111870'];
const right=JSON.stringify({basis:'g',per100:{kj:607,kcal:144,fat:4.0,sat:1.0,carbs:0.0,sugar:0.0,fiber:null,protein:27,salt:1.0},
  portion:{size:60,unit:'g',values:{kj:364,kcal:86,fat:2.4,sat:0.6,carbs:0.0,sugar:0.0,fiber:null,protein:16,salt:0.6}},
  name:'King Oscar Tunfisk i olivenolje',pack:{amount:85,unit:'g'},confidence:{kj:.95,kcal:.95,fat:.95,sat:.95,carbs:.95,sugar:.95,fiber:0,protein:.95,salt:.95}});
/* The mistake the check exists for: the 60 g column copied as per 100 g. */
const portionTaken=JSON.stringify(Object.assign(JSON.parse(right),{per100:JSON.parse(right).portion.values}));

(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',page:{viewport:{width:390,height:844}},
    state:"CL().token='test-token';CL().user={id:'u1',handle:'ivan',name:'Ivan'};"})}catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page, v=e=>P.value(e);
  let plan={}, asked=[];
  await pg.route('**/api/food/label',async route=>{
    const b=JSON.parse(route.request().postData()||'{}'); asked.push(b.step); if(process.env.TRACE)console.log('  route step',b.step,Date.now()%100000,'plan',typeof plan[b.step]==='string'?plan[b.step].slice(0,12):JSON.stringify(plan[b.step]));
    ok(/^data:image\/jpeg;base64,/.test(b.image),'the photo goes as a JPEG data URL');
    const p=plan[b.step];
    if(p==='hang')return;                                  // never answers
    if(p&&p.off)return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(p)});
    route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({text:p,provider:b.step===1?'deepseek':'claude',model:b.step===1?'deepseek-flash':'claude-haiku-5-5'})});
  });
  function ok(c,m){if(!c)throw new Error(m||'not true')}
  /* The photo is handed to the page as bytes: a page the service worker
     controls does not let a test route its own fetches. */
  await pg.evaluate(b64=>{const s=atob(b64),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);window.__photo=new Blob([u],{type:'image/jpeg'})},fs.readFileSync(PHOTO).toString('base64'));
  const read=async(ms)=>{await pg.evaluate(()=>readLabel(window.__photo));await pg.waitForTimeout(ms||900)};
  const val=id=>pg.$eval('#'+id,e=>e.value).catch(()=>null);
  const marked=()=>pg.$$eval('.nfmark',a=>a.map(e=>e.id));

  await t('a clear King Oscar label: read by the first model, the form filled as printed, nothing marked',async()=>{
    plan={1:right,2:'{}'};asked=[];
    await pg.evaluate(()=>{NAV=[];TAB='food';render()}); await read();
    eq(asked,[1],'the second model is not asked when the first answer holds');
    eq([await val('nf_n'),await val('nf_k'),await val('nf_p'),await val('nf_c'),await val('nf_f'),await val('nf_s')],
       ['King Oscar Tunfisk i olivenolje','144','27','0','4','60'],'per 100 g as on the tin, the 60 g portion as a unit');
    eq(await marked(),[]);
  });
  await t('saved, it keeps fibre-free tuna\'s saturates, sugars and sodium, and it survives a reload',async()=>{
    await pg.evaluate(()=>saveNewFood());await pg.waitForTimeout(200);
    const f=await v("JSON.stringify((ST.food.custom||[])[0])"); const o=JSON.parse(f);
    eq([o.per,o.nut,o.src],[{kcal:144,p:27,c:0,f:4},{sugars:0,sat:1,sodium:400},'label']);
    await pg.reload();await pg.waitForTimeout(800);
    eq(await v("(ST.food.custom||[])[0].per.p"),27,'after a reload');
    await pg.evaluate(b64=>{const s=atob(b64),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);window.__photo=new Blob([u],{type:'image/jpeg'})},fs.readFileSync(PHOTO).toString('base64'));
  });
  await t('the first model takes the 60 g column for per 100 g: caught, the second model asked, its right answer used',async()=>{
    plan={1:portionTaken,2:right};asked=[];
    await pg.evaluate(()=>{NAV=[];TAB='food';render()}); await read();
    eq(asked,[1,2]); eq([await val('nf_k'),await val('nf_p')],['144','27']); eq(await marked(),[]);
  });
  await t('both models give the portion column: the form opens with it, the doubtful fields marked and a note to check',async()=>{
    plan={1:portionTaken,2:portionTaken};asked=[];
    await read();
    eq(asked,[1,2]); eq(await val('nf_k'),'86');
    eq((await marked()).sort(),['nf_c','nf_f','nf_k','nf_p']);
    ok(await pg.$eval('#label_note',e=>getComputedStyle(e).color!==''),'a warning note');
  });
  await t('the first model down or hanging: the second answers',async()=>{
    plan={1:{off:true,reason:'down'},2:right};asked=[];
    await read(); eq(asked,[1,2]); eq(await val('nf_p'),'27');
    plan={1:'hang',2:right};asked=[];
    await pg.addScriptTag({content:'LABEL_STEP_MS=400;'});
    await read(1600); eq(asked,[1,2]); eq(await val('nf_p'),'27','after step 1 timed out');
    await pg.addScriptTag({content:'LABEL_STEP_MS=30000;'});
  });
  await t('both models fail: an honest "couldn\'t read", try again (the same photo) and enter by hand',async()=>{
    plan={1:{off:true,reason:'down'},2:'not json at all'};asked=[];
    await read();
    eq(!!(await pg.$('#label_fail')),true); eq(await pg.$$eval('#label_fail .btn',b=>b.length),2);
    plan={1:right,2:right};asked=[];
    await pg.click('#label_fail .btn.primary');await pg.waitForTimeout(900);
    eq([asked,await val('nf_p')],[[1],'27'],'"try again" reads the kept photo');
  });
  await t('over a ceiling: says so with when, and does not ask the second model',async()=>{
    /* the Worker's own shape (aiRoom): which ceiling, and ms until it frees */
    plan={1:{off:true,reason:'limit',limit:'burst',retry:5*60*1000},2:right};asked=[];
    await read(); eq(asked,[1]);
    eq(await pg.$eval('#label_fail p',e=>e.textContent),'Too many AI requests in a row. Try again in 5 minutes.');
  });
  /* What Ivan saw on 7 Dec: a clear label and "the table could not be read",
     whatever had really gone wrong. Now each model's outcome is said. */
  await t('both models failing on our side: says it is not the photo, and what each model did',async()=>{
    plan={1:{off:true,reason:'refused',provider:'deepseek',status:400,why:'image input is not supported'},2:{off:true,reason:'unset',provider:'claude'}};asked=[];
    await read(); eq(asked,[1,2]);
    eq(await pg.$eval('#label_fail p',e=>e.textContent),await v("t('food.labelFail_models')"));
    eq(await pg.$eval('#label_why',e=>e.textContent),'DeepSeek: refused the request (400 · image input is not supported) · Claude: not set up');
  });
  await t('neither model set up: says the server is not configured',async()=>{
    plan={1:{off:true,reason:'unset',provider:'deepseek'},2:{off:true,reason:'unset',provider:'claude'}};asked=[];
    await read(); eq(await pg.$eval('#label_fail p',e=>e.textContent),await v("t('food.labelFail_unset')"));
  });
  await t('a model that answers without a table: the photo is the reason',async()=>{
    plan={1:'I cannot see a nutrition table.',2:{off:true,reason:'down',provider:'claude',status:503}};asked=[];
    await read(); eq(await pg.$eval('#label_fail p',e=>e.textContent),await v("t('food.labelFail_unread')"));
    eq(await pg.$eval('#label_why',e=>e.textContent),'DeepSeek: answered without a nutrition table · Claude: didn’t answer');
  });
  await t('offline and signed out: no request at all, the reason said',async()=>{
    asked=[];
    await pg.evaluate(()=>{Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>false})});
    await read(300); eq(asked,[]); ok(/No connection/.test(await pg.$eval('#label_fail p',e=>e.textContent)));
    await pg.evaluate(()=>{Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>true});CL().token=null});
    await read(300); eq(asked,[]); ok(/signed in/.test(await pg.$eval('#label_fail p',e=>e.textContent)));
    await pg.evaluate(()=>{CL().token='test-token'});
  });
  await t('closing the sheet while it reads: nothing opens behind the person\'s back',async()=>{
    plan={1:'hang',2:right};asked=[];
    await pg.addScriptTag({content:'LABEL_STEP_MS=500;'});
    await pg.evaluate(()=>{readLabel(window.__photo)});   // not awaited: the person is still on the screen while it reads
    await pg.waitForTimeout(150); await pg.evaluate(()=>{window.__had=!!document.querySelector('#label_wait');closeSheet()}); await pg.waitForTimeout(1400);
    eq([await v('window.__had'),!!(await pg.$('#nf_n')),asked],[true,false,[1]]);
  });
  await t('the empty New food form shows no values that are not the person\'s (no "Fjordland Proteinbowl", 400, 50)',async()=>{
    await pg.evaluate(()=>newFoodSheet());await pg.waitForTimeout(100);
    const ph=await pg.$$eval('#scrim input',a=>a.map(e=>e.placeholder).filter(Boolean));
    eq(ph,['Name from the packet']);
  });
  await t('no page errors',async()=>eq(P.errors,[]));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
