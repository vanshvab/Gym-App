/* OVERHUMAN — a whole block of the diary is held and moved together

   Ivan, 22 Dec: «весь блок… breakfast, чи… просто якийсь рандомний блок в іншу якусь годину. Ти додав там умовно
   5 продуктів, було б прикольно весь блок теж затиснути і мати б змогу перенести.»

   Real touches through the browser's input layer (CDP), so a scroll, a hold and a drag are told apart the way a
   finger's are; then the same move with no dragging, Undo, and a second phone through the real Worker and schema.
   The foods are the real OFF reply 5700419083360 and USDA's egg; the times are worked out by hand.

     node test/food-block-move.test.js                                        */
const {boot,must}=require('./probe.js');
const H=require('./worker-harness.js');
const OFF=require('./fixtures/real/off-products.json');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

function wire(W){return async function(page){
  await page.route('**/api/**',async function(route){
    const q=route.request(), u=new URL(q.url()), init={method:q.method(),headers:q.headers()};
    const body=q.postData(); if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}}
const SIGNIN=u=>`CL().token=${JSON.stringify(u.token)};CL().user={handle:${JSON.stringify(u.handle)},name:${JSON.stringify(u.handle)}};CL().consent={sync:{granted:true,at:Date.now()}};`;
const PAGE={viewport:{width:390,height:844},hasTouch:true,isMobile:true};

(async()=>{
  const W=await H.boot({}), u=W.user('ivan','Ivan');
  let P;
  try{P=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-06T16:10:00',state:SIGNIN(u),wire:wire(W),page:PAGE})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), wait=ms=>pg.waitForTimeout(ms), cdp=await pg.context().newCDPSession(pg);
  /* My day here: meals at 08:00, 13:00 and 19:00. Breakfast is three foods at 08:05, 08:20 and 08:20. */
  const seed=view=>ev(([r,view])=>{dayFor=(o=>function(){return Object.assign({},o.apply(this,arguments),{meals:[480,780,1140]})})(window.__df||(window.__df=dayFor));
    ST.food.log=[];ST.food.meals=[];ST.food.view=view;FSEL={};FOPEN={};const b=offFood(r).per, egg={kcal:155,p:12.6,c:1.1,f:10.6};
    addFood({date:today(),t:485,name:'Philadelphia Light',g:30,per:b});
    addFood({date:today(),t:500,name:'Egg, boiled',g:100,qty:2,unit:'шт',per:egg});
    addFood({date:today(),t:500,name:'Egg white',g:60,per:egg});
    addFood({date:today(),t:790,name:'Lunch egg',g:50,per:egg});
    document.querySelectorAll('.toast,.isl').forEach(x=>x.remove());
    save();NAV=[];setTab('food');render()},[OFF['5700419083360'],view]).then(()=>wait(350));
  const log=()=>ev(()=>ST.food.log.map(e=>[e.name,e.t,e.g]));
  const at=sel=>ev(s=>{const r=document.querySelector(s).getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2,top:r.top,bottom:r.bottom}},sel);
  const mid=(sel,block)=>ev(([s,b])=>document.querySelector(s).scrollIntoView({block:b||'center'}),[sel,block]).then(()=>wait(150));
  /* A block's first line 230 px down: clear of the pinned days, with what is under the block still on screen. */
  const high=sel=>ev(s=>{scrollBy(0,document.querySelector(s).getBoundingClientRect().top-230)},sel).then(()=>wait(150));
  const touch=(type,p)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:p?[p]:[]});
  const hold=async p=>{await touch('touchStart',{x:p.x,y:p.y});await wait(560)};
  const go=async(a,b,n)=>{for(let i=1;i<=(n||8);i++){await touch('touchMove',{x:a.x+(b.x-a.x)*i/(n||8),y:a.y+(b.y-a.y)*i/(n||8)});await wait(30)}};
  const up=async()=>{await touch('touchEnd');await wait(450)};
  const HEAD='.tl .tlr.has[data-h="8"] .tlmeal b', START=[['Philadelphia Light',485,30],['Egg, boiled',500,100],['Egg white',500,60],['Lunch egg',790,50]];

  await seed('hours');
  must(await pg.$(HEAD),'the breakfast block is not drawn');

  await t('holding a block\'s name lifts the whole block, a tag says where it would land, and letting go on 10:00 moves all three foods with their minutes and grams',async()=>{
    await high(HEAD);
    const a=await at(HEAD);await hold(a);
    eq(await ev(()=>[document.querySelectorAll('.blktag').length,document.querySelector('.tl .tlr[data-h="8"]').classList.contains('blkoff')]),[1,true],'lifted');
    const g=await at('.tl .tlr.gap[data-a="9"]');await go(a,g);await wait(600);
    /* the folded run 09:00 - 13:00 opened under the finger */
    must(await pg.$('.tl .tlr[data-h="10"]'),'the folded run did not open under the finger');
    const h=await at('.tl .tlr[data-h="10"]');await go(g,h);
    eq(await ev(()=>[document.querySelector('.tl .tlr.drop').dataset.h,document.querySelector('.blktag small').textContent]),['10','10:05'],'target');
    await up();
    eq(await log(),[['Philadelphia Light',605,30],['Egg, boiled',620,100],['Egg white',620,60],['Lunch egg',790,50]]);
    eq(await ev(()=>[document.querySelectorAll('.blktag,.blkoff,.drop').length,fSelIds().length,NAV.length]),[0,0,0],'nothing left over, no food picked or opened');
    eq(await ev(()=>[...document.querySelectorAll('.tl .tlr.has[data-h="10"] .nm')].map(x=>x.textContent)),['Philadelphia Light','Egg, boiled','Egg white'],'order');
    eq(await ev(()=>document.querySelectorAll('.tl .tlr[data-h="9"],.tl .tlr[data-h="11"]').length),0,'the run folded again');
    const y=await at('.tl .tlr.has[data-h="10"]');
    if(y.bottom<100||y.top>760)throw new Error('the block landed off the screen: '+JSON.stringify(y));
  });
  await t('Undo in the island puts every food back exactly',async()=>{
    must(await ev(()=>[...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Undo'&&b.offsetHeight)),'no Undo on screen');
    await ev(()=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Undo'&&b.offsetHeight).click());await wait(300);
    eq(await log(),START);
    eq(await ev(()=>ST.food.log.length),4);
  });
  /* Every place that says a sum, read off the screen: each block's own foods, the rail beside it, the meal's line, the
     cards of By meal and the day. By hand: oatmeal 80 g of 370 = 296, banana 120 g of 89 = 106.8, so breakfast 403;
     chicken 200 g of 165 = 330, rice 250 g of 130 = 325, so lunch 655; the day 1,058 (1,057.8). */
  const sums=()=>ev(()=>{const n=s=>+String(s).replace(/kcal.*/,'').replace(/[^\d]/g,'');
    const day=()=>n(document.querySelector('.dvhead .num b').textContent);
    const hrs=[...document.querySelectorAll('.tl .tlr.has')].map(r=>({h:+r.dataset.h,name:(r.querySelector('.tlmeal b')||{}).textContent,line:n((r.querySelector('.tlmeal .num')||{}).textContent),
      rail:n(r.querySelector('.tlt b').textContent),foods:[...r.querySelectorAll('.nm')].map(x=>x.textContent),sum:Math.round([...r.querySelectorAll('.tlitem')].reduce((s,x)=>{const e=ST.food.log.find(f=>safeId(f.id)===x.dataset.id);return s+e.per.kcal*e.g/100},0))}));
    const d1=day();ST.food.view='meals';render();
    const cards=[...document.querySelectorAll('.fmeal')].map(c=>c.querySelector('.fmtitle b').textContent+' '+n(c.querySelector('.fmtot').textContent)+' '+c.querySelectorAll('.nm').length);
    const d2=day();ST.food.view='hours';render();return{hrs,cards,days:[d1,d2]}});
  const four=()=>ev(()=>{dayFor=function(){return Object.assign({},window.__df.apply(this,arguments),{meals:[500,870,1260]})};
    ST.food.log=[];ST.food.meals=[];ST.food.view='hours';FSEL={};FOPEN={};const a=(t,name,g,k,p)=>addFood({date:today(),t,name,g,per:{kcal:k,p,c:10,f:3}});
    a(505,'Oatmeal',80,370,13);a(510,'Banana',120,89,1);a(875,'Chicken breast',200,165,31);a(880,'Rice, cooked',250,130,3);
    save();NAV=[];setTab('food');render()}).then(()=>wait(300));
  const B=(h,foods)=>({h,name:'Breakfast',line:403,rail:403,foods:foods||['Oatmeal','Banana'],sum:403}), L={h:14,name:'Lunch',line:655,rail:655,foods:['Chicken breast','Rice, cooked'],sum:655};
  const CARDS=['Breakfast 403 2','Lunch 655 2'], undo=()=>ev(()=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Undo'&&b.offsetHeight).click()).then(()=>wait(300));
  await t('breakfast moved to 11:25: its header said 296 beside 403 on the rail, and the banana was counted in lunch',async()=>{
    await four();eq(await sums(),{hrs:[B(8),L],cards:CARDS,days:[1058,1058]},'before');
    /* half way between breakfast 08:20 and lunch 14:30 is 11:25: the oatmeal stood there, the banana at 11:30 */
    await ev(()=>{const b=blockOf(8,'b');blockGo(b,blockAim(b,{h:11}))});
    eq(await sums(),{hrs:[B(11),L],cards:CARDS,days:[1058,1058]},'after');
    eq(await ev(()=>ST.food.log.map(e=>e.t)),[685,690,875,880]);
  });
  await t('moved to 14:00 beside lunch, by its time, it stays breakfast: two blocks at one hour, lunch still 655; Undo restores all',async()=>{
    await undo();await ev(()=>{blockMoveSheet(8,'b');blockMoveTo({h:14})});await wait(300);
    eq(await sums(),{hrs:[B(14),L],cards:CARDS,days:[1058,1058]},'after');
    eq(await ev(()=>[...document.querySelectorAll('.tl .tlr[data-h="14"] .tlmove')].map(b=>b.getAttribute('aria-label'))),['Move Breakfast, 14:25','Move Lunch, 14:35']);
    eq(await ev(()=>{fSelHour(14,'b');closeSheet();const n=fSelEntries().map(e=>e.name);fSelClear();return n}),['Oatmeal','Banana'],'Copy takes this block only');
    await pg.reload({waitUntil:'load'});await wait(900);
    await ev(()=>{window.__df=dayFor;dayFor=function(){return Object.assign({},window.__df.apply(this,arguments),{meals:[500,870,1260]})};NAV=[];setTab('food');render()});
    eq(await sums(),{hrs:[B(14),L],cards:CARDS,days:[1058,1058]},'after a real reload');
    await four();await ev(()=>{const b=blockOf(8,'b');blockGo(b,blockAim(b,{h:14}))});await undo();
    eq(await sums(),{hrs:[B(8),L],cards:CARDS,days:[1058,1058]},'Undo');
  });
  await t('a food with no time put in breakfast is listed and counted with it, moves with it, and Undo takes the time away again',async()=>{
    await four();await ev(()=>{const e=addFood({date:today(),t:0,name:'Imported apple',g:100,per:{kcal:52,p:0,c:14,f:0}});e.t=null;e.mid='b';save();render()});
    const w={name:'Breakfast',line:455,rail:455,sum:455}, day=[1110,1110];
    let s=await sums();eq([s.hrs.length,s.hrs[0].line,s.hrs[0].rail,s.hrs[0].sum,s.hrs[0].foods.length,s.days],[2,455,455,455,3,day]);
    await ev(()=>{const b=blockOf(8,'b');blockGo(b,blockAim(b,{h:11}))});
    s=await sums();eq([s.hrs[0].h,s.hrs[0].line,s.hrs[0].rail,s.hrs[0].sum,s.hrs[1],s.days],[11,w.line,w.rail,w.sum,L,day]);
    await undo();eq(await ev(()=>ST.food.log.map(e=>e.t)),[505,510,875,880,null]);
  });
  await t('food planned for tomorrow moves the same way',async()=>{
    await four();await ev(()=>{const d=addDays(today(),1);ST.food.log.forEach(e=>{e.date=d});save();pickDay(d)});await wait(300);
    await ev(()=>{const b=blockOf(8,'b');blockGo(b,blockAim(b,{h:11}))});
    eq(await sums(),{hrs:[B(11),L],cards:CARDS,days:[1058,1058]});
    await ev(()=>pickDay(today()));
  });
  await t('breakfast dropped half way to lunch stays one breakfast (its second food went to lunch)',async()=>{
    await seed('hours');
    /* meals at 08:00 and 13:00 part at 10:30; 08:20 and 08:50 two hours later are 10:20 and 10:50 */
    await ev(()=>{ST.food.log[0].t=500;ST.food.log[1].t=ST.food.log[2].t=530;const b=blockOf(8,null);blockGo(b,blockAim(b,{h:10}))});
    eq(await ev(()=>ST.food.log.slice(0,3).map(e=>e.t)),[620,650,650]);
    eq(await ev(()=>dayMeals(today()).map(g=>g.id+g.items.length)),['b3','l1','d0']);
  });
  await t('dropped on another block it joins it: the tag says so first, and the foods belong to that meal',async()=>{
    await seed('hours');await high(HEAD);
    const a=await at(HEAD), b=await at('.tl .tlr.has[data-h="13"] .tlmeal b');await hold(a);await go(a,b);
    eq(await ev(()=>document.querySelector('.blktag small').textContent),'Joins Lunch · 13:05');
    await up();
    eq(await ev(()=>ST.food.log.map(e=>[e.t,e.mid||null])),[[785,'l'],[800,'l'],[800,'l'],[790,null]]);
    eq(await ev(()=>dayMeals(today()).map(g=>g.id+g.items.length)),['b0','l4','d0']);
  });
  await t('dropped on an empty meal it takes that meal\'s time and keeps the gaps',async()=>{
    await seed('hours');await high('.tl .tlr.has[data-h="13"] .tlmeal');
    const a2=await at('.tl .tlr.has[data-h="13"] .tlt'), b=await at('.tl .dvslot[data-mid="d"]');
    await hold(a2);await go(a2,b);await up();
    eq(await ev(()=>{const e=ST.food.log.find(x=>x.name==='Lunch egg');return[e.t,e.mid]}),[1140,'d']);
  });
  await t('a swipe that starts on the block scrolls the page and lifts nothing',async()=>{
    await seed('hours');await mid(HEAD);
    const a=await at(HEAD), y0=await ev(()=>scrollY);
    await touch('touchStart',{x:a.x,y:a.y});await go(a,{x:a.x,y:a.y-200},10);await touch('touchEnd');await wait(600);
    if(!(await ev(()=>scrollY)>y0+80))throw new Error('the page did not scroll');
    eq(await ev(()=>document.querySelectorAll('.blktag').length),0);eq(await log(),START);
  });
  await t('a hold let go in place moves nothing and opens nothing, on the block and on its Move button',async()=>{
    for(const s of [HEAD,'.tl .tlr[data-h="8"] .tlmove']){
      await mid(s);await hold(await at(s));await up();
      eq(await ev(()=>[!!SHEET,NAV.length,fSelIds().length,document.querySelectorAll('.blktag,.blkoff').length]),[false,0,0,0],s);
    }
    eq(await log(),START);
  });
  await t('near the bottom edge the page scrolls by itself while the block is held',async()=>{
    await mid(HEAD);const a=await at(HEAD), y0=await ev(()=>scrollY);
    await hold(a);await go(a,{x:a.x,y:825});await wait(500);
    const d=await ev(()=>scrollY)-y0;await go({x:a.x,y:825},{x:a.x,y:5},3);await up();
    if(d<100)throw new Error('scrolled '+d);
  });
  await t('one food held still moves alone, and an empty meal takes it',async()=>{
    await seed('hours');await high('.tl .tlr.has[data-h="13"] .tlmeal');
    const id=await ev(()=>ST.food.log[3].id), a=await at('.tl .tlitem[data-id="'+id+'"] .nm');
    const b=await at('.tl .dvslot[data-mid="d"]');await hold(a);await go(a,b);await up();
    eq(await ev(()=>ST.food.log.map(e=>e.t)),[485,500,500,1140]);
  });
  await t('Move on the block, with no dragging: a time, and a meal',async()=>{
    await seed('hours');await mid(HEAD);await pg.tap('.tl .tlr[data-h="8"] .tlmove');await wait(400);
    eq(await ev(()=>document.querySelector('.tl .tlr[data-h="8"] .tlmove').getAttribute('aria-label')),'Move Breakfast, 08:05');
    eq(await ev(()=>document.querySelectorAll('#scrim .k-chips.num .k-chip').length),23,'every other hour');
    await ev(()=>[...document.querySelectorAll('#scrim .k-chip')].find(b=>b.textContent.trim()==='11:05').click());await wait(400);
    eq((await log()).map(x=>x[1]),[665,680,680,790]);
    await ev(()=>blockMoveSheet(11,null));await wait(300);
    await ev(()=>[...document.querySelectorAll('#scrim .k-chip')].find(b=>/^Dinner/.test(b.textContent)).click());await wait(400);
    eq((await log()).map(x=>x[1]),[1140,1155,1155,790]);
  });
  await t('By meal: the card held by its name drops into another meal, after what is there, in its order; Undo restores',async()=>{
    await seed('meals');await mid('#meals','start');await ev(()=>scrollBy(0,-200));await wait(150);
    const a=await at('.fmeal[data-mid="b"] .fmtot'), b=await at('.fmeal[data-mid="l"] .fmtot');
    await hold(a);await go(a,b);await up();
    eq(await ev(()=>[...document.querySelectorAll('.fmeal[data-mid="l"] .nm')].map(x=>x.textContent)),['Lunch egg','Philadelphia Light','Egg, boiled','Egg white']);
    eq((await log()).map(x=>x[1]),[790,805,805,790]);
    await ev(()=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Undo'&&b.offsetHeight).click());await wait(300);
    eq(await log(),START);
    eq(await ev(()=>ST.food.log.map(e=>[e.mid||null,e.o||null])),[[null,null],[null,null],[null,null],[null,null]]);
  });
  await t('a block moved to 23 does not spill past midnight; the gaps inside it are kept',async()=>{
    await seed('hours');
    eq(await ev(()=>{moveFoods(ST.food.log.slice(0,3).map(e=>e.id),{t:1430,mid:null});return ST.food.log.slice(0,3).map(e=>e.t)}),[1424,1439,1439]);
  });
  await t('"+ Add" on a block adds into the same meal, at the time of its last food',async()=>{
    await seed('hours');await ev(()=>{addToHour(8);quickFood(0)});await wait(300);
    eq(await ev(()=>{const e=ST.food.log[4];return[e.t,e.mid]}),[500,'b']);
  });

  await t('a second phone gets the move and holds each food once, also when it changed another food meanwhile',async()=>{
    await ev(()=>{ST.gone=ST.gone||{}});await seed('hours');await ev(()=>syncNow(false));
    const B=await boot({lang:'en',seed:'none',clockRun:'2026-12-06T16:11:00',state:SIGNIN(u),wire:wire(W),page:PAGE});
    const bev=f=>B.page.evaluate(f);
    try{
      await bev(()=>syncNow(false));
      const names=()=>ST.food.log.filter(e=>e.date===today()).map(e=>e.name+' '+e.t).sort();
      eq(await bev(names),['Egg white 500','Egg, boiled 500','Lunch egg 790','Philadelphia Light 485'],'B starts with A\'s day');
      /* A moves the block; B, not having heard, changes lunch. Then both sync, in turns. */
      await ev(()=>{const b=blockOf(8,null);blockGo(b,blockAim(b,{h:11}))});
      await bev(()=>{const e=ST.food.log.find(x=>x.name==='Lunch egg');editFood(e.id,{g:75,date:e.date,t:e.t})});
      for(let i=0;i<3;i++){await ev(()=>syncNow(true));await bev(()=>syncNow(true))}
      eq(await bev(()=>dayMeals(today()).filter(g=>g.items.length).map(g=>g.id+g.items.length)),['b3','l1'],'the same meals');
      const want=['Egg white 680','Egg, boiled 680','Lunch egg 790','Philadelphia Light 665'];
      eq(await ev(names),want,'A');eq(await bev(names),want,'B');
      eq(await ev(()=>ST.food.log.find(x=>x.name==='Lunch egg').g),75,'B\'s change reached A');
      /* Undo travels too. */
      await ev(()=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Undo'&&b.offsetHeight).click());
      await ev(()=>syncNow(false));await bev(()=>syncNow(true));
      eq(await bev(names),['Egg white 500','Egg, boiled 500','Lunch egg 790','Philadelphia Light 485'],'B after Undo');
    }finally{await B.close()}
  });
  eq(P.errors,[],'page errors');
  console.log('\n'+pass+' passed, '+fail+' failed');
  await P.close();process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.stack);process.exit(1)});
