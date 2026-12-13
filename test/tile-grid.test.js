/* OVERHUMAN — the tile grid (uiTileGrid / uiTile, ui/kit.js)

   Ivan, 13 Dec 21:41, with a reference screen (Activity 10.6k steps, Distance 5.2 km, Calories 326 kcal, Weekly goal
   75 % with mini bars): «some data should be shown like this, in several tiles, to save space and open on tap».

   The grid is drawn in the running app (test/probe.js) from the lifter fixture's real records (test/tile-demo.js:
   the weight and its pace, workouts per day this week, plus a tile in each state), on iPhone SE / 13 / Pro Max,
   English (the main language) and Ukrainian, light and dark:
     1. one size: every 1×1 tile is --tile-h high and half the width less the gap; a wide tile spans the row,
        a tall one two rows and the gap; loading, no data and failed take exactly the figure's place;
     2. the layout lint and the accessibility lint find nothing in the grid (spill, clip, taps, centring, contrast,
        names) — each tile is one button of at least 44 px with a name that says title, figure and line;
     3. the numbers: the weight tile shows the newest weigh-in, and its line the pace from weightPace() with a real
        minus (U+2212), never a hyphen; the workouts tile counts this week's sessions and its seven bars stand in
        proportion to each day's count, worked out here from ST.sessions; a tile with no data draws no picture;
     4. a tap on a tile runs its own go; the whole tile is the tap;
     5. with reduce-motion the loading shimmer does not move.

     node test/tile-grid.test.js                                                                         */
const path=require('path');
const {boot}=require('./probe.js');
const {LINT}=require('./layout-lint.test.js');
const {A11Y}=require('./a11y-lint.test.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m)}
const DEV=[['SE',375,667],['13',390,844],['Pro Max',430,932]];
const draw=(pg,th)=>pg.evaluate(function(th){ST.settings.theme=th;applyTheme();ST.settings.newDesign=true;NAV=[];TAB='health';render();window.scrollTo(0,0);
  document.getElementById('view').innerHTML='<div id="tgwrap">'+tileDemo()+'</div>'},th);

(async()=>{
  for(const lang of ['en','uk']){
    const P=await boot({lang,seed:'lifter',page:{viewport:{width:375,height:667},deviceScaleFactor:1,isMobile:true,hasTouch:true}});
    if(!P){console.log('SKIP no browser');process.exit(1)}
    const pg=P.page;
    await pg.addScriptTag({path:path.join(__dirname,'tile-demo.js')});
    await pg.addScriptTag({content:'window.__LINT='+LINT.toString()+';window.__A11Y='+A11Y.toString()});
    for(const [dev,w,h] of DEV){
      await pg.setViewportSize({width:w,height:h});
      for(const th of ['light','dark']){
        await pg.emulateMedia({colorScheme:th});await draw(pg,th);
        const at=lang+' · '+dev+' · '+th;
        if(th==='light')await t(at+': one size — 1×1 tiles at --tile-h, half the width; wide spans the row, tall two rows; every state in the same place',async()=>{
          const r=await pg.evaluate(function(){
            const g=document.querySelector('.k-tgrid'), cs=getComputedStyle(g), gap=parseFloat(cs.columnGap), gw=g.getBoundingClientRect().width;
            const th=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tile-h'))||0;
            const probe=document.createElement('div');probe.style.height='var(--tile-h)';document.body.appendChild(probe);const H=probe.getBoundingClientRect().height;probe.remove();
            const R=id=>document.querySelector('[data-metric="'+id+'"]').getBoundingClientRect();
            return{H,gap,gw,one:['weight','workouts','water','load','err'].map(id=>({id,w:R(id).width,h:R(id).height})),wide:R('wide'),tall:R('tall')}});
          ok(r.H>100,'ASSUMPTION BROKEN: --tile-h '+r.H);
          const half=(r.gw-r.gap)/2;
          r.one.forEach(x=>{ok(Math.abs(x.h-r.H)<=0.5,x.id+' height '+x.h.toFixed(1)+' ≠ '+r.H);ok(Math.abs(x.w-half)<=0.5,x.id+' width '+x.w.toFixed(1)+' ≠ '+half.toFixed(1))});
          ok(Math.abs(r.wide.width-r.gw)<=0.5&&Math.abs(r.wide.height-r.H)<=0.5,'wide '+r.wide.width+'×'+r.wide.height);
          ok(Math.abs(r.tall.height-(2*r.H+r.gap))<=0.5&&Math.abs(r.tall.width-half)<=0.5,'tall '+r.tall.width+'×'+r.tall.height);
        });
        await t(at+': the layout and accessibility lints find nothing in the grid; each tile is one named button ≥ 44 px',async()=>{
          const r=await pg.evaluate(function(){
            const hs='.fselacts,.dashrow,.hstrip,.dots,.weeks,.vcscroll,.chartbox,.exreps,.daystrip,.favrow,.recslides,.k-segstrip';
            const lint=window.__LINT({root:'#tgwrap',hscroll:hs,layers:'#view,main'}).map(x=>x.c+' '+x.s+' '+x.d);
            const a11y=window.__A11Y({root:'#tgwrap'}).map(x=>x.c+' '+x.s+' '+(x.d||''));
            const tiles=[...document.querySelectorAll('.k-tgrid>button.k-tl')].map(b=>({n:b.getAttribute('aria-label')||'',h:b.getBoundingClientRect().height,inner:b.querySelectorAll('button,a').length}));
            return{lint,a11y,tiles}});
          ok(!r.lint.length,'layout: '+r.lint.join('; '));
          ok(!r.a11y.length,'a11y: '+r.a11y.join('; '));
          ok(r.tiles.length===6,'ASSUMPTION BROKEN: '+r.tiles.length+' tappable tiles');
          r.tiles.forEach(x=>{ok(x.h>=44&&x.inner===0,'tile '+x.n+': '+x.h+' px, '+x.inner+' controls inside');ok(x.n.split(', ').length>=2,'no name with a figure: '+x.n)});
        });
      }
    }
    await t(lang+': the numbers — newest weigh-in, its pace with a real minus, this week\'s workouts and bars in proportion; no picture without data',async()=>{
      const r=await pg.evaluate(function(){
        const bw=(ST.profile.bw||[]).filter(b=>+b.kg>0).slice().sort((a,b)=>a.date<b.date?1:-1);
        const p=weightPace(today()), ws=weekStart(today());
        const counts=[0,1,2,3,4,5,6].map(i=>{const d=addDays(ws,i);return d>today()?null:ST.sessions.filter(s=>s.date===d).length});
        const W=document.querySelector('[data-metric="weight"]'), K=document.querySelector('[data-metric="workouts"]');
        return{kg:+bw[0].kg,shown:W.querySelector('.k-tlv').getAttribute('data-value'),sub:W.querySelector('.k-tls').textContent,per:p&&p.perWeek,
          n:ST.sessions.filter(s=>s.date>=ws&&s.date<=today()).length,nshown:K.querySelector('.k-tlv b').textContent,counts,
          bars:[...K.querySelectorAll('.k-tlz.bars i')].map(i=>({h:parseFloat(i.style.height),no:i.classList.contains('no')})),
          vizNone:document.querySelector('[data-metric="water"]').querySelectorAll('.k-tlz').length,lang:LANGUAGE(),
          dec:new Intl.NumberFormat(LANGUAGE()==='uk'?'uk-UA':'en-GB').format(1.5).charAt(1)}});
      /* the newest weigh-in, to one decimal, the language's way (worked out here from the record) */
      const want=r.kg.toFixed(1).replace('.',r.dec);
      ok(r.shown===want,'weight '+r.shown+' ≠ '+want);
      ok(r.per!=null,'ASSUMPTION BROKEN: the fixture has no pace');
      const sign=+r.per.toFixed(2)<0?'−':+r.per.toFixed(2)>0?'+':'';
      ok(r.sub.startsWith(sign+Math.abs(r.per).toFixed(2).replace('.',r.dec)),'pace line «'+r.sub+'», expected '+sign+Math.abs(r.per).toFixed(2));
      ok(!/^-|\s-\d/.test(r.sub),'a hyphen for a minus: '+r.sub);
      ok(r.nshown===String(r.n),'workouts '+r.nshown+' ≠ '+r.n);
      const max=Math.max(...r.counts.filter(v=>v!=null),0)||1;
      ok(r.bars.length===7,r.bars.length+' bars');
      r.counts.forEach((c,i)=>{const b=r.bars[i];
        if(c==null)ok(b.no,'day '+i+' is to come but has a bar');
        else ok(Math.abs(b.h-Math.max(6,Math.round(c/max*100)))<=0.5,'day '+i+': '+c+' sessions → '+b.h+' %')});
      ok(r.vizNone===0,'the no-data tile draws a picture');
    });
    await t(lang+': a tap on any part of a tile runs that tile\'s go',async()=>{
      for(const id of ['weight','workouts','water','err','wide','tall']){
        const box=await pg.evaluate(id=>{window.__went=null;window.scrollTo(0,0);const b=document.querySelector('[data-metric="'+id+'"]');b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect();return{x:r.left+r.width-8,y:r.top+r.height-8}},id);
        await pg.mouse.click(box.x,box.y);
        const went=await pg.evaluate(()=>window.__went);
        ok(went===id,id+': a tap at its corner ran '+went);
      }
    });
    await t(lang+': with reduce-motion the loading shimmer stands still',async()=>{
      await pg.emulateMedia({reducedMotion:'reduce'});await draw(pg,'light');
      const a=await pg.evaluate(()=>getComputedStyle(document.querySelector('[data-metric="load"] .k-sk')).animationName);
      await pg.emulateMedia({reducedMotion:'no-preference'});await draw(pg,'light');
      const b=await pg.evaluate(()=>getComputedStyle(document.querySelector('[data-metric="load"] .k-sk')).animationName);
      ok(a==='none'&&b!=='none','reduce '+a+', normal '+b);
    });
    if(P.errors.length){fail++;console.log('FAIL page errors: '+P.errors.slice(0,3).join(' | '))}
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
