/* OVERHUMAN — Diary › By hour: the switch, the colour key, and the hours; no second list of meals on top

   21 Dec: 245 px stood between the switch and the first hour; Ivan picked one strip of tiles. 22 Dec, of the tiles:
   «навіщо тоді дублювати? Зверху breakfast, lunch? Я б не дублював», and of the switch: «дуже маленький, його дуже
   легко згубити». The strip is gone; the key stands beside the switch. Every meal and New meal are one tap away
   under By meal, and every hour keeps its plus. */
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
  await t('the meals are not listed a second time above the hours; the key stands beside the switch, both 44 px or more',async()=>{
    const r=await ev(()=>{const k=document.querySelector('.fmkey').getBoundingClientRect(),f=document.querySelector('.fdview').getBoundingClientRect();
      return{strip:document.querySelectorAll('.fmstrip,.fmtile,.fmempty').length,row:Math.round(k.top)===Math.round(f.top),apart:k.left-f.right,k:k.height,b:document.querySelector('.fdview button').getBoundingClientRect().height,
        top:document.querySelector('.tl').getBoundingClientRect().top-f.bottom}});
    eq(r.strip,0);eq(r.row,true,'one row');if(r.apart<8||r.k<44||r.b<=44||r.top<16)throw new Error(JSON.stringify(r));
  });
  await t('the key opens what the three colours mean, each beside its rail colour, and Set up opens the meal hours',async()=>{
    await P.tap('.fdrow .fmkey');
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
  await t('with the windows off there is no key, and the switch is alone',async()=>{
    await draw(false);await settle();
    const r=await ev(()=>({key:!!document.querySelector('.fmkey'),row:document.querySelectorAll('.fdrow').length,sw:document.querySelectorAll('.fdview button').length}));
    eq(r,{key:false,row:0,sw:2});
  });
  await t('By meal has every meal still empty and New meal, one tap each',async()=>{
    await ev(()=>setFoodView('meals'));await settle();
    eq(await ev(()=>document.querySelectorAll('.fmempty .pill').length-1-dayMeals(today()).filter(g=>!g.items.length).length),0);
    await ev(()=>setFoodView('hours'));
  });
  /* Which card is lit. The clock is 13:10; meals here are put at 08:00, 13:00 and 19:00. */
  const day=n=>ev(n=>{window.__df=window.__df||dayFor;dayFor=function(){return Object.assign({},__df.apply(this,arguments),{meals:[480,780,1140]})};
    FDAY=null;FLIT=null;FLITON=null;FOPEN={};FSEL={};ST.food.log=[];ST.food.meals=[];ST.food.view='hours';
    const a=(d,t,name)=>addFood({date:addDays(today(),d),t,name,g:100,per:{kcal:100,p:5,c:10,f:3}});
    a(0,485,'Oatmeal');if(n>1)a(0,790,'Rice, cooked');a(-1,485,'Banana');save();NAV=[];setTab('food');render()},n).then(()=>pg.waitForTimeout(700));
  const lit=()=>ev(()=>[...document.querySelectorAll('.tlr.lit,.fmeal.lit')].map(e=>(e.dataset.h||'')+e.dataset.mid));
  await t('every meal was lit at once: untouched, today lights the meal the present falls in, else the last with food; a past day none',async()=>{
    await day(2);eq(await lit(),['13l']);
    await day(1);eq(await lit(),['8b'],'lunch is empty');
    await ev(()=>pickDay(addDays(today(),-1)));await settle();eq(await lit(),[],'yesterday');
    await ev(()=>document.querySelector('.tl .tlmeal').click());await pg.waitForTimeout(100);eq(await lit(),['8b'],'yesterday, touched');
  });
  await t('a tap moves the light and nothing else: no height changes, nothing is stored',async()=>{
    await day(2);const m=()=>ev(()=>[JSON.stringify(ST),document.documentElement.scrollHeight,...[...document.querySelectorAll('.tlr')].map(e=>e.getBoundingClientRect().height)]);
    const a=await m();await ev(()=>document.querySelector('.tl .tlr[data-h="8"] .tlmeal').click());await pg.waitForTimeout(600);
    eq(await lit(),['8b']);eq(await m(),a);
    eq(await ev(()=>{const g=h=>getComputedStyle(document.querySelector('.tl .tlr[data-h="'+h+'"] .tlcard')).getPropertyValue('--lit');return[g(8),g(13)]}),['26%','0%']);
    await ev(()=>setFoodView('meals'));await pg.waitForTimeout(200);eq(await lit(),['b'],'By meal lights the same one');
  });
  await t('food added at 11:00 lights its own card, one card only',async()=>{
    await day(2);await ev(()=>{logFood({date:today(),t:660,name:'Apple',g:150,per:{kcal:52,p:0,c:14,f:0}});render()});await pg.waitForTimeout(700);
    eq(await lit(),['11l'],'11:00 is nearer 13:00 than 08:00');
  });
  await t('«Чи можу я додати щось поміж цих годин?»: the folded row says Add between, and opens the hours with a plus each',async()=>{
    await day(2);const r=await ev(()=>{const b=document.querySelector('.tlr.gap[data-a="9"] .tlfold');return[b.textContent.trim(),b.querySelectorAll('svg').length,b.getBoundingClientRect().height>=44]});
    eq(r,['Add between 09:00 and 13:00',2,true]);
    await ev(()=>document.querySelector('.tlr.gap[data-a="9"] .tlfold').click());await settle();
    eq(await ev(()=>[9,10,11,12].filter(h=>document.querySelector('.tlr[data-h="'+h+'"] .tlempty')).length),4);
  });
  await t('«Кольори»: the button of the three bars says what it is, and is cut nowhere on an SE in either language',async()=>{
    await draw(true);await settle();await pg.setViewportSize({width:375,height:667});
    for(const [l,word] of [['en','Colours'],['uk','Кольори']]){ // cyr-ok the Ukrainian word on the button
      await ev(l=>{ST.settings.lang=l;render()},l);await settle();
      const r=await ev(()=>{const k=document.querySelector('.fmkey'),b=k.getBoundingClientRect(),cut=[k,...document.querySelectorAll('.fdview button')].filter(x=>x.scrollWidth>x.clientWidth).length;return[k.textContent.trim(),cut,b.right<=innerWidth-15.5,b.height>=44]});
      eq(r,[word,0,true,true],l);
    }
    await ev(()=>{ST.settings.lang='en';render()});await pg.setViewportSize({width:390,height:844});
  });
  /* The line of the present. A row is its hours from top to bottom, so by hand: 16:20 in an open hour is 1/3 of the 16:00
     row; 17:45 in the run 17:00 - 00:00 is 45 of 420 minutes; 13:30 is half of the 13:00 row with food. */
  const clock=hm=>pg.clock.setFixedTime(new Date('2026-12-21T'+hm+':00'));
  const now=()=>ev(()=>{const l=document.querySelectorAll('.nowl'),t=document.querySelectorAll('.nowt');if(!l.length&&!t.length)return null;
    const r=l[0].closest('.tlr'),R=r.getBoundingClientRect(),b=l[0].getBoundingClientRect(),x=t[0].getBoundingClientRect();
    const hit=[...r.querySelectorAll('.tlcard,.tlmeal,.tlfold,.tlempty svg')].filter(e=>{const q=e.getBoundingClientRect();return q.left<b.right-.5&&q.right>b.left+.5&&q.top<b.bottom&&q.bottom>b.top}).length;
    const under=[...r.querySelectorAll('.tlt>*')].filter(e=>getComputedStyle(e).visibility!=='hidden'&&e.getBoundingClientRect().bottom>x.top&&e.getBoundingClientRect().top<x.bottom).length;
    return{n:l.length,row:r.dataset.h||r.dataset.a+'-'+r.dataset.b,at:Math.round((b.top+b.height/2-R.top)/R.height*1000)/1000,time:t[0].textContent,hit,under,in:x.top>=R.top-.6&&x.bottom<=R.bottom+.6}});
  const near=(g,row,at,time)=>{if(!g)throw new Error('no line');if(Math.abs(g.at-at)>.004)throw new Error('at '+g.at+', by hand '+at);eq([g.n,g.row,g.time,g.hit,g.under,g.in],[1,row,time,0,0,true])};
  await t('the line of now: 16:20 stands a third down the open 16:00, up to its plus; the hour has no second blue mark',async()=>{
    await clock('16:20');await day(2);near(await now(),'16',1/3,'16:20');
    eq(await ev(()=>{const r=document.querySelector('.tlr.now');return[getComputedStyle(r.querySelector('.tlt span')).visibility,getComputedStyle(r.querySelector('.tlrail i')).display]}),['hidden','none']);
  });
  await t('time passes with the page open: at 17:45 the line stands at the edge of the folded 17:00 - 00:00, and nothing on the page moved',async()=>{
    const m=()=>ev(()=>[scrollY,document.documentElement.scrollHeight,...[...document.querySelectorAll('.tlr')].map(e=>{const r=e.getBoundingClientRect();return[r.top,r.height]})]);
    const a=await m(), id=await ev(()=>{window.__tl=document.querySelector('.tl');return 1});
    await clock('17:45');await ev(()=>nowPaint());near(await now(),'17-23',45/420,'17:45');
    eq(await m(),a);eq(await ev(()=>window.__tl===document.querySelector('.tl')),true,'not redrawn');
  });
  await t('13:30 in the hour of lunch: half way down its row, beside the card and not over it; 13:02 keeps the time under the hour and its kcal',async()=>{
    await clock('13:30');await day(2);near(await now(),'13',.5,'13:30');
    await clock('13:02');await ev(()=>nowPaint());near(await now(),'13',2/60,'13:02');
  });
  await t('the line of now steps on as the same two elements, and in the same minute writes nothing (Food had "2 of 358 new" nodes whenever a minute turned)',async()=>{
    await clock('16:20');await day(2);
    await ev(()=>{window.__now=[...document.querySelectorAll('.nowt,.nowl')];window.__wr=0;
      window.__mo=new MutationObserver(l=>{window.__wr+=l.length});window.__mo.observe(document.querySelector('.tl'),{subtree:true,childList:true,attributes:true,characterData:true})});
    const same=()=>ev(()=>{const n=[...document.querySelectorAll('.nowt,.nowl')];return n.length===2&&n.every((e,i)=>e===window.__now[i])});
    await ev(()=>nowPaint());eq(await ev(()=>window.__wr),0,'writes in the same minute');
    for(const [hm,row,at] of [['16:21','16',21/60],['17:45','17-23',45/420]]){
      await clock(hm);await ev(()=>nowPaint());near(await now(),row,at,hm);eq(await same(),true,hm+': the same two elements')}
    await ev(()=>window.__mo.disconnect());
  });
  await t('yesterday and tomorrow have no line, and midnight takes it off a day left open',async()=>{
    for(const n of [-1,1]){await ev(n=>pickDay(addDays(today(),n)),n);await settle();await ev(()=>nowPaint());eq(await now(),null,'day '+n)}
    await clock('16:20');await day(2);must(await now(),'no line to take off');
    await pg.clock.setFixedTime(new Date('2026-12-22T00:05:00'));await ev(()=>nowPaint());eq(await now(),null,'after midnight');
  });
  if(!P.clean())console.log('page errors: '+P.errors.join(' | '));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
