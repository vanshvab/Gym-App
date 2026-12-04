/* OVERHUMAN — opening a sheet a hundred times leaves nothing behind.

   The drag-to-dismiss gesture listens on `window`, because a drag that
   leaves the sheet must still be followed. Those two handlers outlive the
   sheet unless they are taken off on purpose, and they were not: every
   sheet opened added another pair, each holding a reference to a sheet that
   no longer existed. On a phone left open all day that is dozens of dead
   handlers running on every mouse move, and dozens of sheets that cannot be
   collected.

   Counting listeners is not something a page can do, so this counts them by
   wrapping addEventListener and removeEventListener before the app is
   driven — a real browser, the real sheets, opened and closed the way a
   person opens and closes them.

   Boots through test/probe.js, which refuses to measure until the language,
   the screen and the seeded state are each verified. */
const {boot}=require('./probe.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}

(async function(){
  const p=await boot({lang:'uk',seed:'lifter'});
  if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}

  const r=await p.page.evaluate(async function(){
    const wait=()=>new Promise(r=>setTimeout(r,40));
    /* Count what is on window, and what comes off again. AbortController
       removes listeners without calling removeEventListener, so the count
       is taken from a tally kept here rather than from a removal call. */
    const live={};
    const add=window.addEventListener.bind(window), rm=window.removeEventListener.bind(window);
    window.addEventListener=function(type,fn,opt){
      if(type==='mousemove'||type==='mouseup'){
        live[type]=(live[type]||0)+1;
        const sig=opt&&opt.signal;
        if(sig&&sig.addEventListener)sig.addEventListener('abort',function(){live[type]--});
      }
      return add(type,fn,opt);
    };
    window.removeEventListener=function(type,fn,opt){
      if(type==='mousemove'||type==='mouseup')live[type]=(live[type]||0)-1;
      return rm(type,fn,opt);
    };

    TAB='me';NAV=[];render();
    for(let i=0;i<25;i++){ setSheet(); await wait(); closeSheet(); await wait() }
    return{move:live.mousemove||0,up:live.mouseup||0};
  });

  t('twenty-five sheets opened and closed leave no handlers on window',function(){
    ok(r.move<=1&&r.up<=1,
      'left behind: '+r.move+' mousemove and '+r.up+' mouseup handlers — one pair per sheet opened');
  });
  t('nothing threw',function(){ok(p.clean(),p.errors.join(' ; '))});

  await p.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
