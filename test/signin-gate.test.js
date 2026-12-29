/* OVERHUMAN — without an account the app does not open (Ivan, 22 Dec: «щоб ти завжди мав бути залогінений»).

   The running app on iPhones (test/probe.js) with real reloads; signing in goes through the REAL Worker and schema
   (test/worker-harness.js), the code read out of the letter it sends. What each case expects follows from the rule:
     - no session: nothing but the sign-in screen, whatever is tapped, opened by a link or called;
     - a session on the phone: the app opens, with no connection and with a server that does not answer too;
     - a session the server ended: the sign-in screen, over the same place, with everything on the phone untouched;
     - records made without an account go into the account signed into;
     - the picture differs from the last one, the ants only in Ukrainian; one picture is fetched, not all of them;
     - on an iPhone SE with the keyboard up the field and its button stay in sight, with every headline.

     node test/signin-gate.test.js                                                                              */
const {boot,SESSION}=require('./probe.js');
const H=require('./worker-harness.js');
const crypto=require('crypto'),fs=require('fs'),path=require('path'),zlib=require('zlib');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+(e&&e.message));fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const PHONE={viewport:{width:390,height:844},isMobile:true,hasTouch:true};
const SE={viewport:{width:375,height:667},isMobile:true,hasTouch:true};

const BOX=[];
const net=async(url,init)=>{
  if(String(url)==='https://api.resend.com/emails'){BOX.push(JSON.parse(init.body));
    return new Response(JSON.stringify({id:'4ef9a417-02e9-4d39-ad75-9611e0fcc33c'}),{status:200,headers:{'content-type':'application/json'}})}
  throw new Error('network unavailable in tests');
};
const lastCode=()=>(BOX[BOX.length-1].subject.match(/\b(\d{6})\b/)||[])[1];
async function wire(page,W){
  await page.route('**/api/**',async function(route){
    const q=route.request(), u=new URL(q.url()), init={method:q.method(),headers:q.headers()}, body=q.postData();
    if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}
const base=P=>P.page.url().replace(/\/[^/]*$/,'');
const open=async(P,q)=>{await P.page.goto(base(P)+'/index.html'+(q?'?'+q:''),{waitUntil:'load'});await P.page.waitForTimeout(900)};
/* The sign-in screen and nothing beside it: no tab bar, no app bar, no sheet, no workout bar. */
const only=P=>P.page.evaluate(()=>{const shown=s=>{const e=document.querySelector(s);return !!(e&&getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().height>0)};
  return{gate:document.querySelectorAll('#view .signin').length,kids:document.querySelector('#view').children.length,tabs:shown('#tabbar'),bar:shown('.appbar'),sheet:!!document.querySelector('#scrim .sheet'),wk:shown('#wkbar')}});
const ALONE={gate:1,kids:1,tabs:false,bar:false,sheet:false,wk:false};
/* Everything the person has, without the session's own part and what this phone notes about typing. */
const mine=P=>P.page.evaluate(()=>JSON.stringify(ST,(k,v)=>k==='cloud'?undefined:v));
const typeCode=async(p,mail)=>{await p.fill('#au_mail',mail);await p.click('#au_go');await p.waitForSelector('#au_code',{timeout:10000});await p.fill('#au_code',lastCode())};

(async function(){
  const W=await H.boot({net,env:{RESEND_API_KEY:'re_test',MAIL_FROM:'OVERHUMAN <no-reply@overhuman.app>'}});

  /* ---------- 1. it cannot be passed ---------- */
  const A=await boot({lang:'en',seed:'lifter',session:false,page:PHONE});
  if(!A){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const a=A.page;
  await t('signed out, there is the sign-in screen and nothing beside it',async()=>is(await only(A),ALONE));
  await t('no tab, screen, link, workout or sheet gets past it',async()=>{
    const seen=await a.evaluate(()=>{const at=()=>document.querySelectorAll('#view .signin').length+'/'+document.querySelector('#view').children.length+(document.querySelector('#scrim .sheet')?'/sheet':''), out={};
      const go1=(n,f)=>{try{f()}catch(e){}render();out[n]=at()};
      TABS.forEach(x=>go1('tab '+x.id,()=>setTab(x.id)));
      /* every screen name the router answers to */
      (viewFor.toString().match(/cur\.screen==='(\w+)'/g)||[]).map(x=>x.slice(12,-1)).forEach(s=>go1(s,()=>go(s,{})));
      ['start','log','water-add','supps','train','measure','body','weekly','chats','friends'].forEach(v=>go1('link '+v,()=>openTarget(v)));
      go1('workout',()=>beginEmpty());go1('sheet',()=>setSheet());go1('import',()=>importSheet());go1('any sheet',()=>sheet('<h3>x</h3>'));go1('sign in',()=>authSheet());
      return out});
    ok(Object.keys(seen).length>80,'only '+Object.keys(seen).length+' ways tried');
    is(Object.keys(seen).filter(k=>seen[k]!=='1/1').map(k=>k+' '+seen[k]),[]);
    is(await only(A),ALONE);
  });
  await t('…nor a reload, nor a link that opens a place in the app',async()=>{
    for(const q of ['','open=start','open=water-add','garmin=connected','claude=0123456789abcdef']){await open(A,q);is(await only(A),ALONE,q||'reload')}
  });
  await t('drawing it writes nothing',async()=>{const w=await a.evaluate(()=>{const x=()=>JSON.stringify(ST),b=x();render();render();renderBg();return b===x()});ok(w,'the state moved')});
  await t('the page about the app, terms and privacy open from it',async()=>is(await a.evaluate(()=>[...document.querySelectorAll('.signin a')].map(x=>x.getAttribute('href'))),['/en/','/terms.html','/privacy.html']));   // /en/: the page about the app (Ivan, 24 Dec)

  /* ---------- 2. the picture ---------- */
  await t('a new picture every time, never the last one; the ants only in Ukrainian; a language switch leaves them',async()=>{
    const r=await a.evaluate(()=>{const run=l=>{ST.settings.lang=l;const s=[];for(let i=0;i<600;i++){signinOpen();s.push(signRow(SIGN_PIC).id)}return s};
      const en=run('en'),uk=run('uk');SIGN_PIC='ants';CL().pic='ants';ST.settings.lang='uk';render();const u=document.querySelector('.signin-pic img').getAttribute('src');
      ST.settings.lang='en';render();const e=document.querySelector('.signin-pic img').getAttribute('src'),h=document.querySelector('.signin h1').textContent;
      const after=[];for(let i=0;i<200;i++){CL().pic='ants';signinOpen();after.push('img/signin/'+SIGN_PIC+'.webp')}
      return{en,uk,u,e,h,after,all:SIGN_PICS.map(x=>x.id)}});
    const rep=l=>l.filter((x,i)=>i&&x===l[i-1]).length;
    is([rep(r.en),rep(r.uk)],[0,0],'the same twice in a row');
    is(r.all.length,15);is([...new Set(r.uk)].sort(),r.all.slice().sort(),'Ukrainian shows all');
    is([...new Set(r.en)].sort(),r.all.filter(x=>x!=='ants').sort(),'English shows all but the ants');
    is(r.u,'img/signin/ants.webp');ok(r.e!=='img/signin/ants.webp','the ants stayed after the switch');ok(!/rocket/i.test(r.h),r.h);
    ok(r.after.indexOf(r.e)<0,'what stood in for the ants came again at the next opening');
  });
  await t('every row has its picture, up to 160 KB and marked as AI-made, and the folder has nothing else',async()=>{
    const D=path.join(__dirname,'..','public/img/signin'), F=fs.readdirSync(D).sort(), ids=await a.evaluate(()=>SIGN_PICS.map(x=>x.id+'.webp').sort());
    is(F,ids);F.forEach(f=>{const b=fs.readFileSync(path.join(D,f));ok(b.length<160*1024,f+' '+b.length);ok(b.includes('trainedAlgorithmicMedia'),f+' has no AI mark')});
  });
  await t('the next opening shows another picture after a real reload too, and fetches only that one',async()=>{
    let last=await a.evaluate(()=>SIGN_PIC);
    for(let i=0;i<4;i++){const got=[],on=q=>{const m=/img\/signin\/(\w+)/.exec(q.url());if(m)got.push(m[1])};a.on('request',on);await open(A);a.off('request',on);
      const now=await a.evaluate(()=>SIGN_PIC);ok(now!==last,'the same picture again');is([...new Set(got)],[now]);last=now}
  });
  await t('no page errors',async()=>is(A.errors,[]));
  await A.close();

  /* ---------- 3. a session on the phone opens the app, server or no server ---------- */
  /* One route from before the page opens; each case below only changes what it answers. */
  let answer=r=>r.fallback();
  const B=await boot({lang:'en',seed:'lifter',page:PHONE,wire:pg=>pg.route('**/api/**',r=>answer(r))});const b=B.page;
  const inApp=()=>b.evaluate(()=>signedIn()&&!document.querySelector('.signin')&&getComputedStyle(document.getElementById('tabbar')).display!=='none');
  for(const [n,h] of [['no connection',r=>r.abort('internetdisconnected')],['a server that fails',r=>r.fulfill({status:500,contentType:'application/json',body:'{"error":"x"}'})],
    ['a Wi-Fi login page in its place',r=>r.fulfill({status:401,contentType:'text/html',body:'<html>Sign in to the hotel</html>'})]])
    await t('signed in with '+n+', the app opens as always',async()=>{answer=h;await open(B);
      await b.evaluate(()=>api('me').catch(()=>{}));await b.waitForTimeout(150);ok(await inApp(),'the sign-in screen')});
  await t('a key Hevy refuses and a mistyped code do not sign anyone out',async()=>{
    /* CI, 29 Dec (PR 788, a busy shard): only the two paths say no. When every path answered this 401, the app's own sync or
       friends call landing in the same moment got it too — our server's real word that the session ended — and signed out, as it must. */
    const before=answer,said=[];
    answer=r=>/\/api\/(import\/hevy|auth\/verify)$/.test(r.request().url())?(said.push(r.request().url().replace(/.*\/api\//,'')),r.fulfill({status:401,contentType:'application/json',body:JSON.stringify({error:'Hevy did not take this key'})})):before(r);
    await b.evaluate(()=>api('import/hevy',{method:'POST',body:{key:'x'}}).catch(()=>{}));await b.evaluate(()=>api('auth/verify',{method:'POST',body:{}}).catch(()=>{}));
    is(said,['import/hevy','auth/verify']);
    ok(await inApp(),'signed out');answer=before;
  });

  /* CI, 23 Dec (test/more-friends): on a slow connection the answer to the last session came after the next sign-in and threw the person out of it. */
  await t('a late no to the last session does not sign out the one signed into since',async()=>{
    const before=answer;let late;const asked=new Promise(r=>{answer=x=>/\/api\/friends$/.test(x.request().url())?(late=x,r()):x.fulfill({status:503,contentType:'application/json',body:'{"error":"x"}'})});
    const was=await b.evaluate(()=>{window.__late=api('friends').catch(e=>e.status);return CL().token});await asked;
    ok(late.request().headers().authorization==='Bearer '+was,'asked with the last session');
    await b.evaluate(()=>{CL().token='signed-in-since';save()});
    await late.fulfill({status:401,contentType:'application/json',body:'{"error":"auth"}'});
    is(await b.evaluate(()=>window.__late),401);await b.waitForTimeout(150);
    is(await b.evaluate(()=>CL().token),'signed-in-since');ok(await inApp(),'the sign-in screen');
    await b.evaluate(x=>{CL().token=x;save()},was);answer=before;
  });

  /* ---------- 4. the session ended on the server, in the middle of a workout ---------- */
  await t('a session the server ended: the sign-in screen at once, and the workout and the records untouched',async()=>{
    await b.evaluate(()=>{NAV=[];beginDay(ST.mesos.find(x=>x.active),0,1);ST.draft.entries[0].sets[0].w=72.5;save()});
    const was=await mine(B), nav=await b.evaluate(()=>JSON.stringify(NAV));ok(/"log"/.test(nav),nav);
    /* Its own answer: our server's word that the session ended (it used to lean on the one the Hevy case left behind). */
    answer=r=>r.fulfill({status:401,contentType:'application/json',body:'{"error":"auth"}'});
    await b.evaluate(()=>api('pulse').catch(()=>{}));await b.waitForTimeout(400);
    is(await only(B),ALONE);is(await mine(B),was,'the state');is(await b.evaluate(()=>JSON.stringify(NAV)),nav);
    ok(new RegExp('@'+SESSION.user.handle).test(await b.evaluate(()=>document.querySelector('.signin-lead').textContent)),'it does not say whose sign-in ended');
  });
  await t('…and signing in again returns to the same workout',async()=>{
    answer=r=>r.fallback();await b.evaluate(s=>authLanded(s),SESSION);await b.waitForTimeout(500);
    is(await b.evaluate(()=>[SCREEN,ST.draft.entries[0].sets[0].w,!!document.querySelector('.signin')]),['log',72.5,false]);
  });
  await t('no page errors (signed in)',async()=>is(B.errors,[]));
  await B.close();

  /* ---------- 5. records made without an account go into the first one; the code step; signing out ---------- */
  for(const lang of ['en','uk']){
    const C=await boot({lang,seed:'lifter',session:false,page:PHONE,wire:pg=>wire(pg,W)});const c=C.page;
    const mail='nova.'+lang+'@example.no', ids=await c.evaluate(()=>ST.sessions.map(x=>String(x.id)).sort());
    await t(lang+': the email typed is kept over a restart',async()=>{await c.fill('#au_mail',mail);await c.waitForTimeout(500);await open(C);is(await c.inputValue('#au_mail'),mail)});
    await t(lang+': the code step is still there after the phone stopped the app for the letter; ten minutes later it is the email again',async()=>{
      await c.click('#au_go');await c.waitForSelector('#au_code',{timeout:10000});ok(!(await c.$('#scrim .sheet')),'a popup');await open(C);ok(await c.$('#au_code'),'the code step has gone');
      await c.evaluate(()=>{CL().codeAt-=10*60*1000;render()});ok(await c.$('#au_mail'));await c.evaluate(()=>{CL().codeAt=Date.now();render()})});
    await t(lang+': a wrong code is said on the screen and lets nobody in',async()=>{
      await c.fill('#au_code',lastCode()==='000000'?'111111':'000000');await c.waitForFunction(()=>document.querySelector('#au_msg').textContent.length>5,null,{timeout:8000});
      is((await only(C)).gate,1);ok(!(await c.evaluate(()=>signedIn())))});
    await t(lang+': the right one opens the app, and what was logged without an account is in the account',async()=>{
      await c.fill('#au_code',lastCode());await c.waitForSelector('#age_bd',{state:'attached',timeout:10000});await c.evaluate(()=>{document.querySelector('#age_bd').value='1990-05-01'});await c.click('#age_next');await c.click('#age_ok');
      await c.waitForFunction(()=>signedIn(),null,{timeout:10000});   // then the app's own questions after a sign-in
      await c.waitForSelector('[data-consent="sync"] [data-yes]',{timeout:20000});await c.click('[data-consent="sync"] [data-yes]');
      await c.waitForFunction(()=>CL().rev>0&&!SYNCING,null,{timeout:20000});
      const row=W.DB.db.prepare('SELECT s.* FROM user_state s JOIN users u ON u.id=s.user_id WHERE u.email=?').get(mail);ok(row,'nothing on the server');
      const r=await W.call('GET','state',undefined,{token:await c.evaluate(()=>CL().token)}), st=JSON.parse(r.data.enc==='gzip64'?zlib.gunzipSync(Buffer.from(r.data.data,'base64')).toString():r.data.data);
      is(st.sessions.map(x=>String(x.id)).sort(),ids);is(await c.evaluate(()=>ST.sessions.map(x=>String(x.id)).sort()),ids)});
    await t(lang+': signing out lands on the sign-in screen, with another picture',async()=>{
      await c.waitForSelector('[data-consent="ai"] [data-no]',{timeout:15000});await c.click('[data-consent="ai"] [data-no]');await c.waitForTimeout(400);
      await c.evaluate(()=>{TAB='me';NAV=[{screen:'settings',params:{}}];render()});
      const pic=await c.evaluate(()=>CL().pic);ok(await c.evaluate(()=>signOut()),'not signed out');await c.waitForTimeout(400);
      is(await only(C),ALONE);ok(await c.evaluate(()=>SIGN_PIC)!==pic,'the same picture');is(await c.evaluate(()=>[NAV.length,TAB===TABS[0].id]),[0,true])});
    await t(lang+': back from Google: signed in, the address clean',async()=>{
      const uid=W.DB.db.prepare('SELECT id FROM users WHERE email=?').get(mail).id, tok=crypto.randomBytes(32).toString('hex');
      W.DB.db.prepare('INSERT INTO sessions (token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)').run(crypto.createHash('sha256').update(tok).digest('hex'),uid,1,Date.now()+1e10);
      await c.route('**/api/auth/exchange',async r=>{await new Promise(x=>setTimeout(x,700));const b2=JSON.parse(r.request().postData());is(b2.code,'one-time');
        await r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({token:tok,user:{id:uid,handle:'nova_'+lang,name:'Nova'}})})});
      await c.goto(base(C)+'/index.html?signin=one-time',{waitUntil:'load'});await c.waitForTimeout(150);
      ok(await c.$('.signin .k-wait'),'no word that it is signing in');ok(!(await c.$('#au_mail')),'the form while signing in');
      await c.waitForFunction(()=>signedIn(),null,{timeout:8000});is(await c.evaluate(()=>location.search),'')});
    await t(lang+': no page errors (account)',async()=>is(C.errors,[]));
    await C.close();
  }

  /* ---------- 6. after the account is deleted the phone's own data can still be saved or erased ---------- */
  const E=await boot({lang:'en',seed:'lifter',page:PHONE});const e=E.page;
  await t('deleting the account lands on the sign-in screen; the data on the phone stays and can be saved or erased there',async()=>{
    const n=await e.evaluate(()=>ST.sessions.length);await e.evaluate(()=>signOut({erased:true}));await e.waitForTimeout(400);
    is(await only(E),ALONE);is(await e.evaluate(()=>ST.sessions.length),n);
    await e.click('.signin-data');await e.waitForSelector('#scrim .sheet');
    const [d]=await Promise.all([e.waitForEvent('download'),e.click('#scrim [onclick="exportData()"]')]);is(JSON.parse(fs.readFileSync(await d.path(),'utf8')).sessions.length,n);
    await e.click('#scrim [onclick="wipe()"]');await e.waitForTimeout(300);await e.click('#scrim .btn.danger, #scrim .danger');await e.waitForTimeout(500);
    is(await e.evaluate(()=>ST.sessions.length),0);is(await only(E),ALONE);ok(!(await e.$('.signin-data')),'still offers data that is not there');
    await e.evaluate(()=>sheet('<h3>x</h3>'));ok(!(await e.$('#scrim .sheet')),'a sheet opens after the data one');
  });
  await E.close();

  /* ---------- 7. it fits ---------- */
  for(const lang of ['en','uk']){
    const S=await boot({lang,seed:'none',onboarded:false,session:false,page:SE});const s=S.page;
    await t(lang+', iPhone SE: with every headline the page fits without scrolling, nothing runs sideways, targets are 44 px and named',async()=>{
      const bad=await s.evaluate(()=>{const out=[];signRows().forEach(p=>{SIGN_PIC=p.id;render();const g=document.querySelector('.signin'),h=g.querySelector('h1'),im=g.querySelector('.signin-pic').getBoundingClientRect();
        if(g.scrollHeight>g.clientHeight+1)out.push(p.id+' scrolls '+(g.scrollHeight-g.clientHeight));if(g.scrollWidth>g.clientWidth||h.scrollWidth>h.clientWidth)out.push(p.id+' sideways');
        if(im.height<150)out.push(p.id+' picture '+im.height);if(Math.round(h.getBoundingClientRect().height/30.5)>3)out.push(p.id+' headline over 3 lines');
        g.querySelectorAll('button,a,input').forEach(x=>{const r=x.getBoundingClientRect();if(r.height<44||r.width<44)out.push(p.id+' small '+x.outerHTML.slice(0,60));if(!(x.getAttribute('aria-label')||x.textContent).trim())out.push('no name '+x.id)})});return out});
      is(bad,[])});
    await t(lang+', iPhone SE: the keyboard up (260 px and the 303 px one with its bar), the field and its button stay in sight; the picture gives way',async()=>{
      for(const px of [260,303])for(const step of ['mail','code'])for(const id of await s.evaluate(()=>signRows().map(x=>x.id))){
        await s.evaluate(a=>{SIGN_PIC=a.id;CL().email='marta@example.com';CL().codeAt=a.step==='code'?Date.now():0;render()},{id,step});
        const f=step==='mail'?'#au_mail':'#au_code', go=step==='mail'?'#au_go':'#au_vgo';await S.keyboard(px,f);
        const r=await s.evaluate(a=>{const y=q=>{const r=document.querySelector(q).getBoundingClientRect();return[r.top,r.bottom]};return{f:y(a.f),go:y(a.go),h:y('.signin h1'),vh:visualViewport.height}},{f,go});
        ok(r.f[0]>=0&&r.go[1]<=r.vh,id+' '+step+' '+px+' '+JSON.stringify(r));ok(r.h[0]>=0,id+' the headline is cut: '+r.h[0]);await S.keyboard(0)}
    });
    await t(lang+': no page errors (SE)',async()=>is(S.errors,[]));
    await S.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
