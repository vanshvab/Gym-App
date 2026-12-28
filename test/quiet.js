/* Not a test file: the wait a sweep takes between its steps. A sweep used to give every step a fixed time
   ("reset, 500 ms; open, 450 ms; leave, 900 ms") and spent two thirds of its run asleep. `quiet(page, most)`
   lets the page do what it would have done in those `most` ms, and returns the moment it has:
     - animations that have an end, frame callbacks, requests and a step in the browser's history run in their own
       real time and are waited for;
     - once none of those is going, a timer the page set that falls due within the `most` ms is run at once,
       the earliest first, and so is whatever it sets in turn that would still have been due in time, counted
       from when its parent was due (the sheet guard's 900 ms look, a 30 ms warm-up loop): nothing is skipped,
       only the idle time before it;
     - then two frames with nothing going.
   A timer due after the `most` ms is left alone: the fixed wait did not see it either. A page that never
   comes to rest is read when the old wait would have read it, so this is never slower and never earlier than
   "everything due has happened". The page's clock stands still in these tests (probe.js, o.clock), so the
   page cannot tell a timer run early from one run on time; a test whose page reads the time between its
   steps keeps its fixed wait. A page nobody has `watch`ed, or reloaded since, gets the whole `most`. */
function watching(){
  if(window.__quiet)return;
  const q=window.__quiet={t:new Map(),raf:new Set(),net:0,n:0,ahead:0};
  const st=window.setTimeout,ct=window.clearTimeout,rf=window.requestAnimationFrame,cf=window.cancelAnimationFrame,ft=window.fetch;
  q.st=st.bind(window);q.ct=ct.bind(window);q.rf=rf.bind(window);
  window.setTimeout=function(f,d){
    const a=[].slice.call(arguments,2),run=function(){q.t.delete(id);return typeof f==='function'?f.apply(window,a):(0,eval)(String(f))};
    const id=st.call(window,run,d);
    const real=performance.now()+(+d||0);
    q.t.set(id,{real:real,due:real+q.ahead,n:q.n++,run:run});return id};   // set by a timer run early: counted from when that one was due
  window.clearTimeout=function(id){q.t.delete(id);return ct.call(window,id)};
  window.requestAnimationFrame=function(f){const id=rf.call(window,function(ts){q.raf.delete(id);return f(ts)});q.raf.add(id);return id};
  window.cancelAnimationFrame=function(id){q.raf.delete(id);return cf.call(window,id)};
  /* a step back in the browser's history lands in a task of its own, some frames later: in the air until it has */
  ['back','forward','go'].forEach(function(k){const h=history[k];history[k]=function(){
    q.net++;let open=true;const done=function(){if(open){open=false;q.net--;window.removeEventListener('popstate',done,true)}};
    window.addEventListener('popstate',done,true);st.call(window,done,2000);return h.apply(history,arguments)}});
  if(ft)window.fetch=function(){q.net++;const done=function(){q.net--};const p=ft.apply(window,arguments);p.then(done,done);return p};
}
async function watch(page){await page.evaluate(watching)}
/* Every animation of the page played `rate` times as fast (the browser's own animation speed control, the
   one in DevTools): each still starts, runs through and ends with its events, in the same order; only the
   watching is shorter. For a sweep that judges where a screen ENDS UP. Not for a test that acts while
   something is still moving, reads a frame of the way, or measures time. */
async function hurry(page,rate){
  const s=await page.context().newCDPSession(page);
  await s.send('Animation.enable');await s.send('Animation.setPlaybackRate',{playbackRate:rate});
  const got=(await s.send('Animation.getPlaybackRate')).playbackRate;
  if(got!==rate)throw new Error('ASSUMPTION BROKEN — the browser did not take the animation speed: '+got);
}
/* → 'quiet' (came to rest), 'most' (never did: the whole time was given) or 'unwatched'. */
async function quiet(page,most){
  return page.evaluate(function(most){
    const q=window.__quiet;
    if(!q)return new Promise(function(r){setTimeout(function(){r('unwatched')},most)});
    const t0=performance.now(),end=t0+most;
    const moving=function(){
      return q.raf.size||q.net||document.getAnimations().some(function(a){
        return(a.playState==='running'||a.pending)&&a.effect&&isFinite(a.effect.getComputedTiming().endTime)})};
    const next=function(){let b=null,bid;q.t.forEach(function(v,id){if(v.due<=end&&(!b||v.due<b.due||(v.due===b.due&&v.n<b.n))){b=v;bid=id}});return b&&{id:bid,v:b}};
    return new Promise(function(r){
      let calm=0,ran=0;
      const done=function(how){q.ahead=0;q.t.forEach(function(v){v.due=v.real});r(how)};   // back on the page's own time
      (function look(){
        if(performance.now()>=end)return done('most');
        if(moving())calm=0;
        else{
          const d=next();
          if(d&&ran<500){ran++;calm=0;q.ct(d.id);q.t.delete(d.id);q.ahead=Math.max(q.ahead,d.v.due-performance.now());
            try{d.v.run()}catch(e){q.st(function(){throw e},0)}}   // still a page error, as it would have been
          else if(!d&&++calm>2)return done('quiet');
        }
        q.rf(function(){q.st(look,0)});   // a frame, then a task: this turn's own frame callbacks and timers are in
      })();
    });
  },most);
}
module.exports={watch,quiet,hurry};
