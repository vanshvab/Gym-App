/* OVERHUMAN — the finish screen's Save is in sight without scrolling

   Ivan, 15 Dec, a screen recording of "Workout 15 Dec": the summary is long
   (the muscle map, Strength records, the note, date, duration, place, the
   photo, "1 set is not ticked and will not be saved", "Back to tick them"),
   and Save sat only at its very end, so he scrolled the whole page to find it.
   «Або продублюй кнопку сейв або зроби щоб вона їздила за тб по екрану.»

   The Save is now in the kit's one BottomBar (uiBar): on iPhone SE and 13,
   with the page at its top and halfway down, the button is inside the visible
   screen, above the tab bar, and the point at its centre is the button itself
   (nothing laid over it). A tap on it saves the workout. Red on the old code,
   where the button was the last thing of the page.

     node test/finish-save-in-sight.test.js                                   */
const {boot}=require('./probe.js');
let pass=0,fail=0;
function ok(c,m){if(!c)throw new Error(m||'not true')}
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}

const PHONES=[['iPhone SE',375,667],['iPhone 13',390,844]];
/* Ivan's case: a planned day, every set ticked but one. */
const OPEN="NAV=[];beginDay(ST.mesos[0],0,mesoWeek(ST.mesos[0]));"+
  "ST.draft.entries.forEach(function(en){en.sets.forEach(function(s){s.w=s.w||40;s.reps=s.reps||8;s.rir=2;s.done=true})});"+
  "ST.draft.entries[0].sets[0].done=false;save();NAV=[{screen:'finish',params:{}}];render()";
const SAVE='button[onclick="finishSession(false)"]';

/* Where the Save button is against what the person can see: the visible
   height less the tab bar, and whether its centre is the button. */
function where(sel){
  const b=document.querySelector(sel); if(!b)return null;
  const r=b.getBoundingClientRect(), vh=window.visualViewport.height;
  const nav=document.querySelector('nav.tabbar'), nr=nav&&getComputedStyle(nav).display!=='none'?nav.getBoundingClientRect():null;
  const floor=nr&&nr.height?Math.min(vh,nr.top):vh;
  const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
  return{top:r.top,bottom:r.bottom,h:r.height,floor:floor,hit:!!hit&&(hit===b||b.contains(hit))};
}
/* The page's scroller, whichever layer it is. */
function scrollTo(frac){
  const all=[document.scrollingElement].concat(Array.prototype.slice.call(document.querySelectorAll('main,#view,.k-screen,.k-body')));
  let s=null; all.forEach(function(e){if(e&&e.scrollHeight-e.clientHeight>(s?s.scrollHeight-s.clientHeight:0)){const o=getComputedStyle(e).overflowY;if(e===document.scrollingElement||o==='auto'||o==='scroll')s=e}});
  if(!s)return null;
  s.scrollTop=Math.round((s.scrollHeight-s.clientHeight)*frac);
  return{range:s.scrollHeight-s.clientHeight,client:s.clientHeight,at:s.scrollTop};
}

(async()=>{
  for(const lang of ['en','uk']){
    let a;
    try{a=await boot({lang,seed:'lifter',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}})}catch(e){a=null}
    if(!a){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    for(const [dev,w,h] of PHONES){
      await a.page.setViewportSize({width:w,height:h});
      await a.screen(OPEN,'#finopen');
      await t(lang+' · '+dev+': precondition — the page is long and one set is unticked',async()=>{
        const s=await a.page.evaluate(scrollTo,0);
        ok(s&&s.range>s.client*0.5,'the finish page is not long enough to hide anything: '+JSON.stringify(s));
        ok(await a.value("!!document.querySelector('#finback')"),'"Back to tick them" is not there');
      });
      for(const [at,frac] of [['at the top',0],['halfway down',0.5]]){
        await t(lang+' · '+dev+': Save is visible and tappable '+at+' without scrolling to the end',async()=>{
          await a.page.evaluate(scrollTo,frac);
          await a.page.waitForTimeout(100);
          const p=await a.page.evaluate(where,SAVE);
          ok(p,'no Save button on the finish screen');
          ok(p.h>=44,'the button is '+p.h+' px tall');
          ok(p.top>=0&&p.bottom<=p.floor+0.5,'Save is out of sight: its box '+Math.round(p.top)+'–'+Math.round(p.bottom)+', visible to '+Math.round(p.floor));
          ok(p.hit,'something else lies over the Save button');
        });
      }
      await t(lang+' · '+dev+': the page end is not hidden under the bar',async()=>{
        await a.page.evaluate(scrollTo,1);
        await a.page.waitForTimeout(100);
        const r=await a.page.evaluate(()=>{const d=document.querySelector('.findiscard .btn'),b=document.querySelector('.k-bar');
          return d&&b?{d:d.getBoundingClientRect().bottom,b:b.getBoundingClientRect().top}:null});
        ok(r,'no discard button or no bar');
        ok(r.d<=r.b+0.5,'"Discard workout" ends at '+r.d+' under the bar at '+r.b);
      });
    }
    await t(lang+': a tap on the pinned Save saves the workout',async()=>{
      const n=await a.value('ST.sessions.length');
      await a.page.evaluate(scrollTo,0);
      await a.page.tap(SAVE);
      await a.page.waitForTimeout(200);
      ok(await a.value('ST.sessions.length')===n+1,'no session was saved');
      ok(await a.value('!ST.draft'),'the draft is still open');
    });
    await t(lang+': no page errors',async()=>{ok(!a.errors.length,a.errors.join(' | '))});
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
