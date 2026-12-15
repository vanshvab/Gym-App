/* "Food still said Today, 15 December the next morning" (audit TRK-7, 15 Dec).

   Food is drawn at 23:58 on 15 Dec; the phone is put away; the app is brought
   back at 07:30 on 16 Dec with no tap. The day strip must mark the 16th as
   today, the open day must be the 16th (what "+ Add food" logs to), and the
   drawing must be done by renderBg (a field being typed in keeps its text).
   Expected values are the calendar: the 16th, not a number read off the app. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){return Promise.resolve().then(f).then(function(){console.log('PASS '+n);pass++},function(e){console.log('FAIL '+n+': '+e.message);fail++})}
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error(m+': got '+x+', expected '+y)}

(async function(){
  const P=await boot({lang:'uk',seed:'lifter',clock:'2026-12-15T23:58:00',page:{viewport:{width:390,height:664}}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page;
  const strip=function(){return pg.evaluate(function(){
    const now=document.querySelector('#daystrip .dcell.now b'), on=document.querySelector('#daystrip .dcell.on b');
    return {now:now?now.textContent:null,on:on?on.textContent:null,day:foodDay()};
  })};
  const resume=async function(iso){
    await pg.evaluate(function(){Object.defineProperty(document,'hidden',{configurable:true,get:function(){return true}});document.dispatchEvent(new Event('visibilitychange'))});
    await pg.clock.setFixedTime(new Date(iso));
    await pg.evaluate(function(){
      window.__bg=0;const r=renderBg;window.renderBg=function(){window.__bg++;return r.apply(this,arguments)};
      Object.defineProperty(document,'hidden',{configurable:true,get:function(){return false}});
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await pg.waitForTimeout(300);
  };
  await pg.evaluate(function(){TAB='food';NAV=[];render()});
  await pg.waitForTimeout(300);

  await t('Food at 23:58 on 15 Dec opens on the 15th',async function(){
    eq(await strip(),{now:'15',on:'15',day:'2026-12-15'},'strip at 23:58');
  });
  await t('resumed at 07:30 on 16 Dec with no tap, Food moves to the 16th',async function(){
    await resume('2026-12-16T07:30:00');
    eq(await strip(),{now:'16',on:'16',day:'2026-12-16'},'strip after the resume');
  });
  await t('the redraw on a new day is a background one (renderBg)',async function(){
    eq(await pg.evaluate(function(){return window.__bg}),1,'renderBg calls');
  });
  await t('resumed again the same day: nothing is redrawn',async function(){
    await resume('2026-12-16T07:45:00');
    eq(await pg.evaluate(function(){return window.__bg}),0,'renderBg calls');
  });
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.error(e);console.log('\n0 passed, 1 failed');process.exit(1)});
