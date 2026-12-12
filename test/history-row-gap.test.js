/* History row (QA 11 Dec, B3 no. 4): the gap between the workout name and
   "62 min · 20 sets" is one spacing token (--sp-1 = 4 px) set by the row's own
   gap, with no one-off margin on the line, and the row never grows past its
   content. Three iPhones, both languages, through the real app. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
(async()=>{
  for(const lang of['en','uk'])for(const w of[375,390,430]){
    const P=await boot({lang:lang,seed:'lifter',page:{viewport:{width:w,height:800}}});
    await t(lang+' '+w+': name-to-numbers gap is the --sp-1 token, no margin on the line',async()=>{
      await P.page.evaluate("TAB='me';NAV=[];render();go('history')");await P.page.waitForTimeout(400);
      const r=await P.page.evaluate(()=>{const rows=[...document.querySelectorAll('.hrow')];const tok=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sp-1'));
        return{n:rows.length,tok:tok,rows:rows.slice(0,8).map(b=>{const g=b.querySelector('.grow'),n=g.querySelector('b'),s=g.querySelector('.tiny'),R=e=>e.getBoundingClientRect();
          return{gap:Math.round((R(s).top-R(n).bottom)*10)/10,mt:parseFloat(getComputedStyle(s).marginTop),colGap:getComputedStyle(g).rowGap,fits:Math.abs(R(g).height-(R(n).height+R(s).height+tok))<1.5}})}});
      ok(r.n>0,'no history rows');ok(r.tok===4,'token '+r.tok);
      r.rows.forEach((x,i)=>{ok(x.mt===0,'row '+i+': margin-top '+x.mt+' on the line');ok(x.gap===r.tok,'row '+i+': gap '+x.gap+' px, want '+r.tok);ok(x.colGap===r.tok+'px','row '+i+': container gap '+x.colGap);ok(x.fits,'row '+i+': text block is not name + gap + line')});
    });
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
