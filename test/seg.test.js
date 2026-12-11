/* OVERHUMAN — the segmented switch is one component (uiSeg, ui/kit.js)

   What Ivan asked (11 Dec 21:16, on Analytics, Food and Sport): «they must all be pinned while scrolling, glass
   and see-through like the navigation menu! Add icons! Whatever does not fit, make it a slider. Do not squeeze.
   Everything standardised, one size». Before: grey .seg boxes, items sized by their words, squeezed, scrolling
   away with the page.

   Checked in the running app (test/probe.js) on the three switches of the beta (Sport, Food, Analytics), on
   iPhone SE / 13 / Pro Max, in English and Ukrainian:
     1. every item is one size: the same width and height (±1 px), at least 44 px high and --seg-min wide,
        each with its icon, and no name cut;
     2. pinned: the switch is a row of the sticky app bar (one layer, test/sticky-steady.test.js) and does not move when
        the page scrolls;
     3. a slider when the items do not fit: the strip scrolls, the page does not; after a tap on the LAST
        item the live item is fully inside the strip (on SE), the choice is kept (viewOf), and the pill
        stands under it;
     4. the pill slides from the old item (an animation runs) — and with reduce-motion nothing runs;
     5. the live item is the tab bar's pill: its text on the pill keeps 4.5:1, light and dark;
     6. the switch is the kit glass (sticky, backdrop blur);
     7. the lint: the component's strip is no x-scroll finding, and a switch drawn by hand is a 'seg' one.

     node test/seg.test.js                                                                                 */
const {boot}=require('./probe.js');
const {LINT}=require('./layout-lint.test.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m)}

const lin=c=>c<=0.04045?c/12.92:Math.pow((c+0.055)/1.055,2.4);
const lum=rgb=>{const [r,g,b]=rgb.map(v=>lin(v/255));return 0.2126*r+0.7152*g+0.0722*b};
const contrast=(a,b)=>{const x=lum(a),y=lum(b);return(Math.max(x,y)+0.05)/(Math.min(x,y)+0.05)};
const rgb=s=>(s.match(/[\d.]+/g)||[]).slice(0,3).map(Number);

const DEVICES=[['SE',375,667],['13',390,844],['Pro Max',430,932]];
const SWITCHES=[['train','sport.scope'],['food','food.scope'],['prog','stats.scope']];

/* draws a tab of the beta and returns the geometry of its switch */
const draw=(pg,tab)=>pg.evaluate(function(tab){
  ST.settings.newDesign=true;NAV=[];TAB=tab;render();window.scrollTo(0,0);
  const bar=document.querySelector('.appbar .k-segbar'); if(!bar)return null;
  const s=bar.querySelector('.k-segstrip'), b=[...s.querySelectorAll('.k-segrow>button')];
  return{n:b.length,w:b.map(x=>x.getBoundingClientRect().width),h:b.map(x=>x.getBoundingClientRect().height),
    icons:b.filter(x=>x.querySelector('.k-sic svg')).length,
    cut:b.filter(x=>{const l=x.querySelector('.k-slb');return!l||l.scrollWidth>l.clientWidth+0.5||x.scrollWidth>x.clientWidth+0.5}).map(x=>x.textContent),
    min:parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--seg-min')),
    fits:s.scrollWidth<=s.clientWidth+0.5}
},tab);

(async()=>{
  for(const lang of ['en','uk']){
    const P=await boot({lang,seed:'lifter',page:{viewport:{width:375,height:667},deviceScaleFactor:1,isMobile:true,hasTouch:true}});
    if(!P){console.log('SKIP no browser');process.exit(1)}
    const pg=P.page;
    for(const [dev,w,h] of DEVICES){
      await pg.setViewportSize({width:w,height:h});
      for(const [tab,key] of SWITCHES){
        const at=lang+' · '+dev+' · '+key;
        const g=await draw(pg,tab);
        await t(at+': one size — every item the same width and height, ≥ 44 high, ≥ --seg-min wide, an icon each, no name cut',async()=>{
          ok(g,'ASSUMPTION BROKEN: no pinned switch on the tab');
          ok(g.n>=3,g.n+' items');
          ok(Math.max(...g.w)-Math.min(...g.w)<=1,'widths '+g.w.map(Math.round));
          ok(Math.max(...g.h)-Math.min(...g.h)<=1&&Math.min(...g.h)>=44,'heights '+g.h.map(Math.round));
          ok(g.min>=44&&Math.min(...g.w)>=g.min-0.5,'narrower than --seg-min '+g.min+': '+Math.min(...g.w));
          ok(g.icons===g.n,g.icons+' of '+g.n+' items with an icon');
          ok(!g.cut.length,'cut: '+g.cut.join(', '));
        });
        await t(at+': pinned — scrolled down, the switch stays at its place under the header',async()=>{
          const r=await pg.evaluate(function(){
            const bar=document.querySelector('.appbar .k-segbar'), want=bar.getBoundingClientRect().top;
            const max=document.documentElement.scrollHeight-innerHeight;
            if(max<200)document.getElementById('view').insertAdjacentHTML('beforeend','<div id="segpad" style="height:1200px"></div>');
            window.scrollTo(0,600);const y=window.scrollY,got=bar.getBoundingClientRect().top;
            const pad=document.getElementById('segpad');if(pad)pad.remove();window.scrollTo(0,0);
            const ab=document.querySelector('.appbar');
            return{want,got,y,inBar:ab.contains(bar),sticky:getComputedStyle(ab).position}});
          ok(r.y>=590,'ASSUMPTION BROKEN: the page scrolled to '+r.y);
          ok(r.inBar&&r.sticky==='sticky','the switch is not a row of the sticky app bar (P0 12 Dec: a second sticky layer shakes on an iPhone)');
          ok(Math.abs(r.got-r.want)<=0.5,'top '+r.want.toFixed(1)+' → '+r.got.toFixed(1)+' after scrolling '+r.y+' px');
        });
        await t(at+': the live item is fully in view after a tap on the last one; kept; the pill under it; the page never scrolls sideways',async()=>{
          await draw(pg,tab);
          const r0=await pg.evaluate(function(key){
            const s=document.querySelector('.appbar .k-segstrip'), b=[...s.querySelectorAll('.k-segrow>button')];
            const last=b[b.length-1];const v=(last.getAttribute('onclick').match(/scopeSet\('[^']+','(\w+)'/)||[])[1];
            last.click();return{v,key}},key);
          await pg.waitForTimeout(700);
          const r=await pg.evaluate(function(a){
            const s=document.querySelector('.appbar .k-segstrip'), on=s.querySelector('.k-segrow>button[aria-selected="true"]');
            const sr=s.getBoundingClientRect(), or=on.getBoundingClientRect(), pr=s.querySelector('.k-segpill').getBoundingClientRect();
            return{stored:viewOf(a.key,null),last:on===s.querySelector('.k-segrow>button:last-child'),
              l:or.left-sr.left,r:sr.right-or.right,pill:Math.abs(pr.left-or.left)+Math.abs(pr.width-or.width),
              page:document.documentElement.scrollWidth-innerWidth,moving:s.classList.contains('moving')}},r0);
          ok(r.stored===r0.v,'kept '+r.stored+', chose '+r0.v);
          ok(r.last,'the last item is not the live one');
          ok(r.l>=-0.5&&r.r>=-0.5,'live item out of the strip: '+r.l.toFixed(1)+' / '+r.r.toFixed(1)+' px');
          ok(r.pill<=1,'the pill is off its item by '+r.pill.toFixed(1)+' px');
          ok(!r.moving,'still marked moving after the slide');
          ok(r.page<=0,'the page scrolls sideways by '+r.page+' px');
        });
      }
    }
    /* Motion: the pill slides from the old item; with reduce-motion nothing runs. */
    await pg.setViewportSize({width:390,height:844});
    for(const calm of [false,true]){
      await pg.emulateMedia({reducedMotion:calm?'reduce':'no-preference'});
      await t(lang+': '+(calm?'reduce-motion: the pill stands in its new place, nothing animates':'the pill slides from the old item to the new one'),async()=>{
        await pg.evaluate(function(){viewSet('stats.scope','all')});await draw(pg,'prog');
        const n=await pg.evaluate(function(){
          document.querySelectorAll('.appbar .k-segrow>button')[2].click();
          const p=document.querySelector('.appbar .k-segpill'),s=document.querySelector('.appbar .k-segstrip');
          return p.getAnimations().length+(s.getAnimations?s.getAnimations().length:0)});
        ok(calm?n===0:n>0,n+' animations');
      });
    }
    await pg.emulateMedia({reducedMotion:'no-preference'});
    for(const th of ['light','dark']){
      await t(lang+' · '+th+': the live item is the tab bar\'s pill — its name keeps 4.5:1 on it; the switch is the kit glass',async()=>{
        await pg.emulateMedia({colorScheme:th});
        const r=await pg.evaluate(function(th){ST.settings.theme=th;applyTheme();ST.settings.newDesign=true;NAV=[];TAB='food';render();
          const bar=document.querySelector('.appbar .k-segbar'),on=bar.querySelector('[aria-selected="true"]'),p=bar.querySelector('.k-segpill');
          const cs=getComputedStyle(bar);
          return{bg:getComputedStyle(on).backgroundColor,fg:getComputedStyle(on).color,pill:getComputedStyle(p).backgroundColor,glass:bar.classList.contains('k-glass'),
            pos:cs.position,bf:cs.backdropFilter||cs.webkitBackdropFilter}},th);
        const c=contrast(rgb(r.fg),rgb(r.bg));
        ok(c>=4.5,th+': '+c.toFixed(2)+':1 ('+r.fg+' on '+r.bg+')');
        ok(r.pill===r.bg,'the sliding pill '+r.pill+' is not the live item\'s '+r.bg);
        ok(r.glass&&/blur/.test(r.bf),'glass '+r.glass+', '+r.bf);
      });
    }
    await t(lang+': the lint — the component\'s strip is no x-scroll finding; a switch drawn by hand is a \'seg\' finding',async()=>{
      await pg.addScriptTag({content:'window.__LINT='+LINT.toString()});
      const r=await pg.evaluate(function(){ST.settings.newDesign=true;NAV=[];TAB='prog';render();
        const hs='.fselacts,.dashrow,.hstrip,.dots,.weeks,.vcscroll,.chartbox,.exreps,.daystrip,.favrow,.recslides,.k-segstrip';
        document.getElementById('view').insertAdjacentHTML('afterbegin','<div id="plainseg">'+uiSeg({id:'lintp',items:[['a','Overall','overall'],['b','Gym','gym'],['c','Bike','bike'],['d','Run','run'],['e','Swim','swim'],['f','Other','other']],cur:'f',label:'x',act:'void({v})'})+'</div>');segSettle();
        const mine=window.__LINT({root:'#plainseg',hscroll:hs,layers:'#view,main'}).map(x=>x.c+' '+x.s);document.getElementById('plainseg').remove();
        document.getElementById('view').insertAdjacentHTML('beforeend','<div class="seg" id="handseg"><button type="button">One</button><button type="button">Two</button></div>');
        const hand=window.__LINT({root:'#view',hscroll:hs,layers:'#view,main'}).filter(x=>x.c==='seg').map(x=>x.s);
        document.getElementById('handseg').remove();return{mine,hand}});
      ok(!r.mine.length,'the component itself (plain form, six items in a slider): '+r.mine.join('; '));
      ok(r.hand.some(s=>/handseg/.test(s)),'a hand-drawn switch passed the lint: '+r.hand.join('; '));
    });
    if(P.errors.length){fail++;console.log('FAIL page errors: '+P.errors.slice(0,3).join(' | '))}
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
