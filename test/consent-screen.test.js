/* OVERHUMAN — the two consents through the running app and the REAL Worker
   (every /api call handed to worker/index.js over the real schema).

   Expected (legal R3, App Store 5.1.2(i); the behaviour agreed with Ivan):
     - a signed-in account that never answered is asked at start, one
       question at a time: keep a copy in the account, then AI;
     - "Only on this phone" means not one POST /api/state, and the server
       holds no copy; the AI answer is kept on the server;
     - after a reload nothing is asked again (the answers come from the account);
     - Settings → Private: turning the copy on sends the state; turning it off
       asks first and deletes the copy on the server; the phone keeps its data;
     - in English nothing in the questions is left in Ukrainian.
   If Playwright is missing it says so and exits 0. */
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const CYR=/[А-Яа-яІіЇїЄєҐґ]/;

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

async function run(lang){
  const W=await H.boot();
  const a=W.user('anna','Anna',{consent:false});
  const p=await boot({lang,seed:'lifter',state:SIGNIN(a)});
  if(!p)return null;
  const calls=[]; await wire(p.page,W,calls);
  const o={};
  const q=sql=>W.DB.db.prepare(sql).get();
  const asked=()=>p.page.evaluate(()=>{const s=document.querySelector('#scrim .cnsheet');return s?{kind:s.getAttribute('data-consent'),text:s.innerText}:null});

  /* a start with the session already there: the way a returning person opens the app */
  await p.page.reload({waitUntil:'load'});
  await p.page.waitForSelector('#scrim .cnsheet[data-consent="sync"]',{timeout:8000});
  o.first=await asked();
  await p.page.click('#scrim .cnsheet [data-no]');
  await p.page.waitForSelector('#scrim .cnsheet[data-consent="ai"]',{timeout:8000});
  o.second=await asked();
  await p.page.click('#scrim .cnsheet [data-yes]');
  await p.page.waitForFunction(()=>!document.querySelector('#scrim .cnsheet'),null,{timeout:8000});
  /* a change that would be synced, and time for the sync to have gone */
  await p.page.evaluate("ST.profile.name='Anna';save();syncNow(false)");
  await p.page.waitForTimeout(800);
  o.pushedWithout=calls.filter(c=>c==='POST /api/state').length;
  o.copyWithout=q('SELECT COUNT(*) n FROM user_state').n;
  o.server=W.DB.db.prepare('SELECT kind,granted FROM consents ORDER BY kind').all();

  await p.page.reload({waitUntil:'load'});await p.page.waitForTimeout(1500);
  o.askedAgain=await asked();

  /* Settings → Access and privacy: the copy on. The two switches of the root's old Privacy panel live there since
     Settings took the iPhone's shape (21 Dec): the copy on its own screen, AI as the master of AI features. */
  const SYNC="setSheet();go('access');go('accDet',{k:'sync'})", AIALL="setSheet();go('access');go('accAi')";
  const sw=fn=>p.page.evaluate(f=>{const r=[...document.querySelectorAll('#view .swrow')].find(r=>(r.getAttribute('onclick')||'').indexOf(f+'(')===0);return r?r.getAttribute('aria-checked'):'none'},fn);
  await p.sheet(SYNC,'#view .swrow[onclick^="accSyncS"]');
  const syncRow=await sw('accSyncS');
  await p.sheet(AIALL,'#view .swrow[onclick^="accAiAllS"]');
  o.rows=[syncRow,await sw('accAiAllS')];
  await p.sheet(SYNC,'#view .swrow[onclick^="accSyncS"]');
  await p.page.click('#view .swrow[onclick^="accSyncS"]');
  await p.page.waitForFunction(()=>CL().consent&&CL().consent.sync&&CL().consent.sync.granted,null,{timeout:8000});
  await p.page.waitForTimeout(1200);
  o.pushedWith=calls.filter(c=>c==='POST /api/state').length;
  o.copyWith=q('SELECT COUNT(*) n FROM user_state_parts').n;

  /* and off: asked first, then the copy is gone and the phone keeps its data */
  await p.sheet(SYNC,'#view .swrow[onclick^="accSyncS"]');
  await p.page.click('#view .swrow[onclick^="accSyncS"]');
  await p.page.waitForSelector('#scrim .btn.danger',{timeout:4000});
  o.confirm=await p.page.evaluate(()=>document.querySelector('#scrim .sheetc').innerText);
  await p.page.click('#scrim .btn.danger');
  await p.page.waitForFunction(()=>CL().consent.sync.granted===false,null,{timeout:8000});
  await p.page.waitForTimeout(300);
  o.copyAfter=q('SELECT COUNT(*) n FROM user_state_parts').n+q('SELECT COUNT(*) n FROM user_state').n;
  o.phoneKept=await p.value("ST.profile.name==='Anna'&&ST.sessions.length>0");
  o.errors=p.errors.slice();
  await p.close();
  return o;
}

(async function(){
  for(const lang of ['uk','en']){
    const o=await run(lang);
    if(!o){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const L=lang+': ';
    t(L+'an account with no answers is asked at start: the copy first, then AI',function(){
      is(o.first&&o.first.kind,'sync');is(o.second&&o.second.kind,'ai');
    });
    t(L+'the copy question says what is kept, where, what never leaves the phone and how to undo it',function(){
      const x=o.first.text;
      ok(lang==='uk'?/вага[\s\S]*щоденник їжі[\s\S]*Cloudflare[\s\S]*Цикл[\s\S]*Вимкнути/.test(x):/weight[\s\S]*food diary[\s\S]*Cloudflare[\s\S]*cycle[\s\S]*turn it off/.test(x),x);
    });
    /* The question names who receives the data: Anthropic and no one else. */
    t(L+'the AI question names who receives it: Anthropic, and no one else',function(){
      ok(/Anthropic/.test(o.second.text)&&(lang==='uk'?/нікому більше/:/no one else/).test(o.second.text),o.second.text);
      /* the recipient named is Anthropic alone: nothing but it between "to whom" and "no one else" */
      const who=(lang==='uk'?/Кому:\s*([^\n]*?),?\s*і нікому більше/:/To whom:\s*([^\n]*?),?\s*and no one else/).exec(o.second.text);
      ok(who,o.second.text);is(who[1],lang==='uk'?'Anthropic (Claude, США)':'Anthropic (Claude, USA)','the recipients:');
    });
    t(L+'"only on this phone": not one push, no copy on the server; both answers kept there',function(){
      is(o.pushedWithout,0);is(o.copyWithout,0);is(o.server,[{kind:'ai',granted:1},{kind:'sync',granted:0}]);
    });
    t(L+'after a reload nothing is asked again',function(){is(o.askedAgain,null)});
    t(L+'Settings show both switches as answered: copy off, AI on',function(){is(o.rows,['false','true'])});
    t(L+'turning the copy on sends the state and the server keeps it',function(){ok(o.pushedWith>0,'no push');ok(o.copyWith>0,'no copy')});
    t(L+'turning it off asks first, deletes the copy, and the phone keeps everything',function(){
      ok(o.confirm&&o.confirm.length>20,o.confirm);is(o.copyAfter,0);is(o.phoneKept,true);
    });
    if(lang==='en')t('en: nothing in the questions is left in Ukrainian',function(){
      [o.first.text,o.second.text,o.confirm].forEach(x=>ok(!CYR.test(x),'Cyrillic in: '+x));
    });
    t(L+'no page errors',function(){is(o.errors,[])});
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
