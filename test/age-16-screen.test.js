/* OVERHUMAN — the age gate through the running app and the REAL Worker
   (Ivan, 15 Dec 2026: the app opens at 16; ui/screen-age.js, worker/age.js).

   Expected:
     - a profile whose date of birth says 15 shows the age screen and nothing
       else: no tab bar, no way round it; 16 shows the app;
     - a signed-in account with no date of birth that never answered is asked "Are you 16 or over?"
       before the two consents; "I'm under 16" is kept on the server, closes
       the app and nothing is sent to the account's copy; "I'm 16 or over" is
       kept and the consents follow; with a date in the profile nothing is asked:
       the date is the answer (Ivan, 15 Dec);
     - in English nothing on the age screen or the question is Ukrainian.
   If Playwright is missing it says so and exits 0. */
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const CYR=/[А-Яа-яІіЇїЄєҐґ]/;
/* Born `n` years and one day ago: `n` today, worked out by hand. The day is read once: a run that crosses
   midnight would otherwise put one date in the profile and expect the next. */
const DAY0=Date.now();
function bdayOf(n){const d=new Date(DAY0);d.setUTCHours(12,0,0,0);d.setUTCFullYear(d.getUTCFullYear()-n);d.setUTCDate(d.getUTCDate()-1);return d.toISOString().slice(0,10)}
const AGED=n=>`ST.profile.born=${+bdayOf(n).slice(0,4)};ST.profile.bday=${JSON.stringify(bdayOf(n))};`;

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
const gate=page=>page.evaluate(()=>({under:!!document.querySelector('[data-age="under"]'),
  tabs:getComputedStyle(document.getElementById('tabbar')).display,
  text:(document.querySelector('.k-screen')||{}).innerText||''}));

async function run(lang){
  const o={};
  /* the phone alone: 15 and 16 */
  let p=await boot({lang,seed:'lifter',state:AGED(15)});
  if(!p)return null;
  o.p15=await gate(p.page);
  await p.page.evaluate("TAB='food';NAV=[];render()"); o.p15tab=await gate(p.page);
  o.clean15=p.clean(); await p.close();
  p=await boot({lang,seed:'lifter',state:AGED(16)});
  o.p16=await gate(p.page); await p.close();

  /* signed in, never answered: "I'm under 16" */
  const W=await H.boot();
  const kid=W.user('kid','Kid',{consent:false,age:false});
  p=await boot({lang,seed:'lifter',state:SIGNIN(kid)});
  const calls=[]; await wire(p.page,W,calls);
  await p.page.reload({waitUntil:'load'});
  await p.page.waitForSelector('#scrim .cnsheet[data-consent="age"]',{timeout:8000});
  o.qText=await p.page.evaluate(()=>document.querySelector('#scrim .cnsheet').innerText);
  await p.page.click('#scrim .cnsheet [data-no]');
  await p.page.waitForSelector('[data-age="under"]',{timeout:8000});
  o.kid=await gate(p.page);
  await p.page.evaluate("ST.profile.name='Kid';save();syncNow(false)"); await p.page.waitForTimeout(800);
  o.kidPushed=calls.filter(c=>c==='POST /api/state').length;
  o.kidRow=W.DB.db.prepare('SELECT decl FROM account_age WHERE user_id=?').get(kid.id);
  await p.page.reload({waitUntil:'load'}); await p.page.waitForTimeout(1200);
  o.kidAfterReload=await gate(p.page);
  await p.close();

  /* signed in, never answered: "I'm 16 or over" */
  const teen=W.user('teen','Teen',{consent:false,age:false});
  p=await boot({lang,seed:'lifter',state:SIGNIN(teen)});
  await wire(p.page,W,[]);
  await p.page.reload({waitUntil:'load'});
  await p.page.waitForSelector('#scrim .cnsheet[data-consent="age"]',{timeout:8000});
  await p.page.click('#scrim .cnsheet [data-yes]');
  await p.page.waitForSelector('#scrim .cnsheet[data-consent="sync"]',{timeout:8000});
  o.teenRow=W.DB.db.prepare('SELECT decl,bday FROM account_age WHERE user_id=?').get(teen.id);
  o.teen=await gate(p.page);
  await p.close();

  /* Ivan, 15 Dec: the birth date was in the profile and the app still asked. */
  const ivan=W.user('ivan','Ivan',{consent:false,age:false});
  p=await boot({lang,seed:'lifter',state:SIGNIN(ivan)+AGED(30)});
  await wire(p.page,W,[]);
  await p.page.reload({waitUntil:'load'});
  await p.page.waitForSelector('#scrim .cnsheet',{timeout:8000});
  o.ivanFirst=await p.page.evaluate(()=>document.querySelector('#scrim .cnsheet').getAttribute('data-consent'));
  o.ivanRow=W.DB.db.prepare('SELECT decl,bday FROM account_age WHERE user_id=?').get(ivan.id);
  await p.close();

  /* A reply that is no answer — an older Worker, a page in between, anything without decl. The adult
     with a date in the profile was shut out as under 16 by an empty reply (typing-survives, 15 Dec). */
  const adult=W.user('adult','Adult',{consent:false,age:false});
  p=await boot({lang,seed:'lifter',state:SIGNIN(adult)+AGED(30)});
  await wire(p.page,W,[]);
  await p.page.route('**/api/age',r=>r.fulfill({status:200,contentType:'application/json',body:'{}'}));
  await p.page.reload({waitUntil:'load'});
  await p.page.waitForTimeout(1500);
  o.blank=await gate(p.page);
  o.blankAge=await p.page.evaluate(()=>CL().age);
  await p.close();
  return o;
}

(async function(){
  for(const lang of ['uk','en']){
    const o=await run(lang);
    if(!o){console.log('SKIP playwright is not installed');process.exit(0)}
    t(lang+': 15 sees the age screen, with no tab bar',()=>{is(o.p15.under,true);is(o.p15.tabs,'none')});
    t(lang+': 15 cannot reach a tab round it',()=>{is(o.p15tab.under,true);is(o.p15tab.tabs,'none');ok(o.clean15,'page errors')});
    t(lang+': 16 sees the app',()=>{is(o.p16.under,false);ok(o.p16.tabs!=='none','no tab bar at 16')});
    t(lang+': "I\'m under 16" is kept on the server and closes the app, also after a reload',()=>{
      is(o.kidRow&&o.kidRow.decl,0); is(o.kid.under,true); is(o.kidAfterReload.under,true)});
    t(lang+': under 16 nothing is sent to the account\'s copy',()=>is(o.kidPushed,0));
    t(lang+': "I\'m 16 or over" is kept with the profile\'s date, and the consents follow',()=>{
      is(o.teenRow.decl,1); is(o.teenRow.bday,null); is(o.teen.under,false)});
    t(lang+': asked "are you 16 or over" although the birth date was in the profile',()=>{
      is(o.ivanFirst,'sync','the first question'); is(o.ivanRow&&o.ivanRow.decl,1); is(o.ivanRow&&o.ivanRow.bday,bdayOf(30))});
    t(lang+': an adult with a birth date is not shut out as under 16 by a reply that carries no answer',()=>{
      is(o.blank.under,false,'the under-16 screen'); ok(!(o.blankAge&&o.blankAge.decl===false),'stored '+JSON.stringify(o.blankAge))});
    if(lang==='en')t('en: nothing Ukrainian in the question or on the age screen',()=>{
      ok(!CYR.test(o.qText),o.qText); ok(!CYR.test(o.kid.text),o.kid.text)});
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
