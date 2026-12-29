/* OVERHUMAN — the week's report card (design A, 11 Dec) on a made-up week

   What Ivan saw: a wall of sentences — the week's kcal "against an allowed ±",
   "Fat past the weekly range" with grams and a percent — with the
   verdict in the middle of a paragraph. Now: the verdict large on top, the
   days as columns of their deviation, the macros as fact against target, one
   piece of advice from the numbers, the service lines small at the end, and
   every old sentence still there under Day by day.

   test/fixtures/made/food-week.json, soft mode (the default). By hand:
     Mon–Thu kcal against 2050: +546, +365, +488, +369 → week +1,768;
     the soft week band is 3 % of the four days' targets: 8200 × 0.03 = 246;
     the soft day band is 5 % of 2050 = 102.5 → none of the four is inside it.
     Fat: (113+103+116+88)/4 = 105 g against 60 → (420−240)/240 = +75 %.
     Carbs: (246+233+239+254)/4 = 243 against 205 → 38/205 = +19 %.
     Protein: (148+139+121+152)/4 = 140 against 172; the bar is 90 % = 154.8,
     met on 0 of 4.
     Advice: the week is 1768/4 = 442 kcal a day over; fat is (105−60)×9 = 405
     of it (carbs (243−205)×4 = 152, protein below target) — more than half, so
     fat is named; the day that went furthest is Monday (+546).
     Friday is today, not closed: 4 of 7 days counted.

     node test/food-week-report.test.js
*/
const {boot}=require('./probe.js');
const W=require('./fixtures/made/food-week.json');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
const SEED="ST.food.goals="+JSON.stringify(W.goals)+";ST.food.log=[];"+
  Object.keys(W.days).map(d=>"ST.food.log.push({id:uid(),date:'"+d+"',t:600,name:'day',g:100,per:"+JSON.stringify(W.days[d])+",meal:'Прийом'});").join('');
(async()=>{
  for(const lang of ['en','uk']){
    let P;
    try{P=await boot({lang,seed:'none',clock:W.today+'T15:22:00+01:00',page:{timezoneId:'Europe/Oslo'},state:SEED})}
    catch(e){console.log('boot failed: '+e.message);P=null}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    const pg=P.page, M='−';
    await P.screen("TAB='food';NAV=[];FDAY=null",'#fd_week .wrbig');
    const R=await pg.evaluate(()=>{const c=document.getElementById('fd_week');return{
      big:c.querySelector('.wrbig').textContent,pill:c.querySelector('.wrpill').className,
      days:[...c.querySelectorAll('.wrday')].map(b=>({lab:(b.querySelector('.wrlab')||{}).textContent||'',inr:!!b.querySelector('.wrbar.in')})),
      mac:[...c.querySelectorAll('.wrmac .wkrr')].map(r=>[r.querySelector('.wkrv').textContent,r.querySelector('.wkrx').textContent]),
      adv:(c.querySelector('.wradv p')||{}).textContent||'',btn:(c.querySelector('.wradv .k-btn')||{}).textContent||'',
      foot:c.querySelector('.wrfoot').textContent,
      old:[...c.querySelectorAll('details.wrdet p')].map(p=>p.textContent)}});
    const en=lang==='en';
    await t(lang+': the verdict is the week in kcal, large, with its status',async()=>{
      eq(R.big,en?'+1,768 kcal':'+1\u00a0768 ккал');eq(R.pill,'wrpill over');
    });
    await t(lang+': the days are their deviations, none inside the day range, the rest of the week empty',async()=>{
      eq(R.days.map(x=>x.lab),en?['+546','+365','+488','+369','','','']:['+546','+365','+488','+369','','','']);
      eq(R.days.map(x=>x.inr),[false,false,false,false,false,false,false]);
    });
    await t(lang+': protein, fat and carbs are fact against target, no stray decimal',async()=>{
      eq(R.mac,en?[['140 / 172 g','target hit on 0 of 4 days'],['105 / 60 g','+75 % against the target'],['243 / 205 g','+19 % against the target']]
                :[['140 / 172 г','ціль — 0 з 4 днів'],['105 / 60 г','+75 % від цілі'],['243 / 205 г','+19 % від цілі']]);
    });
    await t(lang+': one piece of advice from the numbers, pointing at the day that went furthest',async()=>{
      eq(R.adv,en?'Most of it is fat: 105 g a day against 60, about 405 of the 442 kcal a day over.'
                 :'Найбільше — жири: 105 г на день проти 60, це ≈405 з 442 ккал перебору на день.');
      eq(R.btn,en?'The biggest day — Monday':'Найбільший день — понеділок');
    });
    await t(lang+': every sentence the card said before is still there, under Day by day',async()=>{
      eq(R.old.length>=5,true,R.old.join(' | '));
      eq(R.old[0],en?'Weekly calories past the range: +1,768 kcal against an allowed ±246 (4 days).':R.old[0]);
    });
    if(en){
      await t('en: the service line says what was counted, small, at the end',async()=>{eq(R.foot,'4 of 7 days counted')});
      await t('en: the advice opens Monday',async()=>{await pg.click('#fd_week .wradv .k-btn');await pg.waitForTimeout(150);eq(await P.value('foodDay()'),'2026-11-16')});
      await t('en: Day by day stays open through a redraw nobody tapped for, and through a reload (Ivan, 11 Dec 23:56: it folded shut by itself)',async()=>{
        await pg.evaluate('pickDay(today())');
        await pg.click('#fd_week details.wrdet summary');await pg.waitForTimeout(150);
        await pg.evaluate('renderBg()');await pg.waitForTimeout(700);             // what a sync merging in does
        await pg.evaluate('render()');await pg.waitForTimeout(150);
        eq(await pg.evaluate("document.querySelector('#fd_week details.wrdet').open"),true,'after the redraws');
        await pg.reload();await pg.waitForTimeout(900);
        await pg.evaluate("TAB='food';NAV=[];FDAY=null;render()");await pg.waitForTimeout(200);
        eq(await pg.evaluate("document.querySelector('#fd_week details.wrdet').open"),true,'after a reload');
        await pg.click('#fd_week details.wrdet summary');await pg.waitForTimeout(150);
        await pg.evaluate('renderBg()');await pg.waitForTimeout(700);
        eq(await pg.evaluate("document.querySelector('#fd_week details.wrdet').open"),false,'closed stays closed');
      });
      await t('en: idle, the screen is not redrawn: no render for 10 s',async()=>{
        const n=await pg.evaluate(async()=>{let n=0;const r=window.render,b=window.renderBg;window.render=function(){n++;return r.apply(this,arguments)};window.renderBg=function(){n++;return b.apply(this,arguments)};
          await new Promise(x=>setTimeout(x,10000));window.render=r;window.renderBg=b;return n});
        eq(n,0);
      });
      await t('en: a day column opens its day',async()=>{await pg.evaluate('pickDay(today())');await pg.click('#fd_week .wrday:nth-child(3)');await pg.waitForTimeout(150);eq(await P.value('foodDay()'),'2026-11-18')});
    }
    /* Ivan, 23 Dec, a screenshot of the diary: the hours' rail ended 12 px over this card. A section's gap is 32 px (--sp-8). */
    for(const view of ['hours','meals'])await t(lang+': the diary ('+view+') does not stand glued to the week card',async()=>{
      await P.screen("TAB='food';NAV=[];FDAY=null;ST.food.view='"+view+"'",'#fd_week .wrbig');
      const gap=await pg.evaluate(()=>{const w=document.querySelector('#fd_week'), a=w.previousElementSibling, d=document.querySelector(ST.food.view==='meals'?'#meals':'.tl');
        if(!d||!(d===a||d.contains(a)||a.contains(d)||(d.compareDocumentPosition(a)&4)))return'the diary is not over the card';
        return Math.round(w.getBoundingClientRect().top-a.getBoundingClientRect().bottom)});
      eq(gap,32,'px over the week card');
    });
    await t(lang+': no page errors',async()=>{eq(P.errors,[])});
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
