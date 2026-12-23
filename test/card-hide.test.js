/* OVERHUMAN — hiding a block draws less; it deletes nothing

   Ivan, 15 Dec: «ті блоки, які людям не потрібні, вони повинні мати змогу їх виключити і включити в
   налаштування»; 20 Dec, of the edit mode: «Обидва окей». A screen's gear puts it into edit mode, an eye
   hides a block (ui/card-edit.js).

   What a person would see, through the running app (test/probe.js), the eye and Done tapped the way a finger
   taps them, with a real reload in between:

     - water drunk today and caffeine logged today, then Water and Caffeine hidden: after a reload the cards are
       not drawn, and every record is still in the state, unchanged;
     - shown again: the cards are back with the same figures they had;
     - a hidden block came back after a reload (the regression this guards): it stays hidden;
     - out of edit mode a hidden block leaves no trace on the screen; in edit mode it stays in place, dimmed.

     node test/card-hide.test.js                                                                         */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error(m+': got '+x+', want '+y)}

const DAY='2026-12-20';
/* 500 ml at 09:00 and 250 ml at 13:00; a filter coffee (95 mg) at 08:10 — the same entries the water and
   caffeine cards are drawn from (domain/water.js waterAdd, food log addFood).
   msNagged: the day is a Sunday, so «Time to measure» rose once after the first reload, 1.2 s in, over the
   «Edit screen» button for four seconds, and a tap in that moment went to the notice (main red, 23 Dec). It has
   been seen today already. */
const SEED="ST.settings.newDesign=true;ST.settings.msNagged='"+DAY+"';ST.water={on:true,goal:0,serve:250,serve2:500,log:{},ent:["+
  "{id:'w1',date:'"+DAY+"',ml:500,t:new Date(2026,11,20,9,0).getTime()},{id:'w2',date:'"+DAY+"',ml:250,t:new Date(2026,11,20,13,0).getTime()}]};"+
  "(function(){var b=FOOD_BASE.find(function(x){return x.base==='coffee'});addFood({date:'"+DAY+"',t:490,name:b.name,g:237,per:b.per})})();save();";
const FOOD="if(SHEET)closeSheet();NAV=[];TAB='food';ST.settings.view=Object.assign({},ST.settings.view);";
const recs="({w:ST.water.ent.map(e=>e.id+':'+e.ml),ml:waterOf(today()),caf:caffeineDay(today()).mg,food:dayFood(today()).length})";

(async function(){
  const p=await boot({lang:'uk',seed:'lifter',clock:DAY+'T15:00:00',state:SEED,
    page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}});
  if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const pg=p.page, ev=s=>pg.evaluate(new Function('return ('+s+')'));
  /* An eye is tapped from the middle of the screen, and the screen must still be in edit mode after it. Main went red
     (#252, CI shard 3/10 under load): with the cards of this seed, Water's eye sat 1 px above the pinned «Готово» bar
     (eye 722–766, bar from 767 on a 390×844 phone), so a page that moved up by 23 px between Playwright's hit check
     and the touch put the touch on «Готово»: edit mode ended, the hidden Caffeine card was no longer drawn, and the
     next tap waited 30 s for an eye that could not come. */
  const eye=async(sel)=>{
    await pg.evaluate(s=>document.querySelector(s).scrollIntoView({block:'center'}),sel);
    await p.tap(sel);
    is(await ev("viewOf('cards.edit','')")!=='',true,'still in edit mode after a tap on '+sel+' (a tap that lands on «Готово» ends it)');
  };
  /* «Edit screen» is the page's last button, so it can sit just above the tab bar; the same move under load
     (#299, CI shard 3/10: Food grew by the Fill the rest of the day card, and the tap missed it) is met the same
     way — centred first, and the screen must be in edit mode after it. */
  const edit=async()=>{
    await pg.evaluate(()=>document.querySelector('.ced-foot .k-btn').scrollIntoView({block:'center'}));
    await p.tap('.ced-foot .k-btn');
    is(await ev("viewOf('cards.edit','')")!=='',true,'in edit mode after a tap on «Edit screen»');
  };
  const reload=async()=>{await pg.reload({waitUntil:'load'});await pg.waitForTimeout(800)};

  await p.screen(FOOD+"viewSet('food.scope','log')",'#wcard');
  must(await pg.$('#cafcard'),'the caffeine card is drawn before anything is hidden');
  const before=await ev(recs);
  must(before.ml===750&&before.caf===95,'the seeded water and caffeine: '+JSON.stringify(before));
  const figW=await p.textOf('#wcard .wnum'), figC=await p.textOf('#cafcard .cafnum');

  /* Ivan, 21 Dec: «Я в кінці сторінки лишив би, мені здається» — one way in per page, at its end. Before, Food
     carried three gears (the title's, Water's, Caffeine's). */
  await t('Food shows one way into edit mode, at the end of the page, and no gear on the title or a card',async()=>{
    is(await ev("[document.querySelectorAll('#view .ced-foot .k-btn').length,document.querySelectorAll('#view .k-trow [aria-label], #wcard .whead button, #cafcard .whead [aria-label=\"'+t('food.cafSet')+'\"]').length]"),
      [1,0],'[edit buttons at the end, gears at the top or on Water/Caffeine]');
    is(await ev("(function(){var v=document.getElementById('view'),f=v.querySelector('.ced-foot');var last=null;v.querySelectorAll('button').forEach(function(b){if(b.offsetParent&&!b.closest('.k-bar'))last=b});return last===f.querySelector('.k-btn')})()"),
      true,'«Edit screen» is the last button on the page');
    await edit();
    is(await ev("[document.querySelector('#wcard .ced-set').getAttribute('aria-label'),document.querySelector('#cafcard .ced-set').getAttribute('aria-label')]"),
      [await ev("t('water.settings')"),await ev("t('food.cafSet')")],'Water and Caffeine reach their settings from the edit mode');
    await p.tap('.ced-done .k-btn');
  });

  await t('Water and Caffeine hidden with their eyes: after a reload neither is drawn, and every record is kept',async()=>{
    await edit();
    await eye('#wcard [data-card="water"]');
    await eye('#cafcard [data-card="caf"]');
    await p.tap('.ced-done .k-btn');
    await reload();
    await p.screen(FOOD,'.ced-foot .k-btn');
    is([!!await pg.$('#wcard'),!!await pg.$('#cafcard')],[false,false],'a hidden card came back after a reload');
    is(await ev(recs),before,'hiding changed the records');
  });

  await t('in edit mode the hidden cards stay in place, dimmed, each with its eye to show it again',async()=>{
    await edit();
    is(await ev("[...document.querySelectorAll('#wcard>.ced-dim,#cafcard>.ced-dim')].length"),2,'the hidden cards are not drawn dimmed');
    is(await ev("[document.querySelector('#wcard [data-card=\"water\"]').getAttribute('aria-pressed'),document.querySelector('#cafcard [data-card=\"caf\"]').getAttribute('aria-pressed')]"),
      ['true','true'],'the eyes do not say hidden');
  });

  await t('shown again: after a reload the cards are back with the same figures',async()=>{
    await eye('#wcard [data-card="water"]');
    await eye('#cafcard [data-card="caf"]');
    await p.tap('.ced-done .k-btn');
    await reload();
    await p.screen(FOOD,'#wcard');
    is([await p.textOf('#wcard .wnum'),await p.textOf('#cafcard .cafnum')],[figW,figC],'the figures changed');
    is(await ev(recs),before,'the records changed');
    is(await ev("document.querySelectorAll('.ced-b,.ced-done').length"),0,'edit mode left something on the screen');
  });

  await t('Body fat hidden on Health: gone from the screen, and no trace of it out of edit mode',async()=>{
    await p.screen("if(SHEET)closeSheet();NAV=[];TAB='health'",'#bfcard');
    await edit();
    await eye('[data-card="fat"]');
    must(await pg.$('.ced-off #bfcard'),'in edit mode the hidden block stays, dimmed');
    await p.tap('.ced-done .k-btn');
    await reload();
    await p.screen("NAV=[];TAB='health'",'.ced-foot .k-btn');
    is(await ev("[!!document.getElementById('bfcard'),document.querySelectorAll('.ced-off,.ced-hid').length]"),[false,0],'the hidden block left a trace');
  });

  if(!p.clean())console.log('page errors: '+p.errors.join(' | '));
  if(!p.clean())fail++;
  await p.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
