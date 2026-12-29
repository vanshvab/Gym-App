/* OVERHUMAN — Form and Fitness are found on a sport's page (Ivan, 28 Dec, of the form and fatigue chart: «Воно має бути»). The two
   tiles stood under the history, 1486–2694 px down on a 390 × 844 phone, so nobody met them.
   Real taps on what is under the finger; "a screen and a half" is 844 × 1.5 = 1266 px. Loads are measured the way a watch gives them: a ride with power,
   a run and a swim against the person's own pace, every second day.
     node test/form-up.test.js */
const {boot,must}=require('./probe.js'), S=require('./start-plan-seed.js');
let pass=0,fail=0;
const t=(n,f)=>Promise.resolve().then(f).then(()=>{pass++;console.log('PASS '+n)},e=>{fail++;console.log('FAIL '+n+': '+e.message)});
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)};
const ok=(c,m)=>{if(!c)throw new Error(m)};
const TILE='[data-metric^=form]';
(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-07T09:00:00+01:00',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,timezoneId:'Europe/Oslo'}});
  if(!P){console.log('SKIP no browser\n\n0 passed, 1 failed');process.exit(1)}
  const p=P.page, ev=(f,a)=>p.evaluate(f,a);
  const data=n=>ev(n=>{ST.cal={};ST.prep={};ST.forms={};ST.sessions=[];ST.activities=[];
    ST.thr={a:{id:'a',kind:'power',sport:'bike',v:250,from:'2020-01-01',at:1,src:'typed',off:false},b:{id:'b',kind:'pace',sport:'run',v:3.5,from:'2020-01-01',at:1,src:'typed',off:false},c:{id:'c',kind:'css',sport:'swim',v:1.1,from:'2020-01-01',at:1,src:'typed',off:false}};
    for(let k=n;k>0;k-=2)ST.activities.push({id:'b'+k,type:'bike',date:addDays(today(),-k),dur:60,np:200,dist:30,source:'garmin'},{id:'r'+k,type:'run',date:addDays(today(),-k),dur:50,dist:9,source:'garmin'},{id:'s'+k,type:'swim',date:addDays(today(),-k),dur:40,dist:2,source:'garmin'});save()},n);
  const open=async sc=>{await ev(s=>{viewSet('sport.scope',s);NAV=[];TAB='train';render();scrollTo(0,0)},sc);await P.settled()};
  const at=s=>ev(s=>{const e=[...document.querySelectorAll(s)].find(x=>x.getClientRects().length);if(!e)return null;const r=e.getBoundingClientRect();return[Math.round(r.top+scrollY),Math.round(r.bottom+scrollY)]},s);
  /* a finger: what lies there must be the thing itself, not a bar over it */
  const tap=async s=>{const c=await ev(s=>{const e=[...document.querySelectorAll(s)].find(x=>x.getClientRects().length);if(!e)return'not there';const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,h=document.elementFromPoint(x,y);return h&&(h===e||e.contains(h)||h.contains(e)&&h.closest('button'))?[x,y]:'not in sight at '+Math.round(r.top)},s);
    ok(Array.isArray(c),s+' '+c);await p.touchscreen.tap(c[0],c[1]);await P.settled()};
  const top=()=>ev(()=>[NAV.length?NAV[NAV.length-1].screen:'',NAV.length?NAV[NAV.length-1].params.sc:'']);
  try{
    const place={};
    for(const [n,what] of [[60,'sixty days'],[6,'a week of history']])for(const sc of ['bike','run','swim'])await t(sc+', '+what+': the tiles are in the first screen, right under Start, above planning and the history; a tap opens them and Back returns to the same scroll',async()=>{
      await data(n);await open(sc);
      const T=await at(TILE), log=await at('#sportlog'), plan=await at('#sportplan'), hist=await at('.actlist');
      must(T&&log&&plan&&hist,'premise '+JSON.stringify([T,log,plan,hist]));
      ok(T[0]>=log[1]&&T[0]-log[1]<=40,'not right under Start: '+T+' after '+log);ok(T[1]<=plan[0]&&T[1]<=hist[0],'not above: '+T+' / '+plan+' / '+hist);
      place[sc+n]=T;
      is(await ev(s=>document.querySelectorAll(s).length,TILE),2,'the pair, once');
      await ev(()=>scrollTo(0,60));await P.settled();const y=await ev(()=>Math.round(scrollY));is(y,60,'premise: scrolled');
      await tap('[data-metric=form-fit]');is(await top(),['form',sc]);
      await tap('.k-back');is(await top(),['','']);is(await ev(()=>Math.round(scrollY)),y,'the scroll after Back');is(await at(TILE),T,'the place after Back');
    });
    /* Today's card of a day with no programme carries the weather line outside (29 Dec), the pool has none: the tiles stand one line
       higher on Swim. Each sport keeps its own place whether the figures are there or not, and the sports outside share one. */
    await t('one place on every sport outside, and the same room before the figures are there and after',()=>{const v=Object.values(place);is(v.length,6);
      for(const sc of ['bike','run','swim'])is(place[sc+60],place[sc+6],sc);is(place.run60,place.bike60,'outside');ok(place.swim60[0]<=place.bike60[0],'the pool has no weather line')});
    await t('the watch brings the older rides while the page is read: the figures come and nothing under them moves',async()=>{
      await data(6);await open('bike');await ev(()=>scrollTo(0,200));await P.settled();
      /* the programmes strip stands above planning (Ivan, 29 Dec, «Кльово вийшло»); with sixty days the strip may open on «For you», a
         card the history itself chose, so what lies under the strip is measured from the strip's end, and the strip from the top */
      const see=()=>ev(()=>{const g=document.querySelector('#sportprogs'),b=g?Math.round(g.getBoundingClientRect().bottom):0;return[g?Math.round(g.getBoundingClientRect().top):null].concat(['#sportplan','.calb'].map(s=>Math.round(document.querySelector(s).getBoundingClientRect().top)-b))}), was=await see();
      must(await ev(()=>!!document.querySelector('[data-metric=form-week]')),'premise: a short history');
      await data(60);await ev(()=>renderBg());await P.settled();
      ok(await ev(()=>!!document.querySelector('[data-metric=form]')),'the figures did not come');is(await see(),was);
    });
    await t('a short history still says what appears and when, under the last workouts; with the figures there it is gone',async()=>{
      await data(6);await open('run');const s=await at('.fm-soon'), h=await at('.actlist');ok(s&&s[0]>=h[1],s+' / '+h);
      await data(60);await open('run');is(await at('.fm-soon'),null);
    });
    await t('no history: no tiles and no word of them',async()=>{await data(0);for(const sc of ['bike','run','swim']){await open(sc);is([await at(TILE),await at('.fm-soon')],[null,null],sc)}});
    await t('a day of a plan: the tiles stand right under its card, before the days ahead, within a screen and a half; there and back by taps',async()=>{
      await ev(j=>{(0,eval)(j);render();scrollTo(0,0)},S.day(S.TODAY('int')));await P.settled();
      const c=await at('#spdcard'), T=await at(TILE), a=await at('#spdahead');must(c&&T&&a,'premise '+JSON.stringify([c,T,a]));
      /* only the quiet row to write down one already done may stand between the card and the tiles (29 Dec, the approved page) */
      const L=await at('#sportlog'), u=L&&L[0]>=c[1]&&L[0]-c[1]<=40&&L[1]<=T[0]?L[1]:c[1];
      ok(T[0]>=u&&T[0]-u<=40&&T[1]<=a[0]&&T[1]<=1266+(u-c[1]),JSON.stringify([c,L,T,a]));
      await ev(()=>scrollTo(0,300));await P.settled();const y=await ev(()=>Math.round(scrollY));
      await tap(TILE);is(await top(),['form','run']);await tap('.k-back');is(await ev(()=>Math.round(scrollY)),y);
    });
    await t('on a computer the page keeps its own Form: no second pair and no second word of a short history',async()=>{
      await p.setViewportSize({width:1440,height:900});
      for(const n of [6,60]){await data(n);await open('bike');must(await ev(()=>!!document.querySelector('.dsp')),'premise: the computer page');is([await at(TILE),await at('.fm-soon')],[null,null],n+' days')}
    });
    await t('no errors on the page',()=>is(P.errors,[]));
  }finally{await P.close()}
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message+'\n\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
