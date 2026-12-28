/* OVERHUMAN — a recipe made one's own, and the list it lands in (Ivan, 23 Dec: «з полуниці на чорниці… на персики»,
   «видаляти якісь елементи», «калорії мають перераховуватися одразу», «повернути до дефолту», «немає відступів»)

   Greek yogurt with berries, one portion, by hand from data/foods.js per 100 g (kcal, protein, carbs, fat):
     Greek yogurt 0%  250 g  59 10.2 3.6  .4  = 147.5 25.5  9     1
     strawberries     100 g  32 .7   7.7  .3  =  32    .7   7.7   .3
     blueberries       50 g  57 .7   14.5 .3  =  28.5  .35  7.25  .15   → 208    26.55 23.95 1.45
     strawberries 150 g instead of 100                                  → 224    26.9  27.8  1.6
     without the blueberries (strawberries 150)                         → 195.5  26.55 20.55 1.45
     peach for the blueberries, 50 g: 39 .9 9.5 .3 = 19.5 .45 4.75 .15  → 199    26.65 21.45 1.45
     and raspberries 50 g added: 52 1.2 11.9 .7 = 26 .6 5.95 .35        → 225    27.25 27.4  1.8

     node test/recipe-own.test.js */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
function near(a,b,e,m){if(!(Math.abs(a-b)<=e))throw new Error((m||'')+' expected '+b+' ± '+e+', got '+a)}

async function run(lang,theme){
  const P=await boot({lang,seed:'lifter',clockRun:'2026-12-23T19:30:00',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true},
    wire:async pg=>{await pg.route('**/*openfoodfacts.org/**',r=>r.abort())},
    state:"ST.settings.newDesign=true;ST.settings.theme='"+theme+"';ST.food.log=[];ST.food.custom=[];ST.food.recent=[];ST.food.fav=[];TAB='food';NAV=[];"});
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), settle=ms=>pg.waitForTimeout(ms||350), on=lang+' '+theme+': ';
  const S=(k,p)=>ev(([k,p])=>t(k,p),[k,p]);
  const figs=()=>ev(()=>[...document.querySelectorAll('.rcp-kcal b,.rcp-fig b')].map(e=>/\d/.test(e.textContent)?+e.textContent.replace(/\D/g,''):e.textContent));
  const rows=()=>ev(()=>[...document.querySelectorAll('.rcp-oi')].map(e=>[e.querySelector('.k-label').textContent,+e.querySelector('input').value,(e.querySelector('.k-sub')||{}).textContent||'']));
  const bar=()=>ev(()=>document.querySelector('#view .k-bar').innerText.trim());
  const top=()=>ev(()=>NAV.map(x=>x.screen));
  const tap=async s=>{await pg.locator(s).first().scrollIntoViewIfNeeded();await pg.tap(s);await settle()};
  const pad=async(sel,digits)=>{await tap(sel);for(const d of digits)await pg.tap('#kpad [data-k="'+d+'"]')};
  const undo=async()=>{await pg.tap('#island .iact');await settle()};
  const search=async(q,name)=>{await pg.fill('#sq',q);await settle();await pg.locator('#slocal .fmain').first().tap();await settle(500)};
  const catalogue=async()=>{await ev(()=>{if(SHEET)closeSheet();NAV=[];viewSet('food.scope','recipes');render();window.scrollTo(0,0)});await settle()};
  const N=await ev(()=>Object.fromEntries(['gy-0','yog-lf','strawb','blueb','peach','raspb'].map(k=>[k,baseName(baseById(k))])));
  const RCP=()=>ev(()=>JSON.stringify(RECIPES)), was=await RCP();
  await ev(()=>{applyTheme();render()});
  const add=await S('recipes.add'), save=await S('recipes.saveOwn'), INST=await S('recipes.instead',{name:await S('recipes.of.blueb')});

  await t(on+'with no recipe of one\'s own the page is as it was: no block of theirs, no line, no second heading',async()=>{
    await catalogue();
    eq(await ev(()=>['#rcp_mine','.rcp-sug'].map(q=>document.querySelectorAll(q).length)),[0,0]);
    eq(await ev(()=>[...document.querySelectorAll('#view h3.sectitle')].pop().textContent),await S('food.myDishes'));
  });
  await t(on+'"Make it yours" opens a copy: picture, steps, the recipe\'s name to change, and nothing to save yet',async()=>{
    await ev(()=>rcpOpen('yogurt-berries'));await settle(500);
    await tap('#rcp_make');await settle(400);
    eq([await top(),await figs(),await bar()],[['rcp','recipe'],[208,27,1,24],add]);
    eq(await rows(),[[N['gy-0'],250,''],[N.strawb,100,''],[N.blueb,50,'']]);
    const nm=await S('recipes.r.yogurt-berries.name');
    eq(await ev(()=>[document.getElementById('rc_n').value,document.querySelector('.rcp-sub').textContent,document.querySelectorAll('.rcp-steps li').length,!!document.querySelector('.rcp-hero img'),!!document.getElementById('rcp_back'),!!document.querySelector('.rcp-off')]),
      [nm,await S('recipes.basedOn',{name:nm}),3,true,false,false]);
  });
  await t(on+'grams typed on the app\'s own pad count at once, digit by digit, and only now there is Save and a way back',async()=>{
    await pad('#rcpo_g1',['1','5','0']);
    eq([await figs(),await bar()],[[224,27,2,28],save]);
    eq(await ev(()=>[!!document.getElementById('rcp_back'),document.getElementById('rcpo_g1').value,!!document.getElementById('kpad')]),[true,'150',true]);
    await pg.tap('#kpad [data-k="hide"]');await settle();
  });
  await t(on+'for two portions the grams and the numbers double, one portion is what is kept',async()=>{
    await tap('[data-k="rcp1"]');
    eq([await figs(),(await rows()).map(x=>x[1])],[[448,54,3,56],[500,300,100]]);
    await tap('[data-k="rcp-1"]');
    eq([await figs(),(await rows()).map(x=>x[1])],[[224,27,2,28],[250,150,50]]);
  });
  await t(on+'the bin takes an ingredient at once, and Undo brings it back where it was',async()=>{
    await tap('.rcp-oi:nth-child(3) .rcp-del');
    eq([await figs(),(await rows()).length],[[196,27,1,21],2]);
    eq(await ev(()=>document.querySelector('.rcp-off').textContent),await S('recipes.stepsOrig'),'the steps say whose they are');
    await undo();
    eq([await figs(),(await rows()).map(x=>x[1]),await ev(()=>!!document.querySelector('.rcp-off'))],[[224,27,2,28],[250,150,50],false]);
  });
  await t(on+'typed back by hand to what it was, there is nothing to save',async()=>{
    await pad('#rcpo_g1',['1','0','0']);await pg.tap('#kpad [data-k="hide"]');await settle();
    eq([await bar(),await ev(()=>!!document.getElementById('rcp_back')),await figs()],[add,false,[208,27,1,24]]);
  });
  await t(on+'the name opens the same sheet: a peach instead of the blueberries, in the same grams',async()=>{
    await tap('.rcp-oi:nth-child(3) .rcp-on');
    eq(await ev(()=>[document.querySelector('#scrim h3').textContent,document.querySelectorAll('#scrim [onclick^="rcpFind"]').length]),[N.blueb,3]);
    await pg.tap('#scrim [onclick*="search"]');await settle(500);
    await search(N.peach);
    eq([await top(),(await rows())[2],await figs()],[['rcp','recipe'],[N.peach,50,INST],[199,27,1,21]]);
  });
  await t(on+'"Add an ingredient" asks its amount and puts it into the recipe, not into the diary',async()=>{
    await tap('[onclick="rcpOwnMore()"]');await settle(400);
    await search(N.raspb);
    eq(await top(),['rcp','recipe','search','portion']);
    for(const d of['5','0'])await pg.tap('#kpad [data-k="'+d+'"]');
    await pg.tap('#pf_add');await settle(500);
    eq([await top(),(await rows())[3],await figs(),await ev(()=>ST.food.log.length)],[['rcp','recipe'],[N.raspb,50,await S('recipes.added')],[225,27,2,27],0]);
  });
  await t(on+'"Back to the original" gives the exact recipe at once, and Undo the person\'s own',async()=>{
    await tap('#rcp_back');
    eq([await figs(),(await rows()).map(x=>[x[0],x[1],x[2]])],[[208,27,1,24],[[N['gy-0'],250,''],[N.strawb,100,''],[N.blueb,50,'']]]);
    eq(await ev(()=>[RC.items.reduce((a,x)=>a+x.per.kcal*x.g/100,0),!!document.getElementById('rcp_back')]),[208,false]);
    await undo();
    eq([await figs(),(await rows()).length],[[225,27,2,27],4]);
  });
  await t(on+'a name typed and nothing saved is there after iOS has stopped the app',async()=>{
    await pg.fill('#rc_n','Peach bowl');
    await ev(()=>{Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true});document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('pagehide'))});
    await pg.reload({waitUntil:'load'});await settle(900);
    await ev(()=>{if(SHEET)closeSheet();NAV=[];rcpOpen('yogurt-berries')});await settle();
    await tap('#rcp_make');await settle(400);
    eq([await ev(()=>document.getElementById('rc_n').value),await figs(),await bar()],['Peach bowl',[225,27,2,27],save]);
  });
  await t(on+'saved, it is one dish of one\'s own that knows its recipe; Save gives way to Add to diary',async()=>{
    await tap('#view .k-bar .rcp-add');
    eq([await bar(),await ev(()=>!!document.getElementById('rcpo_del'))],[add,true]);
    eq(await ev(()=>ST.food.custom.map(d=>[d.name,d.rcp,typeof d.at,d.parts.map(x=>[x.of||null,x.base,x.g])])),
      [['Peach bowl','yogurt-berries','number',[['gy-0','gy-0',250],['strawb','strawb',100],['blueb','peach',50],[null,'raspb',50]]]]);
    eq(await ev(()=>formDraftList().filter(d=>/^rc/.test(d.id)).length),0,'no draft left');
  });
  await t(on+'the diary gets it with what is really in it, for the portions on the page',async()=>{
    await tap('[data-k="rcp1"]');await tap('#view .k-bar .rcp-add');await settle(400);
    eq(await ev(()=>PF.parts.length),4);
    await pg.tap('#pf_add');await settle(500);
    const L=await ev(()=>ST.food.log.map(x=>[x.name,x.per.kcal*x.g/100,x.g]));
    eq([L.length,L[0][0],L[0][2]],[1,'Peach bowl',900]);near(L[0][1],450,1);
    eq(await top(),['rcp','recipe']);await ev(()=>{ST.food.log=[];ST.food.recent=[]});
  });
  await t(on+'the recipe it came from is as it was',async()=>{
    eq(await RCP()===was,true);
    await ev(()=>{NAV=[];rcpOpen('yogurt-berries')});await settle();
    eq([await figs(),await ev(()=>document.querySelectorAll('.rcp-own').length)],[[208,27,1,24],0]);
  });
  await t(on+'"My recipes" stands first, apart from the suggested ones: the same 24 px under it as between any two sections, a line, a heading',async()=>{
    await catalogue();
    const g=await ev(()=>{const R=e=>e.getBoundingClientRect(), mine=document.getElementById('rcp_mine'), cards=[...mine.querySelectorAll('.rcp-card')], sug=document.querySelector('.rcp-sug'), secs=[...document.querySelectorAll('.rcp-sec')].filter(x=>x!==mine);
      return{line:R(sug).top-R(cards[cards.length-1]).bottom,head:R(sug.querySelector('h2')).top-R(cards[cards.length-1]).bottom,between:R(secs[1]).top-R(secs[0]).bottom,
        first:R(mine).top<R(secs[0]).top,after:R(secs[0]).top-R(sug).bottom,edge:getComputedStyle(sug).borderTopWidth,names:cards.map(c=>c.querySelector('.rcp-nm').textContent),card:cards[0].querySelector('.rcp-ct').innerText.replace(/\s+/g,' '),
        texts:[mine.querySelector('h3').textContent,sug.querySelector('h2').textContent,sug.querySelector('p').textContent],gone:document.querySelectorAll('.ndsoon').length}});
    near(g.line,24,.6,'to the line');near(g.between,24,.6,'between two sections');near(g.after,24,.6,'under the heading');
    if(!(g.head>=44))throw new Error('the heading starts '+g.head+' px under the last card');
    eq([g.first,g.edge,g.names,g.gone],[true,'1px',['Peach bowl'],0]);
    eq(g.texts,[await S('recipes.mine'),await S('recipes.suggested'),await S('recipes.fromUs',{n:36})]);
    eq(g.card,'Peach bowl '+await S('recipes.protein',{g:27})+' '+await S('recipes.kcalTime',{kcal:225,time:await S('recipes.min',{m:5})}));
  });
  await t(on+'with a filter on, the line counts what is shown',async()=>{
    await ev(()=>rcpMeal('breakfast'));await settle();
    const n=await ev(()=>document.querySelectorAll('.rcp-sec:not(#rcp_mine) .rcp-card').length);
    eq([n,await ev(()=>document.querySelector('.rcp-sug p').textContent)],[6,await S('recipes.fromUs',{n:6})]);
    await ev(()=>rcpReset());await settle();
  });
  await t(on+'a dish made from nothing stands in the same list and opens where it always did',async()=>{
    await ev(()=>saveDish(recipeFood({name:'Rice bowl',servings:2,items:[rcItem(baseById('gy-0'),200),rcItem(baseById('blueb'),100)]}),null));
    await catalogue();
    /* 118 + 57 = 175 kcal and 20.4 + .7 = 21.1 g for two */
    eq(await ev(()=>[...document.querySelectorAll('#rcp_mine .rcp-card')].map(c=>c.querySelector('.rcp-ct').innerText.replace(/\s+/g,' '))[0]),'Rice bowl '+await S('recipes.protein',{g:11})+' '+await S('recipes.kcalOnly',{kcal:88}));
    await tap('#rcp_mine .rcp-card');
    eq([await top(),await ev(()=>[!!document.getElementById('rc_w'),!!document.getElementById('rc_s'),document.getElementById('rc_n').value])],[['recipe'],[true,true,'Rice bowl']]);
    await catalogue();await tap('#rcp_mine button[aria-label="'+await S('nd.rcNew')+'"]');
    eq([await top(),await ev(()=>document.getElementById('rc_n').value)],[['recipe'],'']);
    await catalogue();
  });
  await t(on+'opened from the list after a restart, changed and saved, it is still one dish; Back returns to the list',async()=>{
    await pg.reload({waitUntil:'load'});await settle(900);await catalogue();
    await pg.locator('#rcp_mine .rcp-card').nth(1).tap();await settle(400);
    eq([await top(),await figs()],[['recipe'],[225,27,2,27]]);
    await tap('.rcp-oi:nth-child(4) .rcp-del');await tap('#view .k-bar .rcp-add');
    eq([await figs(),await ev(()=>dishList().filter(d=>d.rcp).map(d=>d.parts.length))],[[199,27,1,21],[3]]);
    await tap(':is(#view,#pinhost) .k-back');
    eq([await top(),await ev(()=>!!document.getElementById('rcp_mine'))],[[],true]);
  });
  await t(on+'deleting asks first, then the recipe is gone here and stays gone after another phone answers',async()=>{
    const old=await ev(()=>JSON.stringify(ST));
    await pg.locator('#rcp_mine .rcp-card[onclick*="'+await ev(()=>dishList().find(d=>d.rcp).id)+'"]').tap();await settle(400);
    await tap('#rcpo_del');
    eq(await ev(()=>[dishList().length,document.querySelector('#scrim h3').textContent]),[2,await S('recipes.delOwn')]);
    await pg.tap('#scrim .btn.danger');await settle(500);
    eq([await top(),await ev(()=>dishList().map(d=>d.name))],[[],['Rice bowl']]);
    eq(await ev(o=>{const a=JSON.parse(JSON.stringify(ST)),b=JSON.parse(o);return syncSweepGone(syncMerge(a,b),a,b).food.custom.map(d=>d.name)},old),['Rice bowl']);
  });

  if(lang==='en'){
    await t('the other phone and a backup file carry the recipe whole: its origin, and which ingredient each part stands for',async()=>{
      const r=await ev(()=>{ST.food.custom=[];rcpOwnGo({name:'Sync bowl',rcp:'yogurt-berries',items:recipeById('yogurt-berries').items.map(x=>rcpPart(baseById(x[0]==='blueb'?'peach':x[0]),x[1],x[0]))});rcpOwnSave();
        const mine=JSON.parse(JSON.stringify(ST)), other=blank(), pick=s=>s.food.custom.filter(d=>d.rcp).map(d=>[d.name,d.rcp,d.parts.map(x=>[x.of,x.base,x.g])]);
        const newer=JSON.parse(JSON.stringify(ST));newer.food.custom.forEach(d=>{if(d.rcp){d.at+=1000;d.parts[0].g=300}});
        return[pick(syncMerge(other,mine)),pick(syncFill(blank(),mine)),pick(syncMerge(mine,newer)).map(x=>x[2][0][2])]});
      const whole=[['Sync bowl','yogurt-berries',[['gy-0','gy-0',250],['strawb','strawb',100],['blueb','peach',50]]]];
      eq(r,[whole,whole,[300]]);
    });
    await t('a yogurt for the yogurt is "Your product", another food is "Instead of", in the copy of a recipe already swapped too',async()=>{
      await ev(()=>{ST.food.rswap={};recipeSwapSet('yogurt-berries','gy-0',baseById('yog-lf'));NAV=[];rcpOpen('yogurt-berries');rcpMake('yogurt-berries')});await settle(500);
      eq([(await rows())[0],await figs(),await bar()],[[N['yog-lf'],250,await S('recipes.swapOwn')],[218,14,4,32],add]);
      await tap('#rcp_back');
      eq([(await rows())[0][0],await ev(()=>recipeSwap('yogurt-berries','gy-0').base)],[N['gy-0'],'yog-lf'],'and the choice on the recipe itself stays');
      await ev(()=>{ST.food.rswap={}});
    });
    await t('everything taken out: nothing is counted, nothing can be saved, no label is claimed',async()=>{
      for(let i=0;i<3;i++)await tap('.rcp-oi:nth-child(1) .rcp-del');
      eq([await rows(),await figs(),await ev(()=>[document.querySelectorAll('.rcp-tags,.rcp-bar').length,document.querySelector('.k-bar [data-save]').classList.contains('k-idle')])],[[],[0,0,0,0],[0,true]]);
      await tap('#rcp_back');eq(await figs(),[208,27,1,24]);
    });
    await t('a scan from the tab\'s own menu while the recipe is only being read goes to the diary',async()=>{
      await ev(()=>openPortion(baseById('peach')));await settle(400);
      eq(await ev(()=>[rcPicking(),document.getElementById('pf_add').textContent===t('food.addMore')]),[false,true]);
    });
  }
  await t(on+'no error on the way',async()=>eq(P.errors,[]));
  await P.close();
}
(async()=>{
  await run('en','dark');await run('uk','light');
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.stack);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
