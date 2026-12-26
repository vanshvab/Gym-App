/* OVERHUMAN — the Health day strip: tiles you hold and drag into your own order

   Ivan, 20 Dec, of the second round of mockups: «мені подобається варіант C, він дуже прикольний…
   Туди я додав би можливість налаштовувати порядок блоків, індивідуально під себе… для деяких людей
   чек-ін може бути 5 пунктом, або замір… а травма чи цикл пунктом номер 2… треба мати можливість
   затримати іконку і перетягнути її на то поле, яке тобі потрібно».

   What he would see, checked through the running app (test/probe.js) with a real finger (Chrome's
   touch input, so the browser makes the pointer events itself):

     - every tile is one button and runs what it says, through the function the app already has;
     - a quick tap is the tap it always was; a swipe scrolls the strip and lifts nothing;
     - holding a tile for about half a second lifts it with a heavy tick; dragging it moves it,
       letting go leaves it there, and after a reload it is still there;
     - near the right edge the strip scrolls on by itself, so a tile can go past what is on screen;
     - before anyone has dragged, what is due today comes first; once an order is set it is kept,
       and a tile that is due shows a dot instead of jumping to the front;
     - a tile that is hidden today (the cycle for someone with none) keeps its place in the order;
     - with reduce-motion nothing slides: the lifted tile only fades.

     node test/health-today-order.test.js                                                       */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m)}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error(m+': got '+x+', want '+y)}

/* Every tile and the function the app already had for it, with the arguments it must get. */
const WANT={workout:['startDay'],meals:['addAt',null],weight:['healthToWeight'],checkin:['go','checkin'],
  cycle:['go','cycle'],sore:['soreSheet',1],pain:['go','myBody'],sleep:['feelSheet'],photos:['go','bpCam']};
const FNS=[...new Set(Object.values(WANT).map(a=>a[0]))];
/* The measurements are due today (the chosen weekday is today's, nothing measured yet, training began weeks ago)
   and she has a cycle, so all nine tiles are on the strip. */
const ALL="ST.settings.newDesign=true;ST.settings.todayOrder=null;ST.settings.msDay=(new Date(today()+'T00:00:00').getDay()+6)%7;"+
  "ST.profile.ms=[];ST.profile.bp=[];setCycle(true);setAskWellbeing(true);save();";
const HOME="if(SHEET)closeSheet();ST.draft=null;NAV=[];TAB='health';render();window.scrollTo(0,0);"+
  "const s=document.getElementById('hdaystrip');if(s)s.scrollLeft=0;";
const ids="[...document.querySelectorAll('#hdaystrip .ht-tile')].map(x=>x.dataset.k)";

async function run(o){
  const P=await boot({lang:o.lang,seed:'lifter',clock:'2026-12-20T09:30:00',
    page:Object.assign({viewport:{width:390,height:844},isMobile:true,hasTouch:true},o.page||{})});
  if(!P){console.log('SKIP: playwright is not installed here');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page, cdp=await pg.context().newCDPSession(pg);
  const touch=(type,pt)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pt?[{x:pt.x,y:pt.y}]:[]});
  const box=k=>pg.evaluate(k=>{const e=document.querySelector('#hdaystrip .ht-tile[data-k="'+k+'"]');if(!e)return null;
    const r=e.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,l:r.left}},k);
  /* A hold, then a drag in small steps, the finger kept down at the end for `wait` ms, then let go. */
  async function drag(k,dx,wait){
    const c=await box(k); must(c,'no '+k+' tile on the strip');
    await touch('touchStart',c); await pg.waitForTimeout(650);
    const n=Math.max(4,Math.ceil(Math.abs(dx)/12));
    for(let i=1;i<=n;i++){await touch('touchMove',{x:c.x+dx*i/n,y:c.y});await pg.waitForTimeout(16)}
    if(wait)await pg.waitForTimeout(wait);
    const mid=await pg.evaluate(()=>{const l=document.querySelector('.ht-lift'),s=document.getElementById('hdaystrip');
      return{lifted:l&&l.dataset.k,calm:!!(l&&l.classList.contains('calm')),op:l?+getComputedStyle(l).opacity:null,x:s?Math.round(s.scrollLeft):0,
        moved:[...document.querySelectorAll('#hdaystrip .ht-tile:not(.ht-lift)')].filter(x=>x.style.transform).map(x=>getComputedStyle(x).transitionDuration)}});
    await touch('touchEnd'); await pg.waitForTimeout(450);
    return mid;
  }
  return {P,pg,touch,box,drag};
}

(async()=>{
  /* ---------- Ukrainian, full motion ---------- */
  {
    const {P,pg,touch,box,drag}=await run({lang:'uk'});
    await pg.evaluate(ALL+HOME);await P.settled();
    must(await P.value("!!document.querySelector('button[data-tab=\"health\"]')"),'no Health tab is drawn, so there is no Health strip');
    must(await P.value('msIsDue()'),'the measurements are not due in the fixture, so their tile cannot be checked');
    must(await P.value('hasCycle()'),'no cycle in the fixture, so its tile cannot be checked');
    must(await P.value('!!healthNextDay()'),'the fixture has no next workout, so the workout tile cannot be checked');
    must(await P.value('!!checkInDue()'),'the check-in is not due in the fixture, so "due first" cannot be checked');

    await t('all nine tiles are on the strip; before any drag what is due today comes first',async()=>{
      const k=await pg.evaluate(ids);
      is(k.slice().sort(),Object.keys(WANT).sort(),'the tiles');
      /* due: the workout to start, the check-in (which holds the tape and the photos since 22 Dec) - in that order, then the rest of the fixed order */
      is(k,['workout','checkin','meals','weight','cycle','sore','pain','sleep','photos'],'the default order');
      is(await pg.evaluate(()=>document.querySelectorAll('#hdaystrip .ht-dot').length),0,'a dot before any order was set');
    });

    await t('Pain names one place and counts distinct places',async()=>{
      const labels=await pg.evaluate(()=>{
        const before=ST.profile.inj;
        try{
          return [[],['shoulder'],['shoulder','shoulder'],['shoulder','knee']].map(areas=>{
            ST.profile.inj=areas.map(area=>({area}));render();
            return document.querySelector('#hdaystrip [data-k="pain"] .ht-sub').textContent;
          });
        }finally{ST.profile.inj=before;render()}
      });
      const expected=await pg.evaluate(()=>[t('nd.htPainWhere'),INJURY_AREAS.shoulder.n,INJURY_AREAS.shoulder.n,t('nd.htPainN',{n:2})]);
      is(labels,expected,'shortcut subtitles');
    });

    await t('every tile is one button and runs what it says, through the function the app already had',async()=>{
      for(const k of Object.keys(WANT)){
        const got=await pg.evaluate(a=>{eval(a.home);window.__calls=[];
          a.fns.forEach(n=>{const f=window[n];window[n]=function(){window.__calls.push([n].concat([].slice.call(arguments)))};window[n].__real=f});
          const b=document.querySelector('#hdaystrip .ht-tile[data-k="'+a.k+'"]');
          const btns=b.querySelectorAll('button').length;b.click();
          a.fns.forEach(n=>{window[n]=window[n].__real});
          return{calls:window.__calls,tag:b.tagName,btns}},{k,fns:FNS,home:HOME});
        is(got.tag,'BUTTON',k+' tile is not a button');is(got.btns,0,k+' tile holds a second button');
        ok(got.calls.length===1,k+': calls '+JSON.stringify(got.calls));
        is(got.calls[0].slice(0,WANT[k].length),WANT[k],k+' runs');
      }
      await pg.evaluate(HOME);
    });

    await t('a quick tap with a finger is still the tap: Pain opens My body and Back returns to Health',async()=>{
      await pg.evaluate(HOME);await P.settled();
      await pg.evaluate(()=>{const s=document.getElementById('hdaystrip'),e=s.querySelector('[data-k="pain"]');s.scrollLeft=e.offsetLeft-s.firstElementChild.offsetLeft});
      await pg.waitForTimeout(150);
      const c=await box('pain');await touch('touchStart',c);await pg.waitForTimeout(80);await touch('touchEnd');await pg.waitForTimeout(500);
      is(await pg.evaluate(()=>NAV.at(-1)?.screen),'myBody','pain shortcut destination');
      is(await pg.locator('.bp-figure').count(),2,'front and back figures');
      await pg.evaluate(()=>navBack());
      await pg.waitForSelector('#hdaystrip');
      is(await pg.evaluate(()=>ST.settings.todayOrder),null,'a tap set an order');
      await pg.evaluate(HOME);
    });

    await t('a swipe across the strip scrolls it and lifts nothing',async()=>{
      await pg.evaluate(HOME);await P.settled();
      const c=await box('checkin');await touch('touchStart',c);
      for(let i=1;i<=8;i++){await touch('touchMove',{x:c.x-i*25,y:c.y});await pg.waitForTimeout(16)}
      await pg.waitForTimeout(600);
      const r=await pg.evaluate(()=>({lift:!!document.querySelector('.ht-lift'),x:document.getElementById('hdaystrip').scrollLeft}));
      await touch('touchEnd');await pg.waitForTimeout(300);
      ok(!r.lift,'a swipe lifted a tile');ok(r.x>20,'the strip did not scroll under a swipe: '+r.x);
      is(await pg.evaluate(()=>ST.settings.todayOrder),null,'a swipe set an order');
    });

    await t('hold the workout tile half a second: it lifts with a heavy tick; drag it a place and a half right, let go, and it is third',async()=>{
      await pg.evaluate(HOME);await P.settled();
      await pg.evaluate(()=>{window.__hap=[];const h=haptic;window.haptic=function(k){window.__hap.push(k);return h.apply(this,arguments)}});
      const b0=await box('workout'),b1=await box('checkin');
      const mid=await drag('workout',1.55*(b1.l-b0.l));
      is(mid.lifted,'workout','the tile under the finger was not lifted');
      ok(!mid.calm&&mid.op===1,'the lifted tile faded with full motion on: '+JSON.stringify(mid));
      ok(mid.moved.length&&mid.moved.every(d=>d!=='0s'),'the other tiles did not slide aside: '+JSON.stringify(mid.moved));
      ok((await pg.evaluate(()=>window.__hap))[0]==='heavy','no heavy haptic on the lift: '+JSON.stringify(await pg.evaluate(()=>window.__hap)));
      is(await pg.evaluate(ids),['checkin','meals','workout','weight','cycle','sore','pain','sleep','photos'],'after the drop');
      is(await pg.evaluate(()=>ST.settings.todayOrder),['checkin','meals','workout','weight','cycle','sore','pain','sleep','photos'],'the stored order');
      is(await pg.evaluate(()=>!!SHEET||NAV.length>0||!!ST.draft),false,'letting go ran the tile\'s action');
    });

    await t('the order survives closing and reopening the app',async()=>{
      await pg.reload({waitUntil:'load'});await pg.waitForTimeout(800);
      await pg.evaluate(HOME);await P.settled();
      is(await pg.evaluate(ids),['checkin','meals','workout','weight','cycle','sore','pain','sleep','photos'],'after a reload');
    });

    await t('once an order is set, a due tile stays where it was put and shows a dot; done tiles show the tick, not a dot',async()=>{
      await pg.evaluate("ST.settings.todayOrder=['meals','weight','cycle','sore','pain','sleep','photos','workout','checkin'];save();"+HOME);
      const r=await pg.evaluate(()=>[...document.querySelectorAll('#hdaystrip .ht-tile')].map(x=>[x.dataset.k,!!x.querySelector('.ht-dot'),!!x.querySelector('.ht-ok')]));
      is(r.map(x=>x[0]),['meals','weight','cycle','sore','pain','sleep','photos','workout','checkin'],'the due tiles jumped');
      is(r.filter(x=>x[1]).map(x=>x[0]),['workout','checkin'],'the tiles with a dot');
      ok(r.every(x=>!(x[1]&&x[2])),'a tile has both a dot and a tick');
      const lbl=await pg.evaluate(()=>document.querySelector('#hdaystrip [data-k="checkin"]').getAttribute('aria-label'));
      ok(/на сьогодні/.test(lbl||''),'VoiceOver is not told the check-in is due: '+lbl);
    });

    await t('a tile hidden today keeps its place: with no cycle, a drag leaves the cycle where it stood in the order',async()=>{
      await pg.evaluate("ST.settings.todayOrder=['workout','checkin','cycle','meals','weight','sore','pain','sleep','photos'];setCycle(false);save();"+HOME);
      is(await pg.evaluate(ids),['workout','checkin','meals','weight','sore','pain','sleep','photos'],'drawn without the cycle');
      const b0=await box('workout'),b1=await box('checkin');
      await drag('checkin',-(b1.l-b0.l));
      is(await pg.evaluate(()=>ST.settings.todayOrder),['checkin','workout','cycle','meals','weight','sore','pain','sleep','photos'],'the stored order');
      await pg.evaluate("setCycle(true);save();"+HOME);
      is(await pg.evaluate(ids),['checkin','workout','cycle','meals','weight','sore','pain','sleep','photos'],'the cycle back in its place');
    });

    await t('held at the right edge the strip scrolls on by itself, and the tile goes past what was on screen',async()=>{
      await pg.evaluate("ST.settings.todayOrder=null;save();"+HOME);await P.settled();
      const b0=await box('workout');
      const edge=await pg.evaluate(()=>document.getElementById('hdaystrip').getBoundingClientRect().right);
      const mid=await drag('workout',edge-20-b0.x,900);
      ok(mid.x>100,'the strip did not scroll at the edge: scrollLeft '+mid.x);
      const k=await pg.evaluate(ids);
      ok(k.indexOf('workout')>=3,'the tile did not travel past the screen: '+k);
    });
    await P.close();
  }

  for(const lang of ['uk','en']){
    const {P,pg}=await run({lang,page:{viewport:{width:320,height:640}}});
    await t(lang+' pain shortcut fits every area and exposes its name to assistive technology',async()=>{
      await pg.evaluate(ALL+HOME);
      for(const k of await pg.evaluate(()=>Object.keys(INJURY_AREAS))){
        const label=await pg.evaluate(k=>{
          ST.profile.inj=[{area:k}];render();
          return t('nd.htPain')+' '+INJURY_AREAS[k].n;
        },k);
        const tile=pg.getByRole('button',{name:label,exact:true});
        ok(await tile.count()===1,'missing accessible name: '+label);
        ok(await tile.evaluate(b=>{
          const sub=b.querySelector('.ht-sub');
          return sub.scrollWidth<=sub.clientWidth && sub.scrollHeight<=sub.clientHeight &&
            sub.getBoundingClientRect().bottom<=b.getBoundingClientRect().bottom;
        }),'clipped area: '+label);
      }
    });
    await P.close();
  }

  /* ---------- English, reduce-motion ---------- */
  {
    const {P,pg,box,drag}=await run({lang:'en',page:{reducedMotion:'reduce'}});
    await pg.evaluate(ALL+HOME);await P.settled();
    must(await P.value("matchMedia('(prefers-reduced-motion: reduce)').matches"),'reduce-motion is not on in the page');
    await t('with reduce-motion nothing slides: the lifted tile only fades, the others take their places at once',async()=>{
      const b0=await box('workout'),b1=await box('checkin');
      const mid=await drag('workout',1.55*(b1.l-b0.l));
      ok(mid.calm&&mid.op<1,'the lifted tile did not fade: '+JSON.stringify(mid));
      ok(mid.moved.length&&mid.moved.every(d=>d==='0s'),'tiles slide with reduce-motion: '+JSON.stringify(mid.moved));
      is(await pg.evaluate(ids),['checkin','meals','workout','weight','cycle','sore','pain','sleep','photos'],'after the drop');
    });
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n0 passed, 1 failed');process.exit(1)});
