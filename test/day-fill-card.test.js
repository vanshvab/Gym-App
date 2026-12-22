/* OVERHUMAN — "Fill the rest of the day", end to end (ui/day-fill.js)

   Ivan, 21 Dec 2026, of picture v3: «Погоджую, подобається». Through the
   running app with taps and a real reload, iPhone 13, Monday 21 Dec 16:10,
   three weeks of catalogue foods in the diary (test/day-fill-seed.js). Since
   22 Dec it stands inside Add food, folded (his pick: «Давай бі»):
     · one line between Favourites and My dishes, not on the Food tab; a tap
       unfolds it, and it is still unfolded after a reload; nothing in the
       morning, from five hours before the last meal;
     · the grams are a button: the wheel opens in place, turning it says what
       else moves before Done, Done keeps the amount and marks the row that
       moved ("was … g"), and the amount is still there after a reload;
     · the row opens one sheet with no field: Remove for today takes the food
       out, says until when, and the island's Undo brings it back;
     · Finish the pack sets the row to what is left in the pack;
     · Add all writes ordinary entries and the card goes; Undo takes them
       out again with their tombstones;
     · drawing the card writes nothing, even with an expired "put aside".

     node test/day-fill-card.test.js                                         */
const {boot}=require('./probe.js');
const {DFILL_SEED,DFILL_PACK,GOALS}=require('./day-fill-seed.js');

let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  let P;
  try{P=await boot({lang:'uk',seed:'lifter',clock:'2026-12-21T16:10:00',
    state:"ST.food.log=[];"+DFILL_SEED+";setManualTargets("+JSON.stringify(GOALS)+");save();",
    page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), settle=(ms)=>pg.waitForTimeout(ms||300);
  const tap=async sel=>{const h=await pg.$(sel);if(!h)throw new Error('nothing to tap: '+sel);await h.tap();await settle()};
  const open=async()=>{await ev(()=>{if(SHEET)closeSheet();NAV=[];FDAY=null;setTab('food');render()});await settle();await tap('button[onclick="addAt(null)"]')};
  const YOG=await ev(()=>baseById('gy-0').name);
  /* the row of a food, found by its name */
  const rowOf=name=>ev(n=>{const r=[...document.querySelectorAll('#dfcard .dfr')].find(x=>x.querySelector('.dfnm').textContent===n);
    return r?{g:r.querySelector('.dfg').textContent,sub:r.querySelector('.dfsb').textContent,chg:r.classList.contains('dfchg')}:null},name);
  const tapRow=async(name,part)=>{const ok2=await ev(([n,p])=>{const r=[...document.querySelectorAll('#dfcard .dfr')].find(x=>x.querySelector('.dfnm').textContent===n);
    if(!r)return false;r.querySelector(p).setAttribute('data-tap','1');return true},[name,part]);if(!ok2)throw new Error('no row '+name);
    await tap('[data-tap="1"]');await ev(()=>{const x=document.querySelector('[data-tap]');if(x)x.removeAttribute('data-tap')})};
  await open();

  await t('the card is in Add food above My dishes, folded to one line; a tap opens it, with the yogurt at 250 g',async()=>{
    ok(await pg.$('#dfcard'),'no card');
    const L=await ev(()=>{const p=dfillPlan(today());return[Math.round(p.L.kcal),Math.round(p.L.p)]});
    const f=await ev(()=>{const c=document.getElementById('dfcard'),b=c.querySelector('.dfxhead');return{open:b.getAttribute('aria-expanded'),rows:c.querySelectorAll('.dfr').length,h:c.getBoundingClientRect().height,txt:b.textContent.replace(/\s/g,' ')}});
    eq([f.open,f.rows],['false',0],'folded');ok(f.h<60,'the folded line is '+f.h+' px');
    ok(f.txt.replace(/ /g,'').includes(L[0]+'ккал·Б'+L[1]),'what is left on the line: '+f.txt);
    await tap('#dfcard .dfxhead');eq(await ev(()=>document.querySelector('#dfcard .dfxhead').getAttribute('aria-expanded')),'true');
    const r=await rowOf(YOG);ok(r,'no yogurt row');ok(/^250\s/.test(r.g),r.g);
    const order=await ev(()=>{const c=document.getElementById('dfcard'),w=document.querySelector('.fways'),s=[...document.querySelectorAll('#sres .sublabel,#sres .sectitle,#sres h3')].find(x=>x.textContent===t('food.myDishes'));
      const after=(a,b)=>!!(a.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING);return[after(w,c),!!s&&after(c,s)]});
    eq(order,[true,true],'under the ways in, above My dishes');
  });

  let liveTo=null;
  await t('the grams open the wheel in place; turning it to 130 g says in one line what else moves, before Done',async()=>{
    await tapRow(YOG,'.dfg');
    ok(await pg.$('#dfcard .dfw #dfw_a'),'no wheel');
    await ev(()=>{const el=document.getElementById('dfw_a');el.scrollTop=DFILL_GR.indexOf(130)*WH_ROW;el.dispatchEvent(new Event('scroll'))});
    await settle(600);
    const live=await ev(()=>document.getElementById('dflive').textContent);
    /* 250 → 130 g of Greek yogurt 0 % (59 kcal per 100 g, USDA 170894): 120 g × 0.59 = 70.8, said −71.
       The protein falls under 90 % of what is left, so the beef moves up "for protein"; the yogurt is the row above and is not named again (Ivan, 21 Dec:
       three small lines under the wheel became one: «Пофікси це. Відразу.»). */
    const m=/^−71 ккал → Фарш яловичий (\d+) г для білка$/.exec(live);
    ok(m,'the live line: '+live);liveTo=+m[1];
    const lines=await ev(()=>{const el=document.getElementById('dflive');return el.querySelectorAll('br').length+'|'+el.getBoundingClientRect().height+'|'+parseFloat(getComputedStyle(el).lineHeight)});
    const [br,h,lh]=lines.split('|').map(Number);
    eq(br,0,'line breaks');ok(h<=lh*1.2,'the live line takes '+h+' px, one line is '+lh);
    /* only the names may give way with "…": the kcal and the grams are in parts that never shrink (the built
       picture first cut "220 г" to "2…") */
    const cut=await ev(()=>[...document.querySelectorAll('#dflive .dfln')].map(x=>x.textContent).join('|'));
    ok(!/\d/.test(cut),'a number is in a part that can be cut: '+cut);
    const before=await ev(()=>JSON.stringify(ST.settings.view||{}));
    ok(!/fill\.g\./.test(before),'a turned wheel was kept before Done');
  });

  await t('Done keeps 130 g as the person\'s amount, and the row that moved says what it was',async()=>{
    await tap('#dfcard .dfw .k-btn');
    const r=await rowOf(YOG);ok(/^130\s/.test(r.g),r.g);ok(/твоя кількість/.test(r.sub),r.sub);
    const moved=await ev(()=>[...document.querySelectorAll('#dfcard .dfr.dfchg .dfsb')].map(x=>x.textContent));
    eq(moved.length,1,'rows marked as moved');ok(/було \d+ г/.test(moved[0]),moved[0]);
    const beef=await rowOf(await ev(()=>baseById('beef90-c').name));
    ok(beef&&new RegExp('^'+liveTo+'\\s').test(beef.g),'the beef is '+(beef&&beef.g)+', the live line said '+liveTo);
    ok(await pg.$('#dfcard .dfok'),'the set no longer says within target');
  });

  await t('the amount is still 130 g after the app is closed and reopened',async()=>{
    await pg.reload({waitUntil:'load'});await settle(700);await open();
    const r=await rowOf(YOG);ok(r&&/^130\s/.test(r.g),r&&r.g);
  });

  await t('carbs and fat over what is left by up to 10 % read "≈", not "of", under "within target"',async()=>{
    /* By hand: 26 g of fat for 24 g left is 8 % over — "≈"; 27 g is 12.5 % over — "of"; 24 g of 24 is "of". */
    eq(await ev(()=>[dfillNear(26,24),dfillNear(27,24),dfillNear(24,24),dfillNear(20,24)]),[true,false,false,false],'the rule');
    const x=await ev(()=>{const p=dfillPlan(today());return{c:Math.round(p.tot.c),lc:Math.round(p.L.c),f:Math.round(p.tot.f),lf:Math.round(p.L.f),
      txt:document.querySelector('#dfcard .dftot2 span').textContent}});
    const sym=(v,l)=>v>l&&v<=l*1.1?'≈':'з';
    const want='В '+x.c+' '+sym(x.c,x.lc)+' '+x.lc+' · Ж '+x.f+' '+sym(x.f,x.lf)+' '+x.lf;
    eq(x.txt.replace(/\s/g,' '),want.replace(/\s/g,' '),'the carbs and fat line');
  });

  await t('the (i) says "within target" is calories ±10 % and protein at least 90 %, with today\'s numbers',async()=>{
    const L=await ev(()=>{const p=dfillPlan(today());return{kcal:p.L.kcal,p:p.L.p,f:p.L.f,tf:p.tot.f}});
    await tap('#dfcard .dfib');
    try{
    const txt=await ev(()=>document.getElementById('scrim').textContent.replace(/\s/g,' '));
    const n=x=>String(Math.round(x)).replace(/\B(?=(\d{3})+(?!\d))/g,' ');
    for(const want of ['лишилось '+n(L.kcal)+' ккал і '+n(L.p)+' г білка','від '+n(L.kcal*0.9)+' до '+n(L.kcal*1.1)+' ккал','щонайменше '+n(L.p*0.9)+' г білка',
      'тут жирів '+n(L.tf)+' г, а лишалось '+n(L.f)+' г'])
      ok(txt.includes(want),'the (i) does not say «'+want+'»: '+txt);
    eq(await ev(()=>document.querySelectorAll('#scrim input,#scrim textarea').length),0,'a field in the (i)');
    }finally{await ev(()=>{if(SHEET)closeSheet()});await settle()}
  });

  await t('the row opens one sheet, with no field: Replace with and Remove for today, which says until Thursday',async()=>{
    await tapRow(YOG,'.dfmain');
    ok(await pg.$('#scrim .dfrm'),'no sheet');
    eq(await ev(()=>document.querySelectorAll('#scrim input,#scrim textarea,#scrim [contenteditable]').length),0,'a field in the popup');
    ok(/до четверга/.test(await ev(()=>document.querySelector('#scrim .dfcap').textContent)),'the day it comes back');
  });

  await t('Remove for today takes the yogurt out; the island\'s Undo brings it back',async()=>{
    await tap('#scrim .dfrm .k-btn');
    ok(!(await rowOf(YOG)),'the yogurt is still in the set');
    eq(await ev(()=>ST.food.fillSkip.map(x=>x.until)),['2026-12-23']);
    await tap('#island .iact');
    ok(await rowOf(YOG),'Undo did not bring it back');eq(await ev(()=>ST.food.fillSkip),[]);
  });

  await t('drawing the card writes nothing, with a put-aside that has run out and the day\'s amounts stored',async()=>{
    const r=await ev(()=>{ST.food.fillSkip=[{k:'n:old',until:'2026-12-01'}];save();const a=JSON.stringify(syncSnapshot());
      render();render();dfillPlan(today());const b=JSON.stringify(syncSnapshot());ST.food.fillSkip=[];save();return a===b});
    ok(r,'the stored state moved while the card was drawn');
  });

  await t('Finish the pack sets the row to what is left in it, and the row says it',async()=>{
    await ev(new Function("var add=ST.food.log.filter(function(e){return /^dfl-/.test(e.id)});Object.keys(ST.settings.view||{}).filter(function(k){return /^fill\\.(?!open)/.test(k)}).forEach(function(k){viewSet(k,'')});"+DFILL_PACK+";save();render()"));
    await settle();
    ok(await pg.$('#dfcard .dfpack'),'no pack line');
    const want=await ev(()=>{const p=dfillPlan(today());return dfillPack(p,p.rows.find(r=>/^c:/.test(r.k)).k).left});
    await tap('#dfcard .dfpack .k-btn');
    const r=await rowOf(YOG);ok(new RegExp('^'+want+'\\s').test(r.g),r.g+' for '+want);ok(/доїдаєш упаковку/.test(r.sub),r.sub);
    ok(!(await pg.$('#dfcard .dfpack')),'still offered after it was taken');
  });

  await t('Add all writes ordinary entries at the meals\' times and the card goes; Undo takes them out with tombstones',async()=>{
    const want=await ev(()=>dfillEntries(dfillPlan(today())).map(e=>[e.name,e.g,e.t,e.mid]));
    const n0=await ev(()=>ST.food.log.length);
    await tap('#dfcard .dfbtns .k-btn');
    const got=await ev(n=>ST.food.log.slice(n).map(e=>[e.name,e.g,e.t,e.mid]),n0);
    eq(got,want,'the entries');
    ok(!(await pg.$('#dfcard')),'the card is still there with the meals logged');
    const ids=await ev(n=>ST.food.log.slice(n).map(e=>e.id),n0);
    await tap('#island .iact');
    eq(await ev(()=>ST.food.log.length),n0,'Undo left entries');
    eq(await ev(ids=>ids.filter(id=>isGone('food',id)).length,ids),ids.length,'tombstones');
  });

  /* v4 (Ivan, 21 Dec: «і favorites, і продукти, які я використовую… дуже часто»; «ця штука повинна бути
     опційною… їй треба показати, де її потім знову включити»). */
  await t('a favourite in the set carries a star and says so to VoiceOver',async()=>{
    await ev(()=>{Object.keys(ST.settings.view||{}).filter(k=>/^fill\.(?!open)/.test(k)).forEach(k=>viewSet(k,''));
      const y=ST.food.log.find(e=>/йогурт/i.test(e.name));ST.food.fav=[{name:y.name,per:y.per,g:250}];save();DFILL_MEMO=null;render()});
    await settle();
    const r=await ev(n=>{const row=[...document.querySelectorAll('#dfcard .dfr')].find(x=>x.querySelector('.dfnm').textContent===n);
      const others=[...document.querySelectorAll('#dfcard .dfr')].filter(x=>x!==row).some(x=>x.querySelector('.dffav'));
      return row&&{star:!!row.querySelector('.dfnm .dffav svg'),label:row.querySelector('.dfmain').getAttribute('aria-label'),others}},YOG);
    ok(r&&r.star,'no star on the favourite');ok(/улюблене/.test(r.label),r.label);eq(r.others,false,'a star on a food that is not a favourite');
  });

  await t('the (i) says where the foods come from, with today\'s counts',async()=>{
    /* counted here from the diary itself: one food per barcode, else per name (earlier steps gave part of the
       yogurt a barcode, so it is two foods here). The seed logs daily, so Auto takes the last 7 days (15–21 Dec):
       a food is regular on 30 % of the logged days in them and on 2 at least; a favourite always counts */
    const raw=await ev(()=>({log:ST.food.log.filter(e=>e.date<=today()&&+e.g>0).map(e=>[e.code||'',e.name,e.date]),fav:(ST.food.fav||[]).map(x=>[x.code||'',x.name])}));
    const key=(c,n)=>c?'c:'+c:'n:'+n.trim().toLowerCase(), days={}, fav=new Set(raw.fav.map(x=>key(x[0],x[1]))), logged=new Set();
    raw.log.filter(x=>x[2]>='2026-12-15').forEach(([c,n,d])=>{logged.add(d);(days[key(c,n)]=days[key(c,n)]||new Set()).add(d)});
    const need=Math.max(2,0.3*logged.size), reg=Object.keys(days).filter(k=>days[k].size>=need);
    const pool=[...new Set(reg.concat([...fav]))];
    const want={fav:pool.filter(k=>fav.has(k)).length,often:pool.filter(k=>!fav.has(k)).length,logged:logged.size,reg:reg.length};
    ok(want.fav===1&&want.logged===7,'the seed: '+JSON.stringify(want));
    await tap('#dfcard .dfib');
    try{
      const txt=await ev(()=>document.getElementById('scrim').textContent.replace(/\s/g,' '));
      ok(txt.includes('з твоїх улюблених ('+want.fav+') і з тих, що трапляються щонайменше в 30% днів із записами за відрізок нижче й не менше ніж 2 дні ('+want.often+')'),txt.slice(0,400));
      ok(txt.includes('Авто: останні 7 днів, бо записи є за '+want.logged+' з них, а регулярних продуктів у них — '+want.reg+'.'),txt);
      eq(await ev(()=>[...document.querySelectorAll('#scrim .k-chip')].map(b=>b.textContent+(b.getAttribute('aria-pressed')==='true'?'*':''))),
        ['Авто*','7 днів','14 днів','28 днів','Увесь час'],'the chips');
    }finally{await ev(()=>{if(SHEET)closeSheet()});await settle()}
  });

  await t('14 days chosen in the (i) is kept as a value, says it is the person\'s choice, and is still chosen after a reload',async()=>{
    await tap('#dfcard .dfib');
    await ev(()=>{[...document.querySelectorAll('#scrim .k-chip')].find(b=>b.textContent==='14 днів').click()});await settle();
    eq(await ev(()=>ST.settings.fillWin),'14','the stored choice');
    ok(/Твій вибір: останні 14 днів/.test(await ev(()=>document.getElementById('scrim').textContent)),'the reason');
    await ev(()=>{if(SHEET)closeSheet()});
    await pg.reload({waitUntil:'load'});await settle(700);await open();
    await tap('#dfcard .dfib');
    try{
      eq(await ev(()=>document.querySelector('#scrim .k-chip[aria-pressed="true"]').textContent),'14 днів','the chip after a reload');
      eq(await ev(()=>dfillWindow(today()).win),14,'the span after a reload');
    }finally{await ev(()=>{dfillWinSet('auto');if(SHEET)closeSheet()});await settle()}
  });

  await t('Hide this card: the card goes, off is kept as a value, and one line says where it comes back; Show opens Food\'s edit mode with its eye',async()=>{
    await tap('#dfcard .dfib');
    await tap('#scrim .k-btn');
    ok(!(await pg.$('#dfcard')),'the card is still there');
    eq(await ev(()=>ST.settings.cards.fill),false,'the stored answer');
    const isl=await ev(()=>document.getElementById('island').textContent);
    ok(/Увімкнути знову: Їжа › Редагувати екран/.test(isl),'the line: '+isl);
    await tap('#island .iact');
    eq(await ev(()=>viewOf('cards.edit','')),'food','edit mode');
    ok(await pg.$('#dfcard'),'the card is not shown, dimmed, in edit mode');
    ok(await pg.$('.ced-b[data-card="fill"][aria-pressed="true"]'),'no eye for it');
    await tap('.ced-b[data-card="fill"]');
    eq(await ev(()=>ST.settings.cards.fill),true,'the eye did not turn it back on');
    await ev(()=>cedDone());await settle();
    ok(!(await pg.$('#dfcard')),'the card is on the Food tab');
    await tap('button[onclick="addAt(null)"]');
    ok(await pg.$('#dfcard .dfr'),'the card did not come back in Add food, unfolded as it was left');
  });

  /* Ivan, 22 Dec: «я проснувся о 8 ранку, він вже пропонує завершити решту дня, це якось дивно». The last meal of this
     day is at 21:00 or as My day says: five hours before it by hand. */
  await t('in the morning there is no card; it comes five hours before the day\'s last meal',async()=>{
    const last=await ev(()=>Math.max(...foodMeals(today()).map(m=>m.t)));
    const at=m=>ev(m=>{const P=Date.prototype,h=P.getHours,n=P.getMinutes;P.getHours=()=>Math.floor(m/60);P.getMinutes=()=>m%60;try{render();return!!document.getElementById('dfcard')}finally{P.getHours=h;P.getMinutes=n}},m);
    eq([await at(480),await at(last-301),await at(last-300)],[false,false,true]);
    await ev(()=>render());
  });

  await t('Hide this card at the foot of the block does the same as the one in the (i)',async()=>{
    await tap('#dfcard .dfhide');
    ok(!(await pg.$('#dfcard')),'still there');eq(await ev(()=>ST.settings.cards.fill),false);
    await ev(()=>{cardSet('fill',true);render()});ok(await pg.$('#dfcard'),'not back');
  });

  await t('the page drew no errors',async()=>{ok(P.clean(),P.errors.join(' ; '))});
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
