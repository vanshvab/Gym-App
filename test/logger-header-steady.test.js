/* OVERHUMAN — the workout's header holds still while the page scrolls

   What the lifter saw (table row 66, twice): scrolling the active workout,
   the header shook, and stray horizontal lines showed in it — three short
   strokes under the day's name and a "ghost" line under the clock row.

   The cause: the header was two sticky layers — the app bar (title and day)
   and, inside the page, the logger's totals bar stuck under it at --abh. An
   iPhone composites each sticky layer on its own and rounds each to the
   screen's pixels separately while the page scrolls, so the two drift by a
   fraction of a pixel against each other: the header shakes, and the rows
   scrolling beneath (the set table's three boxes — kg, reps, RIR) show
   through the seam between them as short lines. The fix is structural: the
   totals are the app bar's second row (app.js #barRow, logBarHtml), one
   sticky layer of a fixed height (--abh + --lbar). A layer cannot drift
   against itself, and nothing in it can change its height.

   Through the running app (test/probe.js), shared lifter fixture, uk and en,
   iPhone SE, 13 and Pro Max:
     · one layer: the totals bar is inside the app bar, and nothing in the
       page is sticky at the top; every button in it is 44 x 44 or more (the
       layout lint skips the app bar, so it is measured here);
     · every animation frame of a smooth scroll (wheel in small steps) and of
       three real seconds of the clock ticking: the bar's top 0, its height,
       every element in it at the same place to the pixel — 0 px of movement;
       the first exercise moves exactly with the scroll;
     · no stray lines: at scroll positions along the page, every point of the
       header's area — the bottom edge row included — belongs to the header,
       so nothing scrolling beneath can show through; and inside the header
       there is exactly one horizontal line, the totals bar's bottom edge;
     · the clock at 0:05, 9:59, 10:00, 59:59 and 1:00:00 leaves every other
       total where it was (room for the hour from the first second);
     · a day name too long for the line and a font swap keep the bar's height;
     · no layout shift, and a redraw half-way down does not scroll the page.

   WebKit cannot be installed in this sandbox, so this runs in Chromium with
   iPhone metrics. The drift itself is an iPhone compositor effect that no
   desktop engine reproduces; what this proves is that there is no second
   layer left to drift, and that nothing can show through the header.

     node test/logger-header-steady.test.js                                 */
const {boot}=require('./probe.js');

let pass=0,fail=0;
const ok=(cond,what,detail)=>{if(cond){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+(detail?' — '+detail:''))}};

const PHONES=[['SE',375,667],['13',390,844],['Pro Max',430,932]];
const FRAMES="new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))";

/* In the page: a recorder that reads the header every animation frame. */
const RECORDER=`window.__rec=[];window.__recOn=true;(function f(){if(!window.__recOn)return;
  const ab=document.querySelector('.appbar'),A=ab.getBoundingClientRect();
  const parts=[...ab.querySelectorAll('#barTitle,#barSub,.logbar,.logbar .iconbtn,.logbar .logstat,.logbar .btn')].map(e=>{const r=e.getBoundingClientRect();return [r.left,r.top-A.top,r.width,r.height].map(v=>Math.round(v*100)/100).join(',')}).join('|');
  const ex=document.querySelector('.exblock').getBoundingClientRect();
  window.__rec.push({y:scrollY,top:A.top,h:A.height,parts,exT:ex.top});requestAnimationFrame(f)})();1`;

(async()=>{
  for(const lang of ['uk','en'])for(const [name,w,h] of PHONES){
    const tag=lang+' '+name+': ';
    const a=await boot({lang,seed:'lifter',page:{viewport:{width:w,height:h},isMobile:true,hasTouch:true,deviceScaleFactor:3},
      state:"beginDay(ST.mesos.find(m=>m.active),0,4);"});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const p=a.page;
    /* The app bar off the workout, before one is opened: what "one row again" comes back to. In the
       new design (everyone's since 14 Dec) Sport docks its segmented switch into the bar, so the
       height is read off the app rather than assumed to be the classic single row. */
    const bar0=await p.evaluate(()=>{NAV=[];TAB='train';render();const ab=document.querySelector('.appbar');
      return{log:ab.classList.contains('log'),row:document.getElementById('barRow').innerHTML,h:ab.getBoundingClientRect().height}});
    ok(!bar0.log&&bar0.row===''&&bar0.h>0,tag+'off the workout, before one is opened, the app bar has no totals row',JSON.stringify(bar0));
    await a.screen('openLog()','.logbar');
    await p.evaluate(()=>document.fonts.ready);
    await p.evaluate(()=>{window.__shifts=[];new PerformanceObserver(l=>{l.getEntries().forEach(e=>{if(!e.hadRecentInput)window.__shifts.push(e.value)})}).observe({type:'layout-shift',buffered:false})});

    /* 0. One layer. */
    const layer=await p.evaluate(()=>{
      const ab=document.querySelector('.appbar'), lb=document.querySelector('.logbar');
      const stickyInPage=[...document.querySelectorAll('main *')].filter(e=>{const c=getComputedStyle(e);return(c.position==='sticky'||c.position==='fixed')&&parseFloat(c.top)<=ab.getBoundingClientRect().height}).map(e=>e.className);
      return{inside:ab.contains(lb),count:document.querySelectorAll('.logbar').length,stickyInPage,abPos:getComputedStyle(ab).position}});
    ok(layer.inside&&layer.count===1&&layer.abPos==='sticky',tag+'the totals bar is a row of the app bar — one sticky layer',JSON.stringify(layer));
    ok(!layer.stickyInPage.length,tag+'nothing in the page is sticky at the top under the header',layer.stickyInPage.join(','));
    /* The layout lint skips the app bar (it is chrome), so the header's own
       taps are measured here: every button at least 44 x 44 pt. A button that
       is hidden on this screen (the lamp, which stands on Sport only) is not a tap. */
    const taps=await p.evaluate(()=>[...document.querySelectorAll('.appbar button')].filter(b=>!b.hidden).map(b=>{const r=b.getBoundingClientRect();return[b.getAttribute('aria-label')||b.textContent.trim(),Math.round(r.width*10)/10,Math.round(r.height*10)/10]}));
    ok(taps.length>=2&&taps.every(t=>t[1]>=44&&t[2]>=44),tag+'every button in the header is at least 44 x 44',JSON.stringify(taps));

    /* 1. A smooth scroll, every frame. */
    await p.evaluate(RECORDER);
    await p.mouse.move(w/2,h*0.7);
    for(let i=0;i<60;i++){await p.mouse.wheel(0,12);await p.waitForTimeout(16)}
    await p.waitForTimeout(250);
    for(let i=0;i<20;i++){await p.mouse.wheel(0,-9);await p.waitForTimeout(16)}
    await p.waitForTimeout(250);
    const rec=await p.evaluate(()=>{window.__recOn=false;return window.__rec});
    const ys=new Set(rec.map(r=>Math.round(r.y)));
    ok(rec.length>60&&ys.size>20,tag+'the scroll was recorded frame by frame',rec.length+' frames, '+ys.size+' positions');
    const tops=new Set(rec.map(r=>r.top.toFixed(2))), hs=new Set(rec.map(r=>r.h.toFixed(2))), parts=new Set(rec.map(r=>r.parts));
    ok(tops.size===1&&[...tops][0]==='0.00',tag+'every frame: the header stays at the top, 0 px of movement',[...tops].join(','));
    ok(hs.size===1,tag+'every frame: the header keeps its height',[...hs].join(','));
    ok(parts.size===1,tag+'every frame: title, day, clock, totals and Finish stay where they are to the pixel',parts.size+' different layouts');
    const odd=[];
    for(let i=1;i<rec.length;i++){const r=rec[i],q=rec[i-1],dy=r.y-q.y,dex=q.exT-r.exT;if(Math.abs(dex-dy)>0.5)odd.push(r.y+':'+dex.toFixed(2)+'/'+dy.toFixed(2))}
    ok(!odd.length,tag+'the first exercise moves exactly with the scroll, frame after frame',odd.slice(0,4).join(' '));

    /* 2. Three real seconds of the clock, every frame. */
    await p.evaluate(()=>window.scrollTo(0,320));
    await p.evaluate(FRAMES);
    await p.evaluate(RECORDER);
    await p.waitForTimeout(3300);
    const tick=await p.evaluate(()=>{window.__recOn=false;return{parts:[...new Set(window.__rec.map(r=>r.parts))].length,h:[...new Set(window.__rec.map(r=>r.h))].length,n:window.__rec.length}});
    ok(tick.n>60&&tick.parts===1&&tick.h===1,tag+'three seconds of the clock ticking move nothing in the header',JSON.stringify(tick));
    const ticks=await p.evaluate(async(FR)=>{
      const frames=()=>eval(FR), out=[];
      for(const s of [5,599,600,3599,3600]){
        ST.draft.started=Date.now()-s*1000;updateHeader();await frames();
        const st=[...document.querySelectorAll('.logbar .logstat')].map(e=>e.getBoundingClientRect());
        out.push({txt:document.getElementById('durv').textContent,l2:st[1].left.toFixed(2),l3:st[2].left.toFixed(2),
          h:document.querySelector('.appbar').getBoundingClientRect().height.toFixed(2),fit:[...document.querySelectorAll('.logbar .logstat span')].every(e=>e.scrollWidth<=e.clientWidth)});
      }
      return out},FRAMES);
    ok(ticks.map(t=>t.txt).join(' ')==='0:05 9:59 10:00 59:59 1:00:00',tag+'the clock reads 0:05, 9:59, 10:00, 59:59, 1:00:00',ticks.map(t=>t.txt).join(' '));
    ok(new Set(ticks.map(t=>t.l2+'/'+t.l3+'/'+t.h)).size===1,tag+'the sets and stimulus stay put as the clock gains digits, the hour included',JSON.stringify(ticks));
    ok(ticks.every(t=>t.fit),tag+'every total\'s name fits its box');

    /* 3. No stray lines in the header. */
    const see=await p.evaluate(async(FR)=>{
      const frames=()=>eval(FR), bad=[];
      const max=Math.min(1400,document.documentElement.scrollHeight-innerHeight);
      for(let y=0;y<=max;y+=37){
        window.scrollTo(0,y);await frames();
        const ab=document.querySelector('.appbar'),A=ab.getBoundingClientRect();
        for(let py=A.top+0.5;py<A.bottom;py+=(py>A.bottom-3?0.5:3))for(let px=2;px<innerWidth;px+=9){
          const e=document.elementFromPoint(px,py);
          if(!e||!ab.contains(e)){bad.push(y+'@'+px+','+py.toFixed(1)+':'+(e?e.tagName+'.'+e.className:'none'));if(bad.length>5)return bad}
        }
      }
      return bad},FRAMES);
    ok(!see.length,tag+'nothing beneath shows through any point of the header, its bottom edge included',see.join(' '));
    const lines=await p.evaluate(()=>{
      const ab=document.querySelector('.appbar'), out=[];
      [ab].concat([...ab.querySelectorAll('*')]).forEach(e=>{
        const c=getComputedStyle(e), r=e.getBoundingClientRect(); if(!r.width||!r.height||c.visibility==='hidden')return;
        ['Top','Bottom'].forEach(s=>{if(parseFloat(c['border'+s+'Width'])>0&&c['border'+s+'Style']!=='none')out.push(e.className+':'+s)});
        if(c.boxShadow&&c.boxShadow!=='none')out.push(e.className+':shadow');
        if(parseFloat(c.outlineWidth)>0&&c.outlineStyle!=='none')out.push(e.className+':outline');
      });
      return out});
    ok(lines.length===1&&lines[0]==='logbar:Bottom',tag+'the header draws exactly one line: the totals bar\'s bottom edge',lines.join(','));

    const shifts=await p.evaluate(()=>window.__shifts.reduce((s,v)=>s+v,0));
    ok(shifts===0,tag+'no layout shift while scrolling and ticking',String(shifts));

    /* 4. A long day name, a font swap. */
    const keep=await p.evaluate(async(FR)=>{
      const frames=()=>eval(FR), H=()=>document.querySelector('.appbar').getBoundingClientRect().height, L=()=>{const a=document.querySelector('.appbar').getBoundingClientRect(),l=document.querySelector('.logbar').getBoundingClientRect();return(l.top-a.top).toFixed(2)+'/'+(a.bottom-l.bottom).toFixed(2)};
      const before=H()+'|'+L();
      const was=ST.draft.title;ST.draft.title=Object.assign({},was,{name:'Upper body — heavy horizontal pull with rear delts and arm accessories'});
      render();await frames();const long=H()+'|'+L();ST.draft.title=was;render();await frames();
      const st=document.createElement('style');st.textContent='.appbar h1{font-size:30px!important}.appbar .sub{font-size:17px!important}';
      document.head.appendChild(st);await frames();const swap=H()+'|'+L();st.remove();await frames();
      return{before,long,swap}},FRAMES);
    ok(keep.long===keep.before,tag+'a long day name keeps the header and its totals row in place',JSON.stringify(keep));
    ok(keep.swap===keep.before,tag+'a font swap keeps the header and its totals row in place, without a redraw',JSON.stringify(keep));

    /* 5. A redraw of the same workout does not scroll the page. */
    const moved=await p.evaluate(async(FR)=>{
      const frames=()=>eval(FR);
      window.scrollTo(0,250);await frames();
      let calls=0;const real=window.scrollTo;window.scrollTo=function(){calls++;return real.apply(window,arguments)};
      render();await frames();
      window.scrollTo=real;
      return{calls,y:window.scrollY}},FRAMES);
    ok(moved.calls===0&&Math.abs(moved.y-250)<1,tag+'a redraw half-way down leaves the page alone — a flick on an iPhone is not stopped',JSON.stringify(moved));

    /* 6. Leaving the workout takes the totals row away with it. */
    const off=await p.evaluate(async(FR)=>{const frames=()=>eval(FR);NAV=[];TAB='train';render();await frames();
      const ab=document.querySelector('.appbar');return{log:ab.classList.contains('log'),row:document.getElementById('barRow').innerHTML,h:ab.getBoundingClientRect().height}},FRAMES);
    ok(!off.log&&off.row===''&&Math.abs(off.h-bar0.h)<1,tag+'off the workout the app bar is one row again',JSON.stringify(off)+' before the workout '+JSON.stringify(bar0));

    ok(a.clean(),tag+'nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
