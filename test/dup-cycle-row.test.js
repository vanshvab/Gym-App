/* OVERHUMAN — Health offered the cycle twice: a tile of Today and a row right under it

   Ivan, 23 Dec: «Лише в слайдері». The Cycle tile of the «Today» strip is Health's one way to the Cycle screen now.
   The row stood in every state of a cycle that is tracked, so the tile has to: nothing logged yet, a period, a day
   between periods, a history too old to count from; with every card and tile hidden that «Edit screen» can hide; and
   with an order of tiles saved before the cycle was turned on.

   Clock 7 Dec 2026. By hand, first day = day 1: 3 Dec → day 5 (a period of 5 days); 11 Nov → 19 + 7 + 1 = day 27;
   the first day of 1 Apr is 250 days back, too old for any forecast.  Boots through test/probe.js. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-07T14:00:00+01:00',state:"ST.profile.sex='f';save();setCycle(true);",
    page:{viewport:{width:390,height:844},timezoneId:'Europe/Oslo'}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page, TILE='#hdaystrip [data-k="cycle"]';
  const health=js=>pg.evaluate(js=>{if(SHEET)closeSheet();eval(js||'');NAV=[];TAB='health';render()},js||'');
  /* what a tap on the tile opens, and everything else on Health that opens the same screen (the note under the weight
     chart is about the chart's dotted lines and is not a way in of its own) */
  const read=()=>pg.evaluate(sel=>{const e=document.querySelector(sel);
    const r={sub:e?e.querySelector('.ht-sub').textContent:null,ways:[...document.querySelectorAll('#view [onclick*="\'cycle\'"]')].filter(x=>!x.matches('[data-cycle="chart"]')).length};
    if(e)e.click();r.nav=NAV.map(x=>x.screen);back();r.back=[TAB,NAV.length];return r},TILE);
  const log=(...ds)=>`PRIV.periods=[];PRIV.ends={};${JSON.stringify(ds)}.forEach(d=>addPeriod(d));psave()`;

  for(const [name,js,sub] of [
    ['nothing logged yet','PRIV.periods=[];psave()','Log day one'],
    ['a period',log('2026-11-05','2026-12-03'),'Period · day 5'],
    ['between periods',log('2026-10-14','2026-11-11'),'Day 27'],
    ['a history too old to count from',log('2026-03-04','2026-04-01'),'Log day one']])
    await t('the tile is the one way to the cycle on Health, and it is there: '+name,async()=>{
      await health(js);is(await read(),{sub,ways:1,nav:['cycle'],back:['health',0]});
    });
  await t('hiding every card and every tile «Edit screen» can hide leaves the way to the cycle',async()=>{
    await health("ST.settings.cards={};Object.keys(CARD_TILES).forEach(k=>{ST.settings.cards[CARD_TILES[k]]=false});['ms','rec','fat','bp'].forEach(k=>{ST.settings.cards[k]=false});save()");
    is(await pg.evaluate(()=>[...document.querySelectorAll('#hdaystrip [data-k]')].map(e=>e.dataset.k).filter(k=>CARD_TILES[k])),[],'a hidden tile is drawn');
    is((await read()).nav,['cycle']);
    await health("ST.settings.cards={};save()");
  });
  await t('an order of tiles saved without the cycle in it still shows the cycle',async()=>{
    await health("ST.settings.todayOrder=['photos','weight','meals'];save()");
    is((await read()).nav,['cycle']);
  });
  await t('someone who has said she has no cycle is not shown one',async()=>{
    await health('setCycle(false)');is((await read()).sub,null);
  });
  is(P.errors,[],'page errors');
  await P.close();console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n0 passed, 1 failed');process.exit(1)});
