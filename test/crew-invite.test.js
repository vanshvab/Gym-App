/* OVERHUMAN — Add a friend and the invite link, end to end: the running app on
   two phones against the REAL Worker and schema (test/worker-harness.js).

   WHAT THIS CHECKS
     - "+ Add" opens a full-screen page (search screen), never a sheet; an exact
       nickname finds the person with Add, a partial one finds nobody;
     - Add sends a real request (the friends rows say pending);
     - the invite sheet shows the personal link and its QR code (an SVG drawn on
       the phone), and "New link" kills the old one on the server;
     - Masha opens Ivan's link (?inv=…), sees who invited her, says yes, and
       they are friends on the server — the link is then forgotten on her
       phone (the signed-out path: test/invite-landing.test.js);
     - a dead link says the invite has ended and makes no friendship.
   If Playwright is missing it says so and exits 0. */
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
/* FAILWHO: tokens whose first invite/who answers 503, the way a server
   hiccup or a dropped connection does. */
const FAILWHO=new Set();
async function wire(page,W){
  await page.route('**/api/**',async function(route){
    const q=route.request(), u=new URL(q.url());
    if(u.pathname==='/api/invite/who'&&FAILWHO.delete(u.searchParams.get('token')))
      return route.fulfill({status:503,headers:{'content-type':'application/json'},body:'{"error":"server"}'});
    const init={method:q.method(),headers:q.headers()}, body=q.postData();
    if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}
(async function(){
  const W=await H.boot();
  const ivan=W.user('ivan','Ivan'), masha=W.user('masha','Masha'), olena=W.user('olena_runs','Olena');
  W.DB.db.prepare('UPDATE users SET created_at=? WHERE id=?').run(Date.now(),masha.id);
  const SIGN=u=>`CL().token=${JSON.stringify(u.token)};CL().user={handle:${JSON.stringify(u.handle)},name:${JSON.stringify(u.handle)}};ST.settings.newDesign=true;`;
  const rel=(a,b)=>W.DB.db.prepare('SELECT status FROM friends WHERE user_id=? AND friend_id=?').get(a.id,b.id);

  for(const lang of ['en','uk']){
    W.DB.db.prepare('DELETE FROM friends').run();W.DB.db.prepare('DELETE FROM invite_links').run();W.DB.db.prepare('DELETE FROM invite_attr').run();
    const A=await boot({lang,seed:'none',state:SIGN(ivan)});
    if(!A){console.log('SKIP: playwright is not installed here');process.exit(0)}
    await wire(A.page,W);
    await A.screen("TAB='me';NAV=[{screen:'crew',params:{}}];CREWDATA={};CREWBUSY={};crewSet('chats')",'.crewseg');
    await A.page.waitForSelector('.cl-strip .cl-add',{timeout:8000});
    await A.page.click('.cl-strip .cl-add');await A.page.waitForTimeout(200);
    const page1=await A.value(`({top:NAV[NAV.length-1].screen,id:(NAV[NAV.length-1].params||{}).id,sheet:!!document.querySelector('#scrim .sheetc'),inv:!!document.querySelector('#shead .cl-invrow')})`);
    t(lang+': + Add opens a full-screen page with Invite above the field\'s results, not a sheet',()=>{is(page1.top,'search');is(page1.id,'crewAdd');ok(!page1.sheet,'a sheet');ok(page1.inv,'no Invite row')});

    await A.page.fill('#sq','mash');await A.page.waitForTimeout(1200);
    const part=await A.value(`({found:document.querySelectorAll('#slive .cl-person').length})`);
    await A.page.fill('#sq','olena_runs');await A.page.waitForSelector('#slive .cl-person',{timeout:8000});
    t(lang+': a partial nickname finds nobody; the whole one finds her',()=>{is(part.found,0)});
    await A.page.click('#slive .cl-person .k-btn');await A.page.waitForTimeout(800);
    t(lang+': Add sends a real request',()=>{is(rel(ivan,olena),{status:'pending'})});

    await A.page.evaluate(()=>clInviteSheet());
    await A.page.waitForSelector('#scrim .cl-invsheet .cl-qr',{timeout:8000});
    const inv=await A.value(`({link:(document.querySelector('#scrim .cl-link')||{}).textContent||'',qr:document.querySelectorAll('#scrim .cl-qr path').length,tok:CLINV.token})`);
    t(lang+': the invite sheet shows the personal link and its QR code',()=>{ok(/\/\?inv=[0-9a-f]{32}$/.test(inv.link),'link '+inv.link);ok(inv.link.endsWith(inv.tok));is(inv.qr,1)});
    await A.page.evaluate(()=>clInviteRevokeAsk());await A.page.waitForTimeout(100);
    await A.page.click('#scrim .cl-invsheet .k-btn.danger');
    await A.page.waitForFunction(t0=>CLINV&&CLINV.token&&CLINV.token!==t0,inv.tok,{timeout:8000});
    const tok2=await A.value('CLINV.token');
    t(lang+': New link kills the old one on the server',()=>{ok(W.DB.db.prepare('SELECT revoked_at FROM invite_links WHERE token=?').get(inv.tok).revoked_at>0)});
    await A.close();

    /* Masha opens the old (dead) link, then the new one. */
    const B=await boot({lang,seed:'none',state:SIGN(masha)});
    await wire(B.page,W);
    await B.page.evaluate(tk=>{history.replaceState(null,'','/index.html?inv='+tk);invFromUrl();render()},inv.tok);
    await B.page.waitForTimeout(800);
    const dead=await B.value(`({gone:document.querySelectorAll('.cl-land .k-btn').length,face:!!document.querySelector('.cl-land .cl-landface')})`);
    await B.page.click('.cl-land .k-btn.primary');await B.page.waitForTimeout(200);
    const dead2=await B.value(`({left:ST.invite,land:!!document.querySelector('.cl-land')})`);
    t(lang+': a dead link says it has ended, is forgotten on Continue and makes no friendship',()=>{is(dead.gone,1);ok(!dead.face);is(dead2.left,null);ok(!dead2.land);ok(!rel(masha,ivan),'a friendship row')});
    /* The first question about this link fails (CI, 15 Dec: one failed
       answer left the invitation saying "someone" for the whole visit). */
    FAILWHO.add(tok2);
    await B.page.evaluate(tk=>{history.replaceState(null,'','/index.html?inv='+tk);invFromUrl();render()},tok2);
    try{await B.page.waitForFunction(()=>/Ivan/.test((document.querySelector('.cl-land h2')||{}).textContent||''),null,{timeout:8000})}
    catch(e){
      /* Say why, so the next red is a diagnosis and not a timeout. */
      console.log('landing state:',JSON.stringify(await B.value(`({who:INVWHO,invite:ST.invite,h2:(document.querySelector('.cl-land h2')||{}).textContent||null,focus:document.activeElement&&document.activeElement.tagName,owed:BGOWED})`)),
        'links:',JSON.stringify(W.DB.db.prepare('SELECT token,revoked_at FROM invite_links').all()),'tok2:',tok2);
      throw e;
    }
    t(lang+': a lookup that fails once is asked again: the invitation still names who sent it',()=>{ok(!FAILWHO.has(tok2),'the failing answer was never asked for')});
    const ask=await B.value(`({url:location.search,h:document.querySelector('.cl-land h2').textContent,kept:ST.invite.v})`);
    t(lang+': her phone takes the token off the address, keeps it and shows who invited her',()=>{is(ask.url,'');is(ask.kept,tok2);ok(/Ivan/.test(ask.h),ask.h)});
    await B.page.click('.cl-land .k-btn.primary');
    await B.page.waitForFunction(()=>!ST.invite&&CHAT,null,{timeout:8000});
    t(lang+': yes makes them friends on the server, attributes her new account and opens the chat',()=>{
      is(rel(masha,ivan),{status:'accepted'});is(rel(ivan,masha),{status:'accepted'});
      is(W.DB.db.prepare('SELECT invited_by FROM invite_attr WHERE user_id=?').get(masha.id),{invited_by:ivan.id});
    });
    t(lang+': no page errors',()=>ok(B.clean(),B.errors.join(' ; ')));
    await B.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
