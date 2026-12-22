/* OVERHUMAN — pick entries in the diary and act on them

   Ivan, 7 Dec (after MacroFactor): "По кліку знизу вилазить меню" — a tap
   picks an entry, more taps pick more, and a bar comes up from the bottom
   with Edit / Copy / Move / Save as a dish / Delete; ✕ or a tap outside
   drops the pick. Copy: "Today, now", "to another meal…", "to another
   day…", each with Undo. No trash button on every row any more (a swipe
   still deletes). The bar never covers the last entry. And from his
   screenshot: 13:00–22:00 was a column of empty "+" hours.

   Real Open Food Facts reply 5700419083360 (Philadelphia Light, 145 kcal per
   100 g). Clock 19:30 → "now" is 19·60 + 30 = 1170 minutes.

     node test/food-pick.test.js
*/
const {boot}=require('./probe.js');
const OFF=require('./fixtures/real/off-products.json');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-06T19:30:00',page:{viewport:{width:375,height:667},hasTouch:true,isMobile:true}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), settle=()=>pg.waitForTimeout(300);
  pg.on('pageerror',e=>console.log('PAGEERR '+String(e.stack).split('\n').slice(0,3).join(' | ')));
  const seed=()=>ev(r=>{ST.food.log=[];ST.gone={};ST.food.view='hours';FSEL={};FOPEN={};const b=offFood(r).per;
    addFood({date:today(),t:16*60,name:'Philadelphia Light',g:30,per:b});
    addFood({date:today(),t:16*60+5,name:'Egg, boiled',g:100,per:{kcal:155,p:12.6,c:1.1,f:10.6}});
    save();NAV=[];setTab('food');render()},OFF['5700419083360']);
  const log=()=>ev(()=>ST.food.log.map(x=>({n:x.name,d:x.date,t:x.t})).sort((a,b)=>a.t-b.t||a.n.localeCompare(b.n)));
  const tapRow=async n=>{await ev(n=>{[...document.querySelectorAll('.tlitem')].find(r=>r.textContent.includes(n)).scrollIntoView({block:'center'})},n);
    const p=await ev(n=>{const r=[...document.querySelectorAll('.tlitem .tlopen')].find(b=>b.textContent.includes(n)).getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]},n);
    await pg.touchscreen.tap(p[0],p[1]);await settle()};
  const act=async i=>{await ev(i=>{const c=[...document.querySelectorAll('#fselbar .fselacts .k-chip')];(i<0?c[c.length+i]:c[i]).click()},i);await settle()};
  const bar=()=>ev(()=>{const b=document.querySelector('#fselbar');return b?b.querySelector('.fseln').textContent:null});
  await seed();await settle();

  await t('rows carry no trash button; a tap picks, the bar says "1 picked" and offers Edit',async()=>{
    eq(await ev(()=>document.querySelectorAll('.tlitem .iconbtn.del').length),0,'trash buttons');
    await tapRow('Egg');
    eq(await bar(),'1 picked');
    eq(await ev(()=>[...document.querySelectorAll('#fselbar .fselacts .k-chip')].length),5,'Edit Copy Move Dish Delete');
  });
  await t('a second tap adds to the pick (Edit leaves: it is for one entry)',async()=>{
    await tapRow('Philadelphia');
    eq(await bar(),'2 picked');
    eq(await ev(()=>[...document.querySelectorAll('#fselbar .fselacts .k-chip')].length),4);
  });
  await t('the bar lives on <body>, above the tab bar and the workout bar, and a real tap reaches every button',async()=>{
    eq(await ev(()=>document.querySelector('#fselbar').parentElement===document.body),true,'parent');
    eq(await ev(()=>[...document.querySelectorAll('#fselbar button')].every(b=>{b.scrollIntoView({inline:'nearest'});const r=b.getBoundingClientRect();
      const h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return h&&b.contains(h)})),true,'hit-test');
  });
  await t('the page keeps room for the bar: the last entry is above it',async()=>{
    await ev(()=>window.scrollTo(0,document.scrollingElement.scrollHeight));await settle();
    const r=await ev(()=>{const rows=[...document.querySelectorAll('.tlitem')];const last=rows[rows.length-1].getBoundingClientRect().bottom;
      return last<=document.querySelector('#fselbar').getBoundingClientRect().top+1});
    eq(r,true);
  });
  await t('Copy → "Today, now" files both again at 19:30, and Undo takes the copies out',async()=>{
    await act(0);
    await ev(()=>document.querySelector('#scrim .btn.primary').click());await settle();
    eq((await log()).filter(x=>x.t===1170).map(x=>x.n).sort(),['Egg, boiled','Philadelphia Light']);
    eq(await bar(),null,'the pick is dropped');
    await pg.tap('#island .iact');await settle();
    eq((await log()).length,2,'Undo');
  });
  await t('Move → yesterday keeps each time, and Undo brings them back',async()=>{
    await tapRow('Egg');
    await act(2);
    await ev(()=>{[...document.querySelectorAll('#scrim .btn')].find(b=>/day/.test(b.textContent)).click()});await settle();
    await ev(()=>{[...document.querySelectorAll('#scrim .k-chip')].find(b=>/Yesterday/.test(b.textContent)).click()});await settle();
    const y=await ev(()=>addDays(today(),-1));
    eq((await log()).find(x=>x.n==='Egg, boiled'),{n:'Egg, boiled',d:y,t:965});
    await pg.tap('#island .iact');await settle();
    eq((await log()).find(x=>x.n==='Egg, boiled').d,await ev(()=>today()));
  });
  await t('Delete in the bar removes the picked, with Undo',async()=>{
    await tapRow('Philadelphia');
    await act(-1);
    eq((await log()).map(x=>x.n),['Egg, boiled']);
    await pg.tap('#island .iact');await settle();
    eq((await log()).length,2);
  });
  await t('leaving the diary takes the bar away',async()=>{
    await tapRow('Egg');
    eq(await ev(()=>{setTab('train');render();const gone=!document.querySelector('#fselbar');setTab('food');render();return gone}),true);
    await ev(()=>{FSEL={};render()});
  });
  await t('✕ drops the pick, and so does a tap outside the entries',async()=>{
    await tapRow('Egg');
    await ev(()=>document.querySelector('#fselbar .iconbtn').click());await settle();
    eq(await bar(),null,'✕');
    await tapRow('Egg');
    /* the heading tapped is brought to the middle of the screen: at the page's top it can sit under the tab bar */
    await ev(()=>{document.querySelector('.sectitle').scrollIntoView({block:'center'})});await settle();
    const p=await ev(()=>{const r=document.querySelector('.sectitle').getBoundingClientRect();return[r.left+5,r.top+r.height/2]});
    await pg.touchscreen.tap(p[0],p[1]);await settle();
    eq(await bar(),null,'outside');
  });
  await t('"Copy" under an hour picks the whole hour and asks where to',async()=>{
    await ev(()=>{const b=[...document.querySelectorAll('.tlacts .tlmore')].find(x=>/Copy/.test(x.textContent));b.click()});await settle();
    eq(await ev(()=>[fSelIds().length,!!document.querySelector('#scrim .btn.primary')]),[2,true]);
    await ev(()=>{closeSheet();fSelClear()});
  });
  await t('empty hours fold even when every hour has a meal-window colour (Ivan\'s 13:00–22:00)',async()=>{
    await ev(()=>{setMwOn(true);FOPEN={};render()});await settle();
    /* food at 16:00, clock 19:30; S is a meal still empty, at its own hour (two before 16:00, one after 19:00).
       Between them every run of empty hours folds, one or two hours long as well (Ivan's variant 3, 22 Dec) */
    eq(await ev(()=>[...document.querySelectorAll('.tl .tlr')].map(e=>e.classList.contains('gap')?'F':e.classList.contains('slot')?'S':e.dataset.h).join(' ')),'F S F S F 16 F 19 F S F');
    await ev(()=>{setMwOn(false);render()});
  });
  console.log('\n'+pass+' passed, '+fail+' failed');
  await P.close();process.exit(fail?1:0);
})();
