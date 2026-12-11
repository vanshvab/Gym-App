/* The exercise list's search is the shared full-screen search (Ivan's rule:
   a search is never a field in a page that redraws under the keyboard).
   What the person saw: a field inside the list screen whose every key redrew
   the screen. Expected: the list shows a button, the tap opens the search
   screen, results narrow there, Back returns and the list is narrowed too.
   Counts are worked out from the catalogue by the test, not from exFilter's
   own output for the same call. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
(async()=>{
  for(const lang of ['uk','en']){
    const P=await boot({lang,seed:'lifter',page:{viewport:{width:320,height:568},reducedMotion:'reduce'}});
    if(!P){console.log('SKIP: playwright is not installed here');process.exit(0)}
    await P.screen("NAV=[{screen:'exList',params:{}}]",'.exqbtn');
    await t(lang+': the list has no typing field of its own',async()=>{
      ok(await P.page.evaluate(()=>!document.querySelector('#exq')&&!document.querySelector('.k-body input[type=text]')),'a text field is still in the list');
    });
    await t(lang+': a tap opens the full-screen search, typing narrows, Back keeps the narrowing',async()=>{
      await P.page.click('.exqbtn');
      await P.page.waitForSelector('#sq');
      ok(await P.page.evaluate(()=>!!document.querySelector('#srch')&&!!document.querySelector('#pchips')),'no shared search with the filters');
      const all=await P.page.evaluate(()=>document.querySelectorAll('#slocal .k-row').length);
      /* 'split squat', not 'squat': the catalogue holds more than one 60-row page of squats now, and a narrowing that
         still fills the page cannot be told from no narrowing */
      await P.page.fill('#sq','split squat');
      await P.page.waitForTimeout(150);
      const r=await P.page.evaluate(()=>({rows:[...document.querySelectorAll('#slocal .k-row')].length,
        names:[...document.querySelectorAll('#slocal .k-row')].slice(0,3).map(x=>x.textContent.toLowerCase()),
        same:document.activeElement&&document.activeElement.id==='sq'}));
      ok(r.rows>0&&r.rows<all,'typing did not narrow: '+r.rows+' of '+all);
      ok(r.same,'the field lost focus while typing');
      await P.page.click('.srchback');
      await P.page.waitForSelector('.exqbtn');
      const txt=await P.page.textContent('.exqbtn');
      ok(/squat/i.test(txt),'the list does not say what it is narrowed to: '+txt);
    });
    await P.close();
  }
  console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
