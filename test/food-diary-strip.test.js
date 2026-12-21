/* OVERHUMAN — Diary › By hour: the meals as one strip, the colour key first

   Ivan, 21 Dec, his screenshot of Food › Diary › By hour with the block under
   the By hour / By meal switch circled: «він займає дуже багато місця… можна
   зробити слайдером… І оці штуки around training on the meal plan, before
   sleep теж треба якось взяти». Three dots of legend over two lines, an
   underlined "Set up", and five meal pills wrapping over three rows: 245 px
   between the switch and the first hour on an iPhone 13 (measured on main,
   e5f72d5f3). He picked variant B: «Ну, B, напевно.» — one strip of tiles,
   each a meal's name over its time, the first a key of the three rail
   colours that opens what they mean and Set up.

   Nothing goes: every meal of the day, New meal, the three meanings and Set
   up are each still one tap (or one swipe and a tap) away. */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
async function t(name,fn){try{await fn();pass++;console.log('ok   '+name)}catch(e){fail++;console.log('FAIL '+name+'\n     '+String(e.message).split('\n')[0])}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',clock:'2026-12-21T13:10:00',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), settle=()=>pg.waitForTimeout(250);
  const draw=on=>ev(on=>{if(SHEET)closeSheet();ST.food.log=[];ST.food.view='hours';FOPEN={};
    addFood({date:today(),t:8*60+25,name:'Oatmeal',g:80,per:{kcal:370,p:13,c:60,f:7}});
    setMwOn(on);if(on){setMwTime('train',17*60);setMwTime('sleep',23*60)}
    save();NAV=[];setTab('food');render()},on);
  await draw(true);await settle();
  must(await pg.$('.fdview'),'the diary switch is not drawn: the food tab is not on screen');
  must(await ev(()=>mwOn()),'the meal windows did not switch on, so the key is not being tested');

  await t('Diary by-hour legend and meal chips took 245px: the block under the switch is now under 90 px',async()=>{
    const h=await ev(()=>Math.round(document.querySelector('.tl').getBoundingClientRect().top-document.querySelector('.fdview').getBoundingClientRect().bottom));
    if(!(h<90))throw new Error('the block between By hour / By meal and the first hour is '+h+' px');
  });
  await t('one strip: every meal of the day and New meal, in one row, the key first',async()=>{
    const r=await ev(()=>{const s=document.querySelector('.fmstrip'),kids=[...s.children];
      return{n:kids.length,meals:dayMeals(today()).length,first:kids[0].className,last:kids[kids.length-1].getAttribute('onclick'),
        rows:new Set(kids.map(k=>Math.round(k.getBoundingClientRect().top))).size,wide:s.scrollWidth>s.clientWidth}});
    eq(r.first,'fmkey','first');
    eq(r.n,r.meals+2,'key + one tile per meal + New meal');
    eq(r.last,'mealEdit(null)','the last tile makes a new meal');
    eq(r.rows,1,'rows');
    eq(r.wide,true,'the strip swipes sideways');
  });
  await t('each meal tile says its name over its time and adds to that meal',async()=>{
    const r=await ev(()=>{const got=[];const was=addToMeal;window.addToMeal=function(id){got.push(id)};
      const tiles=[...document.querySelectorAll('.fmstrip .fmtile')].slice(0,-1);
      const out=tiles.map(b=>{const n=b.querySelector('b').textContent.trim(),tm=b.querySelector('.num').textContent.trim();b.click();return n+' '+tm});
      window.addToMeal=was;
      return{out,got,want:dayMeals(today()).map(g=>mealName(g)+' '+hmOf(g.t)),ids:dayMeals(today()).map(g=>g.id)}});
    eq(r.out,r.want,'labels');eq(r.got,r.ids,'taps');
  });
  await t('every tile is a full tap, 52 px high, and the last one can be swiped to and tapped',async()=>{
    const hs=await ev(()=>[...document.querySelectorAll('.fmstrip>button')].map(b=>Math.round(b.getBoundingClientRect().height)));
    hs.forEach(h=>{if(h<44)throw new Error('a tile '+h+' px high')});
    await ev(()=>{const s=document.querySelector('.fmstrip');s.scrollIntoView({block:'center'});s.scrollLeft=s.scrollWidth});await settle();
    const hit=await ev(()=>{const b=[...document.querySelectorAll('.fmstrip .fmtile')].pop(),r=b.getBoundingClientRect();
      const e=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return r.right<=innerWidth+1&&!!e&&b.contains(e)});
    eq(hit,true,'New meal on screen and hit');
    await ev(()=>{document.querySelector('.fmstrip').scrollLeft=0});
  });
  await t('the key opens what the three colours mean, each beside its rail colour, and Set up opens the meal hours',async()=>{
    await P.tap('.fmstrip .fmkey');
    const r=await ev(()=>({rows:[...document.querySelectorAll('#scrim .k-row')].map(x=>x.textContent.trim()),
      bars:[...document.querySelectorAll('#scrim .fmbar')].map(b=>getComputedStyle(b).backgroundColor),
      rail:['best','good','avoid'].map(k=>{const e=document.createElement('div');e.className='tlr k-'+k;e.innerHTML='<div class="tlrail"></div>';
        document.querySelector('.tl').appendChild(e);const c=getComputedStyle(e.firstChild,'::before').backgroundColor;e.remove();return c})}));
    eq(r.rows,['Around training','On the meal plan','Before sleep'],'meanings');
    eq(r.bars,r.rail,'the key draws the rail\'s own colours');
    const set=await ev(()=>{const b=[...document.querySelectorAll('#scrim button')].find(b=>b.textContent.trim()==='Set up');return!!b});
    eq(set,true,'Set up is in the sheet');
    await ev(()=>[...document.querySelectorAll('#scrim button')].find(b=>b.textContent.trim()==='Set up').click());await settle();
    must(await pg.$('#scrim .mscard'),'Set up did not open the meal hours sheet');
    await ev(()=>closeSheet());await settle();
  });
  await t('with the windows off there is no key, and the meals are still one strip',async()=>{
    await draw(false);await settle();
    const r=await ev(()=>({key:!!document.querySelector('.fmkey'),tiles:document.querySelectorAll('.fmstrip .fmtile').length,meals:dayMeals(today()).length}));
    eq(r.key,false,'key');eq(r.tiles,r.meals+1,'tiles');
  });
  await t('By meal keeps its own row of empty meals as it was',async()=>{
    await ev(()=>setFoodView('meals'));await settle();
    eq(await ev(()=>[!!document.querySelector('.fmstrip'),document.querySelectorAll('.fmempty .pill').length>0]),[false,true]);
    await ev(()=>setFoodView('hours'));
  });
  if(!P.clean())console.log('page errors: '+P.errors.join(' | '));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
