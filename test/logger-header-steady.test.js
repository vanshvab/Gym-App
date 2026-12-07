/* OVERHUMAN — the workout's header holds still while the page scrolls

   What the lifter saw: scrolling the active workout, the header at the top
   jittered — the bar with the clock, the sets and Finish shook up and down.

   The header is two stacked bars: the app bar (title and day) and, under it,
   the logger's totals. The totals bar sat at a height measured from the app
   bar in JavaScript on every render, so anything that changed the app bar's
   height between renders — the brand font arriving, a long day name wrapping
   to a second line — left the two bars overlapping or apart until the next
   redraw, and the redraw then moved them. The clock grew by a digit at 10:00
   and pushed the other totals sideways. A redraw from the sync scrolled the
   page to where it already was, which on an iPhone stops a flick dead.

   Through the running app (test/probe.js), on the shared lifter fixture, in
   both languages, on iPhone SE, 13 and Pro Max:
     · scrolling down in 5 px steps, the app bar and the totals bar keep their
       height, the totals bar only ever moves up until it meets the app bar and
       then stays touching it, and the first exercise moves up exactly 5 px a
       step — no step back, no step of another size;
     · no layout shift is recorded while scrolling or while the clock ticks;
     · a day name too long for the line keeps the app bar its height;
     · the app bar's text changing size (a font swap) does not open a gap or an
       overlap between the two bars, with no redraw in between;
     · the clock at 0:05, 9:59, 10:00 and 59:59 leaves every other total where
       it was;
     · a redraw of the workout while scrolled half-way does not scroll the page.

   WebKit itself cannot be installed in this sandbox, so this runs in Chromium
   with iPhone metrics; the fix is to be confirmed on a real iPhone.

     node test/logger-header-steady.test.js                                 */
const {boot}=require('./probe.js');

let pass=0,fail=0;
const ok=(cond,what,detail)=>{if(cond){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+(detail?' — '+detail:''))}};

const PHONES=[['SE',375,667],['13',390,844],['Pro Max',430,932]];

/* Two animation frames: the scroll has been laid out and painted. */
const FRAMES="new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))";

(async()=>{
  for(const lang of ['uk','en'])for(const [name,w,h] of PHONES){
    const tag=lang+' '+name+': ';
    const a=await boot({lang,seed:'lifter',page:{viewport:{width:w,height:h},isMobile:true,hasTouch:true,deviceScaleFactor:3},
      state:"beginDay(ST.mesos.find(m=>m.active),0,4);"});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const p=a.page;
    await a.screen('openLog()','.logbar');
    await p.evaluate(()=>document.fonts.ready);
    /* Every layout shift from here on is kept. */
    await p.evaluate(()=>{window.__shifts=[];new PerformanceObserver(l=>{l.getEntries().forEach(e=>{if(!e.hadRecentInput)window.__shifts.push(e.value)})}).observe({type:'layout-shift',buffered:false})});

    /* 1. Scrolling in 5 px steps. */
    const rows=await p.evaluate(async(FR)=>{
      const frames=()=>eval(FR), out=[];
      const max=Math.min(900,document.documentElement.scrollHeight-innerHeight);
      for(let y=0;y<=max;y+=5){
        window.scrollTo(0,y);await frames();
        const ab=document.querySelector('.appbar').getBoundingClientRect(),
              lb=document.querySelector('.logbar').getBoundingClientRect(),
              ex=document.querySelector('.exblock').getBoundingClientRect();
        out.push({y:window.scrollY,abH:ab.height,abB:ab.bottom,lbH:lb.height,lbT:lb.top,exT:ex.top});
      }
      return out},FRAMES);
    ok(rows.length>40,tag+'the workout is long enough to scroll 200 px in steps',rows.length+' steps');
    const abH=new Set(rows.map(r=>r.abH.toFixed(2))), lbH=new Set(rows.map(r=>r.lbH.toFixed(2)));
    ok(abH.size===1,tag+'the app bar keeps its height while scrolling',[...abH].join(','));
    ok(lbH.size===1,tag+'the totals bar keeps its height while scrolling',[...lbH].join(','));
    let back=[],odd=[],gap=[];
    for(let i=1;i<rows.length;i++){
      const r=rows[i],q=rows[i-1];
      if(r.lbT>q.lbT+0.01)back.push(r.y);
      const dy=r.y-q.y, dex=q.exT-r.exT;
      if(Math.abs(dex-dy)>0.5)odd.push(r.y+':'+dex.toFixed(2));
      if(r.lbT<=r.abB+0.5&&Math.abs(r.lbT-r.abB)>0.5)gap.push(r.y+':'+(r.lbT-r.abB).toFixed(2));
    }
    ok(!back.length,tag+'the totals bar never moves back down while scrolling down',back.slice(0,5).join(','));
    ok(!odd.length,tag+'the first exercise moves exactly with the finger, step after step',odd.slice(0,5).join(','));
    const stuck=rows.filter(r=>r.y>60);
    ok(stuck.length&&stuck.every(r=>Math.abs(r.lbT-r.abB)<=0.5),tag+'once stuck, the totals bar touches the app bar — no gap, no overlap',
      gap.slice(0,5).join(',')||(stuck[0]&&(stuck[0].lbT-stuck[0].abB).toFixed(2)));

    /* 2. The clock ticks through its widths. */
    const ticks=await p.evaluate(async(FR)=>{
      const frames=()=>eval(FR), out=[];
      for(const s of [5,599,600,3599]){
        ST.draft.started=Date.now()-s*1000;updateHeader();await frames();
        const st=[...document.querySelectorAll('.logbar .logstat')].map(e=>e.getBoundingClientRect());
        out.push({txt:document.getElementById('durv').textContent,
          left2:st[1].left,left3:st[2].left,h:document.querySelector('.logbar').getBoundingClientRect().height});
      }
      return out},FRAMES);
    ok(ticks.map(t=>t.txt).join(' ')==='0:05 9:59 10:00 59:59',tag+'the clock reads 0:05, 9:59, 10:00, 59:59',ticks.map(t=>t.txt).join(' '));
    ok(new Set(ticks.map(t=>t.left2.toFixed(2)+'/'+t.left3.toFixed(2)+'/'+t.h.toFixed(2))).size===1,
      tag+'the sets and stimulus totals stay put as the clock gains a digit',JSON.stringify(ticks));

    const shifts=await p.evaluate(()=>window.__shifts.reduce((s,v)=>s+v,0));
    ok(shifts===0,tag+'no layout shift while scrolling and ticking',String(shifts));

    /* 3. A day name too long for one line. */
    const long=await p.evaluate(async(FR)=>{
      const frames=()=>eval(FR);
      const before=document.querySelector('.appbar').getBoundingClientRect().height;
      const was=ST.draft.dayName;ST.draft.dayName='Upper body — heavy horizontal pull with rear delts and arm accessories, week 3';
      render();await frames();
      const after=document.querySelector('.appbar').getBoundingClientRect().height;
      ST.draft.dayName=was;render();await frames();
      return{before,after}},FRAMES);
    ok(Math.abs(long.before-long.after)<0.01,tag+'a long day name keeps the app bar its height',JSON.stringify(long));

    /* 4. The app bar's text changes size with no redraw (a font swap). */
    const swap=await p.evaluate(async(FR)=>{
      const frames=()=>eval(FR);
      window.scrollTo(0,300);await frames();
      const st=document.createElement('style');st.id='fontswap';
      st.textContent='.appbar h1{font-size:30px!important}.appbar .sub{font-size:17px!important}';
      document.head.appendChild(st);await frames();
      const ab=document.querySelector('.appbar').getBoundingClientRect(),lb=document.querySelector('.logbar').getBoundingClientRect();
      st.remove();await frames();
      return lb.top-ab.bottom},FRAMES);
    ok(Math.abs(swap)<=0.5,tag+'a font swap in the app bar leaves the two bars touching, without a redraw',swap.toFixed(2));

    /* 5. A redraw of the same workout does not scroll the page. */
    const moved=await p.evaluate(async(FR)=>{
      const frames=()=>eval(FR);
      window.scrollTo(0,250);await frames();
      let calls=0;const real=window.scrollTo;window.scrollTo=function(){calls++;return real.apply(window,arguments)};
      render();await frames();
      window.scrollTo=real;
      return{calls,y:window.scrollY}},FRAMES);
    ok(moved.calls===0&&Math.abs(moved.y-250)<1,tag+'a redraw half-way down leaves the page alone — a flick on an iPhone is not stopped',JSON.stringify(moved));

    ok(a.clean(),tag+'nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
