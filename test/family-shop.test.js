/* OVERHUMAN — a family's shopping list, end to end: two phones, each the real app (test/probe.js), both talking to the
   real Worker over the real schema (test/worker-harness.js), as in test/age-16-screen.test.js.

   Ivan, 28 Dec: «створити сімʼю в нашому Overhuman і бачити там, умовно, свою дружину, що вона хоче купити»; the three
   pictures approved that day (family-shop-2026-12-28/1-create-join, 2-shared-list, 3-remove-leave-v2): the way in on
   the list, a family screen, invite a friend, a card to say yes on with «add my items», who added and who has it in
   the bag, a phone in a shop with no connection, the one who runs it removes someone and that person keeps a copy.

     1. no family yet: the list offers «Share with family»; creating one makes me the one who runs it;
     2. a friend asked in sees a card on their list, not the list; yes with «add my items» puts their line on ours;
     3. what one phone adds shows on the other with who added it; the person's own lines carry no name;
     4. a tick on one phone is «in the bag» on the other, with the name;
     5. no connection: a tick and a new line are on the screen at once, marked as waiting, and go by themselves when the
        connection is back — none lost;
     6. removed from the family: the person's own list has what was on the shared one, and they are told.

     node test/family-shop.test.js                                         */
const H=require('./worker-harness.js');
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function ok(c,m){if(!c)throw new Error(m||'not true')}

async function wire(page,W){
  await page.route('**/api/**',async function(route){
    const q=route.request(), u=new URL(q.url());
    if(page.__down){await route.abort('internetdisconnected');return}      // a shop with no connection
    const init={method:q.method(),headers:q.headers()};
    const body=q.postData(); if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}
const SIGNIN=(u,extra)=>`CL().token=${JSON.stringify(u.token)};CL().user={id:${JSON.stringify(u.id)},handle:${JSON.stringify(u.handle)},name:${JSON.stringify(u.name||u.handle)}};`+(extra||'');

(async()=>{
  const W=await H.boot();
  const ivan=W.user('ivan','Ivan'), olia=W.user('olia','Olia');
  ivan.name='Ivan'; olia.name='Olia';
  await W.call('POST','friends/request',{handle:'olia'},ivan); await W.call('POST','friends/respond',{handle:'ivan',accept:true},olia);
  const OLIA_OWN=`ST.food.rshop={};ST.food.rgot={};ST.food.rshopx={'txt:paper towels':{at:Date.now(),on:1,b:null,f:null,t:'Paper towels',g:0,n:2}};save();`;
  let A,B;
  try{
    A=await boot({lang:'en',seed:'lifter',state:SIGNIN(ivan,'ST.food.rshop={};ST.food.rgot={};ST.food.rshopx={};save();'),wire:pg=>wire(pg,W),page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}});
    B=await boot({lang:'en',seed:'lifter',state:SIGNIN(olia,OLIA_OWN),wire:pg=>wire(pg,W),page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}});
  }catch(e){console.log('boot failed: '+e.message)}
  if(!A||!B){console.log('FAIL no browser\n\n0 passed, 1 failed');process.exitCode=1;return}
  const ev=(P,f,a)=>P.page.evaluate(f,a), settle=(P,ms)=>P.page.waitForTimeout(ms||400);
  const shop=async P=>{await ev(P,()=>{if(SHEET)closeSheet();NAV=[];TAB='food';viewSet('food.scope','shop');render()});await settle(P)};
  const load=async P=>{await ev(P,()=>famLoad());await settle(P,250)};
  const rowText=(P,label)=>ev(P,l=>{const r=[...document.querySelectorAll('#view .rcp-shrow')].find(x=>x.querySelector('.k-label').textContent.trim()===l);return r?r.innerText.replace(/\s+/g,' ').trim():null},label);

  await t('no family yet: the list offers to share it; creating one makes me the one who runs it',async()=>{
    await shop(A); await load(A);
    ok(await ev(A,()=>!!document.querySelector('#view .fam-entry')),'the row «Share with family»');
    await ev(A,()=>document.querySelector('#view .fam-entry').click()); await settle(A);
    is(await ev(A,()=>NAV[NAV.length-1].screen),'family');
    await ev(A,()=>[...document.querySelectorAll('#view .k-btn')].find(b=>/Create a family/.test(b.textContent)).click()); await settle(A,800);
    const f=await ev(A,()=>famKeep().fam);
    ok(f&&f.mine,'I run it'); is(f.members.map(m=>m.handle),['ivan']);
    is(W.DB.db.prepare('SELECT COUNT(*) AS n FROM families').get().n,1);
  });

  await t('a friend is asked in from the invite screen',async()=>{
    await ev(A,()=>go('faminvite')); await settle(A,800);
    await ev(A,()=>{const b=document.querySelector('#view [aria-label="Invite Olia"]');b.click()}); await settle(A,800);
    is(W.DB.db.prepare("SELECT COUNT(*) AS n FROM family_invites WHERE state='open'").get().n,1);
    ok(await ev(A,()=>/Invited/.test(document.querySelector('#view').innerText)),'the row says Invited');
  });

  await t('the friend sees a card on their own list, not the list; yes with «add my items» puts their line on it',async()=>{
    await shop(B); await load(B);
    ok(await ev(B,()=>!!document.querySelector('#view .fam-card')),'the card');
    is(await ev(B,()=>famIn()),false,'not in it before the yes');
    is(await ev(B,()=>document.getElementById('fam_mine').getAttribute('aria-checked')),'true','«add my items» is on');
    await ev(B,()=>[...document.querySelectorAll('#view .fam-card .k-btn')].find(b=>b.textContent.trim()==='Join').click()); await settle(B,1200);
    is(await ev(B,()=>famIn()),true);
    is(W.DB.db.prepare("SELECT json_extract(data,'$.t') AS t, n FROM family_items").all().map(r=>[r.t,r.n]),[['Paper towels',2]]);
  });

  await t('what one phone adds shows on the other with who added it; my own line carries no name',async()=>{
    await shop(A); await load(A);
    is(await rowText(A,'Paper towels'),'Paper towels Added by Olia 2 pcs');
    await shop(B);
    is(await rowText(B,'Paper towels'),'Paper towels 2 pcs','no name on one\'s own line');
  });

  await t('a tick on one phone is in the bag on the other, with the name',async()=>{
    await ev(A,()=>document.querySelector('#view .rcp-tick').click()); await settle(A,600);
    await load(B); await shop(B);
    is(await rowText(B,'Paper towels'),'Paper towels In the bag · Ivan 2 pcs');
    ok(await ev(B,()=>[...document.querySelectorAll('#view .sectitle')].some(h=>/In the bag/.test(h.textContent))),'in the bag section');
  });

  await t('no connection: a new line and an untick show at once as waiting, and go by themselves once back',async()=>{
    B.page.__down=true;
    await ev(B,()=>{famPutText('Soap');famDo({op:'got',id:'txt:paper towels',on:0});render()}); await settle(B,600);
    ok(await ev(B,()=>!!document.querySelector('#view .fam-off')),'the note that nothing is lost');
    is(await rowText(B,'Soap'),'Soap Will send when online');
    is(await ev(B,()=>famQ().length),2,'two changes waiting');
    is(W.DB.db.prepare("SELECT COUNT(*) AS n FROM family_items WHERE id='txt:soap'").get().n,0,'nothing reached the server');
    B.page.__down=false;
    await ev(B,()=>window.dispatchEvent(new Event('online'))); await settle(B,1200);
    is(await ev(B,()=>famQ().length),0,'none waiting');
    is(W.DB.db.prepare("SELECT id, got FROM family_items ORDER BY id").all().map(r=>[r.id,r.got]),[['txt:paper towels',0],['txt:soap',0]]);
  });

  await t('the family is found in Settings and in Friends too, and from there its shopping list opens',async()=>{
    // Ivan, 28 Dec: «якщо це єдиний спосіб створити сімʼю, це дуже хуйово» — Shopping was the only way in
    await ev(A,()=>{if(SHEET)closeSheet();TAB='me';NAV=[];go('settings')}); await settle(A);
    is(await ev(A,()=>document.querySelector('#p_fam .k-value').textContent),'2 of 5 people');
    await ev(A,()=>document.getElementById('p_fam').click()); await settle(A);
    is(await ev(A,()=>NAV.map(x=>x.screen).join('>')),'settings>family');
    ok(await ev(A,()=>!!document.getElementById('fam_shop')),'what the family shares');
    await ev(A,()=>navBack()); await settle(A);
    is(await ev(A,()=>NAV.map(x=>x.screen).join('>')),'settings','Back returns to Settings');
    await ev(A,()=>{go('family')}); await settle(A);
    await ev(A,()=>document.getElementById('fam_shop').click()); await settle(A,700);
    is(await ev(A,()=>[TAB,NAV.length,viewOf('food.scope','')]),['food',0,'shop']);
    ok(await ev(A,()=>!!document.querySelector('#view .fam-head')),'the shared list is what opens');
    await ev(A,()=>{NAV=[];TAB='crew';setCrew('friends')}); await settle(A,1200); await ev(A,()=>render());
    await ev(A,()=>document.getElementById('cl_fam').click()); await settle(A);
    is(await ev(A,()=>[TAB,NAV.map(x=>x.screen).join('>')]),['crew','family']);
    await ev(A,()=>{NAV=[];TAB='food';viewSet('food.scope','shop');render()}); await settle(A);
  });

  await t('removed from the family: what was on the list is on the person\'s own, and they are told',async()=>{
    await ev(A,()=>go('family')); await load(A);
    await ev(A,()=>document.querySelector('#view [aria-label="Remove Olia from the family"]').click()); await settle(A);
    await ev(A,()=>document.querySelector('#scrim .btn.danger').click()); await settle(A,900);
    is(await ev(A,()=>famKeep().fam.members.map(m=>m.handle)),['ivan']);
    await load(B); await shop(B);
    is(await ev(B,()=>famIn()),false);
    is(await ev(B,()=>shopMine().map(x=>x.t).sort()),['Paper towels','Soap'],'the copy on the person\'s own list');
    ok(await ev(B,()=>/no longer in the family/.test(document.getElementById('island').innerText)),'told once');
  });

  await t('no page errors',async()=>{is(A.errors.concat(B.errors),[])});
  await A.close(); await B.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exitCode=fail?1:0;
})();
