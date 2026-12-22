/* OVERHUMAN — Diary › By hour: each meal stands once, on the hours; the colour key beside the switch

   Ivan, 21 Dec: the block under By hour / By meal «займає дуже багато місця» — it became one strip of meal tiles.
   22 Dec: the diary «губиться», and of the variant with the empty meals on the hours: «третій мені поки візуально
   найбільше подобається… Але навіщо тоді дублювати? Зверху breakfast, lunch? Я б не дублював.» So the strip went,
   and everything it did stands on the hours: an empty meal at its own time adds to that meal, a filled one has its
   sum and "+ Add" on its block, a meal of one's own and New meal are there, and the key of the colours is beside
   the switch. */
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

  await t('the first hour starts under 90 px below the switch',async()=>{
    const h=await ev(()=>Math.round(document.querySelector('.tl').getBoundingClientRect().top-document.querySelector('.fdview').getBoundingClientRect().bottom));
    if(!(h<90))throw new Error('the block between By hour / By meal and the first hour is '+h+' px');
  });
  await t('every meal of the day is on the hours exactly once: the filled one as its block, the empty ones as slots at their time',async()=>{
    const r=await ev(()=>{const g=dayMeals(today());
      return{blocks:[...document.querySelectorAll('.tl .tlmeal b')].map(b=>b.textContent),full:g.filter(x=>x.items.length).map(mealName),
        slots:[...document.querySelectorAll('.tl .tlr.slot')].map(b=>b.querySelector('.tlt').textContent.trim()+' '+b.querySelector('b').textContent),
        empty:g.filter(x=>!x.items.length).map(x=>hmOf(x.t)+' '+mealName(x)),strip:document.querySelectorAll('.fmstrip,.fmtile').length}});
    eq(r.full.length>0&&r.empty.length>0,true,'the day must have both');
    eq(r.blocks,r.full,'blocks');eq(r.slots,r.empty,'slots');eq(r.strip,0,'no strip above');
  });
  await t('a slot adds to its own meal, a passed one too, and a meal of one\'s own is there at its time',async()=>{
    const r=await ev(()=>{mealSet(null,{name:'Shake',t:10*60+30});render();
      const got=[];const was=addToMeal;window.addToMeal=function(id){got.push(id)};
      const s=[...document.querySelectorAll('.tl .dvslot')];s.forEach(b=>b.click());window.addToMeal=was;
      return{got,want:dayMeals(today()).filter(g=>!g.items.length).map(g=>g.id),names:s.map(b=>b.querySelector('b').textContent),
        small:s.filter(b=>b.getBoundingClientRect().height<44).length}});
    eq(r.got,r.want,'taps');eq(r.names.includes('Shake'),true,'my own meal, 10:30, passed at 13:10');eq(r.small,0,'under 44 px');
    await ev(()=>{ST.food.meals=[];save();render()});
  });
  await t('New meal is under the hours, on screen and hit',async()=>{
    await ev(()=>document.querySelector('.dv .fmempty button').scrollIntoView({block:'center'}));await settle();
    const hit=await ev(()=>{const b=document.querySelector('.dv .fmempty button'),r=b.getBoundingClientRect(),e=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
      return b.getAttribute('onclick')==='mealEdit(null)'&&!!e&&b.contains(e)});
    eq(hit,true);
  });
  await t('the + on the line of now adds at the minute it shows, not at the start of the hour',async()=>{
    const r=await ev(()=>{const b=document.querySelector('.tl .tlr.now .tlempty'),l=document.querySelector('.tl .tlr.now .tlt').textContent.trim();
      const was=addAt;let h='x';window.addAt=v=>{h=v};b.click();window.addAt=was;return[l,b.getAttribute('aria-label'),h]});
    eq(r,['13:10','Add food at 13:10',null]);
  });
  await t('the key opens what the three colours mean, each beside its rail colour, and Set up opens the meal hours',async()=>{
    await P.tap('.dvtools .fmkey');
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
  await t('with the windows off there is no key, and the meals still stand on the hours',async()=>{
    await draw(false);await settle();
    eq(await ev(()=>[!!document.querySelector('.fmkey'),document.querySelectorAll('.tl .tlr.slot').length===dayMeals(today()).filter(g=>!g.items.length).length]),[false,true]);
  });
  await t('By meal: a filled meal is its card, an empty one a slot with its time, each once, then New meal',async()=>{
    await ev(()=>setFoodView('meals'));await settle();
    const r=await ev(()=>({cards:[...document.querySelectorAll('.fmeal')].map(c=>c.dataset.mid),slots:[...document.querySelectorAll('.dvslots .dvslot')].map(c=>c.dataset.mid+' '+c.querySelector('.num').textContent),
      want:dayMeals(today()).filter(g=>g.items.length).map(g=>g.id),empty:dayMeals(today()).filter(g=>!g.items.length).map(g=>g.id+' '+hmOf(g.t)),nw:document.querySelectorAll('.dv .fmempty button').length}));
    eq(r.cards,r.want);eq(r.slots,r.empty);eq(r.nw,1);
    await ev(()=>setFoodView('hours'));
  });
  if(!P.clean())console.log('page errors: '+P.errors.join(' | '));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
