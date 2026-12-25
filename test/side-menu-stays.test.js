/* OVERHUMAN — on a computer the side menu stands on every page (24 Dec)
   A page with a bar of its own (a food's amount, my gyms, a recipe, a page being edited) has the phone's tab bar step
   aside. The same rules took the side menu away on a computer and left an empty strip in its place. It steps aside
   only where the whole window is given to one thing: the first run, the search, a conversation, a recap.

     node test/side-menu-stays.test.js
*/
const {boot,must}=require('./probe.js');
const L=require('./layout-lint.test.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('ok   '+n)}catch(e){fail++;console.log('FAIL '+n+'\n     '+String(e.message).split('\n')[0])}}
(async()=>{
  const all=L.SCREENS.concat(L.CREW_SCREENS).filter(s=>!/^sheet:/.test(s.id)), N=3;
  const seen=[], gone=[], broke=[];
  await Promise.all(Array.from({length:N},async(_,k)=>{
    const P=await boot({lang:'en',seed:'lifter',clock:L.LINT_CLOCK,page:{viewport:{width:1440,height:900},serviceWorkers:'block',reducedMotion:'reduce'}});
    for(const s of all.filter((x,i)=>i%N===k)){
      const r=await P.page.evaluate(a=>{
        try{eval(a[0]);eval(a[1]);render()}catch(e){return{e:String(e)}}
        const n=document.getElementById('tabbar'), h=document.documentElement.classList;
        return{own:n.style.display==='none'||h.contains('chat-open')||document.body.classList.contains('search-open')||!!document.querySelector('.fs-done,.fs-in,#view>.rcs'),w:n.offsetWidth,on:getComputedStyle(n).visibility!=='hidden'};
      },[L.CREW_OFF,s.go]);
      if(r.e)broke.push(s.id+': '+r.e);else if(!r.own){seen.push(s.id);if(!(r.w===232&&r.on))gone.push(s.id)}
    }
    await P.close();
  }));
  await t('the side menu is on every page that is not the first run, the search, a conversation or a recap',async()=>{
    must(seen.length>100&&seen.includes('portion'),'only '+seen.length+' pages were looked at');
    if(gone.length)throw new Error(gone.length+' of '+seen.length+' pages without it: '+gone.join(', '));
  });
  /* The amount field takes the focus a moment after the page is drawn: the menu used to leave only then. */
  await t('the side menu is still there when the amount of a food is ready to be typed',async()=>{
    const P=await boot({lang:'en',seed:'lifter',clock:L.LINT_CLOCK,page:{viewport:{width:1440,height:900},serviceWorkers:'block',reducedMotion:'reduce'}});
    await P.page.evaluate(a=>{eval(a[0]);eval(a[1]);render()},[L.CREW_OFF,all.find(s=>s.id==='portion').go]);
    await P.page.waitForTimeout(500);
    const w=await P.page.evaluate(()=>document.getElementById('tabbar').offsetWidth);
    if(w!==232)throw new Error('the menu is '+w+' px wide half a second later');
    await P.close();
  });
  await t('on a phone the same pages still have the bar to themselves',async()=>{
    const P=await boot({lang:'en',seed:'lifter',clock:L.LINT_CLOCK});
    for(const id of['portion','gyms','nd-sport-edit','compete-share']){
      const shown=await P.page.evaluate(a=>{eval(a[0]);eval(a[1]);render();return document.getElementById('tabbar').offsetHeight>0},[L.CREW_OFF,all.find(s=>s.id===id).go]);
      if(shown)throw new Error('the tab bar stands under the bar of '+id);
    }
    await P.close();
  });
  if(broke.length)console.log('     not drawn here: '+broke.length+' '+broke.slice(0,3).join(' | '));
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
