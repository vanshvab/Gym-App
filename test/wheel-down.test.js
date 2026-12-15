/* OVERHUMAN — the rest wheel could not be turned down to a shorter time

   A new lifter, 15 Dec, iPhone, the Rest sheet of the live workout:
   «неможливо зменшити час, просто навіть не працює… Тільки коли ти спочатку
   його гортаєш угору, ти можеш повернути його вниз». A finger pulled down on
   the wheel (toward shorter values) was taken by the sheet's pull-down-to-close
   (ui/shell.js dragToClose): the sheet itself was at its top, so the drag
   started there and cancelled the wheel's scroll. Every wheel inside a sheet
   had it — the rest wheel (.wheel) and the house wheels (.whcol).

   Checked with a real finger (CDP touch) on iPhone 13: open with a value in the
   middle, drag toward the shorter values first, the value goes down, Done saves
   it, and the sheet does not close from a drag that starts on a wheel.

     node test/wheel-down.test.js
*/
const {boot}=require('./probe.js');
const {swipe}=require('./thumb.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m)}

(async()=>{
  const P=await boot({lang:'en',seed:'lifter',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2}});
  if(!P){console.log('FAIL playwright missing');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page;
  const settle=()=>pg.evaluate(()=>Promise.all(document.getAnimations().map(a=>a.finished.catch(()=>0))));
  const mid=sel=>pg.$eval(sel,e=>{const r=e.getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]});
  try{
    await P.screen("NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));NAV=[{screen:'log',params:{}}];render()",'#view');
    await t('the rest wheel could not be turned down to a shorter time',async()=>{
      await pg.evaluate(()=>{ST.draft.entries[0].rest=135;save();editRest(0)});
      await settle();await pg.waitForTimeout(300);
      ok(await pg.evaluate(()=>wheelVal('w_rest'))===135,'the wheel did not open on 2 min 15 s');
      const [x,y]=await mid('#w_rest');
      await swipe(pg,x,y-30,0,90,12);await pg.waitForTimeout(700);
      ok(await pg.evaluate(()=>!!document.querySelector('#scrim #w_rest')),'the sheet closed from a drag that started on the wheel');
      const v=await pg.evaluate(()=>wheelVal('w_rest'));
      ok(v<135,'a drag toward shorter times left the wheel on '+v);
      await pg.evaluate(()=>{[...document.querySelectorAll('#scrim .btn.primary')].pop().click()});
      await pg.waitForTimeout(300);
      const s=await pg.evaluate(()=>ST.draft.entries[0].rest);
      ok(s===v,'Done saved '+s+', the wheel showed '+v);
    });
    await t('a house wheel in a sheet turns down too, and the sheet stays',async()=>{
      const k=await pg.evaluate(()=>{const k=Object.keys(MUS).find(k=>lm(k)&&lm(k).mav>=3);vcLmSheet(k);return k});
      await settle();await pg.waitForTimeout(300);
      const a=await pg.evaluate(()=>{const e=document.getElementById('vl_mav');return Math.round(e.scrollTop/WH_ROW)});
      ok(a>=3,'MAV opened too low to test: '+a);
      const [x,y]=await mid('#vl_mav');
      await swipe(pg,x,y-30,0,90,12);await pg.waitForTimeout(700);
      ok(await pg.evaluate(()=>!!document.querySelector('#scrim #vl_mav')),'the sheet closed from a drag that started on the wheel ('+k+')');
      const b=await pg.evaluate(()=>{const e=document.getElementById('vl_mav');return Math.round(e.scrollTop/WH_ROW)});
      ok(b<a,'a drag toward smaller values left MAV on '+b+' (was '+a+')');
      await pg.evaluate(()=>closeSheet());
    });
    await t('a pull down on the grab bar still closes the rest sheet',async()=>{
      await pg.evaluate(()=>editRest(0));await settle();await pg.waitForTimeout(300);
      const [x,y]=await mid('#scrim .grabwrap');
      await swipe(pg,x,y,0,420,12);await pg.waitForTimeout(600);
      ok(await pg.evaluate(()=>!document.getElementById('scrim')),'still open after a pull down on the grab bar');
    });
  }finally{await P.close()}
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
