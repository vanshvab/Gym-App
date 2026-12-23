/* OVERHUMAN — the 18+ check as a person meets it: the running app, its real
   classifier (NSFWJS MobileNetV2 on TensorFlow.js, vendored), talking to the
   REAL Worker over the real schema (test/worker-harness.js). Ivan, 15 Dec
   2026: «Контент 18+ має присікатись. Так само і поширені фото користувачами.»

   Real pictures only: a shirtless training photo from free-exercise-db
   (public domain, the Unlicense — LICENSES.md) and the Chrome-encoded avatar
   fixtures. The block side is NOT a real explicit image — those are not
   committed — so where a case needs the phone's model to say "porn", the
   model's own scoring function is stood in with an answer of the model's
   shape (five class scores that add up to 1); and Claude on the server is
   stood in with the Messages API's envelope, as in
   test/worker-moderation.test.js.

   WHAT THIS CHECKS
     - the real model reads a shirtless gym photo as a photo that may be shared;
     - a photo the phone's check blocks is never uploaded, and the person is
       told why, with the appeal address;
     - while the server checks, the profile says so; held, it says only the
       author sees it; blocked by the server, the same explanation;
     - a phone that cannot load the model still sends the photo: the server
       decides alone;
     - a sexual comment is refused with a kind sentence;
     - the owner sees the held photo with its picture and can allow it.

   If Playwright is missing it says so and exits 0. */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');

let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const FX=f=>fs.readFileSync(path.join(__dirname,'fixtures',f)).toString('base64');
let REPLY='allow', HOLD=null;
async function net(url,init){
  if(!/^https:\/\/api\.anthropic\.com\/v1\/messages$/.test(url))throw new Error('unexpected host '+url);
  if(HOLD)await HOLD;
  const text=REPLY==='allow'?'{"verdict":"allow","category":"fitness_skin"}':REPLY;
  return new Response(JSON.stringify({id:'msg_01XFDUDYJgAACzvnptvVoYEL',type:'message',role:'assistant',model:JSON.parse(init.body).model,
    content:[{type:'text',text}],stop_reason:'end_turn',stop_sequence:null,usage:{input_tokens:731,output_tokens:15}}),{status:200,headers:{'content-type':'application/json'}});
}
async function wire(page,W,calls){
  await page.route('**/api/**',async function(route){
    const q=route.request(), u=new URL(q.url());
    const init={method:q.method(),headers:q.headers()};
    const body=q.postData(); if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    calls.push(init.method+' '+u.pathname);
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}
const SIGNIN=u=>`CL().token=${JSON.stringify(u.token)};CL().user={handle:${JSON.stringify(u.handle)},name:${JSON.stringify(u.handle)}};`;
/* Pick a photo the profile's own way: avaLoad() cuts it to a 256 px square. */
const pick=(P,b64)=>P.page.evaluate(function(b){
  const bin=atob(b), u=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
  avaLoad(new Blob([u],{type:'image/jpeg'}));
},b64);
const posts=c=>c.filter(x=>x==='POST /api/avatar').length;

(async function(){
  const W=await H.boot({net,env:{AI_IMPORT_KEY:'sk-test',AI_BURST_MIN:'1000',AI_BURST_HOUR:'1000'}});
  const ivan=W.user('ivan','Ivan'), masha=W.user('masha','Masha'), boss=W.owner('boss','Boss');
  await W.call('POST','friends/request',{handle:'masha'},ivan);
  await W.call('POST','friends/respond',{handle:'ivan',accept:true},masha);
  await W.call('POST','workouts',{workouts:[{id:'w1',date:'2026-12-01',title:'Push',sets:10}]},ivan);

  const A=await boot({lang:'en',seed:'none',state:SIGNIN(ivan)});
  if(!A){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const ac=[]; await wire(A.page,W,ac);

  await t('the real model reads a shirtless gym photo and a profile photo as fine to share',async function(){
    for(const f of ['fitness-shirtless-body-up.jpg','avatar-256.jpg']){
      const r=await A.page.evaluate(b=>photoCheck('data:image/jpeg;base64,'+b),FX(f));
      is(r.verdict,'ok',f+' '+JSON.stringify(r.scores));
      const s=r.scores, sum=s.drawing+s.hentai+s.neutral+s.porn+s.sexy;
      ok(Math.abs(sum-1)<1e-3,'the five scores do not add up to 1: '+sum);
    }
  });

  await t('a man lying face down on a mat, cut to a profile square, is not refused as 18+ (it scores porn 0.93: the line is 0.97, S131)',async function(){
    /* The highest-scoring innocent photo of the 873 in free-exercise-db: cut to
       the 256-px avatar square the way the calibration cut it, the model gives
       it about 0.93 "porn". A line at 0.9 refused it. */
    const r=await A.page.evaluate(async function(b){
      const i=new Image(); await new Promise((y,n)=>{i.onload=y;i.onerror=n;i.src='data:image/jpeg;base64,'+b});
      const m=Math.min(i.naturalWidth,i.naturalHeight), c=document.createElement('canvas'); c.width=c.height=256;
      c.getContext('2d').drawImage(i,(i.naturalWidth-m)/2,(i.naturalHeight-m)/2,m,m,0,0,256,256);
      return photoCheck(c.toDataURL('image/png'));
    },FX('fitness-lower-back-curl.jpg'));
    ok(r.scores&&r.scores.porn>0.85,'the model no longer scores this photo high, the test proves nothing: '+JSON.stringify(r.scores));
    is(r.verdict,'ok',JSON.stringify(r.scores));
  });

  await t('under the app\'s own Content-Security-Policy (no unsafe-eval, as on the phone) the model loads and reads a photo',async function(){
    /* The probe allows unsafe-eval for the tests' own use; this page does not:
       it is served with the policy public/_headers gives every page. */
    const {headersFor}=require('./asset-headers.js');
    const csp=headersFor('/index.html')['content-security-policy'];
    ok(csp&&!/unsafe-eval'/.test(csp.replace("'wasm-unsafe-eval'",'')),'the policy allows eval: '+csp);
    const pg=await A.browser.newPage(), said=[], errs=[];
    pg.on('console',m=>{if(/Content Security Policy/i.test(m.text()))said.push(m.text())});
    pg.on('pageerror',e=>errs.push(String(e&&e.message||e)));
    await pg.route('http://csp.test/**',function(r){
      const u=new URL(r.request().url());
      if(u.pathname==='/')return r.fulfill({status:200,headers:{'content-type':'text/html','content-security-policy':csp},
        body:'<!doctype html><script src="/js/domain/photo-nsfw.js"></script><script src="/js/data/body-photocheck.js"></script>'});
      const f=path.join(__dirname,'..','public',u.pathname);
      r.fulfill({status:200,headers:{'content-type':/\.js$/.test(f)?'application/javascript':/\.json$/.test(f)?'application/json':'application/octet-stream'},body:fs.readFileSync(f)});
    });
    await pg.goto('http://csp.test/');
    const r=await pg.evaluate(b=>photoCheck('data:image/jpeg;base64,'+b),FX('avatar-256.jpg'));
    await pg.close();
    is([r.verdict,said,errs],['ok',[],[]]);
  });

  await t('«Зависло і не було перевірки»: after a photo is picked the screen stays alive, says it is checking, and then that friends see it',async function(){
    /* A clock on the page itself: the longest time it could not run anything while the model was built and used. A
       fresh page, so the model is loaded here and not before. */
    const F=await boot({lang:'en',seed:'none',state:SIGNIN(ivan)});
    const fc=[]; await wire(F.page,W,fc); REPLY='allow';
    let open; HOLD=new Promise(r=>{open=r});
    const step=()=>F.page.evaluate(()=>document.querySelector('#avastep').innerText.trim());
    await F.page.evaluate("avaTap()"); await F.page.waitForTimeout(600);
    await F.page.evaluate(()=>{window.GAP=0;let l=performance.now();window.GT=setInterval(()=>{const n=performance.now();GAP=Math.max(GAP,n-l);l=n},5)});
    await pick(F,FX('avatar-1024.jpg'));
    await F.page.waitForSelector('#avastep .k-wait',{timeout:10000});
    ok(/Checking the photo/.test(await step()),await step());
    for(let i=0;i<300&&!posts(fc);i++)await F.page.waitForTimeout(100);
    const gap=await F.page.evaluate(()=>{clearInterval(GT);return GAP});
    is(posts(fc),1,'never reached the server');
    ok(await F.page.evaluate(()=>typeof tf==='undefined'),'the model was built on the page itself');
    console.log('     the page stood still for at most '+Math.round(gap)+' ms');
    open(); HOLD=null;
    await F.page.waitForFunction(()=>/Friends see it now/.test(document.querySelector('#avastep').innerText),null,{timeout:20000});
    is(F.errors,[]);
    await F.close();
    W.DB.db.prepare("DELETE FROM avatars").run();
  });

  await t('while the server checks, the profile says so; then the photo is shared and the line goes',async function(){
    let open; HOLD=new Promise(r=>{open=r}); REPLY='allow';
    await A.page.evaluate('idSheet()');
    await pick(A,FX('avatar-1024.jpg'));
    await A.page.waitForFunction(()=>typeof AVACHECK!=='undefined'&&AVACHECK&&document.querySelector('#avamod .k-wait'),null,{timeout:20000});
    const line=await A.value("document.querySelector('#avamod').innerText");
    is(line.trim(),await A.value("t('body.mod.checking')"));
    open(); HOLD=null;
    await A.page.waitForFunction(()=>!AVACHECK&&!!ST.settings.avaSent,null,{timeout:20000});
    is(await A.value("[ST.settings.avaMod,document.querySelector('#avamod').innerText.trim()]"),['','']);
    is(posts(ac),1);
    ok(W.DB.db.prepare("SELECT 1 FROM avatars a JOIN users u ON u.id=a.user_id WHERE u.handle='ivan'").get(),'not published');
  });

  await t('held by the server: only the author sees it, and the profile says so',async function(){
    REPLY='{"verdict":"unsure","category":"sexual"}';
    await pick(A,FX('avatar-256.jpg'));
    await A.page.waitForFunction(()=>!AVACHECK&&ST.settings.avaMod==='held',null,{timeout:20000});
    await A.page.evaluate('idSheet()');
    is(await A.value("document.querySelector('#avamod').innerText.trim()"),await A.value("t('body.mod.held')"));
  });

  await t('a photo the phone\'s check blocks is never uploaded, and the person is told why and where to appeal',async function(){
    const n=posts(ac);
    await A.page.evaluate("window.__realScores=phcScores;phcScores=async function(){return {drawing:0.001,hentai:0.004,neutral:0.002,porn:0.991,sexy:0.002}}");
    await pick(A,FX('photo-exif-2025-10-12.jpg'));
    await A.page.waitForSelector('#scrim .phcsheet',{timeout:20000});
    await A.page.waitForTimeout(300);
    is(posts(ac)-n,0,'uploaded anyway');
    is(await A.value('ST.settings.avaMod'),'blocked');
    const txt=await A.value("document.querySelector('#scrim .phcsheet').innerText");
    ok(txt.indexOf('hello@overhuman.app')>=0,'no appeal address: '+txt);
    ok(txt.indexOf(await A.value("t('body.mod.title')"))>=0,'no title');
    await A.page.evaluate('phcScores=window.__realScores;closeSheet();idSheet()');
    ok(await A.page.$('#avamod .k-btn'),'the profile does not offer the reason again');
  });

  await t('blocked by the server: the same explanation, and nothing published',async function(){
    REPLY='{"verdict":"block","category":"nudity"}';
    const before=W.DB.db.prepare("SELECT v FROM avatars a JOIN users u ON u.id=a.user_id WHERE u.handle='ivan'").get().v;
    await pick(A,FX('labels/axa-4korn-label.jpg'));
    await A.page.waitForSelector('#scrim .phcsheet',{timeout:20000});
    is(await A.value('ST.settings.avaMod'),'blocked');
    is(W.DB.db.prepare("SELECT v FROM avatars a JOIN users u ON u.id=a.user_id WHERE u.handle='ivan'").get().v,before,'the published photo changed');
  });

  await t('a sexual comment is refused with a kind sentence, not a code',async function(){
    const m=await A.page.evaluate(async function(){try{await api('comments',{method:'POST',body:{workout_id:'w1',body:'send nudes'}});return 'sent'}catch(e){return e.message}});
    is(m,await A.value("t('body.mod.text')"));
    ok(!/text\.sexual/.test(m),'the code reached the person');
  });
  await A.close();

  await t('a phone that cannot load the model still sends the photo: the server decides',async function(){
    /* No service worker on this page: a request the worker makes itself
       does not pass page.route, so once it controls the page it would fetch
       the real TensorFlow.js past the 404 below — and the test would be luck. */
    const B=await boot({lang:'uk',seed:'none',state:SIGNIN(masha),page:{serviceWorkers:'block'}});
    const bc=[]; await wire(B.page,W,bc);
    await B.page.route('**/js/vendor/tfjs-4.22.0/**',r=>r.fulfill({status:404,body:''}));
    REPLY='allow';
    const r=await B.page.evaluate(b=>photoCheck('data:image/jpeg;base64,'+b),FX('avatar-256.jpg'));
    is(r.verdict,'skip');
    await pick(B,FX('avatar-1024.jpg'));
    await B.page.waitForFunction(()=>!AVACHECK&&!!ST.settings.avaSent,null,{timeout:20000});
    is([posts(bc),await B.value('ST.settings.avaMod')],[1,'']);
    is(B.errors,[]);
    await B.close();
  });

  await t('the owner sees the held photo with its picture, and Allow shares it',async function(){
    const O=await boot({lang:'en',seed:'none',state:SIGNIN(boss)});
    const oc=[]; await wire(O.page,W,oc);
    /* Ivan's held photo was replaced by the blocked one since; as the owner
       finds it after a check that was not sure: held, with its bytes. */
    W.DB.db.prepare("UPDATE photo_mod SET status='held', why='unsure', category='sexual', data=? WHERE kind='avatar' AND ref=?").run(FX('avatar-256.jpg'),ivan.id);
    await O.screen("TAB='crew';crewSet('friends');CREWDATA={};NAV=[]",'.crewseg');
    await O.page.evaluate('safReports()');
    await O.page.waitForSelector('#scrim .safphoto img.safpic',{timeout:10000});
    is(await O.value("document.querySelector('#scrim .safphoto img.safpic').src"),'data:image/jpeg;base64,'+FX('avatar-256.jpg'));
    await O.page.click('#scrim .safphoto .k-btn:not(.danger)');
    await O.page.waitForFunction(()=>!document.querySelector('#scrim .safphoto'),null,{timeout:10000});
    is((await W.call('GET','avatar/ivan',undefined,masha)).data.data,FX('avatar-256.jpg'));
    is(O.errors,[]);
    await O.close();
  });
  await t('no page errors on the author\'s phone',async function(){is(A.errors,[])});

  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
