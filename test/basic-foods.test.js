/* OVERHUMAN — basic foods as a slider of pictures (Add food)

   Ivan, 22 Dec: «ці базові продукти, що там є, вони мають бути слайдером. І вони повинні розбитись за категоріями,
   тобто напої, фрукти, овочі, м'ясо, dairy…». On an iPhone 13 with touch, over the real catalogue (data/foods.js) and
   the caffeine card's real drinks:

     - every food of the catalogue is in a group, drinks are a group of their own;
     - the groups go in the person's own order, by hold and drag or by arrows, and the order syncs;
     - what a person eats most stands in one row above the groups, whatever group is open; with no history it is not there;
     - drinks come in runs, and herbal tea carries no caffeine;
     - an egg, a banana and an espresso are three taps and one Add, each in its own portion, and one Undo;
     - the espresso reaches the caffeine card; the tray survives a background redraw; a dish takes the pick.

   By hand, from the USDA rows: boiled egg 155 kcal/100 g x 50 g = 77.5; banana 89 x 118 g = 105.0; espresso 9 x 30 g
   = 2.7; together 185. Caffeine of a 30 g shot at 212 mg/100 g (USDA 171891, @source S118's row) = 64 mg.

     node test/basic-foods.test.js */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-22T09:10:00',page:{viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), W=n=>pg.waitForTimeout(n||250);
  const fresh=()=>ev(()=>{ST.food.log=[];ST.food.recent=[];ST.food.fav=[];if(ST.settings.view)viewSet('food.basics','');BZSEL=[];BZCUR=null;NAV=[];setTab('food');render();addAt(null)});
  const tap=async s=>{const h=await pg.$(s);if(!h)throw new Error('nothing matches '+s);await h.scrollIntoViewIfNeeded();await h.tap();await W()};
  const log=()=>ev(()=>ST.food.log.filter(e=>e.date===today()).map(e=>[e.name,e.g,e.qty||null,e.unit||null]));

  await t('every food of the catalogue is in a group, and every drink of the caffeine card is in Drinks',async()=>{
    const r=await ev(()=>{const all={};BASIC_GROUPS.forEach(g=>basicKeys(g.k).forEach(k=>{all[k]=(all[k]||[]).concat(g.k)}));
      return{missing:FOOD_BASE.filter(x=>!all['b:'+x.base]).map(x=>x.base),dead:Object.keys(all).filter(k=>!basicItem(k)),
        caf:CAF_DRINKS.filter(d=>(all[d.base?'b:'+d.base:'d:'+d.id]||[]).indexOf('drinks')<0).map(d=>d.id),
        two:Object.keys(all).filter(k=>all[k].length>1).sort(),n:FOOD_BASE.length}});
    if(!(r.n>150))throw new Error('ASSUMPTION BROKEN — the catalogue has '+r.n+' foods');
    eq(r.missing,[],'in no group');eq(r.dead,[],'keys that name no food');eq(r.caf,[],'not in Drinks');
    eq(r.two,['b:almondmilk','b:kefir','b:milk-1','b:milk-32','b:soymilk'],'in two groups: the milks people drink, also under Dairy');
  });
  await t('no history: opens on the first group, Drinks, and there is no empty Frequent row',async()=>{
    await fresh();await W();
    eq(await ev(()=>[...document.querySelectorAll('.bzg')].map(b=>b.dataset.g)),['drinks','fruit','veg','meat','dairy','grain','legume','fat','other']);
    eq(await ev(()=>!!document.querySelector('#bzq')),false);
    eq(await ev(()=>document.querySelector('.bzg.on').dataset.g),'drinks');
    eq(await ev(()=>document.querySelector('.bzt').dataset.k),'d:espresso');
  });
  await t('both strips go sideways and the next tile shows at the edge',async()=>{
    for(const id of ['#bzg','#bzf']){
      const r=await ev(s=>{const e=document.querySelector(s),w=innerWidth;
        return{more:e.scrollWidth>e.clientWidth+40,peek:[...e.children].some(c=>{const r=c.getBoundingClientRect();return r.left<w-8&&r.right>w}),to:(e.scrollLeft=200,e.scrollLeft)}},id);
      eq([r.more,r.peek,r.to>100],[true,true,true],id);await ev(s=>{document.querySelector(s).scrollLeft=0},id);
    }
  });
  await t('an egg, a banana and an espresso: picked in their groups, added together in their own portions, one Undo',async()=>{
    await fresh();await W();
    await tap('[data-k="d:espresso"]');await tap('[data-g="dairy"]');await tap('[data-k="b:egg-boil"]');await tap('[data-g="fruit"]');await tap('[data-k="b:banana"]');
    eq(await log(),[],'nothing is logged before Add');
    eq(await ev(()=>document.querySelector('#bzadd').textContent),'Add to Breakfast · 185 kcal');
    const mg0=await ev(()=>caffeineDay(today()).mg);
    await tap('#bzadd');
    eq(await log(),[['Espresso',30,null,null],['Egg, hard-boiled',50,1,'шт (велике)'],['Banana',118,1,'шт (середній)']]);
    eq(await ev(()=>caffeineDay(today()).mg)-mg0,64,'the caffeine card counts the espresso, mg');
    eq(await ev(()=>[!!document.querySelector('.bztray'),document.querySelectorAll('.bzt.on').length,NAV[NAV.length-1].screen]),[false,0,'search'],'tray, picked, screen');
    const ids=await ev(()=>ST.food.log.map(e=>e.id));
    await tap('#island .iact');
    eq(await log(),[],'after Undo');
    eq(await ev(a=>a.every(i=>JSON.stringify(ST.gone||{}).indexOf(i)>=0),ids),true,'each has its tombstone, so no other device brings it back');
  });
  await t('one more tap is one more; the steps and the pad change the amount; at one, less takes it out',async()=>{
    await fresh();await ev(()=>bzOpen('dairy'));await W();
    await tap('[data-k="b:egg-boil"]');await tap('[data-k="b:egg-boil"]');
    const amt=()=>ev(()=>{const s=BZSEL[0];return s?[s.q,document.querySelector('[data-k="'+s.k+'"] .bza').textContent]:null});
    eq(await amt(),[2,'2 pc']);
    await tap('.bzst button:last-child');eq(await amt(),[3,'3 pc']);
    await tap('.bzst button:first-child');await tap('.bzst button:first-child');eq(await amt(),[1,'1 pc']);
    await tap('.bzst button:first-child');eq(await amt(),null);eq(await ev(()=>!!document.querySelector('.bztray')),false);
    await ev(()=>bzOpen('meat'));await tap('[data-k="b:chk-cook"]');eq(await amt(),[100,'100 g'],'no household unit in the USDA row');
    await tap('#bz_q');
    const over=await ev(()=>{const k=document.querySelector('#kpad').getBoundingClientRect(),t=document.querySelector('.bztray').getBoundingClientRect(),e=document.elementFromPoint(k.left+40,k.top+30);return[t.bottom<=k.top+1,!!e.closest('#kpad')]});
    eq(over,[true,true],'the tray stands on the pad, the pad on top');
    for(const k of ['1','8','5'])await tap('#kpad [data-k="'+k+'"]');
    eq(await amt(),[185,'185 g']);
    eq(await ev(()=>document.querySelector('#bzadd').textContent),'Add to Breakfast · 305 kcal'); /* 165 x 1.85 = 305.25 */
    await tap('#kpad [data-k="done"]');await tap('#bzadd');
    eq(await log(),[['Chicken breast, cooked',185,null,null]]);
  });
  await t('what he eats most stands first, with the portion he had last time; today does not reorder it',async()=>{
    await ev(()=>{ST.food.log=[];ST.food.recent=[];viewSet('food.basics','');
      const put=(b,d,g,q,u)=>addFood(Object.assign(foodCore(baseById(b)),{name:baseById(b).en,date:addDays(today(),-d),t:500,g:g,qty:q,unit:u}));
      [1,2,3].forEach(d=>put('egg-boil',d,100,2,'шт (велике)'));[1,2].forEach(d=>put('oats-r',d,60));cafDrinkAdd('cappuccino',addDays(today(),-4));
      for(let i=0;i<5;i++)put('apple',0,182,1,'шт (середнє)');
      NAV=[];setTab('food');render();addAt(null)});await W();
    const row=()=>ev(()=>[...document.querySelectorAll('#bzq .bzt')].map(b=>b.dataset.k));
    eq(await row(),['b:egg-boil','b:oats-r','d:cappuccino']);
    await tap('[data-g="fruit"]');eq(await row(),['b:egg-boil','b:oats-r','d:cappuccino'],'the row stays while a group is open');
    for(const k of await row())await tap('#bzq [data-k="'+k+'"]');
    eq(await ev(()=>BZSEL.map(s=>bzAmt(s.o,s.q))),['2 pc','60 g','180 ml'],'his own portions');
    /* the size laid out: a tile still under the finger is drawn at 97 % (.bzt:active), 42.7 px, and on a slow machine the last tap is not over yet */
    eq(await ev(()=>[...document.querySelectorAll('#bzq .bzt')].map(b=>b.offsetHeight).filter(h=>h<44)),[],'a finger fits');
  });
  await t('drinks come in runs: one switch each, every caffeine drink in the run of its group, and the run chosen stays',async()=>{
    await fresh();await W();
    eq(await ev(()=>[...document.querySelectorAll('#bzr button')].map(b=>b.textContent)),['Coffee','Tea','Juice','Milk & kefir','Soda & energy','Water']);
    eq(await ev(()=>CAF_DRINKS.filter(d=>basicRunKeys(d.grp).indexOf(d.base?'b:'+d.base:'d:'+d.id)<0).map(d=>d.id)),[]);
    const shown=()=>ev(()=>[...document.querySelectorAll('#bzf .bzt')].map(b=>b.dataset.k));
    await tap('[data-r="milk"]');eq(await shown(),['b:milk-32','b:milk-1','b:kefir','b:almondmilk','b:soymilk']);
    await tap('[data-r="water"]');eq(await shown(),['b:water','b:sparkling']);
    await ev(()=>{NAV=[];setTab('food');render();addAt(null)});await W();
    eq(await ev(()=>document.querySelector('#bzr .on').dataset.r),'water','after leaving and coming back');
    await ev(()=>viewSet('food.basicsRun',''));
  });
  await t('herbal tea has no caffeine in either language, black tea keeps its own; kefir, sparkling water and a mandarin are one tap each',async()=>{
    /* black tea 20 mg/100 g (USDA, S117) x 237 g = 47 mg */
    eq(await ev(()=>{const b=baseById('herbal-tea');return[b.en,b.name].map(n=>cafOfEntry({name:n,g:237}))}),[null,null]);
    eq(await ev(()=>Math.round(cafOfEntry({name:cafDrinkName(cafDrink('tea')),g:237}).mg)),47);
    await fresh();await tap('[data-r="milk"]');await tap('[data-k="b:kefir"]');
    /* kefir 41 kcal/100 g x 243 g a cup = 99.6; a medium mandarin 53 x 88 g = 46.6; together 146.3 */
    eq(await ev(()=>document.querySelector('#bzadd').textContent),'Add to Breakfast · 100 kcal');
    await tap('[data-r="water"]');await tap('[data-k="b:sparkling"]');await tap('[data-g="fruit"]');await tap('[data-k="b:mandarin"]');
    eq(await ev(()=>document.querySelector('#bzadd').textContent),'Add to Breakfast · 146 kcal');await tap('#bzadd');
    eq(await log(),[['Kefir, low-fat',243,1,'склянка'],['Sparkling water',237,1,'склянка'],['Mandarin',88,1,'шт']]);
    await ev(()=>viewSet('food.basicsRun',''));
  });
  await t('another device\'s news redraws the screen: the pick, the group and the strip stay',async()=>{
    await fresh();await tap('[data-g="fruit"]');await tap('[data-k="b:banana"]');
    await ev(()=>{const a=document.activeElement;if(a)a.blur();renderBg()});await W();
    eq(await ev(()=>[document.querySelector('.bzg.on').dataset.g,document.querySelector('.bzt.on').dataset.k,!!document.querySelector('.bztray #bzadd')]),['fruit','b:banana',true]);
  });
  await t('the picked food\'s own page is one tap away, as it was from its row',async()=>{
    await tap('.bzto');
    eq(await ev(()=>[NAV[NAV.length-1].screen,PF.base,BZSEL.length]),['portion','banana',0]);
  });
  await t('searching by word works after a group was opened',async()=>{
    await fresh();await tap('[data-g="dairy"]');
    await pg.fill('#sq','quinoa');await W();
    eq(await ev(()=>document.querySelector('#slocal .flist .nm').textContent),'Quinoa, cooked');await pg.fill('#sq','');
  });
  await t('inside a dish being made the pick joins the dish, not the diary',async()=>{
    await fresh();await tap('[data-k="d:espresso"]');
    await ev(()=>{NAV=[];openRecipe()});await W();await ev(()=>rcAdd());await W();
    eq(await ev(()=>BZSEL.length),0,'the diary\'s pick is not carried into the dish');
    await ev(()=>bzOpen('dairy'));await tap('[data-k="b:egg-boil"]');await ev(()=>bzOpen('fat'));await tap('[data-k="b:butter"]');await tap('#bzadd');
    eq(await ev(()=>RC.items.map(i=>[i.name,i.g])),[['Egg, hard-boiled',50],['Butter',5]]);
    eq(await log(),[]);
  });
  /* ---------- the person's own order (Ivan, 22 Dec: «затиснувши іконку, пересунути її вправо чи вліво») ---------- */
  const cdp=await pg.context().newCDPSession(pg);
  const touch=(type,p)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:p?[p]:[]});
  const at=g=>ev(g=>{const r=document.querySelector('.bzg[data-g="'+g+'"]').getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+30}},g);
  const move=async(c,dx)=>{const n=Math.ceil(Math.abs(dx)/12);for(let i=1;i<=n;i++){await touch('touchMove',{x:c.x+dx*i/n,y:c.y});await W(16)}};
  const order=()=>ev(()=>[...document.querySelectorAll('.bzg')].map(b=>b.dataset.g).join(' '));
  const USUAL='drinks fruit veg meat dairy grain legume fat other';
  await t('the chosen group is seen at once: a 2 px outline inside its edge, at least 3:1 against it, in dark and in light, on that group alone',async()=>{
    await fresh();await tap('[data-g="fruit"]');
    const look=th=>ev(th=>{const was=ST.settings.theme;ST.settings.theme=th;applyTheme();
      const cv=document.createElement('canvas');cv.width=cv.height=1;const x=cv.getContext('2d',{willReadFrequently:true});
      const page=getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();   // the tile's own fill is see-through
      const lum=c=>{x.fillStyle=page;x.fillRect(0,0,1,1);x.fillStyle=c;x.fillRect(0,0,1,1);const d=[...x.getImageData(0,0,1,1).data].slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*d[0]+.7152*d[1]+.0722*d[2]};
      const ringed=[...document.querySelectorAll('.bzg')].filter(b=>getComputedStyle(b).boxShadow!=='none'), cs=ringed[0]&&getComputedStyle(ringed[0]);
      const m=cs&&/^(.+?\)) 0px 0px 0px 2px inset$/.exec(cs.boxShadow), ground=cs?cs.backgroundImage.match(/(?:rgba?|color|oklab)\([^()]*\)/g)||[]:[];
      const r=ground.map(g=>{const a=lum(m?m[1]:'#000'),b=lum(g);return(Math.max(a,b)+.05)/(Math.min(a,b)+.05)});
      ST.settings.theme=was;applyTheme();
      return{on:ringed.map(b=>b.dataset.g),ring:!!m,n:r.length,min:Math.min(...r)}},th);
    for(const th of['dark','light']){const r=await look(th);
      eq([r.on,r.ring,r.n],[['fruit'],true,2],th);if(!(r.min>=3))throw new Error(th+': the outline is '+r.min.toFixed(1)+':1')}
  });
  await t('eggs stand first in Dairy & eggs, all six of them, then the milk',async()=>{
    eq(await ev(()=>basicKeys('dairy').slice(0,7)),['b:egg-boil','b:egg-fry','b:egg-scr','b:egg-white','b:egg-raw','b:egg-yolk','b:milk-32']);
  });
  await t('a swipe along the groups scrolls them and lifts none',async()=>{
    await fresh();await W(500);const c=await at('veg');await touch('touchStart',c);await move(c,-160);await W(600);
    eq([await ev(()=>!!document.querySelector('.ht-lift')),await ev(()=>document.querySelector('#bzg').scrollLeft>40)],[false,true]);
    await touch('touchEnd');await W(400);eq(await order(),USUAL);
  });
  await t('a group held and dragged one place left lands there, is not opened by it, and the order is kept as one answer',async()=>{
    await fresh();await W(500);
    await ev(()=>{window.__hap=[];const h=haptic;window.haptic=function(k){window.__hap.push(k);return h.apply(this,arguments)}});
    const c=await at('veg');await touch('touchStart',c);await W(650);
    eq(await ev(()=>[document.querySelector('.ht-lift').dataset.g,window.__hap[0]]),['veg','heavy'],'lifted, haptic');
    await move(c,-114);await touch('touchEnd');await W(500);
    eq(await order(),'drinks veg fruit meat dairy grain legume fat other');
    eq(await ev(()=>document.querySelector('.bzg.on').dataset.g),'drinks','the long press did not choose the group');
    eq(await ev(()=>ST.settings.basicOrder.join(' ')),'drinks veg fruit meat dairy grain legume fat other');
  });
  await t('held at the right edge the strip scrolls on by itself',async()=>{
    await fresh();await ev(()=>bzUsual());await ev(()=>closeSheet());await W(500);const c=await at('drinks');
    await touch('touchStart',c);await W(650);await move(c,372-c.x);await W(2500);await touch('touchEnd');await W(500);
    eq(await order(),'fruit veg meat dairy grain legume fat other drinks');
  });
  await t('without a drag: the arrows of the order sheet move a group, the focus goes with it, and Usual order puts all back',async()=>{
    await ev(()=>bzUsual());await ev(()=>closeSheet());await tap('.bzhd .iconbtn');
    eq(await ev(()=>/Usual order/.test(document.querySelector('#scrim').textContent)),false,'nothing to put back yet');
    await tap('[data-mv="veg-1"]');
    eq([await order(),await ev(()=>document.activeElement.dataset.mv)],['drinks veg fruit meat dairy grain legume fat other','veg-1']);
    await ev(()=>[...document.querySelectorAll('#scrim .k-btn')].find(b=>b.textContent==='Usual order').click());await W();
    eq([await order(),await ev(()=>ST.settings.basicOrder)],[USUAL,[]]);await ev(()=>closeSheet());
  });
  await t('two devices: the order set later wins whole, the usual one set later included; an unknown group finds its place',async()=>{
    /* syncCombine is what a 409 runs: this phone's state (ST) against the account's copy */
    const r=await ev(()=>{
      const clone=x=>JSON.parse(JSON.stringify(x)), key='pick:settings.basicOrder', rev=CL().rev;
      const fat=['fat','drinks','fruit','veg','meat','dairy','grain','legume','other'], veg=['veg','drinks','fruit','meat','dairy','grain','legume','fat','other'];
      const meet=function(mine,at,theirs,theirAt){const S=clone(ST);S.settings.basicOrder=theirs;S.stamps=Object.assign({},S.stamps,{[key]:theirAt});
        ST.settings.basicOrder=mine;syncStamps()[key]=at;return syncCombine(S).settings.basicOrder};
      CL().rev=1;
      const one=meet(fat,2000,veg,1000)[0], two=meet(veg,1000,fat,2000)[0], back=meet([],3000,fat,2000), gone=meet(fat,2000,[],3000);
      CL().rev=rev;
      ST.settings.basicOrder=['fat','veg','drinks'];const o=basicOrder().join(' ');ST.settings.basicOrder=[];
      return{one,two,back,gone,o}});
    eq(r,{one:'fat',two:'fat',back:[],gone:[],o:'fat other veg meat dairy grain legume drinks fruit'});
  });
  await t('on an iPhone SE the food just picked is not left behind the bar that comes with it',async()=>{
    await pg.setViewportSize({width:375,height:667});await fresh();await W();
    await ev(()=>{const k=BASIC_GROUPS[0].k;bzOpen(k);document.querySelector('#sres').scrollTop=0});await W();
    await ev(()=>document.querySelector('#bzf [data-k="b:coffee"]').click());await W();
    const r=await ev(()=>[document.querySelector('#bzf').getBoundingClientRect().bottom,document.querySelector('.bztray').getBoundingClientRect().top]);
    if(!(r[0]<=r[1]))throw new Error('the foods end at '+Math.round(r[0])+' px, the bar starts at '+Math.round(r[1]));
    await pg.setViewportSize({width:390,height:844});
  });
  await t('no page errors',async()=>{eq(P.errors,[])});
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
