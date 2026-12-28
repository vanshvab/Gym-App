/* OVERHUMAN — "Share your link" makes friends at once (P1, Ivan 14 Dec): he
   shared his link, a friend opened it and signed up, and Ivan still got
   "Asking to be friends" with Accept / Decline. The share built ?add=<nickname>,
   a request the host must accept; the personal ?inv=<token> link befriends
   directly.

   The running app (iPhone 13) against the REAL Worker and schema
   (test/worker-harness.js), signing in with the code read out of the letter
   the Worker sends through Resend.

   WHAT THIS CHECKS, in English and Ukrainian
     - "Share your link" (Friends) hands the system share sheet the personal
       ?inv= link, not the nickname link;
     - B opens that link signed out, signs up, and A and B are friends on the
       server both ways — no pending request, nothing for A to accept;
     - a nickname link (?add=) still only sends a request A must accept.
   If Playwright is missing it says so and exits 0. */
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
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
(async function(){
  const W=await H.boot({net,env:{RESEND_API_KEY:'re_test',MAIL_FROM:'OVERHUMAN <no-reply@overhuman.app>'}});
  const ivan=W.user('vanshvab','Ivan');
  const rows=a=>W.DB.db.prepare('SELECT status,requested_by FROM friends WHERE user_id=? OR friend_id=? ORDER BY user_id').all(a.id,a.id);
  for(const lang of ['en','uk']){
    W.DB.db.exec('DELETE FROM friends;DELETE FROM invite_links;DELETE FROM social_hits');
    /* A: Friends → Share your link. The system sheet is caught, not opened. */
    const A=await boot({lang,seed:'none',state:`CL().token=${JSON.stringify(ivan.token)};CL().user={handle:'vanshvab',name:'Ivan'};ST.settings.newDesign=true;`});
    if(!A){console.log('SKIP: playwright is not installed here');process.exit(0)}
    await wire(A.page,W);
    await A.page.evaluate(()=>{window.__shared=null;navigator.share=d=>{window.__shared=d;return Promise.resolve()};navigator.canShare=()=>true});
    await A.screen("TAB='me';NAV=[{screen:'crew',params:{}}];CREWDATA={};CREWBUSY={};crewSet('friends')",'.crewseg');
    await A.page.waitForFunction(()=>clInvKept(),null,{timeout:20000}).catch(()=>{});
    await A.page.evaluate(()=>shareInvite());
    await A.page.waitForFunction(()=>window.__shared,null,{timeout:20000});
    const shared=await A.value('window.__shared');
    const tok=(W.DB.db.prepare('SELECT token FROM invite_links WHERE user_id=? AND revoked_at IS NULL').get(ivan.id)||{}).token;
    t(lang+': "Share your link" hands over the personal invite link, not the nickname',()=>{
      ok(tok,'no live token');ok(new RegExp('/\\?inv='+tok+'$').test(shared.url),'shared '+shared.url);ok(!/add=/.test(shared.url));
    });
    await A.close();

    /* B: opens it signed out, signs up — friends at once, nothing to accept. */
    const B=await boot({lang,seed:'none',onboarded:false,session:false});await wire(B.page,W);
    await B.page.goto(B.page.url().replace(/\/[^/]*$/,'')+'/index.html?'+shared.url.split('?')[1],{waitUntil:'load'});await B.page.waitForTimeout(700);
    await B.page.click('.cl-land .k-btn.primary');await B.page.waitForSelector('#au_mail');
    const email='friend.'+lang+'@example.no';
    ok(!(await B.page.$('#scrim #au_mail')),'a popup');await B.page.fill('#au_mail',email);await B.page.click('#au_go');await B.page.waitForSelector('#au_code',{timeout:20000});
    await B.page.fill('#au_code',lastCode());
    /* a new account is asked for the date of birth first (ui/screen-age.js) */
    await B.page.waitForSelector('#age_bd',{state:'attached',timeout:10000});await B.page.evaluate(()=>{document.querySelector('#age_bd').value='1990-05-01'});await B.page.click('#age_next');await B.page.click('#age_ok');
    await B.page.waitForFunction(()=>signedIn()&&!ST.invite,null,{timeout:20000});
    await B.page.waitForTimeout(300);
    const b=W.DB.db.prepare('SELECT id FROM users WHERE email=?').get(email);
    t(lang+': B signed up through it and they are friends both ways, with no request waiting for A',()=>{
      is(rows(ivan).map(r=>r.status),['accepted','accepted']);
      ok(!W.DB.db.prepare("SELECT 1 FROM friends WHERE status='pending' AND (user_id=? OR friend_id=?)").get(ivan.id,ivan.id),'a pending request');
      ok(b,'no account');
    });
    t(lang+': no page errors',()=>ok(B.clean(),B.errors.join(' ; ')));
    await B.close();

    /* C: the nickname link still only asks. */
    const carl=W.user('carl_'+lang,'Carl');
    const C=await boot({lang,seed:'none',state:`CL().token=${JSON.stringify(carl.token)};CL().user={handle:'carl_${lang}',name:'Carl'};`});await wire(C.page,W);
    await C.page.goto(C.page.url().replace(/\/[^/]*$/,'')+'/index.html?add=vanshvab',{waitUntil:'load'});await C.page.waitForTimeout(700);
    await C.page.click('.cl-land .k-btn.primary');await C.page.waitForFunction(()=>!ST.invite,null,{timeout:20000});
    const cr=W.DB.db.prepare('SELECT status,requested_by FROM friends WHERE user_id=? AND friend_id=?').get(ivan.id,carl.id);
    t(lang+': a nickname link (?add=) still sends a request Ivan must accept',()=>is(cr,{status:'pending',requested_by:carl.id}));
    await C.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('CRASH '+String(e&&e.message||e).split('\n')[0]);process.exit(1)});
