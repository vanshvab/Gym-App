/* OVERHUMAN — a link that invites, opened on a phone with no account (P0,
   Ivan 14 Dec): he sent https://overhuman.app/?add=vanshvab in Telegram,
   opened it, and the app showed the first run and forgot the invite — the
   nickname lived in a variable and the sign-in round trip reloads the page.

   The running app on iPhone 13 against the REAL Worker and schema
   (test/worker-harness.js), signing in the way a person does: the six-digit
   code read out of the letter the Worker sends through Resend.

   WHAT THIS CHECKS, in English and Ukrainian
     - ?add=<nickname> opened signed out shows the invitation FIRST (no tab bar,
       not the first run), takes the nickname off the address and keeps it;
     - it survives a real reload, also in the middle of signing in;
     - signing in from it creates the account and sends the request by itself:
       the server holds a pending request from the new account to the inviter;
       then the first run goes on;
     - ?inv=<token> signed out names the inviter (public invite/who) and, signed
       in, one tap makes them friends on the server;
     - own link, a broken nickname, someone who blocked you, already friends:
       each is said once, sends nothing and the invite is forgotten;
     - inside Telegram's browser the "open it in Safari" line is shown.
   If Playwright is missing it says so and exits 0. */
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* Resend, as documented: the letter is kept, the code is read from its subject. */
const BOX=[];
const net=async(url,init)=>{
  if(String(url)==='https://api.resend.com/emails'){BOX.push(JSON.parse(init.body));
    return new Response(JSON.stringify({id:'4ef9a417-02e9-4d39-ad75-9611e0fcc33c'}),{status:200,headers:{'content-type':'application/json'}})}
  throw new Error('network unavailable in tests');
};
const lastCode=()=>(BOX[BOX.length-1].subject.match(/\b(\d{6})\b/)||[])[1];
async function wire(page,W){
  await page.route('**/api/**',async function(route){
    const q=route.request(), u=new URL(q.url());
    const init={method:q.method(),headers:q.headers()}, body=q.postData();
    if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}
const base=P=>P.page.url().replace(/\/[^/]*$/,'');
const open=async(P,q)=>{await P.page.goto(base(P)+'/index.html?'+q,{waitUntil:'load'});await P.page.waitForTimeout(700)};
const land=P=>P.value(`({land:!!document.querySelector('.cl-land'),tabs:getComputedStyle(document.getElementById('tabbar')).display,
  h:(document.querySelector('.cl-land h2')||{}).textContent||'',url:location.search,inv:ST.invite,ob:onboardStep(),
  hint:document.querySelectorAll('.cl-land p').length})`);

(async function(){
  const W=await H.boot({net,env:{RESEND_API_KEY:'re_test',MAIL_FROM:'OVERHUMAN <no-reply@overhuman.app>'}});
  const ivan=W.user('vanshvab','Ivan'), masha=W.user('masha','Masha'), petro=W.user('petro','Petro');
  const rel=(a,b)=>W.DB.db.prepare('SELECT status,requested_by FROM friends WHERE user_id=? AND friend_id=?').get(a.id,b.id)||null;
  const SIGN=u=>`CL().token=${JSON.stringify(u.token)};CL().user={handle:${JSON.stringify(u.handle)},name:${JSON.stringify(u.handle)}};`;

  for(const lang of ['en','uk']){
    W.DB.db.exec("DELETE FROM friends;DELETE FROM blocks;DELETE FROM invite_links;DELETE FROM social_hits");

    /* 1. A new person, signed out, opens Ivan's ?add= link. */
    const A=await boot({lang,seed:'none',onboarded:false,session:false});
    if(!A){console.log('SKIP: playwright is not installed here');process.exit(0)}
    await wire(A.page,W);
    await open(A,'add=vanshvab');
    const l1=await land(A);
    t(lang+': signed out, ?add= shows the invitation first, not the first run, and keeps the nickname',()=>{
      ok(l1.land,'no invitation');is(l1.tabs,'none','the tab bar');ok(/@vanshvab/.test(l1.h),l1.h);
      is(l1.url,'');is([l1.inv.k,l1.inv.v,l1.inv.go],['add','vanshvab',false]);ok(l1.ob,'the first run is already over');
    });
    await A.page.reload({waitUntil:'load'});await A.page.waitForTimeout(700);
    const l2=await land(A);
    t(lang+': …it is still there after the reload',()=>{ok(l2.land);ok(/@vanshvab/.test(l2.h))});

    /* Sign in from it; the page reloads half-way (as the Google round trip does). */
    const email='new.'+lang+'@example.no';
    await A.page.click('.cl-land .k-btn.primary');await A.page.waitForSelector('#au_mail');
    await A.page.fill('#au_mail',email);await A.page.click('#au_go');await A.page.waitForSelector('#au_code',{timeout:8000});
    await A.page.reload({waitUntil:'load'});await A.page.waitForTimeout(700);
    const mid=await land(A), code2=!!(await A.page.$('.signin #au_code'));
    t(lang+': a reload in the middle of signing in keeps the invite and the "yes", and the code is still asked for',()=>{ok(!mid.land);is(mid.inv.go,true);ok(code2,'no code field')});
    await A.page.click('#pinhost>.k-back');await A.page.waitForSelector('.cl-land .k-btn.primary');
    await A.page.click('.cl-land .k-btn.primary');await A.page.waitForSelector('#au_mail');      // Back is the invitation again; yes, and it starts from the email
    await A.page.fill('#au_mail',email);await A.page.click('#au_go');await A.page.waitForSelector('#au_code',{timeout:8000});
    await A.page.fill('#au_code',lastCode());
    /* a new account is asked for the date of birth first (ui/screen-age.js) */
    await A.page.waitForSelector('#age_bd',{state:'attached',timeout:10000});await A.page.evaluate(()=>{document.querySelector('#age_bd').value='1990-05-01'});await A.page.click('#age_next');await A.page.click('#age_ok');
    await A.page.waitForFunction(()=>signedIn()&&!ST.invite,null,{timeout:10000});
    await A.page.waitForTimeout(400);
    const me=W.DB.db.prepare('SELECT id FROM users WHERE email=?').get(email);
    const after=await land(A);
    t(lang+': signing in creates the account and sends the request by itself',()=>{
      ok(me,'no account');is(rel(me,ivan),{status:'pending',requested_by:me.id});is(rel(ivan,me),{status:'pending',requested_by:me.id});
    });
    t(lang+': then the invitation is gone and the first run goes on',()=>{ok(!after.land);is(after.inv,null);ok(after.ob,'no first run')});
    t(lang+': no page errors (new account)',()=>ok(A.clean(),A.errors.join(' ; ')));
    await A.close();

    /* 2. Ivan opens his own link, signed in. */
    const B=await boot({lang,seed:'none',state:SIGN(ivan)});await wire(B.page,W);
    await open(B,'add=vanshvab');
    const own=await B.value(`({own:!!document.querySelector('.cl-land'),btn:document.querySelectorAll('.cl-land .k-btn').length})`);
    await B.page.click('.cl-land .k-btn.primary');await B.page.waitForTimeout(200);
    const own2=await land(B);
    t(lang+': own link says so, sends nothing, and Continue forgets it',()=>{ok(own.own);is(own.btn,1);ok(!own2.land);is(own2.inv,null);
      is(W.DB.db.prepare('SELECT COUNT(*) AS n FROM friends').get().n,2,'only the new account\'s request')});
    /* A broken nickname: said once, nothing kept. */
    await open(B,'add=%25%25no');
    const bad=await land(B);
    t(lang+': a broken nickname keeps nothing and shows no invitation',()=>{ok(!bad.land);is(bad.inv,null);is(bad.url,'')});
    /* His personal link, for the next phone. */
    const tok=(await W.call('GET','invite/link',undefined,ivan)).data.token;
    await B.close();

    /* 3. Petro, whom Ivan blocked, taps Add: nobody, no row. */
    W.DB.db.prepare('INSERT INTO blocks (user_id,blocked_id,created_at) VALUES (?,?,?)').run(ivan.id,petro.id,1);
    const C=await boot({lang,seed:'none',state:SIGN(petro)});await wire(C.page,W);
    await open(C,'add=vanshvab');
    await C.page.click('.cl-land .k-btn.primary');await C.page.waitForFunction(()=>!ST.invite,null,{timeout:8000});
    t(lang+': someone blocked is told nobody has that nickname, and nothing is written',()=>{is(rel(petro,ivan),null)});
    await C.close();

    /* 4. Masha, already a friend: told so, no second row; the token link signed out names Ivan. */
    W.DB.db.prepare("INSERT INTO friends (user_id,friend_id,status,requested_by,created_at) VALUES (?,?,'accepted',?,1),(?,?,'accepted',?,1)").run(masha.id,ivan.id,ivan.id,ivan.id,masha.id,ivan.id);
    const D=await boot({lang,seed:'none',state:SIGN(masha)});await wire(D.page,W);
    await open(D,'add=vanshvab');
    await D.page.click('.cl-land .k-btn.primary');await D.page.waitForFunction(()=>!ST.invite,null,{timeout:8000});
    const md=await D.value(`({chat:!!CHAT,toast:(document.querySelector('.toast')||{}).textContent||''})`);
    t(lang+': already friends is said as such and opens the chat',()=>{ok(md.chat,'no chat');is(rel(masha,ivan).status,'accepted')});
    await D.close();

    /* 5. A personal link opened signed out inside Telegram's browser. */
    const E=await boot({lang,seed:'none',onboarded:false,session:false,page:{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Telegram-iOS/11.4'}});
    await wire(E.page,W);
    await open(E,'inv='+tok);
    await E.page.waitForFunction(()=>/Ivan/.test((document.querySelector('.cl-land h2')||{}).textContent||''),null,{timeout:8000});
    const e1=await land(E);
    t(lang+': ?inv= signed out names the inviter and, in Telegram, says to open it in Safari',()=>{ok(/Ivan/.test(e1.h));is(e1.inv.k,'inv');is(e1.hint,2,'the explanation and the in-app line')});
    await E.close();

    /* 6. The same link, signed in: one tap makes them friends. */
    W.DB.db.prepare('DELETE FROM friends WHERE user_id=? OR friend_id=?').run(masha.id,masha.id);
    const F=await boot({lang,seed:'none',state:SIGN(masha)});await wire(F.page,W);
    await open(F,'inv='+tok);
    await F.page.waitForTimeout(900);
    const fl=await land(F);
    t(lang+': an account whose copy comes down from the server still keeps the invite (syncApply)',()=>{ok(fl.land,'the invitation was wiped by the sync');is(fl.inv&&fl.inv.k,'inv')});
    await F.page.waitForSelector('.cl-land .k-btn.primary');
    await F.page.click('.cl-land .k-btn.primary');await F.page.waitForFunction(()=>!ST.invite&&CHAT,null,{timeout:8000});
    t(lang+': signed in, one tap on a personal link makes them friends both ways',()=>{is(rel(masha,ivan).status,'accepted');is(rel(ivan,masha).status,'accepted')});
    /* A dead token: the invitation says it has ended. */
    await open(F,'inv='+'0'.repeat(32));
    await F.page.waitForTimeout(800);
    const dead=await F.value(`({land:!!document.querySelector('.cl-land'),btn:document.querySelectorAll('.cl-land .k-btn').length,face:!!document.querySelector('.cl-land .cl-landface')})`);
    t(lang+': a dead link says the invite has ended, with one way on',()=>{ok(dead.land);is(dead.btn,1);ok(!dead.face,'an inviter is shown')});
    t(lang+': no page errors (signed in)',()=>ok(F.clean(),F.errors.join(' ; ')));
    await F.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
