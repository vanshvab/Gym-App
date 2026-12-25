/* OVERHUMAN — the first visit to the site and the language of its documents.

   Ivan, 24 Dec: «Повинно бути окремо англ і окремо укр. І підлаштовуватись під мову браузеру. Також перший раз сайт
   повинен запитувати мову, якою продовжувати», «Перший раз має бути промо сторінка, якщо це веб і я не зареєстрований»,
   «Також треба норвезьку». So, on a phone that holds nothing:
     - the first screen asks the language, each written in itself, the browser's own first;
     - the choice leads to the page about the app in that language, its Start to the sign-in, and a reload stays there;
     - it is asked once, and never of somebody who has an account, records, an invitation or a link's own errand, nor in
       the home-screen app;
     - a document opens in the language chosen, else in the browser's; its own button changes it for all of them.
   The files are answered the way the host answers them: /x.html leads to /x, a folder to its index.html.

     node test/first-visit.test.js                                                                */
const http=require('http'),fs=require('fs'),path=require('path');
let chromium;try{({chromium}=require('playwright'))}catch(e){console.log('SKIP: playwright is not installed here');process.exit(1)}
const ROOT=path.join(__dirname,'..','public');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+(e&&e.message));fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const TYPE={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2','.json':'application/json'};
const isFile=f=>fs.existsSync(f)&&fs.statSync(f).isFile();
const srv=http.createServer((q,r)=>{
  const u=new URL(q.url,'http://x'), p=u.pathname;
  if(p.startsWith('/api/')){r.writeHead(200,{'content-type':TYPE['.json']});return r.end('{}')}
  if(p.endsWith('.html')&&isFile(ROOT+p)){r.writeHead(307,{location:p.replace(/(index)?\.html$/,'')+u.search});return r.end()}
  const f=[ROOT+p+(p.endsWith('/')?'index.html':''),ROOT+p+'.html',ROOT+'/index.html'].find(isFile);
  r.writeHead(200,{'content-type':TYPE[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);
});
(async()=>{
  await new Promise(r=>srv.listen(0,r));
  const U='http://localhost:'+srv.address().port, b=await chromium.launch(), errors=[];
  const phone=async(locale,init)=>{
    const c=await b.newContext({viewport:{width:390,height:760},isMobile:true,hasTouch:true,locale,serviceWorkers:'block'});
    if(init)await c.addInitScript(init);
    const p=await c.newPage();p.on('pageerror',e=>errors.push(locale+': '+e.message));
    p.at=()=>p.url().slice(U.length);
    p.to=async(a,sel)=>{await p.goto(U+a);await p.waitForSelector(sel)};
    p.first=async()=>{await p.waitForSelector('#view .langs, #view .signin');return p.evaluate(()=>document.querySelector('#view .langs')?'language':'sign-in')};
    return p;
  };
  const SHOWN=p=>p.evaluate(()=>[...document.querySelectorAll('.langs-b')].map(x=>x.innerText.replace(/\s*\n\s*/g,' · ')));
  const HI={uk:'Привіт · Продовжити українською',en:'Hello · Continue in English',nb:'Hei · Fortsett på norsk'};
  for(const [locale,l,order,dir,app,terms] of [['uk-UA','uk',['uk','en','nb'],'/uk/','uk','/uk/terms'],['nb-NO','nb',['nb','en','uk'],'/no/','en','/no/terms'],
    ['en-GB','en',['en','uk','nb'],'/en/','en','/terms'],['de-DE','en',['en','uk','nb'],'/en/','en','/terms']]){
    const p=await phone(locale);
    await t(locale+': the first screen asks the language, the browser\'s own first',async()=>{
      await p.goto(U+'/');is(await p.first(),'language');is(await SHOWN(p),order.map(x=>HI[x]))});
    await t(locale+': the choice leads to the page about the app, and the sign-in after it speaks it',async()=>{
      await p.click('.langs-b[lang='+l+']');await p.waitForURL('**'+dir);
      /* its Start is a plain link to "/", with this page as the referrer */
      await p.evaluate(()=>{const a=document.createElement('a');a.href='/';document.body.append(a);a.click()});await p.waitForURL(U+'/');
      is(await p.first(),'sign-in');is(await p.evaluate(()=>[LANGUAGE(),document.documentElement.lang,document.querySelector('.signin-top a').getAttribute('href')]),[app,app,dir])});
    await t(locale+': a reload stays on the sign-in; the documents keep the language',async()=>{
      await p.reload();is(await p.first(),'sign-in');await p.to('/terms.html','h1');await p.waitForTimeout(150);is(p.at(),terms)});
    await p.context().close();
  }
  await t('somebody who came by a page about the app in Ukrainian is not asked again',async()=>{
    const p=await phone('en-GB');await p.goto(U+'/uk/about');await p.click('main a[href="/"]');await p.waitForURL(U+'/');
    is(await p.first(),'sign-in');is(await p.evaluate(()=>LANGUAGE()),'uk');await p.context().close()});
  await t('not asked with a link\'s own errand, with a language chosen before, or in the home-screen app',async()=>{
    const got={};
    let p=await phone('uk-UA');await p.goto(U+'/?open=food');got.errand=await p.first();await p.context().close();
    p=await phone('uk-UA',()=>localStorage.getItem('overhuman.v1')||localStorage.setItem('overhuman.v1',JSON.stringify({settings:{lang:'en'}})));
    await p.goto(U+'/');got.chosen=await p.first();await p.context().close();
    p=await phone('uk-UA',()=>Object.defineProperty(navigator,'standalone',{configurable:true,value:true}));
    await p.goto(U+'/');got.home=await p.first();got.link=await p.evaluate(()=>document.querySelectorAll('.signin-top a').length);await p.context().close();
    is(got,{errand:'sign-in',chosen:'sign-in',home:'sign-in',link:0})});
  await t('nor of a phone that holds records, nor of one emptied while the app is open',async()=>{
    const p=await phone('uk-UA');await p.goto(U+'/');await p.first();
    is(await p.evaluate(()=>{const a=langAsk(),ask=()=>{LANG_NEW=null;return langAsk()};ST.profile={bw:[{d:'2026-12-20',kg:80}]};const b=ask();ST.profile={};ST.sessions=[{id:'s1',d:'2026-12-20'}];const c=ask();ST.sessions=[];ask();ST.sessions=[{id:'s1',d:'2026-12-20'}];langAsk();ST.sessions=[];const d=langAsk();return[a,b,c,d]}),[true,false,false,false]);await p.context().close()});
  await t('drawing the first screen writes nothing',async()=>{
    const p=await phone('nb-NO');await p.goto(U+'/');await p.first();
    is(await p.evaluate(()=>{const x=()=>JSON.stringify(ST),a=x();render();render();return a===x()}),true);await p.context().close()});

  /* ---------- the documents ---------- */
  await t('a document opens in the browser\'s language; English for the rest of the world',async()=>{
    const got={};for(const l of['uk-UA','nb-NO','nn-NO','en-GB','de-DE']){const p=await phone(l);await p.to('/privacy.html','h1');await p.waitForTimeout(150);got[l]=p.at();await p.context().close()}
    is(got,{'uk-UA':'/uk/privacy','nb-NO':'/no/privacy','nn-NO':'/no/privacy','en-GB':'/privacy','de-DE':'/privacy'})});
  await t('a link to a place in it opens that part, and the old Ukrainian links still lead there',async()=>{
    const p=await phone('en-GB'), at=async a=>{await p.goto('about:blank');await p.to(a,'h1');await p.waitForTimeout(200);return[p.at(),await p.evaluate(()=>{const d=document.getElementById('age');return d.open&&d.getBoundingClientRect().top<120&&d.getBoundingClientRect().top>=56})]};
    is([await at('/privacy.html#age'),await at('/privacy.html#age-uk')],[['/privacy#age',true],['/uk/privacy#age',true]]);await p.context().close()});
  await t('the language button: one button, three languages, and the choice holds for every document',async()=>{
    const p=await phone('uk-UA');await p.to('/terms.html','h1');await p.waitForURL('**/uk/terms');
    is(await p.evaluate(()=>document.querySelector('.lgl').checkVisibility()),false,'closed');
    await p.click('.lgm summary');is(await p.evaluate(()=>[...document.querySelectorAll('.lgl a')].map(a=>a.textContent+(a.offsetHeight>=44?'':' small'))),['English','Українська','Norsk']);
    await p.mouse.click(60,600);is(await p.evaluate(()=>document.querySelector('.lgm').open),false,'a tap outside closes it');
    await p.click('.lgm summary');await p.click('.lgl a[lang=en]');await p.waitForURL(U+'/terms');
    await p.to('/about.html','h1');await p.waitForTimeout(150);is(p.at(),'/about');await p.context().close()});
  await t('nothing in a document is wider than the phone',async()=>{
    const p=await phone('en-GB'),bad=[];await p.setViewportSize({width:320,height:568});
    for(const d of['','uk/','no/'])for(const n of['terms','privacy','about','claude']){await p.to('/'+d+n,'h1');await p.evaluate(()=>document.querySelectorAll('main details').forEach(x=>x.open=true));const w=await p.evaluate(()=>document.documentElement.scrollWidth);if(w>320)bad.push(d+n+' '+w)}
    is(bad,[]);await p.context().close()});
  await t('no page error on the way',async()=>is(errors,[]));
  await b.close();srv.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.stack);process.exit(1)});
