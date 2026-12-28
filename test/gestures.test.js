/* OVERHUMAN — a flick sideways does not change the page
   Ivan, 28 Dec: «Я ще просив прибрати свайп між екранами». A tab changes by a
   tap on the bar and by nothing else: until then a sideways flick anywhere on a
   page threw the person to the neighbouring tab. A sheet still closes when it
   is pulled down, and that does not move the page under it either.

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

  /* ---------- sideways, on every tab, from three heights, both ways ---------- */
  const thumb=require('./thumb.js').swipe;
  for(const x of ['health','train','food','prog','me'])for(const dx of [-170,170]){
    const seen=[];
    for(const y of [120,330,560]){
      await root(x);await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(120);
      await thumb(p,dx<0?290:100,y,dx,0);await p.waitForTimeout(220);seen.push(await tab());
    }
    is(seen.join(' '),[x,x,x].join(' '),x+': a flick '+(dx<0?'left':'right')+' stays on the tab');
    await root(x);
    is(await after(()=>swipe(200,400,dx,0)),x,x+': and so does one on the bare page, '+(dx<0?'left':'right'));
  }
  await root('train');
  await p.tap('#tabbar [data-tab="food"]');await p.waitForTimeout(250);
  is(await tab(),'food','a tap on the bar still changes the tab');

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
