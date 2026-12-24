/* The public page /uk/ (docs/site/plan.md), served with exactly the headers a visitor gets (public/_headers).
   Ivan, 24 Dec, of the draft: «дуже погано оптимізований для вебу. Переконайся, що все гарно працює для телефону,
   для ширини ПК і великого екрану». So on every size: nothing fails in the console, nothing pushes the page sideways,
   and on a tablet and a computer every scene is exactly one screen under the strip. Until his yes the page is also
   out of search, out of the app and out of the service worker's list.

     node test/site-page.test.js
*/
const fs=require('fs'),path=require('path'),http=require('http');
const {headersFor}=require('./asset-headers.js');
const PUB=path.join(__dirname,'..','public'),rd=f=>fs.readFileSync(path.join(PUB,f),'utf8');
const TYPE={html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',webp:'image/webp',png:'image/png',woff2:'font/woff2'};
const SIZES=[[390,844],[820,1180],[1280,720],[1440,900],[1920,1080],[2560,1440]];
let pass=0,fail=0;
const t=async(n,f)=>{try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+'\n     '+e.message)}};
const none=a=>{if(a.length)throw new Error(a.slice(0,8).join(' | '))};
const files=[];(function walk(d){for(const f of fs.readdirSync(path.join(PUB,d))){const p=d+'/'+f;if(fs.statSync(path.join(PUB,p)).isDirectory())walk(p);else files.push(p)}})('site');
const html=rd('uk/index.html');

(async()=>{
  await t('the page asks search engines to stay away, and the app neither links nor lists it',()=>{
    if(!/<meta name="robots" content="noindex">/.test(html))throw new Error('no noindex');
    none(['index.html','sw.js','manifest.webmanifest'].filter(f=>/["'(]\.?\/?(uk|site)\//.test(rd(f))));
  });
  await t('nothing comes from another host, and every file the page names exists',()=>{
    const src=html+rd('site/site.css')+rd('site/home.js');
    none((src.match(/(?:src|href)="https?:[^"]+|url\(["']?https?:[^)]+/g)||[]));
    none([...html.matchAll(/(?:src|href)="\/([^"#?]*)/g)].map(m=>m[1]).concat([...rd('site/site.css').matchAll(/url\(\/([^)]+)\)/g)].map(m=>m[1]))
      .filter(f=>f&&!fs.existsSync(path.join(PUB,f))));
  });
  await t('the drawn figure says in its file that a model made it, and no picture is heavy',()=>{
    const img=files.filter(f=>/^site\/img\/(front|back)/.test(f));if(img.length<20)throw new Error('only '+img.length+' figure files');
    none(img.filter(f=>!fs.readFileSync(path.join(PUB,f)).includes('trainedAlgorithmicMedia')));
    none(files.filter(f=>fs.statSync(path.join(PUB,f)).size>80*1024));
  });

  const srv=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);const f=path.join(PUB,p.endsWith('/')?p+'index.html':p);
    if(!f.startsWith(PUB)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}
    const h=headersFor(p);delete h['strict-transport-security'];r.writeHead(200,{...h,'content-type':TYPE[f.split('.').pop()]||'application/octet-stream'});r.end(fs.readFileSync(f))});
  await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));const url='http://127.0.0.1:'+srv.address().port+'/uk/';
  const {chromium}=require('playwright');const b=await chromium.launch();
  const open=async(w,h)=>{const c=await b.newContext({viewport:{width:w,height:h},hasTouch:w<700,isMobile:w<700}),p=await c.newPage(),bad=[];
    p.on('console',m=>{if(['error','warning'].includes(m.type()))bad.push(m.text())});p.on('pageerror',e=>bad.push(e.message));p.on('response',r=>{if(r.status()>=400)bad.push(r.status()+' '+r.url())});
    await p.goto(url,{waitUntil:'load'});await p.evaluate(()=>{document.documentElement.style.scrollBehavior='auto';return document.fonts.ready});return{p,c,bad}};

  for(const [w,h] of SIZES)await t(w+'×'+h+': no error, nothing sideways, '+(w<700?'a scene is at most a screen and a half':'every scene is one screen'),async()=>{
    const {p,c,bad}=await open(w,h),n=await p.locator('.scene').count();if(n!==14)throw new Error(n+' scenes');
    for(let i=0;i<n;i++){await p.evaluate(i=>document.querySelectorAll('.scene')[i].scrollIntoView(),i);await p.waitForTimeout(60);
      const o=await p.evaluate(i=>{const s=document.querySelectorAll('.scene')[i],r=s.getBoundingClientRect(),W=document.documentElement.clientWidth,room=innerHeight-document.querySelector('.nav').offsetHeight,pad=parseFloat(getComputedStyle(s).paddingBottom);
        const out=[...s.querySelectorAll('h2,h3,p,button,label,.fig,svg')].filter(e=>e.checkVisibility()&&!e.closest('.sl,.sfig,.gth,details>p,.pack')).filter(e=>{const b=e.getBoundingClientRect();return b.width&&(b.right>W+1||b.left<-1||b.bottom>r.bottom-pad*.3)});
        return{n:s.dataset.n,k:r.height/room,over:document.documentElement.scrollWidth-W,out:out.slice(0,3).map(e=>e.id||e.className||e.tagName)}},i);
      if(o.over>0)bad.push(o.n+': '+o.over+' px sideways');if(w<700?o.k>1.5:Math.abs(o.k-1)>.01)bad.push(o.n+': '+o.k.toFixed(2)+' screens');if(o.out.length)bad.push(o.n+': outside '+o.out.join(','))}
    await c.close();none(bad)});

  await t('the exercise card: a missed repetition keeps the weight, three full sets with a reserve add a step',async()=>{
    const {p,c}=await open(1440,900),k=x=>p.click('#rows [data-k="'+x+'"]'),said=()=>p.textContent('#lt');
    await k('c1');await k('c2');if(!/80\s*кг/.test(await said()))throw new Error('full sets: '+await said());          // 77.5 + 2.5
    await k('r2');await k('-r');if(!/77,5\s*кг/.test(await said())||/80/.test(await said()))throw new Error('7 of 8: '+await said());
    if(await p.textContent('#g2')!=='23')throw new Error('repetitions '+await p.textContent('#g2'));await c.close();  // 8 + 8 + 7
  });
  await t('"Start" opens the app and the footer leads to the documents and the support address',async()=>{
    const {p,c}=await open(390,844);const go=await p.locator('a.btn').evaluateAll(a=>a.map(x=>x.getAttribute('href')));none(go.filter(x=>x!=='/'));
    const f=await p.locator('.fl a').evaluateAll(a=>a.map(x=>x.getAttribute('href')));none(['/privacy.html#uk','/terms.html#uk','mailto:hello@overhuman.app'].filter(x=>!f.includes(x)));await c.close();
  });
  await b.close();srv.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
