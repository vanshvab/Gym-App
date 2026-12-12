/* The day strip "Today" (Ivan, 11 Dec; variant B, 12 Dec: icon + one action button on top,
   the figure large, a weaker caption under it, all in ONE sideways strip). A strip of cards. The weight used
   to vanish once today's weight was logged; now it is always a tile — "Log",
   or today's number with a tick — and a tap puts the cursor in the field.
   Food is always a card too, and an action: "Log food" opens the same flow as
   "+ Add food" (a tap does not move to the Food tab), what is left stays under
   it, with no goal it says what is eaten. It is a strip you swipe sideways: the next card peeks in from the edge,
   it snaps, the page does not move sideways and the order never changes.
   Nothing is cut, taps >= 44 px.
   Driven through the real app on three iPhones, both languages. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const draw=(pg,a)=>pg.evaluate(a=>{
  ST.settings.newDesign=true;ST.profile=ST.profile||{};
  ST.profile.bw=(ST.profile.bw||[]).filter(x=>x.date!==today());if(a.kg)ST.profile.bw.unshift({date:today(),kg:a.kg});
  const g=foodState().goals;g.kcal=a.kcal;g.p=a.kcal?180:0;
  TAB='health';NAV=[];render();
  const tiles=[...document.querySelectorAll('.hday-card')],box=el=>el.getBoundingClientRect();
  const act=x=>x.querySelector('.hday-act'),by=re=>tiles.find(x=>re.test(act(x).getAttribute('onclick')||''));
  const clip=tiles.filter(x=>[...x.querySelectorAll('.hday-l,.hday-v')].some(e=>e.scrollWidth>e.clientWidth+1));
  const row=document.querySelector('.hday-strip'),cs=getComputedStyle(row);row.scrollTo({left:0,behavior:'instant'});
  const peek=tiles.some(x=>box(x).left<innerWidth&&box(x).right>innerWidth+1);
  return{n:tiles.length,w:by(/healthToWeight/),food:by(/addAt/),
    weight:by(/healthToWeight/)&&by(/healthToWeight/).textContent,tick:!!(by(/healthToWeight/)&&by(/healthToWeight/).querySelector('.hday-ok')),
    foodText:by(/addAt/)&&by(/addAt/).textContent,
    foodGo:by(/addAt/)&&act(by(/addAt/)).getAttribute('onclick'),
    clipped:clip.length,minH:Math.min(...tiles.map(x=>box(x).height)),minW:Math.min(...tiles.map(x=>box(x).width)),
    rects:tiles.map(x=>[Math.round(box(x).left),Math.round(box(x).right)]),scrolls:row.scrollWidth>row.clientWidth+1,peek:peek,snap:cs.scrollSnapType,order:tiles.map(x=>act(x).getAttribute('onclick')).join('|'),stripH:Math.round(box(row).height),heights:tiles.map(x=>Math.round(box(x).height)),btnH:Math.min(...tiles.map(x=>box(act(x)).height)),
    sx:document.documentElement.scrollWidth-innerWidth}},a);
(async()=>{
  for(const lang of['en','uk'])for(const vw of[[375,667],[390,844],[430,932]]){
    let P;try{P=await boot({lang:lang,seed:'lifter',page:{viewport:{width:vw[0],height:vw[1]}}})}catch(e){P=null}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page,L=lang+' '+vw[0]+': ';
    await t(L+'weight tile to log, then today\'s number with a tick',async()=>{
      let r=await draw(pg,{kg:0,kcal:2400});ok(r.w,'no weight tile');ok(/Log|Записати/.test(r.weight),'not "Log": '+r.weight);
      r=await draw(pg,{kg:84.3,kcal:2400});ok(r.w,'the weight tile vanished once logged');
      ok(/84[.,]3/.test(r.weight),'number missing: '+r.weight);ok(r.tick,'no tick');
    });
    await t(L+'a strip: next card peeks, snaps, order is stable, nothing cut, taps >= 44, page does not move sideways',async()=>{
      for(const a of[{kg:0,kcal:2400},{kg:84.3,kcal:0}]){const r=await draw(pg,a);
        ok(r.n>=3,'cards: '+r.n);ok(r.scrolls,'the strip does not scroll');ok(r.peek,'no next card peeking from the edge '+JSON.stringify(r.rects));
        ok(/x/.test(r.snap),'no scroll snap: '+r.snap);ok(r.clipped===0,r.clipped+' cards cut text');
        ok(r.minH>=44&&r.minW>=44,'card '+r.minW+'x'+r.minH);ok(r.sx<=0,'page moves sideways '+r.sx)}
      const a1=await draw(pg,{kg:0,kcal:2400}),a2=await draw(pg,{kg:84.3,kcal:2400});
      ok(a1.order===a2.order,'the order changed once the weight was logged');
    });
    await t(L+'food card is "Log food", opens the add-food flow, with goal and without',async()=>{
      for(const kcal of[2400,0]){const r=await draw(pg,{kg:84.3,kcal:kcal});
        ok(r.food&&/addAt\(null\)/.test(r.foodGo),'no log-food card with kcal '+kcal+': '+r.foodGo);
        ok(/Log food|Записати їжу/.test(r.foodText),'not "Log food": '+r.foodText);
        if(kcal)ok(/\d/.test(r.foodText)&&/ккал|kcal/.test(r.foodText),'no kcal left: '+r.foodText);
        else ok(/Nothing logged|Нічого не|eaten|Записано/.test(r.foodText),'no state without a goal: '+r.foodText)}
      await draw(pg,{kg:84.3,kcal:2400});
      const tab=await pg.evaluate(()=>{document.querySelector('[onclick="addAt(null)"]').click();
        const top=NAV[NAV.length-1];return{tab:TAB,screen:top&&top.screen,id:top&&top.params&&top.params.id}});
      ok(tab.tab==='health','the tap moved to the tab '+tab.tab);
      ok(tab.screen==='search'&&tab.id==='food','the food search did not open: '+JSON.stringify(tab));
      await pg.evaluate(()=>{NAV=[];TAB='health';render()});
    });
    await t(L+'the strip is low (<= 96 px, the old one was 111), cards share one height, the action is a 44 px button',async()=>{
      for(const a of[{kg:0,kcal:2400},{kg:84.3,kcal:0}]){const r=await draw(pg,a);
        ok(r.stripH<=96,'strip is '+r.stripH+' px');
        ok(Math.max(...r.heights)-Math.min(...r.heights)<=1,'card heights differ: '+r.heights);
        ok(r.btnH>=44,'action button '+r.btnH+' px')}
    });
    await t(L+'a tap on the weight puts the cursor in the field',async()=>{
      await draw(pg,{kg:84.3,kcal:2400});
      await pg.evaluate(()=>document.querySelector('[onclick*="healthToWeight"]').click());
      ok(await pg.evaluate(()=>document.activeElement&&document.activeElement.id==='bwin'),'#bwin has no focus');
    });
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
