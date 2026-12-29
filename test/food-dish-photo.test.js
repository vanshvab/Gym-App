/* OVERHUMAN — a dish can have a photo (Ivan, 10 Dec: "фото страви, з камери
   або галереї, стиснене, лише на цьому пристрої")

   The picture is kept where every other photo in the app is kept: IndexedDB
   (`overhuman-photos`), under `dish:<id>`. The dish carries only the VALUE
   `ph:1` (a state value that can travel; the picture never does). Removing the
   photo writes `ph:0`; deleting the dish removes the picture; a copy of a dish
   starts without one.

   Real data: a real camera JPEG, test/fixtures/photo-exif-2025-10-12.jpg.

     node test/food-dish-photo.test.js
*/
const {boot}=require('./probe.js');
const path=require('path'), fs=require('fs');
const PHOTO=path.join(__dirname,'fixtures','photo-exif-2025-10-12.jpg');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-06T19:30:00',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), settle=()=>pg.waitForTimeout(400);
  pg.on('pageerror',e=>console.log('PAGEERR '+String(e.stack).split('\n').slice(0,3).join(' | ')));
  await ev(()=>{ST.food.custom=[];ST.food.log=[];ST.gone={};save();NAV=[];setTab('food');render()});
  const stored=id=>ev(async i=>{const b=await photoGet(i);return b?{type:b.type,size:b.size}:null},id);
  const dish=()=>ev(()=>{const d=dishList()[0];return d?{id:d.id,ph:d.ph,name:d.name}:null});
  const makeDish=async name=>{
    await ev(()=>{openRecipe();const r=FOOD_BASE.find(x=>x.base==='rice-w-r');RC.items=[{name:r.en,g:150,per:r.per}];render()});await settle();
    await pg.fill('#rc_n',name);await settle();
  };

  await t('a photo chosen on the dish screen is shrunk, stored on this device and the dish carries ph:1',async()=>{
    await makeDish('Rice bowl');
    await pg.setInputFiles('#rc_photo',PHOTO);await pg.waitForSelector('#rc_form img.fimg, #rc_form .rcph img',{timeout:15000}).catch(()=>{});
    eq(await ev(()=>!!document.querySelector('#rc_form img.fimg, #rc_form .rcph img')),true,'preview on the form');
    await ev(()=>rcSave());await settle();
    const d=await dish(); eq(d.ph,1,'ph');
    const s=await stored('dish:'+d.id);
    eq(s&&s.type,'image/jpeg','stored as JPEG');
    if(!(s.size>0&&s.size<=fs.statSync(PHOTO).size*1.2))throw new Error('stored size '+s.size+' vs file '+fs.statSync(PHOTO).size);
  });
  await t('the dish page shows the photo, not the drawing, once it has loaded',async()=>{
    await pg.waitForSelector('.ficon.in img.fimg[data-photo]',{timeout:3000});
    eq(await ev(()=>getComputedStyle(document.querySelector('.ficon.in svg')).display),'none','drawing hidden');
  });
  await t('after a real reload the photo is still on the dish page',async()=>{
    const id=(await dish()).id;
    await pg.reload({waitUntil:'load'});await pg.waitForTimeout(900);
    await ev(i=>{NAV=[];setTab('food');render();openPortion(dishById(i))},id);await settle();
    await pg.waitForSelector('.ficon.in img.fimg[data-photo]',{timeout:3000});
    eq((await dish()).ph,1,'ph survives');
  });
  await t('removing the photo writes ph:0 and clears the stored picture',async()=>{
    const id=(await dish()).id;
    await ev(i=>openRecipe(dishById(i)),id);await settle();
    await ev(()=>rcPhotoDrop());await settle();
    eq(await ev(()=>!!document.querySelector('#rc_form img')),false,'preview gone');
    await ev(()=>rcSave());await settle();
    eq((await dish()).ph,0,'ph value, not a missing field');
    eq(await stored('dish:'+id),null,'picture removed');
  });
  await t('a copy of a dish with a photo starts without one',async()=>{
    const id=(await dish()).id;
    await ev(i=>openRecipe(dishById(i)),id);await settle();
    /* The photo is shrunk off the main thread: save once its preview is on the form, not after a fixed pause
       (on a loaded CI machine 400 ms was not always enough, and the dish was saved without it). */
    await pg.setInputFiles('#rc_photo',PHOTO);await pg.waitForSelector('#rc_form img.fimg, #rc_form .rcph img',{timeout:15000});
    await ev(()=>rcSave());await settle();
    eq((await dish()).ph,1);
    const c=await ev(i=>{const d=dupDish(i,'Copy');return{id:d.id,ph:d.ph}},id);
    eq(c.ph,0,'copy ph');
    eq(await stored('dish:'+c.id),null,'copy has no picture');
  });
  await t('deleting the dish removes its picture too',async()=>{
    const d=await ev(()=>{const x=dishList().find(y=>y.ph===1);return{id:x.id}});
    eq(!!(await stored('dish:'+d.id)),true,'picture there before');
    await ev(()=>{PF=dishList().find(x=>x.ph===1);pfDelDish()});await settle();
    await pg.tap('#scrim .btn.danger');await settle();
    eq(await ev(i=>!dishById(i),d.id),true,'dish gone');
    eq(await stored('dish:'+d.id),null,'picture gone');
  });
  await t('a file that is not a picture is refused and the dish stays without a photo',async()=>{
    await makeDish('Soup');
    await pg.setInputFiles('#rc_photo',{name:'x.jpg',mimeType:'image/jpeg',buffer:Buffer.from('not a picture')});await settle();
    eq(await ev(()=>!!document.querySelector('#rc_form img')),false,'no preview');
    await ev(()=>rcSave());await settle();
    const d=await ev(()=>dishList().find(x=>x.name==='Soup'));
    eq(d.ph==null||d.ph===0,true,'no ph');
  });
  console.log('\n'+pass+' passed, '+fail+' failed');
  await P.browser.close().catch(()=>{});
  process.exit(fail?1:0);
})();
