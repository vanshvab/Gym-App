/* OVERHUMAN — the segmented switch is one component (uiSeg, ui/kit.js)

   What Ivan asked (11 Dec 21:16, on Analytics, Food and Sport): «they must all be pinned while scrolling, glass
   and see-through like the navigation menu! Add icons! Whatever does not fit, make it a slider. Do not squeeze.
   Everything standardised, one size». Before: grey .seg boxes, items sized by their words, squeezed, scrolling
   away with the page.

   Checked in the running app (test/probe.js) on the three switches of the beta (Sport, Food, Analytics), on
   iPhone SE / 13 / Pro Max, in English and Ukrainian:
     1. every item is one height, at least 44 × 44 px, each with its icon, and no name cut; and the space from the
        end of one name to the next icon is the same between every two neighbours (±1 px), the sports with long
        names included. Until 22 Dec this asked for one WIDTH, which is what made the gaps differ; Ivan: «відстань
        між велосипедом і плаванням чи плаванням і хайком дуже різні… вони не однорідні»;
     2. pinned: the switch is a row of the sticky app bar (one layer, test/sticky-steady.test.js) and does not move when
        the page scrolls;
     3. a slider when the items do not fit: the strip scrolls, the page does not; after a tap on the LAST
        item the live item is fully inside the strip (on SE), the choice is kept (viewOf), and the pill
        stands under it;
     4. the pill slides from the old item (an animation runs) — and with reduce-motion nothing runs;
     5. the live item is the tab bar's pill: its text on the pill keeps 4.5:1, light and dark;
     6. the switch is the kit glass (sticky, backdrop blur);
     7. the lint: the component's strip is no x-scroll finding, and a switch drawn by hand is a 'seg' one;
     8. the live mode stands out in colour (Ivan, 21 Dec: «вони візуально непримітні… незрозуміло, що виділено»;
        variant B, then «Running Red… Swimming Blue» and Bike green): in Slate and Sport the live item is tinted
        in its mode's hue with a ring of it, each sport its own hue; the name keeps 4.5:1 on the pill and every
        icon 3:1 on the page, dark and light; Classic keeps its plain pill, as its tab bar does;
     9. a tap on a mode slides the page as a tab change does (ui/transition.js), the header with the switch
        stays; with reduce-motion the page only fades.

    10. the sports' switch shows three sports whole and never more than four, at every place it can be slid to (22 Dec).
    11. a tap leaves the strip where it was slid, on a tab whose own header is hidden too (24 Dec).

     node test/seg.test.js                                                                                 */
const {boot}=require('./probe.js');
const {LINT,CREW_SCREENS,CREW_OFF}=require('./layout-lint.test.js');
const CREW=CREW_SCREENS.find(s=>s.id==='crew-feed').go+';render()';
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m)}

const lin=c=>c<=0.04045?c/12.92:Math.pow((c+0.055)/1.055,2.4);
const lum=rgb=>{const [r,g,b]=rgb.map(v=>lin(v/255));return 0.2126*r+0.7152*g+0.0722*b};
const contrast=(a,b)=>{const x=lum(a),y=lum(b);return(Math.max(x,y)+0.05)/(Math.min(x,y)+0.05)};
/* rgb(…) as 0–255, or color(srgb …) — what a color-mix() computes to — as 0–1 */
const rgb=s=>{const n=(s.match(/[\d.]+/g)||[]).slice(0,3).map(Number);return /^color\(srgb/.test(s)?n.map(v=>v*255):n};

const DEVICES=[['SE',375,667],['13',390,844],['Pro Max',430,932]];
const SWITCHES=[['train','sport.scope'],['food','food.scope'],['prog','stats.scope']];

/* The space a person sees between neighbours: from the last ink box of one item (its name) to the first of the
   next (its icon, or its name where the switch has no icons). */
const GAPS=function(strip){
  const b=[...strip.querySelectorAll('.k-segrow>button')].map(function(e){const g=document.createRange();g.selectNodeContents(e.querySelector('.k-slb'));
    const l=g.getBoundingClientRect(), i=e.querySelector('.k-sic svg');return[i?i.getBoundingClientRect().left:l.left,l.right]});
  return b.slice(1).map((x,i)=>x[0]-b[i][1]);
};

/* draws a tab of the beta and returns the geometry of its switch */
const draw=(pg,tab)=>pg.evaluate(function(tab){
  ST.settings.newDesign=true;NAV=[];TAB=tab;render();window.scrollTo(0,0);
  const bar=document.querySelector('.appbar .k-segbar'); if(!bar)return null;
  const s=bar.querySelector('.k-segstrip'), b=[...s.querySelectorAll('.k-segrow>button')];
  return{n:b.length,w:b.map(x=>x.getBoundingClientRect().width),h:b.map(x=>x.getBoundingClientRect().height),
    icons:b.filter(x=>x.querySelector('.k-sic svg')).length,
    cut:b.filter(x=>{const l=x.querySelector('.k-slb');return!l||l.scrollWidth>l.clientWidth+0.5||x.scrollWidth>x.clientWidth+0.5}).map(x=>x.textContent),
    gaps:GAPS(s),
    fits:s.scrollWidth<=s.clientWidth+0.5}
},tab);

(async()=>{
  for(const lang of ['en','uk']){
    const P=await boot({lang,seed:'lifter',page:{viewport:{width:375,height:667},deviceScaleFactor:1,isMobile:true,hasTouch:true}});
    if(!P){console.log('SKIP no browser');process.exit(1)}
    const pg=P.page;await pg.addScriptTag({content:'window.GAPS='+GAPS.toString()});
    for(const [dev,w,h] of DEVICES){
      await pg.setViewportSize({width:w,height:h});
      for(const [tab,key] of SWITCHES){
        const at=lang+' · '+dev+' · '+key;
        const g=await draw(pg,tab);
        await t(at+': even — one gap between every two neighbours, one height, ≥ 44 × 44, an icon each, no name cut',async()=>{
          ok(g,'ASSUMPTION BROKEN: no pinned switch on the tab');
          ok(g.n>=3,g.n+' items');
          ok(g.gaps.length===g.n-1&&Math.max(...g.gaps)-Math.min(...g.gaps)<=1,'gaps '+g.gaps.map(x=>x.toFixed(1)));
          ok(Math.max(...g.h)-Math.min(...g.h)<=1&&Math.min(...g.h)>=44,'heights '+g.h.map(Math.round));
          ok(Math.min(...g.w)>=44,'narrower than 44: '+Math.min(...g.w));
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
    /* Ivan, 22 Dec, of the sports' switch: «робив би, щоб було 3 чи 4 видно, не більше. На один екран. Зараз їх забагато
       там». In view = any of an item's icon or name inside the strip. Counted at every place the strip can be slid to. */
    for(const [dev,w,h] of DEVICES)await t(lang+' · '+dev+': three sports stand whole, never more than four in view, however far the strip is slid; the rest are a slide away',async()=>{
      await pg.setViewportSize({width:w,height:h});
      const r=await pg.evaluate(async function(){
        const out=[], see=function(s){const r=s.getBoundingClientRect();let whole=0,any=0;s.querySelectorAll('.k-segrow>button').forEach(function(b){
          const l=b.firstElementChild.getBoundingClientRect().left,q=b.lastElementChild.getBoundingClientRect().right;
          if(l>=r.left-.5&&q<=r.right+.5)whole++;if(q>r.left+1&&l<r.right-1)any++});return[whole,any]};
        for(const m of [null,'bike,run,swim','swim,bike,run,walk,yoga','bike,run,swim,hike,snow,meditate,padel,tabletennis,other']){
          if(m)ST.settings.sportModes=m;else delete ST.settings.sportModes;
          viewSet('sport.scope','gym');NAV=[];TAB='train';render();
          const s=document.querySelector('.appbar .k-segstrip'), want=sportScopes(), b=[...s.querySelectorAll('.k-segrow>button')], o={m:m||'default',n:b.length,order:b.map(x=>x.dataset.v).join()===want.join(),
            start:see(s),min:9,max:0,tap:Math.min(...b.map(x=>Math.min(x.offsetWidth,x.offsetHeight))),font:parseFloat(getComputedStyle(b[0]).fontSize)};
          s.style.scrollSnapType='none';
          for(let x=0;;x+=4){s.scrollLeft=x;const c=see(s)[1];o.min=Math.min(o.min,c);o.max=Math.max(o.max,c);if(x>=s.scrollWidth-s.clientWidth)break}
          s.style.scrollSnapType='';
          b[b.length-1].click();await new Promise(q=>setTimeout(q,600));
          const s2=document.querySelector('.appbar .k-segstrip'), r=s2.getBoundingClientRect(), on=s2.querySelector('[aria-selected="true"]').getBoundingClientRect();
          o.last=on.left>=r.left-.5&&on.right<=r.right+.5&&viewOf('sport.scope',null)===want[want.length-1];o.page=document.documentElement.scrollWidth-innerWidth;out.push(o);
        }
        delete ST.settings.sportModes;viewSet('sport.scope','gym');NAV=[];render();return out});
      r.forEach(function(o){const j=JSON.stringify(o);ok(o.n>=4,'ASSUMPTION BROKEN: '+j);ok(o.max<=4,'more than four in view: '+j);ok(o.min>=3&&o.start[0]===3,'fewer than three: '+j);
        ok(o.order,'not every sport, or not in the order kept: '+j);ok(o.tap>=44&&o.font>=15&&o.last&&o.page<=0,j)});
    });
    /* Every pinned switch, on the two widths of his phones, with his kind of modes, at both ends of the strip. */
    for(const w of [393,402])await t(lang+' · '+w+': every pinned switch has one gap between all its neighbours, long names included',async()=>{
      await pg.setViewportSize({width:w,height:874});
      await pg.evaluate(function(){ST.settings.sportModes='bike,run,swim,hike,snow,meditate,padel,tabletennis,other';save()});
      const bad=[], see=(at,g)=>{if(Math.max(...g)-Math.min(...g)>1||Math.min(...g)<12)bad.push(at+': '+g.map(x=>x.toFixed(1)).join(' '))};
      for(const [tab,key] of SWITCHES)for(const end of [false,true]){
        await draw(pg,tab);
        const g=await pg.evaluate(function(end){const s=document.querySelector('.appbar .k-segstrip');s.scrollLeft=end?s.scrollWidth:0;return GAPS(s)},end);
        ok(g.length>=2,'ASSUMPTION BROKEN: no neighbours in '+key);see(key+(end?' at the end':''),g);
      }
      await pg.evaluate(CREW);
      const c=await pg.evaluate(()=>{const s=document.querySelector('.appbar .k-segstrip');return s&&GAPS(s)});
      await pg.evaluate(CREW_OFF);
      await pg.evaluate(function(){delete ST.settings.sportModes;NAV=[];save()});
      ok(c&&c.length===3,'ASSUMPTION BROKEN: Friends is not showing its switch');see('Friends',c);
      ok(!bad.length,bad.join(' | '));
    });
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
        /* the pill changes its width on the way: it leaves with the old item's size */
        if(!calm){const p=await pg.evaluate(function(){viewSet('stats.scope','all');NAV=[];TAB='prog';render();
          document.querySelectorAll('.appbar .k-segrow>button')[2].click();
          const s=document.querySelector('.appbar .k-segstrip'),p=s.querySelector('.k-segpill'),a=p.getAnimations()[0],b=s.querySelectorAll('.k-segrow>button');
          a.pause();a.currentTime=0;const r=p.getBoundingClientRect(),f=b[0].getBoundingClientRect();a.finish();return[r.left-f.left,r.width-f.width]});
          ok(Math.abs(p[0])<=1&&Math.abs(p[1])<=1,'the pill starts '+p[0].toFixed(1)+' px off the old item and '+p[1].toFixed(1)+' px off its width')}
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
    /* 8. The live mode stands out in its own hue (variant B), in every palette and theme. */
    const HUE={gym:'--acc-train',bike:'--mode-bike',run:'--mode-run',swim:'--mode-swim',other:'--mode-other',log:'--mode-food',strategy:'--mode-food',recipes:'--mode-food',all:'--acc-stats'};
    for(const pal of ['slate','sport','classic'])for(const th of ['dark','light']){
      await t(lang+' · '+pal+' · '+th+': the live mode is tinted in its own hue, ringed on Food only; the name 4.5:1 on it, every icon 3:1 on the page',async()=>{
        await pg.emulateMedia({colorScheme:th});
        const rows=await pg.evaluate(function(a){ST.settings.theme=a.th;applyTheme();document.documentElement.setAttribute('data-pal',a.pal);
          const out=[];
          for(const [tab,key,vals] of [['train','sport.scope',['gym','bike','run','swim','other']],['food','food.scope',['log','strategy','recipes']],['prog','stats.scope',['all']]])
            for(const v of vals){viewSet(key,v);ST.settings.newDesign=true;NAV=[];TAB=tab;render();
              const bar=document.querySelector('.appbar .k-segbar'),on=bar.querySelector('[aria-selected="true"]'),cs=getComputedStyle(on),rs=getComputedStyle(document.documentElement);
              const hue=document.createElement('i');hue.style.color='var('+a.HUE[v]+')';bar.appendChild(hue);const hc=getComputedStyle(hue).color;hue.remove();
              out.push({v,fg:cs.color,bg:cs.backgroundColor,ring:cs.boxShadow,icon:getComputedStyle(on.querySelector('.k-sic')).color,hue:hc,page:rs.getPropertyValue('--bg').trim(),
                icons:[...bar.querySelectorAll('.k-sic')].map(x=>getComputedStyle(x).color),pill:getComputedStyle(bar.querySelector('.k-segpill')).backgroundColor})}
          document.documentElement.removeAttribute('data-pal');return out},{th,pal,HUE});
        const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
        for(const r of rows){
          const c=contrast(rgb(r.fg),rgb(r.bg));
          ok(c>=4.5,r.v+': the name '+c.toFixed(2)+':1 on its pill ('+r.fg+' on '+r.bg+')');
          ok(r.pill===r.bg,r.v+': the sliding pill '+r.pill+' is not the live item\'s '+r.bg);
          if(pal==='classic')continue;
          /* Other is neutral grey by Ivan's palette of 22 Dec; its ring and icon still say it is on. */
          const bg=rgb(r.bg), chroma=Math.max(...bg)-Math.min(...bg);
          if(r.v!=='other')ok(chroma>=8,r.v+': the live pill is grey ('+r.bg+') — it does not say which mode is on');
          /* the sports' switch lost its ring (Ivan, 22 Dec, of the picture with the mannequins); Food's keeps it */
          if(['log','strategy','recipes'].indexOf(r.v)>=0)ok(r.ring.indexOf(r.hue)>=0,r.v+': no ring of the mode\'s hue '+r.hue+' (box-shadow '+r.ring+')');
          else ok(r.ring==='none'||/^rgba\(0, 0, 0, 0\)/.test(r.ring),r.v+': the live sport is outlined (box-shadow '+r.ring+')');
          ok(r.icon===r.hue,r.v+': the live icon '+r.icon+' is not the mode\'s hue '+r.hue);
          const ic=contrast(rgb(r.icon),rgb(r.bg));
          ok(ic>=3,r.v+': the icon '+ic.toFixed(2)+':1 on its pill');
          r.icons.forEach(function(x){const k=contrast(rgb(x),hex(r.page));ok(k>=3,r.v+': an icon '+x+' '+k.toFixed(2)+':1 on the page')});
        }
        if(pal!=='classic'){const sp=rows.filter(r=>['gym','bike','run','swim','other'].indexOf(r.v)>=0).map(r=>r.hue);
          ok(new Set(sp).size===sp.length,'two sports share a hue: '+sp.join(', '))}
      });
    }
    await pg.emulateMedia({colorScheme:'dark'});
    await pg.evaluate(function(){ST.settings.theme='dark';applyTheme()});
    /* 9. The page slides between modes as between tabs; the header holding the switch stays. */
    for(const calm of [false,true]){
      await pg.emulateMedia({reducedMotion:calm?'reduce':'no-preference'});
      await t(lang+': '+(calm?'reduce-motion: a mode tap only fades the page in, nothing slides':'a mode tap slides the page in from the side the pill moved to; the header stays'),async()=>{
        await pg.evaluate(function(){viewSet('sport.scope','gym');ST.settings.newDesign=true;NAV=[];TAB='train';render();window.scrollTo(0,0)});
        const r=await pg.evaluate(function(){
          document.querySelector('.appbar .k-segrow>button[data-i="2"]').click();
          const v=document.getElementById('view'), kf=v.getAnimations().map(a=>a.effect.getKeyframes()), head=document.querySelector('header.appbar');
          const out={ghost:!!document.querySelector('main.nt-ghost'),ghostHead:!!document.querySelector('main.nt-ghost header'),
            first:kf.length?JSON.stringify(kf[0][0]):'',head:head.getAnimations().filter(a=>!a.effect.target.closest('.k-segstrip')).length,
            kept:viewOf('sport.scope','gym')};
          document.getAnimations().forEach(a=>{try{a.finish()}catch(e){}});return out});
        ok(r.kept==='run','the tap did not choose Run: '+r.kept);
        ok(r.head===0,'the header with the switch moved ('+r.head+' animations)');
        if(calm){ok(!r.ghost&&/opacity/.test(r.first)&&!/translate/.test(r.first),'reduce-motion: '+r.first+' ghost '+r.ghost)}
        else{ok(r.ghost&&!r.ghostHead,'the old page does not leave as a layer of its own (ghost '+r.ghost+', header copied '+r.ghostHead+')');
          ok(/translate3d\(100%/.test(r.first),'the new page does not come in from the right: '+r.first)}
      });
    }
    await pg.emulateMedia({reducedMotion:'no-preference'});
    /* 11. Ivan's recording, 24 Dec («Зламалось»): on Analytics every tap threw the strip of sports back to the first
       one and slid it in again. Read frame by frame: from where it was slid to where it ends, never outside the two. */
    await t(lang+': Analytics: a tap on a sport does not throw the strip back to its start, and the last one is not left under the fade',async()=>{
      await pg.setViewportSize({width:390,height:844});
      await pg.evaluate(function(){['ski','bike','run','swim','hike'].forEach(function(k,q){for(let i=0;i<4;i++)ST.activities.push({id:'segt'+q+i,date:addDays(today(),-(q+i*6)),type:k,name:k,dur:50})});
        save();ST.settings.newDesign=true;NAV=[];TAB='prog';viewSet('stats.scope','all');render();window.scrollTo(0,0)});
      const n=await pg.$$eval('.appbar .k-segrow>button',b=>b.length);
      ok(n>=6,'the strip holds only '+n+' items: nothing to slide');
      for(const i of [n-2,n-3,n-1,n-2,n-1]){
        const r=await pg.evaluate(async function(i){
          const S=function(){return document.querySelector('.appbar .k-segstrip')}, s0=S(), b=s0.querySelector('button[data-i="'+i+'"]');
          s0.scrollLeft=b.offsetLeft+b.offsetWidth-s0.clientWidth+6;   // slid by a finger until the item is whole
          await new Promise(requestAnimationFrame);
          const from=S().scrollLeft, xs=[]; b.click();
          const t0=performance.now();while(performance.now()-t0<900){await new Promise(requestAnimationFrame);xs.push(S().scrollLeft)}
          const s=S(), on=s.querySelector('[aria-selected="true"]');
          return{from,end:s.scrollLeft,min:Math.min.apply(null,xs),max:Math.max.apply(null,xs),on:+on.dataset.i,frames:xs.length,
            fade:s.classList.contains('fr'),last:s.scrollLeft+s.clientWidth>=s.scrollWidth-1}},i);
        ok(r.on===i&&r.frames>5&&r.from>40,'the tap was not measured: '+JSON.stringify(r));
        ok(r.min>=Math.min(r.from,r.end)-2&&r.max<=Math.max(r.from,r.end)+2,'item '+i+': the strip jumped '+JSON.stringify(r));
        if(i===n-1)ok(r.last&&!r.fade,'the last item stands under the fade: '+JSON.stringify(r));
      }
    });
    /* 12. Ivan's recording, 25 Dec, the partner page («Так це не повинно працювати та стрибати»): a switch that stands in
       the page threw the page up or down on every tap, the strip came back to its start and slid in again, and the
       chosen name was dark on the dark strip until the pill reached it. Every frame of a tap is read. */
    await t(lang+': partner page: a tap on the switch moves neither the page nor the switch, the strip starts from where it stood, and the chosen name is never gone',async()=>{
      await pg.evaluate(function(){NAV=[];TAB='me';render();go('partner');viewSet('partner.kind','shop');render();window.scrollTo(0,110)});
      await pg.waitForTimeout(500);
      for(const k of ['gym','shop','gym','coach','food','coach','work','blog']){
        const r=await pg.evaluate(async function(k){
          const S=function(){return document.getElementById('seg-partner_kind')}, y0=window.scrollY, s0=S(), top0=s0.getBoundingClientRect().top;
          const b=s0.querySelector('button[data-v="'+k+'"]');b.scrollIntoView({block:'nearest',inline:'center'});await new Promise(requestAnimationFrame);
          const old=s0.querySelector('[aria-selected=true]'), L=function(s,v){return s.querySelector('button[data-v="'+v+'"]').getBoundingClientRect().left}, was=old.dataset.v, from=L(s0,was);
          const o={y:0,top:0,frames:0,jump:0,lost:0};const pics=Array.from(document.querySelectorAll('#view .pt-wide img'));b.click();o.pics=pics.length;o.anew=pics.filter(function(i){return!i.isConnected}).length;const first=L(S(),was);o.jump=Math.abs(first-from);
          const t0=performance.now();
          while(performance.now()-t0<700){await new Promise(requestAnimationFrame);const s=S(), on=s.querySelector('[aria-selected=true]'), ink=s.querySelector('.k-segink');
            o.frames++;o.y=Math.max(o.y,Math.abs(window.scrollY-y0));o.top=Math.max(o.top,Math.abs(s.getBoundingClientRect().top-top0));
            const c=getComputedStyle(on);
            /* on its own pill the name is the page's colour; without one under it, it must be the text's */
            if(c.backgroundColor==='rgba(0, 0, 0, 0)'&&(!ink||c.color!==getComputedStyle(old.isConnected?old:s.querySelector('button:not([aria-selected=true])')).color))o.lost++}
          o.chosen=viewOf('partner.kind');o.start=y0;return o},k);
        ok(r.chosen===k&&r.frames>5&&r.start>50,'the tap was not measured: '+JSON.stringify(r));
        ok(r.y<1&&r.top<1,k+': the page moved by '+r.y+' px, the switch by '+r.top);
        ok(r.jump<3,k+': the strip jumped by '+r.jump+' px at the tap');
        ok(r.pics>2&&r.anew===0,k+': '+r.anew+' of '+r.pics+' pictures the choice does not touch were drawn anew');
        ok(r.lost===0,k+': the chosen name could not be read for '+r.lost+' frames');
      }
      ok(await pg.evaluate(function(){return document.querySelectorAll('.k-segink').length})===0,'the dark copy of the names stays after the slide');
    });
    if(P.errors.length){fail++;console.log('FAIL page errors: '+P.errors.slice(0,3).join(' | '))}
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
