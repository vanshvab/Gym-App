/* OVERHUMAN — the gestures do not steal from each other
   Two sideways-and-downward gestures live on top of every screen: a sheet
   that closes when it is pulled down, and a swipe that moves between tabs.
   Both are easy to get right on their own and easy to get wrong together —
   most of the swipe's code is about where it must NOT fire, and none of that
   can be checked by reading it.

     node test/gestures.test.js

   Real TouchEvents, not a synthetic click: a programmatic call would pass
   while the thing under a thumb did something else.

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
const is=(got,want,what)=>{if(got===want){pass++;console.log('PASS '+what)}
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
  const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true});
  const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,140)));
  await p.goto('http://localhost:'+port+'/',{waitUntil:'load'});  // not networkidle: on a busy machine the network is quiet before the last script has run
  await p.evaluate(require('./probe.js').SIGNBACK+'save();render()');       // signed in: without an account there is only the sign-in screen (test/signin-gate.test.js)
  await p.waitForTimeout(800);
  await p.addScriptTag({path:path.join(__dirname,'fixture-lifter.js')});
  await p.evaluate(()=>{ST.onboard={done:true,auth:true,imp:true,you:true};save();seedDemo()});
  await p.waitForTimeout(500);

  const swipe=(x0,y0,dx,dy,sel)=>p.evaluate(({x0,y0,dx,dy,sel})=>{
    const el=sel?document.querySelector(sel):document.body;
    if(!el)return false;
    const T=(type,x,y,empty)=>el.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,
      touches:empty?[]:[new Touch({identifier:1,target:el,clientX:x,clientY:y})],
      changedTouches:[new Touch({identifier:1,target:el,clientX:x,clientY:y})]}));
    T('touchstart',x0,y0,false);
    for(let k=1;k<=4;k++)T('touchmove',x0+dx*k/4,y0+dy*k/4,false);
    T('touchend',x0+dx,y0+dy,true);
    return true;
  },{x0,y0,dx,dy,sel});
  const tab=()=>p.evaluate(()=>TAB);
  const root=t=>p.evaluate(x=>{TAB=x;NAV=[];if(typeof closeSheet==='function')closeSheet();render()},t);
  const after=async(fn)=>{await fn();await p.waitForTimeout(220);return tab()};

  /* ---------- it works ---------- */
  await root('train');
  is(await after(()=>swipe(200,400,-150,0)),'food','left moves to the next tab');
  is(await after(()=>swipe(200,400,-150,0)),'prog','and on to the one after');
  is(await after(()=>swipe(200,400,150,0)),'food','right moves back');

  /* ---------- the ends do not wrap ----------
     A flick at the last tab landing on the first is disorienting: there is no
     bar animation here to show it happened. */
  /* The first tab of the bar: Health in the new design, everyone's since 14 Dec (Ivan: "Він вже має
     бути у всіх"; tab order Health · Sport · Food · Analytics · More, Ivan 10 Dec). */
  is(await p.evaluate(()=>SWIPE_TABS[0]),'health','the first swipe tab is Health: the new design is on by default');
  await root('health');
  is(await after(()=>swipe(200,400,150,0)),'health','right from the first tab stays put');
  await root('me');
  is(await after(()=>swipe(200,400,-150,0)),'me','left from the last tab stays put');

  /* ---------- where it must not fire ---------- */
  await root('train');
  await p.evaluate(()=>gyPickSheet());await p.waitForTimeout(300);     // (Settings, the sheet this was, is a screen since 20 Dec)
  is(await after(()=>swipe(200,400,-150,0)),'train','not under an open sheet');
  await p.evaluate(()=>closeSheet());await p.waitForTimeout(150);

  await p.evaluate(()=>{TAB='train';NAV=[{screen:'lib',params:{}}];render()});
  await p.waitForTimeout(250);
  is(await after(()=>swipe(200,400,-150,0)),'train','not inside a screen, where back is the way out');

  await root('train');
  is(await after(()=>swipe(200,400,-150,-140)),'train','not on a slanted scroll');
  is(await after(()=>swipe(200,400,-40,0)),'train','not on a short drag');
  is(await after(()=>swipe(8,400,-150,0)),'train','not from the screen edge, which iOS reads as back');

  /* A sideways scroller is built here rather than hunted for: render()
     replaces the view and takes any real one with it, and the rule under
     test is about the element, not about which screen it sits on. */
  await root('train');
  await p.evaluate(()=>{const d=document.createElement('div');d.id='__sc';
    d.style.cssText='overflow-x:auto;white-space:nowrap;width:200px;height:60px';
    d.innerHTML='<div style="width:900px;height:40px"></div>';
    document.querySelector('#view').appendChild(d)});
  await p.waitForTimeout(150);
  const box=await p.evaluate(()=>{const r=document.querySelector('#__sc').getBoundingClientRect();
    return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}});
  is(await after(()=>swipe(box.x,box.y,-150,0,'#__sc')),'train','not over something that scrolls sideways');
  await p.evaluate(()=>document.querySelector('#__sc').remove());
  is(await after(()=>swipe(box.x,box.y,-150,0)),'food','but the same spot swipes once that is gone');

  /* ---------- the sheet still closes on a pull ---------- */
  await root('train');
  await p.evaluate(()=>gyPickSheet());await p.waitForTimeout(300);     // (Settings, the sheet this was, is a screen since 20 Dec)
  ok(await p.evaluate(()=>!!document.querySelector('#scrim')),'a sheet opens');
  await p.evaluate(()=>{
    const bar=document.querySelector('.grabwrap'), sh=document.querySelector('.sheet');
    const r=bar.getBoundingClientRect(), x=r.x+r.width/2, y=r.y+r.height/2;
    const T=(n,t,cy,empty)=>n.dispatchEvent(new TouchEvent(t,{bubbles:true,cancelable:true,
      touches:empty?[]:[new Touch({identifier:1,target:n,clientX:x,clientY:cy})]}));
    T(bar,'touchstart',y,false);
    [40,140,300,420].forEach(d=>T(sh,'touchmove',y+d,false));
    T(sh,'touchend',y+420,true);
  });
  await p.waitForTimeout(500);
  ok(!(await p.evaluate(()=>!!document.querySelector('#scrim'))),'and a pull down closes it');
  is(await tab(),'train','without the pull also changing the tab underneath');

  ok(!errs.length,'nothing threw'+(errs.length?': '+errs[0]:''));
  await b.close(); srv.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
