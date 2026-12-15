/* OVERHUMAN — the set pad keeps up with fast thumbs.
   @serial: measures time from a tap to the frame that shows it.

   Ivan, 15 Dec, on the logger's own number pad: «клавіатура не буде лагати…
   треба, щоб воно працювало бездоганно».

   iPhone SE, the CPU slowed four times (a phone, not this machine), both
   languages:
     - 60 taps 50 ms apart — digits, the separator, delete — each lands, in
       order, and the box ends with the number worked out by hand;
     - each tap is on screen within a frame or two: from the finger down to
       the first frame after the box changed, p95 at most 50 ms;
     - Next goes kg → reps → the next set's kg without the page jumping;
     - ticking the set with the pad up leaves the pad where it stands;
     - a key restyles the box it types into, not the page: one value changed
       once made Chrome recalculate the style of all 1698 elements of the
       logger (613 of the food page) — a ":has(…) *" rule in index.html. The
       count is the browser's own (the trace's UpdateLayoutTree), so it does
       not depend on how busy the machine is, as the timing above does.

   The taps are pointer events made in the page on the pad's own keys, so the
   50 ms rhythm is the page's clock and not the test runner's; the pad acts on
   pointerup exactly as on a phone. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

/* The 60 keys: ten rounds of "d , e ⌫ ⌫ ⌫" (each key changes the box, so each
   one can be seen to land), the last round "1 2 , 5 ⌫ 8". */
const KEYS=[];
for(let r=0;r<9;r++){const d=String((r+2)%10), e=String((r+5)%10);KEYS.push(d,'.',e,'del','del','del')}
KEYS.push('1','2','.','5','del','8');
/* What the box holds after each key, by hand, with the language's separator. */
function expected(sep){
  const out=[];
  for(let r=0;r<9;r++){const d=String((r+2)%10), e=String((r+5)%10);out.push(d,d+sep,d+sep+e,d+sep,d,'')}
  out.push('1','12','12'+sep,'12'+sep+'5','12'+sep,'12'+sep+'8');
  return out;
}

/* The trace of a few keys on the pad that is up: the most elements one style
   recalculation touched, and the page's size. */
async function restyled(pg){
  const cdp=await pg.context().newCDPSession(pg), ev=[];
  cdp.on('Tracing.dataCollected',d=>ev.push(...d.value));
  await cdp.send('Tracing.start',{categories:'devtools.timeline,disabled-by-default-devtools.timeline',transferMode:'ReportEvents'});
  await pg.evaluate(()=>new Promise(res=>{const ks=['1','2','del','del','3','del'];let i=0;
    const one=()=>{const b=document.querySelector('#kpad [data-k="'+ks[i]+'"]');
      b.dispatchEvent(new PointerEvent('pointerup',{bubbles:true}));void document.body.offsetHeight;i++;
      if(i<ks.length)setTimeout(one,30);else setTimeout(res,80)};one()}));
  const done=new Promise(r=>cdp.once('Tracing.tracingComplete',r));
  await cdp.send('Tracing.end');await done;await cdp.detach();
  const n=ev.filter(e=>e.name==='UpdateLayoutTree'&&e.ph==='X').map(e=>(e.args&&e.args.elementCount)||0);
  return {recalcs:n.length,max:Math.max(0,...n),page:await pg.evaluate(()=>document.getElementsByTagName('*').length)};
}

const SETUP=()=>{
  ST.settings.autoWarm=false;ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));
  ST.draft.entries.forEach(en=>en.sets.forEach(s=>{s.done=false}));
  const s=ST.draft.entries[0].sets[0];s.w=80;s.reps=8;
  save();TAB='train';NAV=[{screen:'log',params:{}}];render();window.scrollTo(0,0);
};

(async()=>{
  for(const lang of ['uk','en']){
    const P=await boot({lang,seed:'lifter',page:{viewport:{width:375,height:667},isMobile:true,hasTouch:true,colorScheme:'dark'}});
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page, at='SE · CPU ×4 · '+lang;
    await pg.evaluate(SETUP);await pg.waitForTimeout(300);
    /* The first set where a thumb reaches it. */
    await pg.evaluate(()=>{const r=document.querySelector('#sw_0_0').closest('.setrow').getBoundingClientRect();
      window.scrollTo(0,Math.max(0,scrollY+r.top-document.querySelector('.appbar').getBoundingClientRect().bottom-60))});
    await pg.waitForTimeout(150);
    await pg.tap('#sw_0_0');await pg.waitForTimeout(450);
    const cdp=await pg.context().newCDPSession(pg);
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});

    const run=await pg.evaluate(keys=>new Promise(done=>{
      const el=document.getElementById('sw_0_0'), seen=[], lat=[];
      let i=0;
      const one=function(){
        const k=keys[i], b=document.querySelector('#kpad [data-k="'+k+'"]');
        if(!b){seen.push('no key '+k);i=keys.length}
        else{
          const before=el.value, o={bubbles:true,cancelable:true,pointerType:'touch',isPrimary:true,pointerId:1};
          const down=performance.now();
          b.dispatchEvent(new PointerEvent('pointerdown',o));
          b.dispatchEvent(new PointerEvent('pointerup',o));
          seen.push(el.value);
          /* The first frame after the box changed. */
          const look=function(){if(el.value!==before){lat.push(performance.now()-down)}else if(performance.now()-down<1000)requestAnimationFrame(look);else lat.push(1000)};
          requestAnimationFrame(look);
          i++;
        }
        if(i<keys.length)setTimeout(one,50);
        else setTimeout(function(){done({seen,lat,w:ST.draft.entries[0].sets[0].w,focus:document.activeElement.id})},400);
      };
      one();
    }),KEYS);
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});
    const sep=await pg.evaluate(()=>padSep());

    await t('60 fast taps on the set pad each land, in order, and the box ends as worked out by hand · '+at,async()=>{
      is(run.seen,expected(sep),'the box after each key');
      is([run.w,run.focus],[12.8,'sw_0_0'],'the set and the focus');
    });
    await t('each tap is on screen within a frame or two (p95 ≤ 50 ms) · '+at,async()=>{
      const l=run.lat.slice().sort((a,b)=>a-b), q=p=>Math.round(l[Math.min(l.length-1,Math.floor(p*l.length))]*10)/10;
      console.log('  tap → frame, '+at+': p50 '+q(0.5)+' ms, p95 '+q(0.95)+' ms, max '+q(1)+' ms over '+l.length+' taps');
      is(l.length,KEYS.length,'taps measured');
      ok(q(0.95)<=50,'p95 '+q(0.95)+' ms');
    });
    await t('Next goes kg → reps → the next set\'s kg, the page does not jump · '+at,async()=>{
      const S=()=>pg.evaluate(()=>({id:document.activeElement.id,y:Math.round(scrollY*10)/10,
        seen:(()=>{const r=document.activeElement.closest('.setrow').getBoundingClientRect(),hb=document.querySelector('.appbar').getBoundingClientRect().bottom,p=document.getElementById('kpad').getBoundingClientRect().top;return r.top>=hb-0.5&&r.bottom<=p+0.5})()}));
      const inSight=id=>pg.evaluate(id=>{const r=document.getElementById(id).closest('.setrow').getBoundingClientRect(),hb=document.querySelector('.appbar').getBoundingClientRect().bottom,p=document.getElementById('kpad').getBoundingClientRect().top;return r.top>=hb&&r.bottom<=p},id);
      for(const nx of ['sr_0_0','sw_0_1']){
        const was=await S(), sight=await inSight(nx);
        await pg.tap('#kpad [data-k="next"]');await pg.waitForTimeout(450);
        const now=await S();
        is(now.id,nx,'Next went to');
        ok(now.seen,nx+' is not wholly in sight after Next');
        if(sight)is(now.y,was.y,nx+' was in sight and the page moved');
      }
    });
    await t('ticking the set with the pad up leaves the pad where it stands · '+at,async()=>{
      const P0=await pg.evaluate(()=>{const p=document.getElementById('kpad');return p&&Math.round(p.getBoundingClientRect().top*2)/2});
      ok(P0!=null,'the pad is not up');
      await pg.evaluate(()=>document.querySelector('#sw_0_0').closest('.setrow').querySelector('.ck').scrollIntoView({block:'nearest'}));
      const y0=await pg.evaluate(()=>scrollY);
      await pg.evaluate(()=>{const c=document.querySelector('#sw_0_0').closest('.setrow').querySelector('.ck');c.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));c.click()});
      await pg.waitForTimeout(450);
      const r=await pg.evaluate(()=>{const p=document.getElementById('kpad');return{p:p&&Math.round(p.getBoundingClientRect().top*2)/2,done:ST.draft.entries[0].sets[0].done,y:scrollY}});
      ok(r.done,'the set was not ticked');
      is(r.p,P0,'the pad moved');
      is(r.y,y0,'the page moved');
    });
    await t('a key on the set pad restyles the box, not the page (at most 100 elements a recalc) · '+at,async()=>{
      await pg.evaluate(()=>{const f=document.getElementById('sw_0_0');if(!document.getElementById('kpad'))padOpen(f)});
      await pg.waitForTimeout(300);
      const r=await restyled(pg);
      console.log('  set pad, '+at+': at most '+r.max+' of '+r.page+' elements restyled a recalc, '+r.recalcs+' recalcs');
      ok(r.recalcs>0,'no style recalculation traced: the keys did not reach the box');
      ok(r.max<=100,r.max+' of '+r.page+' elements restyled by one key');
    });
    await t('a key on the food pad restyles the box, not the page (at most 100 elements a recalc) · '+at,async()=>{
      await pg.evaluate(()=>{padClose();ST.draft=null;save();NAV=[];openPortion({name:'Tine · Lettmelk 0,5% fett',src:'off',per:{kcal:37,p:3.6,f:0.5,c:4.7},nut:{}});render()});
      await pg.waitForTimeout(500);
      if(!(await pg.$('#kpad')))await pg.evaluate(()=>padOpen(document.getElementById('pf_q')));
      await pg.waitForTimeout(300);
      ok(await pg.evaluate(()=>PADEL&&PADEL.id==='pf_q'),'the food pad is not up on pf_q');
      const r=await restyled(pg);
      console.log('  food pad, '+at+': at most '+r.max+' of '+r.page+' elements restyled a recalc, '+r.recalcs+' recalcs');
      ok(r.recalcs>0,'no style recalculation traced: the keys did not reach the box');
      ok(r.max<=100,r.max+' of '+r.page+' elements restyled by one key');
    });
    await t('nothing threw · '+at,async()=>ok(P.clean(),P.errors.join(' ; ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
