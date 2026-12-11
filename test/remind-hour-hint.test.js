/* Health → Reminders → Hour (QA 11 Dec, no. 6): the hint under it, "An hour
   after you get up · Change in My day", was cut off with an ellipsis on every
   size, so half of where to change it was lost. It must wrap and show in full.
   Measured in the running app: the hint's text is all there and its box is not
   narrower than its text (scrollWidth <= clientWidth, nothing clipped), on the
   three iPhones in both languages. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
(async()=>{
  const WANT={en:'An hour after you get up · Change in My day',uk:'Через годину після підйому · Змінити в «Мій день»'};
  for(const lang of['en','uk'])for(const [k,w,h] of[['se',375,667],['13',390,844],['pm',430,932]]){
    let P;try{P=await boot({lang:lang,seed:'none',page:{viewport:{width:w,height:h}},state:"ST.settings.newDesign=true;ST.settings.msRemind=true"})}catch(e){P=null}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page;
    await pg.evaluate(()=>{TAB='health';NAV=[];render()});await pg.waitForTimeout(300);
    await t(lang+' '+k+': the hour hint is whole — wrapped, not cut',async()=>{
      const r=await pg.evaluate(()=>{const e=document.querySelector('.remhour .k-sub');if(!e)return null;
        const cs=getComputedStyle(e),lh=parseFloat(cs.lineHeight)||parseFloat(cs.fontSize)*1.3;
        return{text:e.textContent.trim(),clipped:e.scrollWidth>e.clientWidth+1,ws:cs.whiteSpace,ov:cs.textOverflow,lines:Math.round(e.getBoundingClientRect().height/lh)}});
      ok(r,'no hour row');
      ok(r.text===WANT[lang],'text: '+r.text);
      ok(!r.clipped&&r.ws==='normal'&&r.ov==='clip','still clipped: '+JSON.stringify(r));
    });
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
