/* The day strip "Today" (Ivan, 11 Dec; since 20 Dec variant C: small tiles, about two and a third
   on screen, each one button - the icon, the action word, one short line). The weight used
   to vanish once today's weight was logged; now it is always a tile — the last weight,
   or, once logged, the change since the weigh-in before with a tick — and a tap puts the cursor in the field.
   Food is always a tile too, and an action: "Add food" opens the same flow as
   "+ Add food" (a tap does not move to the Food tab), what is left stays under
   it, with no goal it says what is eaten. It is a strip you swipe sideways: the next tile peeks in from the edge,
   it snaps, the page does not move sideways and the order does not change by itself (the person sets it:
   test/health-today-order.test.js). Nothing is cut, taps >= 44 px.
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
  const tiles=[...document.querySelectorAll('.ht-tile')],box=el=>el.getBoundingClientRect();
  const act=x=>x,by=re=>tiles.find(x=>re.test(act(x).getAttribute('onclick')||''));
  const clip=tiles.filter(x=>[...x.querySelectorAll('.ht-lb,.ht-sub')].some(e=>e.scrollWidth>e.clientWidth+1));
  const row=document.querySelector('.ht-strip'),cs=getComputedStyle(row);row.scrollTo({left:0,behavior:'instant'});
  const peek=tiles.some(x=>box(x).left<innerWidth&&box(x).right>innerWidth+1);
  const b1=ST.profile.bw[1];
  return{prev:b1&&b1.kg,n:tiles.length,w:by(/healthToWeight/),food:by(/addAt/),
    weight:by(/healthToWeight/)&&by(/healthToWeight/).textContent,tick:!!(by(/healthToWeight/)&&by(/healthToWeight/).querySelector('.ht-ok')),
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
      let r=await draw(pg,{kg:0,kcal:2400});ok(r.w,'no weight tile');ok(/Weight|Вага/.test(r.weight)&&!r.tick,'not "Weight" without a tick: '+r.weight);
      r=await draw(pg,{kg:84.3,kcal:2400});ok(r.w,'the weight tile vanished once logged');
      /* logged today: the change since the weigh-in before, worked out here from the two weigh-ins (audit TRK-9) */
      const d=Math.abs(Math.round((84.3-r.prev)*10)/10), ds=lang==='uk'?String(d).replace('.',','):String(d);
      ok(r.prev!=null,'the fixture has no weigh-in before today');
      ok(r.weight.indexOf(ds)>=0&&/ vs | з /.test(r.weight),'not the change since the last weigh-in ('+ds+'): '+r.weight);ok(r.tick,'no tick');
    });
    await t(L+'a strip: next card peeks, snaps, order is stable, nothing cut, taps >= 44, page does not move sideways',async()=>{
      for(const a of[{kg:0,kcal:2400},{kg:84.3,kcal:0}]){const r=await draw(pg,a);
        ok(r.n>=3,'cards: '+r.n);ok(r.scrolls,'the strip does not scroll');ok(r.peek,'no next card peeking from the edge '+JSON.stringify(r.rects));
        ok(/x/.test(r.snap),'no scroll snap: '+r.snap);ok(r.clipped===0,r.clipped+' cards cut text');
        ok(r.minH>=44&&r.minW>=44,'card '+r.minW+'x'+r.minH);ok(r.sx<=0,'page moves sideways '+r.sx)}
      const a1=await draw(pg,{kg:0,kcal:2400}),a2=await draw(pg,{kg:84.3,kcal:2400});
      ok(a1.order===a2.order,'the order changed once the weight was logged');
    });
    await t(L+'food tile is "Add food", opens the add-food flow, with goal and without',async()=>{
      for(const kcal of[2400,0]){const r=await draw(pg,{kg:84.3,kcal:kcal});
        ok(r.food&&/addAt\(null\)/.test(r.foodGo),'no log-food card with kcal '+kcal+': '+r.foodGo);
        ok(/Add food|Додати їжу/.test(r.foodText),'not "Add food": '+r.foodText);
        if(kcal)ok(/\d/.test(r.foodText)&&/ккал|kcal/.test(r.foodText),'no kcal left: '+r.foodText);
        else ok(/Nothing yet|Ще нічого|eaten|записано/.test(r.foodText),'no state without a goal: '+r.foodText)}
      await draw(pg,{kg:84.3,kcal:2400});
      const tab=await pg.evaluate(()=>{document.querySelector('[onclick="addAt(null)"]').click();
        const top=NAV[NAV.length-1];return{tab:TAB,screen:top&&top.screen,id:top&&top.params&&top.params.id}});
      ok(tab.tab==='health','the tap moved to the tab '+tab.tab);
      ok(tab.screen==='search'&&tab.id==='food','the food search did not open: '+JSON.stringify(tab));
      await pg.evaluate(()=>{NAV=[];TAB='health';render()});
    });
    await t(L+'the tiles are small (126 px with the 3D pictures of 24 Dec, 112 before), each with its picture loaded, share one height, and the whole tile is the 44 px button',async()=>{
      for(const a of[{kg:0,kcal:2400},{kg:84.3,kcal:0}]){const r=await draw(pg,a);
        ok(r.stripH<=138,'strip is '+r.stripH+' px');
        ok(Math.max(...r.heights)-Math.min(...r.heights)<=1,'card heights differ: '+r.heights);
        ok(r.btnH>=44,'action button '+r.btnH+' px')}
      /* every tile in both themes, the running workout's stopwatch included: a missing file is a hole in the row */
      const miss=await pg.evaluate(async()=>{const was=bplTheme(),out=[];
        for(const c of HT_ORDER.map(k=>({k:k})).concat({k:'workout',pic:'timer'}))for(const th of['dark','light']){
          const i=new Image();i.src=/src="([^"]+)"/.exec(htPic(c))[1].replace('-'+was+'.','-'+th+'.');
          try{await i.decode();if(i.naturalWidth<144)out.push(i.src)}catch(e){out.push(i.src)}}
        return out});
      ok(!miss.length,'no picture: '+miss.join(', '));
    });
    await t(L+'a redraw nobody tapped for (renderBg: sync, timer) leaves the strip on the card it was on (Ivan, 12 Dec: it jumped back to the first card)',async()=>{
      await draw(pg,{kg:84.3,kcal:2400});
      const r=await pg.evaluate(async()=>{
        const row=()=>document.querySelector('.ht-strip'),cards=()=>[...row().querySelectorAll('.ht-tile')];
        const at=i=>row().scrollTo({left:cards()[i].offsetLeft-cards()[0].offsetLeft,behavior:'instant'});
        const frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        const seen=()=>{const b=row().getBoundingClientRect();return cards().findIndex(c=>{const x=c.getBoundingClientRect();return x.left>=b.left-1&&x.left<b.left+60})};
        const out=[];
        for(const i of[2,1]){at(i);await frame();const before=seen();
          renderBg();await frame();await new Promise(r=>setTimeout(r,1100));
          out.push({want:i,before:before,after:seen(),x:Math.round(row().scrollLeft)})}
        return out}).catch(e=>{throw e});
      for(const o of r)ok(o.after===o.want&&o.before===o.want,'after a background redraw the strip shows card '+o.after+', it was on '+o.want+' (scrollLeft '+o.x+')');
    });
    /* The end of the strip is not a stop of a tile: it ends at the last tile (Ivan, 20 Dec, below), so the tile
       before the last ones on screen may be cut there, as at the end of any shelf. Every stop before it is held to
       "nothing cut on the left"; the end stop is held to its own rule: the last tile ends at the page margin, every
       tile right of the leftmost one on screen is whole, and the leftmost is cut by less than one tile (no room for a whole tile before the first whole one). */
    await t(L+'no work per frame: the strip has no scroll handler, no card is cut at the left at any stop, and the end stop ends at the last tile',async()=>{
      await draw(pg,{kg:84.3,kcal:2400});
      const r=await pg.evaluate(async()=>{
        const row=document.querySelector('.ht-strip'),cards=[...row.querySelectorAll('.ht-tile')];
        const out={handler:!!(row.onscroll||row.getAttribute('onscroll')),slivers:[],end:[],ends:0};
        for(let i=0;i<cards.length;i++){row.scrollTo({left:cards[i].offsetLeft-cards[0].offsetLeft,behavior:'instant'});
          await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
          const b=row.getBoundingClientRect(), pad=parseFloat(getComputedStyle(row).paddingRight);
          if(row.scrollLeft>=row.scrollWidth-row.clientWidth-1){
            /* the end stop */
            const R=cards.map(c=>c.getBoundingClientRect()), last=R[R.length-1];
            const end=Math.abs((b.right-pad)-last.right);
            if(end>1)out.end.push(i+': the last tile ends '+Math.round(end)+' px off the page margin');
            const vis=R.map((x,j)=>j).filter(j=>R[j].right>b.left+0.5&&R[j].left<b.right-0.5), lm=vis[0];
            vis.forEach(j=>{if(j!==lm&&(R[j].left<b.left-0.5||R[j].right>b.right+0.5))out.end.push(i+': tile '+j+' right of the leftmost is not whole')});
            /* "cut by less than one tile": what lies left of the first whole tile - the cut one and any gap - is
               narrower than one tile and its gap, so no room where a whole tile could stand is left empty */
            const whole=vis.find(j=>R[j].left>=b.left-0.5), gap=R[1].left-R[0].right, room=R[whole].left-b.left;
            if(room>=R[whole].width+gap)out.end.push(i+': '+Math.round(room)+' px before the first whole tile, a tile or more');
            out.ends++;
            continue;
          }
          cards.forEach((c,j)=>{if(j>=i)return;const x=c.getBoundingClientRect();if(x.right>1)out.slivers.push(i+':'+j+':'+Math.round(x.right))})}
        return out});
      ok(!r.handler,'a scroll handler on the strip');
      ok(r.ends>0,'the end of the strip was never reached');ok(r.end.length===0,'the end stop: '+r.end.join('; '));
      ok(r.slivers.length===0,'a card to the left is cut at an edge: '+r.slivers);
    });
    /* Ivan, 20 Dec: «коли ти долистуєш до кінця, у тебе ще місце на дві плитки. Навіщо стільки багато місця лишати?»
       The strip had a spacer after the last tile, about 1.5 tiles wide. Scrolled to the end, the room after the last
       tile is the page margin (18 px, or the safe area) and nothing more; and the tiles stand --sp-3 (12 px) apart
       («дуже великі відступи між іконками… трошки меншими»). */
    await t(L+'scrolled to the end, there is no room for two more tiles: after the last tile only the page margin',async()=>{
      await draw(pg,{kg:84.3,kcal:2400});
      const r=await pg.evaluate(async()=>{
        const row=document.querySelector('.ht-strip'),cards=[...row.querySelectorAll('.ht-tile')];
        row.scrollTo({left:row.scrollWidth,behavior:'instant'});
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        const b=row.getBoundingClientRect(),last=cards[cards.length-1].getBoundingClientRect();
        return{room:b.right-last.right,gap:cards[1].getBoundingClientRect().left-cards[0].getBoundingClientRect().right,
          inset:parseFloat(getComputedStyle(row).paddingRight)}});
      ok(r.inset>=18&&r.inset<=60,'the side inset is '+r.inset);
      ok(r.room<=r.inset+1,'empty room after the last tile: '+Math.round(r.room)+' px, the inset is '+r.inset);
      ok(Math.abs(r.gap-12)<=0.5,'the gap between tiles is '+r.gap+' px, not 12');
    });
    await t(L+'every tile names its action and has its one line; the weight tile: "Weight", the last weight with its date, or the change since it',async()=>{
      await draw(pg,{kg:0,kcal:2400});
      const txt=await pg.evaluate(()=>[...document.querySelectorAll('.ht-tile')].map(c=>({k:c.dataset.k,lb:(c.querySelector('.ht-lb')||{}).textContent,sub:(c.querySelector('.ht-sub')||{}).textContent})));
      ok(txt.every(x=>x.lb&&x.sub),'a tile lacks its word or its line: '+JSON.stringify(txt));
      const w=txt.find(x=>x.k==='weight');
      ok(/^(Weight|Вага)$/.test(w.lb),'weight word: '+w.lb);
      ok(/\d/.test(w.sub)||/No weight yet|Ваги ще немає/.test(w.sub),'weight line: '+w.sub);
      await draw(pg,{kg:84.3,kcal:2400});
      const w2=await pg.evaluate(()=>document.querySelector('.ht-tile[data-k=weight] .ht-sub').textContent);
      ok(/ vs | з /.test(w2),'logged today, the line is not the change since the weigh-in before: '+w2);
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
