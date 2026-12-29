/* OVERHUMAN — the slide between places (Ivan, 11 Dec 16:26, "variant 1"; ui/transition.js)

   What the person sees, through the running app (test/probe.js), iPhone 13,
   new design, English (the main language) and Ukrainian, taps through the
   browser's own input:
   1. a tab: the new page comes in from the side the bar's pill moves to (the
      pill is ui/tabs.js — an independent witness of the direction), the old
      page drifts the other way by ~30 % and fades; 260 ms, ease-out, started
      in the same task as the pill's move;
   2. the first frame of a slide is the screen as it was before the tap, to
      the pixel above the tab bar: the old page and its header kept where
      they stood (a sticky header stays stuck, content under it stays under)
      — nothing jumps when the motion starts;
   3. the stack: a screen opens from the right over the page, Back (the
      header's arrow and the browser's back) closes it to the right and the
      page under it returns from the left at the scroll it was left at;
   4. reduce-motion: only a fade of the new page, nothing slides, no copy of
      the old page;
   5. taps faster than the slide (two tabs, open and Back) end in one page,
      in the right place, with nothing of the motion left behind;
   6. only transform and opacity move (the compositor's work), the tab bar
      never moves while a page slides under it;
   8. while it slides, the old page answers no lookup of the document: no id
      of its own, no tap target, no screen with a bottom bar;
   7. only a move the person made slides: a place the code opens by itself
      (a restore, a step after a save) just appears.

     node test/nav-motion.test.js                                             */
const zlib=require('zlib');
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m)}

/* A PNG from Chrome's screenshot: 8-bit RGB(A), not interlaced. -> {w,h,px,bpp} */
function png(buf){
  let i=8,w=0,h=0,ct=0;const idat=[];
  while(i<buf.length){const n=buf.readUInt32BE(i),ty=buf.toString('ascii',i+4,i+8),d=buf.slice(i+8,i+8+n);
    if(ty==='IHDR'){w=d.readUInt32BE(0);h=d.readUInt32BE(4);ct=d[9];if(d[8]!==8||d[12]!==0)throw new Error('unexpected PNG')}
    if(ty==='IDAT')idat.push(d);i+=12+n}
  const bpp=ct===6?4:3, raw=zlib.inflateSync(Buffer.concat(idat)), st=w*bpp, px=Buffer.alloc(st*h);
  for(let y=0;y<h;y++){const f=raw[y*(st+1)],s=raw.slice(y*(st+1)+1,(y+1)*(st+1)),o=y*st;
    for(let x=0;x<st;x++){const a=x>=bpp?px[o+x-bpp]:0,b=y?px[o-st+x]:0,c=x>=bpp&&y?px[o-st+x-bpp]:0;let v=s[x];
      if(f===1)v+=a;else if(f===2)v+=b;else if(f===3)v+=(a+b)>>1;
      else if(f===4){const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);v+=pa<=pb&&pa<=pc?a:pb<=pc?b:c}
      px[o+x]=v&255}}
  return{w,h,px,bpp};
}
/* Share of pixels that differ by more than a rounding (anti-aliasing) step. */
function diff(a,b){
  const A=png(a),B=png(b);if(A.w!==B.w||A.h!==B.h)return 1;
  let n=0;for(let p=0;p<A.w*A.h;p++){let d=0;for(let k=0;k<3;k++)d=Math.max(d,Math.abs(A.px[p*A.bpp+k]-B.px[p*B.bpp+k]));if(d>24)n++}
  return n/(A.w*A.h);
}

/* Every animation held at its first frame. Written into the elements' style
   and the animation dropped: a paused animation that runs on the compositor
   still shows a later frame in a screenshot. THAW puts the styles back and
   clears the motion away. */
const FREEZE=()=>{window.__nt=[];document.getAnimations().filter(a=>a.playState==='running').forEach(a=>{const e=a.effect.target;a.pause();a.currentTime=0;
  __nt.push([e,e.getAttribute('style')]);try{a.commitStyles()}catch(x){}a.cancel()})};
const PAINTED=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
const THAW=()=>{(window.__nt||[]).reverse().forEach(([e,s])=>{if(s==null)e.removeAttribute('style');else e.setAttribute('style',s)});ntFinish()};
/* The motion of the page and of the old copy, as started. */
const MOTION=()=>{
  const kf=e=>e?e.getAnimations().map(a=>({k:a.effect.getKeyframes().map(f=>({tr:f.transform||null,op:f.opacity==null?null:+f.opacity,props:Object.keys(f).filter(x=>!/^(offset|easing|composite|computedOffset)$/.test(x))})),
    ms:a.effect.getTiming().duration,ease:a.effect.getTiming().easing})):[];
  const p=document.querySelector('#tabbar .tpill'), pa=p?p.getAnimations()[0]:null;
  const px=s=>s?+(/translateX\((-?[\d.]+)px\)/.exec(s)||[0,0])[1]:0;
  const g=document.querySelector('main.nt-ghost');
  return{view:kf(document.getElementById('view')),ghost:kf(g),ghosts:document.querySelectorAll('main.nt-ghost').length,
    gz:g?g.style.zIndex:null,
    /* what code looking the document up could still find in the old page */
    leak:g?[...g.querySelectorAll('[id],[onclick],.has-bar')].filter(e=>e.hasAttribute('onclick')||e.classList.contains('has-bar')||(e.id&&!ntCssIds().has(e.id))).length:0,pill:pa?Math.sign(px(pa.effect.getKeyframes()[1].transform)-px(pa.effect.getKeyframes()[0].transform)):0};
};
/* A control the person taps that runs `js` (the app's rows are such buttons:
   onclick="go('history')"); the click is a real event, as a finger's is. */
const BYHAND=js=>{const b=document.createElement('button');b.setAttribute('onclick',js);document.body.appendChild(b);b.click();b.remove()};
/* What a move starts is looked at in the page, in the very event that made the
   move: `look` runs on the window after the app's own handler, before the next
   frame. Asked for in a second request instead, the answer depends on the
   machine: on a busy one the 160 ms fade was over before the question came, and
   main went red over nothing (#580, 24 Dec). No event is an error, not silence. */
const during=async(page,ev,look,act)=>{
  await page.evaluate(([ev,look])=>{window.__seen=undefined;
    window.addEventListener(ev,()=>{try{__seen={v:(0,eval)('('+look+')')()}}catch(e){__seen={e:e.message}}},{once:true})},[ev,look.toString()]);
  await act();
  await page.waitForFunction(()=>window.__seen!==undefined,null,{timeout:5000}).catch(()=>{throw new Error('ASSUMPTION BROKEN: no '+ev+' reached the page')});
  const r=await page.evaluate(()=>__seen);if(r.e)throw new Error(r.e);return r.v;
};
const tapSee=(page,sel,look)=>during(page,'click',look||MOTION,()=>page.tap(sel));
const handSee=(page,js)=>during(page,'click',MOTION,()=>page.evaluate(BYHAND,js));
const sx=tr=>{const m=/translate3d\((-?[\d.]+)%/.exec(tr||'');return m?+m[1]:0};

(async()=>{
  const A=await boot({lang:'en',seed:'lifter',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}});
  if(!A){console.log('SKIP: playwright is not installed here');process.exit(1)}
  const pg=A.page;
  const open=async(lang,tab)=>{await pg.evaluate(a=>{ST.settings.newDesign=true;ST.settings.lang=a.lang;save();NAV=[];TAB=a.tab;render();window.scrollTo(0,0)},{lang,tab});await A.settled()};
  const barTop=()=>pg.evaluate(()=>document.getElementById('tabbar').getBoundingClientRect().top);
  const shotAbove=async()=>pg.screenshot({clip:{x:0,y:0,width:390,height:Math.floor(await barTop())}});

  for(const lang of ['en','uk']){
    /* 1. each move along the bar, both ways */
    await t(lang+': a tab slides in from the side the pill moves to, the old page drifts ~30 % back and fades, 260 ms ease-out',async()=>{
      const seq=['health','train','food','prog','me','food','health','prog','train','me','health'];
      await open(lang,seq[0]);
      for(let i=1;i<seq.length;i++){
        await A.settled();
        const m=await tapSee(pg,'#tabbar [data-tab="'+seq[i]+'"]');
        const from=seq[i-1]+'→'+seq[i];
        ok(m.pill!==0,from+': the pill did not move (no witness)');
        ok(m.view.length===1,from+': the page has '+m.view.length+' animations');
        const v=m.view[0], g=m.ghost[0];
        ok(Math.sign(sx(v.k[0].tr))===m.pill&&Math.abs(sx(v.k[0].tr))===100&&v.k[1].tr==='none',from+': the page comes from '+v.k[0].tr+', the pill went '+(m.pill>0?'right':'left'));
        ok(v.ms===260&&/cubic-bezier/.test(v.ease),from+': '+v.ms+' ms '+v.ease);
        ok(m.ghosts===1&&g,from+': '+m.ghosts+' copies of the old page');
        ok(m.leak===0,from+': the old page still answers '+m.leak+' lookups (an id, a tap, a bottom bar)');
        ok(Math.sign(sx(g.k[1].tr))===-m.pill&&Math.abs(sx(g.k[1].tr))===30&&g.k[1].op===0&&g.k[0].op===1,from+': the old page goes to '+g.k[1].tr+' opacity '+g.k[1].op);
      }
    });

    /* 2. the first frame is the screen as it was */
    for(const [a,b,scroll] of [['health','food',0],['food','health',0],['prog','me',600],['health','train',0],['train','prog',0]]){
      await t(lang+': '+a+'→'+b+(scroll?' (scrolled '+scroll+')':'')+': the first frame of the slide is the screen before the tap, to the pixel',async()=>{
        await open(lang,a);
        if(scroll){await pg.evaluate(y=>window.scrollTo(0,y),scroll);await pg.waitForTimeout(150)}
        const before=await shotAbove();
        await tapSee(pg,'#tabbar [data-tab="'+b+'"]',FREEZE);
        await pg.evaluate(PAINTED);
        const first=await shotAbove();
        const d=diff(before,first);
        await pg.evaluate(THAW);
        ok(d<0.002,(d*100).toFixed(2)+' % of the screen changed at the start');
      });
    }

    /* 3. the stack, and the scroll it comes back to */
    await t(lang+': a screen opens from the right; Back closes it to the right and the page returns from the left, at its scroll',async()=>{
      await open(lang,'prog');
      await pg.evaluate(()=>window.scrollTo(0,300));await pg.waitForTimeout(200);
      const y0=await pg.evaluate(()=>window.scrollY);
      ok(y0>100,'More does not scroll ('+y0+')');
      let m=await handSee(pg,"go('history')");
      ok(sx(m.view[0].k[0].tr)===100,'opened from '+m.view[0].k[0].tr);
      ok(m.ghost.length&&sx(m.ghost[0].k[1].tr)===-30,'the page under goes to '+(m.ghost[0]&&m.ghost[0].k[1].tr));
      await A.settled();
      m=await tapSee(pg,':is(#view,#pinhost) .k-back');
      ok(m.gz==='25'&&m.ghost.length&&sx(m.ghost[0].k[1].tr)===100,'the screen leaves to '+(m.ghost[0]&&m.ghost[0].k[1].tr)+', above the page and its header (z '+m.gz+')');
      ok(sx(m.view[0].k[0].tr)===-30&&m.view[0].k[1].tr==='none','the page returns from '+m.view[0].k[0].tr);
      await A.settled();
      const r=await pg.evaluate(()=>({y:window.scrollY,nav:NAV.length,tab:TAB}));
      ok(r.nav===0&&r.tab==='prog','Back went to '+JSON.stringify(r));
      ok(Math.abs(r.y-y0)<=1,'the page came back at '+r.y+', it was left at '+y0);
      /* the browser's back is the same step */
      await pg.evaluate(BYHAND,"go('history')");await A.settled();
      m=await during(pg,'popstate',MOTION,()=>pg.evaluate(()=>history.back()));
      ok(m.gz==='25'&&m.ghost.length&&sx(m.ghost[0].k[1].tr)===100,'the browser back: the screen leaves to '+(m.ghost[0]&&m.ghost[0].k[1].tr));
      await A.settled();
      ok(await pg.evaluate(()=>NAV.length===0),'the browser back did not close the screen');
    });

    /* 5. faster than the slide */
    await t(lang+': taps faster than the slide end in one page, in the right place, nothing of the motion left',async()=>{
      await open(lang,'health');
      await pg.tap('#tabbar [data-tab="food"]');
      await pg.tap('#tabbar [data-tab="prog"]');
      await pg.tap('#tabbar [data-tab="train"]');
      await pg.evaluate(BYHAND,"go('history')");
      await pg.evaluate(BYHAND,'navBack()');
      await pg.evaluate(BYHAND,"go('history')");
      await A.settled();
      const r=await pg.evaluate(()=>({views:document.querySelectorAll('main').length,ghost:document.querySelectorAll('.nt-ghost').length,
        tab:TAB,nav:NAV.map(x=>x.screen).join(),cur:document.querySelector('#tabbar [aria-current="page"]').dataset.tab,
        st:document.getElementById('view').getAttribute('style')||'',anim:document.getElementById('view').getAnimations().length,
        head:document.querySelector('header.appbar').getAnimations().length}));
      ok(r.views===1&&r.ghost===0,r.views+' pages, '+r.ghost+' copies left');
      ok(r.tab==='train'&&r.cur==='train'&&r.nav==='history','ended at '+r.tab+'/'+r.nav+' with '+r.cur+' lit');
      ok(!/background|box-shadow|min-height/.test(r.st),'the page keeps the motion\'s style: '+r.st);
      ok(r.anim===0&&r.head===0,'still moving: page '+r.anim+', header '+r.head);
    });
  }

  /* 6. only the compositor's properties; the bar stands still */
  await t('only transform and opacity animate; the tab bar does not move during a slide',async()=>{
    await open('en','health');
    const props=await tapSee(pg,'#tabbar [data-tab="prog"]',()=>{const s=new Set();
      document.getAnimations().forEach(a=>{if(a.effect.getComputedTiming().endTime!==Infinity)a.pause()});   // held for the reads below
      [document.getElementById('view'),document.querySelector('main.nt-ghost'),document.querySelector('header.appbar')].forEach(e=>{if(e)e.getAnimations().forEach(a=>a.effect.getKeyframes().forEach(f=>Object.keys(f).forEach(k=>s.add(k))))});
      return[...s].filter(k=>!/^(offset|easing|composite|computedOffset)$/.test(k))});
    ok(props.includes('transform'),'nothing slid');
    ok(props.every(p=>p==='transform'||p==='opacity'),'animates '+props.join());
    const tops=[];
    for(const ms of [0,65,130,195,259]){tops.push(await pg.evaluate(ms=>{document.getAnimations().forEach(a=>{if(!a.effect.target.closest('#tabbar')){a.pause();a.currentTime=ms}});
      const r=document.getElementById('tabbar').getBoundingClientRect();return Math.round(r.top*10)/10+'/'+Math.round(r.height*10)/10},ms))}
    await pg.evaluate(()=>document.getAnimations().forEach(x=>{if(x.effect&&x.effect.getComputedTiming().endTime!==Infinity)x.finish()}));
    ok(new Set(tops).size===1,'the bar: '+tops.join(' '));
  });

  /* 7. the code's own moves do not slide */
  await t('a place the code opens on its own (a restore, a step after a save) appears without a slide',async()=>{
    await open('en','health');
    const m=[];
    for(const js of ["NAV=[];TAB='food';render()","go('history')","back()"]){
      await pg.evaluate(js);m.push(await pg.evaluate(MOTION))}
    m.forEach((x,i)=>ok(x.ghosts===0&&x.view.length===0,['tab','open','back'][i]+' moved: '+JSON.stringify(x)));
    /* and one that comes in the middle of a slide ends it: the page it slid from is gone */
    await pg.tap('#tabbar [data-tab="prog"]');
    await pg.evaluate("go('history')");
    const r=await pg.evaluate(MOTION);
    ok(r.ghosts===0&&r.view.length===0,'a slide went on over a page the code opened: '+JSON.stringify(r));
  });

  /* 4. reduce-motion */
  const B=await boot({lang:'en',seed:'lifter',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'}});
  await t('reduce-motion: the new page only fades in; nothing slides, no copy of the old page',async()=>{
    await B.page.evaluate(()=>{ST.settings.newDesign=true;save();NAV=[];TAB='health';render()});await B.settled();
    for(const tab of ['food','health']){
      const m=await tapSee(B.page,'#tabbar [data-tab="'+tab+'"]');
      ok(m.ghosts===0,tab+': a copy of the old page');
      ok(m.view.length===1&&m.view[0].k.every(f=>f.tr===null)&&m.view[0].k[0].op===0&&m.view[0].k[1].op===1,tab+': '+JSON.stringify(m.view));
      await B.settled();
    }
    const m=await handSee(B.page,"go('history')");
    ok(m.ghosts===0&&m.view[0].k.every(f=>f.tr===null),'a screen opened: '+JSON.stringify(m.view));
  });
  await t('no page errors',async()=>ok(A.clean()&&B.clean(),A.errors.concat(B.errors).slice(0,3).join(' | ')));
  await A.close();await B.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  if(fail)process.exit(1);
})();
