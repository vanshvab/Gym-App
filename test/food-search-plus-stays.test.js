/* OVERHUMAN — adding a food from previous meals with + keeps the list where it was

   Ivan, 14 Dec, on the food search opened from a meal: «Коли додаєш їжу з
   попередніх прийомів, треба, щоб екран не перекидав користувача доверху, а
   залишав там само, даючи можливість додати плюсиком кілька позицій, без
   потреби скролити вниз кожен раз».

   Two defects made it: the + redrew the screen (render()) and the results box
   #sres was rebuilt at scrollTop 0 — render() kept the page's offset, never
   the search's own scroller; and logging a food put it first in the recents,
   so drawn again the row just tapped jumped to the top and every row above it
   moved down one under the finger.

   Here: the search opened from a meal, recents of 20 real base foods (the real
   catalogue, FOOD_BASE), a real wheel scroll down the list, then three real
   taps on + of three rows below the fold. After each tap the list is where it
   was, the same food is still under each +, and at the end all three are in
   the meal.

     node test/food-search-plus-stays.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-14T19:30:00',page:{viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), settle=()=>pg.waitForTimeout(400);
  pg.on('pageerror',e=>console.log('PAGEERR '+String(e.stack).split('\n').slice(0,3).join(' | ')));

  /* Yesterday's meals: 20 different base foods, 100 g each, so the recents
     hold 20 rows — taller than the screen. */
  await ev(()=>{ST.food.log=[];ST.food.recent=[];ST.food.fav=[];
    FOOD_BASE.slice(0,20).forEach(function(x,i){
      addFood(Object.assign(foodCore(x),{name:x.name,date:'2026-12-13',t:8*60+i,g:100}))});
    save();NAV=[];setTab('food');render()});
  await settle();
  const mid=await ev(()=>dayMeals(today()).filter(m=>!m.none)[1].id);
  await ev(m=>addToMeal(m),mid);await settle();
  const box=await ev(()=>{const s=document.querySelector('#sres');if(!s)return null;
    const r=s.getBoundingClientRect();
    return{x:r.left+r.width/2,y:r.top+r.height/2,top:r.top,bottom:r.bottom,h:s.scrollHeight,c:s.clientHeight,
      rows:document.querySelectorAll('#sres .frow .addic').length,screen:NAV.length&&NAV[NAV.length-1].screen}});
  if(!box||box.screen!=='search'||box.rows<20||box.h<box.c+600)
    throw new Error('ASSUMPTION BROKEN — the search opened from a meal with a long recent list: '+JSON.stringify(box));

  /* The rows below the fold: their + was under the screen's edge as it opened. */
  const below=await ev(b=>[...document.querySelectorAll('#sres .frow .addic')]
    .filter(x=>x.getBoundingClientRect().top>b.bottom).length,box);
  if(below<3)throw new Error('ASSUMPTION BROKEN — fewer than three rows below the fold: '+below);

  await pg.mouse.move(box.x,box.y);
  for(let k=0;k<6;k++){await pg.mouse.wheel(0,300);await pg.waitForTimeout(80)}
  await settle();
  const y0=await ev(()=>document.querySelector('#sres').scrollTop);
  if(!(y0>400))throw new Error('ASSUMPTION BROKEN — the wheel did not scroll the list: '+y0);

  /* Three + that were below the fold and are now on screen, lowest last,
     clear of the toast that the first one raises at the bottom. */
  const targets=await ev(b=>{
    const all=[...document.querySelectorAll('#sres .frow .addic')];
    return all.map(x=>{const r=x.getBoundingClientRect();
      return{x:r.left+r.width/2,y:r.top+r.height/2,top:r.top,bottom:r.bottom,name:x.closest('.frow').querySelector('.nm').textContent}})
      .filter(r=>r.top>b.top+40&&r.bottom<b.top+(b.bottom-b.top)*0.6).slice(0,3);
  },box);
  if(targets.length<3)throw new Error('ASSUMPTION BROKEN — three + on screen after the scroll: '+JSON.stringify(targets));

  const under=(p)=>ev(p=>{const e=document.elementFromPoint(p.x,p.y);const b=e&&e.closest('.addic');
    return b?b.closest('.frow').querySelector('.nm').textContent:null},p);

  await t('adding a food from previous meals with + keeps the list where it was',async()=>{
    for(const p of targets){
      eq(await under(p),p.name,'before the tap, the + at '+Math.round(p.y)+' belongs to');
      await pg.touchscreen.tap(p.x,p.y);await settle();
      eq(await ev(()=>NAV.length&&NAV[NAV.length-1].screen),'search','still on the search');
      const y=await ev(()=>document.querySelector('#sres').scrollTop);
      if(Math.abs(y-y0)>2)throw new Error('after + on "'+p.name+'" the list moved from '+y0+' to '+y);
      /* nothing re-ordered under the finger: every + is still the same food */
      for(const q of targets)eq(await under(q),q.name,'after + on "'+p.name+'", the + at '+Math.round(q.y)+' belongs to');
      eq(await ev(()=>!!document.querySelector('#island .ibody')),true,'the toast says it was added');
    }
    eq(await ev(m=>dayMeals(today()).find(g=>g.id===m).items.map(e=>tr(usr(baseName(e))).replace(/[\u0001\u0002]/g,'')),mid),targets.map(p=>p.name),'all three are in the meal');
  });

  await t('the next opening of the search shows the newest first',async()=>{
    await ev(()=>back());await settle();
    await ev(m=>addToMeal(m),mid);await settle();
    const first=await ev(()=>document.querySelector('#sres .flist:last-of-type .frow .nm')&&
      [...document.querySelectorAll('#sres .frow')].map(r=>r.querySelector('.nm').textContent));
    eq(first.slice(0,3),targets.map(p=>p.name).reverse(),'the three just added head the recents');
  });

  if(P.errors.length){fail++;console.log('FAIL page errors: '+P.errors.join(' | '))}
  console.log('\n'+pass+' passed, '+fail+' failed');
  await P.close();process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
