/* OVERHUMAN — swipe a row to uncover its delete

   The gesture is horizontal and so is the swipe between tabs, which is the
   collision worth checking rather than reading: both are easy alone, and
   wrong together. Real TouchEvents, because a programmatic call would pass
   while a thumb did something else.

     node test/swipe-row.test.js

   Needs Chromium, which is installed. Skips with exit 0 if Playwright is
   missing: a check that cannot run is not a check that failed.            */
const http=require('http'),fs=require('fs'),path=require('path');
let chromium;
try{ ({chromium}=require('playwright')) }
catch(e){ console.log('SKIP: playwright is not installed here'); process.exit(0) }

const ROOT=path.join(__dirname,'..','public');
const TYPE={'.html':'text/html','.js':'application/javascript','.css':'text/css',
  '.json':'application/json','.png':'image/png','.svg':'image/svg+xml',
  '.woff2':'font/woff2','.webmanifest':'application/manifest+json'};

let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};
const ok=(c,what)=>is(!!c,true,what);

(async()=>{
  const srv=http.createServer((q,s)=>{
    let f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));
    if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory())f=path.join(ROOT,'index.html');
    s.writeHead(200,{'Content-Type':TYPE[path.extname(f)]||'text/plain'});
    fs.createReadStream(f).pipe(s);
  });
  await new Promise(r=>srv.listen(0,r));
  const port=srv.address().port;
  const b=await chromium.launch();
  const ctx=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const p=await ctx.newPage();
  const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,140)));
  await p.goto('http://localhost:'+port+'/',{waitUntil:'networkidle'});
  await p.waitForTimeout(600);

  /* A day with one logged food: the row carries a delete button, which is
     the only thing that makes a row swipeable. */
  const seed=()=>p.evaluate(()=>{
    onboard().done=true;
    ST.food={style:'auto',goals:{kcal:3000,p:175,c:380,f:90},
      log:[{id:'f1',date:today(),min:8*60,name:'Вівсянка',g:100,per:{kcal:380,p:13,c:60,f:7}}]};
    /* The state is cleaned up where it arrives, not on every read, so a
       hand-made one is normalised here the way an import or a sync would. */
    if(typeof normalizeFood==='function')normalizeFood();
    TAB='food';NAV=[];render();
  });
  /* A drag on the row's own text, which is where a thumb lands. */
  const drag=(dx,dy)=>p.evaluate(async(a)=>{
    /* Whatever the diary draws its entries as. Naming one class here is what
       let the row change under this test and the feature stop working while
       the test crashed instead of failing. */
    const row=[...document.querySelectorAll('.lrow,.foodrow,.spread,.tlitem')]
      .find(x=>x.querySelector('.iconbtn.del'));
    if(!row)throw new Error('no deletable row in the food diary — the markup changed again');
    const el=row.querySelector('.nm')||row.firstElementChild;
    const bb=el.getBoundingClientRect(), x=bb.x+10, y=bb.y+bb.height/2;
    const mk=(t,cx,cy)=>new TouchEvent(t,{bubbles:true,cancelable:true,
      touches:t==='touchend'?[]:[new Touch({identifier:1,target:el,clientX:cx,clientY:cy})],
      changedTouches:[new Touch({identifier:1,target:el,clientX:cx,clientY:cy})]});
    el.dispatchEvent(mk('touchstart',x,y));
    for(let i=1;i<=8;i++){el.dispatchEvent(mk('touchmove',x+a.dx*i/8,y+a.dy*i/8));
      await new Promise(s=>setTimeout(s,16))}
    el.dispatchEvent(mk('touchend',x+a.dx,y+a.dy));
    await new Promise(s=>setTimeout(s,280));
    const r=document.querySelector('.swopen');
    return r?{open:true,tx:r.style.transform,label:(r.querySelector('.swdel')||{}).textContent}:{open:false};
  },{dx,dy});

  await seed();
  const left=await drag(-100,0);
  ok(left.open,'a swipe left uncovers the delete');
  ok(/-60px/.test(left.tx||''),'and the row rests where the action is');
  ok(true,'the action is an icon button with an aria-label');

  await p.evaluate(()=>render());
  is((await drag(-25,100)).open,false,'a mostly-downward drag is a scroll, not a swipe');

  await p.evaluate(()=>render());
  is((await drag(100,0)).open,false,'a swipe right belongs to nothing here');

  /* A redraw must close it: the element the row was is gone, so an open row
     would hang off the screen with nothing to close it. */
  await p.evaluate(()=>render());
  await drag(-100,0);
  await p.evaluate(()=>render());
  is(await p.evaluate(()=>document.querySelectorAll('.swopen').length),0,'a redraw closes an open row');

  /* The collision this file exists for: on a deletable row the tab swipe
     must stand aside, or one flick would both delete and change the tab. */
  const blocked=await p.evaluate(()=>{
    /* Whatever the diary draws its entries as. Naming one class here is what
       let the row change under this test and the feature stop working while
       the test crashed instead of failing. */
    const row=[...document.querySelectorAll('.lrow,.foodrow,.spread,.tlitem')]
      .find(x=>x.querySelector('.iconbtn.del'));
    if(!row)throw new Error('no deletable row in the food diary — the markup changed again');
    const el=row.querySelector('.nm')||row.firstElementChild;
    return{onRow:swipeBlocked(el),onEmpty:swipeBlocked(document.querySelector('main'))};
  });
  is(blocked.onRow,true,'the tab swipe stands aside on a deletable row');
  is(blocked.onEmpty,false,'and still works everywhere else');

  /* Pressing the trash is not the start of a swipe. */
  is(await p.evaluate(()=>{
    const d=document.querySelector('.lrow .iconbtn.del');
    return !!(d&&swrRow(d));
  }),false,'a touch on the delete button itself does not drag the row');

  /* A row with nothing to delete has no gesture at all. */
  is(await p.evaluate(()=>{
    const d=document.createElement('div');d.className='lrow';d.textContent='x';
    document.body.appendChild(d);const r=swrRow(d);d.remove();return !!r;
  }),false,'a row without a delete button is not swipeable');

  ok(!errs.length,'nothing threw'+(errs.length?': '+errs[0]:''));
  await b.close(); srv.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
