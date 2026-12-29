/* OVERHUMAN — Food → Diary: the strip of days stays pinned under the switch.

   What Ivan saw (13 Dec, iPhone): the strip of days (Th 10 … We 16) scrolled away with the page, and the days
   at its two ends were cut by the screen's edges.

   Now it is a pinned row OF the app bar (uiPin, kit.js), right under the Diary / Strategy / Recipes switch:
   one layer, no gap between them, seven whole days, today in the middle when the tab opens. A made-up week:
   fixtures/made/food-week.json; the clock is Sunday 22 Nov 2026, 19:10 in Oslo.

   Expected by hand: on 22 Nov (a Sunday) the seven days shown are Thu 19 … Wed 25, Sun 22 in the middle.

     node test/food-day-strip-pinned.test.js                                                               */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
const FW=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','made','food-week.json'),'utf8'));
const SEED="ST.settings.newDesign=true;ST.food.goals="+JSON.stringify(FW.goals)+";ST.food.log=[];"+
  Object.entries(FW.days).map(([d,t])=>"ST.food.log.push({id:uid(),date:'"+d+"',t:600,name:'day',g:100,per:"+
    JSON.stringify({kcal:t.kcal,p:t.p,c:t.c,f:t.f})+",meal:'meal'});").join('');
const DEV=[['se',375,667],['13',390,844],['max',430,932]];

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* Where the strip, its cells, the switch and the bar are, in viewport pixels. */
const MEASURE=`(function(){
  const s=document.getElementById('daystrip'), seg=document.querySelector('.appbar .k-segbar'), bar=document.querySelector('.appbar');
  if(!s)return null;
  const r=s.getBoundingClientRect(), g=seg?seg.getBoundingClientRect():null, b=bar.getBoundingClientRect();
  const cells=[].map.call(s.querySelectorAll('.dcell'),c=>{const x=c.getBoundingClientRect();return{d:c.getAttribute('onclick').match(/\\d{4}-\\d\\d-\\d\\d/)[0],l:x.left,r:x.right,w:x.width,on:c.classList.contains('on')}});
  const seen=cells.filter(c=>c.r>r.left+1&&c.l<r.right-1);
  return{top:Math.round(r.top),h:Math.round(r.height),barH:Math.round(b.height),inBar:bar.contains(s),
    segBottom:g?Math.round(g.bottom):null,
    seen:seen.map(c=>c.d), cut:seen.filter(c=>c.l<r.left-0.5||c.r>r.right+0.5).map(c=>c.d),
    minW:Math.min.apply(null,seen.map(c=>c.w)), on:(cells.find(c=>c.on)||{}).d, tight:s.classList.contains('tight')};
})()`;

(async function(){
  for(const [dev,w,h] of DEV)for(const lang of ['uk','en']){
    const p=await boot({lang,seed:'none',clock:'2026-11-22T19:10:00+01:00',
      page:{timezoneId:'Europe/Oslo',viewport:{width:w,height:h},isMobile:true,hasTouch:true},state:SEED});
    if(!p){console.log('SKIP: playwright is not installed here');process.exit(1)}
    await p.page.evaluate("viewSet('food.scope','log');TAB='food';NAV=[];FDAY=null;render()");
    await p.page.waitForTimeout(400);
    const a=await p.value(MEASURE);
    const tag=dev+'/'+lang;
    t(tag+': the strip is a row of the app bar, right under the switch',()=>{
      ok(a,'no strip on the diary'); ok(a.inBar,'the strip is not in the app bar');
      ok(a.segBottom!=null,'no pinned switch above it');
      is(a.top-a.segBottom,8,'gap between the switch and the strip (one --sp-2)');
    });
    t(tag+': seven whole days, none cut by the edges, today in the middle',()=>{
      is(a.seen,['2026-11-19','2026-11-20','2026-11-21','2026-11-22','2026-11-23','2026-11-24','2026-11-25']);
      is(a.cut,[],'cut days');
      ok(a.minW>=44,'a day is narrower than a 44 px tap: '+a.minW);
      is(a.on,'2026-11-22');
    });
    /* Ivan's pick B (14 Dec 12:24): under each date a bar of the day's calories against the goal (2 050), whole, not cut by
       the 56 px row; only the open day has a tile, with the strip's own 12 px corners. Thu 19 Nov: 2 419 kcal, past the goal → full. */
    const sb=await p.page.evaluate(()=>{const s=document.querySelector('#daystrip'),sr=s.getBoundingClientRect();
      return[...s.querySelectorAll('.dcell')].map(c=>{const b=c.querySelector('.dbar'),i=b&&b.querySelector('i'),br=b&&b.getBoundingClientRect(),cs=getComputedStyle(c);
        return{bar:!!b,inside:!!br&&br.bottom<=sr.bottom+0.5&&br.height>=3,w:i?i.style.width:'',tile:cs.backgroundColor!=='rgba(0, 0, 0, 0)',r:cs.borderTopLeftRadius,on:c.classList.contains('on'),d:(c.getAttribute('onclick')||'').slice(9,19)}})});
    t(tag+': a calorie bar under every date, a tile only on the open day',()=>{
      ok(sb.every(c=>c.bar&&c.inside),'a bar is missing or cut: '+JSON.stringify(sb));
      const of=d=>(sb.find(c=>c.d===d)||{}).w;
      is(of('2026-11-19'),'100%','Thu 19 Nov, 2 419 of 2 050'); is(of('2026-11-20'),'68%','Fri 20 Nov, 1 384 of 2 050 = 67.5 %'); is(of('2026-11-22'),'0%','today, nothing logged');
      is(sb.filter(c=>c.tile).map(c=>c.on),[true],'tiles'); is(sb.find(c=>c.on).r,'12px','the open day\'s corners');
    });
    /* Scroll the page 600 px in steps, as a finger does: the strip does not move a pixel, the bar does not grow. */
    const tops=[], bars=[];
    for(let y=0;y<=600;y+=50){await p.page.evaluate(y=>window.scrollTo(0,y),y);await p.page.waitForTimeout(30);
      const m=await p.value(MEASURE);tops.push(m.top);bars.push(m.barH)}
    const sy=await p.value('window.scrollY');
    t(tag+': scrolling the page 600 px leaves the strip where it is',()=>{
      ok(sy>=300,'the page did not scroll (scrollY '+sy+'), so this measured nothing');
      is([...new Set(tops)],[a.top],'strip top while scrolling'); is([...new Set(bars)],[a.barH],'bar height while scrolling');
    });
    /* A day picked while scrolled down: it stays chosen, the page does not jump, the strip stays put. */
    await p.page.evaluate("pickDay('2026-11-20')");await p.page.waitForTimeout(500);
    const b=await p.value(MEASURE), sy2=await p.value('window.scrollY');
    t(tag+': a day picked mid-page stays chosen and nothing moves',()=>{
      is(b.on,'2026-11-20'); is(b.top,a.top,'strip top'); ok(Math.abs(sy2-sy)<2,'the page jumped from '+sy+' to '+sy2);
      is(b.cut,[],'cut days after the tap');
    });
    /* Swiped back a week, then a redraw nobody tapped for (the sync): the strip stays on that week. */
    await p.page.evaluate(()=>{const s=document.getElementById('daystrip');s.scrollLeft-=s.clientWidth+5});
    await p.page.waitForTimeout(500);
    const c1=await p.value(MEASURE);
    await p.page.evaluate("renderBg()");await p.page.waitForTimeout(500);
    const c2=await p.value(MEASURE);
    t(tag+': a swipe snaps to whole days and survives a background redraw',()=>{
      is(c1.cut,[],'cut days after a swipe'); ok(c1.seen[0]<'2026-11-19','the swipe did not move the strip');
      is(c2.seen,c1.seen,'the background redraw moved the strip');
    });
    t(tag+': no page errors',()=>ok(p.clean(),p.errors.join(' ; ')));
    await p.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
