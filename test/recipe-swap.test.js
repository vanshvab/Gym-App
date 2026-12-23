/* OVERHUMAN — a product of one's own in a recipe (Ivan, 23 Dec: «замінити продукти на свої, відсканувавши штрихкод чи лейбл»)

   Greek yogurt with berries, one portion, by hand from data/foods.js per 100 g (kcal, protein, carbs, fat):
     strawberries 100 g  32 .7 7.7 .3 · blueberries 50 g  57 .7 14.5 .3        = 60.5   1.05 14.95  .45
     Greek yogurt 0%        59 10.2 3.6 .4   × 2.5 = 147.5 25.5   9    1       → 208    26.55 23.95 1.45
     low-fat yogurt         63 5.3  7   1.6  × 2.5 = 157.5 13.25 17.5  4       → 218    14.3  32.45 4.45
       energy 57.2 + 129.8 + 40.05 = 227.05: protein 25.2 %, fat 17.6 %; under 30 % and 20 g, so no longer "strict"
     Yoplait 9300658410130  87 ?    13   1.9 × 2.5 = 217.5 ?     32.5  4.75    → 278    ?     47.45 5.2
     raspberries for the strawberries, Greek yogurt kept: 208 − 32 + 52        → 228    27.05 28.15 1.85, still strict
   Open Food Facts answers with its own recorded reply (test/fixtures/real/off-products.json).

     node test/recipe-swap.test.js */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
const OFF=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','off-products.json'),'utf8'));
const YOPLAIT='9300658410130';
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
function near(a,b,e,m){if(!(Math.abs(a-b)<=e))throw new Error((m||'')+' expected '+b+' ± '+e+', got '+a)}

async function run(lang,theme){
  const wire=async pg=>{
    await pg.route('https://world.openfoodfacts.org/**',r=>{
      const code=(r.request().url().match(/product\/(\d+)/)||[])[1], p=OFF[code];
      r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(p?{code,status:1,product:p}:{code,status:0,status_verbose:'product not found'})})});
    await pg.route('https://search.openfoodfacts.org/**',r=>r.abort());
  };
  const P=await boot({lang,seed:'lifter',clockRun:'2026-12-23T19:30:00',wire,page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true},
    state:"ST.settings.newDesign=true;ST.settings.theme='"+theme+"';ST.food.log=[];ST.food.custom=[];ST.food.recent=[];ST.food.fav=[];TAB='food';NAV=[];"});
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), settle=ms=>pg.waitForTimeout(ms||350);
  const S=async(k,p)=>ev(([k,p])=>t(k,p),[k,p]);
  const figs=()=>ev(()=>[...document.querySelectorAll('.rcp-kcal b,.rcp-fig b')].map(e=>/\d/.test(e.textContent)?+e.textContent.replace(/\D/g,''):e.textContent));
  const rows=()=>ev(()=>[...document.querySelectorAll('.rcp-ing .k-label')].map(e=>e.textContent));
  const tags=()=>ev(()=>{const e=document.querySelector('.rcp-tags span');return e?e.textContent:null});
  const meta=()=>ev(()=>document.querySelector('.rcp-meta span').textContent);
  const top=()=>ev(()=>NAV.map(x=>x.screen));
  const row=i=>pg.locator('.rcp-ing').nth(i);
  const way=async how=>{await pg.tap('#scrim [onclick*="\''+how+'\'"]');await settle()};
  const fresh=async()=>{await ev(()=>{if(SHEET)closeSheet();ST.food.rswap={};SEARCHQ.food='';NAV=[];rcpOpen('yogurt-berries')});await settle(500)};
  const N=await ev(()=>({lf:baseName(baseById('yog-lf')),gy:baseName(baseById('gy-0')),ras:baseName(baseById('raspb')),straw:baseName(baseById('strawb')),blue:baseName(baseById('blueb'))}));
  const on=lang+' '+theme+': ';
  await ev(()=>{applyTheme();render()});

  await t(on+'each ingredient is a button that says what it is, how much, and what a tap does',async()=>{
    await fresh();
    eq(await ev(()=>[...document.querySelectorAll('.rcp-ing')].map(e=>[e.tagName,!!e.querySelector(':scope>svg:last-child')])),[['BUTTON',true],['BUTTON',true],['BUTTON',true]]);
    eq(await row(0).getAttribute('aria-label'),await S('recipes.swapLabel',{name:N.gy,amount:await S('recipes.grams',{g:250})}));
    eq(await figs(),[208,27,1,24]);
    eq(await ev(()=>[...document.querySelectorAll('.rcp-taste')].map(e=>e.textContent)),[await S('recipes.swapHint')]);
  });
  await t(on+'found by name, low-fat yogurt gives 218 kcal, 14 / 4 / 32 g; the page keeps its place and its two portions',async()=>{
    await fresh();
    await pg.tap('[data-k="rcp1"]');await settle();
    await row(0).scrollIntoViewIfNeeded();await ev(()=>window.scrollTo(0,420));await settle();
    const y=await ev(()=>window.scrollY); if(y<200)throw new Error('nothing to scroll: this checks nothing');
    await row(0).tap();await settle();
    eq(await ev(()=>[document.querySelector('#scrim h3').textContent,document.querySelectorAll('#scrim input').length]),[N.gy,0],'the sheet, with nothing to type in');
    eq(await ev(()=>document.querySelectorAll('#scrim [onclick^="rcpTake"]').length),0,'no recent food fits, no section');
    await way('search');
    eq(await top(),['rcp','search']);
    await pg.fill('#sq',N.lf);await settle();
    await pg.locator('#slocal .fmain').first().tap();await settle(600);
    eq(await top(),['rcp']);near(await ev(()=>window.scrollY),y,2,'scroll');
    eq(await figs(),[436,29,9,65],'two portions');
    eq(await rows(),[N.lf,N.straw,N.blue]);
    eq(await ev(()=>document.querySelector('.rcp-ing .k-sub').textContent),await S('recipes.swapOwn'));
    await pg.tap('[data-k="rcp-1"]');await settle();
    eq(await figs(),[218,14,4,32]);
  });
  await t(on+'the labels and the level are those of the new dish: no "High protein", no "strict diet" and no limits of it',async()=>{
    eq(await tags(),[await S('recipes.lb.lf'),await S('recipes.lb.ns')].join(' · '));
    if((await meta()).indexOf(await S('recipes.lm.strict'))>=0)throw new Error(await meta());
    await pg.tap('.rcp-tags');await settle();
    const s=await ev(()=>[document.querySelector('#scrim h3').textContent,document.querySelectorAll('#scrim .rcp-ul').length,document.querySelector('#scrim .k-sub').textContent]);
    eq(s.slice(0,2),[await S('recipes.labelInfo'),0]);
    eq(s[2],await S('recipes.lbWhy.lf',{v:18,lim:20}),'fat 40.05 of 227.05 kcal');
    await ev(()=>closeSheet());
  });
  await t(on+'next time it is there, also after the app was closed; the catalogue still has its own yogurt',async()=>{
    await pg.reload({waitUntil:'load'});await settle(900);
    await ev(()=>{NAV=[];rcpOpen('yogurt-berries')});await settle();
    eq([await rows(),await figs()],[[N.lf,N.straw,N.blue],[218,14,4,32]]);
    eq(await ev(()=>{const r=recipeById('yogurt-berries');return[r.items,Math.round(recipeMacros(r).kcal)]}),[[['gy-0',250],['strawb',100],['blueb',50]],208]);
  });
  await t(on+'the diary gets the dish with the product really eaten',async()=>{
    await pg.tap('.k-bar .rcp-add');await settle(500);
    eq(await top(),['rcp','portion']);
    await pg.tap('.k-bar .k-btn.primary');await settle(500);
    const L=await ev(()=>ST.food.log.map(x=>[x.per.kcal*x.g/100,x.per.p*x.g/100])), parts=await ev(()=>PF.parts.map(x=>[x.name,x.g]));
    eq(L.length,1);near(L[0][0],218,.2);near(L[0][1],14.3,.2);
    eq(parts,[[N.lf,250],[N.straw,100],[N.blue,50]]);
    eq(await top(),['rcp']);await ev(()=>{ST.food.log=[]});
  });
  await t(on+'one tap brings the recipe\'s own product back, as a value the other phone will take',async()=>{
    await row(0).tap();await settle();
    await pg.tap('#scrim [onclick*=",null"]');await settle();
    eq([await rows(),await figs()],[[N.gy,N.straw,N.blue],[208,27,1,24]]);
    if((await meta()).indexOf(await S('recipes.lm.strict'))<0)throw new Error('the level is not said again');
    eq(await ev(()=>ST.food.rswap['yogurt-berries/gy-0'].f),null);
  });
  await t(on+'a berry eaten yesterday is offered for a berry, the yogurt for the yogurt, and one tap takes it',async()=>{
    await fresh();
    await ev(()=>{const put=(b,d)=>addFood(Object.assign(foodCore(baseById(b)),{name:baseName(baseById(b)),date:d,t:600,g:100}));
      put('cheddar',today());put('yog-lf',addDays(today(),-3));put('raspb',addDays(today(),-1));put('chk-cook',today())});
    await row(0).tap();await settle();
    const seen=()=>ev(()=>[...document.querySelectorAll('#scrim [onclick^="rcpTake"]')].map(e=>[e.querySelector('.k-label').textContent,e.querySelector('.k-sub').textContent]));
    eq((await seen()).map(x=>x[0]),[N.lf]);
    await ev(()=>closeSheet());await settle();
    await row(1).tap();await settle();
    eq(await seen(),[[N.ras,await S('recipes.swapYesterday')]]);
    await pg.tap('#scrim [onclick^="rcpTake"]');await settle();
    eq([await rows(),await figs()],[[N.gy,N.ras,N.blue],[228,27,2,28]]);
    if((await meta()).indexOf(await S('recipes.lm.strict'))<0)throw new Error('still strict, and not said');
    await ev(()=>{ST.food.log=[];ST.food.recent=[]});
  });
  await t(on+'a scanned yogurt whose packet gives no protein: a dash, never 0, and no label or level that needs it',async()=>{
    await fresh();
    await row(0).tap();await settle();await way('scan');
    eq(await ev(()=>!!document.getElementById('cam')),true,'the scanner');
    await ev(c=>{stopScan();lookupCode(c)},YOPLAIT);await settle(900);   // what the camera calls when it has read a code (startScan)
    eq([await top(),await ev(()=>!!SHEET)],[['rcp'],false]);
    eq(await figs(),[278,'—',5,47]);
    eq([await tags(),await ev(()=>document.querySelectorAll('.rcp-bar').length)],[null,0]);
    if((await meta()).indexOf(await S('recipes.lm.strict'))>=0)throw new Error(await meta());
    await pg.tap('[data-k="rcp1"]');await settle();
    eq(await ev(()=>document.querySelector('.rcp-por small').textContent),await S('recipes.perOneKcal',{kcal:278}));
    await pg.tap('.k-bar .rcp-add');await settle(500);
    eq(await ev(()=>[PF.per.p,PF.parts[0].name]),[null,'Yo plait · Yoghurt'],'the diary does not count it as none either');
    await ev(()=>navBack());await settle();
  });
  await t(on+'a label that was read and saved as a food lands in the recipe too',async()=>{
    await fresh();
    await row(0).tap();await settle();await way('label');
    eq(await ev(()=>SCANMODE),'label');
    await ev(()=>{stopScan();newFoodSheet({src:'label',name:'Skyr',per:{kcal:63,p:5.3,c:7,f:1.6}})});await settle();   // what labelForm opens
    await pg.locator('#scrim [onclick="saveNewFood()"]').tap();await settle(500);
    eq([await top(),(await rows())[0],await figs()],[['rcp'],'Skyr',[218,14,4,32]]);
    eq(await tags(),await S('recipes.lb.lf'),'nobody knows whether its sugar was added');
  });
  await t(on+'the product corrected later among my foods is corrected in the recipe',async()=>{
    await ev(()=>{ST.food.custom[0].per.kcal=59;save();render()});
    eq((await figs())[0],208,'59 × 2.5 + 60.5');
    await ev(()=>{ST.food.custom=[];save()});
  });
  await t(on+'Back from the search, and the scanner closed, return to the recipe with nothing changed',async()=>{
    await fresh();
    await row(1).tap();await settle();await way('search');
    await pg.tap('.srchback');await settle(500);
    eq([await top(),await rows()],[['rcp'],[N.gy,N.straw,N.blue]]);
    await row(1).tap();await settle();await way('scan');
    await ev(()=>history.back());await settle(500);
    eq([await top(),await ev(()=>!!SHEET),await rows()],[['rcp'],false,[N.gy,N.straw,N.blue]]);
  });
  await t(on+'after a scan given up, Scan from the tab\'s own menu is for the diary again',async()=>{
    await ev(()=>{scanSheet('barcode');stopScan();lookupCode('7027110111870')});await settle(900);
    eq([await top(),await ev(()=>Object.keys(ST.food.rswap).length)],[['rcp','portion'],0]);
    await ev(()=>navBack());await settle();
  });
  await t(on+'a tap on a basic food\'s picture takes it at once, and leaves no tray behind',async()=>{
    await fresh();
    await row(0).tap();await settle();await way('search');
    const b=pg.locator('#bzf .bzt').first(), name=await b.locator('.bzn').textContent();
    await b.scrollIntoViewIfNeeded();await b.tap();await settle(500);
    eq([await top(),(await rows())[0],await ev(()=>BZSEL.length)],[['rcp'],name,0]);
  });
  await t(on+'no error on the way',async()=>eq(P.errors,[]));

  if(lang==='en'){
    await t('two phones: the later answer holds on both, taking it back included; a stale copy does not undo it',async()=>{
      const r=await ev(()=>{const k='yogurt-berries/gy-0', f=foodCore(baseById('yog-lf')), st=(at,f)=>({food:{rswap:{[k]:{at,f}}}});
        const a=st(1000,f), b=st(2000,null), g=x=>x.food.rswap[k].f;
        CL().rev=CL().rev||1;
        return[g(syncMerge(a,b)),g(syncMerge(b,a)),g(syncKeepDecisions(st(1000,f),b)),(g(syncKeepDecisions(st(3000,f),b))||{}).base]});
      eq(r,[null,null,null,'yog-lf']);
    });
    await t('a backup file carries the choice; what arrives broken is put right once, where it arrives',async()=>{
      const r=await ev(()=>{const f=foodCore(baseById('yog-lf'));ST.food.rswap={'yogurt-berries/gy-0':{at:5,f}};
        const back=syncFill(blank(),JSON.parse(JSON.stringify(ST))).food.rswap['yogurt-berries/gy-0'];   // doImport, ui/screen-profile.js
        ST.food.rswap={a:7,'yogurt-berries/strawb':{at:5,f:{name:'x',per:{}}},'yogurt-berries/gy-0':{at:5,f}};normalizeFood();
        const x=ST.food.rswap, one=JSON.stringify(x);normalizeFood();
        const all=[back.f.base,Object.keys(x).sort(),x['yogurt-berries/strawb'].f,x['yogurt-berries/gy-0'].f.base,one===JSON.stringify(ST.food.rswap)];
        ST.food.rswap='x';normalizeFood();return all.concat([ST.food.rswap])});
      eq(r,['yog-lf',['yogurt-berries/gy-0','yogurt-berries/strawb'],null,'yog-lf',true,{}]);
    });
    await t('bought foods that may hold sugar never bring "No added sugar", a plain one does',async()=>{
      const r=await ev(()=>['yog-lf','hummus','mackerel-tom','honey','raspb'].map(b=>{const r=recipeById('yogurt-berries');
        return recipeTags(Object.assign({},r,{items:[['gy-0',250,baseById(b)],r.items[1]]})).indexOf('ns')>=0}));
      eq(r,[true,false,false,false,true]);
    });
  }
  await P.close();
}
(async()=>{
  await run('en','dark');await run('uk','light');
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.stack);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
