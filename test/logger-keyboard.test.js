/* OVERHUMAN — typing a set with the keyboard up (Ivan's video, 7 Dec, light
   theme, "D1 · Upper Heavy"):
     (1) the tab bar stayed over the number pad and the header kept its full
         height — about three rows of sets were left, with "+ Add set", the
         next movement and "Rest 2:30" showing through under the tab bar;
     (2) every move between fields made the list jump up and down;
     (3) a tap put a caret in the box, so 80 → 60 meant rubbing digits out;
     and "smoother animation".

   Both keyboards an iPhone has: Safari lays it OVER the page (the window
   keeps its height, only visualViewport shrinks — probe.keyboard), and a
   home-screen app, like Ivan's, shrinks the window itself (the viewport is
   really made shorter here). On SE and 13, light and dark:
     - the tab bar is away (hidden from taps and VoiceOver), the header shows
       only the totals row and does not move again while typing;
     - the bar on the keyboard stands on its edge;
     - ten moves with its "Next": each box ends on the same line above the
       bar, wholly visible; the page glides there — frame by frame it never
       turns back and no single frame jumps more than part of the way;
     - a tap selects the box: typing 60 into 80 gives 60;
     - with reduce-motion the move is at once and the tab bar does not slide. 
   @serial: it reads the glide frame by frame; with two other browsers beside it, the frames it gets are the load's (scripts/run-tests.js runs it alone, after the rest). */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

/* iOS keyboard heights with the suggestion bar, as in keyboard-steady. */
const DEVICES=[['se',375,667,304],['13',390,844,336]];

/* The day with every set open, the logger at the top. */
const SETUP=()=>{
  ST.settings.autoWarm=false;ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));
  ST.draft.entries.forEach(en=>en.sets.forEach(s=>{s.done=false}));
  const s=ST.draft.entries[0].sets[0];s.w=80;s.reps=8;
  save();TAB='train';NAV=[{screen:'log',params:{}}];render();window.scrollTo(0,0);
};
const STATE=()=>{
  const f=document.activeElement, row=f&&f.closest&&f.closest('.setwrap'), nb=document.getElementById('numbar');
  const bar=document.getElementById('barRow').getBoundingClientRect(), tb=getComputedStyle(document.getElementById('tabbar'));
  const vv=window.visualViewport, bot=vv.offsetTop+vv.height, n=nb&&nb.getBoundingClientRect();
  const fr=f&&f.getBoundingClientRect(), rr=row&&row.getBoundingClientRect();
  return{id:f&&f.id,kb:document.documentElement.classList.contains('kb'),
    tab:tb.visibility==='hidden'&&+tb.opacity<0.02,barTop:Math.round(bar.top*2)/2,barBot:Math.round(bar.bottom*2)/2,
    title:+getComputedStyle(document.querySelector('.appbar .grow')).opacity,
    nb:n?{t:Math.round(n.top),b:Math.round(n.bottom),shown:getComputedStyle(nb).display!=='none'}:null,bot:Math.round(bot),
    f:fr?{t:fr.top,b:fr.bottom}:null,row:rr?{t:rr.top,b:rr.bottom,h:rr.height}:null};
};
/* Where the page is scrolled to, every frame, for ms — with Next tapped on
   the second frame, so the first samples are surely from before the move. */
const FRAMES=ms=>new Promise(res=>{const out=[],t0=performance.now();let n=0;window.__ft=[];
  (function f(){out.push(Math.round(window.scrollY*10)/10);window.__ft.push(performance.now());
    if(++n===2)document.querySelector('#numbar [data-k="next"]').click();
    if(performance.now()-t0<ms)requestAnimationFrame(f);else res(out)})()});

(async()=>{
  for(const [dev,w,h,kbh] of DEVICES)for(const scheme of ['light','dark'])for(const kind of ['safari','home']){
    const P=await boot({lang:scheme==='light'?'uk':'en',seed:'lifter',page:{viewport:{width:w,height:h},isMobile:true,hasTouch:true,colorScheme:scheme}});
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page, at=dev+' · '+scheme+' · '+kind;
    await pg.evaluate(SETUP);await pg.waitForTimeout(300);
    /* Focus the first weight, then the keyboard rises the way this phone raises it. */
    await pg.evaluate(()=>document.querySelector('#sw_0_0').focus({preventScroll:true}));
    if(kind==='safari')await P.keyboard(kbh,'#sw_0_0');
    else{await pg.setViewportSize({width:w,height:h-kbh});await pg.waitForTimeout(150)}
    await pg.waitForTimeout(700);
    await pg.evaluate(()=>document.getAnimations().forEach(a=>a.finish()));
    const s0=await pg.evaluate(STATE);

    await t('keyboard up: tab bar away, header only the totals, the bar on the keyboard\'s edge · '+at,async()=>{
      ok(s0.kb,'the keyboard was not noticed (html.kb) — the home-screen case is the one Ivan has');
      ok(s0.tab,'the tab bar is still there');
      ok(s0.title<0.02,'the header kept its title row');
      ok(s0.barTop>=0,'the totals row went off the top: '+s0.barTop);
      ok(s0.nb&&s0.nb.shown&&Math.abs(s0.nb.b-s0.bot)<=1,'the bar is not on the keyboard: '+JSON.stringify(s0.nb)+' vs '+s0.bot);
    });
    await t('a tap selects the box: 60 typed into 80 is 60 · '+at,async()=>{
      await pg.evaluate(()=>{const e=document.querySelector('#sw_0_0');e.blur();e.focus({preventScroll:true})});
      await pg.waitForTimeout(50);
      await pg.keyboard.type('60');
      is(await pg.evaluate(()=>[document.querySelector('#sw_0_0').value,ST.draft.entries[0].sets[0].w]),['60',60]);
    });
    await t('ten moves with Next: one line, wholly visible, gliding, the header still · '+at,async()=>{
      const lines=[], bad=[];
      for(let i=0;i<10;i++){
        const before=await pg.evaluate(()=>document.activeElement.id);
        const all=await pg.evaluate(FRAMES,700), at=(await pg.evaluate(()=>window.__ft)).slice(1);
        const frames=all.slice(1);
        const s=await pg.evaluate(STATE);
        if(s.id===before){bad.push('Next did not move from '+before);continue}
        if(!(s.f.t>=s.barBot-0.5&&s.f.b<=s.nb.t+0.5))bad.push(s.id+' not wholly visible: '+Math.round(s.f.t)+'…'+Math.round(s.f.b)+' between '+s.barBot+' and '+s.nb.t);
        if(Math.abs(s.barTop-s0.barTop)>0.5||Math.abs(s.barBot-s0.barBot)>0.5)bad.push('the header moved: '+s.barTop+' → '+s0.barTop);
        if(!s.tab)bad.push('the tab bar came back');
        lines.push(Math.round(s.row.b));
        /* Frame by frame: never back, never one leap. */
        const end=frames[frames.length-1];
        const steps=[];for(let k=1;k<frames.length;k++)steps.push(frames[k]-frames[k-1]);
        const total=end-frames[0], dir=Math.sign(total);
        if(steps.some(d=>dir&&Math.sign(d)===-dir&&Math.abs(d)>1))bad.push(s.id+' turned back on the way: '+frames.join(','));
        /* A leap is most of the way in ONE frame of ordinary length (≤ 34 ms, two frames at 60 Hz). A frame the
           machine delayed carries a long stretch of a time-based glide by itself: that is the load, not a leap
           (13 Dec, 22:41: red inside a loaded merge-queue batch, green alone). An instant scroll still leaps in an
           ordinary frame, and the test still has to see enough ordinary frames to judge at all. */
        const ordinary=steps.map((d,k)=>at[k+1]-at[k]<=34);
        if(Math.abs(total)>30&&ordinary.filter(Boolean).length<3)bad.push(s.id+': too few ordinary frames to judge the glide (the machine is too loaded): '+at.map((x,k)=>k?Math.round(x-at[k-1]):0).join(','));
        else if(Math.abs(total)>30&&steps.some((d,k)=>ordinary[k]&&Math.abs(d)>Math.abs(total)*0.6))bad.push(s.id+' jumped in one frame: '+frames.join(','));
      }
      ok(!bad.length,bad.slice(0,4).join(' | '));
      /* The same line every time the page could reach it (the last rows of the page cannot rise further). */
      const ref=lines[2];
      ok(lines.slice(2,8).every(x=>Math.abs(x-ref)<=3),'the box does not stand in one place: '+lines.join(','));
    });
    await t('keyboard down: the tab bar is back on the bottom edge · '+at,async()=>{
      if(kind==='safari')await P.keyboard(0);else await pg.setViewportSize({width:w,height:h});
      await pg.evaluate(()=>document.activeElement&&document.activeElement.blur());
      await pg.waitForTimeout(600);
      const r=await pg.evaluate(()=>{const b=document.getElementById('tabbar'),c=getComputedStyle(b);return{kb:document.documentElement.classList.contains('kb'),vis:c.visibility,b:Math.round(b.getBoundingClientRect().bottom),h:innerHeight}});
      ok(!r.kb&&r.vis==='visible'&&Math.abs(r.b-r.h)<=1,JSON.stringify(r));
    });
    await t('nothing threw · '+at,async()=>ok(P.clean(),P.errors.join(' ; ')));
    await P.close();
  }

  /* Reduce-motion: nothing slides, the move is at once. */
  {
    const P=await boot({lang:'uk',seed:'lifter',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'}});
    const pg=P.page;
    await pg.evaluate(SETUP);await pg.waitForTimeout(300);
    await pg.evaluate(()=>document.querySelector('#sw_0_0').focus({preventScroll:true}));
    await P.keyboard(336,'#sw_0_0');await pg.waitForTimeout(300);
    await t('reduce-motion: the tab bar does not slide, the move to the next set is at once',async()=>{
      const d=await pg.evaluate(()=>getComputedStyle(document.getElementById('tabbar')).transitionDuration);
      ok(/^0s(, 0s)*$/.test(d),'the tab bar still slides: '+d);
      const fr=(await pg.evaluate(FRAMES,300)).slice(3);
      const moved=fr.filter((x,k)=>k&&Math.abs(x-fr[k-1])>0.5).length;
      is(moved,0,'the page was still moving after the tap: '+fr.join(','));
    });
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
