/* OVERHUMAN — "the grams do not fit in the field"

   Ivan, 14 Dec (iPhone screen recording, English, light): «Грами не влазять в
   поле». In the food page's amount field the grams after the unit,
   "serving · 100 g" and "pack · 400 g", were drawn with the tail of the "g"
   cut off: the grams' span had line-height 1 and inherited overflow:hidden
   from the unit's ellipsis rule (.pfusfx span), so whatever of a glyph hangs
   below a 1-em line box was clipped. Chromium cuts 1 px of the "g"; iOS cut
   the whole descender.

   What is held: every piece of text in the bar — the amount, the unit, the
   grams, Add — is drawn whole inside every box that clips it. The ink is the
   glyphs' own bounds (canvas measureText at the element's font, from its
   baseline), never the box the text sits in, which is the thing that was
   wrong. iPhone SE / 13 / Pro Max, English and Ukrainian, a food with a
   serving and a pack (real Open Food Facts reply 4260686521343: serving
   140 g, pack 400 g).

     node test/food-bar-grams-whole.test.js
*/
const {boot,must}=require('./probe.js');
const RAW=require('./fixtures/real/off-products.json')['4260686521343'];
let pass=0,fail=0;
function t(n,c,why){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(why?': '+why:''))}}
const PHONES={'iPhone SE':{width:375,height:667},'iPhone 13':{width:390,height:844},'iPhone 15 Pro Max':{width:430,height:932}};

(async()=>{
  for(const lang of ['en','uk']){
    let P;
    try{P=await boot({lang,seed:'lifter',clockRun:'2026-12-14T08:00:00',page:{viewport:PHONES['iPhone 13'],hasTouch:true,isMobile:true,deviceScaleFactor:2}})}
    catch(e){console.log('boot failed: '+e.message);P=null}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    const pg=P.page, ev=(f,a)=>pg.evaluate(f,a);
    for(const ph of Object.keys(PHONES)){
      await pg.setViewportSize(PHONES[ph]);
      await ev(r=>{ST.food.log=[];save();if(SHEET)closeSheet();NAV=[];setTab('food');render();
        FMEAL=null;FMEALT=null;FHOUR=null;openPortion(offFood(r))},RAW);
      await pg.waitForTimeout(300);await P.settled();
      must(await ev(()=>!!document.querySelector('.k-bar #pf_ub #pf_geq')),'the food page with its unit button is drawn');
      for(const unit of [1,2]){
        await ev(i=>pfPickUnit(i),unit);await pg.waitForTimeout(60);
        const r=await ev(()=>{
          const cv=document.createElement('canvas').getContext('2d'), bad=[];
          const texts=[...document.querySelectorAll('.k-bar *')].filter(e=>[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()));
          const clip=e=>{const out=[];for(let p=e;p&&p!==document.body;p=p.parentElement){const c=getComputedStyle(p);
            if(c.overflowY!=='visible'||c.overflowX!=='visible')out.push(p)}return out};
          for(const e of texts){
            const c=getComputedStyle(e), s=[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim();
            cv.font=c.fontStyle+' '+c.fontWeight+' '+c.fontSize+' '+c.fontFamily;
            const m=cv.measureText(s);
            const z=document.createElement('span');z.style.cssText='display:inline-block;width:0;height:0;vertical-align:baseline';
            e.appendChild(z);const base=z.getBoundingClientRect().top;z.remove();
            const top=base-m.actualBoundingBoxAscent, bottom=base+m.actualBoundingBoxDescent;
            for(const p of clip(e)){const b=p.getBoundingClientRect();
              const cut=Math.max(0,b.top-top,bottom-b.bottom);
              if(cut>0.25)bad.push(JSON.stringify(s)+' cut '+cut.toFixed(1)+' px by '+(p.id?'#'+p.id:p.tagName.toLowerCase()+'.'+[...p.classList].join('.')))}
          }
          return{geq:document.querySelector('#pf_geq').textContent,n:texts.length,bad}});
        must(r.n>=3&&/\d/.test(r.geq),'the bar carries its unit, grams and Add ('+r.n+' texts, grams '+JSON.stringify(r.geq)+')');
        t(ph+', '+lang+', unit '+unit+' ('+r.geq.trim()+'): the grams and every other text in the amount bar are drawn whole, nothing clipped',
          !r.bad.length,r.bad.join('; '));
      }
    }
    if(!P.clean())t(lang+': no page errors',false,P.errors.join(' | '));
    await P.browser.close().catch(()=>{});
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log(e.stack||e);console.log('\n0 passed, 1 failed');process.exit(1)});
