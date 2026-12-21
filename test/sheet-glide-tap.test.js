/* "a tap on Remove while the sheet glides shorter closed the sheet and removed nothing"
   (QA on main after #209, 20 Dec). On Food, the caffeine list's trash turns the sheet into
   the short «Remove?» confirmation, which glides down 250 ms. A finger that pressed Remove
   while it glided came up after the button had slid away, over the dimmed backdrop: the
   click went to #scrim, the scrim read it as a tap on the backdrop and closed the sheet.
   The day's caffeine stayed 637 → 637.

   Each case presses with a real pointer: the glide is held at 20 ms, the finger goes down
   on the control, the glide is moved to 200 ms (the control slides away under the finger),
   the finger comes up where it went down. Checked by the effect on the state, not by an
   event. The glide that grows (#209's case) and a plain tap on the backdrop are held too.

   @serial: it holds a 250 ms animation at chosen frames while a pointer is down. */
const {boot}=require('./probe.js');

let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
const DAY='2026-12-20';

(async()=>{
  let P;
  try{P=await boot({lang:'uk',seed:'lifter',clockRun:DAY+'T09:30:00',page:{viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'},
    state:"ST.food.log=ST.food.log.filter(function(e){return e.date!=='"+DAY+"'});"})}catch(e){P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page;
  await P.screen("TAB='food';NAV=[];FDAY=null",'#cafcard .cafbtns');

  /* Eight drinks today (one coffee is 95 mg): a list long enough that the confirmation is much shorter. */
  const fresh=async()=>{
    await pg.evaluate(()=>{if(SHEET)closeSheet()});
    const n=await P.value('caffeineDay(today()).items.length');
    for(let i=n;i<8;i++)await pg.evaluate(id=>cafQuick(id,today()),['coffee','espresso','energy'][i%3]);
    return P.value('caffeineDay(today()).mg');
  };
  /* Holds the glide at 20 ms, presses sel, moves the glide on to 200 ms, releases at the same point. */
  const pressThroughGlide=async sel=>{
    const held=await pg.evaluate(()=>{const n=document.querySelector('#scrim .sheet'),a=n&&n.__glide;if(!a)return false;a.pause();a.currentTime=20;return true});
    if(!held)throw new Error('ASSUMPTION BROKEN: the sheet did not glide');
    const r=await pg.evaluate(s=>{const b=document.querySelector(s);if(!b)return null;const x=b.getBoundingClientRect(),hx=x.left+x.width/2,hy=x.top+x.height/2,h=document.elementFromPoint(hx,hy);return{x:hx,y:hy,hit:!!(h&&b.contains(h))}},sel);
    if(!r||!r.hit)throw new Error('ASSUMPTION BROKEN: '+sel+' is not under the finger when it goes down');
    await pg.mouse.move(r.x,r.y);await pg.mouse.down();
    await pg.evaluate(()=>{document.querySelector('#scrim .sheet').__glide.currentTime=200});
    const moved=await pg.evaluate(s=>{const b=document.querySelector(s),x=b.getBoundingClientRect();return x.top+x.height/2},sel);
    await pg.mouse.up();
    await pg.evaluate(()=>{const n=document.querySelector('#scrim .sheet');if(n&&n.__glide)n.__glide.finish()});
    await pg.waitForTimeout(400);
    return {moved:moved-r.y,under:await pg.evaluate(p=>{const e=document.elementFromPoint(p.x,p.y);return e&&e.id},r)};
  };

  await t('a tap on Remove while the sheet glides shorter closed the sheet and removed nothing',async()=>{
    const mg0=await fresh();
    await pg.evaluate(()=>caffeineInfo(today()));await pg.waitForTimeout(600);
    await pg.evaluate(()=>{const it=caffeineDay(today()).items[0];cafRmAsk(0,cafSid(it.id),today())});
    const g=await pressThroughGlide('#scrim .k-btn.danger');
    if(!(g.moved>30))throw new Error('ASSUMPTION BROKEN: Remove did not slide away from the finger ('+Math.round(g.moved)+' px)');
    const mg1=await P.value('caffeineDay(today()).mg');
    if(!(mg1<mg0))throw new Error('the drink was not removed: '+mg0+' → '+mg1+' mg'+(await P.value("!!document.getElementById('scrim')")?'':' and the sheet closed'));
  });

  await t('a tap on a trash while the sheet glides taller opens the confirmation (#209)',async()=>{
    await fresh();
    await pg.evaluate(()=>{const it=caffeineDay(today()).items[0];cafRmAsk(0,cafSid(it.id),today())});await pg.waitForTimeout(600);
    await pg.evaluate(()=>caffeineInfo(today()));
    await pressThroughGlide('#scrim .cafed .del');
    if(!(await P.value("!!document.querySelector('#scrim .k-btn.danger')")))throw new Error('the trash did nothing: no confirmation');
  });

  await t('a tap on the dimmed backdrop still closes the sheet',async()=>{
    await fresh();
    await pg.evaluate(()=>caffeineInfo(today()));await pg.waitForTimeout(600);
    const top=await pg.evaluate(()=>document.querySelector('#scrim .sheet').getBoundingClientRect().top);
    if(!(top>60))throw new Error('ASSUMPTION BROKEN: no backdrop above the sheet (top '+top+')');
    const under=await pg.evaluate(()=>{const e=document.elementFromPoint(195,30);return e&&e.id});
    if(under!=='scrim')throw new Error('ASSUMPTION BROKEN: the point above the sheet is '+under);
    await pg.mouse.click(195,30);await pg.waitForTimeout(500);
    if(await P.value("!!SHEET||!!document.getElementById('scrim')"))throw new Error('the sheet stayed open after a tap on the backdrop');
  });

  if(P.errors.length){console.log('FAIL page errors: '+P.errors.slice(0,3).join(' | '));fail++}
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
