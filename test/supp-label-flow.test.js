/* OVERHUMAN — your own supplement, its label scanned: the flow in the running app

   Ivan, 20 Dec: «в supplements … щоб людина могла додати, то, що вона вживає, і
   заповнити дані або відсканувати їх, з етикетки … має працювати як, в фудтрекері»;
   of the pictures: «домовились … Переглянь, щоб це не ламало логіку, щоб це все
   гарно плавно працювало». And two things he saw on them:
     «Знайти дані … має такий великий відступ, і там немає ніякої ні іконки»;
     «мірні ложки, міліграми … стрілочки … дуже прижаті до правої сторони».

   The model is replaced at the network edge by a reply in the shape the prompt
   asks for (test/supp-label.test.js says where its figures come from); the photo
   is a real label photo from the fixtures. Through test/probe.js, a real
   file chooser, a real reload.

     node test/supp-label-flow.test.js                                          */
const {boot:start,must}=require('./probe.js');
const path=require('path');
/* The reader ships switched off (docs/parked/supp-ai.md): here it is checked as it will be when it is on, the page given the
   same file with its one switch turned; at the end, as it ships. */
async function boot(o){
  const p=await start(Object.assign({},o,{page:Object.assign({serviceWorkers:'block'},o.page)})); if(!p)return p;
  let turned=0;   // the fetch is asked a second time if the test's own server resets it (CI, 29 Dec, PR 824: "route.fetch: read ECONNRESET" under four browsers at once)
  await p.page.route('**/js/domain/supplements.js*',async r=>{const a=await r.fetch().catch(()=>r.fetch()),b=await a.text(),c=b.replace('const SUPP_AI={label:false};','const SUPP_AI={label:true};');if(c!==b)turned++;await r.fulfill({response:a,body:c})});
  await p.page.reload({waitUntil:'load'});await p.page.waitForTimeout(700);must(turned===1,'the switch was found and turned');
  return p;
}
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m?m+': ':'')+'got '+x+' want '+y)}
const DAY='2026-12-20';
const PHOTO=path.join(__dirname,'fixtures','labels','axa-4korn-label.jpg');
const REPLY=JSON.stringify({name:'Pre-workout Fruit Punch',form:'powder',serving:{amount:1,unit:'scoop',grams:12},servings:30,
  items:[{name:'Calories',amount:5,unit:'kcal',conf:0.95},{name:'Beta-Alanine',amount:3.2,unit:'g',conf:0.95},
   {name:'Creatine Monohydrate',amount:1.5,unit:'g',conf:0.4},{name:'Caffeine Anhydrous',amount:200,unit:'mg',conf:0.97}],conf:{name:0.9,serving:0.95}});
const SIGNED=`CL().token='t';CL().user={id:1,handle:'iv'};save();`;
/* Where the things under the scan box stand, and the box itself. */
const POS=()=>{const r=s=>{const e=document.querySelector(s);if(!e)return null;const b=e.getBoundingClientRect();return[Math.round(b.top*2)/2,Math.round(b.height*2)/2]};
  return{box:r('.soform #so_scan>*'),name:r('#so_n'),look:r('.solookbtn'),y:scrollY}};

(async()=>{
  for(const [lang,w,h] of [['uk',390,844],['en',375,667]]){
    const p=await boot({lang,seed:'lifter',clock:DAY+'T14:10:00',state:SIGNED,page:{viewport:{width:w,height:h},isMobile:true,hasTouch:true}});
    if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}
    let asked=0, release=null;
    await p.page.route('**/api/ai/supp-label',async r=>{asked++;const body=JSON.parse(r.request().postData()||'{}');
      if(!/^data:image\/jpeg;base64,/.test(body.image||''))return r.fulfill({status:400,contentType:'application/json',body:'{"error":"x"}'});
      await new Promise(z=>{release=z});r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({text:REPLY})})});
    await p.screen("TAB='food';NAV=[]",'.spcard,.spempty');
    await p.sheet('suppPick()');
    let before,busy,after;
    await t(lang+' '+w+': «Scan the label» in the list opens the own-supplement screen and the camera in the same tap',async()=>{
      const btn=await p.page.evaluateHandle(()=>[...document.querySelectorAll('#scrim .spadd')].find(b=>/suppOwnScan/.test(b.getAttribute('onclick'))));
      must(btn&&await btn.evaluate(b=>!!b),'the scan row is in the list');
      const [fc]=await Promise.all([p.page.waitForEvent('filechooser',{timeout:4000}),btn.click()]);
      ok(await p.page.$('.soform'),'the form is open');
      await p.page.waitForTimeout(400);
      before=await p.page.evaluate(POS);
      await fc.setFiles(PHOTO);
      await p.page.waitForSelector('.soform .soscan.busy',{timeout:4000});
      busy=await p.page.evaluate(POS);
      /* the photo is made smaller first; on a busy runner that alone took over two seconds (CI red on #428, 23 Dec) */
      for(let i=0;i<300&&!release;i++)await p.page.waitForTimeout(50);
      must(release,'the photo was never sent');release();
      await p.page.waitForSelector('.soform .soscan.read',{timeout:6000});await p.page.waitForTimeout(200);
      after=await p.page.evaluate(POS);
      is(asked,1,'one request');
    });
    await t(lang+' '+w+': no jumps — the scan box keeps one height while it waits and when it is read, the fields under it stay put',async()=>{
      is(busy.box[1],before.box[1],'busy box height');is(after.box[1],before.box[1],'read box height');
      is([busy.name[0],after.name[0]],[before.name[0],before.name[0]],'the name field moved');
      is([busy.y,after.y],[before.y,before.y],'the page scrolled');
    });
    await t(lang+' '+w+': the read lands in the form, each filled field marked "from the label", the unsure figure marked to check',async()=>{
      const r=await p.page.evaluate(()=>({n:document.querySelector('#so_n').value,amt:document.querySelector('#so_amt').value,unit:document.querySelector('#so_unit').value,
        caf:document.querySelector('#so_caf').value,left:document.querySelector('#so_left').value,
        powder:document.querySelector('#so_form_powder').checked,marks:[...document.querySelectorAll('.soform .soai')].length,
        low:[...document.querySelectorAll('.soform .soing')].filter(r=>r.querySelector('input.nfmark[aria-invalid="true"]')).map(r=>r.querySelector('b')&&r.querySelector('b').textContent),
        save:!document.querySelector('[data-save]').classList.contains('k-idle')}));
      is([r.n,r.amt,r.unit,r.caf,r.left,r.powder],['Pre-workout Fruit Punch','1','scoops','200','30',true]);
      is(r.marks,8,'marks: name, form, dose, stock, caffeine, energy, beta-alanine, creatine');
      is(r.low.length,1,'one row to check');ok(/reatin|реатин/.test(r.low[0]),'the creatine row: '+r.low[0]);
      ok(r.save,'Save shows once something changed');
    });
    await t(lang+' '+w+': correcting the unsure figure takes its mark away',async()=>{
      const row=await p.page.evaluateHandle(()=>[...document.querySelectorAll('.soform .soing')].find(r=>r.querySelector('input.nfmark')));
      const inp=await row.evaluateHandle(r=>r.querySelector('.soingamt'));
      await inp.fill('1,6');
      const left=await row.evaluate(r=>({mark:r.querySelector('.soai')?1:0,inv:r.querySelector('.soingamt').getAttribute('aria-invalid')}));
      is(left,{mark:0,inv:null});
    });
    if(lang==='uk'){
      await t('the read survives a real reload (the photo picker reloads the page on iPhone): rows and marks come back',async()=>{
        await p.page.evaluate(()=>uiFormKeep());
        await p.page.reload({waitUntil:'load'});await p.page.waitForTimeout(700);
        await p.page.waitForSelector('.soform');await p.page.waitForTimeout(300);
        const r=await p.page.evaluate(()=>({rows:[...document.querySelectorAll('#so_ingrows .soing')].map(x=>x.querySelector('.soingamt').value),
          caf:document.querySelector('#so_caf').value,read:!!document.querySelector('.soform .soscan.read'),name:document.querySelector('#so_n').value}));
        is([r.rows,r.caf,r.read,r.name],[['5','3,2','1,6'],'200',true,'Pre-workout Fruit Punch']);
      });
      await t('saved, ticked: the record holds what one serving holds, and the caffeine card counts it',async()=>{
        await p.page.click('.k-bar [data-save]');await p.page.waitForTimeout(600);
        const r=await p.page.evaluate(d=>{const x=suppCustom()[0];suppTick(x.id,true);return{caf:x.caf,ing:x.ing.map(i=>[i.k,i.amt,i.unit]),srv:x.srv,mg:caffeineDay(d).mg,forms:Object.keys(ST.forms||{}).length}},DAY);
        is(r.caf,200);is(r.ing,[['caffeine',200,'mg'],['kcal',5,'kcal'],['betaAlanine',3.2,'g'],['creatine',1.6,'g']]);
        is(r.srv,{amount:1,unit:'scoops',g:12});is(r.mg,200);is(r.forms,0,'the draft is gone once saved');
      });
    }
    if(!p.clean()){fail++;console.log('FAIL page errors: '+p.errors.slice(0,3).join(' | '))}
    await p.close();
  }
  /* What Ivan saw on the pictures, measured: the lookup is a kit row with its icon at the rows' inset;
     the unit picker's chevron stands at the same trailing inset, not on the edge. */
  const q=await boot({lang:'uk',seed:'lifter',clock:DAY+'T14:10:00',page:{viewport:{width:390,height:844}}});
  await q.screen("TAB='food';NAV=[];suppOwn();soFoldOpen('dose')",'.soform');
  await t('the unit picker\'s chevron is drawn at the kit\'s 16 px trailing inset, and the value never runs under it',async()=>{
    const r=await q.page.evaluate(()=>{const s=document.querySelector('#so_unit'),c=getComputedStyle(s);
      return{app:c.appearance||c.webkitAppearance,pos:c.backgroundPositionX,pr:parseFloat(c.paddingRight),img:c.backgroundImage!=='none'}});
    is(r.app,'none','the browser\'s own arrow');ok(r.img,'no chevron drawn');
    ok(/100% - 16px/.test(r.pos)&&/100% - 22px/.test(r.pos),'chevron at '+r.pos);ok(r.pr>=34,'padding-right '+r.pr);
  });
  /* the failures: said in the same place, at the same height, nothing filled */
  await t('a limit reached is said in the scan box, at its height, with a way to try again; nothing is filled',async()=>{
    const p=await boot({lang:'en',seed:'lifter',clock:DAY+'T14:10:00',state:SIGNED,page:{viewport:{width:390,height:844}}});
    await p.page.route('**/api/ai/supp-label',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({off:true,reason:'consent'})}));
    await p.screen("TAB='food';NAV=[];suppOwn();soFoldOpen('dose')",'.soform');
    const h0=await p.page.evaluate(()=>document.querySelector('#so_scan>*').getBoundingClientRect().height);
    const [fc]=await Promise.all([p.page.waitForEvent('filechooser'),p.page.click('.soform button.soscan')]);
    await fc.setFiles(PHOTO);await p.page.waitForSelector('.soform .soscan.fail',{timeout:5000});
    const r=await p.page.evaluate(()=>({h:document.querySelector('#so_scan>*').getBoundingClientRect().height,n:document.querySelector('#so_n').value,
      retry:!!document.querySelector('.soscan.fail .soscanre'),say:document.querySelector('.soscan.fail').textContent}));
    is([r.h,r.n,r.retry],[h0,'',true]);ok(/AI features are off/.test(r.say),r.say);
    await p.close();
  });
  await t('a photo of a medicine: said so in the scan box, nothing filled in, and the form still works by hand',async()=>{
    const p=await boot({lang:'en',seed:'lifter',clock:DAY+'T14:10:00',state:SIGNED,page:{viewport:{width:390,height:844}}});
    await p.page.route('**/api/ai/supp-label',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({text:'{"medicine":true,"items":[]}'})}));
    await p.screen("TAB='food';NAV=[];suppOwn();soFoldOpen('dose')",'.soform');
    const [fc]=await Promise.all([p.page.waitForEvent('filechooser'),p.page.click('.soform button.soscan')]);
    await fc.setFiles(PHOTO);await p.page.waitForSelector('.soform .soscan.fail',{timeout:5000});
    ok(/looks like a medicine/.test(await p.page.textContent('.soscan.fail')));is(await p.page.inputValue('#so_n'),'');
    await p.page.fill('#so_n','Mine');await p.page.click('[data-save]');
    is(await p.value('suppCustom().map(function(d){return[d.n,d.info]})'),[['Mine',null]]);
    await p.close();
  });
  /* the session ends while the form is open: what the form itself says, before the sign-in screen takes its place */
  await t('signed out: nothing is sent, the box says to sign in',async()=>{
    await q.page.evaluate(()=>{CL().token=null;CL().user=null});
    let sent=0;await q.page.route('**/api/ai/supp-label',r=>{sent++;r.abort()});
    const [fc]=await Promise.all([q.page.waitForEvent('filechooser'),q.page.click('.soform button.soscan')]);
    await fc.setFiles(PHOTO);await q.page.waitForSelector('.soform .soscan.fail',{timeout:5000});
    is(sent,0);ok(/Увійди/.test(await q.page.textContent('.soscan.fail')),'says to sign in');
  });
  if(!q.clean()){fail++;console.log('FAIL page errors: '+q.errors.slice(0,3).join(' | '))}
  await q.close();
  await t('as it ships: no way to the camera in the list or the form, and a photo handed to the reader is not sent',async()=>{
    const p=await start({lang:'uk',seed:'lifter',clock:DAY+'T14:10:00',state:SIGNED});
    let sent=0;await p.page.route('**/api/ai/supp-label',r=>{sent++;r.abort()});
    await p.screen("TAB='food';NAV=[]",'.spcard,.spempty');await p.sheet('suppPick()');
    is(await p.page.evaluate(()=>[document.querySelectorAll('#scrim .spadd').length,/етикетк[уи] .*камер|Сканувати/.test(document.querySelector('#scrim').innerText)]),[1,false]);
    await p.page.evaluate('suppOwnScan()');is(await p.page.$('.soform'),null);
    await p.screen("closeSheet();TAB='food';NAV=[];suppOwn();soFoldOpen('dose')",'.soform');is(await p.page.$('.soscan'),null);
    await p.page.evaluate("soScanRead(new Blob(['x'],{type:'image/jpeg'}))");await p.page.waitForTimeout(400);is(sent,0);
    ok(p.clean(),p.errors.join(' | '));await p.close();
  });
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
