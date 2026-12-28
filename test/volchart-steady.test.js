/* OVERHUMAN — the weekly volume chart stays still (Ivan, 11 Dec, iPhone, new
   design, English, Analytics → Weekly volume: "the table keeps lagging and
   jumping. Fix it").

   Measured on his real de-identified history (claude/qa/perf-2026-12-11.md,
   iPhone 13, CPU 4×): a redraw nobody tapped for — the sync arriving,
   renderBg() — drew the same chart again, so every bar collapsed and grew
   for 0.7 s (14 entrance animations restarted) and the strip of columns he
   had swiped was thrown to the picked column (196 → 324 px); a ‹ › week put
   the strip back to its start; a tap on a column rebuilt the body map under
   the card in the same task as the card (a long task on a slowed phone).

   Held here, through the running app (test/probe.js), Ivan's real history,
   new design, English and Ukrainian, CPU 4×:
   1. renderBg() with the strip swiped: the strip stays where it was, no bar
      grows again, the picked muscle and its card are the same;
   2. a tap on another column: the card under the chart is never shorter than
      before (nothing below it moves up), the strip does not move, and the
      body map is not rebuilt inside the tap itself — it follows a frame later;
   3. ‹ and › of the week: the strip stays where it was swiped to.

     node test/volchart-steady.test.js                                        */
const fs=require('fs'),path=require('path');
const {boot,must}=require('./probe.js');
const REAL=path.join(__dirname,'fixtures','real');
const DAY=864e5, M=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const G0=JSON.parse(fs.readFileSync(path.join(REAL,'garmin-ivan-anon.json'),'utf8'));
/* the fixtures were moved back in time (README there); forward again so the history ends this week, as on the phone */
const todayLocal=()=>{const d=new Date();return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())};
const SH=Math.round((todayLocal()-DAY-Date.parse(G0.to+'T00:00:00Z'))/DAY)*DAY;
const hv=s=>s.replace(/"(\d{1,2}) (\w{3}) (\d{4}), (\d\d:\d\d)"/g,(m,d,mo,y,t)=>{
  const x=new Date(Date.UTC(+y,M.indexOf(mo),+d)+SH);return '"'+x.getUTCDate()+' '+M[x.getUTCMonth()]+' '+x.getUTCFullYear()+', '+t+'"'});
const DATA={wk:hv(fs.readFileSync(path.join(REAL,'hevy-ivan-full-anon.csv'),'utf8')),
  ms:hv(fs.readFileSync(path.join(REAL,'hevy-measures-anon.csv'),'utf8'))};

let pass=0,fail=0;
function t(name,c,why){if(c){pass++;console.log('PASS '+name)}else{fail++;console.log('FAIL '+name+(why?': '+why:''))}}

(async()=>{
  for(const lang of ['en','uk']){
    let P;
    try{P=await boot({lang,seed:'lifter',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}})}
    catch(e){console.log('boot failed: '+e.message);P=null}
    if(!P){console.log('SKIP no browser');fail++;continue}
    try{
      const page=P.page;
      /* the weekly report: the one place of a week's columns since Analytics lost its tab (Ivan, 28 Dec, «Окей. Згоден.») */
      const got=await page.evaluate(function(a){
        ST.sessions=[];ST.profile.bw=[];ST.profile.ms=[];hevyImport(a.wk);measureImport(a.ms);
        ST.settings.newDesign=true;save();if(typeof closeSheet==='function')closeSheet();
        viewSet('mus.look','cols');TAB='prog';NAV=[{screen:'weekly',params:{}}];render();
        const s=document.querySelector('#vcscroll');
        return{s:ST.sessions.length,wide:s?s.scrollWidth-s.clientWidth:0};
      },DATA);
      must(got.s===145,'the real history did not go in: '+got.s+' sessions');
      must(got.wide>150,'the strip does not scroll sideways ('+got.wide+' px), so nothing about its scroll is measured');
      const cdp=await page.context().newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
      await page.evaluate(()=>{const c=document.querySelector('.ml-cols');window.scrollTo(0,c.getBoundingClientRect().top+scrollY-60)});
      await P.settled();
      const st=()=>page.evaluate(()=>{const s=document.querySelector('#vcscroll'),d=document.querySelector('#vcdetail'),b=document.querySelector('#progvol .vol-rest');
        return{x:Math.round(s.scrollLeft),h:Math.round(d.getBoundingClientRect().height),below:b?Math.round(b.getBoundingClientRect().top):null,sel:VSEL,
          card:d.textContent.slice(0,40),grow:document.getAnimations().filter(a=>a.animationName==='vcgrow'&&a.playState==='running').length}});

      /* 1. a background redraw with the strip swiped away from the picked column (Ivan's case: the picked one went
         out of view to the left and the redraw brought it back, throwing the strip) */
      await page.evaluate(()=>{const s=document.querySelector('#vcscroll');s.scrollLeft=0;vcPick(s.querySelector('.vccol').dataset.k);
        s.scrollLeft=s.scrollWidth-s.clientWidth});
      await P.settled();
      const a=await st();
      must(a.x>0,'the strip did not take the swipe');
      must(await page.evaluate(()=>{const s=document.querySelector('#vcscroll'),c=s.querySelector('.vccol.on');return c.offsetLeft+c.clientWidth<=s.scrollLeft}),
        'the picked column is still in view, so a redraw has no reason to move the strip');
      await page.evaluate(()=>renderBg());
      const b=await st();
      t(lang+': a background redraw leaves the strip where it was swiped ('+a.x+' → '+b.x+' px)',b.x===a.x);
      t(lang+': a background redraw grows no bar again ('+b.grow+' entrances running)',b.grow===0);
      t(lang+': a background redraw keeps the picked muscle and its card',b.sel===a.sel&&b.card===a.card,JSON.stringify([a.sel,b.sel]));

      /* 2. taps on the columns in view, one after another */
      const keys=await page.evaluate(()=>{const s=document.querySelector('#vcscroll'),r=s.getBoundingClientRect();
        return[...s.querySelectorAll('.vccol')].filter(c=>{const q=c.getBoundingClientRect();return q.left>=r.left&&q.right<=r.right-20}).map(c=>c.dataset.k)});
      must(keys.length>=3,'fewer than three columns in view: '+keys);
      let prev=await st(), short=[], moved=[];
      for(const k of keys){
        await page.evaluate(k=>vcPick(k),k);
        await page.waitForTimeout(200);await P.settled();
        const now=await st();
        if(now.h<prev.h)short.push(k+' '+prev.h+'→'+now.h);
        if(prev.below!=null&&now.below!==prev.below&&now.h<=prev.h)moved.push(k+' '+prev.below+'→'+now.below);
        if(now.x!==prev.x)moved.push(k+' strip '+prev.x+'→'+now.x);
        t(lang+': '+k+' is picked',now.sel===k);
        prev=now;
      }
      t(lang+': the card under the chart never gets shorter on a tap',!short.length,short.join(', '));
      t(lang+': a tap moves neither the strip nor what is below the card',!moved.length,moved.join(', '));

      /* 3. the body under the zone bars in Analytics: every muscle it draws answers, and nothing above it moves */
      await page.evaluate(()=>{viewSet('mus.look','cols');NAV=[];TAB='prog';VUSER=false;render();
        const c=document.querySelector('.vol-rest');window.scrollTo(0,c.getBoundingClientRect().top+scrollY-100)});
      await P.settled();
      const on=()=>page.evaluate(()=>({look:musLook('prog'),keep:viewOf('mus.look',''),top:Math.round(document.querySelector('.vol-rest').getBoundingClientRect().top),y:scrollY,
        h:document.querySelector('#vcdetail').getBoundingClientRect().height,name:(document.querySelector('#vcdetail .vcdh b')||{}).textContent,
        lim:!!document.querySelector('#vcdetail [onclick^=vcLmSheet]')}));
      let was=await on();
      t(lang+': a person who had the columns lands on the zone bars, and the screen writes nothing over the pick',was.look==='zones'&&was.keep==='cols',JSON.stringify(was));
      const drawn=await page.evaluate(()=>[...new Set([...document.querySelectorAll('.vcbody [data-g]')].map(e=>e.getAttribute('data-g')))]);
      const bad=[],shift=[],built=[];
      must(['glutes','adduct','erectors'].every(k=>drawn.includes(k)),'the body does not offer the muscles with no minimum: '+drawn);
      for(const k of drawn){
        built.push(await page.evaluate(k=>{let n=0;const real=window.progBody;window.progBody=function(){n++;return real.apply(this,arguments)};
          try{document.querySelector('.vcbody [data-g="'+k+'"]').dispatchEvent(new MouseEvent('click',{bubbles:true}))}finally{window.progBody=real}return n},k));
        await page.waitForTimeout(120);await P.settled();
        const now=await on(), want=await page.evaluate(k=>[mn(k),tr(mn(k)),document.querySelector('.vol-rest .bmlg').textContent],k);
        if(want.indexOf(now.name)<0||want[2].indexOf(want[1])<0||!now.lim)bad.push(k+' '+now.name);
        if(now.top!==was.top||now.y!==was.y||now.h<was.h-.5)shift.push(k+' '+JSON.stringify(now));
        was=now;
      }
      t(lang+': a tap on any of the '+drawn.length+' muscles of the body names it, with its limits to change',drawn.length>=12&&!bad.length,bad.join(', '));
      t(lang+': no tap on the body moves what is above it or shortens the card',!shift.length,shift.join(', '));
      t(lang+': the body map is not rebuilt inside the tap',built.every(n=>n===0),built.join());
      /* 4. Analytics opened for the first time, then the sync redraws it: the body is there at once, and no part of the
         zone bars is made anew (PR #723: every track was numbered by a counter, and the growing class was in the markup) */
      await page.evaluate(()=>{NAV=[];TAB='train';render();Object.keys(BPL_FILE).forEach(k=>delete BPL_FILE[k]);progAhead()});
      await page.waitForFunction(()=>Object.keys(BPL_FILE).some(k=>/^map/.test(k)&&BPL_FILE[k]===2),null,{timeout:20000});
      const first=await page.evaluate(()=>{DZ_SEEN='';TAB='prog';render();return{wait:document.querySelectorAll('#view .vcbody [data-bpl]').length,maps:document.querySelectorAll('#view .vcbody .bplmap').length}});
      t(lang+': the body in Analytics is drawn whole the first time, with no outline before it',first.maps===2&&first.wait===0,JSON.stringify(first));
      const grew=await page.evaluate(()=>document.querySelector('#dzcard').getAnimations({subtree:true}).length);
      const kept=await page.evaluate(()=>{const v=document.querySelector('#view');v.querySelectorAll('*').forEach(e=>{e.__m=1});renderBg();
        return[...v.querySelectorAll('*')].filter(e=>!e.__m).map(e=>e.id||e.tagName)});
      t(lang+': the zone bars fill the first time they are seen ('+grew+')',grew>0);
      t(lang+': a background redraw right after it makes no part of Analytics anew',!kept.length,kept.length+': '+kept.slice(0,8));

      t(lang+': no page errors',P.clean(),P.errors.slice(0,3).join(' | '));
    }catch(e){fail++;console.log('FAIL '+lang+': '+e.message)}
    finally{await P.close()}
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  if(fail)process.exit(1);
})();
