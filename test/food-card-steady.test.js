/* OVERHUMAN — a food's page: it stands still, and it speaks one language

   Seen on an iPhone after scanning FISKEGRATENG from a label (8 Dec): the top
   of the page — the name, "878 kcal", Protein / Fat / Carbs, the day's line,
   Time, Full composition — jumped up and down while the number pad and the
   bar stayed put; and the page read "serving · 486 g", then "упаковка · 496 g"
   in an English app, "г" beside the amount after switching back to grams.

   Causes, each checked here:
     - the page opened with the scroll offset of the diary under it (clamped
       to its own height), then moved as the pad came up (app.js render);
     - with the pad up the page was filled to the whole visible height AND
       kept the pad's height below it: room to scroll with nothing in it
       (kit.js kitFit), and kitFit cleared min-height before measuring, so a
       page near its end was pulled up on every viewport event;
     - "упаковка" (a label's pack) had no English, and the unit beside the
       amount was set with textContent, past tr().

     node test/food-card-steady.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
/* The label's units as food-label.js builds them: portion and pack. */
const FOOD={name:'FISKEGRATENG',src:'label',per:{kcal:177,p:8,c:12,f:10},units:[{n:'порція',g:486},{n:'упаковка',g:496}]};

(async()=>{
  for(const lang of ['en','uk']){
    let P;
    try{P=await boot({lang,seed:'lifter',clockRun:'2026-12-06T10:00:00',page:{viewport:{width:375,height:667},hasTouch:true,isMobile:true}})}
    catch(e){console.log('boot failed: '+e.message);P=null}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page, ev=(f,a)=>pg.evaluate(f,a);
    await ev(()=>{NAV=[];setTab('food');render();window.scrollTo(0,document.scrollingElement.scrollHeight)});
    await pg.waitForTimeout(300);

    await t(lang+': opened from a scrolled diary, the page starts at its top and its name does not move',async()=>{
      eq(await ev(()=>scrollY>200),true,'the diary was scrolled');
      const tops=await ev(f=>new Promise(res=>{const out=[];openPortion(f);let n=0;
        (function step(){const h=document.querySelector('.pfname');out.push(h?Math.round(h.getBoundingClientRect().top)+'@'+scrollY:'-');
          if(++n<30)requestAnimationFrame(step);else res(out)})()}),FOOD);
      eq([...new Set(tops)].length,1,'positions '+[...new Set(tops)].join(' '));
      eq(tops[0].split('@')[1],'0','scrollY');
    });
    await t(lang+': with the pad up the page keeps no empty room under it',async()=>{
      eq(await ev(()=>!!document.getElementById('kpad')),true,'pad');
      /* Where the pad ends up, not a frame of its 180 ms slide in (kpadin). */
      await P.settled();
      /* The screen is filled to the edge of the pad, not past it. */
      const r=await ev(()=>{const k=document.querySelector('.k-screen'),p=document.getElementById('kpad');
        return Math.round(k.getBoundingClientRect().top+parseFloat(k.style.minHeight||0)+scrollY)<=Math.round(p.getBoundingClientRect().top+scrollY)});
      eq(r,true);
    });
    await t(lang+': keys and units move nothing above the bar',async()=>{
      const at=()=>ev(()=>Math.round(document.querySelector('.pfname').getBoundingClientRect().top)+'@'+scrollY);
      /* Measured from a page that has settled: on a loaded machine the pad's
         height lands a few frames late and the first reading was taken
         before it (the run then failed on its own start, not on a key). */
      let prev='';for(let i=0;i<20;i++){await ev(()=>window.scrollTo(0,99999));await pg.waitForTimeout(120);const a=await at();if(a===prev)break;prev=a}
      const first=await at(), seen=new Set([first]);
      /* P.tap: on a key that has stopped its press animation, read once
         what the tap set off is over (probe.js says why a loaded machine
         needs it). */
      for(const k of ['9','9','9','9','del','del','del','del','1']){await P.tap('#kpad [data-k="'+k+'"]');seen.add(await at())}
      for(const i of [2,1,0,1]){await ev(i=>pfUnitPick(i),i);await pg.waitForTimeout(150);seen.add(await at())}
      eq([...seen],[first]);
    });
    await t(lang+': every word on the page is in the app\'s language, after switching units too',async()=>{
      for(const i of [2,0]){await ev(i=>pfUnitPick(i),i);await pg.waitForTimeout(150)}
      const txt=await ev(()=>{const s=document.querySelector('.k-screen').innerText;return s.split('FISKEGRATENG').join('')});
      const stray=lang==='en'?txt.match(/[а-яіїєґ]+/gi):txt.match(/\b(serving|pack|Protein|Fat|Carbs|Time|Full composition|Add at|kcal|From a label)\b/g);
      eq(stray,null,'stray words');
    });
    await t(lang+': no page errors',async()=>{if(P.errors.length)throw new Error(P.errors.join(' | '))});
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
