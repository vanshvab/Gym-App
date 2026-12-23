/* OVERHUMAN — the recipe catalogue on the phone: what a person sees and what reaches the diary

   Chili, one portion, by hand from the USDA rows (data/foods.js; test/recipe-rules.test.js shows how):
     beef 150 g 264 kcal 30 P 0 C 15 F · beans 120 g 158.4 10.68 28.44 .6 · tomatoes 200 g 64 3.2 14.6 .6
     onion 60 g 24 .66 5.58 .06 · garlic 6 g 8.94 .384 1.986 .03 · pepper 80 g 20.8 .8 4.8 .24
     = 616 g, 540.14 kcal, 45.724 g protein, 55.406 g carbs, 16.53 g fat; two portions 1 080 kcal and 91 g.
   A dish is stored per 100 g rounded to 0.1, so 616 g of it may differ from the sum by 0.05 × 6.16 = 0.31.

     node test/recipes-screen.test.js */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
function near(a,b,e,m){if(!(Math.abs(a-b)<=e))throw new Error((m||'')+' expected '+b+' ± '+e+', got '+a)}

(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-23T19:30:00',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true},
    state:"ST.settings.newDesign=true;ST.food.log=[];ST.food.custom=[];viewSet('food.scope','recipes');TAB='food';NAV=[];"});
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), settle=()=>pg.waitForTimeout(300);
  const txt=s=>ev(q=>{const e=document.querySelector(q);return e?e.textContent.replace(/\s+/g,' ').trim():null},s);
  const figs=()=>ev(()=>[...document.querySelectorAll('.rcp-kcal b,.rcp-fig b')].map(e=>e.textContent.replace(/\D/g,'')*1));
  await ev(()=>render());await settle();

  await t('Food › Recipes shows the 36 dishes in the six meals of the day, and one\'s own dishes under them',async()=>{
    eq(await ev(()=>[document.querySelectorAll('.rcp-card').length,document.querySelectorAll('.rcp-sec').length]),[36,6]);
    eq(await ev(()=>{const o=document.querySelector('#view [onclick="openRecipe(null)"]'),c=[...document.querySelectorAll('.rcp-card')].pop();
      return!!o&&o.getBoundingClientRect().top>c.getBoundingClientRect().bottom}),true,'New recipe under the catalogue');
  });
  await t('every picture is there, on the card and on the page',async()=>{
    const bad=await ev(async()=>{const out=[];
      for(const r of RECIPES)for(const f of[r.id+'-s.webp',r.id+'-m.webp',r.id+'.webp']){const i=new Image();i.src='/img/recipes/'+f;try{await i.decode()}catch(e){out.push(f)}}
      return out});
    eq(bad,[]);
  });
  await t('an AI picture is called an illustration on the card and on the page; a photo names its author',async()=>{
    eq(await ev(()=>[...document.querySelectorAll('.rcp-card')].filter(c=>/Illustration/.test(c.textContent)).length),8);
    await ev(()=>rcpOpen('chili'));await settle();
    const ai=await txt('.rcp-cr'); if(!/Illustration/.test(ai))throw new Error('the page says "'+ai+'"');
    await ev(()=>{NAV=[];rcpOpen('chicken-rice-broccoli')});await settle();
    eq(await txt('.rcp-cr'),'Photo: Sonny Mauricio, Unsplash');
  });
  await t('two portions double the grams and the totals; one portion keeps its own figures; it stops at one',async()=>{
    await ev(()=>{NAV=[];render()});await settle();
    await ev(()=>document.querySelector('.rcp-card[onclick*="chili"]').click());await settle();
    eq(await figs(),[540,46,17,55]);
    eq(await ev(()=>document.querySelector('[data-k="rcp-1"]').disabled),true);
    await pg.tap('[data-k="rcp1"]');await settle();
    eq(await figs(),[1080,91,33,111]);
    eq(await txt('.rcp-por b'),'2 portions');eq(await txt('.rcp-por small'),'540 kcal and 46 g protein each');
    eq((await ev(()=>[...document.querySelectorAll('.rcp-ing .rcp-g')].map(e=>e.textContent)))[0],'300 g');
  });
  await t('Add to diary with two portions made logs the one that is eaten: 540 kcal, 45.7 g protein',async()=>{
    await pg.tap('.k-bar .rcp-add');await settle();
    eq(await ev(()=>NAV[NAV.length-1].screen),'portion');
    await pg.tap('.k-bar .k-btn.primary');await settle();
    const L=await ev(()=>ST.food.log.map(x=>({n:x.name,d:x.date,kcal:x.per.kcal*x.g/100,p:x.per.p*x.g/100,c:x.per.c*x.g/100,f:x.per.f*x.g/100})));
    eq(L.length,1);eq([L[0].n,L[0].d],[await ev(()=>t('recipes.r.chili.name')),'2026-12-23']);
    near(L[0].kcal,540.14,.31,'kcal');near(L[0].p,45.724,.31,'protein');near(L[0].c,55.406,.31,'carbs');near(L[0].f,16.53,.31,'fat');
    eq(await ev(()=>NAV.length?NAV[NAV.length-1].screen:null),'rcp','back on the recipe');
  });
  await t('a card never loads the 1200-pixel picture, not even on a 3x phone; the page may',async()=>{
    await ev(()=>{NAV=[];render()});await settle();
    eq(await ev(()=>[...document.querySelectorAll('.rcp-card img')].filter(i=>i.srcset.indexOf('-m.webp 720w')<0||/1200w/.test(i.srcset)||i.loading!=='lazy').length),0);
    await ev(()=>rcpOpen('chili'));await settle();
    eq(await ev(()=>/chili\.webp 1200w/.test(document.querySelector('.rcp-hero img').srcset)),true);
  });
  await t('a reader hears that a card shows an illustration, as the eye reads it',async()=>{
    await ev(()=>{NAV=[];render()});await settle();
    const c=await ev(()=>[...document.querySelectorAll('.rcp-card')].map(c=>[/Illustration/.test(c.textContent),/, illustration$/.test(c.getAttribute('aria-label'))]));
    eq([c.length,c.filter(x=>x[0]).length,c.filter(x=>x[0]!==x[1]).length],[36,8,0]);
  });
  await t('choosing a level or a label keeps the focus on what was chosen',async()=>{
    await pg.tap('#rcp_fl');await settle();
    const foc=()=>ev(()=>document.activeElement.getAttribute('onclick'));
    for(const js of ["rcpLevel('strict')","rcpLevel('')"]){await pg.locator('#scrim [onclick="'+js+'"]').focus();await pg.keyboard.press('Enter');await settle();eq(await foc(),js)}
    const chip=pg.locator('#scrim .k-chip').first(), js=await chip.getAttribute('onclick');
    await chip.focus();await pg.keyboard.press('Enter');await settle();eq(await foc(),js);
    eq(await ev(()=>viewOf('rcp.tags','')),'hp');
    await ev(()=>{closeSheet();rcpReset()});await settle();
  });
  await t('a strict dish with bought bread or whey does not claim to hold no added sugar; one without does',async()=>{
    const say=async id=>{await ev(i=>{NAV=[];rcpOpen(i);rcpWhy(i)},id);await settle();const s=await txt('#scrim .rcp-ul');await ev(()=>closeSheet());return s};
    const oats=await say('protein-oats'), toast=await say('cottage-toast'), cod=await say('cod-greens');
    if(/other added sugar/.test(oats+toast)||!/check the label: .*[Ww]hey/.test(oats)||!/check the label: .*[Bb]read/.test(toast))throw new Error(oats+' | '+toast);
    if(!/No honey, chocolate or other added sugar/.test(cod)||/check the label/.test(cod))throw new Error(cod);
  });
  await t('the amount of a cooked recipe is said to be the weight before cooking; a cold one needs no such line',async()=>{
    const line=async id=>{await ev(i=>{NAV=[];rcpOpen(i);rcpAdd(i)},id);await settle();return txt('.pfx .phead .dim')};
    const hot=await line('chili'), cold=await line('caprese');
    if(!/weight before cooking/.test(hot))throw new Error(hot);
    eq(cold,'Recipe from OVERHUMAN');
    await pg.tap('.k-bar .k-btn.primary');await settle();
    eq(await ev(()=>{const f=foodCore(ST.food.log[ST.food.log.length-1]);return f.rcp}),'caprese','kept with what was logged');
    await ev(()=>{ST.food.log=[]});
  });
  await t('the ⋯ of a recipe not kept among my dishes offers only what works: changing it, which makes a dish of mine',async()=>{
    await ev(()=>{NAV=[];rcpOpen('chili')});await settle();
    await pg.tap('.k-bar .rcp-add');await settle();
    const menu=async()=>{await pg.tap('[onclick="pfMenu()"]');await settle();return ev(()=>[...document.querySelectorAll('#scrim button[onclick*="Dish()"]')].map(b=>/(pf\w+)/.exec(b.getAttribute('onclick'))[1]))};
    eq(await menu(),['pfEditDish']);
    await pg.tap('#scrim [onclick*="pfEditDish"]');await settle();
    await pg.fill('#rc_n','Chili of mine');await pg.tap('[onclick="rcSave()"]');await settle();
    eq(await ev(()=>ST.food.custom.map(d=>d.name)),['Chili of mine']);
    eq(await menu(),['pfEditDish','pfDupDish','pfDelDish'],'a dish of mine');
    await pg.tap('#scrim [onclick*="pfDelDish"]');await settle();
    await pg.locator('#scrim button.danger, #scrim .danger').last().tap();await settle();
    eq(await ev(()=>ST.food.custom.length),0,'deleted');
  });
  await t('one portion made and added logs the same dish',async()=>{
    await ev(()=>{ST.food.log=[];NAV=[];rcpOpen('chili')});await settle();
    await pg.tap('.k-bar .rcp-add');await settle();
    await pg.tap('.k-bar .k-btn.primary');await settle();
    const L=await ev(()=>ST.food.log.map(x=>[x.per.kcal*x.g/100,x.per.p*x.g/100]));
    eq(L.length,1);near(L[0][0],540.14,.31);near(L[0][1],45.724,.31);
  });
  await t('a heart given on the page is there after the app was closed, and finds the dish; so is the portion count',async()=>{
    await pg.tap('#rcp_heart');await pg.tap('[data-k="rcp1"]');await pg.tap('[data-k="rcp1"]');await settle();
    await pg.reload({waitUntil:'load'});await pg.waitForTimeout(900);
    eq(await ev(()=>recipeFav('chili')),true);
    eq(await ev(()=>{NAV=[];viewSet('food.scope','recipes');TAB='food';render();rcpFavOnly();return[...document.querySelectorAll('.rcp-card')].map(c=>c.getAttribute('onclick'))}),["rcpOpen('chili')"]);
    await ev(()=>rcpOpen('chili'));await settle();
    eq(await ev(()=>document.getElementById('rcp_heart').getAttribute('aria-pressed')),'true');
    /* outlined, never filled */
    eq(await ev(()=>getComputedStyle(document.querySelector('#rcp_heart svg')).fill),'none');
    await pg.tap('#rcp_heart');await settle();
    eq(await ev(()=>ST.food.rfav.chili),0,'taken back is a value');
  });
  await t('nothing in favourites says so and offers the whole list back',async()=>{
    await ev(()=>{NAV=[];render()});await settle();
    eq(await ev(()=>document.querySelectorAll('.rcp-card').length),0);
    await pg.tap('.rcp-none .k-btn');await settle();
    eq(await ev(()=>document.querySelectorAll('.rcp-card').length),36);
  });
  await t('the level and what is inside narrow the list, and the button says how many',async()=>{
    await pg.tap('#rcp_fl');await settle();
    await pg.tap('#scrim [onclick="rcpLevel(\'strict\')"]');await settle();
    if(!/12/.test(await txt('#scrim .k-btn.primary')))throw new Error('the button says "'+await txt('#scrim .k-btn.primary')+'"');
    await pg.tap('#scrim .k-btn.primary');await settle();
    eq(await ev(()=>[...document.querySelectorAll('.rcp-card')].length),12);
    eq(await txt('#rcp_fl span'),'Strict');
  });
  await t('Back from a recipe returns to the same place on the list',async()=>{
    await ev(()=>{rcpReset();window.scrollTo(0,900)});await settle();
    const y=await ev(()=>window.scrollY);
    await ev(()=>document.querySelector('.rcp-card[onclick*="cod-greens"]').click());await settle();
    await ev(()=>history.back());await pg.waitForTimeout(600);
    eq(await ev(()=>NAV.length),0);near(await ev(()=>window.scrollY),y,2);
  });
  await t('no error on the way',async()=>eq(P.errors,[]));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.stack);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
